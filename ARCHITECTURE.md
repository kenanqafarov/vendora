# Vendora — System Architecture (`ARCHITECTURE.md`)

## 1. Monorepo Layout
- `packages/tokens/tokens.css` & `design-tokens.json`: Complete `--p-*` CSS custom property token library (light + `[data-theme="dark"]`).
- `packages/shared`: Shared domain enums, Zod validation schemas, and REST/JSON DTO contracts.
- `apps/api`: Fastify Modular Monolith (`/api/v1/*`) connected to PostgreSQL 16 (`localhost:5433`).
- `apps/web`: Next.js 15 App Router — 2026 Dark-Sidebar Admin + Multi-Tenant Public Storefront (`/s/[slug]` & `<slug>.localhost`).

## 2. Multi-Tenant & Heavy ERP/WMS Guarantees
- Every tenant-scoped table enforces `tenant_id UUID NOT NULL` with composite indexes prefixed by `tenant_id`.
- Stock mutations (`inventory_movements` append-only ledger + `inventory_balances` 4-state balances: `on_hand`, `reserved`, `available`, `incoming`) execute inside ACID transactions with `SELECT ... FOR UPDATE` row locks.
- Purchase Orders automatically recalculate Weighted Average Cost (WAC) on Goods Receipt.
