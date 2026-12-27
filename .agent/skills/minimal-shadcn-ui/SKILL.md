---
name: minimal-shadcn-ui
description: >-
  Enforces a clean Apple/Linear/Arc Browser aesthetic using Tailwind CSS and
  shadcn/ui with zero emojis (Lucide icons only) and dynamic per-tenant theming
  via CSS variables. Use whenever building or reviewing frontend UI components,
  layouts, storefronts, or ERP dashboards.
---

# Minimal shadcn/ui Design System (Vendora & Multi-Tenant Storefront)

## 1. Estetik Prinsiplər
- **İlham:** Apple, Linear və Arc Browser təmizliyi.
- Yüksək oxunaqlılıq, aydın tipografik iyerarxiya, balanslı boşluq (whitespace) və incə `1px` sərhədlər.
- Ağır kölgələr, lazımsız qradientlər və vizual səs-küydən uzaq dur.
- Məlumat sıx ERP cədvəllərində tabular rəqəmlər (`tabular-nums`), kompakt sətir hündürlüyü və aydın status badge-ləri istifadə et.

## 2. Qəti Qayda: Emoji Qadağandır
- UI-da, düymələrdə, başlıqlarda, badge-lərdə, bildirişlərdə və boş vəziyyətlərdə (empty states) **heç bir emoji istifadə etmə**.
- Bütün ikonalar yalnız **`lucide-react`** kitabxanasından, vahid stroke qalınlığı (`strokeWidth={1.75}` və ya `2`) və ardıcıl ölçülərlə (`16px` inline, `20px` naviqasiya) istifadə olunmalıdır.

## 3. Multi-Tenant Dinamik Tema (CSS Variables)
- Rəngləri komponentlərdə hardcode etmə (`bg-blue-600` əvəzinə `bg-primary`, `text-primary-foreground`, `bg-muted`, `border-border`).
- Hər tenant bazadan gələn öz brend ayarlarını (əsas rəng, aksent rəng, loqo URL, favicon, font/radius) root səviyyəsində CSS variables (`--primary`, `--ring`, `--accent`, `--radius`) kimi inject edir.
- Həm Vendora ERP paneli, həm də tenant storefront-u (`mirmirisu.localhost`) eyni dizayn token-ləri ilə dinamik brendlənməlidir.

## 4. Komponent və Vəziyyət Standartları
- Yalnız `shadcn/ui` primitivləri üzərində qur (`Button`, `Dialog`, `Sheet`, `Table`, `Badge`, `Form`, `Command`, `Sonner`).
- Hər interaktiv ekranın **Loading (Skeleton)**, **Empty State (Lucide icon + CTA)**, **Error State** və **Responsive (Mobile + Desktop)** vəziyyəti mütləq olmalıdır.
- Minimum WCAG AA rəng kontrastını və klaviatura naviqasiyasını (focus ring) qoru.
