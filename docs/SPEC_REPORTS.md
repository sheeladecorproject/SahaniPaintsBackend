# Reports & Dashboard Analytics Specification

## Overview
The Reports module powers the dashboard summary cards, drill-down modals, and the four analytical report tabs (Projects, Payments, Interiors, Products). Financial data is strictly gated to `ADMIN` users.

---

## API Routes (`/v1/reports`)
- **Middleware:** `authenticate` + `authorizePage("dashboard")`
- `GET /v1/reports` → `fetchDashData`
- `GET /v1/reports/card-details` → `getCardDetails`
- `GET /v1/reports/projects` → `getProjectsReport`
- `GET /v1/reports/payments` → `getPaymentsReport`
- `GET /v1/reports/interiors` → `getInteriorsReport`
- `GET /v1/reports/products` → `getProductsReport`

---

## Query Parameters
- `startDate` (optional) — Start of date range filter
- `endDate` (optional) — End of date range filter
- `cardType` (for `/card-details`) — One of: `running-projects` (default), `total-value`, `revenue-received`, `revenue-due`
- `allTime` (for `/card-details`) — `"true"` or `"1"` to ignore date range

---

## Role-Based Access & Data Redaction (`report.controller.ts`)

### `GET /v1/reports` (`fetchDashData`)
- **ADMIN:** Returns `{ totalProjects, totalRevenue, totalPayments, totalDue }`.
- **Non-ADMIN:** Returns `totalProjects` as-is, but zeroes out `totalRevenue: 0`, `totalPayments: 0`, `totalDue: 0`.

### `GET /v1/reports/card-details` (`getCardDetails`)
- **ADMIN:** Can query any of the 4 `cardType` values with full financial figures.
- **Non-ADMIN:**
  - If `cardType !== "running-projects"`, returns `403`: `"Access denied. Financial data is only visible to admin."`
  - For `running-projects`, zeroes out `summary.totalValuation`, `summary.totalPaid`, `summary.totalDue`, and zeroes out `valuation`, `paid`, `due`, `agreedPrice`, `totalAmount` on every item.

### Analytical Report Endpoints (`/projects`, `/payments`, `/interiors`, `/products`)
- **ADMIN only:** Non-admin requests immediately receive `403`: `"Access denied. Financial reports are only visible to admin."`

