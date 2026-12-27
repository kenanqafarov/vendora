import assert from "node:assert/strict";
import { pool } from "./pool.js";
import { buildServer } from "../server.js";

async function runSmokeTest() {
  const app = buildServer();
  await app.ready();

  const suffix = Date.now().toString().slice(-6);
  const slug = `smoke-store-${suffix}`;
  const email = `smoke-${suffix}@vendora.test`;

  try {
    // 1. Health check
    const health = await app.inject({ method: "GET", url: "/health" });
    assert.equal(health.statusCode, 200);

    // 2. Self-serve Register (User + Tenant + Owner + Default Warehouse)
    const reg = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: {
        fullName: "Smoke Tester",
        email,
        password: "Password123!",
        storeName: "Smoke Test Store",
        storeSlug: slug,
        currency: "AZN",
      },
    });
    assert.equal(reg.statusCode, 201, reg.body);
    const regData = reg.json().data;
    const token = regData.accessToken as string;
    const tenantId = regData.tenant.id as string;
    const warehouseId = regData.defaultWarehouse.id as string;
    const headers = { authorization: `Bearer ${token}`, "x-tenant-id": tenantId };

    // 3. Create Product with Variant
    const prod = await app.inject({
      method: "POST",
      url: "/api/v1/products",
      headers,
      payload: {
        name: "Premium Coffee Beans",
        slug: `coffee-beans-${suffix}`,
        variants: [
          {
            name: "1 kg Pack",
            sku: `COF-${suffix}`,
            unit: "pcs",
            packSize: 1,
            costPrice: 10,
            price: 25,
            wholesalePrice: 18,
            reorderPoint: 5,
          },
        ],
      },
    });
    assert.equal(prod.statusCode, 201, prod.body);
    const variantId = prod.json().data.variants[0].id as string;

    // 4. Stock Adjustment (+20 opening balance)
    const adj = await app.inject({
      method: "POST",
      url: "/api/v1/inventory/adjustments",
      headers,
      payload: {
        warehouseId,
        variantId,
        quantityDelta: 20,
        reason: "opening_balance",
        unitCost: 10,
        batchCode: "LOT-2026-01",
      },
    });
    assert.equal(adj.statusCode, 201, adj.body);
    assert.equal(adj.json().data.balance.onHand, 20);

    // 5. Supplier + Purchase Order + Order + Goods Receipt (+10 @ 16 AZN -> weighted avg = 12 AZN)
    const sup = await app.inject({
      method: "POST",
      url: "/api/v1/suppliers",
      headers,
      payload: { name: "Roastery Supply Co." },
    });
    assert.equal(sup.statusCode, 201);
    const supplierId = sup.json().data.id as string;

    const po = await app.inject({
      method: "POST",
      url: "/api/v1/purchase-orders",
      headers,
      payload: {
        warehouseId,
        supplierId,
        items: [{ variantId, orderedQty: 10, unitCost: 16 }],
      },
    });
    assert.equal(po.statusCode, 201);
    const poId = po.json().data.id as string;

    const poOrder = await app.inject({
      method: "POST",
      url: `/api/v1/purchase-orders/${poId}/order`,
      headers,
    });
    assert.equal(poOrder.statusCode, 200);

    const poReceive = await app.inject({
      method: "POST",
      url: `/api/v1/purchase-orders/${poId}/receive`,
      headers,
      payload: { items: [{ variantId, receiveQty: 10, batchCode: "LOT-2026-02" }] },
    });
    assert.equal(poReceive.statusCode, 200, poReceive.body);
    assert.equal(poReceive.json().data.status, "received");

    // 6. Public Storefront read (no auth) -> should show 30 available
    const sf = await app.inject({ method: "GET", url: `/api/v1/storefront/${slug}` });
    assert.equal(sf.statusCode, 200, sf.body);
    assert.equal(sf.json().data.products[0].variants[0].available, 30);

    // 7. Public Storefront checkout (5 units) -> reserves 5, available becomes 25
    const sfOrder1 = await app.inject({
      method: "POST",
      url: `/api/v1/storefront/${slug}/orders`,
      headers: { "idempotency-key": `idem-${suffix}` },
      payload: {
        customerSnapshot: { fullName: "Ali Mammadov", phone: "+994501234567", address: "Baku" },
        items: [{ variantId, quantity: 5 }],
      },
    });
    assert.equal(sfOrder1.statusCode, 201, sfOrder1.body);
    const order1Id = sfOrder1.json().data.orderId as string;

    // 8. Dispatch order 1 -> on_hand = 25, reserved = 0
    const dispatch = await app.inject({
      method: "PATCH",
      url: `/api/v1/orders/${order1Id}/status`,
      headers,
      payload: { status: "delivered" },
    });
    assert.equal(dispatch.statusCode, 200, dispatch.body);

    // 9. Second order (4 units) then CANCEL -> stock rolls back 100% (reserved = 0, on_hand = 25)
    const sfOrder2 = await app.inject({
      method: "POST",
      url: `/api/v1/storefront/${slug}/orders`,
      payload: {
        customerSnapshot: { fullName: "Leyla H.", phone: "+994559876543" },
        items: [{ variantId, quantity: 4 }],
      },
    });
    assert.equal(sfOrder2.statusCode, 201);
    const order2Id = sfOrder2.json().data.orderId as string;

    const cancel = await app.inject({
      method: "PATCH",
      url: `/api/v1/orders/${order2Id}/status`,
      headers,
      payload: { status: "cancelled" },
    });
    assert.equal(cancel.statusCode, 200);

    // 10. Verify final balance (on_hand=25, reserved=0, available=25) & Analytics
    const bal = await app.inject({
      method: "GET",
      url: "/api/v1/inventory/balances",
      headers,
    });
    assert.equal(bal.statusCode, 200);
    assert.equal(bal.json().data[0].on_hand, 25);
    assert.equal(bal.json().data[0].reserved, 0);
    assert.equal(bal.json().data[0].available, 25);

    const analytics = await app.inject({
      method: "GET",
      url: "/api/v1/analytics/overview",
      headers,
    });
    assert.equal(analytics.statusCode, 200);
    assert.equal(analytics.json().data.sales.gross_revenue, 125); // 5 * 25 AZN
    assert.equal(analytics.json().data.sales.total_cogs, 60); // 5 * 12 AZN weighted avg cost
    assert.equal(analytics.json().data.sales.gross_profit, 65);

    // 11. Cross-tenant isolation check: smoke user cannot access demo-petcare
    const crossTenant = await app.inject({
      method: "GET",
      url: "/api/v1/products",
      headers: { authorization: `Bearer ${token}`, "x-tenant-slug": "demo-petcare" },
    });
    assert.equal(crossTenant.statusCode, 403);

    // Clean up smoke test tenant & user
    await pool.query("DELETE FROM tenants WHERE id = $1", [tenantId]);
    await pool.query("DELETE FROM users WHERE email = $1", [email]);

    console.log("ALL 11 E2E API ASSERTIONS PASSED (Auth, Catalog, WMS, PO/WAC, Storefront, ACID Reserve/Dispatch/Cancel, Analytics, Cross-Tenant 403)");
  } finally {
    await app.close();
    await pool.end();
  }
}

runSmokeTest().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});
