import { themeConfigSchema } from "@vendora/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { pool } from "../../db/pool.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { requireRole, requireTenant } from "../../middleware/auth.js";

const updateTenantSchema = z.object({
  name: z.string().min(2).max(160).optional(),
  currency: z.string().length(3).optional(),
  themeConfig: themeConfigSchema.partial().optional(),
  enabledModules: z.record(z.boolean()).optional(),
});

export async function tenantRoutes(app: FastifyInstance) {
  app.get("/tenants/current", { preHandler: [requireTenant] }, async (req) => {
    const { rows } = await pool.query(
      `SELECT id, name, slug, custom_domain, currency, theme_config, enabled_modules, created_at
       FROM tenants WHERE id = $1`,
      [req.auth!.tenantId]
    );
    if (!rows[0]) throw notFound("Tenant not found");
    return { data: { ...rows[0], role: req.auth!.role } };
  });

  app.patch(
    "/tenants/current",
    { preHandler: [requireRole(["owner", "admin"])] },
    async (req) => {
      const parsed = updateTenantSchema.safeParse(req.body);
      if (!parsed.success) {
        throw badRequest("Validation failed", parsed.error.flatten());
      }
      const { name, currency, themeConfig, enabledModules } = parsed.data;

      const { rows } = await pool.query(
        `UPDATE tenants
         SET name = COALESCE($2, name),
             currency = COALESCE($3, currency),
             theme_config = CASE WHEN $4::jsonb IS NOT NULL THEN theme_config || $4::jsonb ELSE theme_config END,
             enabled_modules = CASE WHEN $5::jsonb IS NOT NULL THEN enabled_modules || $5::jsonb ELSE enabled_modules END,
             updated_at = NOW()
         WHERE id = $1
         RETURNING id, name, slug, custom_domain, currency, theme_config, enabled_modules, updated_at`,
        [
          req.auth!.tenantId,
          name ?? null,
          currency ? currency.toUpperCase() : null,
          themeConfig ? JSON.stringify(themeConfig) : null,
          enabledModules ? JSON.stringify(enabledModules) : null,
        ]
      );

      return { data: rows[0] };
    }
  );
}
