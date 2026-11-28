# SPEC_PROJECTS — Projects

## 1. Overview

Projects are the central entity of the Paints backend. A project represents a painting job commissioned by a customer, optionally overseen by an interior designer, and carried out by labourers and contractors. All major operational features — payments, material tracking, colour assignments, tasks, and reporting — link back to a project.

---

## 2. Project Model

**Table**: `projects`

| Field | Type | Description |
|---|---|---|
| `id` | UUID (PK) | Auto-generated unique identifier |
| `name` | String (unique) | Human-readable project name — must be unique |
| `customerId` | UUID? (FK → customers.id) | The customer who commissioned the project (optional) |
| `creatorId` | UUID (FK → users.id) | The user who created the project record |
| `interiorId` | UUID? (FK → interiors.id) | The interior designer assigned to this project (optional) |
| `status` | ProjectStatus enum | Current lifecycle status of the project |
| `totalAmount` | Decimal? | Estimated/quoted total cost of the project |
| `paid` | Decimal? | Total amount paid so far — auto-maintained by payment records |
| `discount` | Decimal? | Discount applied to the project |
| `discountType` | String? | Type of discount: e.g., `"PERCENTAGE"` or `"FLAT"` |
| `tax` | Decimal? | Tax applied (percentage or flat, depending on context) |
| `agreedPrice` | Decimal? | The final negotiated/agreed price between client and company |
| `projectDate` | DateTime? | The date the project is scheduled to start or was started |
| `createdAt` | DateTime | Auto-set on record creation |

---

## 3. ProjectStatus Enum

| Status | Meaning |
|---|---|
| `PENDING` | Project has been created but work has not yet started |
| `RUNNING` | Project is actively in progress |
| `COMPLETED` | Project has been finished |
| `CANCELLED` | Project was cancelled before completion |

Status transitions are managed manually — there is no automatic state machine. The user updates the status as the project progresses.

---

## 4. totalAmount vs. agreedPrice

These two financial fields serve different purposes:

- **`totalAmount`** is the system-calculated or manually-entered **estimate or quote** for the project. It may be derived from product material costs, labour costs, and other charges. It represents what the project *would cost* at face value.

- **`agreedPrice`** is the **final negotiated price** that the customer agrees to pay. It may be lower or higher than `totalAmount` depending on discounts, negotiations, or additional work.

When calculating how much the customer owes (the **due** amount), the system uses `agreedPrice` if set, falling back to `totalAmount`:

```
due = max(0, (agreedPrice ?? totalAmount ?? 0) - paid)
```

The `max(0, ...)` ensures the due never shows as negative (e.g., if more was paid than owed).

---

## 5. `paid` Field — Auto-Maintenance

The `paid` field on `projects` is **not updated manually**. Instead, it is automatically kept in sync with the `project_payments` table:

- When a `project_payments` record is **created**: `projects.paid` is incremented by `project_payments.amount`.
- When a `project_payments` record is **deleted**: `projects.paid` is decremented by the deleted record's `amount`.

This is done in the payment service layer (not by a database trigger). The update to `paid` and the creation/deletion of the payment record happen in a **Prisma transaction** to ensure consistency.

This means that `projects.paid` is always the sum of all `project_payments` records for that project.

---

## 6. Discount and Tax

| Field | Behaviour |
|---|---|
| `discount` | A numeric value representing the discount amount |
| `discountType` | Clarifies whether `discount` is a flat currency amount (`"FLAT"`) or a percentage (`"PERCENTAGE"`) |
| `tax` | A numeric value for tax (typically a percentage) added on top of the base amount |

These fields are informational — the final `agreedPrice` is typically set after manually accounting for discount and tax, or the frontend calculates and displays an effective price using these fields.

---

## 7. Cascade Deletes

When a project is deleted, all child records associated with it are also deleted. The cascade is defined in the Prisma schema via `onDelete: Cascade` relations. The following child tables are cascade-deleted:

| Child Table | Relationship |
|---|---|
| `project_products` | Products allocated to the project |
| `project_material_logs` | Material usage logs for the project |
| `project_payments` | Payment records for the project |
| `project_area_colors` | Colour-area assignments for the project |
| `contractor_work_logs` | Contractor work log entries for the project |
| `low_materials` | Material requests raised for the project |
| `tasks` | Tasks linked to the project (if `projectId` is set) |
| `labour_attendance` | Labour attendance records for the project |

> **Important**: Deleting a project is a destructive operation. All historical data tied to it — payments, material usage, labour records — is permanently removed. The admin should consider marking a project as `CANCELLED` instead of deleting it.

---

## 8. Project Routes

Base path: `/v1/projects` — requires `authenticate` + `authorizePage("dashboard")`

| Method | Path | Description |
|---|---|---|
| GET | `/v1/projects` | List all projects (supports filtering by status, customerId, etc.) |
| GET | `/v1/projects/:id` | Get a single project with details |
| POST | `/v1/projects` | Create a new project |
| PUT | `/v1/projects/:id` | Update a project (name, status, agreedPrice, interiorId, etc.) |
| DELETE | `/v1/projects/:id` | Delete a project and all cascaded records |

---

## 9. Creating a Project

**Request** (`POST /v1/projects`):
```json
{
  "name": "Villa Renovation - 2024",
  "customerId": "<uuid>",
  "interiorId": "<uuid>",
  "status": "PENDING",
  "projectDate": "2024-06-01T00:00:00Z",
  "totalAmount": 250000
}
```

- `name` is required and must be unique.
- `creatorId` is automatically set to `req.user.id` from the authenticated token — the user who creates the project is recorded as its creator.
- `customerId` and `interiorId` are optional. The project can exist without a customer or interior designer.
- `paid` starts at `0` (or is not set, treated as 0).

---

## 10. Updating a Project

**Request** (`PUT /v1/projects/:id`):

Any combination of fields can be updated: `name`, `status`, `customerId`, `interiorId`, `totalAmount`, `agreedPrice`, `discount`, `discountType`, `tax`, `projectDate`. The `paid` field should not be manually updated via this route — it is maintained by the payment system.

---

## 11. Fetching a Project

The `GET /v1/projects/:id` response typically includes related data for the detail view:

- Customer name
- Interior designer name and commission percentage
- Summary of `paid`, calculated `due`
- Project status and dates
- Possibly a list of project products, tasks, and colour assignments (depending on query parameters)

---

## 12. Project Listing and Filtering

`GET /v1/projects` supports query parameters for filtering:

| Param | Description |
|---|---|
| `status` | Filter by `ProjectStatus` enum value |
| `customerId` | Filter projects for a specific customer |
| `search` | Search by project name |

Results are typically sorted by `createdAt` descending (newest first).

---

## 13. Interior Designer (supervisor) Assignment

An interior designer is linked to a project via the `interiorId` foreign key. This:

1. Associates the designer's commission with the project.
2. Allows the reports module to aggregate interior-related financials.
3. Is entirely optional — many projects may have no interior designer.

The `interiorId` is set at project creation or via a `PUT` update. There is no concept of a supervisor separate from the creator — `creatorId` captures who entered the project, and `interiorId` captures the interior professional assigned to it.
