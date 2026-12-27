import crypto from "node:crypto";
import { pool, withTransaction } from "./pool.js";

function hashDevPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

async function seed() {
  await withTransaction(async (client) => {
    const existing = await client.query(
      "SELECT id FROM tenants WHERE slug = $1",
      ["demo-petcare"]
    );
    if (existing.rowCount && existing.rowCount > 0) {
      console.log("[seed] Demo tenants already exist, skipping.");
      return;
    }

    const passwordHash = hashDevPassword("Vendora123!");

    // Demo User 1 -> Tenant 1 (FMCG / Pet-Care Producer)
    const { rows: [user1] } = await client.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash)
       VALUES ($1, $2, $3) RETURNING id`,
      ["Demo Owner 1", "owner@demopetcare.az", passwordHash]
    );

    const { rows: [tenant1] } = await client.query<{ id: string }>(
      `INSERT INTO tenants (name, slug, currency, theme_config)
       VALUES ($1, $2, 'AZN', $3::jsonb) RETURNING id`,
      [
        "Demo PetCare AZ",
        "demo-petcare",
        JSON.stringify({
          primaryColor: "#0EA5E9",
          accentColor: "#F97316",
          radius: "0.75rem",
          heroTitle: "Balaca dostlarınız üçün təmiz qulluq",
          heroSubtitle: "Azərbaycanda istehsal olunan gündəlik su və qida məhsulları",
          whatsappPhone: "+994501112233",
        }),
      ]
    );

    await client.query(
      `INSERT INTO tenant_memberships (tenant_id, user_id, role) VALUES ($1, $2, 'owner')`,
      [tenant1!.id, user1!.id]
    );

    const { rows: [wh1] } = await client.query<{ id: string }>(
      `INSERT INTO warehouses (tenant_id, name, code, address, is_default)
       VALUES ($1, 'Mərkəzi Anbar', 'WH-MAIN', 'Bakı, Nərimanov r.', TRUE) RETURNING id`,
      [tenant1!.id]
    );

    const { rows: [cat1] } = await client.query<{ id: string }>(
      `INSERT INTO categories (tenant_id, name, slug, sort_order)
       VALUES ($1, 'İçməli Su', 'icmeli-su', 1) RETURNING id`,
      [tenant1!.id]
    );

    const { rows: [prod1] } = await client.query<{ id: string }>(
      `INSERT INTO products (tenant_id, category_id, name, slug, description)
       VALUES ($1, $2, 'Pişiklər üçün İçməli Su 200 mL', 'pisikler-ucun-su-200ml', 'Əlavə maddəsiz, gəzinti üçün hazır qablaşdırma.')
       RETURNING id`,
      [tenant1!.id, cat1!.id]
    );

    const { rows: [var1] } = await client.query<{ id: string }>(
      `INSERT INTO product_variants (tenant_id, product_id, name, sku, unit, pack_size, cost_price, price, wholesale_price, reorder_point, track_expiry)
       VALUES ($1, $2, '1 ədəd (200 mL)', 'PC-WAT-200-1', 'pcs', 1, 0.45, 1.50, 0.95, 50, TRUE)
       RETURNING id`,
      [tenant1!.id, prod1!.id]
    );

    await client.query(
      `INSERT INTO inventory_balances (tenant_id, warehouse_id, variant_id, on_hand, reserved, incoming)
       VALUES ($1, $2, $3, 400, 0, 0)`,
      [tenant1!.id, wh1!.id, var1!.id]
    );

    await client.query(
      `INSERT INTO inventory_movements (tenant_id, warehouse_id, variant_id, movement_type, quantity_delta, unit_cost, reason_code, note, created_by)
       VALUES ($1, $2, $3, 'ADJUSTMENT', 400, 0.45, 'opening_balance', 'Initial seed stock', $4)`,
      [tenant1!.id, wh1!.id, var1!.id, user1!.id]
    );

    // Demo User 2 -> Tenant 2 (Apparel / Retail Boutique)
    const { rows: [user2] } = await client.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash)
       VALUES ($1, $2, $3) RETURNING id`,
      ["Demo Owner 2", "owner@urbanwear.az", passwordHash]
    );

    const { rows: [tenant2] } = await client.query<{ id: string }>(
      `INSERT INTO tenants (name, slug, currency, theme_config)
       VALUES ($1, $2, 'AZN', $3::jsonb) RETURNING id`,
      [
        "UrbanWear Baku",
        "urbanwear",
        JSON.stringify({
          primaryColor: "#18181B",
          accentColor: "#18181B",
          radius: "0.375rem",
          heroTitle: "Minimalist Gündəlik Kolleksiya",
          heroSubtitle: "Yeni mövsüm geyimləri — Bakı daxili sürətli çatdırılma",
          whatsappPhone: "+994552223344",
        }),
      ]
    );

    await client.query(
      `INSERT INTO tenant_memberships (tenant_id, user_id, role) VALUES ($1, $2, 'owner')`,
      [tenant2!.id, user2!.id]
    );

    await client.query(
      `INSERT INTO warehouses (tenant_id, name, code, address, is_default)
       VALUES ($1, '28 May Mağaza Anbarı', 'WH-28MAY', 'Bakı, 28 May', TRUE)`,
      [tenant2!.id]
    );

    console.log("[seed] Seeded 2 isolated demo tenants: demo-petcare, urbanwear");
  });
}

seed()
  .catch((err) => {
    console.error("[seed] Failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
