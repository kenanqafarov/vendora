import type { CreateOrderInput } from "@vendora/shared";
import { withTransaction } from "../../db/pool.js";
import { badRequest, conflict, notFound } from "../../lib/errors.js";

export async function createOrderForTenant(params: {
  tenantId: string;
  input: CreateOrderInput;
  createdByUserId: string | null;
  idempotencyKey?: string | null;
}) {
  const { tenantId, input, createdByUserId, idempotencyKey } = params;

  return withTransaction(async (client) => {
    if (idempotencyKey) {
      const existing = await client.query(
        `SELECT * FROM orders WHERE tenant_id = $1 AND idempotency_key = $2`,
        [tenantId, idempotencyKey]
      );
      if (existing.rows[0]) {
        return existing.rows[0];
      }
    }

    // Resolve warehouse (requested or tenant default)
    let warehouseId = input.warehouseId;
    if (!warehouseId) {
      const { rows } = await client.query<{ id: string }>(
        `SELECT id FROM warehouses WHERE tenant_id = $1 AND is_active = TRUE
         ORDER BY is_default DESC, created_at ASC LIMIT 1`,
        [tenantId]
      );
      if (!rows[0]) throw conflict("Tenant has no active warehouse", "NO_WAREHOUSE");
      warehouseId = rows[0].id;
    }

    // Resolve customer info
    let customerId = input.customerId ?? null;
    let customerName = input.customerSnapshot?.fullName ?? "";
    let customerPhone = input.customerSnapshot?.phone ?? "";
    let shippingAddress = input.customerSnapshot?.address ?? null;

    if (customerId) {
      const { rows } = await client.query<{
        id: string;
        full_name: string;
        phone: string;
        address: string | null;
      }>(
        `SELECT id, full_name, phone, address FROM customers WHERE tenant_id = $1 AND id = $2`,
        [tenantId, customerId]
      );
      if (!rows[0]) throw notFound("Customer not found");
      customerName = customerName || rows[0].full_name;
      customerPhone = customerPhone || rows[0].phone;
      shippingAddress = shippingAddress ?? rows[0].address;
    } else {
      if (!customerName || !customerPhone) {
        throw badRequest("customerId or customerSnapshot (fullName, phone) is required");
      }
      // Auto-find or create customer by phone within tenant
      const existingCust = await client.query<{ id: string }>(
        `SELECT id FROM customers WHERE tenant_id = $1 AND phone = $2 LIMIT 1`,
        [tenantId, customerPhone]
      );
      if (existingCust.rows[0]) {
        customerId = existingCust.rows[0].id;
      } else {
        const { rows: newCust } = await client.query<{ id: string }>(
          `INSERT INTO customers (tenant_id, type, full_name, phone, address)
           VALUES ($1, 'b2c', $2, $3, $4) RETURNING id`,
          [tenantId, customerName, customerPhone, shippingAddress]
        );
        customerId = newCust[0]!.id;
      }
    }

    // Aggregate quantities per variant to lock deterministically (sorted by variantId)
    const sortedItems = [...input.items].sort((a, b) => a.variantId.localeCompare(b.variantId));
    let subtotal = 0;
    let totalCost = 0;

    const preparedItems: Array<{
      variantId: string;
      productName: string;
      variantName: string;
      sku: string;
      quantity: number;
      unitPrice: number;
      unitCost: number;
      lineTotal: number;
    }> = [];

    for (const item of sortedItems) {
      const {
        rows: [variant],
      } = await client.query<{
        id: string;
        product_name: string;
        variant_name: string;
        sku: string;
        price: string;
        cost_price: string;
      }>(
        `SELECT v.id, p.name AS product_name, v.name AS variant_name, v.sku, v.price, v.cost_price
         FROM product_variants v
         JOIN products p ON p.id = v.product_id AND p.tenant_id = v.tenant_id
         WHERE v.tenant_id = $1 AND v.id = $2 AND v.is_active = TRUE`,
        [tenantId, item.variantId]
      );
      if (!variant) throw notFound(`Variant ${item.variantId} not found`);

      // Lock inventory balance row
      const {
        rows: [bal],
      } = await client.query<{ on_hand: number; reserved: number }>(
        `SELECT on_hand, reserved FROM inventory_balances
         WHERE tenant_id = $1 AND warehouse_id = $2 AND variant_id = $3
         FOR UPDATE`,
        [tenantId, warehouseId, item.variantId]
      );

      const available = (bal?.on_hand ?? 0) - (bal?.reserved ?? 0);
      if (available < item.quantity) {
        throw conflict(
          `Insufficient stock for ${variant.sku}: requested ${item.quantity}, available ${available}`,
          "INSUFFICIENT_STOCK",
          { sku: variant.sku, requested: item.quantity, available }
        );
      }

      const unitPrice = item.unitPrice ?? Number(variant.price);
      const unitCost = Number(variant.cost_price);
      const lineTotal = Number((unitPrice * item.quantity).toFixed(2));
      subtotal += lineTotal;
      totalCost += Number((unitCost * item.quantity).toFixed(2));

      preparedItems.push({
        variantId: variant.id,
        productName: variant.product_name,
        variantName: variant.variant_name,
        sku: variant.sku,
        quantity: item.quantity,
        unitPrice,
        unitCost,
        lineTotal,
      });
    }

    const orderNumber = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const {
      rows: [order],
    } = await client.query(
      `INSERT INTO orders (
         tenant_id, warehouse_id, customer_id, order_number, channel, status,
         payment_status, payment_method, customer_name, customer_phone, shipping_address,
         subtotal, discount_total, total_amount, total_cost, note, idempotency_key, created_by
       )
       VALUES ($1, $2, $3, $4, $5, 'new', 'unpaid', $6, $7, $8, $9, $10, 0, $10, $11, $12, $13, $14)
       RETURNING *`,
      [
        tenantId,
        warehouseId,
        customerId,
        orderNumber,
        input.channel,
        input.paymentMethod,
        customerName,
        customerPhone,
        shippingAddress,
        Number(subtotal.toFixed(2)),
        Number(totalCost.toFixed(2)),
        input.note ?? null,
        idempotencyKey ?? null,
        createdByUserId,
      ]
    );

    for (const pi of preparedItems) {
      await client.query(
        `INSERT INTO order_items (
           tenant_id, order_id, variant_id, product_name, variant_name, sku,
           quantity, unit_price, unit_cost, line_total
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          tenantId,
          order.id,
          pi.variantId,
          pi.productName,
          pi.variantName,
          pi.sku,
          pi.quantity,
          pi.unitPrice,
          pi.unitCost,
          pi.lineTotal,
        ]
      );

      // Reserve stock atomically
      await client.query(
        `UPDATE inventory_balances
         SET reserved = reserved + $4, updated_at = NOW()
         WHERE tenant_id = $1 AND warehouse_id = $2 AND variant_id = $3`,
        [tenantId, warehouseId, pi.variantId, pi.quantity]
      );

      await client.query(
        `INSERT INTO inventory_movements (
           tenant_id, warehouse_id, variant_id, movement_type, quantity_delta,
           unit_cost, reference_type, reference_id, note, created_by
         )
         VALUES ($1, $2, $3, 'SALE_RESERVE', $4, $5, 'order', $6, $7, $8)`,
        [
          tenantId,
          warehouseId,
          pi.variantId,
          -pi.quantity,
          pi.unitCost,
          order.id,
          `Reserved for ${orderNumber}`,
          createdByUserId,
        ]
      );
    }

    await client.query(
      `INSERT INTO order_status_history (tenant_id, order_id, from_status, to_status, note, changed_by)
       VALUES ($1, $2, NULL, 'new', $3, $4)`,
      [tenantId, order.id, `Created via ${input.channel}`, createdByUserId]
    );

    return { ...order, items: preparedItems };
  });
}
