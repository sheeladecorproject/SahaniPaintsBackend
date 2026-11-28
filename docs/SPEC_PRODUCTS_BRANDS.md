# SPEC_PRODUCTS_BRANDS — Products & Brands

## 1. Overview

Products and brands are the core of the material catalogue. A **brand** represents a paint manufacturer (e.g., Asian Paints, Berger). A **product** is a specific paint product belonging to a brand, with a defined price, size, and coverage characteristics. Products are used in project material allocation and cost estimation.

---

## 2. Brands

### Model — `brands`

| Field | Type | Description |
|---|---|---|
| `id` | UUID (PK) | Auto-generated identifier |
| `name` | String (unique) | Brand name — must be unique across all brands |
| `description` | String? | Optional description of the brand |
| `createdAt` | DateTime | Record creation timestamp |

Brands are simple reference entities. Their main purpose is to group products under a known manufacturer.

### Brand Routes — `/v1/brands` (`authorizePage("brands")`)

| Method | Path | Description |
|---|---|---|
| GET | `/v1/brands` | List all brands |
| GET | `/v1/brands/:id` | Get a single brand |
| POST | `/v1/brands` | Create a new brand |
| PUT | `/v1/brands/:id` | Update a brand |
| DELETE | `/v1/brands/:id` | Delete a brand |

**Unique constraint**: `name` — attempting to create or update a brand to a name that already exists returns `409 Conflict`.

**Delete consideration**: Deleting a brand that has associated products may fail or cascade (depending on schema setup). The frontend should warn before deleting a brand with linked products.

---

## 3. Products

### Model — `products`

| Field | Type | Description |
|---|---|---|
| `id` | UUID (PK) | Auto-generated identifier |
| `name` | String | Product name (e.g., "Apex Exterior Emulsion") |
| `brandId` | UUID (FK → brands.id) | The brand this product belongs to |
| `price` | Decimal | Price per unit (per litre, per tin, etc.) |
| `coverageSqFt` | Decimal? | How many square feet one litre covers (for square-footage billing) |
| `coverageRnFt` | Decimal? | How many running feet one litre covers (for running-footage billing) |
| `hasToken` | Boolean | Whether this product uses token-based tracking |
| `size` | String (default `"1ltr"`) | The container size of this product variant |
| `createdAt` | DateTime | Record creation timestamp |

### Unique Constraint

The combination `(name, size)` must be unique. This means you can have:
- "Apex Exterior Emulsion" in "1ltr"
- "Apex Exterior Emulsion" in "4ltr"
- "Apex Exterior Emulsion" in "10ltr"

...as separate product records with different prices. But you cannot have two records with the same name and same size.

---

## 4. Product Size Options

The `size` field is a string. Conventionally used values:

| Value | Meaning |
|---|---|
| `1ltr` | 1-litre container (default) |
| `4ltr` | 4-litre tin |
| `10ltr` | 10-litre drum |
| `20ltr` | 20-litre drum |
| `200ml` | Small sample/touch-up size |

The backend does not enforce an enum for `size` — it accepts any string — but the frontend should constrain the user to known options to maintain consistency.

---

## 5. Coverage Fields

Coverage fields are used in the **quotation calculation** feature:

- **`coverageSqFt`**: The area (in square feet) that 1 litre of this product can cover. Used when billing is based on sq.ft.
- **`coverageRnFt`**: The length (in running feet) that 1 litre can cover. Used when billing is based on linear/running footage (e.g., trims, borders).

These fields are optional. If a product has `coverageSqFt = 80`, it means 1 litre covers 80 sq.ft. To paint 400 sq.ft, you would need approximately 5 litres.

The quotation system (in the `project_products` module) uses these values to calculate material requirements and estimated costs when a project area and unit are specified.

---

## 6. The `hasToken` Flag

Some products are tracked using a **token system**. When `hasToken` is `true`:

- The product requires a formal material issue/token before being used on a project.
- This flag is typically used for high-value or controlled materials where the company wants a formal record of issuance before the product leaves the store.
- The `project_material_logs` table records actual usage, and the token workflow may require additional approval steps managed in the frontend.

When `hasToken` is `false`, the product can be freely allocated and used without token-based tracking.

---

## 7. Product Routes — `/v1/products` (`authorizePage("products")`)

| Method | Path | Description |
|---|---|---|
| GET | `/v1/products` | List all products (can be filtered by brandId, name, etc.) |
| GET | `/v1/products/:id` | Get a single product |
| POST | `/v1/products` | Create a new product |
| PUT | `/v1/products/:id` | Update a product |
| DELETE | `/v1/products/:id` | Delete a product |

### Creating a Product

**Request** (`POST /v1/products`):
```json
{
  "name": "Apex Exterior Emulsion",
  "brandId": "<brand-uuid>",
  "price": 350.00,
  "coverageSqFt": 80,
  "coverageRnFt": null,
  "hasToken": false,
  "size": "4ltr"
}
```

**Validation:**
- `name`, `brandId`, `price` are required.
- `brandId` must reference an existing brand.
- The `(name, size)` combination must not already exist — returns `409 Conflict` if duplicate.

---

## 8. Product Listing and Filtering

`GET /v1/products` supports:

| Param | Description |
|---|---|
| `brandId` | Filter products by brand |
| `search` | Search by product name |
| `hasToken` | Filter by token-required status (`true`/`false`) |

Results typically include the brand name via a Prisma `include` relation.

---

## 9. Products Used in Projects

Products are referenced in two project-level tables:

| Table | Usage |
|---|---|
| `project_products` | Allocates a product to a project for a specific area, with unit, rate, and litres used |
| `project_material_logs` | Records actual daily consumption of a product on a project |

Deleting a product that is referenced in `project_products` or `project_material_logs` may be blocked (foreign key constraint). The admin should deactivate or reassign usages before deleting a product.

---

## 10. Relationship Summary

```
brands
  └── products (many, via brandId)
        └── project_products (many, via productId)
        └── project_material_logs (many, via productId)
```

A brand must exist before a product can be created. A product must exist before it can be assigned to a project.
