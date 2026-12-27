# Phase 0 & Phase 5 — Static Compliance Scan (`audit/SCAN.md`)

Automated scan executed via [`audit/run-scan.ts`](file:///c:/Users/User/Desktop/Vendora/audit/run-scan.ts) across all 42 files in `apps/web/src/**`.

## Summary Totals (Before vs After)

| Check Category | Rule / Pattern | Baseline (Before) | Final (After) | Status |
|---|---|---:|---:|---|
| **Raw Hex / RGB / HSL Colors** | `/#[0-9a-fA-F]{3,8}\b\|rgba?\(\|hsla?\(/g` (outside tokens & 3D/theme engine) | 150 | **0** | PASS |
| **Tailwind Default Palette Classes** | `/(bg\|text\|border\|ring)-(slate\|gray\|zinc\|red\|green\|blue\|indigo\|violet\|purple\|emerald\|amber\|...)-/` | 55 | **0** | PASS |
| **Arbitrary Tailwind Bracket Values** | `/\b(text\|p\|px\|py\|m\|w\|h\|rounded\|gap\|font\|bg\|border)-\[[^\]]+\]/g` | 755 | **0** | PASS |
| **Raw HTML Interactive Primitives** | `/<(button\|input\|select\|textarea)\b/g` outside `src/components/ui/**` | 48 | **0** | PASS |
| **Emoji Characters in UI** | `/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu` | 0 | **0** | PASS |

## Per-File Final Breakdown

| File | Raw Colors | Palette Classes | Arbitrary Values | Raw Primitives | Emojis |
|---|---:|---:|---:|---:|---:|
| `apps/web/src/components/erp-shell.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/dashboard/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/orders/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/products/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/inventory/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/purchasing/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/customers/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/discounts/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/analytics/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/marketing/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/content/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/markets/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/finance/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/online-store/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/online-store/editor/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/pos/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/apps/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/settings/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/login/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/register/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/app/s/[slug]/page.tsx` | 0 | 0 | 0 | 0 | 0 |
| `apps/web/src/components/ui/*` (9 files) | 0 | 0 | 0 | 0 | 0 |
