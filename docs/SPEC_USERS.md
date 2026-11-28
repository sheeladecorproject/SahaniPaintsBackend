# SPEC_USERS — Users & Authorizations

## 1. Overview

The users system manages who can log in to the Paints application and what roles they hold. The `authorizations` table is closely coupled to users: it stores which page-level keys each non-admin user has been granted access to. User management is an admin-facing feature.

---

## 2. User Model

**Table**: `users`

| Field | Type | Description |
|---|---|---|
| `id` | UUID (PK) | Auto-generated unique identifier |
| `username` | String (unique) | Login identifier — must be unique across all users |
| `email` | String (unique) | Email address — must be unique |
| `password` | String | Bcrypt-hashed password — never stored in plain text |
| `role` | Role enum | One of: `ADMIN`, `USER`, `SUPERVISOR`, `SALES_ASSOCIATE`, `INTERIOR` |
| `phonenumber` | String? | Optional primary phone number |
| `alternatePhonenumber` | String? | Optional secondary phone number |
| `address` | String? | Optional address |
| `createdAt` | DateTime | Auto-set on record creation |

---

## 3. Role Definitions

| Role | Intended Use |
|---|---|
| `ADMIN` | Full system access. Bypasses all page-level authorization. Can access all financial data (payments, revenue, dues). Should be granted only to system owners or managers. |
| `SUPERVISOR` | A project or site supervisor. Gets access to specific pages as granted by the admin. Typically has access to project, task, and labour management pages. |
| `SALES_ASSOCIATE` | Handles customer-facing work: managing customers, inquiries, and projects. Access scope defined by admin. |
| `INTERIOR` | An interior designer linked to projects. Access scope defined by admin. |
| `USER` | General user. Base-level role with no inherent access. Admin must explicitly grant page keys. |

> There is exactly **one source of truth** for the role hierarchy: the `Role` enum in `schema.prisma`. The middleware enforces that only the string `"ADMIN"` grants admin-tier access.

---

## 4. Password Handling

Passwords are **never stored in plain text**. When a user is created or their password is updated:

1. The raw password is hashed using `bcrypt` with an appropriate work factor (salt rounds, e.g., 10).
2. Only the hash is stored in the `users.password` column.
3. At login, `bcrypt.compare(plaintext, hash)` is used to validate the credential.

There is no password recovery feature described in the current API — an admin must reset or recreate a user account if the password is lost.

---

## 5. User Routes

Base path: `/v1/users`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/v1/users` | None | Register a new user (public) |
| GET | `/v1/users` | `authenticate` | List all users |
| GET | `/v1/users/:id` | `authenticate` | Get a single user by ID |
| PUT | `/v1/users/:id` | `authenticate` | Update a user's details |
| DELETE | `/v1/users/:id` | `authenticate` | Delete a user |

> The `POST /v1/users` route is intentionally public (no auth) to allow initial setup. In practice, the admin should restrict who can reach this endpoint in a production deployment (e.g., via network rules or by requiring an invite token), or only the first user (the admin) should be created this way.

> All other user routes require `authenticate` but do **not** apply a specific `authorizePage` check in the route mounting. In practice, only admins would navigate to user management in the UI.

---

## 6. Creating a User

**Request** (`POST /v1/users`):
```json
{
  "username": "jane",
  "email": "jane@example.com",
  "password": "strongpassword",
  "role": "SUPERVISOR",
  "phonenumber": "9876543210",
  "address": "123 Main St"
}
```

**Validation:**
- `username`, `email`, and `password` are required.
- `username` and `email` must be unique. If a duplicate is found, a `409 Conflict` is returned.
- `role` must be a valid member of the `Role` enum. Defaults to a base role if not provided (implementation-defined).

**Response:** Returns the created user object (without the password field).

---

## 7. Updating a User

**Request** (`PUT /v1/users/:id`):

Allows updating any combination of: `username`, `email`, `phonenumber`, `alternatePhonenumber`, `address`, `role`. Optionally, a `password` field can be included to change the password (it will be re-hashed before saving).

**Constraints:**
- The updated `username` and `email` must still be unique across all users (excluding the user being updated).
- Changing a user's `role` takes effect on their next token rotation (the new role will be embedded in the refreshed access token).

---

## 8. Deleting a User

**Request** (`DELETE /v1/users/:id`)

Deletes the user record. Any associated records (refresh tokens, authorizations, etc.) should be cascade-deleted or cleaned up. After deletion, any active sessions for that user will fail on the next refresh attempt because the user record and their refresh tokens are gone.

---

## 9. The Authorizations Table

**Table**: `authorizations`

| Field | Type | Description |
|---|---|---|
| `id` | Int (PK) | Auto-increment identifier |
| `userId` | UUID (FK → users.id) | The user being granted access |
| `access` | String | The page key being granted (e.g., `"brands"`) |

**Unique constraint**: `(userId, access)` — a user cannot be granted the same key twice.

This table stores **one row per user per page key**. For example, if a user has access to `brands`, `tasks`, and `dashboard`, there are three rows for that user.

The full list of valid page keys:

| Key | Covers |
|---|---|
| `brands` | Brand management |
| `products` | Product management |
| `tasks` | Task management |
| `dashboard` | Projects, inquiries, reports, low materials, wastage |
| `customers` | Customer management |
| `interiors` | Interior designer management |
| `settings` | Authorization management (the settings page) |
| `site-colors` | Colors, areas, and project-area-color assignments |
| `labours` | Labour records, contractor records, work logs |
| `labour-attendance` | Labour attendance marking |

> **ADMIN role bypasses this table entirely.** The middleware never queries `authorizations` for an admin — it calls `next()` immediately.

---

## 10. Authorization Routes

Base path: `/v1/authorizations` — requires `authorizePage("settings")`

| Method | Path | Description |
|---|---|---|
| GET | `/v1/authorizations` | List all authorization records (or for a specific user via query param) |
| POST | `/v1/authorizations` | Grant a page key to a user |
| DELETE | `/v1/authorizations/:id` | Revoke a specific authorization record |

---

## 11. How Access is Granted and Revoked

1. **Granting access**: An admin user navigates to the Settings page in the frontend, selects a user, and toggles on a page key. This calls `POST /v1/authorizations` with `{ userId, access: "brands" }`.

2. **Revoking access**: The admin toggles off the key. This calls `DELETE /v1/authorizations/:id` to remove that row.

3. **Propagation**: The change is stored in the database immediately. The user's next access token refresh (which happens automatically on their next request if the current token is expired) will embed the updated `access` array. If the user's access token is still valid (up to 7 days), the old `access` array may still be in effect until it rotates. This is an accepted trade-off for performance.

---

## 12. Unique Constraints Summary

| Table | Unique Fields |
|---|---|
| `users` | `username`, `email` (each independently unique) |
| `authorizations` | `(userId, access)` composite |
