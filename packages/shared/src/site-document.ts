import { z } from "zod";

/**
 * Vendora Site Builder — single source of truth document model.
 * Desktop is the base breakpoint; tablet inherits desktop, mobile inherits tablet.
 * Only overridden keys are stored on tablet/mobile.
 */

export const SITE_SCHEMA_VERSION = 1;

export const BREAKPOINTS = ["desktop", "tablet", "mobile"] as const;
export type Breakpoint = (typeof BREAKPOINTS)[number];

export const BREAKPOINT_WIDTHS: Record<Breakpoint, number> = {
  desktop: 1280,
  tablet: 768,
  mobile: 375,
};

/** Max-width media query used for each non-base breakpoint. */
export const BREAKPOINT_MEDIA_MAX: Record<Exclude<Breakpoint, "desktop">, number> = {
  tablet: 1024,
  mobile: 767,
};

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

export const sizeUnitSchema = z.enum(["px", "%", "vw", "vh", "auto"]);
export type SizeUnit = z.infer<typeof sizeUnitSchema>;

export const sizeSchema = z.object({
  value: z.number(),
  unit: sizeUnitSchema,
});
export type Size = z.infer<typeof sizeSchema>;

export const layoutSchema = z.object({
  mode: z.enum(["absolute", "flow"]),
  x: z.number(),
  y: z.number(),
  width: sizeSchema,
  height: sizeSchema,
  rotation: z.number(),
  zIndex: z.number().int(),
  minW: z.number().optional(),
  maxW: z.number().optional(),
  minH: z.number().optional(),
  maxH: z.number().optional(),
  aspectRatioLocked: z.boolean().optional(),
  docking: z
    .object({
      left: z.number().optional(),
      right: z.number().optional(),
      top: z.number().optional(),
      bottom: z.number().optional(),
      centerX: z.boolean().optional(),
    })
    .optional(),
});
export type Layout = z.infer<typeof layoutSchema>;

export const styleSchema = z.object({
  backgroundColor: z.string().optional(),
  backgroundImage: z.string().optional(),
  backgroundSize: z.string().optional(),
  backgroundPosition: z.string().optional(),
  backgroundRepeat: z.string().optional(),
  color: z.string().optional(),
  fontFamily: z.string().optional(),
  fontSize: z.number().optional(),
  fontWeight: z.number().optional(),
  fontStyle: z.enum(["normal", "italic"]).optional(),
  lineHeight: z.number().optional(),
  letterSpacing: z.number().optional(),
  textAlign: z.enum(["left", "center", "right", "justify"]).optional(),
  textTransform: z.enum(["none", "uppercase", "lowercase", "capitalize"]).optional(),
  textDecoration: z.string().optional(),
  borderWidth: z.number().optional(),
  borderStyle: z.enum(["none", "solid", "dashed", "dotted"]).optional(),
  borderColor: z.string().optional(),
  borderRadius: z.number().optional(),
  boxShadow: z.string().optional(),
  opacity: z.number().min(0).max(1).optional(),
  paddingTop: z.number().optional(),
  paddingRight: z.number().optional(),
  paddingBottom: z.number().optional(),
  paddingLeft: z.number().optional(),
  overflow: z.enum(["visible", "hidden", "auto"]).optional(),
  objectFit: z.enum(["cover", "contain", "fill"]).optional(),
  filter: z.string().optional(),
  mixBlendMode: z.string().optional(),
  cursor: z.string().optional(),
  // Flow container (stack/grid) properties
  display: z.enum(["block", "flex", "grid"]).optional(),
  flexDirection: z.enum(["row", "column"]).optional(),
  gap: z.number().optional(),
  alignItems: z.enum(["flex-start", "center", "flex-end", "stretch"]).optional(),
  justifyContent: z
    .enum(["flex-start", "center", "flex-end", "space-between", "space-around"])
    .optional(),
  flexWrap: z.enum(["nowrap", "wrap"]).optional(),
  gridTemplateColumns: z.string().optional(),
});
export type StyleProps = z.infer<typeof styleSchema>;

export type Responsive<T> = {
  desktop: T;
  tablet?: Partial<T>;
  mobile?: Partial<T>;
};

function responsiveSchema<T extends z.ZodRawShape>(base: z.ZodObject<T>) {
  return z.object({
    desktop: base,
    tablet: base.partial().optional(),
    mobile: base.partial().optional(),
  });
}

export const responsiveLayoutSchema = responsiveSchema(layoutSchema);
export const responsiveStyleSchema = responsiveSchema(styleSchema);

export const responsiveBooleanSchema = z.object({
  desktop: z.boolean(),
  tablet: z.boolean().optional(),
  mobile: z.boolean().optional(),
});

export const responsiveNumberSchema = z.object({
  desktop: z.number(),
  tablet: z.number().optional(),
  mobile: z.number().optional(),
});

// ---------------------------------------------------------------------------
// Links, animation, binding
// ---------------------------------------------------------------------------

export const linkTargetSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("page"),
    pageId: z.string(),
    itemId: z.string().optional(),
    anchorId: z.string().optional(),
  }),
  z.object({ type: z.literal("anchor"), anchorId: z.string() }),
  z.object({
    type: z.literal("url"),
    url: z.string(),
    newTab: z.boolean().optional(),
    nofollow: z.boolean().optional(),
  }),
  z.object({ type: z.literal("email"), email: z.string(), subject: z.string().optional() }),
  z.object({ type: z.literal("phone"), phone: z.string() }),
  z.object({ type: z.literal("file"), assetId: z.string() }),
  z.object({ type: z.literal("popup"), popupId: z.string() }),
  z.object({ type: z.literal("product"), productId: z.string() }),
  z.object({ type: z.literal("addToCart"), variantId: z.string() }),
  z.object({ type: z.literal("scrollTop") }),
]);
export type LinkTarget = z.infer<typeof linkTargetSchema>;

export const animationSchema = z.object({
  entrance: z
    .object({
      effect: z.enum(["fade", "slide", "zoom", "bounce", "flip"]),
      direction: z.enum(["up", "down", "left", "right"]).optional(),
      duration: z.number(),
      delay: z.number(),
      once: z.boolean(),
    })
    .optional(),
  hover: z.enum(["none", "lift", "grow", "shrink", "glow"]).optional(),
});
export type Animation = z.infer<typeof animationSchema>;

export const dataBindingSchema = z.object({
  /** Map of prop name -> collection field path, e.g. { text: "product.title" } */
  props: z.record(z.string()),
  format: z.enum(["none", "currency", "date", "uppercase"]).optional(),
});
export type DataBinding = z.infer<typeof dataBindingSchema>;

// ---------------------------------------------------------------------------
// Element tree
// ---------------------------------------------------------------------------

export const KNOWN_ELEMENT_TYPES = [
  "text",
  "heading",
  "button",
  "image",
  "shape",
  "line",
  "container",
  "productGrid",
  "cartButton",
] as const;
export type KnownElementType = (typeof KNOWN_ELEMENT_TYPES)[number];
/** Registry is extensible, so any registered type string is valid. */
export type ElementType = KnownElementType | (string & {});

export interface ElementNode {
  id: string;
  type: ElementType;
  name: string;
  layout: Responsive<Layout>;
  style: Responsive<StyleProps>;
  states?: {
    hover?: Partial<StyleProps>;
    active?: Partial<StyleProps>;
    focus?: Partial<StyleProps>;
  };
  props: Record<string, unknown>;
  children?: ElementNode[];
  locked?: boolean;
  hidden?: Responsive<boolean>;
  link?: LinkTarget;
  animation?: Animation;
  a11y?: { alt?: string; ariaLabel?: string; role?: string };
  binding?: DataBinding;
}

export const elementNodeSchema: z.ZodType<ElementNode, z.ZodTypeDef, unknown> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    type: z.string().min(1),
    name: z.string(),
    layout: responsiveLayoutSchema,
    style: responsiveStyleSchema,
    states: z
      .object({
        hover: styleSchema.partial().optional(),
        active: styleSchema.partial().optional(),
        focus: styleSchema.partial().optional(),
      })
      .optional(),
    props: z.record(z.unknown()),
    children: z.array(elementNodeSchema).optional(),
    locked: z.boolean().optional(),
    hidden: responsiveBooleanSchema.optional(),
    link: linkTargetSchema.optional(),
    animation: animationSchema.optional(),
    a11y: z
      .object({
        alt: z.string().optional(),
        ariaLabel: z.string().optional(),
        role: z.string().optional(),
      })
      .optional(),
    binding: dataBindingSchema.optional(),
  })
);

export const sectionSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  props: z.object({
    height: responsiveNumberSchema,
    minHeight: responsiveNumberSchema.optional(),
    anchorId: z.string().optional(),
    fullWidth: z.boolean().optional(),
    tag: z.enum(["section", "header", "footer"]).optional(),
  }),
  style: responsiveStyleSchema,
  children: z.array(elementNodeSchema),
});
export type Section = z.infer<typeof sectionSchema>;

// ---------------------------------------------------------------------------
// Pages, theme, document
// ---------------------------------------------------------------------------

export const seoSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  ogImage: z.string().optional(),
  ogTitle: z.string().optional(),
  ogDescription: z.string().optional(),
  canonical: z.string().optional(),
  noindex: z.boolean().optional(),
  nofollow: z.boolean().optional(),
});
export type Seo = z.infer<typeof seoSchema>;

export const pageSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  route: z.string().min(1),
  type: z.enum(["static", "dynamic", "system"]),
  dataSource: z
    .object({ collection: z.string(), paramField: z.string() })
    .optional(),
  isHome: z.boolean(),
  isHidden: z.boolean(),
  parentId: z.string().optional(),
  order: z.number(),
  seo: seoSchema,
  showHeader: z.boolean(),
  showFooter: z.boolean(),
  sections: z.array(sectionSchema),
  passwordProtected: z.boolean().optional(),
  membersOnly: z.boolean().optional(),
});
export type Page = z.infer<typeof pageSchema>;

export const textStyleSchema = z.object({
  fontFamily: z.string().optional(),
  fontSize: responsiveNumberSchema,
  fontWeight: z.number(),
  lineHeight: z.number(),
  letterSpacing: z.number().optional(),
});
export type TextStyle = z.infer<typeof textStyleSchema>;

export const themeSchema = z.object({
  colors: z.record(z.string()),
  fonts: z.object({ heading: z.string(), body: z.string() }),
  textStyles: z.record(textStyleSchema),
  buttonPresets: z.record(styleSchema),
  radius: z.number(),
  pageWidth: z.number().int().min(600).max(1920),
});
export type Theme = z.infer<typeof themeSchema>;

export const assetSchema = z.object({
  id: z.string(),
  url: z.string(),
  name: z.string(),
  kind: z.enum(["image", "video", "svg", "pdf", "font", "other"]),
  width: z.number().optional(),
  height: z.number().optional(),
  alt: z.string().optional(),
  folder: z.string().optional(),
});
export type Asset = z.infer<typeof assetSchema>;

export const navItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  link: linkTargetSchema,
  children: z
    .array(z.object({ id: z.string(), label: z.string(), link: linkTargetSchema }))
    .optional(),
});
export type NavItem = z.infer<typeof navItemSchema>;

export const navMenuSchema = z.object({
  id: z.string(),
  name: z.string(),
  autoSync: z.boolean(),
  items: z.array(navItemSchema),
});
export type NavMenu = z.infer<typeof navMenuSchema>;

export const redirectSchema = z.object({
  from: z.string(),
  to: z.string(),
  status: z.union([z.literal(301), z.literal(302)]),
});
export type Redirect = z.infer<typeof redirectSchema>;

export const siteDocumentSchema = z.object({
  id: z.string(),
  templateId: z.string(),
  version: z.number().int().nonnegative(),
  schemaVersion: z.number().int().positive(),
  theme: themeSchema,
  pages: z.array(pageSchema).min(1),
  globalSections: z.array(sectionSchema),
  assets: z.array(assetSchema),
  navigation: z.array(navMenuSchema),
  settings: z.object({
    favicon: z.string().optional(),
    defaultSeo: seoSchema,
    redirects: z.array(redirectSchema),
    customCode: z.object({ head: z.string(), body: z.string() }).optional(),
  }),
});
export type SiteDocument = z.infer<typeof siteDocumentSchema>;

// ---------------------------------------------------------------------------
// Schema migrations (old documents keep loading)
// ---------------------------------------------------------------------------

type RawDoc = Record<string, unknown>;
/** Index i migrates a document from schemaVersion i+1 to i+2. */
const MIGRATIONS: Array<(doc: RawDoc) => RawDoc> = [];

export function migrateSiteDocument(raw: unknown): SiteDocument {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid site document");
  }
  let doc = { ...(raw as RawDoc) };
  let ver = typeof doc.schemaVersion === "number" ? doc.schemaVersion : 1;
  while (ver < SITE_SCHEMA_VERSION) {
    const step = MIGRATIONS[ver - 1];
    if (!step) break;
    doc = step(doc);
    ver += 1;
  }
  doc.schemaVersion = SITE_SCHEMA_VERSION;
  return siteDocumentSchema.parse(doc);
}

// ---------------------------------------------------------------------------
// Responsive resolution helpers (used by renderer + inspector)
// ---------------------------------------------------------------------------

export function resolveResponsive<T extends object>(
  value: Responsive<T>,
  bp: Breakpoint
): T {
  if (bp === "desktop") return value.desktop;
  if (bp === "tablet") return { ...value.desktop, ...(value.tablet ?? {}) } as T;
  return { ...value.desktop, ...(value.tablet ?? {}), ...(value.mobile ?? {}) } as T;
}

export function resolveResponsiveScalar<T>(
  value: { desktop: T; tablet?: T; mobile?: T },
  bp: Breakpoint
): T {
  if (bp === "desktop") return value.desktop;
  if (bp === "tablet") return value.tablet ?? value.desktop;
  return value.mobile ?? value.tablet ?? value.desktop;
}

// ---------------------------------------------------------------------------
// Routes & slugs
// ---------------------------------------------------------------------------

const AZ_TRANSLIT: Record<string, string> = {
  ə: "e", Ə: "e", ı: "i", I: "i", İ: "i", ö: "o", Ö: "o", ü: "u", Ü: "u",
  ş: "s", Ş: "s", ç: "c", Ç: "c", ğ: "g", Ğ: "g",
};

/** "Haqqımızda" -> "haqqimizda", "Çatdırılma şərtləri" -> "catdirilma-sertleri" */
export function slugifyAz(input: string): string {
  return input
    .split("")
    .map((ch) => AZ_TRANSLIT[ch] ?? ch)
    .join("")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const RESERVED_ROUTE_SEGMENTS = ["dashboard", "api", "_next", "admin", "login", "register"];

export function normalizeRoute(route: string): string {
  const trimmed = route.trim().replace(/\/+/g, "/");
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/$/, "") : "/";
}

/** Converts "/products/[handle]" to a comparable shape "/products/:param". */
function routeShape(route: string): string {
  return normalizeRoute(route).replace(/\[[^\]]+\]/g, ":param");
}

export interface RouteValidationResult {
  ok: boolean;
  error?: string;
}

export function validateRoute(
  route: string,
  existing: Array<{ id: string; route: string }>,
  selfId?: string
): RouteValidationResult {
  const norm = normalizeRoute(route);
  if (!/^\/([a-z0-9\-]+|\[[a-zA-Z][a-zA-Z0-9]*\])?(\/([a-z0-9\-]+|\[[a-zA-Z][a-zA-Z0-9]*\]))*$/.test(norm)) {
    return { ok: false, error: "Route yalnız kiçik hərf, rəqəm, '-' və [param] ola bilər" };
  }
  const firstSeg = norm.split("/")[1] ?? "";
  if (RESERVED_ROUTE_SEGMENTS.includes(firstSeg)) {
    return { ok: false, error: `"${firstSeg}" sistem tərəfindən rezerv olunub` };
  }
  const shape = routeShape(norm);
  const clash = existing.find((p) => p.id !== selfId && routeShape(p.route) === shape);
  if (clash) {
    return { ok: false, error: `Bu route artıq istifadə olunur (${clash.route})` };
  }
  return { ok: true };
}

/** Matches a concrete path against a route pattern. Returns params or null. */
export function matchRoute(pattern: string, path: string): Record<string, string> | null {
  const pSegs = normalizeRoute(pattern).split("/").filter(Boolean);
  const aSegs = normalizeRoute(path).split("/").filter(Boolean);
  if (pSegs.length !== aSegs.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < pSegs.length; i++) {
    const p = pSegs[i]!;
    const a = aSegs[i]!;
    const m = /^\[([a-zA-Z][a-zA-Z0-9]*)\]$/.exec(p);
    if (m) params[m[1]!] = decodeURIComponent(a);
    else if (p !== a) return null;
  }
  return params;
}

// ---------------------------------------------------------------------------
// ID generation (shared, dependency-free)
// ---------------------------------------------------------------------------

export function genId(prefix = "n"): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${rand}`;
}
