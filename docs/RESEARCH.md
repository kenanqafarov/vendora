# Research Findings — 2026 Admin "New Look" (September 15, 2026 Rollout)

## 1. Frame & Structural Changes (Sept 15, 2026 Rollout)
1. **Elimination of Global Top Bar:**
   - The 56px top bar was removed to maximize vertical canvas space.
   - **Store Picker**, **Global Search (`Ctrl+K` / `⌘K`)**, and **Notifications Bell** moved into the top header block of the **Dark Collapsible Left Sidebar (`--p-color-bg-inverse: #1A1A1A`)**.
2. **Dark Collapsible Left Sidebar (`240px` expanded / `60px` collapsed rail):**
   - Background: `--p-color-bg-inverse` (`#1A1A1A`), elevated surface / active item fill: `--p-color-bg-surface-inverse` (`#303030`).
   - Nav items: `32px` row height, `8px` radius (`--p-border-radius-200`), `20px` icon (`1.5px` stroke, rounded joins), `13px` font size (`--p-font-size-325`), medium weight (`550`), active weight (`650`) with `#FFFFFF` text.
   - Sub-navigation items appear **only under the active parent** with a left vertical guide rail (`1px solid #303030`).
   - Section headers (`Sales channels`, `Apps`) use `12px` (`--p-font-size-300`) secondary inverse text (`#B5B5B5`) with a right chevron disclosure affordance.
   - Bottom pinned footer: `Settings` + sidebar collapse rail toggle (`[«]`) + theme switcher (`Light / Dark`).
3. **Floating Assistant Dock (`Ask Vendora AI…`):**
   - Replaces the static top-bar button with a **floating bottom-center pill dock** (`z-index: 450`, magic purple `--p-color-bg-fill-magic: #8051FF`).
   - Exposes `--app-safe-area-bottom: 76px` so page content and sticky footers never collide with the dock.
   - Supports quick upward floating sheet Q&A, tool-calling with **Confirmation Cards** before executing mutations, and expandable right side panel (`400px`).

## 2. Typography, Surfaces, Bevels & Data Visualization
- **Font:** `Inter` variable font (`450` regular, `550` medium, `650` semibold, `700` bold) with `font-variant-numeric: tabular-nums` enforced across all metrics, prices, and tables.
- **Canvas & Cards:**
  - Page canvas: `--p-color-bg` (`#F1F1F1` light / `#0D0D0D` dark).
  - Card surface: `--p-color-bg-surface` (`#FFFFFF` light / `#1A1A1A` dark), `12px` radius (`--p-border-radius-300`), signature 1px bevel + bottom elevation (`--p-shadow-100` + `1px solid var(--p-color-border)`).
- **Buttons:**
  - Primary brand fill: `--p-color-bg-fill-brand` (`#303030`) with top glossy gradient (`linear-gradient(180deg, rgba(48,48,48,0) 63.53%, rgba(255,255,255,0.15) 100%)`) and multi-inset bevel shadow (`--p-shadow-button-primary`).
  - Default control height: `28px` (`slim: 24px`, `large: 32px`), inputs `32px`, table rows `40px` comfortable / `32px` condensed.
- **Analytics Charts:**
  - Current period line: `--p-color-viz-primary` (`#0094D5`, solid `2px`).
  - Comparison period line: `--p-color-viz-comparison` (`#8FD4F2`, dashed `4 4`).
  - Horizontal gridlines only (`--p-color-border-secondary: #EBEBEB`).
