# Vendora Wix-Level Visual Website Editor — Architecture Decisions

## Existing Codebase Audit (Phase 1)
- **Monorepo:** `pnpm` workspace (`apps/web`, `apps/api`, `packages/shared`)
- **Frontend:** Next.js 15.2 App Router, React 19, TypeScript strict (`noUncheckedIndexedAccess`), Tailwind CSS v4, shadcn/ui + Radix primitives, `lucide-react`, `zustand`, `immer`, `nanoid`.
- **Backend:** Fastify 5 (`/api/v1/*`), PostgreSQL 16 (`pg` pool + versioned SQL migrations in `apps/api/migrations/`), JWT auth + `requireTenant` / `requireRole` middleware.
- **Existing Theme Engine:** `templates`, `tenant_themes`, `tenant_theme_versions` (`0003_theme_engine.sql`). Existing live storefront at `/s/[slug]` and `/s/[slug]/[...route]`.

## Architectural Decisions (Wix Defaults)
1. **Route parameter compatibility:** Next.js App Router uses `[themeId]` at `/dashboard/online-store/editor/[themeId]` (which holds the tenant's theme/template instance UUID). We preserve this exact path so existing links from `/dashboard/online-store/themes` work seamlessly without breaking.
2. **Non-destructive migration:** We add `site_documents`, `site_document_versions`, `site_assets`, `site_redirects`, and `site_form_submissions` in `0004_site_documents.sql`. Existing `tenant_themes` rows are automatically converted on first load via `buildSiteDocumentFromLegacyTheme` without deleting or mutating legacy HTML/Liquid templates.
3. **Single source of truth (`SiteDocument`):** All editor state and published snapshots are validated by strict Zod schemas in `@vendora/shared`. Desktop (`1280px`) is the base breakpoint; `tablet` (`768px`) inherits `desktop`; `mobile` (`375px`) inherits `tablet`.
4. **Iframe-isolated canvas + shared renderer:** The canvas renders inside an `<iframe>` at `/editor-canvas` using the exact same `SiteRenderer` component that powers live public rendering, guaranteeing 100% WYSIWYG parity and CSS isolation.
5. **Command-based state + Immer patches:** Every document mutation flows through typed commands in `apps/web/src/editor/store.ts` producing Immer patches/inversePatches for O(1) undo/redo and gesture coalescing.
6. **Optimistic concurrency:** `PUT /api/v1/site-documents/:themeId` checks `expectedVersion` and returns `409 CONFLICT` if another tab saved a newer version.
7. **Zero emojis in Editor UI:** All editor chrome uses `lucide-react` icons and semantic Tailwind tokens (`bg-card`, `border-border`, `text-foreground`, `bg-primary`).
