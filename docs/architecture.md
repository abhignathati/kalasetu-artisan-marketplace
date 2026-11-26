# System Architecture Documentation

**Project**: KalaSetu — AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans  
**Stack**: React 19 (Vite) + Python Flask (Gunicorn) + PostgreSQL 18 (Neon) + Gemini Vision AI + Cloudinary

---

## 1. High-Level Production Architecture

```mermaid
flowchart LR
    U["User Browser<br/>(Artisan / Buyer / Admin)<br/>Web Speech API (te / hi / en)"]
    FE["React 19 + Vite SPA<br/>(Vercel Static Hosting)<br/>In-Memory Access Token + SPA Routing"]
    BE["Python Flask REST API<br/>(Render + Gunicorn WSGI)<br/>RBAC + JWT + Pillow Enhancement"]
    DB["Managed PostgreSQL 18<br/>(Neon Cloud DB, SSL Required)<br/>25 Tables + Audit Logs + JWT Blocklist"]
    AI["AI Vision & Text Service<br/>(Google Gemini 2.5 Flash / OpenAI Fallback)<br/>Catalog, Pricing & Market Insights"]
    IMG["Persistent Image Storage<br/>(Cloudinary CDN)<br/>Original & Enhanced Product Photos"]

    U -->|"HTTPS / Browser"| FE
    FE -->|"HTTPS JSON + HttpOnly Cookie<br/>(CORS Restricted)"| BE
    BE -->|"SQLAlchemy + Psycopg 3<br/>(postgresql+psycopg:// ... sslmode=require)"| DB
    BE -->|"HTTPS REST API<br/>(Backend-Only API Keys)"| AI
    BE -->|"Signed HTTPS Upload"| IMG
    FE -->|"Direct HTTPS Image Load"| IMG
```

---

## 2. Core Request & Data Flows

### 2.1 Authentication & Cross-Origin Session Flow
1. User signs in via `POST /api/auth/login` or registers via `POST /api/auth/register`.
2. Flask verifies credentials (`werkzeug.security`), returns a short-lived JWT `access_token` in JSON (stored strictly in React memory — never `localStorage`), and sets an `HttpOnly`, `Secure`, `SameSite=None` `refresh_token_cookie`.
3. On page reload, `AuthContext` calls `POST /api/auth/refresh` with `withCredentials: true` to silently obtain a new access token.
4. On logout (`POST /api/auth/logout`), both token JTIs are persisted to PostgreSQL `jwt_blocklist` for immediate server-side revocation.
5. Every protected endpoint enforces `@role_required(...)` or `get_active_user()`, blocking deactivated accounts (`is_active = FALSE`) immediately.

### 2.2 Smart Cataloging & Image Enhancement Flow
1. Artisan uploads a craft photo (`POST /api/artisan/products/upload`) and optionally records a Telugu, Hindi, or English voice transcript via the browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`).
2. Flask validates extension (`.jpg`, `.jpeg`, `.png`, `.webp`), size (`<= 5 MB`), and Pillow magic-byte integrity, generates a UUID filename, and stores the photo in Cloudinary (production) or `backend/uploads/products/` (local dev).
3. Non-destructive Pillow enhancement (`POST /api/artisan/images/enhance`) applies EXIF orientation correction, adaptive luminance balancing, UnsharpMask weave sharpening, and natural dye preservation, saving a separate `_enhanced.jpg` asset without overwriting the original.
4. AI catalog generation (`POST /api/artisan/products/<id>/generate-catalog`) reads the image bytes (from Cloudinary or local disk) and sends a grounded multimodal prompt to Google Gemini (or OpenAI fallback) using backend-only API keys, saving the draft catalog to `product_catalogs`.

### 2.3 Marketplace, Enquiries, Orders & Governance Flow
- **Public Marketplace**: Serves only active, non-demo (`is_demo = FALSE`), `listed`/`approved` products and safe artisan storefronts (never exposing emails, phone numbers, or password hashes).
- **Enquiries & Orders**: Authenticated buyers send enquiries (`buyer_enquiries` + `enquiry_messages`), manage their exclusive cart (`cart_items`), and place orders (`orders` + `order_items`) using PostgreSQL `SELECT ... FOR UPDATE` row locking to prevent overselling.
- **Admin Governance**: Protected `/api/admin/*` routes allow user activation/deactivation (with sole-admin lockout protection), artisan verification, product moderation, order intervention, analytics, and immutable `admin_audit_logs`.
