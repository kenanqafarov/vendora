# VENDORA — Functional & Technical Specification (`SPEC.md`)

**Platforma:** Vendora — Multi-Tenant Commerce Platform (Shopify-style Self-Serve Storefront + Heavy-Duty ERP/WMS)  
**Status:** Approved (Phase 1 icrasına başlanıldı)

---

## 1. Məhsul Konsepti
Vendora istənilən kiçik və orta biznesin (pərakəndə mağaza, yerli FMCG istehsalçısı, topdansatışçı, sosial şəbəkə satıcısı) özü qeydiyyatdan keçərək:
1. **Öz onlayn mağazasını (Storefront)** sıfır kodla qura bildiyi (Shopify modeli),
2. **Ağır ERP səviyyəli anbar, təchizat, stok hərəkəti və satış əməliyyatlarını** vahid paneldən idarə etdiyi (ERP/WMS modeli)
multi-tenant SaaS platformasıdır.

Heç bir tenant-a xas biznes məntiqi nüvəyə hardcode edilmir.

---

## 2. İstifadəçi Rolları (RBAC)
Hər tenant daxilində istifadəçilər `tenant_memberships` cədvəli ilə rollara bağlanır:
- **Owner:** Tam hüquq, tenant ayarları, domen/tema, komanda idarəsi.
- **Admin:** Məhsul, anbar, alış, sifariş, müştəri və hesabat idarəsi.
- **Warehouse Manager (Anbardar):** Anbarlar, mal qəbulu (PO), köçürmələr, sayım/düzəliş, sifariş hazırlama.
- **Sales Operator:** Manual sifariş yaratma (Instagram/WhatsApp/telefon), sifariş statusları, müştərilər.
- **Viewer / Analyst:** Yalnız oxuma və hesabatlar.

---

## 3. Core Modullar (MVP Scope)

### 3.1 Multi-Tenant & Self-Serve Onboarding
- İstifadəçi qeydiyyatı → yeni mağaza (tenant) yaratma (`name`, `slug`, `currency`, `default_warehouse`).
- Avtomatik storefront ünvanı: `<slug>.localhost:3000` (prod: `<slug>.vendora.az` + gələcəkdə custom domain).
- Tenant brend/tema ayarları (`theme_config` JSONB): əsas rəng, aksent rəng, radius, loqo URL, hero başlıq/banner, WhatsApp əlaqə nömrəsi.

### 3.2 Məhsul Kataloqu & Variantlar
- Kateqoriyalar / Kolleksiyalar.
- Məhsul (`products`) + Variantlar (`product_variants`: ölçü, rəng, həcm və s.).
- Hər variant üçün: unikal `SKU`, opsional `barcode`, şəkillər, baza ölçü vahidi (`unit`: ədəd, kq, ml), qutu/paket vahidi (`pack_size`), maya dəyəri (`cost_price`), B2C satış qiyməti (`price`), opsional B2B topdan qiyməti (`wholesale_price`), `reorder_point`, `track_expiry` flag-i.
- CSV/Excel toplu məhsul idxalı (bulk import).

### 3.3 Ağır ERP Anbar İdarəetməsi (WMS)
- **Çox-anbar dəstəyi (`warehouses`):** Mərkəzi anbar, mağaza anbarı, filial və s. + rəf/zona (`location_code`).
- **4-Vəziyyətli Balans (`inventory_balances`):** `on_hand`, `reserved`, `available` (`on_hand - reserved`), `incoming`.
- **Append-Only Stok Jurnalı (`inventory_movements`):** Hər dəyişiklik dəyişməz qeyd kimi düşür (`PURCHASE_RECEIPT`, `SALE_RESERVE`, `SALE_RELEASE`, `SALE_DISPATCH`, `RETURN_RESTOCK`, `TRANSFER_OUT`, `TRANSFER_IN`, `ADJUSTMENT`, `STOCKTAKE`).
- **Təchizatçılar & Alış Sifarişləri (`suppliers`, `purchase_orders`):**
  - `draft` → `ordered` → `partially_received` → `received` → `cancelled`.
  - Mal qəbulu zamanı `incoming` azalır, `on_hand` artır, orta maya dəyəri (`weighted_avg_cost`) yenilənir.
- **Anbarlararası Köçürmə (`stock_transfers`):** `draft` → `in_transit` → `received`.
- **İnventarizasiya / Sayım & Düzəliş (`stock_adjustments`):** Səbəb kodu (`damaged`, `expired`, `lost`, `count_correction`) və audit log.
- **Partiya & Son İstifadə Tarixi (`inventory_batches`):** `track_expiry = true` olan məhsullar üçün lot nömrəsi və bitmə tarixi.

### 3.4 Sifariş İdarəetməsi (Omnichannel OMS)
- Mənbə kanalları (`channel`): `storefront`, `instagram`, `whatsapp`, `phone`, `pos`, `b2b`.
- Status axını: `new` → `confirmed` → `preparing` → `shipped` → `delivered` (və ya `cancelled` / `returned`).
- **ACID Stok Qaydaları:**
  - Sifariş yaradıldıqda/təsdiqləndikdə: `reserved += qty` (`SELECT ... FOR UPDATE`).
  - Anbardan çıxışda (`shipped`/`delivered`): `on_hand -= qty`, `reserved -= qty`.
  - Çıxışdan əvvəl ləğvdə (`cancelled`): `reserved -= qty` (100% rollback).
- Ödəniş statusu (`unpaid`, `partial`, `paid`) və metodu (`cash`, `card_on_delivery`, `bank_transfer`, `credit`).
- Tam `order_status_history` audit jurnalı.

### 3.5 Müştərilər (CRM)
- B2C (fərdi) və B2B (şirkət/mağaza, VÖEN/əlaqə şəxsi) müştəri profilləri.
- Çoxlu çatdırılma ünvanları, sifariş tarixçəsi, ümumi dövriyyə.

### 3.6 Multi-Tenant Public Storefront (Shopify Modeli)
- Hər tenant öz `<slug>.localhost:3000` (və `/s/<slug>`) ünvanında dinamik CSS variables (`--primary`, loqo, banner) ilə açılır.
- Kateqoriya/axtarış filtri, məhsul + variant seçimi, real-time stok yoxlaması ("Stokda var / Bitib").
- Səbət & Checkout: ad, telefon, ünvan, qeyd → sifariş dərhal ERP-yə düşür + stok rezerv olunur + opsional 1-klik WhatsApp təsdiq linki.

### 3.7 Analitika & Hesabatlar (Dashboard)
- Günlük/həftəlik/aylıq satış dövriyyəsi və təxmini ümumi mənfəət (`revenue - COGS`).
- Anbar dəyəri (`sum(on_hand * cost_price)`), kritik az qalan məhsullar (`available <= reorder_point`), ən çox satılan məhsullar.

---

## 4. Phase 2+ (MVP-dən Sonra)
- Onlayn kart ödənişi inteqrasiyaları (Kapital/Pasha/Epoint).
- Kuryer/çatdırılma inteqrasiyaları və Expo/React Native mobil tətbiqi.
- B2B Marketplace (`Vendora Market`) və RFQ.
- AI Product Assistant & Inventory Forecasting.
