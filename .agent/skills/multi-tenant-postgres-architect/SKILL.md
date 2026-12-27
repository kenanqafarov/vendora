---
name: multi-tenant-postgres-architect
description: >-
  Enforces strict PostgreSQL multi-tenant isolation (tenant_id), versioned SQL
  migrations, ACID transactions, and a mobile-ready (Expo/React Native)
  REST/JSON + JWT API contract. Use whenever designing database schemas,
  migrations, backend services, or API endpoints.
---

# Multi-Tenant PostgreSQL & Mobile-Ready API Architect

## 1. Multi-Tenant Baza İzolyasiyası (`tenant_id`)
- Bütün tenant-a məxsus cədvəllərdə `tenant_id UUID NOT NULL REFERENCES tenants(id)` sütunu məcburidir.
- Bütün sorğular (SELECT, UPDATE, DELETE) `tenant_id` filtri ilə icra olunmalıdır; tətbiq səviyyəsində tenant konteksti mərkəzi middleware-dən gəlməlidir.
- İndekslər `tenant_id` ilə başlamalıdır (məsələn: `(tenant_id, created_at DESC)`, `(tenant_id, phone)`, `(tenant_id, sku)`).
- Mümkün olduqda PostgreSQL Row-Level Security (RLS) policy-ləri ilə ikinci müdafiə qatı qur.
- Tenant-lar arası məlumat sızması (cross-tenant ID guessing) qarşısını almaq üçün foreign key-lər və lookup-lar həmişə `(tenant_id, id)` cütü ilə yoxlanmalıdır.

## 2. Miqrasiya və ACID Tranzaksiyalar
- Sxem dəyişiklikləri yalnız versiyalı, deterministik SQL miqrasiya faylları ilə aparılır (əl ilə prod bazada DDL etmək qadağandır).
- Stok rezervasiyası, sifariş təhvili, tara/depozit yazılması və kuryer üzləşdirməsi mütləq bir **ACID tranzaksiya** daxilində (`BEGIN ... COMMIT`) və row-level kilid (`SELECT ... FOR UPDATE`) ilə icra olunmalıdır.
- Maliyyə və anbar hərəkətləri silinmir (append-only ledger); düzəlişlər əks əməliyyat (adjustment/reversal) sətirləri ilə yazılır.

## 3. Gələcək Mobil Tətbiqə (Expo / React Native) Hazır API Müqaviləsi
- Backend API biznes məntiqini Next.js UI-dan təmiz ayırmalıdır; bütün əsas əməliyyatlar versiyalı REST/JSON endpoint-lər (`/api/v1/...`) üzərindən açılır.
- **Auth:** Veb üçün HttpOnly cookie dəstəyi ilə yanaşı, mobil tətbiq üçün standart **JWT Access + Refresh Token** (`Authorization: Bearer <token>`) axını dəstəklənməlidir.
- **Tenant Həlli:** Vebdə `Host` (subdomain/custom domain), mobil tətbiqdə və API klientlərdə `X-Tenant-Slug` / `X-Tenant-ID` header-i və JWT claim-i üzərindən.
- **Standart Cavab Formatı:**
  - Uğurlu: `{ "data": ..., "meta": { "page": 1, "limit": 20, "total": 100 } }`
  - Xəta: `{ "error": { "code": "INSUFFICIENT_STOCK", "message": "...", "details": {} } }`
- Kritik `POST` əməliyyatlarında (sifariş yaratma, təhvil-təslim, ödəniş) `Idempotency-Key` dəstəyi nəzərdə tutulmalıdır.
