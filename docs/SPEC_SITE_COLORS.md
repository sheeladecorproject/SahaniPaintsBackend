# Site Colors, Areas & Color Mapping Specification

## Overview
The Site Colors module manages the color catalog, room/surface areas, and the mapping of specific colors and work stages to areas within each project.

---

## Database Models (`prisma/schema.prisma`)

### `colors`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `name` | `String` | Color name |
| `shade` | `String?` | Optional shade code or name |
| `createdAt` | `DateTime` | Auto-set |

- **Unique Constraint:** `@@unique([name, shade])`

### `areas`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `name` | `String` | Unique (e.g. `Living Room`, `Master Bedroom`) |
| `createdAt` | `DateTime` | Auto-set |

### `project_area_colors`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | `UUID` | Primary key |
| `projectId` | `UUID` | Foreign key → `projects.id` (cascade delete) |
| `areaId` | `UUID` | Foreign key → `areas.id` (cascade delete) |
| `colorId` | `UUID` | Foreign key → `colors.id` (cascade delete) |
| `description` | `String?` | Optional notes for that area/color |
| `stage` | `String` | Default `"Putty"` (tracks surface/painting stage) |
| `createdAt` | `DateTime` | Auto-set |

- **Unique Constraint:** `@@unique([projectId, areaId, colorId])`

---

## API Routes

All three routers require `authenticate` and `authorizePage("site-colors")`.

- **Colors:** `/v1/colors`
- **Areas:** `/v1/areas`
- **Project Area Colors:** `/v1/project-area-colors`

Each router exposes standard CRUD endpoints:
- `GET /` — Fetch all records
- `GET /:id` — Fetch a single record by ID
- `POST /` — Create a record
- `POST /bulk` — Bulk create records
- `PATCH /:id` — Update a record (e.g. updating `stage` or `description`)
- `DELETE /:id` — Delete a record

