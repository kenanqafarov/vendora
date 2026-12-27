import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as cheerio from "cheerio";
import { Liquid } from "liquidjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PUBLIC_TEMPLATES_ROOT = path.resolve(
  __dirname,
  "../../../../web/public/templates"
);

const liquid = new Liquid({ strictVariables: false, strictFilters: false });

export interface ThemeSectionSchema {
  id: string;
  type: string;
  label: string;
  visible: boolean;
  settings: Record<string, string | number | boolean>;
}

export interface ThemeSettingsSchema {
  colors: {
    primary: string;
    secondary: string;
    background: string;
    text: string;
  };
  typography: {
    headingFont: string;
    bodyFont: string;
  };
  borderRadius: string;
  logoUrl?: string;
  faviconUrl?: string;
  sections: ThemeSectionSchema[];
}

export interface StorefrontRenderContext {
  store: {
    id: string;
    name: string;
    slug: string;
    currency: string;
  };
  apiBaseUrl?: string;
  page: string;
  products: Array<{
    id: string;
    variant_id: string | null;
    name: string;
    slug: string;
    description: string | null;
    images: string[];
    price: number;
    available: number;
    category_name: string | null;
    variants?: Array<{
      id: string;
      name: string;
      sku: string;
      price: number;
      available: number;
    }>;
  }>;
  categories: Array<{ id: string; name: string; slug: string }>;
  settings: ThemeSettingsSchema;
  customCss?: string;
  editorMode?: boolean;
  miniPreview?: boolean;
}

/**
 * Generates the interactive iframe postMessage bridge script injected in Editor Mode:
 * - Clicking any [data-vendora-section] highlights it in blue and notifies the parent Right Inspector.
 * - Listens for `vendora:update-theme` postMessage from parent to hot-reload CSS variables,
 *   section visibility, section order, and text bindings instantaneously without full reload.
 */
function buildEditorBridgeScript(): string {
  return `<script id="vendora-editor-bridge">
(function () {
  var selectedId = null;

  function applyOutline() {
    var nodes = document.querySelectorAll('[data-vendora-section]');
    nodes.forEach(function (el) {
      var id = el.getAttribute('data-vendora-section');
      if (id === selectedId) {
        el.style.outline = '2px solid #005BD3';
        el.style.outlineOffset = '-2px';
        el.setAttribute('data-vendora-selected', 'true');
      } else {
        el.style.outline = '';
        el.style.outlineOffset = '';
        el.removeAttribute('data-vendora-selected');
      }
    });
  }

  document.addEventListener('click', function (e) {
    var target = e.target;
    if (!target || !target.closest) return;
    var sec = target.closest('[data-vendora-section]');
    if (sec) {
      e.preventDefault();
      e.stopPropagation();
      selectedId = sec.getAttribute('data-vendora-section');
      applyOutline();
      window.parent.postMessage({ type: 'vendora:section-selected', sectionId: selectedId }, '*');
    }
  }, true);

  window.addEventListener('message', function (event) {
    var msg = event.data;
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'vendora:select-section') {
      selectedId = msg.sectionId || null;
      applyOutline();
      if (selectedId) {
        var el = document.querySelector('[data-vendora-section="' + selectedId + '"]');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    if (msg.type === 'vendora:update-theme') {
      var s = msg.settings || {};
      var root = document.documentElement;
      if (s.colors) {
        if (s.colors.primary) root.style.setProperty('--vendora-primary', s.colors.primary);
        if (s.colors.secondary) root.style.setProperty('--vendora-secondary', s.colors.secondary);
        if (s.colors.background) root.style.setProperty('--vendora-bg', s.colors.background);
        if (s.colors.text) root.style.setProperty('--vendora-text', s.colors.text);
      }
      if (s.typography) {
        if (s.typography.headingFont) root.style.setProperty('--vendora-font-heading', s.typography.headingFont);
        if (s.typography.bodyFont) root.style.setProperty('--vendora-font-body', s.typography.bodyFont);
      }
      if (s.borderRadius) {
        root.style.setProperty('--vendora-radius', s.borderRadius);
      }

      var customCssEl = document.getElementById('vendora-custom-css');
      if (customCssEl && typeof msg.customCss === 'string') {
        customCssEl.textContent = msg.customCss;
      }

      // Live section visibility, ordering & field text updates
      if (Array.isArray(s.sections)) {
        var container = document.getElementById('vendora-sections-root');
        s.sections.forEach(function (sec) {
          var node = document.querySelector('[data-vendora-section="' + sec.id + '"]');
          if (!node) return;
          node.style.display = sec.visible === false ? 'none' : '';
          if (container && node.parentElement === container) {
            container.appendChild(node);
          }
          if (sec.settings) {
            Object.keys(sec.settings).forEach(function (k) {
              var val = sec.settings[k];
              var bound = node.querySelectorAll('[data-vendora-field="' + k + '"]');
              bound.forEach(function (el) {
                if (el.tagName === 'IMG' && typeof val === 'string' && val) {
                  el.setAttribute('src', val);
                } else if (typeof val === 'string' || typeof val === 'number') {
                  el.textContent = String(val);
                }
              });
            });
          }
        });
      }
    }
  });
})();
</script>`;
}

/**
 * Renders an ingested HTML/CSS template from disk with LiquidJS tenant data,
 * dynamic CSS variables, custom CSS, and optional Editor Mode postMessage bridge.
 */
export async function renderTemplateHtml(
  storagePath: string,
  ctx: StorefrontRenderContext
): Promise<string> {
  const cleanRel = storagePath.replace(/^\/+/, "");
  const indexHtmlPath = path.resolve(PUBLIC_TEMPLATES_ROOT, cleanRel, "index.html");

  let rawHtml = "";
  if (fs.existsSync(indexHtmlPath)) {
    rawHtml = fs.readFileSync(indexHtmlPath, "utf8");
  } else {
    rawHtml = buildFallbackTemplateHtml();
  }

  // Render Liquid variables ({{ store.name }}, {% for product in products %}, etc.)
  const sectionMap: Record<string, Record<string, unknown>> = {};
  for (const sec of ctx.settings.sections ?? []) {
    sectionMap[sec.id] = sec.settings ?? {};
    sectionMap[sec.type] = sec.settings ?? {};
  }

  let html = await liquid.parseAndRender(rawHtml, {
    store: ctx.store,
    apiBaseUrl: ctx.apiBaseUrl ?? "http://localhost:4000/api/v1",
    page: ctx.page,
    products: ctx.products,
    categories: ctx.categories,
    settings: ctx.settings,
    section: sectionMap,
  });

  // Inject CSS custom properties + section order/visibility + Editor Mode bridge via Cheerio
  const $ = cheerio.load(html);

  const c = ctx.settings.colors ?? {
    primary: "#121212",
    secondary: "#005BD3",
    background: "#FFFFFF",
    text: "#121212",
  };
  const typo = ctx.settings.typography ?? {
    headingFont: "Inter, sans-serif",
    bodyFont: "Inter, sans-serif",
  };
  const radius = ctx.settings.borderRadius ?? "12px";

  const injectedStyle = `<style id="vendora-theme-tokens">
  :root {
    --vendora-primary: ${c.primary};
    --vendora-secondary: ${c.secondary};
    --vendora-bg: ${c.background};
    --vendora-text: ${c.text};
    --vendora-font-heading: ${typo.headingFont};
    --vendora-font-body: ${typo.bodyFont};
    --vendora-radius: ${radius};
  }
  ${
    ctx.miniPreview
      ? `html, body { overflow: hidden !important; scrollbar-width: none; -ms-overflow-style: none; }
         html::-webkit-scrollbar, body::-webkit-scrollbar { display: none; width: 0; height: 0; }`
      : ""
  }
  body {
    background-color: var(--vendora-bg);
    color: var(--vendora-text);
    font-family: var(--vendora-font-body);
    margin: 0;
  }
  h1, h2, h3, h4 { font-family: var(--vendora-font-heading); }
  [data-vendora-section] { position: relative; transition: outline 0.15s ease; }
  ${
    ctx.editorMode
      ? `[data-vendora-section]:hover { outline: 2px dashed rgba(0, 91, 211, 0.55); outline-offset: -2px; cursor: pointer; }`
      : ""
  }
</style>
<style id="vendora-custom-css">${ctx.customCss ?? ""}</style>
<script id="vendora-storefront-data">
window.__VENDORA_STORE__ = ${JSON.stringify({
    store: ctx.store,
    apiBaseUrl: ctx.apiBaseUrl ?? "http://localhost:4000/api/v1",
    products: ctx.products,
    categories: ctx.categories,
  }).replace(/</g, "\\u003c")};
</script>`;

  $("head").append(injectedStyle);

  // Reorder & apply visibility for sections inside #vendora-sections-root
  const sectionsRoot = $("#vendora-sections-root");
  if (sectionsRoot.length && Array.isArray(ctx.settings.sections)) {
    for (const sec of ctx.settings.sections) {
      const node = $(`[data-vendora-section="${sec.id}"]`);
      if (!node.length) continue;
      if (sec.visible === false) {
        node.attr("style", `${node.attr("style") ?? ""};display:none;`);
      }
      sectionsRoot.append(node);
      if (sec.settings) {
        for (const [k, v] of Object.entries(sec.settings)) {
          const bound = node.find(`[data-vendora-field="${k}"]`);
          if (bound.length) {
            bound.each((_, el) => {
              if (el.tagName === "img" && typeof v === "string" && v) {
                $(el).attr("src", v);
              } else if (typeof v === "string" || typeof v === "number") {
                $(el).text(String(v));
              }
            });
          }
        }
      }
    }
  }

  if (ctx.editorMode) {
    $("body").append(buildEditorBridgeScript());
  }

  return $.html();
}

function buildFallbackTemplateHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /><title>{{ store.name }}</title></head>
<body>
  <div id="vendora-sections-root">
    <div data-vendora-section="announcement" style="background:var(--vendora-primary);color:#fff;padding:10px;text-align:center;font-size:12px;">
      <span data-vendora-field="text">Free express shipping across Baku · Live ERP Inventory</span>
    </div>
    <header data-vendora-section="header" style="display:flex;justify-content:space-between;align-items:center;padding:18px 32px;border-bottom:1px solid rgba(0,0,0,0.08);">
      <strong data-vendora-field="brandName" style="font-size:18px;">{{ store.name }}</strong>
      <nav style="display:flex;gap:20px;font-size:13px;"><span>Home</span><span>Catalog</span><span>About</span></nav>
    </header>
    <section data-vendora-section="hero" style="padding:72px 32px;text-align:center;">
      <h1 data-vendora-field="title" style="font-size:40px;margin:0 0 12px;">{{ store.name }}</h1>
      <p data-vendora-field="subtitle" style="opacity:0.75;max-width:560px;margin:0 auto 24px;">Modern storefront powered by Vendora ERP</p>
      <a data-vendora-field="ctaText" href="#products" style="display:inline-block;background:var(--vendora-primary);color:#fff;padding:12px 28px;border-radius:var(--vendora-radius);text-decoration:none;font-weight:600;">Shop Now</a>
    </section>
    <section id="products" data-vendora-section="featured_products" style="max-width:1120px;margin:0 auto;padding:48px 24px;">
      <h2 data-vendora-field="heading" style="font-size:24px;margin-bottom:24px;">Featured Products</h2>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:20px;">
        {% for p in products %}
          <div style="border:1px solid rgba(0,0,0,0.09);border-radius:var(--vendora-radius);padding:16px;">
            <div style="height:170px;background:rgba(0,0,0,0.04);border-radius:var(--vendora-radius);margin-bottom:12px;overflow:hidden;">
              {% if p.images.size > 0 %}<img src="{{ p.images[0] }}" style="width:100%;height:100%;object-fit:cover;" />{% endif %}
            </div>
            <div style="font-weight:600;margin-bottom:4px;">{{ p.name }}</div>
            <div style="font-weight:700;color:var(--vendora-secondary);">{{ p.price }} {{ store.currency }}</div>
          </div>
        {% endfor %}
      </div>
    </section>
    <footer data-vendora-section="footer" style="border-top:1px solid rgba(0,0,0,0.08);padding:32px;text-align:center;font-size:12px;opacity:0.65;">
      <span data-vendora-field="copyright">© 2026 {{ store.name }} · Powered by Vendora</span>
    </footer>
  </div>
</body>
</html>`;
}
