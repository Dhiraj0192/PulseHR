# PulseHR / SmartOffice — Production Readiness Audit

> Audited: 2026-07-05 | Scope: `realhr_backend/`, `hello_flutter/`, admin frontends

---

## Overall Verdict

**⚠️ Improvements In Progress.** Several critical security holes and monolithic complexity issues have been resolved. The backend has been hardened, but rate limiting, database migration centralization, and binary file storage migration are still outstanding before a full public production launch.

---

## Severity Legend
| Icon | Meaning |
|------|---------|
| 🔴 | **Critical** — Security hole or data-loss risk. Must fix before launch. |
| 🟠 | **High** — Reliability / deployment blocker. Fix before launch. |
| 🟡 | **Medium** — Important improvement for production health. |
| 🟢 | **Low** — Nice-to-have / polish. |

---

## 🔴 Critical Issues

### 1. [FIXED] Weak Default JWT Secrets in `env.js`
**Status:** **RESOLVED**
- Modified `src/config/env.js` to enforce strict validation for JWT secrets in production. The server now crashes at startup with clear warnings if secrets are missing, too short, or set to placeholder/default values.

---

### 2. [FIXED] `.env` File with Real Secrets Is Tracked
**Status:** **RESOLVED**
- Configured `.gitignore` to exclude `.env`, `.env.local`, `.env.production`, and `node_modules/`.
- Stopped tracking previously committed `.env` files using `git rm --cached` so secret configurations remain local and off version control.

---

### 3. [FIXED] `run_init_db.js` Has Hard-Coded Root Credentials
**Status:** **RESOLVED**
- Refactored database setup scripts in `scripts/run_init_db.js` to read configuration parameters dynamically via `dotenv` instead of relying on hardcoded insecure root accounts.

---

### 4. [FIXED] CORS Is Open to All Origins
**Status:** **RESOLVED**
- Restricted CORS in `src/app.js` to specific whitelisted origins provided via the `ALLOWED_ORIGINS` environment variable when in production mode, protecting API routes from cross-site request forgery.

---

### 5. Binary File Data Stored in MySQL `LONGTEXT` Columns
**Files:** `employee.routes.js`, `admin/` route submodules — multiple columns

Avatars, documents, payroll proof images, and task attachments are stored as base64 strings in `LONGTEXT` columns. This:
- Bloats the DB massively (a 1MB file becomes 1.3MB of text)
- Makes SELECT queries extremely slow (all that base64 is loaded into memory even when you only want metadata)
- Will eventually hit MySQL packet size / memory limits in production

**Fix:** Store files in an object storage service (AWS S3, Cloudflare R2, or even a local disk path) and save only the URL/path in the database.

---

## 🟠 High Issues

### 6. No Rate Limiting on Auth Endpoints
**File:** `realhr_backend/src/routes/auth.routes.js`

The `/api/auth/login` endpoint has no brute-force protection. An attacker can try millions of passwords in seconds.

**Fix:** Add `express-rate-limit`:
```js
import rateLimit from 'express-rate-limit';
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
router.post('/login', loginLimiter, async (req, res, next) => { ... });
```

---

### 7. No Input Validation / Sanitization Library
**Files:** All route files

Request bodies are destructured directly (e.g., `const { email, password } = req.body`) with minimal validation. There is no schema validation (Zod, Joi, etc.), meaning:
- Malformed inputs can cause unexpected DB errors that leak schema info
- Numeric fields like `officeLatitude` aren't validated before being passed to MySQL

**Fix:** Add `zod` or `joi` and define schemas for each route's body.

---

### 8. Schema Migration Runs on Every Request (Not at Startup)
**Files:** `attendance-admin.routes.js`, `employee.routes.js`, etc.

Route handlers execute `ensureXxxSchema()` functions that run `ALTER TABLE` / `CREATE TABLE` on the first request using local booleans as guards.
Problems:
- In multi-process deployments (PM2 clusters, Kubernetes), multiple processes will race to run the same migrations simultaneously, potentially corrupting the schema.
- The DB migration logic is scattered.

**Fix:** Run all migrations in a single script at startup, before the HTTP server starts. Remove `ensureXxxSchema()` calls from route handlers.

---

### 9. [FIXED] `morgan('dev')` Used in Production Logging
**Status:** **RESOLVED**
- Configured Morgan log format to dynamically switch to `combined` for production environments, ensuring compatibility with standard log aggregators.

---

### 10. No Process Manager / Crash Recovery
**Files:** `package.json` scripts

The `start` script is just `node src/server.js`. If the process crashes in production, it stays down until someone manually restarts it.

**Fix:** Use PM2 (`pm2 start src/server.js --name pulsehr`) or a Dockerfile with a restart policy. Add a `pm2.config.js` to the repo.

---

### 11. Flutter App: API Base URL Is Hard-Coded
**File:** `hello_flutter/lib/src/core/` (app_config.dart / api_client.dart)

The API base URL points to a local/dev server. When deployed, this will fail for all real users.

**Fix:** Use Flutter's `--dart-define` or `flutter_dotenv` to inject the base URL per environment:
```dart
const apiBase = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://10.0.2.2:3000');
```

---

## 🟡 Medium Issues

### 12. [FIXED] No Helmet.js (Missing Security Headers)
**Status:** **RESOLVED**
- Installed `helmet` and registered the middleware globally in `src/app.js` to establish standard HTTP security headers (CSP, HSTS, X-Frame-Options, etc.).

---

### 13. [FIXED] No Request Size Validation on File Uploads
**Status:** **RESOLVED**
- Lowered the global payload limit in `src/app.js` to `1mb`.
- Created and configured a local `largeBody` parser (up to `12mb`) that is only loaded on specific routes requiring base64 upload data (e.g. avatars, task attachments, documents, payroll proofs).

---

### 14. [FIXED] Duplicate Schema Functions Across Route Files
**Status:** **RESOLVED**
- Created centralized libraries (`src/lib/admin-helpers.js`, `src/lib/task-helpers.js`, `src/lib/schema-helpers.js`, `src/lib/ai-helpers.js`) to host shared schema initialization and task processing helpers.
- Updated `employee.routes.js` and all admin sub-routes to import functions from these libraries, removing duplicate implementations.

---

### 15. [FIXED] `admin.routes.js` Is a 2,900-Line Monolith
**Status:** **RESOLVED**
- Decomposed the 2,925-line monolith into 14 distinct route files organized inside the new `src/routes/admin/` folder, managed by a centralized assembler router.

---

### 16. [FIXED] AI/LLM SQL Injection Vector
**Status:** **RESOLVED**
- Hardened the `validateReadOnlySql()` function in `ai-helpers.js` to reject `UNION` keywords and multi-statement queries (`;`).
- Implemented an allowlist validator that blocks execution of any LLM-generated SQL referencing system catalogs or unauthorized schemas.

---

### 17. Flutter App Has No Tests
**File:** `hello_flutter/test/widget_test.dart`

The test file only has the default Flutter counter widget test from the template — no real tests for auth, API calls, or widget behavior.

**Fix:** Add widget tests for at minimum: login flow, attendance check-in, and leave submission.

---

### 18. [FIXED] `pulsehr_native/` (React Native) Is Untracked Clutter
**Status:** **RESOLVED**
- Deleted the entire deprecated React Native workspace directory (`pulsehr_native/`) to clean up the repository.

---

## 🟢 Low / Polish Issues

| # | Issue | File | Fix | Status |
|---|-------|------|-----|--------|
| 19 | No `engines` field in `package.json` | `package.json` | Add `"engines": { "node": ">=20" }` | Open |
| 20 | `NODE_ENV=development` hardcoded in `.env` | `.env` | Set to `production` in production `.env` | Open |
| 21 | No health check endpoint for DB | `app.js` | Extend `/health` to ping DB and return `{ db: 'ok' }` | Open |
| 22 | Flutter app description is placeholder | `pubspec.yaml` line 2 | Change `"A new Flutter project."` to a real description | Open |
| 23 | `morgan` logs to stdout only | `app.js` | In production, also write to a log file or structured logger | Open |
| 24 | No `.dockerignore` / `Dockerfile` | root | Add for containerized deployments | Open |

---

## Summary Scorecard

| Category | Score | Notes |
|----------|-------|-------|
| **Security** | 7/10 | CORS restricted, JWT startup validation added, Helmet headers set. Rate limiting still outstanding. |
| **Reliability** | 6/10 | Morgan production format updated. Process monitoring and race-free migrations still needed. |
| **Code Quality** | 9/10 | Monolith decomposed into modular domain routes; duplicates extracted to common helpers. |
| **Database** | 4/10 | Binary blobs are still stored in MySQL; migration scripts are still run in routes rather than startup. |
| **Flutter App** | 6/10 | Clean architecture, but hard-coded URLs and tests are still missing. |
| **DevOps/Infra** | 5/10 | Git repository cleaned, secrets untracked. PM2 configs and Docker containers are open tasks. |
