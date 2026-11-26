# Production Deployment Checklist

Use this checklist before, during, and after deploying **KalaSetu (Artisan Marketplace)** to **Neon** (PostgreSQL), **Cloudinary** (Images), **Render** (Flask API), and **Vercel** (React Frontend).

---

## 1. Pre-Deployment Preparation (Local Verification)
- [ ] Run backend regression suite: `cd backend && .\venv\Scripts\python.exe tests/run_all_milestones.py` (all tests pass).
- [ ] Run standalone backend tests: `.\venv\Scripts\python.exe -m unittest tests/test_cart_role_authorization.py tests/test_marketplace_genuine_filtering.py -v`.
- [ ] Run frontend lint & production build: `cd frontend && npm run lint && npm run build`.
- [ ] Verify `.gitignore` excludes `.env`, `.env.*`, `venv/`, `node_modules/`, and `backend/uploads/products/*`.
- [ ] Verify `git status` has no `.env` files, API keys, passwords, or private data staged.
- [ ] Commit and push the repository to your private/public GitHub repository.

## 2. Cloud Database Setup (Neon PostgreSQL)
- [ ] Create a Neon project and PostgreSQL 17/18 database (`artisan_marketplace`).
- [ ] Copy the Neon connection string (`postgresql://...sslmode=require`).
- [ ] Run migrations safely from your local terminal (never drop/reset production tables):
  ```powershell
  cd C:\Users\abhig\artisan-marketplace
  .\backend\venv\Scripts\python.exe database\apply_migrations.py --database-url "postgresql://<user>:<pass>@<neon-host>/<db>?sslmode=require" --apply --verify
  ```
- [ ] Confirm `All 25 required tables verified.` in output.

## 3. Persistent Image Storage Setup (Cloudinary)
- [ ] Create a free Cloudinary account.
- [ ] Copy `Cloud Name`, `API Key`, and `API Secret` from the Cloudinary Console.
- [ ] Keep secrets out of Git; add them only in Render Environment Variables.

## 4. Backend Deployment (Render Web Service)
- [ ] Create a Web Service on Render connected to the GitHub repo (or use `render.yaml` Blueprint).
- [ ] Confirm settings:
  - **Root Directory**: `backend`
  - **Runtime**: Python `3.11.9`
  - **Build Command**: `pip install -r requirements.txt`
  - **Start Command**: `gunicorn -w 2 --timeout 90 -b 0.0.0.0:$PORT app:app`
  - **Health Check Path**: `/api/health`
- [ ] Set all required Environment Variables in Render:
  - `FLASK_ENV=production`
  - `FLASK_DEBUG=False`
  - `SECRET_KEY=<32+ char random secret>`
  - `JWT_SECRET_KEY=<32+ char random secret>`
  - `JWT_COOKIE_SECURE=True`
  - `JWT_COOKIE_SAMESITE=None`
  - `DATABASE_URL=<Neon connection URL with ?sslmode=require>`
  - `CORS_ORIGINS=https://<your-vercel-app>.vercel.app` (update after Vercel deploy if needed)
  - `GEMINI_API_KEY=<your Gemini API key>`
  - `GEMINI_MODEL=gemini-2.5-flash`
  - `CLOUDINARY_CLOUD_NAME=<cloud_name>`
  - `CLOUDINARY_API_KEY=<api_key>`
  - `CLOUDINARY_API_SECRET=<api_secret>`
- [ ] Deploy and verify `GET https://<render-url>/api/health` and `GET https://<render-url>/api/db-health` return HTTP `200`.

## 5. Frontend Deployment (Vercel)
- [ ] Import the GitHub repository into Vercel.
- [ ] Set **Root Directory** to `frontend` (`vercel.json` is already inside `frontend/`).
- [ ] Set Environment Variable in Vercel:
  - `VITE_API_BASE_URL=https://<render-url>/api`
- [ ] Deploy and copy the live Vercel URL (`https://<your-app>.vercel.app`).
- [ ] Confirm Render's `CORS_ORIGINS` matches the exact Vercel URL (and redeploy Render if `CORS_ORIGINS` changed).

## 6. Post-Deployment Smoke Checks & Admin Bootstrap
- [ ] Create the initial Admin account securely using Render Shell (never auto-promote or hardcode passwords):
  ```bash
  flask --app app create-admin
  ```
- [ ] Open `https://<your-app>.vercel.app/test` and confirm Backend & Database status show healthy/connected.
- [ ] Open nested routes directly (e.g., `/marketplace`, `/login`, `/artisan/dashboard`) and refresh the browser (verifies `vercel.json` SPA rewrites).
- [ ] Test Artisan registration/login, page refresh (verifies `SameSite=None; Secure` HttpOnly cookie), product image upload (verifies Cloudinary `https://res.cloudinary.com/...` URL), image enhancement, and AI catalog generation (verifies Gemini API key).
- [ ] Test Buyer marketplace browsing, cart, enquiry, and order creation; verify Artisan & Admin RBAC boundaries return `403` for unauthorized roles.
