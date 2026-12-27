"use client";

import type { CSSProperties, ComponentType } from "react";
import {
  Box,
  Heading,
  Image as ImageIcon,
  Minus,
  MousePointerClick,
  ShoppingBag,
  ShoppingCart,
  Square,
  Type,
  type LucideIcon,
} from "lucide-react";
import type { ElementNode, ElementType, Layout, StyleProps } from "@vendora/shared";

export type InspectorControlType =
  | "text"
  | "textarea"
  | "number"
  | "slider"
  | "color"
  | "select"
  | "toggle"
  | "image";

export interface InspectorFieldSchema {
  key: string;
  label: string;
  target: "props" | "style";
  control: InspectorControlType;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: Array<{ label: string; value: string }>;
}

export interface LiveProductSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  images: string[];
  price: number;
  variant_id?: string | null;
  available: number;
}

export interface StorefrontCommerceActions {
  cartCount: number;
  openCart: () => void;
  openProduct: (product: LiveProductSummary) => void;
  addToCart: (product: LiveProductSummary, qty?: number) => void;
}

export interface ElementRenderProps {
  node: ElementNode;
  style: CSSProperties;
  isEditor: boolean;
  products: LiveProductSummary[];
  currency: string;
  commerce?: StorefrontCommerceActions;
  children?: React.ReactNode;
}

export interface ElementRegistryEntry {
  type: ElementType;
  label: string;
  category: "basic" | "layout" | "store";
  icon: LucideIcon;
  canHaveChildren: boolean;
  resizable: boolean;
  rotatable: boolean;
  defaults: {
    layout: Layout;
    style: StyleProps;
    props: Record<string, unknown>;
  };
  inspector: InspectorFieldSchema[];
  Component: ComponentType<ElementRenderProps>;
}

const REGISTRY = new Map<string, ElementRegistryEntry>();

export function registerElement(entry: ElementRegistryEntry): void {
  REGISTRY.set(entry.type, entry);
}

export function getElementDef(type: string): ElementRegistryEntry | undefined {
  return REGISTRY.get(type);
}

export function listElementDefs(): ElementRegistryEntry[] {
  return Array.from(REGISTRY.values());
}

// ---------------------------------------------------------------------------
// Core Phase 1 Element Renderers (shared between Editor Canvas & Live Site)
// ---------------------------------------------------------------------------

function sanitizeRichHtml(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, "")
    .replace(/javascript:/gi, "");
}

function TextRenderer({ node, style }: ElementRenderProps) {
  const html = typeof node.props.html === "string" && node.props.html.trim() ? node.props.html : null;
  const text = String(node.props.text ?? "Mətn daxil edin");
  const baseStyle: CSSProperties = {
    ...style,
    width: "100%",
    height: "100%",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
  };
  if (html) {
    return <div style={baseStyle} dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(html) }} />;
  }
  return <div style={baseStyle}>{text}</div>;
}

function HeadingRenderer({ node, style }: ElementRenderProps) {
  const html = typeof node.props.html === "string" && node.props.html.trim() ? node.props.html : null;
  const text = String(node.props.text ?? "Başlıq");
  const tag = String(node.props.tag ?? "h2");
  const baseStyle: CSSProperties = {
    ...style,
    width: "100%",
    height: "100%",
    margin: 0,
    wordBreak: "break-word",
  };
  const inner = html ? { dangerouslySetInnerHTML: { __html: sanitizeRichHtml(html) } } : { children: text };
  if (tag === "h1") return <h1 style={baseStyle} {...inner} />;
  if (tag === "h3") return <h3 style={baseStyle} {...inner} />;
  if (tag === "h4") return <h4 style={baseStyle} {...inner} />;
  return <h2 style={baseStyle} {...inner} />;
}

function ButtonRenderer({ node, style, isEditor }: ElementRenderProps) {
  const label = String(node.props.label ?? "Düymə");
  return (
    <button
      type="button"
      onClick={(e) => {
        if (isEditor) e.preventDefault();
      }}
      style={{
        ...style,
        width: "100%",
        height: "100%",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        border: style.borderWidth ? undefined : "none",
        cursor: isEditor ? "inherit" : "pointer",
      }}
    >
      {label}
    </button>
  );
}

function ImageRenderer({ node, style }: ElementRenderProps) {
  const src = String(node.props.src ?? "");
  const alt = node.a11y?.alt ?? String(node.props.alt ?? node.name);
  if (!src) {
    return (
      <div
        style={{
          ...style,
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#F3F4F6",
          color: "#6B7280",
          fontSize: 12,
        }}
      >
        Image placeholder
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      style={{
        ...style,
        width: "100%",
        height: "100%",
        display: "block",
        objectFit: style.objectFit ?? "cover",
      }}
    />
  );
}

function ShapeRenderer({ style }: ElementRenderProps) {
  return <div style={{ ...style, width: "100%", height: "100%" }} />;
}

function LineRenderer({ style }: ElementRenderProps) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
      }}
    >
      <div
        style={{
          width: "100%",
          height: Math.max(1, Number(style.borderWidth ?? 2)),
          backgroundColor: style.backgroundColor ?? style.borderColor ?? "#111827",
          opacity: style.opacity ?? 1,
        }}
      />
    </div>
  );
}

function ContainerRenderer({ style, children }: ElementRenderProps) {
  return (
    <div
      style={{
        ...style,
        position: "relative",
        width: "100%",
        height: "100%",
      }}
    >
      {children}
    </div>
  );
}

function ProductGridRenderer({
  node,
  style,
  isEditor,
  products,
  currency,
  commerce,
}: ElementRenderProps) {
  const cols = Math.min(4, Math.max(1, Number(node.props.columns ?? 3)));
  const limit = Math.max(1, Number(node.props.limit ?? 6));
  const list = products.slice(0, limit);

  return (
    <div
      style={{
        ...style,
        width: "100%",
        height: "100%",
        display: "grid",
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gap: 16,
        overflow: "auto",
      }}
    >
      {list.length === 0 ? (
        <div
          style={{
            gridColumn: "1 / -1",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: "1px dashed rgba(128,128,128,0.35)",
            borderRadius: style.borderRadius ?? 12,
            fontSize: 13,
            opacity: 0.7,
          }}
        >
          Live ERP Products Grid (məhsullar avtomatik yüklənir)
        </div>
      ) : (
        list.map((p) => (
          <div
            key={p.id}
            onClick={() => {
              if (!isEditor) commerce?.openProduct(p);
            }}
            style={{
              border: "1px solid rgba(128,128,128,0.18)",
              borderRadius: style.borderRadius ?? 12,
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              backgroundColor: "rgba(128,128,128,0.03)",
              cursor: isEditor ? "inherit" : "pointer",
            }}
          >
            <div style={{ aspectRatio: "4 / 3", overflow: "hidden", backgroundColor: "#f3f4f6" }}>
              {p.images[0] ? (
                <img
                  src={p.images[0]}
                  alt={p.name}
                  draggable={false}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : null}
            </div>
            <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
              <strong style={{ fontSize: 14, lineHeight: 1.3 }}>{p.name}</strong>
              {p.description && (
                <span
                  style={{
                    fontSize: 12,
                    opacity: 0.68,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {p.description}
                </span>
              )}
              <div
                style={{
                  marginTop: "auto",
                  paddingTop: 6,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 700 }}>
                  {p.price.toFixed(2)} {currency}
                </span>
                <button
                  type="button"
                  disabled={!isEditor && p.available <= 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isEditor) commerce?.addToCart(p, 1);
                  }}
                  style={{
                    backgroundColor: "#111827",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: 999,
                    padding: "6px 12px",
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: isEditor ? "inherit" : "pointer",
                    opacity: !isEditor && p.available <= 0 ? 0.4 : 1,
                  }}
                >
                  {!isEditor && p.available <= 0 ? "Bitib" : "Səbətə at"}
                </button>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

function CartButtonRenderer({ node, style, isEditor, commerce }: ElementRenderProps) {
  const label = String(node.props.label ?? "Səbət");
  const count = commerce?.cartCount ?? 0;
  return (
    <button
      type="button"
      onClick={(e) => {
        if (isEditor) {
          e.preventDefault();
          return;
        }
        commerce?.openCart();
      }}
      style={{
        ...style,
        width: "100%",
        height: "100%",
        border: "none",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        cursor: isEditor ? "inherit" : "pointer",
      }}
    >
      <span>
        {label} ({count})
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Register built-in Phase 1 elements
// ---------------------------------------------------------------------------

registerElement({
  type: "heading",
  label: "Heading",
  category: "basic",
  icon: Heading,
  canHaveChildren: false,
  resizable: true,
  rotatable: true,
  defaults: {
    layout: {
      mode: "absolute",
      x: 80,
      y: 80,
      width: { value: 420, unit: "px" },
      height: { value: 64, unit: "px" },
      rotation: 0,
      zIndex: 10,
    },
    style: { fontSize: 36, fontWeight: 700, color: "#111827", lineHeight: 1.15 },
    props: { text: "Yeni Başlıq", tag: "h2" },
  },
  inspector: [
    { key: "text", label: "Mətn", target: "props", control: "textarea" },
    {
      key: "tag",
      label: "HTML Tag",
      target: "props",
      control: "select",
      options: [
        { label: "H1", value: "h1" },
        { label: "H2", value: "h2" },
        { label: "H3", value: "h3" },
        { label: "H4", value: "h4" },
      ],
    },
    { key: "fontSize", label: "Font Size", target: "style", control: "slider", min: 14, max: 96, unit: "px" },
    { key: "color", label: "Text Color", target: "style", control: "color" },
  ],
  Component: HeadingRenderer,
});

registerElement({
  type: "text",
  label: "Text Box",
  category: "basic",
  icon: Type,
  canHaveChildren: false,
  resizable: true,
  rotatable: true,
  defaults: {
    layout: {
      mode: "absolute",
      x: 80,
      y: 120,
      width: { value: 360, unit: "px" },
      height: { value: 72, unit: "px" },
      rotation: 0,
      zIndex: 10,
    },
    style: { fontSize: 16, fontWeight: 400, color: "#374151", lineHeight: 1.5 },
    props: { text: "Mətninizi bura yazın və istədiyiniz kimi formatlayın." },
  },
  inspector: [
    { key: "text", label: "Mətn", target: "props", control: "textarea" },
    { key: "fontSize", label: "Font Size", target: "style", control: "slider", min: 11, max: 64, unit: "px" },
    { key: "color", label: "Text Color", target: "style", control: "color" },
  ],
  Component: TextRenderer,
});

registerElement({
  type: "button",
  label: "Button",
  category: "basic",
  icon: MousePointerClick,
  canHaveChildren: false,
  resizable: true,
  rotatable: true,
  defaults: {
    layout: {
      mode: "absolute",
      x: 100,
      y: 140,
      width: { value: 180, unit: "px" },
      height: { value: 46, unit: "px" },
      rotation: 0,
      zIndex: 12,
    },
    style: {
      backgroundColor: "#111827",
      color: "#FFFFFF",
      fontSize: 14,
      fontWeight: 600,
      borderRadius: 10,
    },
    props: { label: "İndi Sifariş Et" },
  },
  inspector: [
    { key: "label", label: "Düymə mətni", target: "props", control: "text" },
    { key: "backgroundColor", label: "Fill Color", target: "style", control: "color" },
    { key: "color", label: "Text Color", target: "style", control: "color" },
    { key: "borderRadius", label: "Radius", target: "style", control: "slider", min: 0, max: 50, unit: "px" },
  ],
  Component: ButtonRenderer,
});

registerElement({
  type: "image",
  label: "Image",
  category: "basic",
  icon: ImageIcon,
  canHaveChildren: false,
  resizable: true,
  rotatable: true,
  defaults: {
    layout: {
      mode: "absolute",
      x: 120,
      y: 80,
      width: { value: 360, unit: "px" },
      height: { value: 240, unit: "px" },
      rotation: 0,
      zIndex: 8,
      aspectRatioLocked: true,
    },
    style: { borderRadius: 12, objectFit: "cover", overflow: "hidden" },
    props: {
      src: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?q=80&w=1000&auto=format&fit=crop",
      alt: "Store image",
    },
  },
  inspector: [
    { key: "src", label: "Image URL", target: "props", control: "image" },
    { key: "alt", label: "Alt text", target: "props", control: "text" },
    { key: "borderRadius", label: "Radius", target: "style", control: "slider", min: 0, max: 60, unit: "px" },
  ],
  Component: ImageRenderer,
});

registerElement({
  type: "shape",
  label: "Shape / Box",
  category: "basic",
  icon: Square,
  canHaveChildren: false,
  resizable: true,
  rotatable: true,
  defaults: {
    layout: {
      mode: "absolute",
      x: 140,
      y: 100,
      width: { value: 220, unit: "px" },
      height: { value: 140, unit: "px" },
      rotation: 0,
      zIndex: 5,
    },
    style: { backgroundColor: "#E5E7EB", borderRadius: 16, opacity: 1 },
    props: {},
  },
  inspector: [
    { key: "backgroundColor", label: "Fill Color", target: "style", control: "color" },
    { key: "borderRadius", label: "Radius", target: "style", control: "slider", min: 0, max: 120, unit: "px" },
  ],
  Component: ShapeRenderer,
});

registerElement({
  type: "line",
  label: "Divider Line",
  category: "basic",
  icon: Minus,
  canHaveChildren: false,
  resizable: true,
  rotatable: true,
  defaults: {
    layout: {
      mode: "absolute",
      x: 80,
      y: 160,
      width: { value: 400, unit: "px" },
      height: { value: 12, unit: "px" },
      rotation: 0,
      zIndex: 6,
    },
    style: { backgroundColor: "#D1D5DB", borderWidth: 2 },
    props: {},
  },
  inspector: [
    { key: "backgroundColor", label: "Line Color", target: "style", control: "color" },
    { key: "borderWidth", label: "Thickness", target: "style", control: "slider", min: 1, max: 12, unit: "px" },
  ],
  Component: LineRenderer,
});

registerElement({
  type: "container",
  label: "Container",
  category: "layout",
  icon: Box,
  canHaveChildren: true,
  resizable: true,
  rotatable: false,
  defaults: {
    layout: {
      mode: "absolute",
      x: 80,
      y: 80,
      width: { value: 480, unit: "px" },
      height: { value: 260, unit: "px" },
      rotation: 0,
      zIndex: 4,
    },
    style: {
      backgroundColor: "#F9FAFB",
      borderWidth: 1,
      borderStyle: "solid",
      borderColor: "#E5E7EB",
      borderRadius: 16,
    },
    props: {},
  },
  inspector: [
    { key: "backgroundColor", label: "Fill Color", target: "style", control: "color" },
    { key: "borderRadius", label: "Radius", target: "style", control: "slider", min: 0, max: 48, unit: "px" },
  ],
  Component: ContainerRenderer,
});

registerElement({
  type: "productGrid",
  label: "Product Grid",
  category: "store",
  icon: ShoppingBag,
  canHaveChildren: false,
  resizable: true,
  rotatable: false,
  defaults: {
    layout: {
      mode: "absolute",
      x: 48,
      y: 80,
      width: { value: 1184, unit: "px" },
      height: { value: 400, unit: "px" },
      rotation: 0,
      zIndex: 10,
    },
    style: { borderRadius: 12 },
    props: { columns: 3, limit: 6 },
  },
  inspector: [
    { key: "columns", label: "Columns", target: "props", control: "slider", min: 1, max: 4 },
    { key: "limit", label: "Max Products", target: "props", control: "slider", min: 1, max: 12 },
  ],
  Component: ProductGridRenderer,
});

registerElement({
  type: "cartButton",
  label: "Cart Button",
  category: "store",
  icon: ShoppingCart,
  canHaveChildren: false,
  resizable: true,
  rotatable: false,
  defaults: {
    layout: {
      mode: "absolute",
      x: 1080,
      y: 18,
      width: { value: 140, unit: "px" },
      height: { value: 40, unit: "px" },
      rotation: 0,
      zIndex: 15,
    },
    style: {
      backgroundColor: "#111827",
      color: "#FFFFFF",
      borderRadius: 999,
      fontSize: 13,
      fontWeight: 600,
    },
    props: { label: "Səbət" },
  },
  inspector: [
    { key: "label", label: "Label", target: "props", control: "text" },
    { key: "backgroundColor", label: "Fill Color", target: "style", control: "color" },
    { key: "color", label: "Text Color", target: "style", control: "color" },
  ],
  Component: CartButtonRenderer,
});
