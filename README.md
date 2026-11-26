# KalaSetu — AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans

**KalaSetu** is a full-stack ethical craft marketplace and AI empowerment platform that helps traditional and marginalized Indian artisans digitize their handmade creations using voice descriptions in **English**, **Telugu (తెలుగు)**, and **Hindi (हिन्दी)**, enhance mobile photographs, calculate fair living-wage prices, discover verified market opportunities, and connect directly with buyers.

---

## 1. Project Overview

Marginalized rural artisans often lose 40–70% of craft value to intermediaries due to language barriers, lack of digital cataloging skills, low-light mobile photography, and limited access to fair-trade pricing benchmarks. KalaSetu bridges this gap by combining accessible multilingual voice-guided catalog creation, grounded multimodal Vision AI, non-destructive image enhancement, transparent cost-plus pricing analysis, direct buyer-artisan enquiries and orders, and comprehensive platform governance.

---

## 2. Problem Statement

- Traditional artisans struggle to write compelling e-commerce product listings in English or structure technical product specifications.
- Unstandardized mobile photos taken indoors reduce buyer trust and conversion rates.
- Without transparent cost-plus and market comparable insights, artisans frequently underprice hours of skilled handcrafting.
- Lack of direct digital linkage forces reliance on middlemen and limits visibility into exhibitions, GI clusters, and government craft networks.

---

## 3. Objectives

1. **Multilingual Accessibility**: Provide end-to-end UI and voice-assisted catalog creation in **English**, **Telugu (`te`)**, and **Hindi (`hi`)**.
2. **AI-Assisted Smart Cataloging**: Analyze actual uploaded craft photos and verbatim artisan voice transcripts using multimodal Vision AI without fabricating certifications or false claims.
3. **Non-Destructive Visual Enhancement**: Improve mobile product photos via Pillow-based adaptive lighting, weave sharpening, and studio framing while always preserving the original image.
4. **Fair Pricing & Market Linkage**: Combine raw materials, fair hourly labor, and verified craft benchmarks to prevent underpricing, and surface grounded market channels (ONDC, TRIFED, State Emporiums, Craft Melas).
5. **Secure Multi-Role Marketplace**: Enforce strict RBAC, multi-tenant data isolation, atomic order inventory locking, and immutable administrative audit logging.

---

## 4. Target Users

| Role | Capabilities |
|---|---|
| **Artisan** | Multilingual onboarding, voice & photo upload, AI image enhancement, AI catalog generation/editing/publishing, fair pricing calculator, market opportunity tracker, enquiry inbox, order fulfillment |
| **Buyer** | Public & personalized marketplace browsing, faceted search, safe artisan storefronts, enquiry threads, exclusive shopping cart, atomic order placement & tracking, recommendation preferences/feedback |
| **Admin** | Platform dashboard & analytics, user activation/deactivation (with sole-admin lockout protection), artisan verification, product moderation, order intervention, enquiry metadata oversight, immutable audit logs |

---

## 5. Key Features

- **Multilingual UI & Voice Input**: Full English, Telugu, and Hindi translation dictionaries plus Web Speech API voice capture (`en-IN`, `te-IN`, `hi-IN`).
- **AI Vision Catalog Generator**: Generates culturally authentic titles, descriptions, maker stories, highlights, tags, and pricing insights via Google Gemini (with OpenAI fallback).
- **Non-Destructive Image Enhancement**: 5 artisan presets (*Studio Balanced*, *Crisp Detail & Weave*, *Studio Light & Bright*, *Natural Dye Richness*, *Studio Clean Framing*) with interactive Before/After comparison.
- **Evidence-Based Fair Pricing Engine**: Synthesizes material cost, labor hours, fair hourly wage, and market comparables into a transparent recommended range.
- **Market Opportunities & Insights**: Grounded directory of verified craft exhibitions, export councils, and co-ops with bookmarking and seasonal calendars.
- **Buyer Marketplace, Cart & Orders**: Real-product-only marketplace (`is_demo = FALSE`), buyer-exclusive cart, `SELECT ... FOR UPDATE` inventory reservation, and full order status lifecycle.
- **Admin Governance Console**: Complete oversight across users, artisans, products, orders, enquiries, analytics, and audit logs.

---

## 6. Technology Stack

- **Frontend**: React `19.3.1`, Vite `8.3.6`, React Router DOM `7.18.5`, Axios `1.21.0`, Lucide React, Recharts
- **Backend**: Python `3.11.9`, Flask `3.1.3`, Gunicorn `23.0.0`, Flask-SQLAlchemy `3.1.1`, Flask-JWT-Extended `4.7.4`, Flask-CORS `6.0.5`, Pillow `13.0.0`, Requests `2.34.2`
- **Database**: PostgreSQL `18` via Psycopg `3.3.8` (`postgresql+psycopg://`)
- **AI Services**: Google Gemini API (`gemini-2.5-flash` default) with optional OpenAI fallback (`gpt-4o-mini`); Browser Web Speech API for client-side voice-to-text
- **Image Storage**: Cloudinary CDN (production) with automatic local disk fallback (`backend/uploads/products/`) for local development
- **Hosting Targets**: Vercel (Frontend), Render (Backend), Neon (Managed PostgreSQL)

---

## 7. System Architecture

```
React 19 + Vite SPA (Vercel)
        │  HTTPS JSON + HttpOnly Refresh Cookie (CORS)
        ▼
Python Flask REST API + Gunicorn (Render)
        ├──► Managed PostgreSQL 18 (Neon, SSL required)
        ├──► Google Gemini / OpenAI Vision API (Backend-only keys)
        └──► Cloudinary Object Storage (Persistent Product Images)
```

Detailed diagrams and flows are documented in [docs/architecture.md](docs/architecture.md) and [docs/database-schema.md](docs/database-schema.md).

---

## 8. Local Setup & Development Commands

### Prerequisites
- **Node.js** 18+ and **npm**
- **Python** 3.11+
- **PostgreSQL** 18 (running locally on port `5432`)

### A. PostgreSQL Setup & Migrations (Local)
1. Create the local database:
   ```powershell
   & "C:\Program Files\PostgreSQL\18\bin\createdb.exe" -U postgres artisan_marketplace
   ```
2. Apply `database/schema.sql` and all 13 migrations (`001`–`013`) safely:
   ```powershell
   cd C:\Users\abhig\artisan-marketplace
   .\backend\venv\Scripts\python.exe database\apply_migrations.py --apply --verify
   ```

### B. Backend Setup (Flask)
```powershell
cd C:\Users\abhig\artisan-marketplace\backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# Edit backend/.env with your local PostgreSQL password, secret keys, and GEMINI_API_KEY
python app.py
```
Backend dev server runs at `http://localhost:5000`.

### C. Frontend Setup (React + Vite)
```powershell
cd C:\Users\abhig\artisan-marketplace\frontend
npm install
copy .env.example .env
# Set VITE_API_BASE_URL=http://localhost:5000/api in frontend/.env for local development
npm run dev
```
Frontend dev server runs at `http://localhost:5173`.

### D. Create an Admin Account (Controlled CLI)
```powershell
cd C:\Users\abhig\artisan-marketplace\backend
.\venv\Scripts\python.exe -m flask --app app create-admin
```

---

## 9. Environment Variables

### Backend (`backend/.env` locally / Render Environment Variables in production)
| Variable | Purpose | Production Value / Example |
|---|---|---|
| `FLASK_ENV` | Selects config profile | `production` |
| `FLASK_DEBUG` | Controls debug mode | `False` |
| `SECRET_KEY` | Flask session/signing key | 32+ byte random secret |
| `JWT_SECRET_KEY` | JWT signing key | 32+ byte random secret |
| `JWT_COOKIE_SECURE` | HTTPS-only refresh cookie | `True` |
| `JWT_COOKIE_SAMESITE` | Cross-site cookie policy | `None` (required for Vercel → Render) |
| `DATABASE_URL` | PostgreSQL connection URL | `postgresql+psycopg://user:pass@neon-host/db?sslmode=require` |
| `CORS_ORIGINS` | Allowed frontend origin(s) | `https://your-app.vercel.app` |
| `GEMINI_API_KEY` | Google Gemini API key (backend-only) | Provided via AI Studio |
| `GEMINI_MODEL` | Gemini model ID | `gemini-2.5-flash` |
| `OPENAI_API_KEY` | Optional OpenAI fallback key | Optional |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name | Required on ephemeral hosts like Render |
| `CLOUDINARY_API_KEY` | Cloudinary API key | Required on ephemeral hosts like Render |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | Required on ephemeral hosts like Render |

### Frontend (`frontend/.env` locally / Vercel Environment Variables in production)
| Variable | Purpose | Value / Example |
|---|---|---|
| `VITE_API_BASE_URL` | Backend API base URL | `https://your-backend.onrender.com/api` |

> **Security Note**: Never place API keys, database URLs, or JWT secrets in `VITE_*` variables. All `VITE_*` values are bundled into public browser JavaScript.

---

## 10. Database Migration Instructions (Production / Neon)

1. Provision a managed PostgreSQL database on **Neon** (free tier) and copy its SSL connection string.
2. Run the non-destructive migration script once from your workstation:
   ```powershell
   .\backend\venv\Scripts\python.exe database\apply_migrations.py --database-url "postgresql://<user>:<pass>@<neon-host>/<db>?sslmode=require" --apply --verify
   ```
3. Never run `DROP DATABASE`, `TRUNCATE`, or seed fake test records into production.

---

## 11. AI Service Configuration & Limitations

- **Providers**: Primary Vision/Text generation via Google Gemini (`generativelanguage.googleapis.com/v1beta`), with optional OpenAI fallback.
- **Free-Tier Limits & Costs**:
  - Gemini API free tier enforces per-minute and daily request/token quotas (HTTP `429` if exceeded); pricing analysis and market opportunity recommendations gracefully fall back to localized deterministic templates when external AI is unavailable, while AI catalog generation returns a clear retry message.
  - Web Speech API voice transcription relies on browser support (best in Chromium/Chrome/Edge on desktop and Android; unsupported browsers show a manual text transcript fallback).

---

## 12. Deployment Architecture & Steps

- **Frontend (Vercel)**: `frontend/vercel.json` configures Vite build (`npm run build` → `dist/`) and SPA rewrites so all nested routes (`/marketplace`, `/artisan/dashboard`, `/admin/*`) resolve directly on page reload.
- **Backend (Render)**: `render.yaml`, `backend/Procfile`, and `backend/runtime.txt` configure Python `3.11.9` + Gunicorn (`gunicorn -w 2 --timeout 90 -b 0.0.0.0:$PORT app:app`) with `/api/health` monitoring.
- **Database (Neon)**: Managed serverless PostgreSQL with `sslmode=require` and automatic `postgresql+psycopg://` normalization in `backend/config.py`.
- **Image Storage (Cloudinary)**: Persistent HTTPS CDN URLs (`res.cloudinary.com`) so uploaded and enhanced craft photos survive Render container restarts.

Follow the step-by-step instructions in [docs/deployment-checklist.md](docs/deployment-checklist.md).

---

## 13. Security Considerations

- `DEBUG=False` enforced in `ProductionConfig`; unhandled exceptions return sanitized JSON without stack traces.
- `create_app('production')` refuses to boot with default development `SECRET_KEY`, `JWT_SECRET_KEY`, or missing `DATABASE_URL`.
- In-memory JWT access tokens paired with `HttpOnly`, `Secure`, `SameSite=None` refresh cookies and PostgreSQL `jwt_blocklist` revocation.
- Strict `@role_required(...)` and `get_active_user()` enforcement across endpoints so deactivated users (`is_active=FALSE`) are blocked immediately.
- Multi-tenant ownership checks on artisan products, catalogues, enquiries, orders, and buyer cart items.
- Pillow magic-byte validation, 5 MB file cap, UUID filenames, and `secure_filename` containment prevent malicious uploads and path traversal.
- Security response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`).

---

## 14. Testing Instructions

```powershell
# Complete Backend Regression Suite (Milestones 3–15)
cd C:\Users\abhig\artisan-marketplace\backend
.\venv\Scripts\python.exe tests\run_all_milestones.py

# Additional Standalone Authorization & Marketplace Filtering Suites
.\venv\Scripts\python.exe -m unittest tests\test_cart_role_authorization.py tests\test_marketplace_genuine_filtering.py -v

# Frontend Lint & Production Build
cd C:\Users\abhig\artisan-marketplace\frontend
npm run lint
npm run build
```

---

## 15. Known Limitations

- **Render Free Tier Cold Starts**: Free Render web services spin down after 15 minutes of inactivity, causing a 30–50 second delay on the first request.
- **Web Speech API Browser Support**: Live voice transcription requires a browser supporting `SpeechRecognition` / `webkitSpeechRecognition` (e.g., Chrome/Edge); Firefox/older browsers fall back to editable text input.
- **Frontend Bundle Size**: The compiled Vite JS bundle exceeds 500 kB (`recharts` + all role pages in one chunk); route-level lazy loading (`React.lazy`) can split chunks further in future.
- **Unrelated Directory**: `backend/finguard/` exists inside `backend/` from an unrelated service and is ignored by the KalaSetu Flask entrypoint (`backend/app.py`).

---

## 16. Screenshots

*(Add screenshots of the live deployed application after completing Vercel + Render deployment:)*
- Landing Page & Multilingual Switcher (`en` / `hi` / `te`)
- Artisan Voice & Image Upload + Non-Destructive Enhancement Slider
- AI Multilingual Catalog Preview & Fair Pricing Analysis
- Buyer Marketplace, Cart & Order Tracking
- Admin Governance & Analytics Dashboard

---

## 17. Future Enhancements

- Route-based code splitting (`React.lazy` + `Suspense`) to reduce initial JS bundle size.
- Online payment gateway integration (Razorpay / UPI) with webhook verification.
- Server-side Speech-to-Text fallback (Whisper / Gemini Audio) for browsers without Web Speech API support.
- Automated Alembic migration tracking and CI/CD GitHub Actions test pipelines.
