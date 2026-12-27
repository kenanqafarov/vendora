import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { pool, withTransaction } from "../../db/pool.js";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { requireRole, requireTenant } from "../../middleware/auth.js";

const createSupplierSchema = z.object({
  name: z.string().min(2).max(160),
  contactName: z.string().max(160).optional().nullable(),
  phone: z.string().max(32).optional().nullable(),
  email: z.string().email().optional().nullable(),
  taxId: z.string().max(40).optional().nullable(),
  address: z.string().max(300).optional().nullable(),
});

const createPoSchema = z.object({
  warehouseId: z.string().uuid(),
  supplierId: z.string().uuid(),
  expectedAt: z.string().datetime().optional().nullable(),
  note: z.string().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        orderedQty: z.number().int().positive(),
        unitCost: z.number().nonnegative(),
      })
    )
    .min(1),
});

const receivePoSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        receiveQty: z.number().int().positive(),
        batchCode: z.string().max(80).optional().nullable(),
        expiryDate: z.string().date().optional().nullable(),
      })
    )
    .min(1),
});

export async function purchasingRoutes(app: FastifyInstance) {
  app.get("/suppliers", { preHandler: [requireTenant] }, async (req) => {
    const { rows } = await pool.query(
      `SELECT id, name, contact_name, phone, email, tax_id, address, created_at
       FROM suppliers WHERE tenant_id = $1 ORDER BY name ASC`,
      [req.auth!.tenantId]
    );
    return { data: rows };
  });

  app.post(
    "/suppliers",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req, reply) => {
      const parsed = createSupplierSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const { name, contactName, phone, email, taxId, address } = parsed.data;

      const { rows } = await pool.query(
        `INSERT INTO suppliers (tenant_id, name, contact_name, phone, email, tax_id, address)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [req.auth!.tenantId, name, contactName ?? null, phone ?? null, email ?? null, taxId ?? null, address ?? null]
      );
      return reply.code(201).send({ data: rows[0] });
    }
  );

  app.get("/purchase-orders", { preHandler: [requireTenant] }, async (req) => {
    const { rows } = await pool.query(
      `SELECT po.id, po.po_number, po.status, po.total_cost::float8, po.expected_at,
              po.note, po.created_at, s.name AS supplier_name, w.name AS warehouse_name
       FROM purchase_orders po
       JOIN suppliers s ON s.id = po.supplier_id AND s.tenant_id = po.tenant_id
       JOIN warehouses w ON w.id = po.warehouse_id AND w.tenant_id = po.tenant_id
       WHERE po.tenant_id = $1
       ORDER BY po.created_at DESC`,
      [req.auth!.tenantId]
    );
    return { data: rows };
  });

  app.get("/purchase-orders/:id", { preHandler: [requireTenant] }, async (req) => {
    const { id } = req.params as { id: string };
    const tenantId = req.auth!.tenantId!;
    const { rows: pos } = await pool.query(
      `SELECT po.*, s.name AS supplier_name, w.name AS warehouse_name
       FROM purchase_orders po
       JOIN suppliers s ON s.id = po.supplier_id AND s.tenant_id = po.tenant_id
       JOIN warehouses w ON w.id = po.warehouse_id AND w.tenant_id = po.tenant_id
       WHERE po.tenant_id = $1 AND po.id = $2`,
      [tenantId, id]
    );
    if (!pos[0]) throw notFound("Purchase order not found");

    const { rows: items } = await pool.query(
      `SELECT poi.id, poi.variant_id, poi.ordered_qty, poi.received_qty, poi.unit_cost::float8,
              p.name AS product_name, v.name AS variant_name, v.sku
       FROM purchase_order_items poi
       JOIN product_variants v ON v.id = poi.variant_id AND v.tenant_id = poi.tenant_id
       JOIN products p ON p.id = v.product_id AND p.tenant_id = v.tenant_id
       WHERE poi.tenant_id = $1 AND poi.purchase_order_id = $2`,
      [tenantId, id]
    );

    return { data: { ...pos[0], items } };
  });

  app.post(
    "/purchase-orders",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req, reply) => {
      const parsed = createPoSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const { warehouseId, supplierId, expectedAt, note, items } = parsed.data;
      const tenantId = req.auth!.tenantId!;
      const poNumber = `PO-${Date.now().toString().slice(-6)}`;
      const totalCost = items.reduce((sum, i) => sum + i.orderedQty * i.unitCost, 0);

      const po = await withTransaction(async (client) => {
        const {
          rows: [created],
        } = await client.query(
          `INSERT INTO purchase_orders (tenant_id, warehouse_id, supplier_id, po_number, status, expected_at, total_cost, note, created_by)
           VALUES ($1, $2, $3, $4, 'draft', $5, $6, $7, $8)
           RETURNING *`,
          [tenantId, warehouseId, supplierId, poNumber, expectedAt ?? null, totalCost, note ?? null, req.auth!.userId]
        );
        for (const item of items) {
          await client.query(
            `INSERT INTO purchase_order_items (tenant_id, purchase_order_id, variant_id, ordered_qty, received_qty, unit_cost)
             VALUES ($1, $2, $3, $4, 0, $5)`,
            [tenantId, created.id, item.variantId, item.orderedQty, item.unitCost]
          );
        }
        return created;
      });

      return reply.code(201).send({ data: po });
    }
  );

  app.post(
    "/purchase-orders/:id/order",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const tenantId = req.auth!.tenantId!;

      const updated = await withTransaction(async (client) => {
        const {
          rows: [po],
        } = await client.query(
          `SELECT * FROM purchase_orders WHERE tenant_id = $1 AND id = $2 FOR UPDATE`,
          [tenantId, id]
        );
        if (!po) throw notFound("Purchase order not found");
        if (po.status !== "draft") throw conflict("Only draft POs can be marked as ordered");

        const { rows: items } = await client.query<{ variant_id: string; ordered_qty: number }>(
          `SELECT variant_id, ordered_qty FROM purchase_order_items WHERE tenant_id = $1 AND purchase_order_id = $2`,
          [tenantId, id]
        );

        for (const item of items) {
          await client.query(
            `INSERT INTO inventory_balances (tenant_id, warehouse_id, variant_id, on_hand, reserved, incoming)
             VALUES ($1, $2, $3, 0, 0, $4)
             ON CONFLICT (tenant_id, warehouse_id, variant_id)
             DO UPDATE SET incoming = inventory_balances.incoming + $4, updated_at = NOW()`,
            [tenantId, po.warehouse_id, item.variant_id, item.ordered_qty]
          );
        }

        const {
          rows: [done],
        } = await client.query(
          `UPDATE purchase_orders SET status = 'ordered', updated_at = NOW()
           WHERE tenant_id = $1 AND id = $2 RETURNING *`,
          [tenantId, id]
        );
        return done;
      });

      return { data: updated };
    }
  );

  // ACID Goods Receipt: updates on_hand, incoming, weighted average cost_price, batches, and ledger
  app.post(
    "/purchase-orders/:id/receive",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const parsed = receivePoSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const tenantId = req.auth!.tenantId!;

      const updated = await withTransaction(async (client) => {
        const {
          rows: [po],
        } = await client.query(
          `SELECT * FROM purchase_orders WHERE tenant_id = $1 AND id = $2 FOR UPDATE`,
          [tenantId, id]
        );
        if (!po) throw notFound("Purchase order not found");
        if (po.status !== "ordered" && po.status !== "partially_received") {
          throw conflict("PO must be ordered or partially_received to receive goods");
        }

        for (const rec of parsed.data.items) {
          const {
            rows: [poItem],
          } = await client.query<{
            id: string;
            ordered_qty: number;
            received_qty: number;
            unit_cost: string;
          }>(
            `SELECT id, ordered_qty, received_qty, unit_cost
             FROM purchase_order_items
             WHERE tenant_id = $1 AND purchase_order_id = $2 AND variant_id = $3
             FOR UPDATE`,
            [tenantId, id, rec.variantId]
          );
          if (!poItem) throw notFound(`Variant ${rec.variantId} is not in this PO`);
          const remaining = poItem.ordered_qty - poItem.received_qty;
          if (rec.receiveQty > remaining) {
            throw conflict(`Cannot receive ${rec.receiveQty}; only ${remaining} remaining`);
          }

          const receiptUnitCost = Number(poItem.unit_cost);

          // Lock variant & compute weighted average cost across tenant stock
          const {
            rows: [variantStats],
          } = await client.query<{ current_stock: number; current_cost: number }>(
            `SELECT COALESCE(SUM(b.on_hand), 0)::int AS current_stock, v.cost_price::float8 AS current_cost
             FROM product_variants v
             LEFT JOIN inventory_balances b ON b.tenant_id = v.tenant_id AND b.variant_id = v.id
             WHERE v.tenant_id = $1 AND v.id = $2
             GROUP BY v.id`,
            [tenantId, rec.variantId]
          );

          const prevQty = variantStats?.current_stock ?? 0;
          const prevCost = variantStats?.current_cost ?? 0;
          const newWeightedCost =
            prevQty + rec.receiveQty > 0
              ? Number(
                  (
                    (prevQty * prevCost + rec.receiveQty * receiptUnitCost) /
                    (prevQty + rec.receiveQty)
                  ).toFixed(2)
                )
              : receiptUnitCost;

          await client.query(
            `UPDATE product_variants SET cost_price = $3, updated_at = NOW()
             WHERE tenant_id = $1 AND id = $2`,
            [tenantId, rec.variantId, newWeightedCost]
          );

          await client.query(
            `INSERT INTO inventory_balances (tenant_id, warehouse_id, variant_id, on_hand, reserved, incoming)
             VALUES ($1, $2, $3, $4, 0, 0)
             ON CONFLICT (tenant_id, warehouse_id, variant_id)
             DO UPDATE SET on_hand = inventory_balances.on_hand + $4,
                           incoming = GREATEST(inventory_balances.incoming - $4, 0),
                           updated_at = NOW()`,
            [tenantId, po.warehouse_id, rec.variantId, rec.receiveQty]
          );

          let batchId: string | null = null;
          if (rec.batchCode) {
            const {
              rows: [batch],
            } = await client.query<{ id: string }>(
              `INSERT INTO inventory_batches (tenant_id, warehouse_id, variant_id, batch_code, expiry_date, quantity_on_hand)
               VALUES ($1, $2, $3, $4, $5, $6)
               ON CONFLICT (tenant_id, warehouse_id, variant_id, batch_code)
               DO UPDATE SET quantity_on_hand = inventory_batches.quantity_on_hand + $6
               RETURNING id`,
              [tenantId, po.warehouse_id, rec.variantId, rec.batchCode, rec.expiryDate ?? null, rec.receiveQty]
            );
            batchId = batch!.id;
          }

          await client.query(
            `UPDATE purchase_order_items SET received_qty = received_qty + $3
             WHERE tenant_id = $1 AND id = $2`,
            [tenantId, poItem.id, rec.receiveQty]
          );

          await client.query(
            `INSERT INTO inventory_movements (
               tenant_id, warehouse_id, variant_id, batch_id, movement_type,
               quantity_delta, unit_cost, reference_type, reference_id, created_by
             )
             VALUES ($1, $2, $3, $4, 'PURCHASE_RECEIPT', $5, $6, 'purchase_order', $7, $8)`,
            [
              tenantId,
              po.warehouse_id,
              rec.variantId,
              batchId,
              rec.receiveQty,
              receiptUnitCost,
              id,
              req.auth!.userId,
            ]
          );
        }

        const {
          rows: [totals],
        } = await client.query<{ pending: number }>(
          `SELECT SUM(ordered_qty - received_qty)::int AS pending
           FROM purchase_order_items WHERE tenant_id = $1 AND purchase_order_id = $2`,
          [tenantId, id]
        );
        const nextStatus = (totals?.pending ?? 0) === 0 ? "received" : "partially_received";

        const {
          rows: [done],
        } = await client.query(
          `UPDATE purchase_orders SET status = $3, updated_at = NOW()
           WHERE tenant_id = $1 AND id = $2 RETURNING *`,
          [tenantId, id, nextStatus]
        );
        return done;
      });

      return { data: updated };
    }
  );
}
