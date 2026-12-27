"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ImageIcon,
  MessageCircle,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import {
  autoDetectPagesFromBundle,
  normalizeRoutePath,
  PRESET_THEMES,
  renderLiquidTemplate,
  type CanvasElement,
  type SectionLayout,
  type StorefrontPageConfig,
  type StorefrontSection,
} from "@/lib/themes";
import { WixElementBox, WixSectionBox } from "@/components/storefront/wix-selection-box";
import { cn } from "@/lib/utils";

export interface StorefrontVariant {
  id: string;
  name: string;
  sku: string;
  unit: string;
  pack_size: number;
  price: number;
  image_url: string | null;
  available: number;
}

export interface StorefrontProduct {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  images?: string[];
  variants: StorefrontVariant[];
}

export interface StorefrontThemeConfig {
  themeId?: string;
  themeName?: string;
  primaryColor?: string;
  accentColor?: string;
  bgColor?: string;
  textColor?: string;
  fontFamily?: "sans" | "serif" | "mono" | "rounded";
  radius?: string;
  heroTitle?: string | null;
  heroSubtitle?: string | null;
  whatsappPhone?: string | null;
  customCss?: string | null;
  sections?: StorefrontSection[];
  pages?: StorefrontPageConfig[];
}

interface CartItem {
  variantId: string;
  productName: string;
  variantName: string;
  price: number;
  quantity: number;
  maxAvailable: number;
}

const FONT_MAP: Record<string, string> = {
  sans: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
  rounded: "'Nunito', 'SF Pro Rounded', Inter, sans-serif",
};

function getProductImages(p: StorefrontProduct): string[] {
  const list: string[] = [];
  if (Array.isArray(p.images)) {
    for (const img of p.images) {
      if (typeof img === "string" && img.trim() && !list.includes(img)) {
        list.push(img);
      }
    }
  }
  for (const v of p.variants) {
    if (v.image_url && !list.includes(v.image_url)) {
      list.push(v.image_url);
    }
  }
  return list;
}

function ProductCardCarousel({
  product,
  radius,
  onOpenProduct,
}: {
  product: StorefrontProduct;
  radius: string;
  onOpenProduct: () => void;
}) {
  const imgs = getProductImages(product);
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  // Auto-rotate product images smoothly when multiple images exist
  useEffect(() => {
    if (imgs.length <= 1 || paused) return;
    const t = window.setInterval(() => {
      setIdx((prev) => (prev + 1) % imgs.length);
    }, 3200);
    return () => window.clearInterval(t);
  }, [imgs.length, paused]);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onClick={onOpenProduct}
      style={{ borderRadius: radius }}
      className="group relative mb-3 aspect-[4/3] w-full cursor-pointer overflow-hidden border border-current/10 bg-current/5"
    >
      {imgs.length > 0 ? (
        <>
          <img
            src={imgs[idx % imgs.length]}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          {imgs.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={(e) => {
                  e.stopPropagation();
                  setIdx((prev) => (prev - 1 + imgs.length) % imgs.length);
                }}
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1 text-white opacity-0 transition group-hover:opacity-100"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={(e) => {
                  e.stopPropagation();
                  setIdx((prev) => (prev + 1) % imgs.length);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1 text-white opacity-0 transition group-hover:opacity-100"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1 rounded-full bg-black/40 px-2 py-1">
                {imgs.map((_, dotIdx) => (
                  <span
                    key={dotIdx}
                    className={cn(
                      "h-1.5 rounded-full transition-all",
                      dotIdx === idx % imgs.length
                        ? "w-3.5 bg-white"
                        : "w-1.5 bg-white/50"
                    )}
                  />
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <div className="flex h-full w-full items-center justify-center opacity-35">
          <Package className="h-10 w-10" strokeWidth={1.3} />
        </div>
      )}
    </div>
  );
}

export function StorefrontRenderer({
  store,
  categories,
  products,
  themeConfig,
  currentRoute = "/",
  activeProductSlug = null,
  editorMode = false,
  selectedSectionId,
  selectedElementId,
  onSelectSection,
  onSelectElement,
  onUpdateSectionLayout,
  onResetSectionLayout,
  onMoveSection,
  onToggleSectionVisible,
  onDuplicateSection,
  onDeleteSection,
  onUpdateSectionField,
  onUpdateElement,
  onDuplicateElement,
  onDeleteElement,
  onDropPaletteItem,
  onNavigateRoute,
  onOrderComplete,
}: {
  store: { id: string; name: string; slug: string; currency: string };
  categories: Array<{ id: string; name: string; slug: string }>;
  products: StorefrontProduct[];
  themeConfig: StorefrontThemeConfig;
  currentRoute?: string;
  activeProductSlug?: string | null;
  editorMode?: boolean;
  selectedSectionId?: string | null;
  selectedElementId?: string | null;
  onSelectSection?: (id: string) => void;
  onSelectElement?: (sectionId: string, elementId: string | null) => void;
  onUpdateSectionLayout?: (sectionId: string, patch: Partial<SectionLayout>) => void;
  onResetSectionLayout?: (sectionId: string) => void;
  onMoveSection?: (fromIdx: number, toIdx: number) => void;
  onToggleSectionVisible?: (sectionId: string) => void;
  onDuplicateSection?: (section: StorefrontSection) => void;
  onDeleteSection?: (sectionId: string) => void;
  onUpdateSectionField?: (sectionId: string, key: string, value: unknown) => void;
  onUpdateElement?: (sectionId: string, elementId: string, patch: Partial<CanvasElement>) => void;
  onDuplicateElement?: (sectionId: string, element: CanvasElement) => void;
  onDeleteElement?: (sectionId: string, elementId: string) => void;
  onDropPaletteItem?: (
    sectionId: string,
    sectionIdx: number,
    payload: string,
    relX: number,
    relY: number
  ) => void;
  onNavigateRoute?: (path: string) => void;
  onOrderComplete?: () => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [dragSecIdx, setDragSecIdx] = useState<number | null>(null);
  const [dropTargetIdx, setDropTargetIdx] = useState<number | null>(null);
  const [editingElId, setEditingElId] = useState<string | null>(null);

  // Local PDP state (when user clicks a product inside editor or live storefront)
  const [localProductSlug, setLocalProductSlug] = useState<string | null>(activeProductSlug);
  const [pdpImgIdx, setPdpImgIdx] = useState(0);
  const [pdpVariantId, setPdpVariantId] = useState<string | null>(null);
  const [pdpQty, setPdpQty] = useState(1);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    orderNumber: string;
    totalAmount: number;
    currency: string;
    whatsappUrl: string | null;
  } | null>(null);

  useEffect(() => {
    setLocalProductSlug(activeProductSlug);
    setPdpImgIdx(0);
    setPdpQty(1);
  }, [activeProductSlug]);

  const fallbackTheme = PRESET_THEMES[0]!;
  const primary = themeConfig.primaryColor ?? fallbackTheme.tokens.primaryColor;
  const accent = themeConfig.accentColor ?? fallbackTheme.tokens.accentColor;
  const bg = themeConfig.bgColor ?? fallbackTheme.tokens.bgColor;
  const fg = themeConfig.textColor ?? fallbackTheme.tokens.textColor;
  const radius = themeConfig.radius ?? fallbackTheme.tokens.radius;
  const font = FONT_MAP[themeConfig.fontFamily ?? "sans"] ?? FONT_MAP.sans;

  // Resolve multi-page routes (auto-detected from themeConfig.pages or fallback sections)
  const pages = autoDetectPagesFromBundle({
    pages: themeConfig.pages,
    sections: themeConfig.sections,
  });

  const normalizedRoute = normalizeRoutePath(currentRoute);
  const activePage =
    pages.find((p) => normalizeRoutePath(p.path) === normalizedRoute) ??
    pages[0]!;

  const sections =
    editorMode && themeConfig.sections && themeConfig.sections.length > 0
      ? themeConfig.sections
      : activePage.sections;

  const activeProduct = localProductSlug
    ? products.find((p) => p.slug === localProductSlug) ?? null
    : null;

  const addToCart = (product: StorefrontProduct, variant: StorefrontVariant, qty = 1) => {
    if (editorMode) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.variantId === variant.id);
      if (existing) {
        return prev.map((i) =>
          i.variantId === variant.id
            ? { ...i, quantity: Math.min(i.quantity + qty, Math.max(variant.available, 1)) }
            : i
        );
      }
      return [
        ...prev,
        {
          variantId: variant.id,
          productName: product.name,
          variantName: variant.name,
          price: variant.price,
          quantity: qty,
          maxAvailable: Math.max(variant.available, 1),
        },
      ];
    });
    setCartOpen(true);
  };

  const updateCartQty = (variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.variantId === variantId
            ? { ...i, quantity: Math.min(Math.max(i.quantity + delta, 0), i.maxAvailable) }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const cartTotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    if (!cart.length) return;
    setSubmitting(true);
    setCheckoutError(null);
    try {
      const res = await apiFetch<{
        orderNumber: string;
        totalAmount: number;
        currency: string;
        whatsappUrl: string | null;
      }>(`/storefront/${store.slug}/orders`, {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          paymentMethod: "cash",
          customerSnapshot: { fullName, phone, address: address || null },
          items: cart.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        }),
      });
      setConfirmed(res);
      setCart([]);
      setFullName("");
      setPhone("");
      setAddress("");
      onOrderComplete?.();
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : "Sifariş zamanı xəta baş verdi");
    } finally {
      setSubmitting(false);
    }
  };

  const routeHref = (p: string) => {
    const norm = normalizeRoutePath(p);
    return norm === "/" ? `/s/${store.slug}` : `/s/${store.slug}${norm}`;
  };

  const openProductPage = (product: StorefrontProduct) => {
    setPdpImgIdx(0);
    setPdpVariantId(product.variants[0]?.id ?? null);
    setPdpQty(1);
    if (editorMode) {
      setLocalProductSlug(product.slug);
    } else {
      window.history.pushState(null, "", `/s/${store.slug}/products/${product.slug}`);
      setLocalProductSlug(product.slug);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const closeProductPage = () => {
    setLocalProductSlug(null);
    if (!editorMode) {
      window.history.pushState(null, "", routeHref(normalizedRoute));
    }
  };

  const filteredProducts =
    selectedCategory === "all"
      ? products
      : products.filter((p) => p.category_id === selectedCategory);

  const rootStyle: CSSProperties = {
    backgroundColor: bg,
    color: fg,
    fontFamily: font,
  };

  const renderCanvasElementInner = (secId: string, el: CanvasElement) => {
    const isInlineEditing = editorMode && editingElId === el.id;
    const radiusPx = `${el.borderRadius ?? 8}px`;

    if (el.kind === "image") {
      return (
        <div
          style={{
            backgroundColor: el.bgColor || "#F3F4F6",
            borderRadius: radiusPx,
          }}
          className="flex h-full w-full items-center justify-center overflow-hidden border border-black/10"
        >
          {el.imageUrl ? (
            <img
              src={el.imageUrl}
              alt={el.content || "Canvas image"}
              draggable={false}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center gap-1 text-xs opacity-60">
              <ImageIcon className="h-6 w-6" />
              <span>Şəkil yüklə</span>
            </div>
          )}
        </div>
      );
    }

    if (el.kind === "shape") {
      return (
        <div
          style={{
            backgroundColor: el.bgColor || "#E0ECFF",
            borderRadius: radiusPx,
          }}
          className="h-full w-full border border-black/5"
        />
      );
    }

    if (el.kind === "button") {
      if (isInlineEditing) {
        return (
          <input
            autoFocus
            value={el.content ?? ""}
            onChange={(e) => onUpdateElement?.(secId, el.id, { content: e.target.value })}
            onBlur={() => setEditingElId(null)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") setEditingElId(null);
            }}
            style={{
              backgroundColor: el.bgColor || primary,
              color: el.textColor || "#FFFFFF",
              fontSize: `${el.fontSize ?? 14}px`,
              fontWeight: el.fontWeight ?? "600",
              borderRadius: radiusPx,
            }}
            className="h-full w-full px-3 text-center outline-none"
          />
        );
      }
      return editorMode ? (
        <div
          style={{
            backgroundColor: el.bgColor || primary,
            color: el.textColor || "#FFFFFF",
            fontSize: `${el.fontSize ?? 14}px`,
            fontWeight: el.fontWeight ?? "600",
            borderRadius: radiusPx,
          }}
          className="flex h-full w-full items-center justify-center px-3 text-center shadow-sm"
        >
          {el.content || "Düymə"}
        </div>
      ) : (
        <a
          href={routeHref(el.href || "/catalog")}
          style={{
            backgroundColor: el.bgColor || primary,
            color: el.textColor || "#FFFFFF",
            fontSize: `${el.fontSize ?? 14}px`,
            fontWeight: el.fontWeight ?? "600",
            borderRadius: radiusPx,
          }}
          className="flex h-full w-full items-center justify-center px-3 text-center shadow-sm transition hover:opacity-90"
        >
          {el.content || "Düymə"}
        </a>
      );
    }

    if (el.kind === "badge") {
      if (isInlineEditing) {
        return (
          <input
            autoFocus
            value={el.content ?? ""}
            onChange={(e) => onUpdateElement?.(secId, el.id, { content: e.target.value })}
            onBlur={() => setEditingElId(null)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") setEditingElId(null);
            }}
            style={{
              backgroundColor: el.bgColor || "#111827",
              color: el.textColor || "#FFFFFF",
              fontSize: `${el.fontSize ?? 12}px`,
              fontWeight: el.fontWeight ?? "700",
              borderRadius: radiusPx,
            }}
            className="h-full w-full px-3 text-center uppercase tracking-wider outline-none"
          />
        );
      }
      return (
        <div
          style={{
            backgroundColor: el.bgColor || "#111827",
            color: el.textColor || "#FFFFFF",
            fontSize: `${el.fontSize ?? 12}px`,
            fontWeight: el.fontWeight ?? "700",
            borderRadius: radiusPx,
          }}
          className="flex h-full w-full items-center justify-center px-3 uppercase tracking-wider"
        >
          {el.content || "BADGE"}
        </div>
      );
    }

    // Default: "text"
    if (isInlineEditing) {
      return (
        <textarea
          autoFocus
          value={el.content ?? ""}
          onChange={(e) => onUpdateElement?.(secId, el.id, { content: e.target.value })}
          onBlur={() => setEditingElId(null)}
          style={{
            backgroundColor: el.bgColor || "transparent",
            color: el.textColor || fg,
            fontSize: `${el.fontSize ?? 22}px`,
            fontWeight: el.fontWeight ?? "700",
            borderRadius: radiusPx,
          }}
          className="h-full w-full resize-none p-1.5 leading-snug outline-none"
        />
      );
    }
    return (
      <div
        style={{
          backgroundColor: el.bgColor || "transparent",
          color: el.textColor || fg,
          fontSize: `${el.fontSize ?? 22}px`,
          fontWeight: el.fontWeight ?? "700",
          borderRadius: radiusPx,
        }}
        className="flex h-full w-full items-center whitespace-pre-wrap p-1.5 leading-snug"
      >
        {el.content || "Mətn"}
      </div>
    );
  };

  const wrapSection = (sec: StorefrontSection, secIdx: number, content: React.ReactNode) => {
    if (!sec.visible && !editorMode) return null;
    const layout = (sec.settings._layout as SectionLayout | undefined) ?? {};
    const elements = Array.isArray(sec.settings._elements)
      ? (sec.settings._elements as CanvasElement[])
      : [];

    const offsetX = Number(layout.offsetX ?? 0);
    const offsetY = Number(layout.offsetY ?? 0);
    const widthPct = Number(layout.widthPct ?? 100);
    const minHeight = Number(layout.minHeight ?? 0);
    const zIndex = Number(layout.zIndex ?? 1);
    const opacity = Number(layout.opacity ?? 1);

    const renderedElements = elements.map((el) =>
      editorMode ? (
        <WixElementBox
          key={el.id}
          label={el.kind}
          selected={selectedSectionId === sec.id && selectedElementId === el.id}
          x={el.x}
          y={el.y}
          width={el.width}
          height={el.height}
          rotation={el.rotation ?? 0}
          zIndex={el.zIndex ?? 20}
          opacity={el.opacity ?? 1}
          onSelect={() => {
            onSelectSection?.(sec.id);
            onSelectElement?.(sec.id, el.id);
          }}
          onChangeGeometry={(patch) => onUpdateElement?.(sec.id, el.id, patch)}
          onDuplicate={() => onDuplicateElement?.(sec.id, el)}
          onDelete={() => onDeleteElement?.(sec.id, el.id)}
          onBringForward={() =>
            onUpdateElement?.(sec.id, el.id, { zIndex: (el.zIndex ?? 20) + 1 })
          }
          onSendBackward={() =>
            onUpdateElement?.(sec.id, el.id, { zIndex: Math.max(1, (el.zIndex ?? 20) - 1) })
          }
          onDoubleClick={() => {
            if (el.kind === "text" || el.kind === "button" || el.kind === "badge") {
              setEditingElId(el.id);
            }
          }}
        >
          {renderCanvasElementInner(sec.id, el)}
        </WixElementBox>
      ) : (
        <div
          key={el.id}
          style={{
            position: "absolute",
            left: `${el.x}px`,
            top: `${el.y}px`,
            width: `${el.width}px`,
            height: `${el.height}px`,
            zIndex: el.zIndex ?? 20,
            opacity: el.opacity ?? 1,
            transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
          }}
        >
          {renderCanvasElementInner(sec.id, el)}
        </div>
      )
    );

    if (!editorMode) {
      return (
        <div
          key={sec.id}
          style={{
            width: `${widthPct}%`,
            minHeight: minHeight > 0 ? `${minHeight}px` : undefined,
            transform: offsetX || offsetY ? `translate3d(${offsetX}px, ${offsetY}px, 0)` : undefined,
            zIndex,
            opacity,
          }}
          className="relative mx-auto"
        >
          {content}
          {renderedElements}
        </div>
      );
    }

    const isSelected = selectedSectionId === sec.id && !selectedElementId;
    return (
      <WixSectionBox
        key={sec.id}
        label={sec.type.replace("_", " ")}
        selected={isSelected}
        visible={sec.visible}
        index={secIdx}
        total={sections.length}
        offsetX={offsetX}
        offsetY={offsetY}
        widthPct={widthPct}
        minHeight={minHeight}
        zIndex={zIndex}
        opacity={opacity}
        isDropTarget={dropTargetIdx === secIdx && dragSecIdx !== null && dragSecIdx !== secIdx}
        onSelect={() => {
          setEditingElId(null);
          onSelectSection?.(sec.id);
          onSelectElement?.(sec.id, null);
        }}
        onChangeLayout={(patch) => onUpdateSectionLayout?.(sec.id, patch)}
        onMoveUp={() => onMoveSection?.(secIdx, secIdx - 1)}
        onMoveDown={() => onMoveSection?.(secIdx, secIdx + 1)}
        onToggleVisible={() => onToggleSectionVisible?.(sec.id)}
        onDuplicate={() => onDuplicateSection?.(sec)}
        onDelete={() => onDeleteSection?.(sec.id)}
        onResetLayout={() => onResetSectionLayout?.(sec.id)}
        onDragStartReorder={() => setDragSecIdx(secIdx)}
        onDragOverReorder={() => setDropTargetIdx(secIdx)}
        onDropReorder={() => {
          if (dragSecIdx !== null && dragSecIdx !== secIdx) {
            onMoveSection?.(dragSecIdx, secIdx);
          }
          setDragSecIdx(null);
          setDropTargetIdx(null);
        }}
        onDropPaletteItem={(payload, relX, relY) => {
          setDragSecIdx(null);
          setDropTargetIdx(null);
          onDropPaletteItem?.(sec.id, secIdx, payload, relX, relY);
        }}
      >
        {content}
        {renderedElements}
      </WixSectionBox>
    );
  };

  return (
    <div style={rootStyle} className="vendora-storefront min-h-screen w-full">
      {themeConfig.customCss && (
        <style dangerouslySetInnerHTML={{ __html: themeConfig.customCss }} />
      )}

      {/* Top Storefront Navbar with Auto-Detected Page Routes */}
      <header
        style={{ borderColor: `${fg}18`, backgroundColor: bg }}
        className="sticky top-0 z-30 border-b backdrop-blur-md"
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            {editorMode ? (
              <button
                type="button"
                onClick={() => {
                  setLocalProductSlug(null);
                  onNavigateRoute?.("/");
                }}
                className="flex cursor-pointer items-center gap-2.5"
              >
                <span
                  style={{ backgroundColor: primary, borderRadius: radius }}
                  className="flex h-8 w-8 items-center justify-center text-xs font-bold text-white"
                >
                  {store.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="text-base font-bold tracking-tight">{store.name}</span>
              </button>
            ) : (
              <Link
                href={routeHref("/")}
                onClick={() => setLocalProductSlug(null)}
                className="flex items-center gap-2.5"
              >
                <span
                  style={{ backgroundColor: primary, borderRadius: radius }}
                  className="flex h-8 w-8 items-center justify-center text-xs font-bold text-white"
                >
                  {store.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="text-base font-bold tracking-tight">{store.name}</span>
              </Link>
            )}

            {/* Dynamic Page Navigation Links */}
            <nav className="hidden items-center gap-4 text-sm sm:flex">
              {pages.map((pg) => {
                const isActive = !activeProduct && normalizeRoutePath(pg.path) === normalizedRoute;
                return editorMode ? (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => {
                      setLocalProductSlug(null);
                      onNavigateRoute?.(pg.path);
                    }}
                    className={cn(
                      "cursor-pointer transition hover:opacity-100",
                      isActive ? "font-semibold opacity-100 underline underline-offset-4" : "opacity-70"
                    )}
                  >
                    {pg.title}
                  </button>
                ) : (
                  <Link
                    key={pg.id}
                    href={routeHref(pg.path)}
                    onClick={() => setLocalProductSlug(null)}
                    className={cn(
                      "transition hover:opacity-100",
                      isActive ? "font-semibold opacity-100 underline underline-offset-4" : "opacity-70"
                    )}
                  >
                    {pg.title}
                  </Link>
                );
              })}
            </nav>
          </div>

          <button
            type="button"
            onClick={() => !editorMode && setCartOpen(true)}
            style={{ backgroundColor: primary, borderRadius: radius }}
            className="inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Səbət ({cartCount})</span>
          </button>
        </div>
      </header>

      {/* SHOPIFY-STYLE PRODUCT DETAIL PAGE (PDP) WHEN A PRODUCT IS CLICKED */}
      {activeProduct ? (
        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <button
            type="button"
            onClick={closeProductPage}
            className="mb-6 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold opacity-75 hover:opacity-100"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kataloqa qayıt</span>
          </button>

          {(() => {
            const pdpImages = getProductImages(activeProduct);
            const selectedVar =
              activeProduct.variants.find((v) => v.id === pdpVariantId) ??
              activeProduct.variants[0];

            return (
              <div className="grid gap-10 md:grid-cols-2">
                {/* Left: Main Image + Thumbnails */}
                <div>
                  <div
                    style={{ borderRadius: radius, borderColor: `${fg}18` }}
                    className="relative aspect-square w-full overflow-hidden border bg-current/5"
                  >
                    {pdpImages.length > 0 ? (
                      <img
                        src={pdpImages[pdpImgIdx % pdpImages.length]}
                        alt={activeProduct.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center opacity-30">
                        <Package className="h-16 w-16" strokeWidth={1.2} />
                      </div>
                    )}
                    {pdpImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPdpImgIdx((prev) => (prev - 1 + pdpImages.length) % pdpImages.length)
                          }
                          className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-2 text-white"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPdpImgIdx((prev) => (prev + 1) % pdpImages.length)
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-2 text-white"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>

                  {pdpImages.length > 1 && (
                    <div className="mt-3 grid grid-cols-5 gap-2">
                      {pdpImages.map((url, i) => (
                        <button
                          key={url}
                          type="button"
                          onClick={() => setPdpImgIdx(i)}
                          style={{
                            borderRadius: radius,
                            borderColor: i === pdpImgIdx ? primary : `${fg}20`,
                          }}
                          className={cn(
                            "aspect-square cursor-pointer overflow-hidden border-2 transition",
                            i === pdpImgIdx ? "opacity-100" : "opacity-60 hover:opacity-100"
                          )}
                        >
                          <img src={url} alt="" className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right: Product Info, Variants, Quantity & Add to Cart */}
                <div className="flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider opacity-60">
                      {store.name}
                    </p>
                    <h1 className="mt-2 text-3xl font-bold tracking-tight">
                      {activeProduct.name}
                    </h1>

                    {selectedVar && (
                      <div className="mt-4 flex items-baseline gap-3">
                        <span className="text-2xl font-bold tabular-nums">
                          {selectedVar.price.toFixed(2)} {store.currency}
                        </span>
                        <span className="text-xs opacity-70">
                          {selectedVar.available > 0
                            ? `Anbarda mövcuddur (${selectedVar.available} ${selectedVar.unit})`
                            : "Stokda yoxdur"}
                        </span>
                      </div>
                    )}

                    {/* Variant Pills */}
                    {activeProduct.variants.length > 0 && (
                      <div className="mt-6">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide opacity-70">
                          Variant seçimi
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {activeProduct.variants.map((v) => {
                            const active = selectedVar?.id === v.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => setPdpVariantId(v.id)}
                                style={{
                                  borderRadius: radius,
                                  backgroundColor: active ? primary : "transparent",
                                  color: active ? "#FFFFFF" : fg,
                                  borderColor: active ? primary : `${fg}28`,
                                }}
                                className="cursor-pointer border px-3.5 py-2 text-xs font-semibold transition"
                              >
                                {v.name} — {v.price.toFixed(2)} {store.currency}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Quantity + Add to Cart */}
                    {selectedVar && (
                      <div className="mt-6 flex items-center gap-3">
                        <div
                          style={{ borderRadius: radius, borderColor: `${fg}25` }}
                          className="inline-flex items-center border"
                        >
                          <button
                            type="button"
                            onClick={() => setPdpQty((q) => Math.max(1, q - 1))}
                            className="cursor-pointer px-3 py-2.5"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-10 text-center text-sm font-semibold tabular-nums">
                            {pdpQty}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPdpQty((q) => Math.min(Math.max(selectedVar.available, 1), q + 1))
                            }
                            className="cursor-pointer px-3 py-2.5"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={selectedVar.available <= 0}
                          onClick={() => addToCart(activeProduct, selectedVar, pdpQty)}
                          style={{ backgroundColor: primary, borderRadius: radius }}
                          className="flex-1 cursor-pointer px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
                        >
                          {selectedVar.available > 0 ? "Səbətə əlavə et" : "Stok bitib"}
                        </button>
                      </div>
                    )}

                    {/* Full Description */}
                    <div
                      style={{ borderColor: `${fg}18` }}
                      className="mt-8 border-t pt-6"
                    >
                      <h2 className="text-sm font-bold uppercase tracking-wide opacity-75">
                        Məhsul haqqında
                      </h2>
                      <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed opacity-85">
                        {activeProduct.description ||
                          "Bu məhsul birbaşa anbardan real-time stok zəmanəti ilə göndərilir. Orijinal qablaşdırma və sürətli çatdırılma təmin olunur."}
                      </p>
                    </div>

                    <div className="mt-6 grid grid-cols-2 gap-3 text-xs opacity-80">
                      <div
                        style={{ borderRadius: radius, borderColor: `${fg}18` }}
                        className="flex items-center gap-2 border p-3"
                      >
                        <Truck className="h-4 w-4 shrink-0" />
                        <span>Bakı daxili eyni gün çatdırılma</span>
                      </div>
                      <div
                        style={{ borderRadius: radius, borderColor: `${fg}18` }}
                        className="flex items-center gap-2 border p-3"
                      >
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                        <span>100% Orijinal zəmanət</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </main>
      ) : (
        /* DYNAMIC SECTION ENGINE FOR ACTIVE ROUTE */
        <div>
          {sections.map((sec, secIdx) => {
            const s = sec.settings;

            if (sec.type === "announcement_bar") {
              return wrapSection(
                sec,
                secIdx,
                <div
                  style={{ backgroundColor: primary }}
                  contentEditable={editorMode}
                  suppressContentEditableWarning
                  onBlur={(e) =>
                    editorMode &&
                    onUpdateSectionField?.(sec.id, "text", e.currentTarget.textContent ?? "")
                  }
                  className="px-4 py-2 text-center text-xs font-medium text-white outline-none"
                >
                  {String(s.text ?? "")}
                </div>
              );
            }

            if (sec.type === "hero") {
              const alignCenter = s.align === "center";
              const heroImg = String(s.imageUrl ?? "");
              return wrapSection(
                sec,
                secIdx,
                <section
                  style={{ borderColor: `${fg}15` }}
                  className="border-b px-4 py-14 sm:px-6 sm:py-20"
                >
                  <div
                    className={cn(
                      "mx-auto grid max-w-6xl items-center gap-8",
                      heroImg ? "md:grid-cols-2" : "",
                      alignCenter && !heroImg && "text-center"
                    )}
                  >
                    <div>
                      {Boolean(s.badge) && (
                        <span
                          style={{
                            borderColor: `${accent}40`,
                            color: accent,
                            borderRadius: radius,
                          }}
                          className="inline-block border px-3 py-1 text-xs font-semibold"
                        >
                          {String(s.badge)}
                        </span>
                      )}
                      <h1
                        contentEditable={editorMode}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          editorMode &&
                          onUpdateSectionField?.(sec.id, "title", e.currentTarget.textContent ?? "")
                        }
                        className="mt-4 text-3xl font-bold tracking-tight outline-none sm:text-5xl"
                      >
                        {String(s.title ?? themeConfig.heroTitle ?? store.name)}
                      </h1>
                      <p
                        contentEditable={editorMode}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          editorMode &&
                          onUpdateSectionField?.(
                            sec.id,
                            "subtitle",
                            e.currentTarget.textContent ?? ""
                          )
                        }
                        className={cn(
                          "mt-4 max-w-2xl text-sm opacity-75 outline-none sm:text-base",
                          alignCenter && !heroImg && "mx-auto"
                        )}
                      >
                        {String(s.subtitle ?? themeConfig.heroSubtitle ?? "")}
                      </p>
                      <div
                        className={cn(
                          "mt-7 flex flex-wrap gap-3",
                          alignCenter && !heroImg && "justify-center"
                        )}
                      >
                        <a
                          href={editorMode ? "#catalog" : routeHref(String(s.ctaHref ?? "/catalog"))}
                          style={{ backgroundColor: primary, borderRadius: radius }}
                          className="inline-flex items-center px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90"
                        >
                          {String(s.ctaText ?? "Kataloqa bax")}
                        </a>
                      </div>
                    </div>

                    {heroImg && (
                      <div
                        style={{ borderRadius: radius }}
                        className="overflow-hidden border border-current/10"
                      >
                        <img
                          src={heroImg}
                          alt={String(s.title ?? "Hero")}
                          className="h-72 w-full object-cover sm:h-96"
                        />
                      </div>
                    )}
                  </div>
                </section>
              );
            }

            if (sec.type === "image_block") {
              const imgUrl = String(s.imageUrl ?? "");
              const aspect = String(s.aspect ?? "wide");
              return wrapSection(
                sec,
                secIdx,
                <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
                  <div
                    style={{
                      borderRadius: s.rounded === false ? "0px" : radius,
                      borderColor: `${fg}18`,
                    }}
                    className={cn(
                      "overflow-hidden border bg-current/5",
                      aspect === "square"
                        ? "mx-auto aspect-square max-w-xl"
                        : aspect === "tall"
                          ? "aspect-[4/3]"
                          : "aspect-[21/9]"
                    )}
                  >
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={String(s.alt ?? "Showcase")}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full min-h-48 flex-col items-center justify-center gap-2 p-6 text-center opacity-50">
                        <ImageIcon className="h-8 w-8" />
                        <p className="text-xs font-medium">
                          Sağ paneldən şəkil yükləyin və ya URL daxil edin
                        </p>
                      </div>
                    )}
                  </div>
                  {Boolean(s.caption) && (
                    <p className="mt-2.5 text-center text-xs opacity-70">{String(s.caption)}</p>
                  )}
                </section>
              );
            }

            if (sec.type === "text_box") {
              const align = String(s.align ?? "left");
              return wrapSection(
                sec,
                secIdx,
                <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
                  <div
                    style={{ borderRadius: radius, borderColor: `${fg}15` }}
                    className={cn(
                      "border p-6 sm:p-10",
                      align === "center" && "text-center",
                      align === "right" && "text-right"
                    )}
                  >
                    {Boolean(s.heading) && (
                      <h2 className="text-2xl font-bold tracking-tight">{String(s.heading)}</h2>
                    )}
                    {Boolean(s.body) && (
                      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed opacity-80 sm:text-base">
                        {String(s.body)}
                      </p>
                    )}
                    {Boolean(s.buttonText) && (
                      <div className="mt-5">
                        <a
                          href={editorMode ? "#" : routeHref(String(s.buttonHref ?? "/catalog"))}
                          style={{ backgroundColor: primary, borderRadius: radius }}
                          className="inline-flex items-center px-5 py-2.5 text-xs font-semibold text-white"
                        >
                          {String(s.buttonText)}
                        </a>
                      </div>
                    )}
                  </div>
                </section>
              );
            }

            if (sec.type === "featured_products") {
              const cols = Number(s.columns ?? 3);
              return wrapSection(
                sec,
                secIdx,
                <section id="catalog" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
                  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-bold tracking-tight">
                        {String(s.heading ?? "Məhsullar")}
                      </h2>
                      {Boolean(s.subheading) && (
                        <p className="mt-1 text-sm opacity-70">{String(s.subheading)}</p>
                      )}
                    </div>

                    {s.showCategories !== false && categories.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedCategory("all")}
                          style={{
                            borderRadius: radius,
                            backgroundColor: selectedCategory === "all" ? primary : "transparent",
                            color: selectedCategory === "all" ? "#FFFFFF" : fg,
                            borderColor: `${fg}25`,
                          }}
                          className="cursor-pointer border px-3 py-1.5 text-xs font-semibold"
                        >
                          Hamısı
                        </button>
                        {categories.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSelectedCategory(c.id)}
                            style={{
                              borderRadius: radius,
                              backgroundColor: selectedCategory === c.id ? primary : "transparent",
                              color: selectedCategory === c.id ? "#FFFFFF" : fg,
                              borderColor: `${fg}25`,
                            }}
                            className="cursor-pointer border px-3 py-1.5 text-xs font-semibold"
                          >
                            {c.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div
                    className={cn(
                      "grid gap-5",
                      cols === 4
                        ? "sm:grid-cols-2 lg:grid-cols-4"
                        : cols === 2
                          ? "sm:grid-cols-2"
                          : "sm:grid-cols-2 lg:grid-cols-3"
                    )}
                  >
                    {filteredProducts.map((p) => (
                      <div
                        key={p.id}
                        style={{ borderColor: `${fg}18`, borderRadius: radius }}
                        className="flex flex-col justify-between border p-4 transition hover:shadow-md"
                      >
                        <div>
                          <ProductCardCarousel
                            product={p}
                            radius={radius}
                            onOpenProduct={() => openProductPage(p)}
                          />
                          <button
                            type="button"
                            onClick={() => openProductPage(p)}
                            className="cursor-pointer text-left text-base font-bold hover:underline"
                          >
                            {p.name}
                          </button>
                          {p.description && (
                            <p className="mt-1 line-clamp-2 text-xs opacity-70">{p.description}</p>
                          )}
                        </div>

                        <div className="mt-4 space-y-2">
                          {p.variants.map((v) => (
                            <div
                              key={v.id}
                              style={{ borderColor: `${fg}15`, borderRadius: radius }}
                              className="flex items-center justify-between border p-2.5"
                            >
                              <div>
                                <p className="text-xs font-semibold">{v.name}</p>
                                <p className="text-[11px] opacity-60">
                                  {v.available > 0 ? `Anbarda: ${v.available}` : "Bitib"}
                                </p>
                              </div>
                              <div className="flex items-center gap-2.5">
                                <span className="text-sm font-bold tabular-nums">
                                  {v.price.toFixed(2)} {store.currency}
                                </span>
                                <button
                                  type="button"
                                  disabled={v.available <= 0}
                                  onClick={() => addToCart(p, v, 1)}
                                  style={{ backgroundColor: primary, borderRadius: radius }}
                                  className="cursor-pointer px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-35"
                                >
                                  Əlavə et
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            if (sec.type === "features_grid") {
              const items = (s.items as Array<{ title: string; desc: string }>) ?? [];
              return wrapSection(
                sec,
                secIdx,
                <section
                  style={{ borderColor: `${fg}12` }}
                  className="border-y px-4 py-12 sm:px-6"
                >
                  <div className="mx-auto max-w-6xl">
                    <h2 className="mb-6 text-center text-xl font-bold">
                      {String(s.heading ?? "Üstünlüklərimiz")}
                    </h2>
                    <div className="grid gap-4 sm:grid-cols-3">
                      {items.map((item, idx) => (
                        <div
                          key={idx}
                          style={{ borderColor: `${fg}15`, borderRadius: radius }}
                          className="border p-5"
                        >
                          <div
                            style={{ color: accent }}
                            className="mb-2 flex items-center gap-2 text-sm font-bold"
                          >
                            {idx === 0 ? (
                              <Truck className="h-4 w-4" />
                            ) : (
                              <ShieldCheck className="h-4 w-4" />
                            )}
                            <span>{item.title}</span>
                          </div>
                          <p className="text-xs opacity-75">{item.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              );
            }

            if (sec.type === "banner_cta") {
              return wrapSection(
                sec,
                secIdx,
                <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
                  <div
                    style={{ backgroundColor: primary, borderRadius: radius }}
                    className="flex flex-wrap items-center justify-between gap-4 p-8 text-white"
                  >
                    <div>
                      <h2 className="text-xl font-bold sm:text-2xl">{String(s.title ?? "")}</h2>
                      <p className="mt-1 text-sm text-white/80">{String(s.subtitle ?? "")}</p>
                    </div>
                    <a
                      href={
                        themeConfig.whatsappPhone
                          ? `https://wa.me/${themeConfig.whatsappPhone.replace(/[^0-9]/g, "")}`
                          : routeHref("/catalog")
                      }
                      target={themeConfig.whatsappPhone ? "_blank" : undefined}
                      style={{ color: primary, borderRadius: radius }}
                      className="inline-flex items-center gap-2 bg-white px-5 py-2.5 text-xs font-bold transition hover:opacity-90"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>{String(s.buttonText ?? "Əlaqə")}</span>
                    </a>
                  </div>
                </section>
              );
            }

            if (sec.type === "testimonials") {
              const items =
                (s.items as Array<{ author: string; role: string; quote: string }>) ?? [];
              return wrapSection(
                sec,
                secIdx,
                <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
                  <h2 className="mb-6 text-center text-xl font-bold">
                    {String(s.heading ?? "Müştəri Rəyləri")}
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {items.map((item, idx) => (
                      <div
                        key={idx}
                        style={{ borderColor: `${fg}15`, borderRadius: radius }}
                        className="border p-5"
                      >
                        <p className="text-sm italic opacity-85">&ldquo;{item.quote}&rdquo;</p>
                        <div className="mt-4 text-xs">
                          <p className="font-bold">{item.author}</p>
                          <p className="opacity-60">{item.role}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            if (sec.type === "faq") {
              const items = (s.items as Array<{ q: string; a: string }>) ?? [];
              return wrapSection(
                sec,
                secIdx,
                <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
                  <h2 className="mb-6 text-center text-xl font-bold">
                    {String(s.heading ?? "Tez-tez verilən suallar")}
                  </h2>
                  <div className="space-y-2">
                    {items.map((item, idx) => (
                      <div
                        key={idx}
                        style={{ borderColor: `${fg}18`, borderRadius: radius }}
                        className="border"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                          className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-sm font-semibold"
                        >
                          <span>{item.q}</span>
                          <ChevronDown
                            className={cn(
                              "h-4 w-4 transition",
                              openFaq === idx && "rotate-180"
                            )}
                          />
                        </button>
                        {openFaq === idx && (
                          <div className="px-4 pb-3 text-xs opacity-75">{item.a}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            if (sec.type === "custom_template") {
              const rendered = renderLiquidTemplate(String(s.template ?? ""), {
                storeName: store.name,
                storeSlug: store.slug,
                currency: store.currency,
                productsCount: products.length,
              });
              return wrapSection(
                sec,
                secIdx,
                <div
                  className="mx-auto max-w-6xl px-4 py-8 sm:px-6"
                  dangerouslySetInnerHTML={{ __html: rendered }}
                />
              );
            }

            return null;
          })}
        </div>
      )}

      {/* Storefront Footer */}
      <footer
        style={{ borderColor: `${fg}15` }}
        className="mt-10 border-t px-4 py-8 text-center text-xs opacity-60"
      >
        © {new Date().getFullYear()} {store.name} · Powered by Vendora Commerce
      </footer>

      {/* Cart & Checkout Drawer */}
      {!editorMode && cartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col bg-white text-[#111111] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="text-sm font-bold">Səbətiniz ({cartCount})</h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="cursor-pointer rounded p-1 hover:bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {confirmed ? (
                <div className="space-y-4 py-6 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                  <h3 className="text-lg font-bold">Sifarişiniz qəbul olundu</h3>
                  <p className="text-xs text-neutral-600">
                    Sifariş №: <strong>{confirmed.orderNumber}</strong> · Məbləğ:{" "}
                    <strong>
                      {confirmed.totalAmount.toFixed(2)} {confirmed.currency}
                    </strong>
                  </p>
                  {confirmed.whatsappUrl && (
                    <a
                      href={confirmed.whatsappUrl}
                      target="_blank"
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>WhatsApp ilə təsdiqlə</span>
                    </a>
                  )}
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmed(null);
                        setCartOpen(false);
                      }}
                      className="mt-2 cursor-pointer text-xs underline"
                    >
                      Mağazaya qayıt
                    </button>
                  </div>
                </div>
              ) : cart.length === 0 ? (
                <p className="py-12 text-center text-xs text-neutral-500">
                  Səbətiniz boşdur.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2.5">
                    {cart.map((item) => (
                      <div
                        key={item.variantId}
                        className="flex items-center justify-between rounded-lg border p-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold">{item.productName}</p>
                          <p className="text-neutral-500">{item.variantName}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.variantId, -1)}
                            className="cursor-pointer rounded border p-1"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center font-semibold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.variantId, 1)}
                            className="cursor-pointer rounded border p-1"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-between border-t pt-3 text-sm font-bold">
                    <span>Cəmi</span>
                    <span>
                      {cartTotal.toFixed(2)} {store.currency}
                    </span>
                  </div>

                  <form onSubmit={handleCheckout} className="space-y-3 border-t pt-4">
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ad və Soyad"
                      className="h-9 w-full rounded-lg border px-3 text-xs"
                      required
                    />
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Telefon (+99450...)"
                      className="h-9 w-full rounded-lg border px-3 text-xs"
                      required
                    />
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Çatdırılma ünvanı"
                      className="h-9 w-full rounded-lg border px-3 text-xs"
                    />
                    {checkoutError && (
                      <p className="text-xs text-red-600">{checkoutError}</p>
                    )}
                    <button
                      type="submit"
                      disabled={submitting}
                      style={{ backgroundColor: primary }}
                      className="h-10 w-full cursor-pointer rounded-lg text-xs font-bold text-white"
                    >
                      {submitting ? "Sifariş göndərilir..." : "Sifarişi Təsdiqlə"}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
