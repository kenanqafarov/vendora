export type SectionType =
  | "announcement_bar"
  | "hero"
  | "featured_products"
  | "image_block"
  | "text_box"
  | "features_grid"
  | "banner_cta"
  | "testimonials"
  | "faq"
  | "custom_template";

export interface SectionLayout {
  offsetX?: number;
  offsetY?: number;
  widthPct?: number; // 30..100
  minHeight?: number; // px
  paddingY?: number; // px
  zIndex?: number;
  opacity?: number; // 0.1..1
}

export type CanvasElementKind = "text" | "image" | "button" | "shape" | "badge";

export interface CanvasElement {
  id: string;
  kind: CanvasElementKind;
  x: number; // px relative to section
  y: number; // px relative to section
  width: number; // px
  height: number; // px
  rotation?: number; // deg
  zIndex?: number;
  opacity?: number;
  content?: string;
  href?: string;
  imageUrl?: string;
  bgColor?: string;
  textColor?: string;
  fontSize?: number;
  fontWeight?: "400" | "500" | "600" | "700";
  borderRadius?: number;
}

export function createCanvasElement(
  kind: CanvasElementKind,
  overrides?: Partial<CanvasElement>
): CanvasElement {
  const base: Record<CanvasElementKind, Omit<CanvasElement, "id" | "kind">> = {
    text: {
      x: 48,
      y: 48,
      width: 280,
      height: 64,
      rotation: 0,
      zIndex: 20,
      opacity: 1,
      content: "İki dəfə klikləyib mətni dəyişin",
      bgColor: "transparent",
      textColor: "#111827",
      fontSize: 22,
      fontWeight: "700",
      borderRadius: 8,
    },
    image: {
      x: 80,
      y: 60,
      width: 260,
      height: 190,
      rotation: 0,
      zIndex: 20,
      opacity: 1,
      imageUrl: "",
      bgColor: "#F3F4F6",
      textColor: "#6B7280",
      borderRadius: 14,
    },
    button: {
      x: 64,
      y: 120,
      width: 170,
      height: 46,
      rotation: 0,
      zIndex: 22,
      opacity: 1,
      content: "İndi Sifariş Et",
      href: "/catalog",
      bgColor: "#005BD3",
      textColor: "#FFFFFF",
      fontSize: 14,
      fontWeight: "600",
      borderRadius: 999,
    },
    shape: {
      x: 56,
      y: 56,
      width: 220,
      height: 140,
      rotation: 0,
      zIndex: 15,
      opacity: 0.9,
      bgColor: "#E0ECFF",
      textColor: "#0F172A",
      borderRadius: 18,
    },
    badge: {
      x: 48,
      y: 36,
      width: 150,
      height: 34,
      rotation: 0,
      zIndex: 24,
      opacity: 1,
      content: "YENİ -20%",
      bgColor: "#111827",
      textColor: "#FFFFFF",
      fontSize: 12,
      fontWeight: "700",
      borderRadius: 999,
    },
  };

  return {
    id: `el-${kind}-${Date.now().toString().slice(-5)}-${Math.floor(Math.random() * 90 + 10)}`,
    kind,
    ...base[kind],
    ...overrides,
  };
}

export interface StorefrontSection {
  id: string;
  type: SectionType;
  visible: boolean;
  settings: Record<string, unknown>;
}

export interface StorefrontPageConfig {
  id: string;
  title: string;
  path: string; // e.g. "/", "/catalog", "/about", "/contact", "/wholesale"
  sections: StorefrontSection[];
}

export interface VendoraThemeBundle {
  schemaVersion: "1.0";
  id: string;
  name: string;
  source?: string; // Open-source reference (e.g. "Open Source · MIT")
  category: string;
  description: string;
  tokens: {
    primaryColor: string;
    accentColor: string;
    bgColor: string;
    textColor: string;
    fontFamily: "sans" | "serif" | "mono" | "rounded";
    radius: "0rem" | "0.375rem" | "0.5rem" | "0.75rem" | "1rem";
  };
  customCss?: string;
  sections: StorefrontSection[];
  pages?: StorefrontPageConfig[];
}

export const SECTION_CATALOG: Array<{
  type: SectionType;
  label: string;
  description: string;
  defaultSettings: Record<string, unknown>;
}> = [
  {
    type: "announcement_bar",
    label: "Announcement Bar",
    description: "Top promo strip (free delivery, discount code)",
    defaultSettings: {
      text: "Bakı daxili sürətli çatdırılma · WELCOME10 kodu ilə 10% endirim",
    },
  },
  {
    type: "hero",
    label: "Hero Banner",
    description: "Main headline, subtitle, optional hero image & CTA",
    defaultSettings: {
      badge: "Yeni Kolleksiya 2026",
      title: "Gündəlik keyfiyyət, bir kliklə qapınızda",
      subtitle: "Anbardan birbaşa çatdırılma və real-time stok təminatı.",
      ctaText: "Kataloqa bax",
      ctaHref: "/catalog",
      imageUrl: "",
      align: "left",
    },
  },
  {
    type: "featured_products",
    label: "Products Grid (Live ERP)",
    description: "Automatically syncs published products, multi-image carousels & live stock",
    defaultSettings: {
      heading: "Seçilmiş Məhsullar",
      subheading: "Products bölməsindən əlavə etdiyiniz bütün məhsullar avtomatik bura düşür",
      columns: 3,
      showCategories: true,
    },
  },
  {
    type: "image_block",
    label: "Image & Media Block",
    description: "Upload local image or URL with caption, aspect ratio & link",
    defaultSettings: {
      imageUrl: "",
      caption: "Yeni mövsüm kampaniyası",
      alt: "Storefront showcase image",
      aspect: "wide",
      rounded: true,
    },
  },
  {
    type: "text_box",
    label: "Text Box / Rich Content",
    description: "Editable heading, rich body paragraph, alignment & optional link button",
    defaultSettings: {
      heading: "Brend hekayəmiz",
      body: "Biz yüksək keyfiyyətli məhsulları birbaşa anbardan, şəffaf qiymət və sürətli çatdırılma ilə təqdim edirik.",
      align: "left",
      buttonText: "Ətraflı oxu",
      buttonHref: "/about",
    },
  },
  {
    type: "features_grid",
    label: "Trust & Features Grid",
    description: "3-column value propositions (delivery, quality, wholesale)",
    defaultSettings: {
      heading: "Niyə bizi seçirlər?",
      items: [
        { title: "Sürətli Çatdırılma", desc: "Bakı və ətraf qəsəbələrə eyni gün çatdırılma." },
        { title: "100% Orijinal & Təzə", desc: "Partiya və son istifadə tarixi nəzarəti ilə." },
        { title: "B2B Topdan Satış", desc: "Mağaza və ofislər üçün xüsusi qutu qiymətləri." },
      ],
    },
  },
  {
    type: "banner_cta",
    label: "Promo / B2B Banner",
    description: "High-contrast callout banner for wholesale or flash offers",
    defaultSettings: {
      title: "Korporativ və Topdan Sifarişlər",
      subtitle: "Mağazanız və ya ofisiniz üçün xüsusi qiymət siyahısı əldə edin.",
      buttonText: "WhatsApp ilə əlaqə",
    },
  },
  {
    type: "testimonials",
    label: "Customer Reviews",
    description: "Social proof cards from verified buyers",
    defaultSettings: {
      heading: "Müştəri Rəyləri",
      items: [
        { author: "Aysel M.", role: "Bakı", quote: "Sifarişim 2 saat ərzində qapıma çatdı, qablaşdırma əla idi." },
        { author: "Rəşad Ə.", role: "B2B Tərəfdaş", quote: "Hər həftə topdan qutu sifariş edirik, stok heç vaxt problem olmur." },
        { author: "Nigar K.", role: "Daimi Müştəri", quote: "Instagram linkindən 30 saniyəyə sifariş vermək çox rahatdır." },
      ],
    },
  },
  {
    type: "faq",
    label: "FAQ Accordion",
    description: "Frequently asked questions about shipping and returns",
    defaultSettings: {
      heading: "Tez-tez verilən suallar",
      items: [
        { q: "Çatdırılma nə qədər vaxt aparır?", a: "Bakı daxili sifarişlər eyni gün, regionlara 1-2 iş günü ərzində çatdırılır." },
        { q: "Ödəniş necə olunur?", a: "Qapıda nağd, POS-terminal və ya bank köçürməsi ilə ödəniş edə bilərsiniz." },
      ],
    },
  },
  {
    type: "custom_template",
    label: "Custom Liquid / HTML Block",
    description: "Write custom HTML with {{store.name}}, {{store.currency}}, {{products.count}}",
    defaultSettings: {
      template: `<section style="padding:32px;border-radius:16px;border:1px solid rgba(0,0,0,0.08);text-align:center;">
  <h3 style="font-size:20px;font-weight:700;margin-bottom:8px;">{{store.name}} — Rəsmi Onlayn Mağaza</h3>
  <p style="opacity:0.75;font-size:14px;">Hazırda {{products.count}} aktiv məhsul · Valyuta: {{store.currency}}</p>
</section>`,
    },
  },
];

export function createSection(
  type: SectionType,
  overrides?: Record<string, unknown>
): StorefrontSection {
  const def = SECTION_CATALOG.find((s) => s.type === type);
  return {
    id: `sec-${type}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    visible: true,
    settings: {
      ...(def ? JSON.parse(JSON.stringify(def.defaultSettings)) : {}),
      ...(overrides ?? {}),
    },
  };
}

export function buildDefaultPages(homeSections: StorefrontSection[]): StorefrontPageConfig[] {
  return [
    {
      id: "page-home",
      title: "Home",
      path: "/",
      sections: homeSections,
    },
    {
      id: "page-catalog",
      title: "Catalog",
      path: "/catalog",
      sections: [
        createSection("featured_products", {
          heading: "Bütün Məhsullar",
          subheading: "Kateqoriya üzrə seçin və dərhal sifariş edin",
          columns: 3,
          showCategories: true,
        }),
      ],
    },
    {
      id: "page-about",
      title: "About",
      path: "/about",
      sections: [
        createSection("text_box", {
          heading: "Haqqımızda",
          body: "Biz müştərilərimizə yüksək keyfiyyətli məhsulları birbaşa anbardan, real-time stok zəmanəti ilə çatdırırıq. Həm pərakəndə (B2C), həm də korporativ topdan (B2B) xidmət göstəririk.",
          align: "left",
          buttonText: "Kataloqa bax",
          buttonHref: "/catalog",
        }),
        createSection("features_grid"),
      ],
    },
    {
      id: "page-contact",
      title: "Contact",
      path: "/contact",
      sections: [
        createSection("text_box", {
          heading: "Bizimlə Əlaqə",
          body: "Sifarişlər, topdan əməkdaşlıq və çatdırılma sualları üçün hər gün 09:00 – 21:00 arası bizimlə əlaqə saxlaya bilərsiniz.",
          align: "center",
          buttonText: "Ana səhifəyə qayıt",
          buttonHref: "/",
        }),
        createSection("faq"),
      ],
    },
  ];
}

export function normalizeRoutePath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "/") return "/";
  const cleaned = trimmed.replace(/^\/+|\/+$/g, "").toLowerCase();
  return cleaned ? `/${cleaned}` : "/";
}

/**
 * Auto-detects all pages/routes inside an uploaded or preset theme bundle.
 * If a custom template only provides `sections[]`, automatically wraps it with default routes.
 */
export function autoDetectPagesFromBundle(
  bundle: Partial<VendoraThemeBundle>
): StorefrontPageConfig[] {
  if (Array.isArray(bundle.pages) && bundle.pages.length > 0) {
    return bundle.pages.map((p, idx) => ({
      id: p.id || `page-${idx + 1}`,
      title: p.title || (p.path === "/" ? "Home" : p.path.replace("/", "")),
      path: normalizeRoutePath(p.path || "/"),
      sections: Array.isArray(p.sections) ? p.sections : [],
    }));
  }
  const baseSections =
    Array.isArray(bundle.sections) && bundle.sections.length > 0
      ? bundle.sections
      : PRESET_THEMES[0]!.sections;
  return buildDefaultPages(baseSections);
}

function makePreset(
  id: string,
  name: string,
  source: string,
  category: string,
  description: string,
  tokens: VendoraThemeBundle["tokens"],
  hero: { badge: string; title: string; subtitle: string; ctaText: string; align?: string },
  columns = 3,
  customCss = ""
): VendoraThemeBundle {
  const homeSections = [
    createSection("announcement_bar"),
    createSection("hero", hero),
    createSection("featured_products", {
      heading: "Seçilmiş Məhsullar",
      subheading: "Real-time anbar qalığı ilə dərhal sifariş edin",
      columns,
    }),
    createSection("features_grid"),
    createSection("banner_cta"),
    createSection("testimonials"),
  ];
  return {
    schemaVersion: "1.0",
    id,
    name,
    source,
    category,
    description,
    tokens,
    customCss,
    sections: homeSections,
    pages: buildDefaultPages(homeSections),
  };
}

export const PRESET_THEMES: VendoraThemeBundle[] = [
  makePreset(
    "os-dawn",
    "Dawn",
    "Open Source · Shopify Dawn",
    "Minimalist & Universal",
    "Classic open-source minimalist commerce theme focused on crisp imagery and fast checkout.",
    { primaryColor: "#121212", accentColor: "#005BD3", bgColor: "#FFFFFF", textColor: "#121212", fontFamily: "sans", radius: "0.5rem" },
    { badge: "Dawn Open Source", title: "Sadə, sürətli və müasir alış-veriş", subtitle: "Bütün məhsullarınız real-time anbarla sinxronlaşır.", ctaText: "Kataloqa bax", align: "left" }
  ),
  makePreset(
    "os-horizon",
    "Horizon",
    "Open Source · 2026 Flagship",
    "Editorial & Modern",
    "2026 flagship open-source modular theme with generous whitespace and pill controls.",
    { primaryColor: "#1A1A1A", accentColor: "#29845A", bgColor: "#FCFCFC", textColor: "#1A1A1A", fontFamily: "sans", radius: "1rem" },
    { badge: "Horizon 2026", title: "Yeni nəsil brend vitrini", subtitle: "Böyük vizual bloklar, pill düymələr və sürətli səbət.", ctaText: "Məhsullara bax", align: "center" }
  ),
  makePreset(
    "os-sense",
    "Sense",
    "Open Source · Beauty & Care",
    "Health, Beauty & PetCare",
    "Soft organic gradients and friendly rounded cards ideal for cosmetics, wellness, and pet care.",
    { primaryColor: "#1E3A34", accentColor: "#29845A", bgColor: "#F6FAF8", textColor: "#142925", fontFamily: "rounded", radius: "1rem" },
    { badge: "Təbii Qulluq", title: "Hər gün üçün təmiz və təbii seçim", subtitle: "Sertifikatlı tərkib və eyni gün çatdırılma.", ctaText: "İndi sifariş et", align: "center" }
  ),
  makePreset(
    "os-craft",
    "Craft",
    "Open Source · Artisan",
    "Handmade & Home Decor",
    "Warm editorial serif typography and earthy linen canvas crafted for storytelling brands.",
    { primaryColor: "#3F2E21", accentColor: "#B45309", bgColor: "#FAF7F2", textColor: "#291D14", fontFamily: "serif", radius: "0.375rem" },
    { badge: "Əl İşi & Keyfiyyət", title: "Zövq və sənətkarlıq bir arada", subtitle: "Hər detalda təbii material və uzunömürlü dizayn.", ctaText: "Kolleksiyanı kəşf et", align: "left" }
  ),
  makePreset(
    "os-refresh",
    "Refresh",
    "Open Source · FMCG & Fresh",
    "Food, Beverage & Daily",
    "Clean energetic layout with bold typography built for high-repeat FMCG and beverages.",
    { primaryColor: "#0F4C81", accentColor: "#0284C7", bgColor: "#FFFFFF", textColor: "#0F172A", fontFamily: "sans", radius: "0.75rem" },
    { badge: "Təzə & Sürətli", title: "Gündəlik ehtiyaclar qapınızda", subtitle: "Tək-tək və ya qutu ilə 2 saatda çatdırılma.", ctaText: "Sifarişə başla", align: "left" }
  ),
  makePreset(
    "os-studio",
    "Studio",
    "Open Source · Creative",
    "Art, Jewelry & Fashion",
    "Gallery-first sharp typography and framed cards designed for lookbooks and curated pieces.",
    { primaryColor: "#18181B", accentColor: "#E11D48", bgColor: "#FAFAFA", textColor: "#18181B", fontFamily: "serif", radius: "0.375rem" },
    { badge: "Studio Edition", title: "Seçilmiş kolleksiya və unikal stil", subtitle: "Məhdud sayda buraxılışlar və eksklüziv dizaynlar.", ctaText: "Lookbook-a bax", align: "center" }
  ),
  makePreset(
    "os-spotlight",
    "Spotlight",
    "Open Source · Fast Launch",
    "Direct-to-Consumer",
    "Ultra-clean product-first grid that puts your live catalog immediately above the fold.",
    { primaryColor: "#111111", accentColor: "#2563EB", bgColor: "#FFFFFF", textColor: "#111111", fontFamily: "sans", radius: "0.5rem" },
    { badge: "Spotlight", title: "Məhsullarınız ön planda", subtitle: "Artıq detal yoxdur — birbaşa kataloq və sürətli ödəniş.", ctaText: "Alış-veriş et", align: "left" },
    4
  ),
  makePreset(
    "os-ride",
    "Ride",
    "Open Source · Dark Sport",
    "Tech, Gaming & Sport",
    "High-contrast obsidian dark theme with vibrant electric accents for gadgets and gear.",
    { primaryColor: "#10B981", accentColor: "#38BDF8", bgColor: "#0B0F19", textColor: "#F8FAFC", fontFamily: "mono", radius: "0.5rem" },
    { badge: "PRO SERIES", title: "Performans və texnologiya", subtitle: "Rəsmi zəmanət, orijinal aksesuarlar və sürətli servis.", ctaText: "Kataloqu aç", align: "left" }
  ),
  makePreset(
    "os-taste",
    "Taste",
    "Open Source · Gourmet",
    "Specialty Food & Coffee",
    "Bold industrial borders and high-contrast cards tailored for specialty food, tea, and coffee.",
    { primaryColor: "#1C1917", accentColor: "#D97706", bgColor: "#FFFDF9", textColor: "#1C1917", fontFamily: "sans", radius: "0rem" },
    { badge: "Gourmet Selection", title: "Xüsusi dadlar, təzə qovrulmuş", subtitle: "Hər həftə yenilənən partiyalarla anbardan birbaşa.", ctaText: "Dadları kəşf et", align: "left" }
  ),
  makePreset(
    "os-crave",
    "Crave",
    "Open Source · Playful",
    "Snacks, Kids & Lifestyle",
    "Vibrant playful aesthetic with bold outlines and mobile-first quick-add cart cards.",
    { primaryColor: "#9D174D", accentColor: "#F59E0B", bgColor: "#FFFBF5", textColor: "#291811", fontFamily: "rounded", radius: "1rem" },
    { badge: "Yeni Dadlar", title: "Rəngli, enerjili və dadlı", subtitle: "Bir kliklə səbətə at, eyni gün əldə et.", ctaText: "İndi bax", align: "center" }
  ),
  makePreset(
    "os-origin",
    "Origin",
    "Open Source · Maker",
    "Single-Product & Boutique",
    "Structured storytelling blocks for boutique brands with a tight, curated SKU list.",
    { primaryColor: "#2E3A2F", accentColor: "#65A30D", bgColor: "#F7F6F2", textColor: "#1F2620", fontFamily: "serif", radius: "0.5rem" },
    { badge: "Origin Story", title: "Sadə tərkib, böyük fərq", subtitle: "Yerli istehsal və tam izlənilə bilən keyfiyyət zənciri.", ctaText: "Məhsulu incələ", align: "center" }
  ),
  makePreset(
    "os-publisher",
    "Publisher",
    "Open Source · Editorial",
    "Books, Print & Digital",
    "Avant-garde typography and generous vertical rhythm for publishers and creative studios.",
    { primaryColor: "#312E81", accentColor: "#6366F1", bgColor: "#F8F7FC", textColor: "#1E1B4B", fontFamily: "serif", radius: "0.375rem" },
    { badge: "Yeni Nəşrlər", title: "Fikir, dizayn və mədəniyyət", subtitle: "Seçilmiş nəşrlər və limitli print kolleksiyalar.", ctaText: "Arxivə bax", align: "left" }
  ),
  makePreset(
    "os-trade",
    "Trade B2B",
    "Open Source · Wholesale",
    "B2B & Bulk Distributors",
    "Dense 4-column wholesale catalog built for rapid box/case ordering and corporate accounts.",
    { primaryColor: "#0F172A", accentColor: "#005BD3", bgColor: "#F8FAFC", textColor: "#0F172A", fontFamily: "sans", radius: "0.375rem" },
    { badge: "B2B Wholesale Portal", title: "Topdan sifariş və qutu qiymətləri", subtitle: "Canlı anbar qalığı, qutu/ədəd çevirməsi və korporativ faktura.", ctaText: "Topdan kataloq", align: "left" },
    4
  ),
  makePreset(
    "os-colorblock",
    "Colorblock",
    "Open Source · Lookbook",
    "Streetwear & Drop Culture",
    "High-impact neo-brutalist sharp grid with oversized headlines for drops and apparel.",
    { primaryColor: "#000000", accentColor: "#DC2626", bgColor: "#FFFFFF", textColor: "#000000", fontFamily: "mono", radius: "0rem" },
    { badge: "DROP 04 · LIVE", title: "LIMITED ARCHIVE COLLECTION", subtitle: "Sürətli çatdırılma · Məhdud stok", ctaText: "SHOP DROP", align: "left" }
  ),
];

export function renderLiquidTemplate(
  template: string,
  ctx: { storeName: string; storeSlug: string; currency: string; productsCount: number }
): string {
  return template
    .replace(/\{\{\s*store\.name\s*\}\}/g, ctx.storeName)
    .replace(/\{\{\s*store\.slug\s*\}\}/g, ctx.storeSlug)
    .replace(/\{\{\s*store\.currency\s*\}\}/g, ctx.currency)
    .replace(/\{\{\s*products\.count\s*\}\}/g, String(ctx.productsCount));
}
