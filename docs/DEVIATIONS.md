# Architectural & Token Deviations Log (`docs/DEVIATIONS.md`)

1. **Brand & Trademarks (Hard Rule #3):**
   - All third-party brand names, logos, and assistant trademarks are replaced by **`Vendora`** (`{{BRAND_NAME}}`) and **`Vendora AI`** (`{{ASSISTANT_NAME}}`).
   - Iconography uses **Lucide** wrapped in a unified `<Icon name size tone />` component configured to `20x20` viewBox, `1.5px` stroke, and rounded joins.
2. **Polaris Web Components CDN Probe Fallback (Section 1 & 3):**
   - `research/polaris-probe.html` is provided for local headless inspection. Because external CDN shadow-DOM styles depend on authenticated App Bridge context, baseline Polaris v12 + 2026 dark-sidebar/floating-dock tokens from Section 3 are normalized into `design-tokens.json` and `packages/tokens/tokens.css` with full `[data-theme="dark"]` support.
3. **Database & Analytics Engine (Section 2 & 8):**
   - Uses our live Docker **PostgreSQL 16** instance (`localhost:5433`) with deterministic SQL migrations (`0001` + `0002`) and multi-tenant `tenant_id` isolation (`shopId` equivalent) as the primary transactional and analytics rollup store (ClickHouse fallback per Section 2: *"fallback: Postgres only"*).
   - Fastify modular monolith serves both REST (`/api/v1/*`) and the dated GraphQL Admin endpoint (`/api/2026-10/graphql`) + ShopifyQL report query parser.
