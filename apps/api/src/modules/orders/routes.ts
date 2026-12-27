import {
  createOrderSchema,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
} from "@vendora/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { pool, withTransaction } from "../../db/pool.js";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { requireRole, requireTenant } from "../../middleware/auth.js";
import { createOrderForTenant } from "./service.js";

const updateStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: z.string().max(500).optional().nullable(),
});

const updatePaymentSchema = z.object({
  paymentStatus: z.enum(PAYMENT_STATUSES),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
});

const PRE_DISPATCH = new Set(["new", "confirmed", "preparing"]);
const DISPATCHED = new Set(["shipped", "delivered"]);

export async function orderRoutes(app: FastifyInstance) {
  app.get("/orders", { preHandler: [requireTenant] }, async (req) => {
    const { status, channel } = req.query as { status?: string; channel?: string };
    const params: unknown[] = [req.auth!.tenantId];
    let filterSql = "";

    if (status) {
      params.push(status);
      filterSql += ` AND o.status = $${params.length}`;
    }
    if (channel) {
      params.push(channel);
      filterSql += ` AND o.channel = $${params.length}`;
    }

    const { rows } = await pool.query(
      `SELECT o.id, o.order_number, o.channel, o.status, o.payment_status, o.payment_method,
              o.customer_name, o.customer_phone, o.shipping_address,
              o.subtotal::float8, o.discount_total::float8, o.total_amount::float8, o.total_cost::float8,
              o.note, o.created_at, o.updated_at, w.name AS warehouse_name
       FROM orders o
       JOIN warehouses w ON w.id = o.warehouse_id AND w.tenant_id = o.tenant_id
       WHERE o.tenant_id = $1 ${filterSql}
       ORDER BY o.created_at DESC
       LIMIT 100`,
      params
    );

    return { data: rows };
  });

  app.get("/orders/:id", { preHandler: [requireTenant] }, async (req) => {
    const { id } = req.params as { id: string };
    const tenantId = req.auth!.tenantId!;

    const { rows: orders } = await pool.query(
      `SELECT * FROM orders WHERE tenant_id = $1 AND id = $2`,
      [tenantId, id]
    );
    if (!orders[0]) throw notFound("Order not found");

    const { rows: items } = await pool.query(
      `SELECT * FROM order_items WHERE tenant_id = $1 AND order_id = $2`,
      [tenantId, id]
    );
    const { rows: history } = await pool.query(
      `SELECT * FROM order_status_history WHERE tenant_id = $1 AND order_id = $2 ORDER BY created_at ASC`,
      [tenantId, id]
    );

    return { data: { ...orders[0], items, history } };
  });

  app.post(
    "/orders",
    { preHandler: [requireRole(["owner", "admin", "sales_operator"])] },
    async (req, reply) => {
      const parsed = createOrderSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const idempotencyKey = (req.headers["idempotency-key"] as string | undefined) ?? null;

      const order = await createOrderForTenant({
        tenantId: req.auth!.tenantId!,
        input: parsed.data,
        createdByUserId: req.auth!.userId,
        idempotencyKey,
      });

      return reply.code(201).send({ data: order });
    }
  );

  // ACID status transition: handles stock dispatch & cancellation rollback
  app.patch(
    "/orders/:id/status",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager", "sales_operator"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const parsed = updateStatusSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const { status: nextStatus, note } = parsed.data;
      const tenantId = req.auth!.tenantId!;
      const userId = req.auth!.userId;

      const updated = await withTransaction(async (client) => {
        const {
          rows: [order],
        } = await client.query<{
          id: string;
          warehouse_id: string;
          order_number: string;
          status: string;
        }>(
          `SELECT id, warehouse_id, order_number, status
           FROM orders WHERE tenant_id = $1 AND id = $2 FOR UPDATE`,
          [tenantId, id]
        );
        if (!order) throw notFound("Order not found");
        if (order.status === nextStatus) return order;
        if (order.status === "cancelled" || order.status === "returned") {
          throw conflict(`Order is already ${order.status} and cannot transition`);
        }

        const { rows: items } = await client.query<{
          variant_id: string;
          quantity: number;
          unit_cost: string;
        }>(
          `SELECT variant_id, quantity, unit_cost FROM order_items
           WHERE tenant_id = $1 AND order_id = $2`,
          [tenantId, id]
        );

        // Pre-dispatch -> Dispatched: deduct on_hand & release reservation
        if (PRE_DISPATCH.has(order.status) && DISPATCHED.has(nextStatus)) {
          for (const item of items) {
            await client.query(
              `UPDATE inventory_balances
               SET on_hand = on_hand - $4,
                   reserved = reserved - $4,
                   updated_at = NOW()
               WHERE tenant_id = $1 AND warehouse_id = $2 AND variant_id = $3`,
              [tenantId, order.warehouse_id, item.variant_id, item.quantity]
            );
            await client.query(
              `INSERT INTO inventory_movements (
                 tenant_id, warehouse_id, variant_id, movement_type, quantity_delta,
                 unit_cost, reference_type, reference_id, note, created_by
               )
               VALUES ($1, $2, $3, 'SALE_DISPATCH', $4, $5, 'order', $6, $7, $8)`,
              [
                tenantId,
                order.warehouse_id,
                item.variant_id,
                -item.quantity,
                Number(item.unit_cost),
                order.id,
                `Dispatched ${order.order_number}`,
                userId,
              ]
            );
          }
        }

        // Pre-dispatch -> Cancelled: 100% stock reservation rollback
        if (PRE_DISPATCH.has(order.status) && nextStatus === "cancelled") {
          for (const item of items) {
            await client.query(
              `UPDATE inventory_balances
               SET reserved = reserved - $4, updated_at = NOW()
               WHERE tenant_id = $1 AND warehouse_id = $2 AND variant_id = $3`,
              [tenantId, order.warehouse_id, item.variant_id, item.quantity]
            );
            await client.query(
              `INSERT INTO inventory_movements (
                 tenant_id, warehouse_id, variant_id, movement_type, quantity_delta,
                 unit_cost, reference_type, reference_id, note, created_by
               )
               VALUES ($1, $2, $3, 'SALE_RELEASE', $4, $5, 'order', $6, $7, $8)`,
              [
                tenantId,
                order.warehouse_id,
                item.variant_id,
                item.quantity,
                Number(item.unit_cost),
                order.id,
                `Cancelled ${order.order_number} — stock released`,
                userId,
              ]
            );
          }
        }

        // Dispatched -> Returned: restock on_hand
        if (DISPATCHED.has(order.status) && nextStatus === "returned") {
          for (const item of items) {
            await client.query(
              `UPDATE inventory_balances
               SET on_hand = on_hand + $4, updated_at = NOW()
               WHERE tenant_id = $1 AND warehouse_id = $2 AND variant_id = $3`,
              [tenantId, order.warehouse_id, item.variant_id, item.quantity]
            );
            await client.query(
              `INSERT INTO inventory_movements (
                 tenant_id, warehouse_id, variant_id, movement_type, quantity_delta,
                 unit_cost, reference_type, reference_id, note, created_by
               )
               VALUES ($1, $2, $3, 'RETURN_RESTOCK', $4, $5, 'order', $6, $7, $8)`,
              [
                tenantId,
                order.warehouse_id,
                item.variant_id,
                item.quantity,
                Number(item.unit_cost),
                order.id,
                `Returned ${order.order_number}`,
                userId,
              ]
            );
          }
        }

        const {
          rows: [done],
        } = await client.query(
          `UPDATE orders SET status = $3, updated_at = NOW()
           WHERE tenant_id = $1 AND id = $2 RETURNING *`,
          [tenantId, id, nextStatus]
        );

        await client.query(
          `INSERT INTO order_status_history (tenant_id, order_id, from_status, to_status, note, changed_by)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [tenantId, id, order.status, nextStatus, note ?? null, userId]
        );

        return done;
      });

      return { data: updated };
    }
  );

  app.patch(
    "/orders/:id/payment",
    { preHandler: [requireRole(["owner", "admin", "sales_operator"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const parsed = updatePaymentSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());

      const { rows } = await pool.query(
        `UPDATE orders
         SET payment_status = $3,
             payment_method = COALESCE($4, payment_method),
             updated_at = NOW()
         WHERE tenant_id = $1 AND id = $2
         RETURNING *`,
        [req.auth!.tenantId, id, parsed.data.paymentStatus, parsed.data.paymentMethod ?? null]
      );
      if (!rows[0]) throw notFound("Order not found");
      return { data: rows[0] };
    }
  );

  // Edit order customer/shipping/channel details
  app.patch(
    "/orders/:id",
    { preHandler: [requireRole(["owner", "admin", "sales_operator"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const body = req.body as {
        customerName?: string;
        customerPhone?: string;
        shippingAddress?: string | null;
        channel?: string;
      };

      const { rows } = await pool.query(
        `UPDATE orders
         SET customer_name = COALESCE($3, customer_name),
             customer_phone = COALESCE($4, customer_phone),
             shipping_address = COALESCE($5, shipping_address),
             channel = COALESCE($6, channel),
             updated_at = NOW()
         WHERE tenant_id = $1 AND id = $2
         RETURNING *`,
        [
          req.auth!.tenantId,
          id,
          body.customerName?.trim() || null,
          body.customerPhone?.trim() || null,
          body.shippingAddress !== undefined ? body.shippingAddress : null,
          body.channel?.trim() || null,
        ]
      );
      if (!rows[0]) throw notFound("Order not found");

      await pool.query(
        `INSERT INTO order_status_history (tenant_id, order_id, from_status, to_status, changed_by, note)
         VALUES ($1, $2, $3, $3, $4, $5)`,
        [
          req.auth!.tenantId,
          id,
          rows[0].status,
          req.auth!.userId,
          "Order details edited",
        ]
      );

      return { data: rows[0] };
    }
  );

  // Add a timeline note without changing order status
  app.post(
    "/orders/:id/notes",
    { preHandler: [requireRole(["owner", "admin", "sales_operator", "warehouse_manager"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const body = req.body as { note?: string };
      const cleanNote = body.note?.trim();
      if (!cleanNote) throw badRequest("Note cannot be empty");

      const existing = await pool.query<{ status: string }>(
        `SELECT status FROM orders WHERE tenant_id = $1 AND id = $2`,
        [req.auth!.tenantId, id]
      );
      const order = existing.rows[0];
      if (!order) throw notFound("Order not found");

      const { rows } = await pool.query(
        `INSERT INTO order_status_history (tenant_id, order_id, from_status, to_status, changed_by, note)
         VALUES ($1, $2, $3, $3, $4, $5)
         RETURNING *`,
        [req.auth!.tenantId, id, order.status, req.auth!.userId, cleanNote]
      );

      return { data: rows[0] };
    }
  );
}
