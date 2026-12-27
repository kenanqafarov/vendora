---
name: spec-interrogator
description: >-
  Blocks application coding until critical multi-tenant commerce, storefront,
  heavy-duty ERP/WMS inventory, roles, and API decisions are clarified and
  locked into SPEC.md and DECISIONS.md. Activate before starting any new project
  or major feature module.
---

# Spec Interrogator (Koda Başlamadan Əvvəl Qərar Kilidi)

## Qəti Qayda
- Təsdiqlənmiş `SPEC.md` və `DECISIONS.md` olmadan heç bir backend, frontend və ya verilənlər bazası miqrasiya kodu yazma.
- Hər hansı sahəni (məsələn, tək bir pilot müştərini) nüvə koduna hardcode etmə — bütün tələbləri universal multi-tenant platforma (Shopify + ERP WMS) prinsiplərinə uyğun sorğula.

## Yoxlanılacaq 6 Kritik Sahə
1. **Multi-Tenant & Self-Serve Onboarding:** Qeydiyyat, subdomain (`<slug>.vendora.az`), custom domain, tenant tema konfiqurasiyası.
2. **Ağır ERP Anbar (WMS):** Çox-anbar, stok ledger (`on_hand/reserved/available/incoming`), təchizatçı & alış sifarişləri (PO), köçürmələr, sayım, UOM (ədəd/qutu), partiya/son istifadə tarixi.
3. **Kataloq & Qiymət:** Məhsul variantları (ölçü, rəng, həcm), SKU/barkod, B2C və B2B qiymət səviyyələri, endirim/promo kodlar.
4. **Sifariş & Satış Kanalları:** Public Storefront checkout, operator/manual sifariş (Instagram/WhatsApp/telefon), status axını və ləğv/qaytarma rollbacks.
5. **Rollar & İcazələr (RBAC):** Platform Super Admin, Tenant Owner, Admin, Anbardar, Satış Operatoru, Mühasib/Analitik.
6. **API & Mobil Hazırlıq:** Versiyalı `/api/v1` REST/JSON müqaviləsi, JWT + Refresh token, Expo/React Native uyğunluğu.

## Çıxış
Cavablar kilidləndikdən sonra kök qovluqda `SPEC.md` və `DECISIONS.md` yaradılır və istifadəçi təsdiqindən sonra koda keçilir.
