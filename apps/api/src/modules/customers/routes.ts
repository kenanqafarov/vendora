import { createCustomerSchema } from "@vendora/shared";
import type { FastifyInstance } from "fastify";
import { pool } from "../../db/pool.js";
import { badRequest } from "../../lib/errors.js";
import { requireRole, requireTenant } from "../../middleware/auth.js";

export async function customerRoutes(app: FastifyInstance) {
  app.get("/customers", { preHandler: [requireTenant] }, async (req) => {
    const { type, q } = req.query as { type?: string; q?: string };
    const params: unknown[] = [req.auth!.tenantId];
    let filterSql = "";

    if (type === "b2c" || type === "b2b") {
      params.push(type);
      filterSql += ` AND c.type = $${params.length}`;
    }
    if (q && q.trim()) {
      params.push(`%${q.trim()}%`);
      filterSql += ` AND (c.full_name ILIKE $${params.length} OR c.phone ILIKE $${params.length} OR COALESCE(c.company_name, '') ILIKE $${params.length})`;
    }

    const { rows } = await pool.query(
      `SELECT c.id, c.type, c.full_name, c.company_name, c.tax_id, c.phone, c.email,
              c.address, c.note, c.created_at,
              COUNT(o.id)::int AS order_count,
              COALESCE(SUM(o.total_amount), 0)::float8 AS total_spent
       FROM customers c
       LEFT JOIN orders o ON o.customer_id = c.id AND o.tenant_id = c.tenant_id AND o.status <> 'cancelled'
       WHERE c.tenant_id = $1 ${filterSql}
       GROUP BY c.id
       ORDER BY c.created_at DESC`,
      params
    );

    return { data: rows };
  });

  app.post(
    "/customers",
    { preHandler: [requireRole(["owner", "admin", "sales_operator"])] },
    async (req, reply) => {
      const parsed = createCustomerSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const { type, fullName, companyName, taxId, phone, email, address, note } = parsed.data;

      const { rows } = await pool.query(
        `INSERT INTO customers (tenant_id, type, full_name, company_name, tax_id, phone, email, address, note)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [
          req.auth!.tenantId,
          type,
          fullName,
          companyName ?? null,
          taxId ?? null,
          phone,
          email ?? null,
          address ?? null,
          note ?? null,
        ]
      );
      return reply.code(201).send({ data: rows[0] });
    }
  );
}
