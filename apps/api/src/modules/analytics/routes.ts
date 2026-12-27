import type { FastifyInstance } from "fastify";
import { pool } from "../../db/pool.js";
import { requireTenant } from "../../middleware/auth.js";

export async function analyticsRoutes(app: FastifyInstance) {
  app.get("/analytics/overview", { preHandler: [requireTenant] }, async (req) => {
    const tenantId = req.auth!.tenantId!;

    const [salesRes, invRes, lowStockRes, topProductsRes] = await Promise.all([
      pool.query(
        `SELECT
           COUNT(*) FILTER (WHERE status <> 'cancelled')::int AS active_orders,
           COUNT(*) FILTER (WHERE status = 'new')::int AS pending_orders,
           COALESCE(SUM(total_amount) FILTER (WHERE status <> 'cancelled'), 0)::float8 AS gross_revenue,
           COALESCE(SUM(total_cost) FILTER (WHERE status <> 'cancelled'), 0)::float8 AS total_cogs,
           COALESCE(SUM(total_amount - total_cost) FILTER (WHERE status <> 'cancelled'), 0)::float8 AS gross_profit
         FROM orders
         WHERE tenant_id = $1`,
        [tenantId]
      ),
      pool.query(
        `SELECT
           COALESCE(SUM(b.on_hand), 0)::int AS total_units_on_hand,
           COALESCE(SUM(b.reserved), 0)::int AS total_units_reserved,
           COALESCE(SUM(b.incoming), 0)::int AS total_units_incoming,
           COALESCE(ROUND(SUM(b.on_hand * v.cost_price)::numeric, 2), 0)::float8 AS inventory_value
         FROM inventory_balances b
         JOIN product_variants v ON v.id = b.variant_id AND v.tenant_id = b.tenant_id
         WHERE b.tenant_id = $1`,
        [tenantId]
      ),
      pool.query(
        `SELECT b.warehouse_id, w.name AS warehouse_name, v.id AS variant_id,
                p.name AS product_name, v.name AS variant_name, v.sku,
                (b.on_hand - b.reserved)::int AS available, v.reorder_point
         FROM inventory_balances b
         JOIN warehouses w ON w.id = b.warehouse_id AND w.tenant_id = b.tenant_id
         JOIN product_variants v ON v.id = b.variant_id AND v.tenant_id = b.tenant_id
         JOIN products p ON p.id = v.product_id AND p.tenant_id = b.tenant_id
         WHERE b.tenant_id = $1 AND (b.on_hand - b.reserved) <= v.reorder_point
         ORDER BY available ASC
         LIMIT 10`,
        [tenantId]
      ),
      pool.query(
        `SELECT oi.variant_id, oi.product_name, oi.variant_name, oi.sku,
                SUM(oi.quantity)::int AS units_sold,
                SUM(oi.line_total)::float8 AS revenue
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id AND o.tenant_id = oi.tenant_id
         WHERE oi.tenant_id = $1 AND o.status <> 'cancelled'
         GROUP BY oi.variant_id, oi.product_name, oi.variant_name, oi.sku
         ORDER BY revenue DESC
         LIMIT 5`,
        [tenantId]
      ),
    ]);

    return {
      data: {
        sales: salesRes.rows[0],
        inventory: invRes.rows[0],
        lowStockAlerts: lowStockRes.rows,
        topProducts: topProductsRes.rows,
      },
    };
  });
}
