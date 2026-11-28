# Labours, Attendance & Payments Specification

## Overview
The Labours module manages worker profiles, daily site attendance tracking, and wage/advance payments (including weekly Tuesday diary amounts).

---

## Database Models (`prisma/schema.prisma`)

### `labours`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `name` | `String` | Unique |
| `paymentPerDay` | `Decimal` | Mapped to `payment_per_day` |
| `tuesdayPaymentAmount` | `Decimal?` | Mapped to `tuesday_payment_amount`, default `0` |
| `phonenumber` | `String?` | Mapped to `phone_number` |
| `type` | `String` | Default `"WEEKLY"` |
| `createdAt` | `DateTime` | Auto-set |

### `labour_attendance`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `date` | `DateTime` | Attendance date |
| `projectId` | `UUID` | Foreign key → `projects.id` (cascade delete) |
| `labourId` | `UUID` | Foreign key → `labours.id` (cascade delete) |
| `workDayType` | `String` | Default `"DAY"` (e.g., `DAY`, `NIGHT`, `BOTH`) |
| `workDayValue` | `Decimal(5,2)` | Default `1.0` (multiplier for daily wage calculation) |
| `markedById` | `UUID?` | Foreign key → `users.id` (`onDelete: SetNull`) |
| `createdAt` | `DateTime` | Auto-set |

- **Unique Constraint:** `@@unique([date, projectId, labourId])` (prevents duplicate attendance for the same labour on the same project and date).

### `labour_payments`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `labourId` | `UUID` | Foreign key → `labours.id` (cascade delete) |
| `projectId` | `UUID?` | Optional foreign key → `projects.id` (cascade delete) |
| `amount` | `Decimal` | Payment amount |
| `type` | `String` | Default `"OUTGOING"` |
| `paymentMode` | `String?` | Mapped to `payment_mode`, default `"CASH"` |
| `paymentDate` | `DateTime` | Mapped to `payment_date`, default `now()` |
| `remarks` | `String?` | Optional payment notes |
| `createdAt` | `DateTime` | Auto-set |

---

## API Routes

### Labours (`/v1/labours`)
- **Middleware:** `authenticate` + `authorizePage("labours")`
- `GET /`, `GET /:id`, `POST /`, `POST /bulk`, `PATCH /:id`, `DELETE /:id`

### Labour Attendance (`/v1/labour-attendance`)
- **Middleware:** `authenticate` + `authorizePage("labour-attendance")`
- `GET /`, `GET /:id`, `POST /`, `POST /bulk`, `PATCH /:id`, `DELETE /:id`

### Labour Payments (`/v1/labour-payments`)
- **Middleware:** `authenticate` + `authenticateAdmin` (**ADMIN ONLY**)
- `GET /`, `GET /:id`, `POST /`, `POST /bulk`, `PATCH /:id`, `DELETE /:id`

