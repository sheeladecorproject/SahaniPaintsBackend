# SPEC_PAYMENTS — Payments System

## 1. Overview

The Paints backend tracks three separate streams of financial transactions:

1. **Project Payments** — money received from customers for project work (incoming revenue).
2. **Labour Payments** — money paid out to individual labourers.
3. **Contractor Payments** — money paid out to contractors.

All three payment types share a similar model shape but are stored in separate tables and accessed via separate routes. All payment routes are **admin-only** (`authenticateAdmin`), restricting financial data entirely to the `ADMIN` role.

---

## 2. Project Payments

### Model — `project_payments`

| Field | Type | Description |
|---|---|---|
| `id` | UUID (PK) | Auto-generated identifier |
| `projectId` | UUID (FK → projects.id) | The project this payment is for |
| `amount` | Decimal | The payment amount |
| `type` | String (default `"INCOMING"`) | Direction: `"INCOMING"` (from client) or `"OUTGOING"` (refund) |
| `paymentMode` | String? (default `"CASH"`) | How payment was made: e.g., `"CASH"`, `"BANK_TRANSFER"`, `"CHEQUE"`, `"UPI"` |
| `paymentDate` | DateTime | The date the payment was made |
| `remarks` | String? | Optional notes about the payment |
| `createdAt` | DateTime | Record creation timestamp |

### Routes — `/v1/project-payments` (`authenticateAdmin`)

| Method | Path | Description |
|---|---|---|
| GET | `/v1/project-payments` | List all project payments (filterable by projectId, date range) |
| GET | `/v1/project-payments/:id` | Get a single payment record |
| POST | `/v1/project-payments` | Record a new payment |
| DELETE | `/v1/project-payments/:id` | Delete a payment record |

### Auto-Updating `projects.paid`

Whenever a project payment is **created** or **deleted**, the `projects.paid` field is automatically updated in the same database transaction:

- **On CREATE**: `projects.paid += payment.amount`
- **On DELETE**: `projects.paid -= deleted_payment.amount`

This keeps `projects.paid` always equal to the sum of all `project_payments` for that project. No manual sync is ever needed.

### Due Calculation

The amount still owed by the client for a project:

```
due = max(0, (agreedPrice ?? totalAmount ?? 0) - paid)
```

- Uses `agreedPrice` if set (the negotiated final price).
- Falls back to `totalAmount` (the quoted/estimated price).
- `max(0, ...)` prevents negative due values (overpayments are shown as 0 due, not negative).

The `due` value is **computed** — it is not stored in the database. It is calculated on the fly in the service layer or directly in queries.

---

## 3. Labour Payments

### Model — `labour_payments`

| Field | Type | Description |
|---|---|---|
| `id` | UUID (PK) | Auto-generated identifier |
| `labourId` | UUID (FK → labours.id) | The labourer being paid |
| `amount` | Decimal | The payment amount |
| `type` | String (default `"OUTGOING"`) | Direction: `"OUTGOING"` (wages paid out) |
| `paymentMode` | String? | How payment was made (CASH, UPI, etc.) |
| `paymentDate` | DateTime | The date the payment was made |
| `remarks` | String? | Optional notes |
| `createdAt` | DateTime | Record creation timestamp |

Labour payments are typically `"OUTGOING"` — money leaving the company to pay workers. The `type` field supports potential future use of advances or adjustments.

### Routes — `/v1/labour-payments` (`authenticateAdmin`)

| Method | Path | Description |
|---|---|---|
| GET | `/v1/labour-payments` | List all labour payments (filterable by labourId, date range) |
| GET | `/v1/labour-payments/:id` | Get a single payment |
| POST | `/v1/labour-payments` | Record a new labour payment |
| DELETE | `/v1/labour-payments/:id` | Delete a payment record |

Labour payments do **not** auto-update any summary field on the `labours` table. The total paid to a labourer is computed by summing their `labour_payments` records.

---

## 4. Contractor Payments

### Model — `contractor_payments`

| Field | Type | Description |
|---|---|---|
| `id` | UUID (PK) | Auto-generated identifier |
| `contractorId` | UUID (FK → contractors.id) | The contractor being paid |
| `projectId` | UUID? (FK → projects.id) | The project this payment relates to (optional) |
| `amount` | Decimal | The payment amount |
| `type` | String (default `"OUTGOING"`) | Direction: `"OUTGOING"` (money paid to contractor) |
| `paymentMode` | String? | Payment mode |
| `paymentDate` | DateTime | Date of payment |
| `remarks` | String? | Optional notes |
| `createdAt` | DateTime | Record creation timestamp |

Contractor payments can optionally be linked to a specific project (for project-level cost tracking), but this is not required — a contractor may receive a payment not tied to a single project.

### Routes — `/v1/contractor-payments` (`authenticateAdmin`)

| Method | Path | Description |
|---|---|---|
| GET | `/v1/contractor-payments` | List all contractor payments (filterable by contractorId, projectId, date range) |
| GET | `/v1/contractor-payments/:id` | Get a single payment |
| POST | `/v1/contractor-payments` | Record a new contractor payment |
| DELETE | `/v1/contractor-payments/:id` | Delete a payment record |

---

## 5. Admin-Only Access

All three payment route groups are mounted behind `authenticateAdmin` middleware in `server.ts`. This means:

- The user must be authenticated (valid, non-expired session with a valid refresh token).
- The user's role must be exactly `"ADMIN"`.

Any other role — including `SUPERVISOR` or `SALES_ASSOCIATE` — receives `403 Forbidden`, regardless of what page-level keys they have been granted. This is a hard code-level restriction, not a configurable authorization.

The rationale: financial payment data is sensitive. Only the admin should be able to see, record, or delete payment records.

---

## 6. Payment Modes

The `paymentMode` field is a free-form string but conventionally uses the following values:

| Mode | Meaning |
|---|---|
| `CASH` | Physical cash payment |
| `BANK_TRANSFER` | Wire transfer or NEFT/RTGS |
| `CHEQUE` | Cheque payment |
| `UPI` | UPI/digital wallet (GPay, PhonePe, etc.) |

The backend does not enforce a strict enum for this field — it accepts any string — but the frontend should constrain the user to known options.

---

## 7. Cash Flow Widget

The reports/dashboard module uses payment data to display a cash flow summary. This typically includes:

- **Total Revenue**: Sum of all `project_payments.amount` where `type = "INCOMING"` within a date range.
- **Total Labour Paid**: Sum of `labour_payments.amount` within a date range.
- **Total Contractor Paid**: Sum of `contractor_payments.amount` within a date range.
- **Net Cash Flow**: Revenue minus outgoings.
- **Total Due**: Sum of `due` across all active/running projects.

This data is exposed via the reports routes (`/v1/reports`), not via the payment routes directly. Non-admin users see these values zeroed out for data privacy.

---

## 8. Filtering and Date Ranges

All payment list endpoints support filtering via query parameters:

| Param | Description |
|---|---|
| `projectId` | Filter by project (project payments and contractor payments) |
| `labourId` | Filter by labourer (labour payments) |
| `contractorId` | Filter by contractor |
| `startDate` | Only return payments on or after this date |
| `endDate` | Only return payments on or before this date |

Date range filtering applies to `paymentDate`, not `createdAt`.
