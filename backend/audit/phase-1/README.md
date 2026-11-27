# ParkSMART Backend Audit Package – Phase 1

**Project Name:** ParkSMART (AI-Powered Smart Parking & Loading Platform)  
**Audit Phase:** Phase 1 – Core Framework, Configuration, Middleware, Security Primitives, Authentication, and RBAC  
**Auditor:** Claude (Independent Technical Audit)  
**Prepared by:** Antigravity (Backend Platform Lead / Himani)  
**Package Location:** `backend/audit/phase-1/`  

---

## 1. Executive Summary

This package contains the complete, unedited source code and architectural documentation required for an independent technical audit of **Phase 1** of the ParkSMART backend platform. 

All included files represent the exact source code running in the application. No code has been modified, refactored, or stubbed for this audit package. No sensitive credentials, private keys, or actual secrets are present (all configuration relies on environment variables with development placeholders).

---

## 2. Directory Structure of Phase 1 Package

```text
backend/audit/phase-1/
│
├── README.md                           # This document: navigation guide and file map
├── technical-audit-dossier.md          # In-depth technical dossier with logic & bug vectors
│
├── core/                               # Cryptography, Time, Rate Limiting, RBAC
│   ├── security.py                     # Argon2id, JWT encode/decode, SHA-256 secret hashing
│   ├── clock.py                        # UTC clock, interval flooring, age clamping, test time-freezing
│   ├── rate_limit.py                   # Token bucket rate-limiting middleware, sliding window limiter
│   └── rbac.py                         # Role definitions, self-registration rules, role predicates
│
├── application/                        # App factory, configuration, error handling, dependency injection
│   ├── main.py                         # FastAPI application factory, CORS, middleware order, router mounts
│   ├── config.py                       # Pydantic Settings management (JWT, DB, thresholds, CORS)
│   ├── errors.py                       # Error taxonomy and standardized JSON response envelope
│   ├── logging_config.py               # Structured logging and X-Request-ID propagation
│   └── deps.py                         # FastAPI dependencies: get_db, get_current_user, require_roles
│
└── authentication/                     # Authentication domain module
    ├── router.py                       # HTTP routes: /register, /login, /refresh, /logout, /me
    ├── service.py                      # Auth business logic, timing-safe verification, refresh rotation
    ├── repository.py                   # SQL queries for users, user roles, and refresh tokens
    ├── schemas_auth.py                 # Pydantic schemas: RegisterRequest, LoginRequest, TokenPair, UserOut
    ├── schemas_common.py               # Common Enums, UtcDateTime, LatLon, Page[T]
    └── models_user.py                  # SQLAlchemy ORM models: User, UserRole, RefreshToken
```

---

## 3. Original Source File Mapping

The table below maps each file in this package back to its original location in the ParkSMART repository:

| Phase 1 Package File | Original Repository Path | Purpose & Functionality |
| :--- | :--- | :--- |
| `core/security.py` | `backend/app/core/security.py` | Cryptographic password hashing (Argon2id), JWT access tokens, SHA-256 secret hashing. |
| `core/clock.py` | `backend/app/core/clock.py` | Timezone-aware clock abstraction with test time-freezing, interval flooring, and age calculation. |
| `core/rate_limit.py` | `backend/app/core/rate_limit.py` | Token-bucket IP rate limiter middleware with dedicated limits for auth routes. |
| `core/rbac.py` | `backend/app/core/rbac.py` | Role enum definitions, self-registration permission predicates, and initial account status rules. |
| `application/main.py` | `backend/app/main.py` | Application entrypoint, CORS configuration, middleware assembly, router mounting, health probes. |
| `application/config.py` | `backend/app/config.py` | Environment variable parsing and type validation via `pydantic-settings`. |
| `application/errors.py` | `backend/app/errors.py` | Canonical ParkSMART error envelope structure and global exception handlers. |
| `application/logging_config.py` | `backend/app/logging_config.py` | Structured JSON logging and request correlation ID (`X-Request-ID`) propagation. |
| `application/deps.py` | `backend/app/deps.py` | Dependency injection for database sessions, JWT authentication, and role authorization guards. |
| `authentication/router.py` | `backend/app/modules/auth/router.py` | API route handlers for user registration, login, token refresh, logout, and current user profile. |
| `authentication/service.py` | `backend/app/modules/auth/service.py` | Auth business logic, timing-safe authentication, token family revocation on reuse. |
| `authentication/repository.py` | `backend/app/modules/auth/repository.py` | SQLAlchemy database operations for users, roles, and refresh token records. |
| `authentication/schemas_auth.py` | `backend/app/schemas/auth.py` | Pydantic request and response schemas for authentication. |
| `authentication/schemas_common.py` | `backend/app/schemas/common.py` | Base schemas, custom `UtcDateTime` type, pagination models, and core enums. |
| `authentication/models_user.py` | `backend/app/models/user.py` | Declarative SQLAlchemy models for `app_user`, `user_role`, and `refresh_token`. |

---

## 4. Missing Files Declaration

* **Missing Files for Phase 1 Scope:** **None.** All files responsible for application startup, configuration, error handling, rate limiting, cryptography, RBAC, and authentication have been identified, extracted, and placed in this audit directory.

---

## 5. Dependencies Between Included Modules

1. **Authentication Flow:**
   * Client sends credentials $\to$ `authentication/router.py`
   * Router delegates to `authentication/service.py`
   * Service hashes/verifies using `core/security.py` (Argon2id)
   * Service evaluates role eligibility with `core/rbac.py`
   * Service queries and persists state using `authentication/repository.py` and `authentication/models_user.py`
   * Service reads current time from `core/clock.py`
   * Returns signed JWT and refresh tokens validated by `authentication/schemas_auth.py`
2. **Protected Endpoint Authorization:**
   * Client presents Bearer token in request header
   * `application/deps.py` (`get_current_user`) decodes token via `core/security.py`
   * Verifies user status and active status in DB via `authentication/models_user.py`
   * `require_roles` checks user roles against allowed roles using `core/rbac.py`
   * On failure, raises standardized exceptions from `application/errors.py`
3. **Middleware Pipeline:**
   * In `application/main.py`: `CORSMiddleware` $\to$ `RequestIdMiddleware` (`application/logging_config.py`) $\to$ `RateLimitMiddleware` (`core/rate_limit.py`) $\to$ Route Handlers.

---

## 6. Additional Files for Subsequent Audit Phases

While Phase 1 is completely self-contained for core configuration and authentication, Claude will need the following files in subsequent phases:

* **Phase 2 (Database & Reservations):**
  * Database Session & Engine: `backend/app/db/session.py`
  * Migrations: `backend/app/db/migrations/versions/0001_extensions.py` to `0007_ops_audit.py`
  * Parking & Bay Infrastructure: `backend/app/models/infra.py`, `backend/app/modules/parking/*`
  * Reservation Engine & GiST Constraints: `backend/app/models/reservation.py`, `backend/app/modules/reservations/*`
  * Commercial Loading: `backend/app/modules/loading/*`, `backend/app/models/business.py`
* **Phase 3 (Availability & Forecasting):**
  * Monte Carlo Simulation: `backend/app/modules/availability/monte_carlo.py`
  * Availability Service: `backend/app/modules/availability/service.py`
  * Recommendations: `backend/app/modules/recommend/*`
  * Travel Time Calculation: `backend/app/modules/availability/travel_time.py`
* **Phase 4 (Operations, Admin, Lifecycle & Tests):**
  * Background Lifecycle Worker: `backend/app/workers/lifecycle_job.py`
  * Admin & Audit: `backend/app/modules/admin/*`, `backend/app/modules/audit/*`
  * Integration Test Suite: `backend/tests/integration/*`
  * Demo Seeder: `scripts/seed_demo.py`

---

## 7. Instructions for Claude

1. Review `technical-audit-dossier.md` for a comprehensive technical breakdown of every function, security configuration, and known potential bug vectors.
2. Review the source files directly in `core/`, `application/`, and `authentication/`.
3. Focus your Phase 1 audit on:
   - Cryptographic edge cases (Argon2id parameters, timing safety, constant-time comparisons).
   - JWT claims validation, expiry handling, and token replay/family revocation logic.
   - Race conditions in the token rotation algorithm.
   - Role-based authorization coverage and default account approval logic.
   - Exception handling and error envelope uniformity.
   - IP rate limiting edge cases in reverse-proxy environments.
