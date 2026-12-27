export type LayoutArchetype =
  | "editorial-fullbleed"
  | "bento-modern"
  | "warm-boutique"
  | "fresh-market"
  | "b2b-catalog"
  | "gallery-minimal";

export interface BespokeTemplateDef {
  slug: string;
  name: string;
  category: string;
  layout_style: string;
  color_scheme: string;
  archetype: LayoutArchetype;
  source_repo: string;
  license: string;
  primaryColor: string;
  secondaryColor: string;
  bgColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  headingFont: string;
  bodyFont: string;
  borderRadius: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCta: string;
  heroImage: string;
  secondaryImage: string;
  promoTitle: string;
  promoDesc: string;
  promoCta: string;
  stats: Array<{ value: string; label: string }>;
  features: Array<{ title: string; desc: string }>;
}

/**
 * Shared Zero-Flaw Interactive Commerce Runtime:
 * - Reads real tenant catalog & variants from window.__VENDORA_STORE__
 * - Live search + category filtering
 * - Multi-variant Product Detail Modal (PDP) with image thumbnails, stock badge, qty selector
 * - Slide-over Cart Drawer with real Checkout Form -> POST /api/v1/storefront/:slug/orders
 * - Real ACID order creation that immediately appears in Vendora Admin /orders!
 */
function buildCommerceRuntime(t: BespokeTemplateDef): string {
  return `
  <!-- Interactive Slide-Over Cart & Real ERP Checkout Drawer -->
  <div id="v-cart-overlay" class="v-overlay" onclick="vCloseCart()"></div>
  <aside id="v-cart-drawer" class="v-drawer" aria-label="Shopping Cart">
    <div class="v-drawer-head">
      <div>
        <h3 style="font-size:17px;font-weight:700;margin:0;">Səbətiniz</h3>
        <span id="v-cart-sub" style="font-size:12px;opacity:0.65;">Real-time anbar stoku</span>
      </div>
      <button type="button" class="v-icon-btn" onclick="vCloseCart()" aria-label="Close">✕</button>
    </div>

    <div id="v-cart-body" class="v-drawer-body"></div>

    <div id="v-cart-foot" class="v-drawer-foot">
      <div class="v-total-row">
        <span>Cəmi məbləğ</span>
        <strong id="v-cart-total" style="color:var(--vendora-primary,${t.primaryColor});">0.00 AZN</strong>
      </div>
      <form id="v-checkout-form" onsubmit="vSubmitOrder(event)" class="v-checkout-form">
        <input id="v-co-name" type="text" required placeholder="Ad və Soyad *" class="v-input" />
        <input id="v-co-phone" type="tel" required placeholder="Telefon (+99450...) *" class="v-input" />
        <input id="v-co-addr" type="text" placeholder="Çatdırılma ünvanı" class="v-input" />
        <select id="v-co-pay" class="v-input">
          <option value="cash">Nağd ödəniş (Qapıda)</option>
          <option value="card">Kartla ödəniş</option>
        </select>
        <div id="v-co-err" style="display:none;color:#ef4444;font-size:12px;font-weight:500;"></div>
        <button id="v-co-submit" type="submit" class="v-btn-primary" style="width:100%;justify-content:center;">
          Sifarişi Təsdiqlə
        </button>
      </form>
    </div>
  </aside>

  <!-- Interactive Product Detail Modal (PDP) -->
  <div id="v-pdp-overlay" class="v-modal-overlay" onclick="vClosePdp(event)">
    <div class="v-modal" onclick="event.stopPropagation()">
      <button type="button" class="v-icon-btn v-modal-close" onclick="vClosePdp()">✕</button>
      <div class="v-pdp-grid">
        <div>
          <div class="v-pdp-main-img"><img id="v-pdp-img" src="" alt="" /></div>
          <div id="v-pdp-thumbs" class="v-pdp-thumbs"></div>
        </div>
        <div class="v-pdp-info">
          <span id="v-pdp-cat" class="v-pdp-cat"></span>
          <h2 id="v-pdp-title" class="v-pdp-title"></h2>
          <div class="v-pdp-price-row">
            <strong id="v-pdp-price" class="v-pdp-price"></strong>
            <span id="v-pdp-stock" class="v-pdp-stock"></span>
          </div>
          <div id="v-pdp-variants" class="v-pdp-variants"></div>
          <p id="v-pdp-desc" class="v-pdp-desc"></p>
          <div class="v-pdp-buy-row">
            <div class="v-qty-box">
              <button type="button" onclick="vPdpQty(-1)">−</button>
              <span id="v-pdp-qty">1</span>
              <button type="button" onclick="vPdpQty(1)">+</button>
            </div>
            <button id="v-pdp-add" type="button" class="v-btn-primary" style="flex:1;justify-content:center;" onclick="vAddFromPdp()">
              Səbətə Əlavə Et
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Toast Notification -->
  <div id="v-toast" class="v-toast"></div>

  <style>
    .v-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.55); backdrop-filter:blur(4px); z-index:9990; display:none; }
    .v-overlay.open { display:block; }
    .v-drawer { position:fixed; top:0; right:0; bottom:0; width:100%; max-width:420px; background:${t.bgColor}; color:${t.textColor}; z-index:9995; display:flex; flex-direction:column; transform:translateX(100%); transition:transform .28s cubic-bezier(.16,1,.3,1); border-left:1px solid rgba(128,128,128,0.2); box-shadow:-12px 0 40px rgba(0,0,0,0.3); }
    .v-drawer.open { transform:translateX(0); }
    .v-drawer-head { padding:18px 22px; border-bottom:1px solid rgba(128,128,128,0.16); display:flex; align-items:center; justify-content:space-between; }
    .v-drawer-body { flex:1; overflow-y:auto; padding:18px 22px; display:flex; flex-direction:column; gap:14px; }
    .v-drawer-foot { padding:18px 22px; border-top:1px solid rgba(128,128,128,0.16); background:rgba(128,128,128,0.04); }
    .v-icon-btn { width:32px; height:32px; border-radius:999px; border:1px solid rgba(128,128,128,0.25); background:transparent; color:inherit; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; font-size:14px; }
    .v-total-row { display:flex; justify-content:space-between; align-items:center; font-size:15px; margin-bottom:14px; }
    .v-checkout-form { display:flex; flex-direction:column; gap:8px; }
    .v-input { width:100%; height:38px; padding:0 12px; border-radius:var(--vendora-radius,${t.borderRadius}); border:1px solid rgba(128,128,128,0.28); background:${t.surfaceColor}; color:${t.textColor}; font-size:13px; font-family:inherit; outline:none; }
    .v-input:focus { border-color:var(--vendora-primary,${t.primaryColor}); }
    .v-cart-row { display:flex; gap:12px; align-items:center; padding-bottom:12px; border-bottom:1px solid rgba(128,128,128,0.12); }
    .v-cart-row img { width:56px; height:56px; object-fit:cover; border-radius:var(--vendora-radius,${t.borderRadius}); flex-shrink:0; }
    .v-qty-box { display:inline-flex; align-items:center; border:1px solid rgba(128,128,128,0.28); border-radius:var(--vendora-radius,${t.borderRadius}); overflow:hidden; }
    .v-qty-box button { width:30px; height:32px; background:transparent; border:none; color:inherit; cursor:pointer; font-size:15px; font-weight:600; }
    .v-qty-box span { min-width:28px; text-align:center; font-size:13px; font-weight:600; }
    .v-modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.62); backdrop-filter:blur(6px); z-index:9996; display:none; align-items:center; justify-content:center; padding:20px; }
    .v-modal-overlay.open { display:flex; }
    .v-modal { position:relative; width:100%; max-width:860px; max-height:90vh; overflow-y:auto; background:${t.bgColor}; color:${t.textColor}; border-radius:calc(var(--vendora-radius,${t.borderRadius}) + 4px); border:1px solid rgba(128,128,128,0.22); box-shadow:0 28px 70px rgba(0,0,0,0.45); padding:32px; }
    .v-modal-close { position:absolute; top:16px; right:16px; }
    .v-pdp-grid { display:grid; grid-template-columns:1fr 1fr; gap:32px; align-items:start; }
    .v-pdp-main-img { aspect-ratio:1/1; border-radius:var(--vendora-radius,${t.borderRadius}); overflow:hidden; background:rgba(128,128,128,0.08); }
    .v-pdp-main-img img { width:100%; height:100%; object-fit:cover; }
    .v-pdp-thumbs { display:flex; gap:8px; margin-top:10px; overflow-x:auto; }
    .v-pdp-thumbs img { width:56px; height:56px; object-fit:cover; border-radius:8px; cursor:pointer; border:2px solid transparent; opacity:0.7; }
    .v-pdp-thumbs img.active { border-color:var(--vendora-primary,${t.primaryColor}); opacity:1; }
    .v-pdp-cat { font-size:11px; text-transform:uppercase; letter-spacing:0.08em; opacity:0.6; font-weight:700; }
    .v-pdp-title { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:28px; margin:6px 0 12px; line-height:1.15; }
    .v-pdp-price-row { display:flex; align-items:baseline; gap:12px; margin-bottom:16px; }
    .v-pdp-price { font-size:24px; color:var(--vendora-primary,${t.primaryColor}); }
    .v-pdp-stock { font-size:12px; opacity:0.7; }
    .v-pdp-variants { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:16px; }
    .v-var-pill { padding:6px 12px; font-size:12px; font-weight:600; border-radius:999px; border:1px solid rgba(128,128,128,0.3); background:transparent; color:inherit; cursor:pointer; }
    .v-var-pill.active { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border-color:transparent; }
    .v-pdp-desc { font-size:14px; line-height:1.65; opacity:0.8; margin-bottom:22px; white-space:pre-line; }
    .v-pdp-buy-row { display:flex; gap:12px; align-items:center; }
    .v-toast { position:fixed; bottom:24px; left:50%; transform:translateX(-50%) translateY(20px); background:#111827; color:#fff; padding:10px 18px; border-radius:999px; font-size:13px; font-weight:600; opacity:0; pointer-events:none; transition:all .22s ease; z-index:10010; box-shadow:0 12px 30px rgba(0,0,0,0.3); }
    .v-toast.show { opacity:1; transform:translateX(-50%) translateY(0); }
    .v-order-ok { padding:24px 16px; text-align:center; border:1px solid rgba(16,185,129,0.35); background:rgba(16,185,129,0.08); border-radius:12px; }
    @media (max-width:768px) { .v-pdp-grid { grid-template-columns:1fr; } .v-modal { padding:20px; } }
  </style>

  <script>
  (function(){
    var FALLBACK_IMG = ${JSON.stringify(t.heroImage)};
    var STORE_DATA = window.__VENDORA_STORE__ || { store:{ slug:"", currency:"AZN", name:"" }, apiBaseUrl:"http://localhost:4000/api/v1", products:[], categories:[] };
    var CURRENCY = (STORE_DATA.store && STORE_DATA.store.currency) || "AZN";
    var CART = [];
    var ACTIVE_CAT = "all";
    var SEARCH_Q = "";
    var PDP_PROD = null;
    var PDP_VAR = null;
    var PDP_QTY = 1;

    function showToast(msg) {
      var el = document.getElementById("v-toast");
      if (!el) return;
      el.textContent = msg;
      el.classList.add("show");
      clearTimeout(window.__vToastT);
      window.__vToastT = setTimeout(function(){ el.classList.remove("show"); }, 2600);
    }

    function getProducts() {
      return Array.isArray(STORE_DATA.products) ? STORE_DATA.products : [];
    }

    window.vFilterCategory = function(catName, btnEl) {
      ACTIVE_CAT = catName || "all";
      document.querySelectorAll("[data-v-cat-btn]").forEach(function(b){
        b.classList.toggle("active", b.getAttribute("data-v-cat-btn") === ACTIVE_CAT);
      });
      applyFilters();
    };

    window.vSearchProducts = function(val) {
      SEARCH_Q = String(val || "").toLowerCase().trim();
      applyFilters();
    };

    function applyFilters() {
      document.querySelectorAll("[data-v-product-card]").forEach(function(card){
        var cat = (card.getAttribute("data-v-cat") || "").toLowerCase();
        var title = (card.getAttribute("data-v-title") || "").toLowerCase();
        var okCat = ACTIVE_CAT === "all" || cat === ACTIVE_CAT.toLowerCase();
        var okSearch = !SEARCH_Q || title.indexOf(SEARCH_Q) !== -1 || cat.indexOf(SEARCH_Q) !== -1;
        card.style.display = (okCat && okSearch) ? "" : "none";
      });
    }

    window.vOpenPdpById = function(prodId) {
      var prod = getProducts().find(function(p){ return String(p.id) === String(prodId); });
      if (!prod) return;
      PDP_PROD = prod;
      var vars = Array.isArray(prod.variants) && prod.variants.length ? prod.variants : [{
        id: prod.variant_id || prod.id,
        name: "Standart",
        price: Number(prod.price || 0),
        available: Number(prod.available || 0)
      }];
      PDP_VAR = vars[0];
      PDP_QTY = 1;
      renderPdp();
      document.getElementById("v-pdp-overlay").classList.add("open");
    };

    function renderPdp() {
      if (!PDP_PROD || !PDP_VAR) return;
      var imgs = (Array.isArray(PDP_PROD.images) && PDP_PROD.images.length) ? PDP_PROD.images : [FALLBACK_IMG];
      document.getElementById("v-pdp-img").src = imgs[0];
      var thumbs = document.getElementById("v-pdp-thumbs");
      thumbs.innerHTML = "";
      if (imgs.length > 1) {
        imgs.forEach(function(url, idx){
          var im = document.createElement("img");
          im.src = url;
          if (idx === 0) im.className = "active";
          im.onclick = function(){
            document.getElementById("v-pdp-img").src = url;
            thumbs.querySelectorAll("img").forEach(function(x){ x.classList.remove("active"); });
            im.classList.add("active");
          };
          thumbs.appendChild(im);
        });
      }
      document.getElementById("v-pdp-cat").textContent = PDP_PROD.category_name || (STORE_DATA.store && STORE_DATA.store.name) || "";
      document.getElementById("v-pdp-title").textContent = PDP_PROD.name;
      document.getElementById("v-pdp-price").textContent = Number(PDP_VAR.price).toFixed(2) + " " + CURRENCY;
      document.getElementById("v-pdp-stock").textContent = PDP_VAR.available > 0 ? ("Anbarda: " + PDP_VAR.available) : "Stokda yoxdur";
      document.getElementById("v-pdp-desc").textContent = PDP_PROD.description || "Orijinal məhsul, anbardan birbaşa çatdırılma və zəmanət.";
      document.getElementById("v-pdp-qty").textContent = String(PDP_QTY);

      var varBox = document.getElementById("v-pdp-variants");
      varBox.innerHTML = "";
      var vars = Array.isArray(PDP_PROD.variants) ? PDP_PROD.variants : [];
      if (vars.length > 1) {
        vars.forEach(function(v){
          var b = document.createElement("button");
          b.type = "button";
          b.className = "v-var-pill" + (v.id === PDP_VAR.id ? " active" : "");
          b.textContent = v.name + " · " + Number(v.price).toFixed(2) + " " + CURRENCY;
          b.onclick = function(){ PDP_VAR = v; renderPdp(); };
          varBox.appendChild(b);
        });
      }
      var addBtn = document.getElementById("v-pdp-add");
      addBtn.disabled = PDP_VAR.available <= 0;
      addBtn.textContent = PDP_VAR.available > 0 ? "Səbətə Əlavə Et" : "Stok Bitib";
    }

    window.vClosePdp = function(e) {
      if (e && e.target && e.target.id !== "v-pdp-overlay") return;
      document.getElementById("v-pdp-overlay").classList.remove("open");
    };

    window.vPdpQty = function(d) {
      var maxA = PDP_VAR && PDP_VAR.available > 0 ? PDP_VAR.available : 99;
      PDP_QTY = Math.min(maxA, Math.max(1, PDP_QTY + d));
      document.getElementById("v-pdp-qty").textContent = String(PDP_QTY);
    };

    window.vAddFromPdp = function() {
      if (!PDP_PROD || !PDP_VAR) return;
      var img = (Array.isArray(PDP_PROD.images) && PDP_PROD.images[0]) || FALLBACK_IMG;
      addItemToCart({
        variantId: PDP_VAR.id,
        name: PDP_PROD.name,
        variantName: PDP_VAR.name || "Standart",
        price: Number(PDP_VAR.price || 0),
        image: img,
        maxAvail: Math.max(1, Number(PDP_VAR.available || 99))
      }, PDP_QTY);
      document.getElementById("v-pdp-overlay").classList.remove("open");
    };

    window.vQuickAdd = function(prodId, ev) {
      if (ev) ev.stopPropagation();
      var prod = getProducts().find(function(p){ return String(p.id) === String(prodId); });
      if (!prod) return;
      var v = (Array.isArray(prod.variants) && prod.variants[0]) || { id: prod.variant_id || prod.id, name:"Standart", price: prod.price, available: prod.available };
      if (v.available <= 0) { showToast("Bu məhsul stokda yoxdur"); return; }
      var img = (Array.isArray(prod.images) && prod.images[0]) || FALLBACK_IMG;
      addItemToCart({
        variantId: v.id,
        name: prod.name,
        variantName: v.name || "Standart",
        price: Number(v.price || 0),
        image: img,
        maxAvail: Math.max(1, Number(v.available || 99))
      }, 1);
    };

    function addItemToCart(item, qty) {
      var ex = CART.find(function(c){ return c.variantId === item.variantId; });
      if (ex) {
        ex.qty = Math.min(item.maxAvail, ex.qty + qty);
      } else {
        CART.push({ variantId: item.variantId, name: item.name, variantName: item.variantName, price: item.price, image: item.image, qty: qty, maxAvail: item.maxAvail });
      }
      renderCart();
      window.vOpenCart();
      showToast(item.name + " səbətə əlavə edildi");
    }

    function renderCart() {
      var body = document.getElementById("v-cart-body");
      var foot = document.getElementById("v-cart-foot");
      var badgeEls = document.querySelectorAll("[data-v-cart-count]");
      var count = 0, total = 0;
      CART.forEach(function(i){ count += i.qty; total += i.price * i.qty; });
      badgeEls.forEach(function(b){ b.textContent = String(count); });
      document.getElementById("v-cart-total").textContent = total.toFixed(2) + " " + CURRENCY;

      if (!CART.length) {
        body.innerHTML = '<div style="text-align:center;padding:48px 16px;opacity:0.6;font-size:14px;">Səbətiniz boşdur. Kataloqdan məhsul əlavə edin.</div>';
        foot.style.display = "none";
        return;
      }
      foot.style.display = "";
      body.innerHTML = "";
      CART.forEach(function(item, idx){
        var row = document.createElement("div");
        row.className = "v-cart-row";
        row.innerHTML =
          '<img src="' + item.image + '" alt="" />' +
          '<div style="flex:1;min-width:0;">' +
            '<div style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + item.name + '</div>' +
            '<div style="font-size:11px;opacity:0.65;">' + item.variantName + ' · ' + item.price.toFixed(2) + ' ' + CURRENCY + '</div>' +
            '<div style="display:flex;align-items:center;gap:10px;margin-top:6px;">' +
              '<div class="v-qty-box">' +
                '<button type="button" onclick="vCartDelta(' + idx + ',-1)">−</button>' +
                '<span>' + item.qty + '</span>' +
                '<button type="button" onclick="vCartDelta(' + idx + ',1)">+</button>' +
              '</div>' +
              '<button type="button" onclick="vCartRemove(' + idx + ')" style="background:none;border:none;color:#ef4444;font-size:11px;cursor:pointer;">Sil</button>' +
            '</div>' +
          '</div>' +
          '<strong style="font-size:13px;">' + (item.price * item.qty).toFixed(2) + ' ' + CURRENCY + '</strong>';
        body.appendChild(row);
      });
    }

    window.vCartDelta = function(idx, delta) {
      if (!CART[idx]) return;
      CART[idx].qty = Math.min(CART[idx].maxAvail, CART[idx].qty + delta);
      if (CART[idx].qty <= 0) CART.splice(idx, 1);
      renderCart();
    };
    window.vCartRemove = function(idx) { CART.splice(idx, 1); renderCart(); };
    window.vOpenCart = function() {
      renderCart();
      document.getElementById("v-cart-overlay").classList.add("open");
      document.getElementById("v-cart-drawer").classList.add("open");
    };
    window.vCloseCart = function() {
      document.getElementById("v-cart-overlay").classList.remove("open");
      document.getElementById("v-cart-drawer").classList.remove("open");
    };

    // REAL ACID CHECKOUT -> POST /api/v1/storefront/:slug/orders -> lands in Admin /orders!
    window.vSubmitOrder = async function(e) {
      e.preventDefault();
      if (!CART.length) return;
      var slug = STORE_DATA.store && STORE_DATA.store.slug;
      var errEl = document.getElementById("v-co-err");
      var btn = document.getElementById("v-co-submit");
      errEl.style.display = "none";

      if (!slug) {
        errEl.textContent = "Mağaza slug tapılmadı.";
        errEl.style.display = "block";
        return;
      }

      var fullName = document.getElementById("v-co-name").value.trim();
      var phone = document.getElementById("v-co-phone").value.trim();
      var address = document.getElementById("v-co-addr").value.trim();
      var paymentMethod = document.getElementById("v-co-pay").value;

      btn.disabled = true;
      btn.textContent = "Sifariş göndərilir...";
      try {
        var res = await fetch(STORE_DATA.apiBaseUrl + "/storefront/" + encodeURIComponent(slug) + "/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentMethod: paymentMethod,
            customerSnapshot: { fullName: fullName, phone: phone, address: address || null },
            items: CART.map(function(i){ return { variantId: i.variantId, quantity: i.qty }; })
          })
        });
        var json = await res.json();
        if (!res.ok) {
          throw new Error((json && json.error && json.error.message) || "Sifariş yaradıla bilmədi");
        }
        var d = json.data || {};
        CART = [];
        document.getElementById("v-checkout-form").reset();
        var body = document.getElementById("v-cart-body");
        document.getElementById("v-cart-foot").style.display = "none";
        document.querySelectorAll("[data-v-cart-count]").forEach(function(b){ b.textContent = "0"; });
        body.innerHTML =
          '<div class="v-order-ok">' +
            '<div style="font-size:28px;margin-bottom:8px;">✓</div>' +
            '<h4 style="font-size:17px;font-weight:700;margin:0 0 6px;">Sifarişiniz təsdiqləndi</h4>' +
            '<p style="font-size:13px;opacity:0.85;margin:0 0 8px;">Sifariş №: <strong>' + (d.orderNumber || "") + '</strong></p>' +
            '<p style="font-size:14px;font-weight:700;margin:0 0 14px;">Məbləğ: ' + Number(d.totalAmount || 0).toFixed(2) + ' ' + (d.currency || CURRENCY) + '</p>' +
            '<p style="font-size:12px;opacity:0.7;margin:0;">Sifariş dərhal Vendora Admin → Orders bölməsinə düşdü.</p>' +
          '</div>';
        showToast("Sifariş qeydə alındı: " + (d.orderNumber || ""));
      } catch (err) {
        errEl.textContent = err && err.message ? err.message : "Xəta baş verdi";
        errEl.style.display = "block";
      } finally {
        btn.disabled = false;
        btn.textContent = "Sifarişi Təsdiqlə";
      }
    };
  })();
  </script>`;
}

/**
 * Generates genuinely distinct HTML+CSS architecture per archetype so no two sectors look like clones.
 */
export function renderBespokeTemplate(t: BespokeTemplateDef): string {
  const fontsLink = `<link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Cormorant+Garamond:ital,wght@0,600;0,700;1,500&family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=Nunito:wght@600;700;800&family=Outfit:wght@500;600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@500;600;700&family=Quicksand:wght@600;700&family=Space+Grotesk:wght@500;600;700&family=Teko:wght@600;700&display=swap" rel="stylesheet">`;

  const productsLiquidCards = (cardStyle: "portrait" | "bento" | "boutique" | "market" | "b2b" | "swiss") => `
    {% if products.size > 0 %}
      {% for item in products %}
        <article
          data-v-product-card
          data-v-cat="{{ item.category_name | default: 'All' | escape }}"
          data-v-title="{{ item.name | escape }}"
          onclick="vOpenPdpById('{{ item.id }}')"
          class="p-card p-card-${cardStyle}"
        >
          <div class="p-thumb">
            {% if item.images.size > 0 %}
              <img src="{{ item.images[0] }}" alt="{{ item.name | escape }}" loading="lazy" />
            {% else %}
              <img src="${t.heroImage}" alt="{{ item.name | escape }}" loading="lazy" />
            {% endif %}
            {% if item.available > 0 %}
              <span class="p-stock-tag">Stok: {{ item.available }}</span>
            {% else %}
              <span class="p-stock-tag out">Bitib</span>
            {% endif %}
          </div>
          <div class="p-body">
            <div class="p-meta">{{ item.category_name | default: "${t.category}" }}</div>
            <h3 class="p-title">{{ item.name }}</h3>
            <p class="p-desc">{{ item.description | default: "Anbardan birbaşa real-time stok zəmanəti ilə." }}</p>
            <div class="p-foot">
              <strong class="p-price">{{ item.price }} {{ store.currency | default: "AZN" }}</strong>
              <button type="button" class="p-add-btn" onclick="vQuickAdd('{{ item.id }}', event)">Səbətə at</button>
            </div>
          </div>
        </article>
      {% endfor %}
    {% else %}
      <div style="grid-column:1/-1;text-align:center;padding:48px 20px;border:1px dashed rgba(128,128,128,0.3);border-radius:16px;opacity:0.75;">
        Hazırda bu mağazada dərc olunmuş məhsul yoxdur. Admin → Products bölməsindən əlavə etdikləriniz avtomatik bura düşəcək.
      </div>
    {% endif %}`;

  const categoryPillsLiquid = `
    <div class="cat-bar">
      <button type="button" data-v-cat-btn="all" class="cat-pill active" onclick="vFilterCategory('all', this)">Hamısı</button>
      {% for c in categories %}
        <button type="button" data-v-cat-btn="{{ c.name | escape }}" class="cat-pill" onclick="vFilterCategory('{{ c.name | escape }}', this)">{{ c.name }}</button>
      {% endfor %}
    </div>`;

  // 1. EDITORIAL FULL-BLEED (Luxury Fashion, Jewelry, Fragrance, Eyewear)
  if (t.archetype === "editorial-fullbleed") {
    return `<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>{{ store.name | default: "${t.name}" }}</title>
  ${fontsLink}
  <style>
    * { box-sizing:border-box; margin:0; padding:0; }
    body { background:var(--vendora-bg,${t.bgColor}); color:var(--vendora-text,${t.textColor}); font-family:var(--vendora-font-body,${t.bodyFont}); -webkit-font-smoothing:antialiased; }
    a { color:inherit; text-decoration:none; }
    .wrap { max-width:1280px; margin:0 auto; padding:0 28px; }
    .ed-top { background:var(--vendora-primary,${t.primaryColor}); color:#fff; text-align:center; padding:8px; font-size:11px; letter-spacing:0.16em; text-transform:uppercase; font-weight:600; }
    .ed-nav { position:sticky; top:0; z-index:50; background:${t.bgColor}e8; backdrop-filter:blur(14px); border-bottom:1px solid rgba(128,128,128,0.16); }
    .ed-nav-in { height:74px; display:grid; grid-template-columns:1fr auto 1fr; align-items:center; }
    .ed-links { display:flex; gap:24px; font-size:12px; letter-spacing:0.12em; text-transform:uppercase; opacity:0.8; }
    .ed-brand { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:24px; letter-spacing:0.08em; text-transform:uppercase; font-weight:700; text-align:center; }
    .ed-right { display:flex; justify-content:flex-end; align-items:center; gap:14px; }
    .v-btn-primary { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border:none; padding:12px 26px; font-size:12px; letter-spacing:0.12em; text-transform:uppercase; font-weight:600; cursor:pointer; border-radius:var(--vendora-radius,${t.borderRadius}); display:inline-flex; align-items:center; gap:8px; }
    .ed-hero { position:relative; min-height:78vh; display:flex; align-items:flex-end; padding:64px 0; overflow:hidden; }
    .ed-hero-bg { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; filter:brightness(0.45); }
    .ed-hero-grad { position:absolute; inset:0; background:linear-gradient(180deg, rgba(0,0,0,0.15) 0%, ${t.bgColor} 98%); }
    .ed-hero-content { position:relative; z-index:2; max-width:740px; }
    .ed-kicker { font-size:11px; letter-spacing:0.22em; text-transform:uppercase; color:var(--vendora-primary,${t.primaryColor}); font-weight:700; margin-bottom:14px; }
    .ed-h1 { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:clamp(40px,6vw,74px); line-height:1.02; font-weight:600; margin-bottom:18px; color:#fff; }
    .ed-sub { font-size:16px; line-height:1.65; color:rgba(255,255,255,0.82); max-width:540px; margin-bottom:28px; }
    .ed-sec { padding:76px 0; }
    .ed-sec-head { display:flex; justify-content:space-between; align-items:flex-end; flex-wrap:wrap; gap:16px; margin-bottom:36px; border-bottom:1px solid rgba(128,128,128,0.16); padding-bottom:18px; }
    .ed-h2 { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:34px; font-weight:600; }
    .cat-bar { display:flex; flex-wrap:wrap; gap:8px; }
    .cat-pill { padding:7px 16px; border-radius:999px; border:1px solid rgba(128,128,128,0.28); background:transparent; color:inherit; font-size:12px; cursor:pointer; }
    .cat-pill.active { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border-color:transparent; }
    .p-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(270px,1fr)); gap:28px; }
    .p-card { cursor:pointer; display:flex; flex-direction:column; transition:transform .25s ease; }
    .p-card:hover { transform:translateY(-4px); }
    .p-thumb { position:relative; aspect-ratio:3/4; overflow:hidden; border-radius:var(--vendora-radius,${t.borderRadius}); background:${t.surfaceColor}; margin-bottom:14px; }
    .p-thumb img { width:100%; height:100%; object-fit:cover; transition:transform .5s ease; }
    .p-card:hover .p-thumb img { transform:scale(1.06); }
    .p-stock-tag { position:absolute; top:12px; left:12px; background:rgba(0,0,0,0.68); color:#fff; padding:4px 10px; font-size:10px; letter-spacing:0.08em; text-transform:uppercase; }
    .p-meta { font-size:10px; letter-spacing:0.14em; text-transform:uppercase; opacity:0.55; margin-bottom:4px; }
    .p-title { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:19px; margin-bottom:6px; }
    .p-desc { font-size:13px; opacity:0.68; margin-bottom:12px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
    .p-foot { display:flex; justify-content:space-between; align-items:center; margin-top:auto; padding-top:10px; border-top:1px solid rgba(128,128,128,0.16); }
    .p-price { font-size:16px; color:var(--vendora-primary,${t.primaryColor}); }
    .p-add-btn { background:transparent; color:inherit; border:1px solid currentColor; padding:7px 14px; font-size:11px; letter-spacing:0.1em; text-transform:uppercase; cursor:pointer; border-radius:var(--vendora-radius,${t.borderRadius}); }
    .p-add-btn:hover { background:var(--vendora-primary,${t.primaryColor}); border-color:transparent; color:#fff; }
    .ed-story { display:grid; grid-template-columns:1fr 1fr; gap:48px; align-items:center; padding:64px 0; border-top:1px solid rgba(128,128,128,0.16); }
    .ed-story img { width:100%; aspect-ratio:4/3; object-fit:cover; border-radius:var(--vendora-radius,${t.borderRadius}); }
    .ed-footer { border-top:1px solid rgba(128,128,128,0.16); padding:36px 0; text-align:center; font-size:12px; letter-spacing:0.08em; opacity:0.6; }
    @media (max-width:860px) { .ed-links { display:none; } .ed-nav-in { grid-template-columns:1fr auto; } .ed-brand { text-align:left; } .ed-story { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <div data-vendora-section="announcement" class="ed-top"><span data-vendora-field="text">{{ section.announcement.text | default: "${t.heroBadge}" }}</span></div>
  <header data-vendora-section="header" class="ed-nav">
    <div class="wrap ed-nav-in">
      <nav class="ed-links"><a href="#catalog">Kolleksiya</a><a href="#story">Atelier</a><a href="#footer">Əlaqə</a></nav>
      <a href="#top" class="ed-brand" data-vendora-field="storeName">{{ store.name | default: "${t.name}" }}</a>
      <div class="ed-right">
        <button type="button" class="v-btn-primary" onclick="vOpenCart()">Səbət (<span data-v-cart-count>0</span>)</button>
      </div>
    </div>
  </header>
  <div id="vendora-sections-root">
    <section data-vendora-section="hero" class="ed-hero">
      <img src="${t.heroImage}" alt="${t.name}" class="ed-hero-bg" data-vendora-field="imageUrl" />
      <div class="ed-hero-grad"></div>
      <div class="wrap ed-hero-content">
        <div class="ed-kicker" data-vendora-field="badge">{{ section.hero.badge | default: "${t.heroBadge}" }}</div>
        <h1 class="ed-h1" data-vendora-field="title">{{ section.hero.title | default: "${t.heroTitle}" }}</h1>
        <p class="ed-sub" data-vendora-field="subtitle">{{ section.hero.subtitle | default: "${t.heroSubtitle}" }}</p>
        <a href="#catalog" class="v-btn-primary" data-vendora-field="ctaText">{{ section.hero.ctaText | default: "${t.heroCta}" }}</a>
      </div>
    </section>

    <section id="catalog" data-vendora-section="featured_products" class="ed-sec">
      <div class="wrap">
        <div class="ed-sec-head">
          <div>
            <div class="ed-kicker">${t.category}</div>
            <h2 class="ed-h2" data-vendora-field="heading">{{ section.featured_products.heading | default: "Seçilmiş Kolleksiya" }}</h2>
          </div>
          ${categoryPillsLiquid}
        </div>
        <div class="p-grid">${productsLiquidCards("portrait")}</div>
      </div>
    </section>

    <section id="story" data-vendora-section="promo" class="wrap ed-story">
      <img src="${t.secondaryImage}" alt="${t.promoTitle}" />
      <div>
        <div class="ed-kicker">Exclusivity</div>
        <h2 class="ed-h2" style="margin-bottom:14px;" data-vendora-field="title">{{ section.promo.title | default: "${t.promoTitle}" }}</h2>
        <p style="opacity:0.75;line-height:1.7;margin-bottom:24px;" data-vendora-field="desc">{{ section.promo.desc | default: "${t.promoDesc}" }}</p>
        <a href="#catalog" class="v-btn-primary" data-vendora-field="cta">{{ section.promo.cta | default: "${t.promoCta}" }}</a>
      </div>
    </section>
  </div>
  <footer id="footer" data-vendora-section="footer" class="ed-footer">
    © {{ "now" | date: "%Y" }} {{ store.name | default: "${t.name}" }} · Powered by Vendora
  </footer>
  ${buildCommerceRuntime(t)}
</body>
</html>`;
  }

  // 2. BENTO MODERN (Electronics, Smartwatches, Audio, Fitness)
  if (t.archetype === "bento-modern") {
    return `<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>{{ store.name | default: "${t.name}" }}</title>
  ${fontsLink}
  <style>
    * { box-sizing:border-box; margin:0; padding:0; }
    body { background:var(--vendora-bg,${t.bgColor}); color:var(--vendora-text,${t.textColor}); font-family:var(--vendora-font-body,${t.bodyFont}); }
    a { color:inherit; text-decoration:none; }
    .wrap { max-width:1260px; margin:0 auto; padding:0 20px; }
    .bn-nav-wrap { position:sticky; top:14px; z-index:60; padding:14px 20px 0; }
    .bn-nav { max-width:1220px; margin:0 auto; height:60px; padding:0 18px; border-radius:999px; background:${t.surfaceColor}e8; backdrop-filter:blur(16px); border:1px solid rgba(255,255,255,0.1); display:flex; align-items:center; justify-content:space-between; }
    .bn-brand { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:19px; font-weight:700; display:flex; align-items:center; gap:8px; }
    .bn-dot { width:10px; height:10px; border-radius:999px; background:var(--vendora-primary,${t.primaryColor}); box-shadow:0 0 14px var(--vendora-primary,${t.primaryColor}); }
    .bn-links { display:flex; gap:22px; font-size:13px; opacity:0.78; }
    .v-btn-primary { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border:none; padding:10px 20px; border-radius:999px; font-size:13px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:8px; }
    .bn-hero { padding:28px 0 48px; }
    .bn-grid { display:grid; grid-template-columns:1.45fr 0.85fr; gap:18px; }
    .bn-main { position:relative; border-radius:24px; overflow:hidden; min-height:460px; padding:40px; display:flex; flex-direction:column; justify-content:flex-end; border:1px solid rgba(255,255,255,0.1); }
    .bn-main img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; filter:brightness(0.42); }
    .bn-main-in { position:relative; z-index:2; max-width:560px; }
    .bn-pill { display:inline-block; padding:5px 12px; border-radius:999px; background:rgba(255,255,255,0.12); backdrop-filter:blur(8px); font-size:11px; font-weight:700; letter-spacing:0.06em; text-transform:uppercase; color:var(--vendora-primary,${t.primaryColor}); margin-bottom:14px; }
    .bn-h1 { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:clamp(34px,4.5vw,56px); line-height:1.05; margin-bottom:14px; color:#fff; }
    .bn-sub { font-size:15px; opacity:0.82; margin-bottom:24px; color:#e2e8f0; }
    .bn-side { display:grid; grid-template-rows:1fr 1fr; gap:18px; }
    .bn-tile { border-radius:24px; padding:26px; background:${t.surfaceColor}; border:1px solid rgba(255,255,255,0.09); display:flex; flex-direction:column; justify-content:space-between; }
    .bn-stats { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; margin-top:18px; }
    .bn-stat-val { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:26px; font-weight:700; color:var(--vendora-primary,${t.primaryColor}); }
    .bn-stat-lbl { font-size:11px; opacity:0.65; }
    .bn-sec { padding:48px 0 72px; }
    .bn-head { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px; margin-bottom:26px; }
    .bn-h2 { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:30px; }
    .cat-bar { display:flex; flex-wrap:wrap; gap:8px; }
    .cat-pill { padding:7px 14px; border-radius:999px; border:1px solid rgba(255,255,255,0.14); background:${t.surfaceColor}; color:inherit; font-size:12px; cursor:pointer; }
    .cat-pill.active { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border-color:transparent; }
    .p-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(265px,1fr)); gap:18px; }
    .p-card { background:${t.surfaceColor}; border:1px solid rgba(255,255,255,0.09); border-radius:20px; overflow:hidden; cursor:pointer; display:flex; flex-direction:column; transition:border-color .2s, transform .2s; }
    .p-card:hover { border-color:var(--vendora-primary,${t.primaryColor}); transform:translateY(-3px); }
    .p-thumb { position:relative; aspect-ratio:4/3; overflow:hidden; background:rgba(255,255,255,0.03); }
    .p-thumb img { width:100%; height:100%; object-fit:cover; }
    .p-stock-tag { position:absolute; top:10px; right:10px; background:rgba(0,0,0,0.72); color:#fff; padding:4px 10px; border-radius:999px; font-size:11px; font-weight:600; }
    .p-body { padding:18px; display:flex; flex-direction:column; flex:1; }
    .p-meta { font-size:11px; color:var(--vendora-primary,${t.primaryColor}); font-weight:600; margin-bottom:4px; }
    .p-title { font-size:17px; font-weight:700; margin-bottom:6px; }
    .p-desc { font-size:12px; opacity:0.68; margin-bottom:14px; }
    .p-foot { margin-top:auto; display:flex; justify-content:space-between; align-items:center; }
    .p-price { font-size:18px; font-weight:700; }
    .p-add-btn { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border:none; padding:8px 14px; border-radius:999px; font-size:12px; font-weight:600; cursor:pointer; }
    .bn-footer { border-top:1px solid rgba(255,255,255,0.08); padding:32px 0; text-align:center; font-size:12px; opacity:0.55; }
    @media (max-width:900px) { .bn-grid { grid-template-columns:1fr; } .bn-links { display:none; } }
  </style>
</head>
<body>
  <div data-vendora-section="header" class="bn-nav-wrap">
    <header class="bn-nav">
      <a href="#top" class="bn-brand"><span class="bn-dot"></span><span data-vendora-field="storeName">{{ store.name | default: "${t.name}" }}</span></a>
      <nav class="bn-links"><a href="#catalog">Məhsullar</a><a href="#specs">Üstünlüklər</a></nav>
      <button type="button" class="v-btn-primary" onclick="vOpenCart()">Səbət (<span data-v-cart-count>0</span>)</button>
    </header>
  </div>
  <div id="vendora-sections-root">
    <section data-vendora-section="hero" class="wrap bn-hero">
      <div class="bn-grid">
        <div class="bn-main">
          <img src="${t.heroImage}" alt="${t.name}" data-vendora-field="imageUrl" />
          <div class="bn-main-in">
            <span class="bn-pill" data-vendora-field="badge">{{ section.hero.badge | default: "${t.heroBadge}" }}</span>
            <h1 class="bn-h1" data-vendora-field="title">{{ section.hero.title | default: "${t.heroTitle}" }}</h1>
            <p class="bn-sub" data-vendora-field="subtitle">{{ section.hero.subtitle | default: "${t.heroSubtitle}" }}</p>
            <a href="#catalog" class="v-btn-primary" data-vendora-field="ctaText">{{ section.hero.ctaText | default: "${t.heroCta}" }} →</a>
          </div>
        </div>
        <div class="bn-side">
          <div class="bn-tile">
            <div>
              <span class="bn-pill">Flagship Spec</span>
              <h3 style="font-size:22px;margin-bottom:8px;" data-vendora-field="promoTitle">${t.promoTitle}</h3>
              <p style="font-size:13px;opacity:0.72;">${t.promoDesc}</p>
            </div>
            <div class="bn-stats">
              ${t.stats.map((s) => `<div><div class="bn-stat-val">${s.value}</div><div class="bn-stat-lbl">${s.label}</div></div>`).join("")}
            </div>
          </div>
          <div class="bn-tile" style="position:relative;overflow:hidden;padding:0;">
            <img src="${t.secondaryImage}" alt="${t.name}" style="width:100%;height:100%;object-fit:cover;min-height:190px;" />
          </div>
        </div>
      </div>
    </section>

    <section id="catalog" data-vendora-section="featured_products" class="wrap bn-sec">
      <div class="bn-head">
        <h2 class="bn-h2" data-vendora-field="heading">{{ section.featured_products.heading | default: "Kataloq" }}</h2>
        ${categoryPillsLiquid}
      </div>
      <div class="p-grid">${productsLiquidCards("bento")}</div>
    </section>
  </div>
  <footer data-vendora-section="footer" class="bn-footer">© {{ "now" | date: "%Y" }} {{ store.name | default: "${t.name}" }} · Powered by Vendora</footer>
  ${buildCommerceRuntime(t)}
</body>
</html>`;
  }

  // 3. WARM BOUTIQUE (Coffee, Bakery, Clean Beauty, Ceramics)
  if (t.archetype === "warm-boutique") {
    return `<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>{{ store.name | default: "${t.name}" }}</title>
  ${fontsLink}
  <style>
    * { box-sizing:border-box; margin:0; padding:0; }
    body { background:var(--vendora-bg,${t.bgColor}); color:var(--vendora-text,${t.textColor}); font-family:var(--vendora-font-body,${t.bodyFont}); }
    a { color:inherit; text-decoration:none; }
    .wrap { max-width:1200px; margin:0 auto; padding:0 24px; }
    .wb-bar { background:var(--vendora-primary,${t.primaryColor}); color:#fff; text-align:center; padding:9px; font-size:12px; font-weight:600; }
    .wb-nav { padding:20px 0; border-bottom:1px solid rgba(128,128,128,0.14); }
    .wb-nav-in { display:flex; align-items:center; justify-content:space-between; }
    .wb-logo { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:26px; font-weight:700; }
    .v-btn-primary { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border:none; padding:12px 24px; border-radius:999px; font-size:13px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:8px; }
    .wb-hero { padding:56px 0; display:grid; grid-template-columns:1fr 0.9fr; gap:48px; align-items:center; }
    .wb-arch { border-radius:200px 200px 24px 24px; overflow:hidden; aspect-ratio:4/5; max-height:520px; width:100%; box-shadow:0 24px 50px rgba(0,0,0,0.14); }
    .wb-arch img { width:100%; height:100%; object-fit:cover; }
    .wb-h1 { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:clamp(36px,4.5vw,58px); line-height:1.08; margin:14px 0 18px; }
    .wb-feats { display:grid; grid-template-columns:repeat(3,1fr); gap:20px; padding:32px; border-radius:24px; background:${t.surfaceColor}; border:1px solid rgba(128,128,128,0.14); margin-bottom:56px; }
    .wb-sec { padding:24px 0 72px; }
    .cat-bar { display:flex; justify-content:center; flex-wrap:wrap; gap:8px; margin-bottom:32px; }
    .cat-pill { padding:8px 18px; border-radius:999px; border:1px solid rgba(128,128,128,0.22); background:transparent; color:inherit; font-size:13px; cursor:pointer; }
    .cat-pill.active { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border-color:transparent; }
    .p-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); gap:24px; }
    .p-card { background:${t.surfaceColor}; border-radius:22px; overflow:hidden; border:1px solid rgba(128,128,128,0.14); cursor:pointer; display:flex; flex-direction:column; transition:transform .22s; }
    .p-card:hover { transform:translateY(-4px); }
    .p-thumb { position:relative; aspect-ratio:1/1; overflow:hidden; }
    .p-thumb img { width:100%; height:100%; object-fit:cover; }
    .p-stock-tag { position:absolute; bottom:10px; left:10px; background:${t.bgColor}dd; color:${t.textColor}; padding:4px 10px; border-radius:999px; font-size:11px; font-weight:600; }
    .p-body { padding:18px; display:flex; flex-direction:column; flex:1; }
    .p-meta { font-size:11px; opacity:0.6; margin-bottom:4px; }
    .p-title { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:19px; margin-bottom:6px; }
    .p-desc { font-size:12px; opacity:0.72; margin-bottom:14px; }
    .p-foot { margin-top:auto; display:flex; justify-content:space-between; align-items:center; }
    .p-price { font-size:16px; color:var(--vendora-primary,${t.primaryColor}); }
    .p-add-btn { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border:none; padding:8px 16px; border-radius:999px; font-size:12px; font-weight:600; cursor:pointer; }
    .wb-footer { border-top:1px solid rgba(128,128,128,0.14); padding:36px 0; text-align:center; font-size:12px; opacity:0.65; }
    @media (max-width:860px) { .wb-hero { grid-template-columns:1fr; text-align:center; } .wb-feats { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <div data-vendora-section="announcement" class="wb-bar"><span data-vendora-field="text">{{ section.announcement.text | default: "${t.heroBadge}" }}</span></div>
  <header data-vendora-section="header" class="wb-nav">
    <div class="wrap wb-nav-in">
      <a href="#top" class="wb-logo" data-vendora-field="storeName">{{ store.name | default: "${t.name}" }}</a>
      <button type="button" class="v-btn-primary" onclick="vOpenCart()">Səbət (<span data-v-cart-count>0</span>)</button>
    </div>
  </header>
  <div id="vendora-sections-root">
    <section data-vendora-section="hero" class="wrap wb-hero">
      <div>
        <span style="font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--vendora-primary,${t.primaryColor});" data-vendora-field="badge">{{ section.hero.badge | default: "${t.heroBadge}" }}</span>
        <h1 class="wb-h1" data-vendora-field="title">{{ section.hero.title | default: "${t.heroTitle}" }}</h1>
        <p style="font-size:16px;opacity:0.78;line-height:1.65;margin-bottom:26px;" data-vendora-field="subtitle">{{ section.hero.subtitle | default: "${t.heroSubtitle}" }}</p>
        <a href="#catalog" class="v-btn-primary" data-vendora-field="ctaText">{{ section.hero.ctaText | default: "${t.heroCta}" }}</a>
      </div>
      <div class="wb-arch"><img src="${t.heroImage}" alt="${t.name}" data-vendora-field="imageUrl" /></div>
    </section>

    <section data-vendora-section="features" class="wrap">
      <div class="wb-feats">
        ${t.features.map((f) => `<div><h3 style="font-size:15px;font-weight:700;margin-bottom:4px;">${f.title}</h3><p style="font-size:13px;opacity:0.72;">${f.desc}</p></div>`).join("")}
      </div>
    </section>

    <section id="catalog" data-vendora-section="featured_products" class="wrap wb-sec">
      <h2 style="text-align:center;font-family:var(--vendora-font-heading,${t.headingFont});font-size:34px;margin-bottom:18px;" data-vendora-field="heading">{{ section.featured_products.heading | default: "Əl İşi Seçimlər" }}</h2>
      ${categoryPillsLiquid}
      <div class="p-grid">${productsLiquidCards("boutique")}</div>
    </section>
  </div>
  <footer data-vendora-section="footer" class="wb-footer">© {{ "now" | date: "%Y" }} {{ store.name | default: "${t.name}" }} · Powered by Vendora</footer>
  ${buildCommerceRuntime(t)}
</body>
</html>`;
  }

  // 4. FRESH MARKET (Grocery, Water & Beverage, Pet Boutique, Urban Plants)
  if (t.archetype === "fresh-market") {
    return `<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>{{ store.name | default: "${t.name}" }}</title>
  ${fontsLink}
  <style>
    * { box-sizing:border-box; margin:0; padding:0; }
    body { background:var(--vendora-bg,${t.bgColor}); color:var(--vendora-text,${t.textColor}); font-family:var(--vendora-font-body,${t.bodyFont}); }
    a { color:inherit; text-decoration:none; }
    .wrap { max-width:1260px; margin:0 auto; padding:0 20px; }
    .fm-nav { position:sticky; top:0; z-index:60; background:${t.surfaceColor}; border-bottom:1px solid rgba(128,128,128,0.14); padding:12px 0; }
    .fm-nav-in { display:flex; align-items:center; gap:16px; justify-content:space-between; flex-wrap:wrap; }
    .fm-brand { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:21px; font-weight:700; color:var(--vendora-primary,${t.primaryColor}); }
    .fm-search { flex:1; max-width:460px; height:40px; padding:0 16px; border-radius:999px; border:1px solid rgba(128,128,128,0.24); background:${t.bgColor}; color:inherit; font-size:13px; outline:none; }
    .v-btn-primary { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border:none; padding:10px 20px; border-radius:999px; font-size:13px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:8px; }
    .fm-banner { margin:22px 0; border-radius:24px; overflow:hidden; background:linear-gradient(110deg, var(--vendora-primary,${t.primaryColor}) 0%, var(--vendora-secondary,${t.secondaryColor}) 100%); color:#fff; display:grid; grid-template-columns:1.2fr 0.8fr; align-items:center; }
    .fm-banner-in { padding:40px; }
    .fm-h1 { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:clamp(30px,3.8vw,46px); line-height:1.1; margin:10px 0 12px; }
    .fm-banner img { width:100%; height:100%; min-height:280px; object-fit:cover; }
    .cat-bar { display:flex; flex-wrap:wrap; gap:8px; margin:20px 0 24px; }
    .cat-pill { padding:8px 16px; border-radius:999px; border:1px solid rgba(128,128,128,0.2); background:${t.surfaceColor}; color:inherit; font-size:13px; font-weight:600; cursor:pointer; }
    .cat-pill.active { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border-color:transparent; }
    .p-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(235px,1fr)); gap:18px; padding-bottom:64px; }
    .p-card { background:${t.surfaceColor}; border:1px solid rgba(128,128,128,0.14); border-radius:18px; overflow:hidden; cursor:pointer; display:flex; flex-direction:column; transition:box-shadow .2s; }
    .p-card:hover { box-shadow:0 14px 32px rgba(0,0,0,0.09); }
    .p-thumb { position:relative; aspect-ratio:4/3; overflow:hidden; }
    .p-thumb img { width:100%; height:100%; object-fit:cover; }
    .p-stock-tag { position:absolute; top:10px; left:10px; background:var(--vendora-primary,${t.primaryColor}); color:#fff; padding:3px 9px; border-radius:999px; font-size:11px; font-weight:700; }
    .p-body { padding:14px; display:flex; flex-direction:column; flex:1; }
    .p-meta { font-size:11px; opacity:0.6; }
    .p-title { font-size:15px; font-weight:700; margin:4px 0; }
    .p-desc { font-size:12px; opacity:0.68; margin-bottom:12px; }
    .p-foot { margin-top:auto; display:flex; justify-content:space-between; align-items:center; }
    .p-price { font-size:16px; color:var(--vendora-primary,${t.primaryColor}); }
    .p-add-btn { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border:none; padding:7px 14px; border-radius:999px; font-size:12px; font-weight:700; cursor:pointer; }
    .fm-footer { border-top:1px solid rgba(128,128,128,0.14); padding:28px 0; text-align:center; font-size:12px; opacity:0.6; }
    @media (max-width:820px) { .fm-banner { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <header data-vendora-section="header" class="fm-nav">
    <div class="wrap fm-nav-in">
      <a href="#top" class="fm-brand" data-vendora-field="storeName">{{ store.name | default: "${t.name}" }}</a>
      <input type="search" class="fm-search" placeholder="Məhsul axtar..." oninput="vSearchProducts(this.value)" />
      <button type="button" class="v-btn-primary" onclick="vOpenCart()">Səbət (<span data-v-cart-count>0</span>)</button>
    </div>
  </header>
  <div id="vendora-sections-root" class="wrap">
    <section data-vendora-section="hero" class="fm-banner">
      <div class="fm-banner-in">
        <span style="font-size:12px;font-weight:700;opacity:0.9;text-transform:uppercase;" data-vendora-field="badge">{{ section.hero.badge | default: "${t.heroBadge}" }}</span>
        <h1 class="fm-h1" data-vendora-field="title">{{ section.hero.title | default: "${t.heroTitle}" }}</h1>
        <p style="font-size:15px;opacity:0.9;margin-bottom:20px;" data-vendora-field="subtitle">{{ section.hero.subtitle | default: "${t.heroSubtitle}" }}</p>
        <a href="#catalog" style="display:inline-block;background:#fff;color:#111827;padding:11px 22px;border-radius:999px;font-size:13px;font-weight:700;" data-vendora-field="ctaText">{{ section.hero.ctaText | default: "${t.heroCta}" }}</a>
      </div>
      <img src="${t.heroImage}" alt="${t.name}" data-vendora-field="imageUrl" />
    </section>

    <section id="catalog" data-vendora-section="featured_products">
      ${categoryPillsLiquid}
      <div class="p-grid">${productsLiquidCards("market")}</div>
    </section>
  </div>
  <footer data-vendora-section="footer" class="fm-footer">© {{ "now" | date: "%Y" }} {{ store.name | default: "${t.name}" }} · Express Commerce</footer>
  ${buildCommerceRuntime(t)}
</body>
</html>`;
  }

  // 5. B2B CATALOG (Wholesale & Kids/STEM Dense Store)
  if (t.archetype === "b2b-catalog") {
    return `<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>{{ store.name | default: "${t.name}" }}</title>
  ${fontsLink}
  <style>
    * { box-sizing:border-box; margin:0; padding:0; }
    body { background:var(--vendora-bg,${t.bgColor}); color:var(--vendora-text,${t.textColor}); font-family:var(--vendora-font-body,${t.bodyFont}); }
    a { color:inherit; text-decoration:none; }
    .wrap { max-width:1320px; margin:0 auto; padding:0 20px; }
    .b2-nav { border-bottom:1px solid rgba(128,128,128,0.18); background:${t.surfaceColor}; padding:14px 0; position:sticky; top:0; z-index:60; }
    .b2-nav-in { display:flex; align-items:center; justify-content:space-between; gap:16px; }
    .b2-brand { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:20px; font-weight:800; }
    .b2-search { flex:1; max-width:420px; height:38px; padding:0 14px; border-radius:8px; border:1px solid rgba(128,128,128,0.28); background:${t.bgColor}; color:inherit; font-size:13px; }
    .v-btn-primary { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border:none; padding:9px 18px; border-radius:8px; font-size:13px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:8px; }
    .b2-hero { padding:32px 0; border-bottom:1px solid rgba(128,128,128,0.16); display:grid; grid-template-columns:1.3fr 0.7fr; gap:28px; align-items:center; }
    .b2-kpis { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; }
    .b2-kpi { padding:16px; border-radius:12px; background:${t.surfaceColor}; border:1px solid rgba(128,128,128,0.18); }
    .cat-bar { display:flex; flex-wrap:wrap; gap:8px; margin:20px 0; }
    .cat-pill { padding:6px 14px; border-radius:8px; border:1px solid rgba(128,128,128,0.22); background:${t.surfaceColor}; color:inherit; font-size:12px; font-weight:600; cursor:pointer; }
    .cat-pill.active { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border-color:transparent; }
    .p-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(240px,1fr)); gap:14px; padding-bottom:60px; }
    .p-card { background:${t.surfaceColor}; border:1px solid rgba(128,128,128,0.18); border-radius:10px; overflow:hidden; cursor:pointer; display:flex; flex-direction:column; }
    .p-thumb { position:relative; aspect-ratio:16/10; overflow:hidden; }
    .p-thumb img { width:100%; height:100%; object-fit:cover; }
    .p-stock-tag { position:absolute; top:8px; right:8px; background:#10b981; color:#fff; padding:2px 8px; border-radius:6px; font-size:10px; font-weight:700; }
    .p-body { padding:14px; display:flex; flex-direction:column; flex:1; }
    .p-meta { font-size:10px; text-transform:uppercase; opacity:0.6; font-weight:700; }
    .p-title { font-size:15px; font-weight:700; margin:4px 0; }
    .p-desc { font-size:12px; opacity:0.68; margin-bottom:12px; }
    .p-foot { margin-top:auto; display:flex; justify-content:space-between; align-items:center; }
    .p-price { font-size:16px; color:var(--vendora-primary,${t.primaryColor}); font-family:monospace; }
    .p-add-btn { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border:none; padding:7px 12px; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer; }
    .b2-footer { border-top:1px solid rgba(128,128,128,0.16); padding:28px 0; text-align:center; font-size:12px; opacity:0.6; }
    @media (max-width:860px) { .b2-hero { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <header data-vendora-section="header" class="b2-nav">
    <div class="wrap b2-nav-in">
      <a href="#top" class="b2-brand" data-vendora-field="storeName">{{ store.name | default: "${t.name}" }}</a>
      <input type="search" class="b2-search" placeholder="SKU və ya məhsul adı..." oninput="vSearchProducts(this.value)" />
      <button type="button" class="v-btn-primary" onclick="vOpenCart()">Sifariş Səbəti (<span data-v-cart-count>0</span>)</button>
    </div>
  </header>
  <div id="vendora-sections-root" class="wrap">
    <section data-vendora-section="hero" class="b2-hero">
      <div>
        <span style="font-size:11px;font-weight:700;color:var(--vendora-primary,${t.primaryColor});text-transform:uppercase;" data-vendora-field="badge">{{ section.hero.badge | default: "${t.heroBadge}" }}</span>
        <h1 style="font-size:34px;line-height:1.15;margin:8px 0 10px;" data-vendora-field="title">{{ section.hero.title | default: "${t.heroTitle}" }}</h1>
        <p style="font-size:14px;opacity:0.75;" data-vendora-field="subtitle">{{ section.hero.subtitle | default: "${t.heroSubtitle}" }}</p>
      </div>
      <div class="b2-kpis">
        ${t.stats.map((s) => `<div class="b2-kpi"><div style="font-size:22px;font-weight:800;color:var(--vendora-primary,${t.primaryColor});">${s.value}</div><div style="font-size:11px;opacity:0.65;">${s.label}</div></div>`).join("")}
      </div>
    </section>
    <section id="catalog" data-vendora-section="featured_products">
      ${categoryPillsLiquid}
      <div class="p-grid">${productsLiquidCards("b2b")}</div>
    </section>
  </div>
  <footer data-vendora-section="footer" class="b2-footer">© {{ "now" | date: "%Y" }} {{ store.name | default: "${t.name}" }} · Vendora B2B</footer>
  ${buildCommerceRuntime(t)}
</body>
</html>`;
  }

  // 6. GALLERY MINIMAL / SWISS ARCHITECTURAL (Nordic Furniture, Books)
  return `<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>{{ store.name | default: "${t.name}" }}</title>
  ${fontsLink}
  <style>
    * { box-sizing:border-box; margin:0; padding:0; }
    body { background:var(--vendora-bg,${t.bgColor}); color:var(--vendora-text,${t.textColor}); font-family:var(--vendora-font-body,${t.bodyFont}); }
    a { color:inherit; text-decoration:none; }
    .sw-wrap { max-width:1320px; margin:0 auto; border-left:1px solid rgba(128,128,128,0.2); border-right:1px solid rgba(128,128,128,0.2); min-height:100vh; }
    .sw-nav { display:flex; align-items:center; justify-content:space-between; padding:18px 28px; border-bottom:1px solid rgba(128,128,128,0.2); }
    .sw-brand { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:20px; font-weight:700; letter-spacing:-0.02em; }
    .v-btn-primary { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border:none; padding:10px 20px; font-size:12px; font-weight:600; cursor:pointer; }
    .sw-hero { display:grid; grid-template-columns:1fr 1fr; border-bottom:1px solid rgba(128,128,128,0.2); }
    .sw-hero-txt { padding:56px 40px; display:flex; flex-direction:column; justify-content:space-between; border-right:1px solid rgba(128,128,128,0.2); }
    .sw-h1 { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:clamp(34px,4vw,54px); line-height:1.06; margin:20px 0; }
    .sw-hero img { width:100%; height:100%; min-height:420px; object-fit:cover; }
    .sw-head { padding:24px 28px; border-bottom:1px solid rgba(128,128,128,0.2); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; }
    .cat-bar { display:flex; flex-wrap:wrap; gap:6px; }
    .cat-pill { padding:6px 14px; border:1px solid rgba(128,128,128,0.25); background:transparent; color:inherit; font-size:12px; cursor:pointer; }
    .cat-pill.active { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border-color:transparent; }
    .p-grid { display:grid; grid-template-columns:repeat(3,1fr); }
    .p-card { border-right:1px solid rgba(128,128,128,0.2); border-bottom:1px solid rgba(128,128,128,0.2); padding:24px; cursor:pointer; display:flex; flex-direction:column; }
    .p-thumb { position:relative; aspect-ratio:4/3; overflow:hidden; margin-bottom:16px; background:${t.surfaceColor}; }
    .p-thumb img { width:100%; height:100%; object-fit:cover; }
    .p-stock-tag { position:absolute; bottom:8px; left:8px; background:${t.bgColor}; padding:3px 8px; font-size:10px; font-family:monospace; }
    .p-meta { font-size:10px; font-family:monospace; text-transform:uppercase; opacity:0.55; margin-bottom:4px; }
    .p-title { font-family:var(--vendora-font-heading,${t.headingFont}); font-size:18px; margin-bottom:6px; }
    .p-desc { font-size:12px; opacity:0.7; margin-bottom:16px; }
    .p-foot { margin-top:auto; display:flex; justify-content:space-between; align-items:center; }
    .p-price { font-family:monospace; font-size:15px; }
    .p-add-btn { background:transparent; border:1px solid currentColor; color:inherit; padding:6px 14px; font-size:11px; cursor:pointer; }
    .p-add-btn:hover { background:var(--vendora-primary,${t.primaryColor}); color:#fff; border-color:transparent; }
    .sw-footer { padding:32px; text-align:center; font-size:12px; font-family:monospace; opacity:0.6; }
    @media (max-width:900px) { .sw-hero { grid-template-columns:1fr; } .p-grid { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <div class="sw-wrap">
    <header data-vendora-section="header" class="sw-nav">
      <a href="#top" class="sw-brand" data-vendora-field="storeName">{{ store.name | default: "${t.name}" }}</a>
      <button type="button" class="v-btn-primary" onclick="vOpenCart()">Səbət (<span data-v-cart-count>0</span>)</button>
    </header>
    <div id="vendora-sections-root">
      <section data-vendora-section="hero" class="sw-hero">
        <div class="sw-hero-txt">
          <span style="font-family:monospace;font-size:12px;opacity:0.6;" data-vendora-field="badge">01 / {{ section.hero.badge | default: "${t.heroBadge}" }}</span>
          <div>
            <h1 class="sw-h1" data-vendora-field="title">{{ section.hero.title | default: "${t.heroTitle}" }}</h1>
            <p style="font-size:15px;opacity:0.75;line-height:1.65;margin-bottom:24px;" data-vendora-field="subtitle">{{ section.hero.subtitle | default: "${t.heroSubtitle}" }}</p>
            <a href="#catalog" class="v-btn-primary" data-vendora-field="ctaText">{{ section.hero.ctaText | default: "${t.heroCta}" }}</a>
          </div>
        </div>
        <img src="${t.heroImage}" alt="${t.name}" data-vendora-field="imageUrl" />
      </section>
      <section id="catalog" data-vendora-section="featured_products">
        <div class="sw-head">
          <h2 style="font-family:var(--vendora-font-heading,${t.headingFont});font-size:24px;" data-vendora-field="heading">{{ section.featured_products.heading | default: "Arxiv & Kataloq" }}</h2>
          ${categoryPillsLiquid}
        </div>
        <div class="p-grid">${productsLiquidCards("swiss")}</div>
      </section>
    </div>
    <footer data-vendora-section="footer" class="sw-footer">© {{ "now" | date: "%Y" }} {{ store.name | default: "${t.name}" }} · SWISS GRID EDITION</footer>
  </div>
  ${buildCommerceRuntime(t)}
</body>
</html>`;
}
