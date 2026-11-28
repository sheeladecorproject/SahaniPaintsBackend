# Activity Logs Specification

## Overview
The Activity Logs module provides an audit trail of user actions across the backend.

---

## Database Model (`prisma/schema.prisma` → `activity_logs`)

| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `userId` | `UUID?` | Foreign key → `users.id` (`onDelete: SetNull`) |
| `userName` | `String?` | Snapshot of username |
| `userRole` | `String?` | Snapshot of user role |
| `action` | `String` | Action performed |
| `entity` | `String` | Target entity/resource |
| `details` | `String` | Description of the action |
| `ipAddress` | `String?` | Request IP address |
| `createdAt` | `DateTime` | Auto-set |

- **Indexes:** `createdAt`, `userId`, `entity`

---

## Middleware (`middleware/activityLogger.middleware.ts`)
- Registered globally in `server.ts` immediately after `authenticate`, so every authenticated request passes through `activityLogger`.

---

## API Routes (`/v1/activity-logs`)
- **Access Control:** `authenticate` (from `server.ts`) + `router.use(authenticateAdmin)` inside `activityLog.router.ts` (**ADMIN ONLY**).
- `GET /` — Fetch activity logs (`controller.getActivityLogs`)
- `POST /` — Create an activity log entry (`controller.createActivityLog`)

