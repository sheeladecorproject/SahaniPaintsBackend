# Tasks & Inquiries Specification

## Overview
The Tasks and Inquiries modules handle project-level work tracking and prospective customer lead follow-ups.

---

## Database Models (`prisma/schema.prisma`)

### `tasks`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `title` | `String` | Task heading |
| `description` | `String?` | Optional details |
| `taskDate` | `DateTime` | Mapped to `task_date` |
| `projectId` | `UUID` | Required foreign key → `projects.id` (cascade delete) |
| `priority` | `Priority` | Enum: `HIGH`, `MODERATE`, `LOW` |
| `status` | `Status` | Enum: `TODO`, `INPROGRESS`, `COMPLETED` |
| `createdAt` | `DateTime` | Auto-set |

- **Unique Constraint:** `@@unique([title, projectId])`

### `inquiries`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `projectName` | `String` | Mapped to `project_name` |
| `customerName` | `String` | Mapped to `customer_name` |
| `phonenumber` | `String` | Contact phone number |
| `comments` | `String?` | Optional inquiry notes |
| `createdAt` | `DateTime` | Mapped to `inquiry_date` |
| `followUpDate` | `DateTime` | Mapped to `follow_up_date` |

- **Unique Constraint:** `@@unique([customerName, projectName])`

---

## API Routes

### Tasks (`/v1/tasks`)
- **Middleware:** `authenticate` + `authorizePage("tasks")`
- `GET /`, `GET /:id`, `POST /`, `POST /bulk`, `PATCH /:id`, `DELETE /:id`

### Inquiries (`/v1/inquiries`)
- **Middleware:** `authenticate` + `authorizePage("dashboard")`
- `GET /`, `GET /:id`, `POST /`, `POST /bulk`, `PATCH /:id`, `DELETE /:id`

