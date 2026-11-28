# SPEC_AUTH — Authentication & Authorization

## 1. Overview

The Paints backend uses a **dual-token authentication** scheme based on JSON Web Tokens (JWTs). An **access token** (short-lived) is used to authenticate individual requests, and a **refresh token** (long-lived, stored in the database) is used to silently issue new access tokens without requiring the user to log in again. Both tokens are delivered as **HTTP-only cookies**, making them invisible to client-side JavaScript and resistant to XSS attacks.

---

## 2. Auth Routes

Base path: `/v1/auth`

| Method | Path | Description |
|---|---|---|
| POST | `/v1/auth/login` | Log in with username + password |
| POST | `/v1/auth/logout` | Log out, invalidate refresh token |
| POST | `/v1/auth/refresh` | Manually refresh tokens (normally automatic) |

These routes require **no prior authentication**.

---

## 3. Login Flow

### Step 1 — Credential Validation

The client sends a `POST /v1/auth/login` request with:
```json
{
  "username": "john",
  "password": "secret123"
}
```

The service looks up the user by `username`. If not found, returns `401`. If found, it compares the submitted password against the stored bcrypt hash using `bcrypt.compare`. If the password does not match, returns `401`.

### Step 2 — Fetch Authorizations

After successful credential validation, the service queries the `authorizations` table for all rows where `userId` matches the authenticated user. It extracts the `access` string from each row into an array (e.g., `["brands", "dashboard", "tasks"]`).

### Step 3 — Generate Access Token

The access token is a JWT signed with `JWT_ACCESS_SECRET`. Its payload contains:

```json
{
  "id": "<user-uuid>",
  "role": "SUPERVISOR",
  "access": ["brands", "dashboard", "tasks"]
}
```

The `access` array is embedded directly in the token so that page-level permission checks can be performed without a database query on every request.

**Expiry**: 7 days.

### Step 4 — Generate Refresh Token

A refresh token is:
1. Signed with `JWT_REFRESH_SECRET`.
2. Associated with a new database record in the `refreshTokens` table, which stores:
   - `userId`
   - `role` (at time of issue)
   - `familyId` (a UUID grouping all tokens issued from the same original login session)
   - `isUsed: false`
   - `createdAt`

**Expiry**: 30 days (enforced by checking `createdAt` age, not just the JWT expiry, since the token can be rotated before expiry).

### Step 5 — Set Cookies

Both tokens are set as HTTP-only cookies on the response:

| Cookie | Value | Settings |
|---|---|---|
| `accessToken` | Signed JWT | `httpOnly`, `secure` (in production), `sameSite: strict` |
| `refreshToken` | Signed JWT | `httpOnly`, `secure` (in production), `sameSite: strict` |

`sameSite: strict` means the browser only sends these cookies with same-origin requests. Since the frontend (Netlify) and backend (Render) are different origins, the CORS `credentials: true` setting and appropriate cookie domain configuration are required.

---

## 4. The `authenticate` Middleware

This middleware is applied to **all routes** except the public ones (user registration and auth routes). It runs the following logic on every protected request:

### Step 1 — Check Refresh Token Cookie

If the `refreshToken` cookie is missing or absent, the middleware returns `401 Unauthorized`. The refresh token's presence is the fundamental signal that a session exists.

### Step 2 — Try to Decode Access Token

The middleware attempts to verify the `accessToken` cookie using `JWT_ACCESS_SECRET`.

- **If valid and not expired**: The decoded payload `{ id, role, access }` is attached to `req.user`. The request proceeds.
- **If expired or invalid**: Move to Step 3.

### Step 3 — Validate Refresh Token

The middleware decodes the `refreshToken` JWT (without throwing on expiry, to inspect its payload). It queries the `refreshTokens` table by the token's identifier.

**If the refresh token's `isUsed` flag is `true`**: This means a previously-rotated token is being reused — a sign of token theft. The middleware:
1. Deletes **all** refresh tokens in the database for that `userId` (complete session revocation).
2. Clears both cookies.
3. Returns `401` with a security warning.

**If the refresh token is older than 30 days**: It has expired. The middleware clears cookies and returns `401`.

### Step 4 — Token Rotation

If the refresh token is valid and not reused, the middleware performs **refresh token rotation**:

1. Marks the current refresh token record as `isUsed: true`.
2. Fetches the user's current authorizations from the database (so the access array is always up to date).
3. Generates a new access token with the fresh `{ id, role, access }` payload.
4. Creates a new refresh token record in the database (same `familyId`, `isUsed: false`).
5. Sets both new tokens as cookies on the response.
6. Attaches the decoded user info to `req.user`.

The request then continues normally. The client transparently receives fresh cookies without any extra round-trip.

---

## 5. The `authenticateAdmin` Middleware

This middleware is used for payment routes. It performs the same full authentication flow as `authenticate`, but after resolving `req.user`, it also checks:

```typescript
if (req.user.role !== "ADMIN") {
  return res.status(403).json({ message: "Admin access required" });
}
```

Non-admin users receive a `403 Forbidden` even if they are otherwise authenticated.

---

## 6. The `authorizePage(key)` Middleware

This middleware is a factory function that takes a page key string and returns an Express middleware:

```typescript
authorizePage("brands") // returns a middleware function
```

The returned middleware:
1. Assumes `req.user` is already set (always used after `authenticate`).
2. If `req.user.role === "ADMIN"`: **bypasses the check** and calls `next()`. Admins always have full access.
3. Otherwise: checks whether `key` is present in `req.user.access[]`.
   - If yes: calls `next()`.
   - If no: returns `403 Forbidden`.

The `access` array comes from the access token payload, which was set at login time (and refreshed during token rotation). This means the check is performed **without any database query** on each request — it is a pure in-memory array lookup.

> **Note**: If an admin changes a user's authorizations, the changes take effect the next time the user's access token is refreshed (at most 7 days, but typically sooner due to token rotation on each request).

---

## 7. Logout Flow

The client sends `POST /v1/auth/logout`. The middleware:

1. Reads the `refreshToken` cookie and decodes it to find the token's database ID.
2. Deletes that specific `refreshTokens` record from the database.
3. Clears both the `accessToken` and `refreshToken` cookies from the response (sets them with `maxAge: 0`).
4. Returns `200 OK`.

After logout, any subsequent request with the cleared cookies will fail the `authenticate` check at Step 1.

---

## 8. Refresh Token Reuse Detection (Security)

The system uses the **refresh token rotation with reuse detection** pattern to protect against token theft:

- Every time a refresh token is used to issue a new access token, the old refresh token is marked `isUsed: true` and a new one is created.
- All tokens in the same login session share a `familyId`.
- If a used refresh token is presented (e.g., by an attacker who stole an old token), the system detects the reuse via `isUsed: true` and **revokes the entire family** by deleting all refresh tokens for that user.
- This forces the legitimate user (and the attacker) to log in again, limiting the damage of a stolen token.

---

## 9. Token Structure Summary

| Token | Secret | Expiry | Payload |
|---|---|---|---|
| Access Token | `JWT_ACCESS_SECRET` | 7 days | `{ id, role, access[] }` |
| Refresh Token | `JWT_REFRESH_SECRET` | 30 days (DB-enforced) | `{ id }` or similar minimal payload |

---

## 10. Cookie Settings

| Setting | Value | Reason |
|---|---|---|
| `httpOnly` | true | JavaScript cannot read the cookie — prevents XSS theft |
| `secure` | true (production) | Cookie only sent over HTTPS |
| `sameSite` | strict | Cookie only sent with same-origin requests (CSRF protection) |
| `maxAge` (access) | 7 days in ms | Matches JWT expiry |
| `maxAge` (refresh) | 30 days in ms | Matches DB expiry check |

---

## 11. `req.user` Shape

After `authenticate` or `authenticateAdmin` succeeds, the following object is available on every request:

```typescript
req.user = {
  id: string;       // UUID of the authenticated user
  role: Role;       // e.g. "ADMIN", "SUPERVISOR"
  access: string[]; // e.g. ["brands", "dashboard", "tasks"]
}
```

All subsequent middleware and controllers can rely on `req.user` being set.
