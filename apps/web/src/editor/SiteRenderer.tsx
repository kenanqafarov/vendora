"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import { CheckCircle2, Minus, Plus, ShoppingBag, X } from "lucide-react";
import {
  resolveResponsive,
  resolveResponsiveScalar,
  type Breakpoint,
  type ElementNode,
  type Section,
  type SiteDocument,
  type Size,
  type StyleProps,
} from "@vendora/shared";
import { apiFetch } from "@/lib/api";
import {
  getElementDef,
  type LiveProductSummary,
  type StorefrontCommerceActions,
} from "./registry";

interface LiveCartItem {
  variantId: string;
  productId: string;
  name: string;
  price: number;
  image: string | null;
  quantity: number;
  maxAvailable: number;
}

function formatSize(s: Size): string {
  if (s.unit === "auto") return "auto";
  return `${s.value}${s.unit}`;
}

function toCssStyle(s: StyleProps): CSSProperties {
  return {
    backgroundColor: s.backgroundColor,
    backgroundImage: s.backgroundImage,
    backgroundSize: s.backgroundSize,
    backgroundPosition: s.backgroundPosition,
    backgroundRepeat: s.backgroundRepeat,
    color: s.color,
    fontFamily: s.fontFamily,
    fontSize: s.fontSize !== undefined ? `${s.fontSize}px` : undefined,
    fontWeight: s.fontWeight,
    fontStyle: s.fontStyle,
    lineHeight: s.lineHeight,
    letterSpacing: s.letterSpacing !== undefined ? `${s.letterSpacing}px` : undefined,
    textAlign: s.textAlign,
    textTransform: s.textTransform,
    textDecoration: s.textDecoration,
    borderWidth: s.borderWidth !== undefined ? `${s.borderWidth}px` : undefined,
    borderStyle: s.borderStyle,
    borderColor: s.borderColor,
    borderRadius: s.borderRadius !== undefined ? `${s.borderRadius}px` : undefined,
    boxShadow: s.boxShadow,
    opacity: s.opacity,
    paddingTop: s.paddingTop !== undefined ? `${s.paddingTop}px` : undefined,
    paddingRight: s.paddingRight !== undefined ? `${s.paddingRight}px` : undefined,
    paddingBottom: s.paddingBottom !== undefined ? `${s.paddingBottom}px` : undefined,
    paddingLeft: s.paddingLeft !== undefined ? `${s.paddingLeft}px` : undefined,
    overflow: s.overflow,
    objectFit: s.objectFit,
    filter: s.filter,
    cursor: s.cursor,
    display: s.display,
    flexDirection: s.flexDirection,
    gap: s.gap !== undefined ? `${s.gap}px` : undefined,
    alignItems: s.alignItems,
    justifyContent: s.justifyContent,
    flexWrap: s.flexWrap,
    gridTemplateColumns: s.gridTemplateColumns,
  };
}

function resolveBindingPath(item: Record<string, unknown>, path: string): unknown {
  const clean = path.replace(/^product\./, "");
  if (clean === "images[0]") {
    const imgs = item.images;
    return Array.isArray(imgs) ? imgs[0] : undefined;
  }
  return item[clean];
}

function applyDataBinding(
  node: ElementNode,
  dynamicItem: Record<string, unknown> | null | undefined,
  currency: string
): ElementNode {
  if (!node.binding || !dynamicItem) return node;
  const nextProps = { ...node.props };
  for (const [propKey, fieldPath] of Object.entries(node.binding.props)) {
    const val = resolveBindingPath(dynamicItem, fieldPath);
    if (val !== undefined && val !== null) {
      if (fieldPath.endsWith("price") && typeof val === "number") {
        nextProps[propKey] = `${val.toFixed(2)} ${currency}`;
        if (propKey === "text") nextProps.html = "";
      } else {
        nextProps[propKey] = String(val);
        if (propKey === "text") nextProps.html = "";
      }
    }
  }
  return { ...node, props: nextProps };
}

function resolveLiveHref(
  link: ElementNode["link"],
  doc: SiteDocument,
  storeSlug?: string
): { href?: string; target?: string; rel?: string; scrollTop?: boolean } {
  if (!link) return {};
  if (link.type === "scrollTop") return { scrollTop: true };
  if (link.type === "url") {
    return {
      href: link.url,
      target: link.newTab ? "_blank" : undefined,
      rel: link.newTab ? "noopener noreferrer" : undefined,
    };
  }
  if (link.type === "email") {
    return { href: `mailto:${link.email}${link.subject ? `?subject=${encodeURIComponent(link.subject)}` : ""}` };
  }
  if (link.type === "phone") return { href: `tel:${link.phone}` };
  if (link.type === "anchor") return { href: `#${link.anchorId}` };
  if (link.type === "page") {
    const targetPage = doc.pages.find((p) => p.id === link.pageId);
    if (!targetPage) return {};
    const prefix = storeSlug ? `/s/${storeSlug}` : "";
    const route = targetPage.route === "/" ? "" : targetPage.route;
    return { href: `${prefix}${route}` || "/" };
  }
  return {};
}

function RenderElement({
  node,
  doc,
  storeSlug,
  breakpoint,
  isEditor,
  products,
  currency,
  dynamicItem,
  commerce,
}: {
  node: ElementNode;
  doc: SiteDocument;
  storeSlug?: string;
  breakpoint: Breakpoint;
  isEditor: boolean;
  products: LiveProductSummary[];
  currency: string;
  dynamicItem?: Record<string, unknown> | null;
  commerce?: StorefrontCommerceActions;
}) {
  const hidden = node.hidden ? resolveResponsiveScalar(node.hidden, breakpoint) : false;
  if (hidden && !isEditor) return null;

  const boundNode = applyDataBinding(node, dynamicItem, currency);
  const layout = resolveResponsive(boundNode.layout, breakpoint);
  const styleProps = resolveResponsive(boundNode.style, breakpoint);
  const def = getElementDef(boundNode.type);

  const wrapperStyle: CSSProperties =
    layout.mode === "absolute"
      ? {
          position: "absolute",
          left: `${layout.x}px`,
          top: `${layout.y}px`,
          width: formatSize(layout.width),
          height: formatSize(layout.height),
          transform: layout.rotation ? `rotate(${layout.rotation}deg)` : undefined,
          zIndex: layout.zIndex,
          opacity: hidden ? 0.25 : undefined,
        }
      : {
          position: "relative",
          width: formatSize(layout.width),
          height: formatSize(layout.height),
          transform: layout.rotation ? `rotate(${layout.rotation}deg)` : undefined,
          zIndex: layout.zIndex,
          opacity: hidden ? 0.25 : undefined,
        };

  if (!def) {
    return (
      <div data-el-id={boundNode.id} style={wrapperStyle}>
        <div style={{ fontSize: 11, opacity: 0.6 }}>Unknown element: {boundNode.type}</div>
      </div>
    );
  }

  const Comp = def.Component;
  const linkInfo = !isEditor ? resolveLiveHref(boundNode.link, doc, storeSlug) : {};
  const innerEl = (
    <Comp
      node={boundNode}
      style={toCssStyle(styleProps)}
      isEditor={isEditor}
      products={products}
      currency={currency}
      commerce={commerce}
    >
      {boundNode.children?.map((child) => (
        <RenderElement
          key={child.id}
          node={child}
          doc={doc}
          storeSlug={storeSlug}
          breakpoint={breakpoint}
          isEditor={isEditor}
          products={products}
          currency={currency}
          dynamicItem={dynamicItem}
          commerce={commerce}
        />
      ))}
    </Comp>
  );

  return (
    <div
      data-el-id={boundNode.id}
      data-el-type={boundNode.type}
      data-el-name={boundNode.name}
      style={wrapperStyle}
      onClick={
        linkInfo.scrollTop
          ? () => window.scrollTo({ top: 0, behavior: "smooth" })
          : undefined
      }
    >
      {linkInfo.href ? (
        <a
          href={linkInfo.href}
          target={linkInfo.target}
          rel={linkInfo.rel}
          style={{ display: "block", width: "100%", height: "100%", textDecoration: "none", color: "inherit" }}
        >
          {innerEl}
        </a>
      ) : (
        innerEl
      )}
    </div>
  );
}

function RenderSection({
  section,
  doc,
  storeSlug,
  pageWidth,
  breakpoint,
  isEditor,
  products,
  currency,
  dynamicItem,
  commerce,
}: {
  section: Section;
  doc: SiteDocument;
  storeSlug?: string;
  pageWidth: number;
  breakpoint: Breakpoint;
  isEditor: boolean;
  products: LiveProductSummary[];
  currency: string;
  dynamicItem?: Record<string, unknown> | null;
  commerce?: StorefrontCommerceActions;
}) {
  const height = resolveResponsiveScalar(section.props.height, breakpoint);
  const styleProps = resolveResponsive(section.style, breakpoint);
  const Tag = section.props.tag ?? "section";

  return (
    <Tag
      id={section.props.anchorId}
      data-sec-id={section.id}
      data-sec-name={section.name}
      style={{
        ...toCssStyle(styleProps),
        position: "relative",
        width: "100%",
        minHeight: `${height}px`,
      }}
    >
      <div
        style={{
          position: "relative",
          width: section.props.fullWidth ? "100%" : `min(100%, ${pageWidth}px)`,
          minHeight: `${height}px`,
          margin: "0 auto",
        }}
      >
        {section.children.map((child) => (
          <RenderElement
            key={child.id}
            node={child}
            doc={doc}
            storeSlug={storeSlug}
            breakpoint={breakpoint}
            isEditor={isEditor}
            products={products}
            currency={currency}
            dynamicItem={dynamicItem}
            commerce={commerce}
          />
        ))}
      </div>
    </Tag>
  );
}

export interface SiteRendererProps {
  document: SiteDocument;
  pageId: string;
  breakpoint: Breakpoint;
  isEditor: boolean;
  storeSlug?: string;
  products?: LiveProductSummary[];
  currency?: string;
  dynamicItem?: Record<string, unknown> | null;
}

/**
 * Shared SiteRenderer — renders the exact same DOM in both the isolated Editor Canvas iframe
 * and the live public storefront, plus interactive PDP modal, Cart drawer & real ERP checkout!
 */
export function SiteRenderer({
  document: doc,
  pageId,
  breakpoint,
  isEditor,
  storeSlug,
  products = [],
  currency = "AZN",
  dynamicItem = null,
}: SiteRendererProps) {
  const [cart, setCart] = useState<LiveCartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [pdpProduct, setPdpProduct] = useState<LiveProductSummary | null>(null);
  const [pdpImgIdx, setPdpImgIdx] = useState(0);
  const [pdpQty, setPdpQty] = useState(1);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card">("cash");
  const [submitting, setSubmitting] = useState(false);
  const [checkoutErr, setCheckoutErr] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    orderNumber: string;
    totalAmount: number;
    currency: string;
  } | null>(null);

  const page = doc.pages.find((p) => p.id === pageId) ?? doc.pages[0];
  if (!page) return null;

  const primary = doc.theme.colors.primary ?? "#111827";
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);

  const addToCart = (product: LiveProductSummary, qty = 1) => {
    const variantId = product.variant_id ?? product.id;
    setCart((prev) => {
      const ex = prev.find((i) => i.variantId === variantId);
      if (ex) {
        return prev.map((i) =>
          i.variantId === variantId
            ? { ...i, quantity: Math.min(i.quantity + qty, Math.max(product.available, 1)) }
            : i
        );
      }
      return [
        ...prev,
        {
          variantId,
          productId: product.id,
          name: product.name,
          price: product.price,
          image: product.images[0] ?? null,
          quantity: qty,
          maxAvailable: Math.max(product.available, 1),
        },
      ];
    });
    setConfirmed(null);
    setCartOpen(true);
  };

  const commerce: StorefrontCommerceActions | undefined = isEditor
    ? undefined
    : {
        cartCount,
        openCart: () => setCartOpen(true),
        openProduct: (p) => {
          setPdpProduct(p);
          setPdpImgIdx(0);
          setPdpQty(1);
        },
        addToCart,
      };

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    if (!cart.length || !storeSlug) return;
    setSubmitting(true);
    setCheckoutErr(null);
    try {
      const res = await apiFetch<{
        orderNumber: string;
        totalAmount: number;
        currency: string;
      }>(`/storefront/${storeSlug}/orders`, {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          paymentMethod,
          customerSnapshot: { fullName, phone, address: address || null },
          items: cart.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        }),
      });
      setConfirmed(res);
      setCart([]);
      setFullName("");
      setPhone("");
      setAddress("");
    } catch (err) {
      setCheckoutErr(err instanceof Error ? err.message : "Sifariş zamanı xəta baş verdi");
    } finally {
      setSubmitting(false);
    }
  };

  const headerSec = page.showHeader
    ? doc.globalSections.find((s) => s.props.tag === "header")
    : undefined;
  const footerSec = page.showFooter
    ? doc.globalSections.find((s) => s.props.tag === "footer")
    : undefined;

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        backgroundColor: doc.theme.colors.background ?? "#FFFFFF",
        color: doc.theme.colors.text ?? "#111827",
        fontFamily: doc.theme.fonts.body,
        overflowX: "hidden",
      }}
    >
      {headerSec && (
        <RenderSection
          section={headerSec}
          doc={doc}
          storeSlug={storeSlug}
          pageWidth={doc.theme.pageWidth}
          breakpoint={breakpoint}
          isEditor={isEditor}
          products={products}
          currency={currency}
          dynamicItem={dynamicItem}
          commerce={commerce}
        />
      )}
      <main>
        {page.sections.map((sec) => (
          <RenderSection
            key={sec.id}
            section={sec}
            doc={doc}
            storeSlug={storeSlug}
            pageWidth={doc.theme.pageWidth}
            breakpoint={breakpoint}
            isEditor={isEditor}
            products={products}
            currency={currency}
            dynamicItem={dynamicItem}
            commerce={commerce}
          />
        ))}
      </main>
      {footerSec && (
        <RenderSection
          section={footerSec}
          doc={doc}
          storeSlug={storeSlug}
          pageWidth={doc.theme.pageWidth}
          breakpoint={breakpoint}
          isEditor={isEditor}
          products={products}
          currency={currency}
          dynamicItem={dynamicItem}
          commerce={commerce}
        />
      )}

      {/* LIVE PRODUCT DETAIL / INFO MODAL (PDP) */}
      {!isEditor && pdpProduct && (
        <div
          onClick={() => setPdpProduct(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative grid w-full max-w-3xl gap-6 overflow-hidden rounded-2xl border border-border bg-card p-6 text-foreground shadow-2xl md:grid-cols-2"
          >
            <button
              type="button"
              onClick={() => setPdpProduct(null)}
              className="absolute right-4 top-4 cursor-pointer rounded-full p-1.5 hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>

            <div>
              <div className="aspect-square w-full overflow-hidden rounded-xl border border-border bg-muted">
                {pdpProduct.images[pdpImgIdx] ? (
                  <img
                    src={pdpProduct.images[pdpImgIdx]}
                    alt={pdpProduct.name}
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              {pdpProduct.images.length > 1 && (
                <div className="mt-2.5 flex gap-2 overflow-x-auto">
                  {pdpProduct.images.map((url, idx) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setPdpImgIdx(idx)}
                      className="h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2"
                      style={{ borderColor: idx === pdpImgIdx ? primary : "transparent" }}
                    >
                      <img src={url} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between">
              <div>
                <h2 className="text-2xl font-bold">{pdpProduct.name}</h2>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="text-xl font-bold" style={{ color: primary }}>
                    {pdpProduct.price.toFixed(2)} {currency}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {pdpProduct.available > 0 ? `Anbarda: ${pdpProduct.available}` : "Stokda yoxdur"}
                  </span>
                </div>
                <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {pdpProduct.description ||
                    "Orijinal məhsul, anbardan birbaşa sürətli çatdırılma və zəmanət."}
                </p>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <div className="inline-flex items-center rounded-lg border border-border">
                  <button
                    type="button"
                    onClick={() => setPdpQty((q) => Math.max(1, q - 1))}
                    className="cursor-pointer px-3 py-2"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-semibold">{pdpQty}</span>
                  <button
                    type="button"
                    onClick={() => setPdpQty((q) => Math.min(Math.max(pdpProduct.available, 1), q + 1))}
                    className="cursor-pointer px-3 py-2"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={pdpProduct.available <= 0}
                  onClick={() => {
                    addToCart(pdpProduct, pdpQty);
                    setPdpProduct(null);
                  }}
                  style={{ backgroundColor: primary }}
                  className="flex-1 cursor-pointer rounded-lg px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
                >
                  {pdpProduct.available > 0 ? "Səbətə Əlavə Et" : "Stok Bitib"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LIVE SLIDE-OVER CART & REAL ERP CHECKOUT DRAWER */}
      {!isEditor && cartOpen && (
        <div
          onClick={() => setCartOpen(false)}
          className="fixed inset-0 z-50 flex justify-end bg-black/45"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col bg-card text-foreground shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2 font-bold">
                <ShoppingBag className="h-4 w-4" />
                <span>Səbətiniz ({cartCount})</span>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="cursor-pointer rounded p-1 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {confirmed ? (
                <div className="space-y-3 py-8 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                  <h3 className="text-lg font-bold">Sifarişiniz qəbul olundu</h3>
                  <p className="text-sm text-muted-foreground">
                    Sifariş №: <strong>{confirmed.orderNumber}</strong> · Məbləğ:{" "}
                    <strong>
                      {confirmed.totalAmount.toFixed(2)} {confirmed.currency}
                    </strong>
                  </p>
                </div>
              ) : cart.length === 0 ? (
                <p className="py-12 text-center text-sm text-muted-foreground">
                  Səbətiniz boşdur.
                </p>
              ) : (
                <div className="space-y-4">
                  {cart.map((item) => (
                    <div
                      key={item.variantId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{item.name}</p>
                        <p className="text-muted-foreground">
                          {item.price.toFixed(2)} {currency}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev
                                .map((i) =>
                                  i.variantId === item.variantId
                                    ? { ...i, quantity: i.quantity - 1 }
                                    : i
                                )
                                .filter((i) => i.quantity > 0)
                            )
                          }
                          className="cursor-pointer rounded border border-border p-1"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-5 text-center font-semibold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev.map((i) =>
                                i.variantId === item.variantId
                                  ? { ...i, quantity: Math.min(i.maxAvailable, i.quantity + 1) }
                                  : i
                              )
                            )
                          }
                          className="cursor-pointer rounded border border-border p-1"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}

                  <div className="flex justify-between border-t border-border pt-3 text-sm font-bold">
                    <span>Cəmi</span>
                    <span>
                      {cartTotal.toFixed(2)} {currency}
                    </span>
                  </div>

                  <form onSubmit={handleCheckout} className="space-y-2.5 border-t border-border pt-4">
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ad və Soyad *"
                      className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs"
                    />
                    <input
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Telefon (+99450...) *"
                      className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs"
                    />
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Çatdırılma ünvanı"
                      className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs"
                    />
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as "cash" | "card")}
                      className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs"
                    >
                      <option value="cash">Nağd ödəniş (Qapıda)</option>
                      <option value="card">Kartla ödəniş</option>
                    </select>
                    {checkoutErr && <p className="text-xs text-red-500">{checkoutErr}</p>}
                    <button
                      type="submit"
                      disabled={submitting || !storeSlug}
                      style={{ backgroundColor: primary }}
                      className="h-10 w-full cursor-pointer rounded-lg text-xs font-bold text-white disabled:opacity-40"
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
