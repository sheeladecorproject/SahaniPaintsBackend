# Customers & Interiors Specification

## Overview
The Customers and Interiors modules manage client records and interior designer partners (including commission percentages) linked to projects.

---

## Database Models (`prisma/schema.prisma`)

### `customers`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `name` | `String` | Unique |
| `email` | `String?` | Optional email |
| `phonenumber` | `String?` | Primary phone number |
| `alternatePhonenumber` | `String?` | Mapped to `alternate_phonenumber` |
| `address` | `String?` | Optional address |
| `createdAt` | `DateTime` | Auto-set |

- **Relations:** One customer can have many `projects` (`customerId`).

### `interiors`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `name` | `String` | Unique |
| `email` | `String?` | Optional email |
| `phonenumber` | `String?` | Primary phone number |
| `alternatePhonenumber` | `String?` | Mapped to `alternate_phonenumber` |
| `address` | `String?` | Optional address |
| `commissionFeePercentage` | `Decimal?` | Mapped to `commission_fee_percentage` |
| `createdAt` | `DateTime` | Auto-set |

- **Relations:** One interior designer can be linked to many `projects` (`interiorId`).

---

## API Routes

### Customers (`/v1/customers`)
- **Middleware:** `authenticate` + `authorizePage("customers")`
- `GET /`, `GET /:id`, `POST /`, `POST /bulk`, `PATCH /:id`, `DELETE /:id`

### Interiors (`/v1/interiors`)
- **Middleware:** `authenticate` + `authorizePage("interiors")`
- `GET /`, `GET /:id`, `POST /`, `POST /bulk`, `PATCH /:id`, `DELETE /:id`

