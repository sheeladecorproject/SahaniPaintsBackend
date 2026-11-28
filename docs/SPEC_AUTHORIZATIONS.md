# Authorizations (Page-Level Access Control) Specification

## Overview
In addition to role-based admin checks, the backend supports granular page-level permissions stored per user in the `authorizations` table.

---

## Database Model (`prisma/schema.prisma` → `authorizations`)

| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `userId` | `UUID` | Foreign key → `users.id` (`onDelete: Cascade`) |
| `access` | `String` | Page/module key |

- **Unique Constraint:** `@@unique([userId, access])`

---

## Authorization Keys Used in `server.ts`
- `"dashboard"` — `/v1/projects`, `/v1/inquiries`, `/v1/project-material-logs`, `/v1/reports`, `/v1/low-materials`, `/v1/wastage-materials`
- `"brands"` — `/v1/brands`
- `"products"` — `/v1/products`
- `"tasks"` — `/v1/tasks`
- `"customers"` — `/v1/customers`
- `"interiors"` — `/v1/interiors`
- `"settings"` — `/v1/authorizations`
- `"site-colors"` — `/v1/colors`, `/v1/areas`, `/v1/project-area-colors`
- `"labours"` — `/v1/labours`, `/v1/contractors`, `/v1/contractor-work-logs`
- `"labour-attendance"` — `/v1/labour-attendance`

---

## Middleware Behavior (`authorizePage`)
- Users with `role === "ADMIN"` automatically bypass all `authorizePage(...)` checks.
- Non-admin users must have the required key(s) present in `req.user.access` (populated from the JWT / `authorizations` table during login and token refresh).
- Payment routes (`/v1/labour-payments`, `/v1/project-payments`, `/v1/contractor-payments`) and `/v1/activity-logs` use `authenticateAdmin` instead of `authorizePage`, meaning only `ADMIN` users can access them.

---

## API Routes (`/v1/authorizations`)
- **Middleware:** `authenticate` + `authorizePage("settings")`
- `GET /`, `GET /:id`, `POST /`, `POST /bulk`, `PATCH /:id`, `DELETE /:id`

