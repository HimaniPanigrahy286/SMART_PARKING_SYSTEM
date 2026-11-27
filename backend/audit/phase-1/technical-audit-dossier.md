# ParkSMART Backend Implementation – Technical Audit Dossier

**Target Audience:** Independent Technical Auditor (Claude)  
**Audit Scope:** Phase 1 – Core Framework, Configuration, Middleware, Security Primitives, Authentication, and RBAC  
**Originating Role:** Backend Platform Lead (Himani / M1)  

---

## 1. Overview of Phase 1 Scope

Phase 1 encompasses the foundational backend architecture of ParkSMART. It establishes:
1. **The application runtime and middleware pipeline** (`main.py`, `config.py`, `errors.py`, `logging_config.py`, `deps.py`).
2. **Core security and cryptographic primitives** (`security.py`, `rate_limit.py`, `clock.py`, `rbac.py`).
3. **The complete authentication, token rotation, and identity lifecycle** (`modules/auth/*`, `schemas/auth.py`, `models/user.py`).

---

## 2. File-by-File Technical Breakdown

### 2.1 Core Security & Cryptography Primitives

#### `core/security.py`
* **Original Path:** `backend/app/core/security.py`
* **Purpose:** Cryptographic hashing, token minting/decoding, and secret verification.
* **Key Functions & Implementation Details:**
  * `hash_password(plain: str) -> str`: Validates password length ($10 \le \text{len} \le 128$), raising `ValidationFailed(422)` on violation. Hashes plaintext using Argon2id via `argon2.PasswordHasher()`.
  * `verify_password(plain: str, hashed: str) -> bool`: Safe verification wrapped in `try/except` capturing `VerifyMismatchError`, `InvalidHashError`, and general `Exception`. Always returns boolean `False` on error; never leaks exception traces.
  * `create_access_token(user_id: UUID | str, roles: list[str]) -> str`: Encodes a signed JWT with `HS256` using `settings.jwt_secret`. Claims payload:
    * `sub`: Stringified UUID.
    * `roles`: Sorted list of strings.
    * `iat`: Integer UTC Unix timestamp.
    * `exp`: `now + timedelta(minutes=settings.access_ttl_min)`.
    * `jti`: Random 32-character hexadecimal string (`uuid.uuid4().hex`).
  * `decode_access_token(token: str) -> TokenClaims`: Decodes JWT requiring `["exp", "iat", "sub"]`. Maps `jwt.ExpiredSignatureError` to `TokenExpired(401)` and all PyJWT/ValueError exceptions to `TokenInvalid(401)`. Returns a frozen `TokenClaims` dataclass (`sub: UUID`, `roles: list[str]`, `exp: datetime`, `iat: datetime`, `jti: str`).
  * `new_refresh_token() -> tuple[str, str]`: Generates high-entropy raw token using `secrets.token_urlsafe(48)` and its SHA-256 hex digest (`hash_refresh_token`). Returns `(raw_token, token_hash)`.
  * `hash_device_secret(raw: str) -> str`: Computes SHA-256 hex digest of edge device camera secrets.
  * `verify_device_secret(raw: str, stored_hash: str) -> bool`: Verifies candidate secret against stored hash using `hmac.compare_digest` for constant-time comparison against timing attacks.
* **Potential Bug Vectors for Claude to Inspect:**
  * Clock-skew tolerances in JWT validation (`leeway` configuration).
  * Strict UUID conversion: Ensure stringified `sub` handles hyphens and standard 36-char string formats reliably.
  * Check that no unhashed refresh token or device secret is stored in any database field or log.

---

#### `core/clock.py`
* **Original Path:** `backend/app/core/clock.py`
* **Purpose:** Timezone-aware clock abstraction with freeze capability for deterministic tests.
* **Key Functions & Implementation Details:**
  * `_MOCK_NOW`: Global `datetime | None` modified by `set_now(dt)` and `reset_now()`.
  * `utcnow() -> datetime`: Returns `_MOCK_NOW` if set, else `datetime.now(timezone.utc)`. Strictly asserts and returns timezone-aware UTC datetime.
  * `set_now(dt: datetime)`: Freezes time for unit/integration tests; raises `ValueError` if `dt.tzinfo is None`.
  * `ensure_utc(dt: datetime) -> datetime`: Rejects naive datetimes (`ValueError`); converts aware datetimes into `timezone.utc`.
  * `floor_to_interval(dt: datetime, interval_min: int = 15) -> datetime`: Validates $60 \pmod{\text{interval\_min}} == 0$. Floors minutes to the nearest interval boundary; zeroes out seconds and microseconds.
  * `local_hour_dow(dt: datetime, tz_str: str = "Asia/Kolkata") -> tuple[int, int]`: Converts UTC datetime to local timezone; returns `(hour: 0..23, dow: 0..6)` where $0 = \text{Monday}$.
  * `age_seconds(dt: datetime, now: datetime | None = None) -> float`: Calculates elapsed seconds `(now - dt).total_seconds()`. Clamps negative values to `0.0` to gracefully handle edge-device minor clock skew.
* **Potential Bug Vectors for Claude to Inspect:**
  * Day of week convention: Python's `weekday()` treats Monday as 0 and Sunday as 6. Verify that downstream scheduling rules or frontend components do not expect Sunday as 0.

---

#### `core/rate_limit.py`
* **Original Path:** `backend/app/core/rate_limit.py`
* **Purpose:** In-memory rate limiting middleware and sliding-window test helper.
* **Key Functions & Implementation Details:**
  * `RateLimitMiddleware(BaseHTTPMiddleware)`:
    * Implements token-bucket rate limiting per IP bucket (`client_host:route`).
    * Refills at `limit / 60.0` tokens/second up to `limit` capacity.
    * Exempts `/healthz` and `/readyz` probes from rate limiting.
    * Stricter route-specific limits:
      * `/api/v1/auth/login`: 10 requests/minute.
      * `/api/v1/auth/register`: 5 requests/minute.
      * Default: 120 requests/minute.
    * On quota exhaustion: Computes `retry_after = max(1, math.ceil((1.0 - tokens) * 60.0 / limit))` and returns HTTP 429 with `Retry-After` header and ParkSMART standard error envelope (`RATE_LIMITED`).
    * Periodic eviction: Evicts entries idle for $> 600\text{s}$ every 1,000 requests.
  * `InMemoryRateLimiter`: Sliding-window timestamp history class used in unit/integration tests (`hit(key, max_requests, window_seconds)`).
* **Potential Bug Vectors for Claude to Inspect:**
  * Proxy IP Resolution: `request.client.host` may reflect the reverse proxy IP (e.g. Nginx or Docker gateway) rather than the real client IP unless `X-Forwarded-For` or proxy headers are inspected.
  * Concurrency in memory: In high-concurrency multi-worker deployments (e.g. Uvicorn with multiple workers), an in-memory dictionary is per-process and not shared across worker processes (Redis or centralized store needed for distributed rate limiting).

---

#### `core/rbac.py`
* **Original Path:** `backend/app/core/rbac.py`
* **Purpose:** Role definitions, self-registration permissions, and account status logic.
* **Key Functions & Implementation Details:**
  * `Role(str, Enum)`: `driver`, `business_operator`, `field_operator`, `municipal_admin`, `system_admin`.
  * `can_self_register(role: Role) -> bool`: Returns `True` only for `Role.DRIVER` and `Role.BUSINESS_OPERATOR`. Prohibits self-registration for operator and administrator roles.
  * `initial_status(role: Role) -> str`: Returns `"approved"` for `Role.DRIVER`; returns `"pending"` for all other roles (requiring admin approval before access is granted).
  * `require_role_predicate(allowed_roles) -> Callable`: Higher-order function returning a predicate checking whether a user's roles intersect `allowed_roles`.
* **Potential Bug Vectors for Claude to Inspect:**
  * Case sensitivity when parsing roles from request strings or JWT claims.

---

### 2.2 Application Configuration & Middleware Pipeline

#### `application/main.py`
* **Original Path:** `backend/app/main.py`
* **Purpose:** Application factory, middleware pipeline, router mounts, health checks.
* **Key Functions & Implementation Details:**
  * `create_app() -> FastAPI`: Instantiates FastAPI with OpenAPI metadata (title, version, description).
  * CORS Middleware: Configured with `allow_origins=settings.cors_origins_list`, `allow_credentials=True`, `allow_methods=["*"]`, `allow_headers=["*"]`.
  * Middleware Order:
    1. `CORSMiddleware`
    2. `RequestIdMiddleware` (from `logging_config.py`)
    3. `RateLimitMiddleware` (from `rate_limit.py`)
  * Exception Handlers: Binds custom error handlers via `register_handlers(app)`.
  * Health Endpoints:
    * `GET /healthz`: Immediate liveness probe, returns `{"status": "ok"}`.
    * `GET /readyz`: Readiness probe, executes `SELECT 1` on database; raises `ServiceUnavailable(503, "DB_UNAVAILABLE")` if unreachable.
  * Core Route Mounts:
    * `/api/v1/auth` $\to$ `auth_router`
    * `/api/v1/users` $\to$ `users_router`
    * `/api/v1/businesses` $\to$ `businesses_router`
    * `/api/v1/zones` $\to$ `zones_router`
    * `/api/v1/bays` $\to$ `bays_router`
    * `/api/v1/parking-reservations` & `/api/v1/reservations` $\to$ `reservations_router`
    * `/api/v1/loading` $\to$ `loading_router`
    * `/api/v1/availability` $\to$ `availability_router`
    * `/api/v1/recommendations` & `/api/v1/recommend` $\to$ `recommend_router`
    * `/api/v1/notifications` $\to$ `notifications_router`
    * `/api/v1/admin` $\to$ `admin_router`
    * `/api/v1/audit` $\to$ `audit_router`
    * `/api/v1/payments` $\to$ `payments_router`
    * `/api/v1/reports` $\to$ `reports_router`
  * Dynamic Fallback Imports: Gracefully checks and mounts optional satellite modules (`realtime`, `forecast`, `devices`, `ingestion`, `crowd`) if present.
* **Potential Bug Vectors for Claude to Inspect:**
  * Router prefix collisions or missing trailing slash redirects.

---

#### `application/config.py`
* **Original Path:** `backend/app/config.py`
* **Purpose:** Environment configuration via `pydantic-settings`.
* **Key Functions & Implementation Details:**
  * `Settings(BaseSettings)`:
    * Environment: `app_env: str = "development"`, `log_level: str = "INFO"`.
    * Database: `database_url: str` (defaults to asyncpg connection string).
    * JWT: `jwt_secret: str`, `jwt_algorithm: str = "HS256"`, `access_ttl_min: int = 15`, `refresh_ttl_days: int = 7`.
    * Rate Limiting: `rate_limit_per_min: int = 120`.
    * Freshness Thresholds: `stale_after_s: int = 120`, `unavailable_after_s: int = 600`.
    * Parking Thresholds: `free_bay_green_threshold: float = 0.30`, `min_history_days: int = 14`.
    * CORS: `cors_origins: str = "http://localhost:3000,http://localhost:5173,http://localhost:8080,http://localhost:19006"`.
  * `cors_origins_list` property: Splits `cors_origins` by comma and strips whitespace.
  * `@lru_cache def get_settings() -> Settings`: Cached singleton getter.
* **Potential Bug Vectors for Claude to Inspect:**
  * Ensure `database_url` uses the `postgresql+asyncpg://` dialect for SQLAlchemy async engine compatibility.

---

#### `application/errors.py`
* **Original Path:** `backend/app/errors.py`
* **Purpose:** Error taxonomy and standardized response envelope.
* **Key Functions & Implementation Details:**
  * `envelope(code: str, message: str, details: Any | None = None) -> dict`: Generates standardized error JSON:
    ```json
    {
      "error": {
        "code": "ERROR_CODE",
        "message": "Human readable message",
        "details": null,
        "request_id": "req_uuid_or_unknown"
      }
    }
    ```
  * `AppError(Exception)`: Base application error with `status`, `code`, `message`, `details`.
  * Subclasses: `ValidationFailed` (422), `Unauthorized` (401), `InvalidCredentials` (401), `TokenExpired` (401), `TokenInvalid` (401), `Forbidden` (403), `AccountPending` (403), `NotFound` (404), `Conflict` (409), `BookingOverlap` (409), `RateLimited` (429), `ServiceUnavailable` (503), `NotImplemented` (501).
  * `register_handlers(app: FastAPI)`:
    * Binds handler for `AppError`, attaching `Retry-After` header when status is 429 and `retry_after_s` is provided in details.
    * Binds handler for `RequestValidationError`, extracting field locations and messages into a clean `fields` array.
    * Binds uncaught exception handler returning status 500 (`INTERNAL_ERROR`).
* **Potential Bug Vectors for Claude to Inspect:**
  * Confirm that unhandled exceptions do not leak stack traces or internal query representations to client responses.

---

#### `application/logging_config.py`
* **Original Path:** `backend/app/logging_config.py`
* **Purpose:** Structured logging and request correlation tracking.
* **Key Functions & Implementation Details:**
  * `request_id_var`: Context variable storing request UUID (`contextvars.ContextVar("request_id", default="-")`).
  * `RequestIdMiddleware(BaseHTTPMiddleware)`:
    * Extracts incoming `X-Request-ID` header or generates a new `uuid.uuid4().hex`.
    * Sets `request_id_var` for the duration of the async request context.
    * Appends `X-Request-ID` to outgoing response headers.
  * `configure_logging()`: Configures structlog with timestamp, log level, request ID injection, and JSON or Console renderer based on `APP_ENV`.
* **Potential Bug Vectors for Claude to Inspect:**
  * Context leakage across concurrent async coroutines (mitigated by `contextvars`).

---

#### `application/deps.py`
* **Original Path:** `backend/app/deps.py`
* **Purpose:** FastAPI dependency injection providers.
* **Key Functions & Implementation Details:**
  * `CurrentUser`: Frozen dataclass `(id: UUID, roles: frozenset[Role], status: str)`.
  * `get_db() -> AsyncIterator[AsyncSession]`: Yields async SQLAlchemy session from `app.db.session.get_session()`.
  * `get_current_user(...) -> CurrentUser`:
    1. Extracts Bearer token from `HTTPBearer(auto_error=False)`.
    2. Decodes JWT via `decode_access_token(token)`.
    3. Queries `app_user` table joined with `user_role` by UUID `sub`.
    4. Validates: user exists, `is_active=True`, status is `"approved"`. Raises `AccountPending(403)` if status is pending; raises `Forbidden(403)` if suspended.
    5. Returns `CurrentUser` instance.
  * `require_roles(*roles: Role)`:
    * Dependency generator returning an authorization guard.
    * Checks `not user.roles.isdisjoint(allowed_roles)`; raises `Forbidden(403, "Insufficient permissions")` if unauthorized.
* **Potential Bug Vectors for Claude to Inspect:**
  * Ensure that if a user's role is revoked or status is suspended in the database, subsequent requests fail immediately even if the access token has not expired.

---

### 2.3 Authentication Module

#### `authentication/router.py`
* **Original Path:** `backend/app/modules/auth/router.py`
* **Purpose:** Authentication and session management HTTP routes.
* **Endpoints:**
  * `POST /register` (`status_code=201`, `response_model=UserOut`):
    * Enforces `can_self_register(role)`; raises `Forbidden(403)` if role is administrative.
    * Calls `service.register_user`.
  * `POST /login` (`response_model=TokenPair`):
    * Calls `service.authenticate_user(db, body.email, body.password)`.
    * Returns `access_token`, `refresh_token`, `token_type: "bearer"`, `expires_in: int`.
  * `POST /refresh` (`response_model=TokenPair`):
    * Calls `service.rotate_refresh_token(db, body.refresh_token)`.
  * `POST /logout` (`status_code=204`):
    * Calls `service.revoke_refresh_token(db, body.refresh_token)`.
  * `GET /me` (`response_model=UserOut`):
    * Returns profile of `current: CurrentUser`.
  * `POST /password-reset-request` & `POST /password-reset-confirm`:
    * Returns HTTP 501 (`NotImplemented`) per specification stubs.
* **Potential Bug Vectors for Claude to Inspect:**
  * Ensure logout is idempotent and returns 204 even if the token was already revoked.

---

#### `authentication/service.py`
* **Original Path:** `backend/app/modules/auth/service.py`
* **Purpose:** Authentication business logic, timing protection, and token rotation.
* **Key Functions & Implementation Details:**
  * `_DUMMY_ARGON2_HASH`: Pre-computed Argon2id hash used to execute a fake password verification when an email does not exist, preventing user enumeration via response timing discrepancies.
  * `register_user(db, body: RegisterRequest) -> UserOut`:
    1. Normalizes email to lowercase.
    2. Checks for existing user with same email; raises `Conflict(409, "Email already registered")` on duplicate.
    3. Resolves initial status via `initial_status(body.role)` (`approved` for driver, `pending` for others).
    4. Hashes password using `hash_password(body.password)`.
    5. Inserts `User` and binds initial `UserRole`.
    6. If role is `business_operator`: Atomically creates associated `Business` entity with `is_approved=False` and links user as owner via `BusinessMember`.
    7. Records action in audit log.
  * `authenticate_user(db, email, password) -> TokenPair`:
    1. Looks up user by lowercase email.
    2. If user not found: Runs `verify_password(password, _DUMMY_ARGON2_HASH)` and raises `InvalidCredentials(401)`.
    3. Verifies password against `user.password_hash`. Raises `InvalidCredentials(401)` on failure.
    4. Validates account status: raises `Forbidden(403)` if suspended or inactive; raises `AccountPending(403)` if pending.
    5. Checks `needs_rehash(user.password_hash)`: updates hash if Argon2id parameters were upgraded.
    6. Generates access token with user roles.
    7. Generates refresh token `(raw, hash)` with 7-day expiration and stores `RefreshToken` record in database.
    8. Returns `TokenPair`.
  * `rotate_refresh_token(db, raw_token) -> TokenPair`:
    1. Computes SHA-256 hash of incoming raw token.
    2. Queries `RefreshToken` by hash.
    3. **Token Reuse / Theft Detection:** If token exists but is already marked `revoked=True`, **immediately revokes all active refresh tokens for that user** (family revocation) and raises `TokenInvalid(401, "Token reuse detected")`.
    4. If token does not exist or has expired (`now > expires_at`), raises `TokenInvalid(401)`.
    5. Marks the presented token as `revoked=True`.
    6. Mints a new access token and a new refresh token pair; commits transaction.
* **Potential Bug Vectors for Claude to Inspect:**
  * Race condition during concurrent refresh requests: If two requests with the same refresh token arrive simultaneously, ensure database transaction isolation prevents both from rotating or triggers token reuse revocation properly.

---

#### `authentication/repository.py`
* **Original Path:** `backend/app/modules/auth/repository.py`
* **Purpose:** Database queries for users, roles, and refresh tokens.
* **Key Functions & Implementation Details:**
  * `get_by_email(db, email: str) -> User | None`: Case-insensitive email lookup with eager joined loading of `roles`.
  * `get_by_id(db, user_id: UUID) -> User | None`: Primary key lookup with eager loading of `roles`.
  * `create_user(...) -> User`: Adds user and `UserRole` models.
  * `create_refresh_token(...) -> RefreshToken`: Inserts hashed token record with expiration timestamp.
  * `get_refresh_token(db, token_hash: str) -> RefreshToken | None`: Retrieves token row by SHA-256 hash.
  * `revoke_refresh_token(db, token_row)`: Sets `revoked = True`.
  * `revoke_all_user_tokens(db, user_id: UUID)`: Executes bulk update setting `revoked = True` on all tokens for that user ID.
* **Potential Bug Vectors for Claude to Inspect:**
  * Ensure `token_hash` column has a unique B-tree index in PostgreSQL.

---

#### `authentication/schemas_auth.py` & `schemas_common.py`
* **Original Paths:** `backend/app/schemas/auth.py` and `backend/app/schemas/common.py`
* **Key Models:**
  * `RegisterRequest`: `email: EmailStr`, `password: str (min_length=10, max_length=128)`, `full_name: str`, `phone: str | None`, `role: Role`, `business_name: str | None`.
  * `LoginRequest`: `email: EmailStr`, `password: str`.
  * `TokenPair`: `access_token: str`, `refresh_token: str`, `token_type: "bearer"`, `expires_in: int`.
  * `RefreshTokenRequest`: `refresh_token: str`.
  * `UserOut`: `id: UUID`, `email: EmailStr`, `full_name: str`, `roles: list[Role]`, `status: str`, `is_active: bool`, `created_at: UtcDateTime`.
  * `UtcDateTime`: Pydantic custom type enforcing UTC awareness on parsing.
* **Potential Bug Vectors for Claude to Inspect:**
  * Password whitespace stripping: Ensure passwords with leading/trailing whitespace are preserved verbatim rather than stripped by generic string trimmers.

---

#### `authentication/models_user.py`
* **Original Path:** `backend/app/models/user.py`
* **Key ORM Models:**
  * `User`:
    * `id: UUID` (PK, default `uuid.uuid4`).
    * `email: String(255)` (Unique, Indexed, CIText).
    * `password_hash: String(255)` (Argon2id hash string).
    * `full_name: String(100)`.
    * `status: String(20)` (Check constraint: `pending`, `approved`, `suspended`, `rejected`).
    * `is_active: Boolean` (default `True`).
    * `created_at`, `updated_at`: UTC timestamps.
    * Relationships: `roles` (`relationship("UserRole", back_populates="user", lazy="selectin")`), `refresh_tokens`.
  * `UserRole`:
    * Composite PK: `user_id` (FK `app_user.id`), `role` (String check constraint on `Role` enum values).
  * `RefreshToken`:
    * `id: UUID` (PK).
    * `user_id: UUID` (FK `app_user.id`).
    * `token_hash: String(64)` (SHA-256 hex digest, Unique, Indexed).
    * `revoked: Boolean` (default `False`, Indexed).
    * `expires_at: DateTime(timezone=True)`.
    * `created_at: DateTime(timezone=True)`.
* **Potential Bug Vectors for Claude to Inspect:**
  * Cascading deletes: Verify whether deleting a user cascades to `user_role` and `refresh_token` or restricts.

---

## 3. Inter-Module Dependency Map

```
[HTTP Request]
       │
       ▼
[RateLimitMiddleware] (core/rate_limit.py)
       │
       ▼
[RequestIdMiddleware] (application/logging_config.py)
       │
       ▼
[FastAPI Router: /auth] (authentication/router.py)
       │
       ├── Depends(get_db) ───────────▶ [AsyncSession] (application/deps.py)
       ├── Depends(get_current_user) ──▶ [JWT Decode & DB Verification] (application/deps.py)
       │                                        │
       │                                        ├──▶ [core/security.py] (decode_access_token)
       │                                        └──▶ [authentication/models_user.py] (User query)
       ▼
[AuthService] (authentication/service.py)
       │
       ├── Hashes/Verifies ───────────▶ [core/security.py] (Argon2id & SHA-256)
       ├── Freezes/Reads Time ────────▶ [core/clock.py] (utcnow)
       ├── Resolves Roles & Status ───▶ [core/rbac.py] (can_self_register, initial_status)
       ├── Raises Standard Errors ────▶ [application/errors.py] (Conflict, InvalidCredentials, etc.)
       ▼
[AuthRepository] (authentication/repository.py)
       │
       ▼
[SQLAlchemy Models] (authentication/models_user.py) ──▶ [PostgreSQL Database]
```

---

## 4. Key Architectural Contracts Implemented

1. **RFC 9106 Argon2id Specification:** All user passwords hashed strictly using Argon2id with memory cost, time cost, and parallelism managed via `argon2-cffi`. No legacy algorithms (MD5, SHA1, plain bcrypt) permitted.
2. **Timing-Safe Password Evaluation:** When an unrecognized email attempts to log in, a full Argon2id computation is executed against `_DUMMY_ARGON2_HASH` to guarantee identical response latency.
3. **Strict Refresh Token Rotation & Family Revocation:** Refresh tokens are single-use. Submitting an already-revoked refresh token invalidates all tokens belonging to the user family to defend against stolen credential replay.
4. **Rate-Limit Quotas:** Dedicated 10 req/min limit on `/auth/login` to prevent credential stuffing attacks.
5. **No Secret in Repositories:** All JWT secrets and salts are loaded exclusively via environment variables (`JWT_SECRET`, `DATABASE_URL`) managed by `Settings`.
