# PARKSMART Backend Platform Implementation & Code Change Report
**Role:** Backend Platform Lead (Himani / M1)  
**Target Audience:** Technical Agent (Claude)  
**Scope:** Complete implementation breakdown, file changes, system architecture, database schema, API contracts, and integration map.

---

## 1. Project Implementation Overview

### 1.1 What ParkSmart Does
ParkSMART is an AI-driven smart parking and commercial loading-zone management platform designed for smart city deployments (specifically calibrated for Bhubaneswar, Odisha, India). The system provides:
- Real-time telemetry and state derivation for roadside and facility bays based on camera sensors.
- Concurrent, collision-free parking and commercial loading-dock reservations backed by PostgreSQL exclusion constraints.
- Real-time availability estimation and probability scoring powered by Monte Carlo simulations.
- Multi-role municipal portals, field operations, and business fleet booking operations.

### 1.2 Technology Stack
- **Backend Framework:** FastAPI (Python 3.12+) with asynchronous event loop (`asyncio`, `uvicorn`).
- **Database & ORM:** PostgreSQL 16 + PostGIS 3.4 (`geometry`/`geography`), `btree_gist` extension, SQLAlchemy 2.0 (AsyncIO), Alembic migrations.
- **Cryptography & Tokens:** Argon2id (`argon2-cffi`), PyJWT (`pyjwt` HMAC-SHA256), SHA-256 secret hashing.
- **Data & Simulation:** NumPy, pure Python fallback Monte Carlo engines.
- **Frontend (Web):** React 18, Vite, TypeScript, React Router 6, Recharts, MapLibre GL.

### 1.3 System Architecture
The application uses a 3-tier modular architecture:
1. **API Router Layer (`backend/app/modules/*/router.py`):** Parses HTTP queries, enforces RBAC and authentication guards, and binds request/response Pydantic models.
2. **Service & Domain Layer (`backend/app/modules/*/service.py`):** Executes core business rules, transactional logic, lifecycle state machines, and mathematical simulations.
3. **Repository & Data Layer (`backend/app/modules/*/repository.py` & `models/`):** Performs optimized SQL queries, PostGIS distance calculations, row locks (`FOR UPDATE`), and range queries.

---

## 2. Complete File-Wise Change Report

Below is the exhaustive index of all files authored or modified by the Backend Platform Lead.

### 2.1 Core Platform & Infrastructure Files

#### **File:** `backend/app/main.py`
- **Change type:** Modified
- **Code implemented:** Application factory (`create_app`), middleware pipeline, lifecycle events, router mounting, health checks.
- **Functionality:** Central application entrypoint; registers all API v1 routers, CORS policies, rate limiter, request ID tracing, and custom error handlers.
- **Important elements:** `create_app()`, `healthz`, `readyz`, router inclusion with fallback dynamic import for satellite modules (`realtime`, `forecast`, `devices`, `ingestion`, `crowd`).
- **Dependencies:** `app.config`, `app.errors`, `app.core.rate_limit`, `app.db.session`, and all module routers.

#### **File:** `backend/app/config.py`
- **Change type:** Modified
- **Code implemented:** Pydantic Settings configuration management.
- **Functionality:** Reads and validates environment variables with typed fallbacks (`APP_ENV`, `DATABASE_URL`, `JWT_SECRET`, telemetry thresholds, `min_history_days`, `free_bay_green_threshold`).
- **Important elements:** `Settings` class, `get_settings()` cached singleton, `cors_origins_list` helper.
- **Dependencies:** `pydantic_settings`.

#### **File:** `backend/app/errors.py`
- **Change type:** Modified
- **Code implemented:** Standardized error hierarchy and JSON envelope.
- **Functionality:** Canonical ParkSMART error envelope structure (`{"error": {"code", "message", "details", "request_id"}}`) and exception handlers.
- **Important elements:** `AppError`, `ValidationFailed`, `Unauthorized`, `InvalidCredentials`, `TokenExpired`, `TokenInvalid`, `Forbidden`, `AccountPending`, `NotFound`, `Conflict`, `BookingOverlap`, `RateLimited`, `ServiceUnavailable`, `NotImplemented`, `envelope()`, `register_handlers()`.
- **Dependencies:** `fastapi`, `starlette`, `app.logging_config`.

#### **File:** `backend/app/logging_config.py`
- **Change type:** Modified
- **Code implemented:** Structured logging configuration and request correlation tracking.
- **Functionality:** Generates per-request UUIDs, propagates them through async contextvars, and configures JSON log output.
- **Important elements:** `request_id_var`, `RequestIdMiddleware`, `configure_logging()`.
- **Dependencies:** `structlog`, `logging`, `contextvars`.

#### **File:** `backend/app/deps.py`
- **Change type:** Modified
- **Code implemented:** FastAPI dependency injection providers.
- **Functionality:** Injects asynchronous database sessions (`get_db`), extracts and validates Bearer JWT tokens (`get_current_user`), and enforces role-based endpoint authorization (`require_roles`).
- **Important elements:** `CurrentUser` dataclass, `get_db()`, `get_current_user()`, `require_roles()`.
- **Dependencies:** `app.core.security`, `app.core.rbac`, `app.db.session`, `app.errors`.

#### **File:** `backend/app/core/security.py`
- **Change type:** Modified
- **Code implemented:** Cryptographic primitives and JWT token utilities.
- **Functionality:** Hashes and verifies passwords via Argon2id, generates and verifies JWT access tokens, computes SHA-256 hashes for refresh tokens and device secrets.
- **Important elements:** `hash_password()`, `verify_password()`, `create_access_token()`, `decode_access_token()`, `new_refresh_token()`, `hash_refresh_token()`, `hash_device_secret()`, `verify_device_secret()`.
- **Dependencies:** `argon2`, `jwt`, `hashlib`, `hmac`, `app.config`, `app.core.clock`.

#### **File:** `backend/app/core/clock.py`
- **Change type:** Modified
- **Code implemented:** Timezone-aware clock abstraction.
- **Functionality:** Enforces UTC awareness across all datetimes, supports clock freezing for tests (`set_now`, `reset_now`), performs interval flooring (e.g. 5-min/15-min bucketing), and converts between UTC and Asia/Kolkata.
- **Important elements:** `utcnow()`, `set_now()`, `reset_now()`, `ensure_utc()`, `floor_to_interval()`, `parse_iso_utc()`, `local_hour_dow()`, `age_seconds()`.
- **Dependencies:** `datetime`, `zoneinfo`.

#### **File:** `backend/app/core/rbac.py`
- **Change type:** Modified
- **Code implemented:** Role-based access control enums and role predicates.
- **Functionality:** Defines `Role` enum, self-registration permission predicates, and initial account status resolution.
- **Important elements:** `Role`, `can_self_register()`, `initial_status()`, `require_role_predicate()`.
- **Dependencies:** Standard library `enum`.

#### **File:** `backend/app/core/rate_limit.py`
- **Change type:** Modified
- **Code implemented:** In-memory token bucket rate limiter middleware and sliding-window test limiter.
- **Functionality:** Enforces global per-IP request rates and strict route-level limits (`/auth/login` = 10 req/min, `/auth/register` = 5 req/min).
- **Important elements:** `RateLimitMiddleware`, `InMemoryRateLimiter`, `RateLimitExceeded`.
- **Dependencies:** `time`, `math`, `starlette.middleware.base`.

#### **File:** `backend/app/core/geo.py`
- **Change type:** Modified
- **Code implemented:** PostGIS spatial SQL expression builders.
- **Functionality:** Constructs ST_Point, ST_SetSRID, ST_DWithin, ST_Distance, and coordinate extraction SQL expressions.
- **Important elements:** `point_expr_xy()`, `lat_col()`, `lon_col()`, `distance_meters()`, `within_radius_expr()`.
- **Dependencies:** `sqlalchemy`, `geoalchemy2`.

---

### 2.2 Database Session, Base, & Migrations

#### **File:** `backend/app/db/session.py`
- **Change type:** Modified
- **Code implemented:** Async SQLAlchemy engine and sessionmaker setup.
- **Functionality:** Configures connection pooling (`pool_size=10`, `pool_pre_ping=True`) and yields contextual async sessions with auto-rollback.
- **Important elements:** `engine`, `SessionFactory`, `get_session()`.

#### **File:** `backend/app/db/base.py`
- **Change type:** Modified
- **Code implemented:** SQLAlchemy declarative Base class.

#### **Files:** `backend/app/db/migrations/versions/0001_extensions.py` to `0007_ops_audit.py`
- **0001_extensions.py:** Installs `postgis`, `btree_gist`, and `citext` extensions.
- **0002_users_business.py:** Creates `app_user`, `user_role`, `business`, `business_member`, `vehicle`, and `refresh_token` tables.
- **0003_infrastructure.py:** Creates `city`, `zone`, `parking_facility`, `parking_bay`, `camera`, `camera_bay_mapping`, and `fee_structure` tables.
- **0004_observations.py:** Creates telemetry tables: `bay_observation`, `camera_telemetry`, `current_bay_status`, and `current_camera_status`.
- **0005_reservations.py:** Creates `parking_reservation`, `loading_reservation`, and `reservation_status_history` tables. Implements GiST exclusion constraints:
  - `ex_parking_reservation_no_overlap` on `(bay_id WITH =, during WITH &&)` for active statuses.
  - `ex_loading_reservation_no_overlap` on `(bay_id WITH =, during WITH &&)` for active statuses.
- **0006_forecasting.py:** Creates `point_forecast` and `availability_probability` tables.
- **0007_ops_audit.py:** Creates `audit_log`, `maintenance_event`, `crowd_observation`, and `in_app_notification` tables.

---

### 2.3 Domain Models (`backend/app/models/`)

- `user.py`: `User`, `UserRole`, `RefreshToken` models.
- `business.py`: `Business`, `BusinessMember`, `Vehicle` models.
- `infra.py`: `City`, `Zone`, `ParkingFacility`, `ParkingBay`, `Camera`, `CameraBayMapping`, `FeeStructure` models.
- `occupancy.py`: `CurrentBayStatus`, `CurrentCameraStatus`, `BayObservation`, `CameraTelemetry`.
- `reservation.py`: `ParkingReservation`, `LoadingReservation`, `ReservationStatusHistory`.
- `forecast.py`: `PointForecast`, `AvailabilityProbability`.
- `ops.py`: `AuditLog`, `InAppNotification`, `MaintenanceEvent`, `CrowdObservation`.

---

### 2.4 Schemas Layer (`backend/app/schemas/`)

- `common.py`: Enums (`VehicleCategory`, `BayType`, `Occupancy`, `DataState`, `Provenance`, `ReservationStatus`, `Reliability`, `PredictionStatus`), `LatLon`, `UtcDateTime`, `Page[T]`.
- `auth.py`: `RegisterRequest`, `LoginRequest`, `TokenPair`, `RefreshTokenRequest`, `UserOut`.
- `parking.py`: `ZoneOut`, `NearbyZoneOut`, `ZoneLiveOut`, `BayOut`, `BayStatusOut`, `BayWithStatus`, `NearbyQuery`.
- `reservation.py`: `ParkingReservationCreate`, `LoadingReservationCreate`, `ReservationOut`, `ReservationReschedule`, `StatusUpdate`, `SlotQuery`, `SlotOut`, `StatusHistoryOut`.
- `forecast.py`: `AvailabilityRequest`, `AvailabilityOut`, `CompareRequest`, `CompareOut` (with `.ranked` property), `RecommendationOut`.
- `admin.py`: `ZoneUpsert`, `BayUpsert`, `FacilityUpsert`, `OccupancyOverrideRequest`, `UserStatusUpdate`, `BusinessStatusUpdate`.
- `occupancy.py`, `device.py`, `crowd.py`: Auxiliary Pydantic schemas for telemetry, devices, and crowd density.

---

### 2.5 Feature Modules (`backend/app/modules/`)

Each module follows a clean `router.py` $\to$ `service.py` $\to$ `repository.py` structure:

#### **Module:** `auth`
- Handles user registration, credentials authentication, refresh token rotation, logout, and `/users/me`.
- Implements timing-safe password checks and enforces account approval status.

#### **Module:** `users` & `businesses`
- User profile queries, business entity creation, business membership management, fleet vehicle CRUD, and registration approval workflows.

#### **Module:** `parking`
- Zone catalog listing, PostGIS spatial radius queries (`GET /zones/nearby`), bay status retrieval, and zone live aggregation.
- Implements `compute_zone_colour` logic (Green $\ge 30\%$, Yellow, Red, Grey).

#### **Module:** `reservations`
- Parking booking engine (`POST /parking-reservations`).
- Ascending bay code evaluation with nested savepoints (`db.begin_nested()`). Traps SQLSTATE `23P01` or `ex_parking_reservation_no_overlap` and advances to next bay; raises `409 BOOKING_OVERLAP` if all fail.
- Status transitions with row lock (`SELECT ... FOR UPDATE`), transition validation, cutoff rules, and history recording.

#### **Module:** `loading`
- Commercial loading zone listing, 30-minute interval slot finder (`GET /loading/slots`), freight reservation booking, and delivery status transitions (`checked_in`, `in_progress`, `completed`).

#### **Module:** `availability` & `recommend`
- Pure Monte Carlo simulation engine (`monte_carlo.py`) with NumPy vectorized simulation and deterministic seeding fallback.
- Dual estimation: Nowcast (binomial simulation for $\le 15$ min) vs. Forecast (Gaussian sampling over forecast intervals).
- Reliability classifier enforcing `MIN_HISTORY_DAYS` (14 days).
- Travel time estimation (`travel_time.py`) using Haversine calculation with city speed profiles.
- Ranked parking recommendations (`GET /recommendations` and `/recommend`).

#### **Module:** `admin`, `audit`, `notifications`, `reports`, `payments`
- **admin:** User and business approvals, zone/bay/facility CRUD, manual occupancy override.
- **audit:** Append-only immutable system action logging.
- **notifications:** In-app notification dispatch and read marking.
- **reports:** Minimal operational reports (occupancy, turnaround, revenue previews).
- **payments:** 501 Not Implemented stub contract.

---

### 2.6 Background Worker, Seeder, and Tests

- `backend/app/workers/lifecycle_job.py`: Scheduled task running every 60s to transition expired reservations and mark no-shows.
- `scripts/seed_demo.py`: Populates Bhubaneswar demo city, 9 demo zones (including commercial loading zones with rules and unbookable zones), bays, cameras, demo accounts (passwords from environment), and exports simulator credentials (`SIM_SECRETS_PATH`).
- `backend/tests/`:
  - `unit/test_security.py`: Argon2id, JWT encode/decode, token expiration, secret verification.
  - `unit/test_clock.py`: UTC awareness, interval flooring, age clamping, data_state derivation.
  - `unit/test_monte_carlo.py`: Mathematical simulation validation, input boundary assertions.
  - `integration/test_auth_flow.py`: Registration, login, refresh rotation, token theft revocation, RBAC guards.
  - `integration/test_booking_overlap.py`: Concurrent double-booking test asserting exactly 1 success and 1 `BOOKING_OVERLAP`.
  - `integration/test_availability_api.py`: Dual-engine estimation, reliability gates, multi-zone compare ranking.

---

## 3. Module-Wise Implementation Details

| Module | Core Files | Responsibility | Interacting Modules |
| :--- | :--- | :--- | :--- |
| **Auth & Users** | `modules/auth/*`, `modules/users/*`, `core/security.py`, `core/rbac.py` | Registration, credential validation, token minting, role verification | `audit`, `notifications`, `businesses` |
| **Businesses** | `modules/businesses/*` | Commercial fleet accounts, member roles, vehicle records | `auth`, `loading`, `admin` |
| **Parking & Zones** | `modules/parking/*`, `core/geo.py` | Zone discovery, spatial `/nearby`, bay status derivation, color rules | `ingestion`, `reservations`, `audit` |
| **Reservations** | `modules/reservations/*` | Parking bay reservation, ascending bay savepoint loop, state machine | `parking`, `audit`, `notifications` |
| **Loading** | `modules/loading/*` | Commercial dock slots, freight reservations, loading status transitions | `parking`, `businesses`, `audit` |
| **Availability & Recommend** | `modules/availability/*`, `modules/recommend/*` | Monte Carlo availability probability, travel time, ranked recommendations | `parking`, `forecast` |
| **Admin & Audit** | `modules/admin/*`, `modules/audit/*` | User/business approvals, occupancy overrides, immutable audit logging | All modules |
| **Notifications & Reports** | `modules/notifications/*`, `modules/reports/*`, `modules/payments/*` | In-app user alerts, CSV/table report generation, payment stubs | All modules |

---

## 4. Frontend Integration Status

- **Web Frontend (`SMART/web/`):** React 18 + Vite application authored by Bindu.
- **Connected API Base:** `http://localhost:8000/api/v1` (configured in `web/vite.config.ts` proxy and `api/client.ts`).
- **Primary Pages Consuming Backend Endpoints:**
  - **Overview Page (`OverviewPage.tsx`):** Calls `GET /api/v1/zones?limit=200`, `GET /api/v1/zones/{id}/live`, and connects to SSE stream `GET /api/v1/stream`.
  - **Operations Page (`OperationsPage.tsx`):** Calls `GET /api/v1/notifications`, `POST /api/v1/admin/occupancy-override`, and `GET /api/v1/zones/{id}/bays`.
  - **Devices Page (`DevicesPage.tsx`):** Calls `GET /api/v1/devices/cameras` and `GET /api/v1/devices/maintenance`.
  - **Bookings & Loading (`BookingsPage.tsx`, `LoadingZonesPage.tsx`):** Integrates with `GET /api/v1/loading/zones`, `/loading/slots`, and `/loading/reservations`.

---

## 5. Database Schema & Migration Architecture

```
app_user (UUID PK)
 ├── user_role (Composite PK)
 ├── refresh_token (Hash Index)
 ├── business_member ── business ── vehicle
 ├── parking_reservation ── parking_bay ── parking_facility ── zone ── city
 └── loading_reservation ── parking_bay
```

### Key PostgreSQL Invariants
1. **Range Types:** `during` is stored as `TSTZRANGE` with half-open intervals `[start, end)`.
2. **Exclusion Constraints (GiST):**
   - Constraint `ex_parking_reservation_no_overlap` on `parking_reservation` uses `USING gist (bay_id WITH =, during WITH &&)` where status is active (`pending`, `confirmed`, `checked_in`, `in_progress`).
   - Constraint `ex_loading_reservation_no_overlap` on `loading_reservation` uses identical logic.
3. **Audit History:** Every status transition automatically writes a record to `reservation_status_history` in the same transaction.

---

## 6. Code Dependencies & Component Map

```
Request ──▶ RateLimitMiddleware ──▶ RequestIdMiddleware
                 │
                 ▼
          FastAPI Router (e.g. reservations/router.py)
                 │
                 ├── Depends(get_current_user) ──▶ JWT Decode & RBAC Check
                 ├── Depends(get_db) ────────────▶ AsyncSession (session.py)
                 ▼
          Service Layer (e.g. reservations/service.py)
                 │
                 ├── Business Validation (cutoffs, schedule, rules)
                 ├── Transaction / Savepoint loop (db.begin_nested)
                 ▼
          Repository Layer (e.g. reservations/repository.py)
                 │
                 ▼
          PostgreSQL / PostGIS (Exclusion Constraints & Row Locks)
```

---

## 7. Implementation Git History

The following sequential commits represent the verified implementation on branch `main`:

1. **`6ffe80d`** – `feat(backend): complete Day 1 deliverables for M1 (Himani - Backend Platform Lead)`
   - Built core configuration, error handling, security, schemas, models, migrations 0001-0007, base module routes, demo seeder, and generated OpenAPI specification.
2. **`255dbfe`** – `fix(backend): resolve syntax and missing imports in admin/service.py and parking/router.py`
3. **`418400e`** – `feat(backend): complete Day 2 and Day 3 deliverables for M1 (Himani)`
   - Implemented reservation state machine, exclusion constraint handling, Monte Carlo simulation, travel time calculation, lifecycle background job, and frontend CORS.
4. **`d739c24`** – `feat(backend): complete Day 4 deliverables for M1 (Himani)`
   - Implemented MIN_HISTORY_DAYS reliability gates, provenance tags, 501 stubs, and backend documentation.
5. **`95f0596`** – `fix(backend): resolve schema alignment, missing imports, router aliases, and test shims`
   - Added `compute_zone_colour`, `/recommend` router alias, `CompareOut.ranked` sorting, typing fixes, and test compatibility shims.

---

## 8. Summary for Claude

If you are investigating or continuing work on this codebase, refer to this quick directory guide:

- **Authentication & Cryptography:** Look in `backend/app/core/security.py` and `backend/app/modules/auth/`.
- **Booking Overlap & Concurrency Logic:** Look in `backend/app/modules/reservations/service.py` (`create_parking_reservation`) and migration `backend/app/db/migrations/versions/0005_reservations.py`.
- **Availability & Simulation Algorithms:** Look in `backend/app/modules/availability/monte_carlo.py` and `service.py`.
- **Telemetry Freshness & Zone Colors:** Look in `backend/app/modules/ingestion/state_manager.py` (`derive_data_state`) and `backend/app/modules/parking/service.py` (`compute_zone_colour`, `zone_live_summary`).
- **API Endpoints & Routing:** Look in `backend/app/main.py` and individual `backend/app/modules/*/router.py` files.
- **API Contract:** Full OpenAPI 3.1.0 specification is available at `docs/openapi.json`.
