import {
  genId,
  SITE_SCHEMA_VERSION,
  siteDocumentSchema,
  type ElementNode,
  type Page,
  type Section,
  type SiteDocument,
} from "./site-document.js";

interface LegacyThemeSettings {
  colors?: {
    primary?: string;
    secondary?: string;
    background?: string;
    text?: string;
  };
  typography?: {
    headingFont?: string;
    bodyFont?: string;
  };
  borderRadius?: string;
  sections?: Array<{
    id?: string;
    type?: string;
    label?: string;
    visible?: boolean;
    settings?: Record<string, unknown>;
  }>;
}

function parsePx(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const n = parseFloat(val);
  return Number.isFinite(n) ? n : fallback;
}

function makeTextEl(
  name: string,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    type?: "heading" | "text";
    tag?: "h1" | "h2" | "h3" | "p";
    fontSize?: number;
    fontWeight?: number;
    color?: string;
    textAlign?: "left" | "center" | "right";
    zIndex?: number;
  } = {}
): ElementNode {
  return {
    id: genId("el"),
    type: opts.type ?? "text",
    name,
    layout: {
      desktop: {
        mode: "absolute",
        x,
        y,
        width: { value: w, unit: "px" },
        height: { value: h, unit: "px" },
        rotation: 0,
        zIndex: opts.zIndex ?? 10,
      },
    },
    style: {
      desktop: {
        color: opts.color ?? "#111827",
        fontSize: opts.fontSize ?? 16,
        fontWeight: opts.fontWeight ?? 400,
        lineHeight: 1.35,
        textAlign: opts.textAlign ?? "left",
      },
    },
    props: {
      text,
      html: `<p>${text}</p>`,
      tag: opts.tag ?? "p",
    },
  };
}

function makeButtonEl(
  name: string,
  label: string,
  x: number,
  y: number,
  bgColor: string,
  radius: number
): ElementNode {
  return {
    id: genId("el"),
    type: "button",
    name,
    layout: {
      desktop: {
        mode: "absolute",
        x,
        y,
        width: { value: 180, unit: "px" },
        height: { value: 46, unit: "px" },
        rotation: 0,
        zIndex: 12,
      },
    },
    style: {
      desktop: {
        backgroundColor: bgColor,
        color: "#FFFFFF",
        fontSize: 14,
        fontWeight: 600,
        borderRadius: radius,
        textAlign: "center",
      },
    },
    props: { label },
    link: { type: "anchor", anchorId: "catalog" },
  };
}

function makeImageEl(
  name: string,
  src: string,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): ElementNode {
  return {
    id: genId("el"),
    type: "image",
    name,
    layout: {
      desktop: {
        mode: "absolute",
        x,
        y,
        width: { value: w, unit: "px" },
        height: { value: h, unit: "px" },
        rotation: 0,
        zIndex: 8,
        aspectRatioLocked: true,
      },
    },
    style: {
      desktop: {
        borderRadius: radius,
        objectFit: "cover",
        overflow: "hidden",
      },
    },
    props: { src, alt: name },
    a11y: { alt: name },
  };
}

/**
 * Converts a legacy Vendora `tenant_themes` row into a valid, editable v1 SiteDocument
 * so existing stores immediately work inside the new Wix-level Visual Website Editor.
 */
export function buildSiteDocumentFromLegacyTheme(input: {
  tenantThemeId: string;
  templateId: string;
  storeName: string;
  themeName: string;
  legacySettings?: LegacyThemeSettings | null;
}): SiteDocument {
  const s = input.legacySettings ?? {};
  const primary = s.colors?.primary ?? "#111827";
  const secondary = s.colors?.secondary ?? "#005BD3";
  const background = s.colors?.background ?? "#FFFFFF";
  const text = s.colors?.text ?? "#111827";
  const headingFont = s.typography?.headingFont ?? "Inter, sans-serif";
  const bodyFont = s.typography?.bodyFont ?? "Inter, sans-serif";
  const radius = parsePx(s.borderRadius, 12);

  const heroLegacy = s.sections?.find((sec) => sec.type === "hero")?.settings ?? {};
  const heroBadge = String(heroLegacy.badge ?? "NEW COLLECTION 2026");
  const heroTitle = String(heroLegacy.title ?? `${input.storeName} — Curated Storefront`);
  const heroSubtitle = String(
    heroLegacy.subtitle ?? "Real-time anbar stoku, sürətli çatdırılma və zəmanətli keyfiyyət."
  );
  const heroCta = String(heroLegacy.ctaText ?? "Kataloqa bax");
  const heroImage = String(
    heroLegacy.imageUrl ??
      "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=1200&auto=format&fit=crop"
  );

  const headerSection: Section = {
    id: genId("sec"),
    name: "Global Header",
    props: { height: { desktop: 76, mobile: 64 }, tag: "header", fullWidth: true },
    style: {
      desktop: {
        backgroundColor: background,
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: "rgba(128,128,128,0.16)",
      },
    },
    children: [
      makeTextEl("Brand Logo", input.storeName, 40, 22, 260, 32, {
        type: "heading",
        tag: "h3",
        fontSize: 20,
        fontWeight: 700,
        color: text,
      }),
      {
        id: genId("el"),
        type: "cartButton",
        name: "Cart Button",
        layout: {
          desktop: {
            mode: "absolute",
            x: 1090,
            y: 18,
            width: { value: 140, unit: "px" },
            height: { value: 40, unit: "px" },
            rotation: 0,
            zIndex: 15,
          },
        },
        style: {
          desktop: {
            backgroundColor: primary,
            color: "#FFFFFF",
            borderRadius: radius,
            fontSize: 13,
            fontWeight: 600,
          },
        },
        props: { label: "Səbət" },
      },
    ],
  };

  const footerSection: Section = {
    id: genId("sec"),
    name: "Global Footer",
    props: { height: { desktop: 120, mobile: 140 }, tag: "footer", fullWidth: true },
    style: {
      desktop: {
        backgroundColor: background,
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: "rgba(128,128,128,0.16)",
      },
    },
    children: [
      makeTextEl(
        "Copyright",
        `© ${new Date().getFullYear()} ${input.storeName} · Powered by Vendora`,
        340,
        46,
        600,
        28,
        { fontSize: 13, color: text, textAlign: "center" }
      ),
    ],
  };

  const heroSection: Section = {
    id: genId("sec"),
    name: "Hero Section",
    props: { height: { desktop: 520, tablet: 480, mobile: 620 }, anchorId: "hero" },
    style: { desktop: { backgroundColor: background } },
    children: [
      makeTextEl("Hero Badge", heroBadge, 48, 72, 300, 28, {
        fontSize: 12,
        fontWeight: 700,
        color: primary,
      }),
      makeTextEl("Hero Title", heroTitle, 48, 112, 560, 128, {
        type: "heading",
        tag: "h1",
        fontSize: 48,
        fontWeight: 700,
        color: text,
      }),
      makeTextEl("Hero Subtitle", heroSubtitle, 48, 256, 520, 68, {
        fontSize: 16,
        fontWeight: 400,
        color: text,
      }),
      makeButtonEl("Hero CTA", heroCta, 48, 348, primary, radius),
      makeImageEl("Hero Showcase", heroImage, 660, 56, 572, 408, radius),
    ],
  };

  const catalogSection: Section = {
    id: genId("sec"),
    name: "Products Showcase",
    props: { height: { desktop: 540, mobile: 760 }, anchorId: "catalog" },
    style: { desktop: { backgroundColor: background } },
    children: [
      makeTextEl("Catalog Heading", "Seçilmiş Məhsullar", 48, 36, 480, 44, {
        type: "heading",
        tag: "h2",
        fontSize: 30,
        fontWeight: 700,
        color: text,
      }),
      {
        id: genId("el"),
        type: "productGrid",
        name: "Live ERP Product Grid",
        layout: {
          desktop: {
            mode: "absolute",
            x: 48,
            y: 96,
            width: { value: 1184, unit: "px" },
            height: { value: 410, unit: "px" },
            rotation: 0,
            zIndex: 10,
          },
        },
        style: {
          desktop: {
            borderRadius: radius,
            color: text,
          },
        },
        props: {
          columns: 3,
          limit: 6,
          showPrice: true,
          showAddToCart: true,
        },
      },
    ],
  };

  const homePage: Page = {
    id: genId("pg"),
    name: "Home",
    route: "/",
    type: "static",
    isHome: true,
    isHidden: false,
    order: 0,
    seo: { title: `${input.storeName} — Online Store`, description: heroSubtitle },
    showHeader: true,
    showFooter: true,
    sections: [heroSection, catalogSection],
  };

  const systemNotFound: Page = {
    id: genId("pg"),
    name: "404 Not Found",
    route: "/404",
    type: "system",
    isHome: false,
    isHidden: true,
    order: 99,
    seo: { title: "Səhifə tapılmadı", noindex: true },
    showHeader: true,
    showFooter: true,
    sections: [
      {
        id: genId("sec"),
        name: "404 Message",
        props: { height: { desktop: 380 } },
        style: { desktop: { backgroundColor: background } },
        children: [
          makeTextEl("404 Heading", "404 — Səhifə tapılmadı", 340, 120, 600, 56, {
            type: "heading",
            tag: "h1",
            fontSize: 36,
            fontWeight: 700,
            color: text,
            textAlign: "center",
          }),
          makeButtonEl("Back Home", "Ana səhifəyə qayıt", 550, 200, primary, radius),
        ],
      },
    ],
  };

  return siteDocumentSchema.parse({
    id: input.tenantThemeId,
    templateId: input.templateId,
    version: 1,
    schemaVersion: SITE_SCHEMA_VERSION,
    theme: {
      colors: {
        primary,
        secondary,
        accent: secondary,
        background,
        text,
      },
      fonts: { heading: headingFont, body: bodyFont },
      textStyles: {
        h1: { fontSize: { desktop: 48, tablet: 38, mobile: 30 }, fontWeight: 700, lineHeight: 1.1 },
        h2: { fontSize: { desktop: 32, tablet: 28, mobile: 24 }, fontWeight: 700, lineHeight: 1.2 },
        h3: { fontSize: { desktop: 22, tablet: 20, mobile: 18 }, fontWeight: 600, lineHeight: 1.3 },
        p1: { fontSize: { desktop: 16, mobile: 15 }, fontWeight: 400, lineHeight: 1.6 },
        p2: { fontSize: { desktop: 14 }, fontWeight: 400, lineHeight: 1.5 },
      },
      buttonPresets: {
        primary: { backgroundColor: primary, color: "#FFFFFF", borderRadius: radius },
        outline: {
          backgroundColor: "transparent",
          color: primary,
          borderWidth: 1,
          borderStyle: "solid",
          borderColor: primary,
          borderRadius: radius,
        },
      },
      radius,
      pageWidth: 1280,
    },
    pages: [homePage, systemNotFound],
    globalSections: [headerSection, footerSection],
    assets: [],
    navigation: [
      {
        id: genId("nav"),
        name: "Main Menu",
        autoSync: true,
        items: [{ id: genId("ni"), label: "Home", link: { type: "page", pageId: homePage.id } }],
      },
    ],
    settings: {
      defaultSeo: { title: input.storeName, description: heroSubtitle },
      redirects: [],
      customCode: { head: "", body: "" },
    },
  });
}
