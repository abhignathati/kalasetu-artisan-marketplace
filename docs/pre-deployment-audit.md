# Phase 1: Pre-Deployment Project Audit Report

**Project**: AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans (KalaSetu)  
**Audit Date**: 2026-11-26  
**Workspace**: `C:\Users\abhig\artisan-marketplace`

---

## 1. Summary of Current Status

- **Frontend**: React `19.3.1` + Vite `8.3.6` + React Router DOM `7.18.5` + Axios `1.21.0`. Production build (`npm run build`) succeeds (`dist/` generated in 2.37s, 0 errors); `oxlint` reports 0 errors and 247 warnings.
- **Backend**: Python `3.11.9` + Flask `3.1.3` + Flask-SQLAlchemy `3.1.1` + Flask-JWT-Extended `4.7.4` + Psycopg `3.3.8`.
- **Database**: Local PostgreSQL (`artisan_marketplace`) has all 25 tables created from `database/schema.sql` and 13 migrations (`001`–`013`).
- **Tests**:
  - `backend/tests/run_all_milestones.py` (177 tests across Milestones 3–15): **176 passed, 1 failed** (`Milestone12OrderTests.test_05_artisan_cannot_order_own_product` — expects HTTP `400`, receives HTTP `403` because `/api/orders` enforces `@role_required('buyer')`).
  - Standalone suites `test_cart_role_authorization.py` (8 tests) and `test_marketplace_genuine_filtering.py` (8 tests): **16/16 passed**.
- **Git Repository**: Local `.git` exists on branch `master` with **0 commits** (all files untracked) and **no remote configured**.

---

## 2. Detailed 14-Point Audit Findings

| # | Area | Current State | Status / Findings |
|---|---|---|---|
| 1 | `frontend/package.json` | React 19.3.1, Vite 8.3.6, Router 7.18.5, Axios 1.21.0, Lucide, Recharts | Ready; no missing dependencies. |
| 2 | Vite Configuration | `frontend/vite.config.js` uses `@vitejs/plugin-react` with defaults | Ready; single large JS chunk (`1,648.51 kB`) triggers chunk-size warning (safe to optimize/note). |
| 3 | `backend/requirements.txt` | 19 packages (`Flask`, `Flask-SQLAlchemy`, `Flask-JWT-Extended`, `flask-cors`, `psycopg`, `pillow`, `requests`, etc.) | **Blocker**: Missing `gunicorn` for Linux WSGI production serving and optional cloud image storage support. |
| 4 | Flask Entry Point | `backend/app.py` exposes `app = create_app(os.getenv('FLASK_ENV', 'development'))`; dev runner binds `127.0.0.1:5000` | Ready for WSGI import (`app:app`); note unrelated stray folder `backend/finguard/` exists inside `backend/` and is unused by this project. |
| 5 | Database Migrations | `database/schema.sql` + `001`–`013` SQL files | All 25 tables exist locally; needs a clean ordered migration runner/instructions for empty cloud PostgreSQL databases (Neon). |
| 6 | PostgreSQL Connection | `backend/config.py` uses `DATABASE_URL` with `postgresql+psycopg://` | **Blocker**: Managed hosts (Neon/Render) supply `postgres://` or `postgresql://` URLs. Since `psycopg2` is not installed (only `psycopg` v3), `DATABASE_URL` must be normalized to `postgresql+psycopg://` and support `sslmode=require`. |
| 7 | Auth & JWT Config | Access token in JS memory (`api.js`), refresh token in `HttpOnly` cookie (`refresh_token_cookie`); `AuthContext` calls `/api/auth/refresh` on page load | **Blocker**: `JWT_COOKIE_SAMESITE` is hardcoded to `'Lax'`. Cross-domain Vercel → Render deployments block `SameSite=Lax` cookies; production needs `SameSite=None` + `Secure=True`. Also `ProductionConfig` inherits hardcoded dev fallback secrets if env vars are unset, and some `@jwt_required()` routes in `enquiry.py`, `order.py`, and `recommendation.py` do not explicitly block deactivated users (`is_active=False`). |
| 8 | CORS Configuration | `backend/app/__init__.py` applies `CORS_ORIGINS` to `/api/*` with `supports_credentials=True` | Ready once `CORS_ORIGINS` is set to the deployed Vercel URL(s); ensure `CORS_ORIGINS` trims trailing slashes and never uses `*` with credentials. |
| 9 | File Upload & Image Storage | `artisan_service.py` & `image_enhancement_service.py` validate JPG/PNG/WEBP <= 5 MB via Pillow and write UUID files to `backend/uploads/products/` | **Blocker**: Render Free Tier uses an ephemeral filesystem — local uploads/enhanced images are wiped on redeploy/sleep. Cloud storage (e.g., Cloudinary) is needed for persistence, and `AICatalogService` + `ImageEnhancementService` must support reading `https://` image URLs instead of assuming local disk paths. |
| 10 | AI Service Configuration | `AICatalogService`, `PricingAnalysisService`, `MarketOpportunityService` call Gemini REST (`v1beta`, default `gemini-1.5-flash`) & OpenAI (`gpt-4o-mini`) via `requests`; voice uses browser Web Speech API | **Warning**: `gemini-1.5-flash` may be deprecated on `v1beta`; default/fallback handling should support current Gemini models (`gemini-2.5-flash` / `gemini-2.0-flash`), handle HTTP 429/5xx cleanly, and never leak raw internal config/paths. |
| 11 | Environment Variables | `.gitignore` excludes `.env`; `backend/.env` & `frontend/.env` exist locally | `frontend/.env.example` currently contains `http://localhost:5000/api` instead of a placeholder production URL. `backend/.env.example` needs production variable documentation (`JWT_COOKIE_SAMESITE`, `CLOUDINARY_*`, etc.). |
| 12 | Git Repository Status | Branch `master`, 0 commits, no remote | User must commit and push to GitHub before connecting Render/Vercel. |
| 13 | Existing Tests | 177 tests in `run_all_milestones.py` + 16 tests in 2 standalone files | **1 failing test** (`test_05_artisan_cannot_order_own_product` in `test_milestone_12_orders.py`: `403 != 400`). |
| 14 | Production Build & Security | `vite build` passes; no `vercel.json`, no `render.yaml`/`Procfile`, no catch-all React `*` route | **Blockers**: Missing Vercel SPA rewrite (`vercel.json`), missing Render config, `admin.py`/`marketplace.py` crash (`500`) on non-integer `limit` query param, `ApiStatus.jsx` hardcodes `port 5000`, `CatalogPreviewPage.jsx` shows `backend/.env` snippet, and multiple services return raw `str(e)` in `500` responses. |

---

## 3. Identified Deployment Blockers (Action Plan)

1. **Vercel SPA Routing (`vercel.json`) & Fallback Route**: Add `frontend/vercel.json` rewriting non-asset routes to `/index.html` and add a clean fallback route in `frontend/src/App.jsx`.
2. **Frontend Env & UI Messages**: Update `frontend/.env.example` to placeholder `https://your-backend-domain.example/api`; remove hardcoded `port 5000` / `backend/.env` internal hints from user-facing UI (`ApiStatus.jsx`, `CatalogPreviewPage.jsx`, `languages.js`).
3. **Database URL Normalization & SSL**: Normalize `postgres://` / `postgresql://` -> `postgresql+psycopg://` in `backend/config.py` for Neon/Render compatibility with `psycopg` v3 and SSL.
4. **Cross-Origin JWT Refresh Cookies**: Make `JWT_COOKIE_SAMESITE` configurable (default `'Lax'` in dev, `'None'` in `ProductionConfig` alongside `JWT_COOKIE_SECURE = True`).
5. **Production Secret Validation & Security Hardening**:
   - Prevent insecure fallback `SECRET_KEY` / `JWT_SECRET_KEY` in `ProductionConfig` (require explicit env vars when `FLASK_ENV=production`).
   - Enforce `user.is_active` across all `@jwt_required()` routes (`enquiry.py`, `order.py`, `recommendation.py`, `marketplace.py` optional auth where applicable) via a centralized check or helper.
   - Guard `int(request.args.get('limit', ...))` in `admin.py` and `marketplace.py`.
   - Sanitize `500` error responses and `/api/db-health` error details when `DEBUG=False` so internal stack traces, file paths, or DB details are never exposed.
   - Add `gunicorn` to `backend/requirements.txt` and provide `render.yaml` / `Procfile` / `runtime.txt`.
6. **Persistent Cloud Image Storage (Cloudinary + Local Fallback)**:
   - Integrate optional Cloudinary storage in `artisan_service.py` and `image_enhancement_service.py` when `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (or `CLOUDINARY_URL`) are configured, while preserving local disk storage for local dev and existing `/api/uploads/products/<filename>` URLs.
   - Update `AICatalogService` and `ImageEnhancementService` to support loading images from both `http(s)://` cloud URLs and local disk.
7. **AI Rate-Limit & Model Handling**:
   - Improve Gemini/OpenAI error handling (429 rate-limit message, timeout handling, no key leakage) and document current model defaults and API costs.
8. **Database Migration Runner & Docs**:
   - Add a safe idempotent SQL migration runner script (`database/apply_migrations.py`) that applies `schema.sql` + `001`–`013` in order without dropping or resetting existing tables/data.
   - Update `README.md`, create architecture documentation, database schema documentation, and deployment checklist.
9. **Fix Stale Regression Test & Re-verify**:
   - Inspect and align `test_05_artisan_cannot_order_own_product` (artisan calling `/api/orders` is blocked at route RBAC layer with 403, plus service-level self-purchase guard remains tested) and run full 193-test backend suite + frontend build.
