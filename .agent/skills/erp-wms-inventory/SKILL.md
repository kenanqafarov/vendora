---
name: erp-wms-inventory
description: >-
  Governs heavy-duty ERP Warehouse Management System (WMS) inventory architecture:
  multi-warehouse balances, append-only stock ledger, purchase orders & goods
  receipts, inter-warehouse transfers, stocktake/adjustments, UOM conversions,
  batch/expiry tracking, COGS, and ACID reservation/rollback rules. Use whenever
  modeling or implementing inventory, warehouses, purchasing, or order fulfillment.
---

# ERP WMS & Inventory Ledger Domain (Vendora Core)

## Əsas Prinsip
Vendora sadə e-ticarət sayğacı (`stock = stock - 1`) deyil — **ağır ERP səviyyəli Anbar İdarəetmə Sistemi (WMS)** ilə işləyən multi-tenant ticarət platformasıdır. Heç bir tenant üçün xüsusi sahə qaydaları hardcode edilmir; bütün sahələr (pərakəndə, FMCG, istehsalçı, topdansatış) vahid, güclü ERP anbar mühərriki üzərində işləyir.

## 1. Çox-Anbar və Stok Vəziyyətləri
Hər `(tenant_id, warehouse_id, variant_id)` üçün 4 dəqiq göstərici izlənilir:
- `on_hand`: Anbarda fiziki mövcud qalıq.
- `reserved`: Təsdiqlənmiş/gözləyən sifarişlər və ya çıxan köçürmələr üçün bloklanmış miqdar.
- `available`: Satışa açıq real qalıq (`on_hand - reserved`).
- `incoming`: Təsdiqlənmiş alış sifarişlərindən (PO) və ya gələn köçürmələrdən gözlənilən miqdar.

## 2. Append-Only Stok Jurnalı (`inventory_movements`)
- Stok balansına birbaşa əl ilə düzəliş edilmir — hər dəyişiklik dəyişməz (immutable) hərəkət sətiri kimi yazılır:
  - `PURCHASE_RECEIPT` (təchizatçıdan mal qəbulu / istehsaldan daxilolma)
  - `SALE_RESERVE` / `SALE_RELEASE` (sifariş rezervasiyası və ləğvdə geri qaytarma)
  - `SALE_DISPATCH` (sifarişin anbardan fiziki çıxışı)
  - `RETURN_RESTOCK` (müştəri qaytarılması)
  - `TRANSFER_OUT` / `TRANSFER_IN` (anbarlararası köçürmə)
  - `ADJUSTMENT` / `STOCKTAKE` (sayım fərqi, zədəli, itki — mütləq `reason_code` ilə)
- Bütün stok mutasiyaları bir **ACID tranzaksiya** daxilində və `SELECT ... FOR UPDATE` kilidi ilə icra olunur.

## 3. Ağır ERP İmkanları
- **Təchizatçılar & Alış Sifarişləri (PO):** `draft` → `ordered` → `partially_received` → `received`. Mal qəbulu zamanı maya dəyəri (`unit_cost`) yenilənir (Weighted Average Cost / son alış qiyməti) ki, real mənfəət hesablansın.
- **Ölçü Vahidləri (UOM) və Paket/Qutu:** Baza vahid (məs: ədəd, qram, ml) + satış/alış vahidləri (məs: 12-lik qutu = 12 ədəd). Sifarişdə qutu satılanda anbardan avtomatik baza vahid düşülür.
- **Partiya & Son İstifadə Tarixi (Batch / Lot & Expiry):** Tenant və ya məhsul səviyyəsində aktivləşdirilə bilər (FEFO — First Expired, First Out).
- **Minimum Stok Limiti (`reorder_point`):** `available <= reorder_point` olduqda ERP dashboard-da kritik xəbərdarlıq yaranır.
- **Barkod & SKU:** Hər variant üçün unikal SKU və opsional barkod (`tenant_id` daxilində).
