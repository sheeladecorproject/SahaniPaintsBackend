# SPEC_OVERVIEW — Architecture & System Overview

## 1. Purpose

This document provides a high-level overview of the **Paints** backend system: its architecture, technology choices, deployment targets, cross-cutting concerns, and conventions that apply globally across all features.

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js (LTS) |
| Framework | Express.js |
| Language | TypeScript (strict mode) |
| ORM | Prisma |
| Database | PostgreSQL (hosted on Supabase) |
| Auth | JWT (JSON Web Tokens) via HTTP-only cookies |
| Hosting (backend) | Render |
| Hosting (frontend) | Netlify |
| DB platform | Supabase (PostgreSQL) |

### Why This Stack

- **Express + TypeScript** provides a lightweight, flexible HTTP layer with compile-time safety.
- **Prisma** gives strongly-typed database access, automatic migrations, and an ergonomic query builder against PostgreSQL.
- **Supabase** hosts the PostgreSQL database with connection pooling and a managed console, while Render handles the Node.js process.
- **JWT in HTTP-only cookies** avoids XSS token theft while still enabling stateless authentication logic on the backend.

---

## 3. Project Layout (Backend)

```
backend/
├── src/
│   ├── server.ts           # App entry point, route mounting, middleware wiring
│   ├── prisma/
│   │   └── schema.prisma   # Prisma data model and DB connection config
│   ├── middleware/
│   │   ├── authenticate.ts         # JWT auth middleware (all logged-in users)
│   │   ├── authenticateAdmin.ts    # Admin-only auth middleware
│   │   ├── authorizePage.ts        # Page-level permission middleware
│   │   └── activityLogger.ts       # Auto activity logging middleware
│   ├── routes/             # Express routers, one file per resource
│   ├── controllers/        # Request handlers (business logic entry points)
│   ├── services/           # Core business logic, DB access via Prisma
│   └── utils/              # Shared helpers (token generation, error classes, etc.)
└── docs/                   # This documentation folder
```

---

## 4. API Base Path

All API routes are prefixed with `/v1`.

```
https://<backend-host>/v1/<resource>
```

This versioning allows future breaking changes to be introduced under `/v2` without disrupting existing clients.

---

## 5. CORS Configuration

The backend is configured to accept cross-origin requests **only from the Netlify frontend origin**. The CORS policy:

- **Allowed Origins**: The Netlify frontend URL (set via environment variable).
- **Credentials**: `true` — required so that the browser sends and receives HTTP-only cookies across the Netlify → Render origin boundary.
- **Allowed Methods**: Standard REST methods (GET, POST, PUT, PATCH, DELETE, OPTIONS).
- **Allowed Headers**: `Content-Type`, `Authorization`, and any custom headers the frontend needs.

Any request from an unlisted origin receives a CORS error. This is enforced at the Express middleware level before routes are evaluated.

---

## 6. Role Hierarchy

The system defines five roles in the `Role` enum:

| Role | Purpose |
|---|---|
| `ADMIN` | Full access to everything. Bypasses all page-level authorization checks. Can access financial data (payments, revenue, dues). |
| `SUPERVISOR` | Operational oversight. Access to specific pages granted via the authorizations table. |
| `SALES_ASSOCIATE` | Sales-related operations. Access granted per page key. |
| `INTERIOR` | Interior design tasks. Access granted per page key. |
| `USER` | General / base-level user. Access granted per page key. |

The `ADMIN` role is special: it is hardcoded to skip all `authorizePage` checks. All other roles must have an explicit authorization record in the `authorizations` table for the given page key.

---

## 7. Two-Tier Authorization Model

The system uses **two distinct layers** of access control beyond simple authentication:

### Tier 1 — Page-Level Authorization (`authorizePage(key)`)

Most routes are protected by a named page key (e.g., `"brands"`, `"dashboard"`, `"labours"`). The middleware looks up the authenticated user's granted access keys (cached on the JWT access token) and checks whether the required key is present. If not, the request is rejected with a **403 Forbidden**.

This allows fine-grained control: a Supervisor might have access to `"tasks"` and `"dashboard"` but not `"settings"` or `"labours"`.

### Tier 2 — Admin-Only (`authenticateAdmin`)

Certain highly sensitive routes (all payment routes: project payments, labour payments, contractor payments) are locked exclusively to users with the `ADMIN` role. Even a user with every page-level authorization cannot access these routes unless they are an `ADMIN`. This is enforced by the `authenticateAdmin` middleware, which validates the role directly from the token.

---

## 8. Route → Authorization Mapping

| Route Prefix | Auth Requirement |
|---|---|
| `POST /v1/users` | None (public registration) |
| `/v1/auth` | None (login, logout, refresh) |
| All other routes | `authenticate` (must be logged in) + per-route check below |
| `/v1/brands` | `authorizePage("brands")` |
| `/v1/products` | `authorizePage("products")` |
| `/v1/tasks` | `authorizePage("tasks")` |
| `/v1/projects` | `authorizePage("dashboard")` |
| `/v1/customers` | `authorizePage("customers")` |
| `/v1/interiors` | `authorizePage("interiors")` |
| `/v1/inquiries` | `authorizePage("dashboard")` |
| `/v1/authorizations` | `authorizePage("settings")` |
| `/v1/colors`, `/v1/areas`, `/v1/project-area-colors` | `authorizePage("site-colors")` |
| `/v1/labours`, `/v1/contractor-work-logs`, `/v1/contractors` | `authorizePage("labours")` |
| `/v1/labour-attendance` | `authorizePage("labour-attendance")` |
| `/v1/labour-payments` | `authenticateAdmin` |
| `/v1/project-payments` | `authenticateAdmin` |
| `/v1/contractor-payments` | `authenticateAdmin` |
| `/v1/reports` | `authorizePage("dashboard")` |
| `/v1/low-materials`, `/v1/wastage-materials` | `authorizePage("dashboard")` |
| `/v1/activity-logs` | `authenticate` only (no page check) |

---

## 9. Activity Logging Middleware

Every authenticated request is automatically recorded in the `activity_logs` table by the `activityLogger` middleware. This middleware runs **after** `authenticate` (so `req.user` is available) and **wraps** the response so it can capture the HTTP method, the resource entity name, and the resulting action.

Logged fields:
- `userId`, `userName`, `userRole` — from the authenticated token
- `action` — derived from HTTP method (e.g., POST → "CREATED", DELETE → "DELETED")
- `entity` — derived from the route path (e.g., `/v1/projects` → "projects")
- `details` — a string summary of what changed (e.g., request body summary or resource ID)
- `ipAddress` — the client IP from `req.ip`
- `createdAt` — auto-set timestamp

This creates a full audit trail without any manual logging in controllers.

---

## 10. Global Error Handler

A single Express error-handling middleware (four arguments: `err, req, res, next`) is registered **last** in `server.ts`. All controllers call `next(err)` to bubble errors upward. The global handler:

1. Logs the error server-side.
2. Checks if the error is a known custom error class (e.g., `NotFoundError`, `ForbiddenError`, `ValidationError`) and returns the appropriate HTTP status code and JSON message.
3. Falls back to `500 Internal Server Error` for unexpected errors, without leaking stack traces to the client in production.

This keeps error handling centralized and consistent across all routes.

---

## 11. Environment Variables

The backend relies on environment variables for all secrets and configuration. Key variables include:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Prisma connection string to Supabase PostgreSQL |
| `JWT_ACCESS_SECRET` | Secret for signing access tokens |
| `JWT_REFRESH_SECRET` | Secret for signing refresh tokens |
| `CORS_ORIGIN` | Allowed frontend origin (Netlify URL) |
| `NODE_ENV` | `production` or `development` (affects cookie security flags) |
| `PORT` | Port the Express server listens on |

---

## 12. Database Connection

Prisma connects to Supabase PostgreSQL via the `DATABASE_URL` connection string. Supabase provides connection pooling (via PgBouncer) which Prisma is configured to use in production to avoid exhausting connection limits on serverless/container deployments like Render.

The Prisma client is instantiated as a singleton and imported wherever database access is needed.

---

## 13. Response Conventions

All API responses follow a consistent JSON structure:

**Success:**
```json
{
  "success": true,
  "data": { ... },
  "message": "Optional human-readable message"
}
```

**Error:**
```json
{
  "success": false,
  "message": "Description of what went wrong"
}
```

HTTP status codes follow REST conventions: `200` for success, `201` for creation, `400` for bad input, `401` for unauthenticated, `403` for forbidden, `404` for not found, `409` for conflict (duplicate), `500` for server error.

---

## 14. Cursor Pagination & Total Count

List endpoints powered by `BaseService.fetchAll` and `BaseRepository.fetchAll` return cursor-paginated responses:

```json
{
  "records": [...],
  "total": 85,
  "nextCursor": {
    "lastId": "...",
    "lastCreatedAt": "..."
  }
}
```

- `BaseRepository.countAll` computes `total` using the same `filters` and `search` criteria (without cursor bounds `lastId`/`lastCreatedAt`) so the UI can display exact counts (`X of Y loaded`).
- Query params: `limit` (defaults to `10` if omitted; frontend paginated lists and dropdowns pass `limit=20`), `search`, `lastId`, and `lastCreatedAt`.
- `nextCursor` is `null` when `records.length < limit`.
