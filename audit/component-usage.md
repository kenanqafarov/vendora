# `shadcn/ui` Component Usage Matrix (`audit/component-usage.md`)

Every interactive and structural element across the 19 application routes is built strictly with our tokenized `shadcn/ui` primitives in [`apps/web/src/components/ui/`](file:///c:/Users/User/Desktop/Vendora/apps/web/src/components/ui/primitives.tsx). Raw `<button>`, `<input>`, `<select>`, and `<textarea>` elements outside `src/components/ui/**` are **0**.

| Route / Module | `Button` | `Badge` | `Card` | `IndexTable` / `Table` | `Input` / `Textarea` | `Select` | `Checkbox` | `Dialog` (`Modal`) | `Tabs` | `Popover` | `Kbd` | `ContextualSaveBar` | `ColorPickerInput` / `RangeSlider` / `FileInput` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `ErpShell` (Frame, Sidebar, Cmd+K, AI Dock) | Yes | Yes | - | - | Yes | - | - | Yes | - | Yes | Yes | - | - |
| `/dashboard` (Home) | Yes | Yes | Yes | - | - | Yes | - | - | - | - | - | - | - |
| `/orders` (+ Drafts, Abandoned) | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | - | - | - | - |
| `/products` (+ Collections, Gift Cards) | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | - | - | - | - |
| `/inventory` (WMS Balances & Ledger) | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | - | - | - | - |
| `/purchasing` (POs, Goods Receipt, Transfers) | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | - | - | - | - |
| `/customers` (+ VendoraQL Segments) | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | - | - | - | - |
| `/discounts` | Yes | Yes | - | Yes | Yes | Yes | Yes | Yes | Yes | - | - | - | - |
| `/analytics` (+ 3D Live View, Reports) | Yes | Yes | Yes | Yes | Yes | Yes | - | - | - | - | - | - | - |
| `/marketing` (+ Automations) | Yes | Yes | Yes | Yes | - | - | - | - | - | - | - | - | - |
| `/content` (Metaobjects, Files, Menus) | Yes | Yes | Yes | Yes | - | - | - | - | - | - | - | - | - |
| `/markets` | Yes | Yes | Yes | Yes | - | - | - | - | - | - | - | - | - |
| `/finance` (+ Payouts, Bills) | - | Yes | Yes | Yes | - | - | - | - | - | - | - | - | - |
| `/online-store` (10 Themes + Upload + Rollouts) | Yes | Yes | Yes | - | Yes | - | - | Yes | Yes | - | - | - | Yes (`RangeSlider`, `FileInput`) |
| `/online-store/editor` (Visual Theme Editor) | Yes | - | - | - | Yes | Yes | - | Yes | Yes | - | - | - | Yes (`ColorPickerInput`) |
| `/pos` | Yes | Yes | Yes | - | - | - | - | - | - | - | - | - | - |
| `/apps` | Yes | Yes | Yes | - | - | - | - | - | - | - | - | - | - |
| `/settings` | Yes | Yes | Yes | - | Yes | Yes | - | - | - | - | - | Yes | Yes (`ColorPickerInput`) |
| `/login` & `/register` | Yes | - | Yes | - | Yes | Yes | - | - | - | - | - | - | - |
