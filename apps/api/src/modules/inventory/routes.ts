import { createWarehouseSchema, stockAdjustmentSchema } from "@vendora/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { pool, withTransaction } from "../../db/pool.js";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { requireRole, requireTenant } from "../../middleware/auth.js";

const createTransferSchema = z.object({
  fromWarehouseId: z.string().uuid(),
  toWarehouseId: z.string().uuid(),
  note: z.string().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
});

export async function inventoryRoutes(app: FastifyInstance) {
  // ---- Warehouses ----
  app.get("/warehouses", { preHandler: [requireTenant] }, async (req) => {
    const { rows } = await pool.query(
      `SELECT id, name, code, address, is_default, is_active, created_at
       FROM warehouses
       WHERE tenant_id = $1
       ORDER BY is_default DESC, name ASC`,
      [req.auth!.tenantId]
    );
    return { data: rows };
  });

  app.post(
    "/warehouses",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req, reply) => {
      const parsed = createWarehouseSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const { name, code, address, isDefault } = parsed.data;
      const tenantId = req.auth!.tenantId!;

      try {
        const warehouse = await withTransaction(async (client) => {
          if (isDefault) {
            await client.query(
              "UPDATE warehouses SET is_default = FALSE WHERE tenant_id = $1",
              [tenantId]
            );
          }
          const { rows } = await client.query(
            `INSERT INTO warehouses (tenant_id, name, code, address, is_default)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, name, code, address, is_default, is_active, created_at`,
            [tenantId, name, code.toUpperCase(), address ?? null, isDefault]
          );
          return rows[0];
        });
        return reply.code(201).send({ data: warehouse });
      } catch (err: unknown) {
        if ((err as { code?: string }).code === "23505") {
          throw conflict("Warehouse code already exists", "WAREHOUSE_CODE_EXISTS");
        }
        throw err;
      }
    }
  );

  // ---- Inventory Balances (Multi-Warehouse) ----
  app.get("/inventory/balances", { preHandler: [requireTenant] }, async (req) => {
    const { warehouseId, lowStockOnly } = req.query as {
      warehouseId?: string;
      lowStockOnly?: string;
    };

    const params: unknown[] = [req.auth!.tenantId];
    let filterSql = "";
    if (warehouseId) {
      params.push(warehouseId);
      filterSql += ` AND b.warehouse_id = $${params.length}`;
    }
    if (lowStockOnly === "true") {
      filterSql += ` AND (b.on_hand - b.reserved) <= v.reorder_point`;
    }

    const { rows } = await pool.query(
      `SELECT b.warehouse_id, w.name AS warehouse_name, w.code AS warehouse_code,
              b.variant_id, p.name AS product_name, v.name AS variant_name, v.sku, v.unit,
              b.on_hand, b.reserved, (b.on_hand - b.reserved) AS available, b.incoming,
              v.reorder_point, v.cost_price::float8,
              ((b.on_hand - b.reserved) <= v.reorder_point) AS is_low_stock,
              ROUND((b.on_hand * v.cost_price)::numeric, 2)::float8 AS stock_value,
              b.updated_at
       FROM inventory_balances b
       JOIN warehouses w ON w.id = b.warehouse_id AND w.tenant_id = b.tenant_id
       JOIN product_variants v ON v.id = b.variant_id AND v.tenant_id = b.tenant_id
       JOIN products p ON p.id = v.product_id AND p.tenant_id = b.tenant_id
       WHERE b.tenant_id = $1 ${filterSql}
       ORDER BY is_low_stock DESC, p.name ASC, v.name ASC`,
      params
    );

    return { data: rows };
  });

  // ---- Append-Only Ledger ----
  app.get("/inventory/movements", { preHandler: [requireTenant] }, async (req) => {
    const { variantId, warehouseId, limit } = req.query as {
      variantId?: string;
      warehouseId?: string;
      limit?: string;
    };
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    const params: unknown[] = [req.auth!.tenantId];
    let filterSql = "";

    if (variantId) {
      params.push(variantId);
      filterSql += ` AND m.variant_id = $${params.length}`;
    }
    if (warehouseId) {
      params.push(warehouseId);
      filterSql += ` AND m.warehouse_id = $${params.length}`;
    }
    params.push(safeLimit);

    const { rows } = await pool.query(
      `SELECT m.id, m.warehouse_id, w.name AS warehouse_name,
              m.variant_id, v.sku, p.name AS product_name, v.name AS variant_name,
              m.movement_type, m.quantity_delta, m.unit_cost::float8,
              m.reason_code, m.reference_type, m.reference_id, m.note, m.created_at
       FROM inventory_movements m
       JOIN warehouses w ON w.id = m.warehouse_id AND w.tenant_id = m.tenant_id
       JOIN product_variants v ON v.id = m.variant_id AND v.tenant_id = m.tenant_id
       JOIN products p ON p.id = v.product_id AND p.tenant_id = m.tenant_id
       WHERE m.tenant_id = $1 ${filterSql}
       ORDER BY m.created_at DESC
       LIMIT $${params.length}`,
      params
    );
    return { data: rows };
  });

  // ---- ACID Stock Adjustment / Opening Balance / Stocktake ----
  app.post(
    "/inventory/adjustments",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req, reply) => {
      const parsed = stockAdjustmentSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const { warehouseId, variantId, quantityDelta, reason, unitCost, batchCode, expiryDate, note } =
        parsed.data;
      const tenantId = req.auth!.tenantId!;
      const userId = req.auth!.userId;

      const result = await withTransaction(async (client) => {
        const wh = await client.query(
          "SELECT id FROM warehouses WHERE tenant_id = $1 AND id = $2",
          [tenantId, warehouseId]
        );
        if (!wh.rowCount) throw notFound("Warehouse not found");

        const vr = await client.query<{ id: string; cost_price: string }>(
          "SELECT id, cost_price FROM product_variants WHERE tenant_id = $1 AND id = $2",
          [tenantId, variantId]
        );
        if (!vr.rowCount) throw notFound("Product variant not found");

        await client.query(
          `INSERT INTO inventory_balances (tenant_id, warehouse_id, variant_id, on_hand, reserved, incoming)
           VALUES ($1, $2, $3, 0, 0, 0)
           ON CONFLICT (tenant_id, warehouse_id, variant_id) DO NOTHING`,
          [tenantId, warehouseId, variantId]
        );

        const {
          rows: [bal],
        } = await client.query<{ on_hand: number; reserved: number; incoming: number }>(
          `SELECT on_hand, reserved, incoming
           FROM inventory_balances
           WHERE tenant_id = $1 AND warehouse_id = $2 AND variant_id = $3
           FOR UPDATE`,
          [tenantId, warehouseId, variantId]
        );

        const nextOnHand = bal!.on_hand + quantityDelta;
        if (nextOnHand < bal!.reserved) {
          throw conflict(
            `Adjustment would make on_hand (${nextOnHand}) less than reserved (${bal!.reserved})`,
            "INSUFFICIENT_AVAILABLE_STOCK"
          );
        }

        let batchId: string | null = null;
        if (batchCode) {
          const {
            rows: [batch],
          } = await client.query<{ id: string }>(
            `INSERT INTO inventory_batches (tenant_id, warehouse_id, variant_id, batch_code, expiry_date, quantity_on_hand)
             VALUES ($1, $2, $3, $4, $5, GREATEST($6, 0))
             ON CONFLICT (tenant_id, warehouse_id, variant_id, batch_code)
             DO UPDATE SET quantity_on_hand = GREATEST(inventory_batches.quantity_on_hand + $6, 0),
                           expiry_date = COALESCE($5, inventory_batches.expiry_date)
             RETURNING id`,
            [tenantId, warehouseId, variantId, batchCode, expiryDate ?? null, quantityDelta]
          );
          batchId = batch!.id;
        }

        await client.query(
          `UPDATE inventory_balances
           SET on_hand = $4, updated_at = NOW()
           WHERE tenant_id = $1 AND warehouse_id = $2 AND variant_id = $3`,
          [tenantId, warehouseId, variantId, nextOnHand]
        );

        const movementType = reason === "count_correction" ? "STOCKTAKE" : "ADJUSTMENT";
        const effectiveCost = unitCost ?? Number(vr.rows[0]!.cost_price);

        const {
          rows: [movement],
        } = await client.query(
          `INSERT INTO inventory_movements (
             tenant_id, warehouse_id, variant_id, batch_id, movement_type,
             quantity_delta, unit_cost, reason_code, note, created_by
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING id, movement_type, quantity_delta, unit_cost::float8, reason_code, created_at`,
          [
            tenantId,
            warehouseId,
            variantId,
            batchId,
            movementType,
            quantityDelta,
            effectiveCost,
            reason,
            note ?? null,
            userId,
          ]
        );

        return {
          balance: {
            warehouseId,
            variantId,
            onHand: nextOnHand,
            reserved: bal!.reserved,
            available: nextOnHand - bal!.reserved,
            incoming: bal!.incoming,
          },
          movement,
        };
      });

      return reply.code(201).send({ data: result });
    }
  );

  // ---- Inter-Warehouse Transfers ----
  app.get("/inventory/transfers", { preHandler: [requireTenant] }, async (req) => {
    const { rows } = await pool.query(
      `SELECT t.id, t.transfer_number, t.status, t.note, t.created_at, t.updated_at,
              wf.name AS from_warehouse_name, wt.name AS to_warehouse_name
       FROM stock_transfers t
       JOIN warehouses wf ON wf.id = t.from_warehouse_id AND wf.tenant_id = t.tenant_id
       JOIN warehouses wt ON wt.id = t.to_warehouse_id AND wt.tenant_id = t.tenant_id
       WHERE t.tenant_id = $1
       ORDER BY t.created_at DESC`,
      [req.auth!.tenantId]
    );
    return { data: rows };
  });

  app.post(
    "/inventory/transfers",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req, reply) => {
      const parsed = createTransferSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const { fromWarehouseId, toWarehouseId, note, items } = parsed.data;
      if (fromWarehouseId === toWarehouseId) {
        throw badRequest("Source and destination warehouses must be different");
      }
      const tenantId = req.auth!.tenantId!;
      const transferNumber = `TR-${Date.now().toString().slice(-6)}`;

      const transfer = await withTransaction(async (client) => {
        const {
          rows: [t],
        } = await client.query(
          `INSERT INTO stock_transfers (tenant_id, from_warehouse_id, to_warehouse_id, transfer_number, status, note, created_by)
           VALUES ($1, $2, $3, $4, 'draft', $5, $6)
           RETURNING *`,
          [tenantId, fromWarehouseId, toWarehouseId, transferNumber, note ?? null, req.auth!.userId]
        );
        for (const item of items) {
          await client.query(
            `INSERT INTO stock_transfer_items (tenant_id, transfer_id, variant_id, quantity)
             VALUES ($1, $2, $3, $4)`,
            [tenantId, t.id, item.variantId, item.quantity]
          );
        }
        return t;
      });

      return reply.code(201).send({ data: transfer });
    }
  );

  app.post(
    "/inventory/transfers/:id/dispatch",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const tenantId = req.auth!.tenantId!;

      const updated = await withTransaction(async (client) => {
        const {
          rows: [transfer],
        } = await client.query(
          `SELECT * FROM stock_transfers WHERE tenant_id = $1 AND id = $2 FOR UPDATE`,
          [tenantId, id]
        );
        if (!transfer) throw notFound("Transfer not found");
        if (transfer.status !== "draft") {
          throw conflict("Only draft transfers can be dispatched");
        }

        const { rows: items } = await client.query<{ variant_id: string; quantity: number }>(
          `SELECT variant_id, quantity FROM stock_transfer_items WHERE tenant_id = $1 AND transfer_id = $2`,
          [tenantId, id]
        );

        for (const item of items) {
          const {
            rows: [bal],
          } = await client.query<{ on_hand: number; reserved: number }>(
            `SELECT on_hand, reserved FROM inventory_balances
             WHERE tenant_id = $1 AND warehouse_id = $2 AND variant_id = $3
             FOR UPDATE`,
            [tenantId, transfer.from_warehouse_id, item.variant_id]
          );
          const available = (bal?.on_hand ?? 0) - (bal?.reserved ?? 0);
          if (available < item.quantity) {
            throw conflict("Insufficient stock in source warehouse", "INSUFFICIENT_STOCK");
          }

          await client.query(
            `UPDATE inventory_balances SET on_hand = on_hand - $4, updated_at = NOW()
             WHERE tenant_id = $1 AND warehouse_id = $2 AND variant_id = $3`,
            [tenantId, transfer.from_warehouse_id, item.variant_id, item.quantity]
          );

          await client.query(
            `INSERT INTO inventory_balances (tenant_id, warehouse_id, variant_id, on_hand, reserved, incoming)
             VALUES ($1, $2, $3, 0, 0, $4)
             ON CONFLICT (tenant_id, warehouse_id, variant_id)
             DO UPDATE SET incoming = inventory_balances.incoming + $4, updated_at = NOW()`,
            [tenantId, transfer.to_warehouse_id, item.variant_id, item.quantity]
          );

          await client.query(
            `INSERT INTO inventory_movements (
               tenant_id, warehouse_id, variant_id, movement_type, quantity_delta,
               reference_type, reference_id, created_by
             )
             VALUES ($1, $2, $3, 'TRANSFER_OUT', $4, 'stock_transfer', $5, $6)`,
            [tenantId, transfer.from_warehouse_id, item.variant_id, -item.quantity, id, req.auth!.userId]
          );
        }

        const {
          rows: [done],
        } = await client.query(
          `UPDATE stock_transfers SET status = 'in_transit', updated_at = NOW()
           WHERE tenant_id = $1 AND id = $2 RETURNING *`,
          [tenantId, id]
        );
        return done;
      });

      return { data: updated };
    }
  );

  app.post(
    "/inventory/transfers/:id/receive",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const tenantId = req.auth!.tenantId!;

      const updated = await withTransaction(async (client) => {
        const {
          rows: [transfer],
        } = await client.query(
          `SELECT * FROM stock_transfers WHERE tenant_id = $1 AND id = $2 FOR UPDATE`,
          [tenantId, id]
        );
        if (!transfer) throw notFound("Transfer not found");
        if (transfer.status !== "in_transit") {
          throw conflict("Only in-transit transfers can be received");
        }

        const { rows: items } = await client.query<{ variant_id: string; quantity: number }>(
          `SELECT variant_id, quantity FROM stock_transfer_items WHERE tenant_id = $1 AND transfer_id = $2`,
          [tenantId, id]
        );

        for (const item of items) {
          await client.query(
            `UPDATE inventory_balances
             SET on_hand = on_hand + $4,
                 incoming = GREATEST(incoming - $4, 0),
                 updated_at = NOW()
             WHERE tenant_id = $1 AND warehouse_id = $2 AND variant_id = $3`,
            [tenantId, transfer.to_warehouse_id, item.variant_id, item.quantity]
          );

          await client.query(
            `INSERT INTO inventory_movements (
               tenant_id, warehouse_id, variant_id, movement_type, quantity_delta,
               reference_type, reference_id, created_by
             )
             VALUES ($1, $2, $3, 'TRANSFER_IN', $4, 'stock_transfer', $5, $6)`,
            [tenantId, transfer.to_warehouse_id, item.variant_id, item.quantity, id, req.auth!.userId]
          );
        }

        const {
          rows: [done],
        } = await client.query(
          `UPDATE stock_transfers SET status = 'received', updated_at = NOW()
           WHERE tenant_id = $1 AND id = $2 RETURNING *`,
          [tenantId, id]
        );
        return done;
      });

      return { data: updated };
    }
  );
}
