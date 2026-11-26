# Milestone 2 — System Architecture & Integration Guide

**Project**: AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans  
**Milestone**: 2 (Full-Stack Foundation, Backend Scaffolding & Integration)

---

## 1. System Architecture Overview

```
+-------------------------------------------------------------+
|                     React Frontend (Vite)                   |
|                    http://localhost:5173                    |
|                                                             |
|   +-----------------------+     +-----------------------+   |
|   |       HomePage        |     |       TestPage        |   |
|   +-----------------------+     +-----------------------+   |
|               \                             /               |
|                v                           v                |
|           +-------------------------------------+           |
|           |          ApiStatus Component        |           |
|           +-------------------------------------+           |
|                              |                              |
|                              v                              |
|           +-------------------------------------+           |
|           |      Centralized Axios Service      |           |
|           |         (services/api.js)           |           |
|           +-------------------------------------+           |
+------------------------------|------------------------------+
                               | CORS (JSON / HTTP)
                               v
+-------------------------------------------------------------+
|                      Flask REST API                         |
|                    http://localhost:5000                    |
|                                                             |
|   +-----------------------------------------------------+   |
|   |         Application Factory (app/__init__.py)       |   |
|   +-----------------------------------------------------+   |
|               |                             |               |
|               v                             v               |
|   +-----------------------+     +-----------------------+   |
|   |   GET /api/health     |     |  GET /api/db-health   |   |
|   +-----------------------+     +-----------------------+   |
|                                             |               |
|                                             v               |
|                                 +-----------------------+   |
|                                 |   Flask-SQLAlchemy    |   |
|                                 |    (Psycopg 3 DB)     |   |
|                                 +-----------------------+   |
+---------------------------------------------|---------------+
                                              | TCP Port 5432
                                              v
                              +-------------------------------+
                              |      PostgreSQL 18 Database   |
                              |      (artisan_marketplace)   |
                              +-------------------------------+
```

---

## 2. API Endpoints

### `GET /api/health`
- **Purpose**: Verify Flask server is alive and operational.
- **Response Format**:
  ```json
  {
    "status": "healthy",
    "service": "artisan-marketplace-backend",
    "version": "1.0.0",
    "uptime_seconds": 12.34,
    "timestamp": "2026-11-05T16:34:13.925232+00:00",
    "message": "Flask backend is running smoothly"
  }
  ```

### `GET /api/db-health`
- **Purpose**: Live PostgreSQL query execution test (`SELECT 1`, database name, latency).
- **Successful Response (HTTP 200)**:
  ```json
  {
    "status": "healthy",
    "database": "connected",
    "database_name": "artisan_marketplace",
    "query_latency_ms": 2.15,
    "timestamp": "2026-11-05T16:34:13.925232+00:00",
    "message": "PostgreSQL connection verified successfully"
  }
  ```
- **Error Response (HTTP 503)**:
  ```json
  {
    "status": "unhealthy",
    "database": "disconnected",
    "error": "Could not connect to PostgreSQL database.",
    "details": "connection failed: ...",
    "timestamp": "2026-11-05T16:34:13.925232+00:00",
    "hint": "Check PostgreSQL service status, database existence (artisan_marketplace), and credentials in backend/.env"
  }
  ```

---

## 3. Database Schema Foundation

Defined in `database/schema.sql`:
- `system_checks`: Verification table with timestamped check runs.
- `users`: Base accounts for artisans, buyers, and administrators.
- `artisan_profiles`: Detailed craft profiles and onboarding status.
- `categories`: Craft classifications (handloom, pottery, woodcraft, metal craft, jewelry).
- `products`: Product catalog entries with voice descriptions and suggested market pricing.

---

## 4. Security Principles Enforced
1. **Zero Secret Exposure**: `.env` is ignored by Git in both root and backend `.gitignore`.
2. **Dialect Segregation**: Psycopg 3 dialect (`postgresql+psycopg://`) used throughout.
3. **CORS Whitelisting**: Strict origin matching against `http://localhost:5173`.
4. **Credential Isolation**: React frontend contains zero database credentials or secrets.

