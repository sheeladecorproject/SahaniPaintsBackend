# Contractors, Work Logs & Payments Specification

## Overview
The Contractors module manages external painting/interior contractors, their square-footage work logs per project, and outgoing contractor payments.

---

## Database Models (`prisma/schema.prisma`)

### `contractors`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `name` | `String` | Unique |
| `phonenumber` | `String?` | Mapped to `phone_number` |
| `email` | `String?` | Optional email |
| `address` | `String?` | Optional address |
| `type` | `String` | Default `"WEEKLY"` |
| `createdAt` | `DateTime` | Auto-set |

### `contractor_work_logs`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `date` | `DateTime` | Work log date |
| `projectId` | `UUID` | Foreign key → `projects.id` (cascade delete) |
| `contractorId` | `UUID` | Foreign key → `contractors.id` (cascade delete) |
| `sqFt` | `Decimal` | Mapped to `sq_ft` |
| `pricePerSqFt` | `Decimal?` | Mapped to `price_per_sqft` |
| `material` | `String?` | Optional material description |
| `remarks` | `String?` | Optional notes |
| `createdAt` | `DateTime` | Auto-set |

### `contractor_payments`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `contractorId` | `UUID` | Foreign key → `contractors.id` (cascade delete) |
| `projectId` | `UUID?` | Optional foreign key → `projects.id` (cascade delete) |
| `amount` | `Decimal` | Payment amount |
| `type` | `String` | Default `"OUTGOING"` |
| `paymentMode` | `String?` | Mapped to `payment_mode`, default `"CASH"` |
| `paymentDate` | `DateTime` | Mapped to `payment_date`, default `now()` |
| `remarks` | `String?` | Optional notes |
| `createdAt` | `DateTime` | Auto-set |

---

## API Routes

### Contractors (`/v1/contractors`)
- **Middleware:** `authenticate` + `authorizePage("labours")`
- `GET /`, `GET /:id`, `POST /`, `POST /bulk`, `PATCH /:id`, `DELETE /:id`

### Contractor Work Logs (`/v1/contractor-work-logs`)
- **Middleware:** `authenticate` + `authorizePage("labours")`
- `GET /`, `GET /:id`, `POST /`, `POST /bulk`, `PATCH /:id`, `DELETE /:id`

### Contractor Payments (`/v1/contractor-payments`)
- **Middleware:** `authenticate` + `authenticateAdmin` (**ADMIN ONLY**)
- `GET /`, `GET /:id`, `POST /`, `POST /bulk`, `PATCH /:id`, `DELETE /:id`

