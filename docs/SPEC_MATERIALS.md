# Materials, Usage Logs, Requests & Wastage Specification

## Overview
The Materials module tracks three aspects of site material management:
1. **Allocated Project Products (`project_products`)** — Products quoted/allocated to a project.
2. **Material Usage Logs (`project_material_logs`)** — Daily quantities of products used on a project.
3. **Material Requests & Wastage (`low_materials`)** — Low-stock site requests and wastage records.

---

## Database Models (`prisma/schema.prisma`)

### `project_products`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `projectId` | `UUID` | Foreign key → `projects.id` (cascade delete) |
| `productId` | `UUID` | Foreign key → `products.id` (cascade delete) |
| `area` | `Decimal` | Surface area |
| `unit` | `String` | `"sq.ft"` or `"rn.ft"` |
| `rate` | `Decimal` | Rate per unit |
| `litresUsed` | `Decimal?` | Mapped to `litres_used` |
| `createdAt` | `DateTime` | Auto-set |

### `project_material_logs`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `date` | `DateTime` | Usage date |
| `projectId` | `UUID` | Foreign key → `projects.id` (cascade delete) |
| `productId` | `UUID` | Foreign key → `products.id` (cascade delete) |
| `quantity` | `Decimal` | Quantity used |
| `createdAt` | `DateTime` | Auto-set |

- **Indexes:** `[date, projectId, productId]` and `[date, projectId]`

### `low_materials`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `projectId` | `UUID` | Foreign key → `projects.id` (cascade delete) |
| `material` | `String` | Material name (or `[WASTAGE] ...` for wastage logs) |
| `quantity` | `String` | Requested or wasted quantity |
| `approved` | `Boolean` | Default `false` |
| `delivered` | `Boolean` | Default `false` |
| `date` | `DateTime` | Default `now()` |
| `createdAt` | `DateTime` | Auto-set |

---

## Wastage Storage Convention (`wastageMaterials.router.ts`)
Wastage records are stored in `low_materials` with `material` prefixed by `[WASTAGE]`:
```
[WASTAGE] {material} [Color: {color} | Shade: {shade}] (Remarks: {remarks})
```
`GET /v1/wastage-materials` queries `low_materials` where `material` starts with `[WASTAGE]`, parses out `material`, `color`, `shade`, and `remarks`, and supports optional `projectId` and `search` query filters.

---

## API Routes

All routes below require `authenticate` + `authorizePage("dashboard")`:
- **Material Usage Logs (`/v1/project-material-logs`):** `GET /`, `GET /:id`, `POST /`, `POST /bulk`, `PATCH /:id`, `DELETE /:id`
- **Low Material Requests (`/v1/low-materials`):** `GET /`, `GET /:id`, `POST /`, `POST /bulk`, `PATCH /:id`, `DELETE /:id`
- **Wastage Materials (`/v1/wastage-materials`):** `GET /` (plus CRUD handlers in `wastageMaterials.router.ts`)

