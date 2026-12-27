import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { pool, withTransaction } from "../../db/pool.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { requireRole, requireTenant } from "../../middleware/auth.js";
import { renderTemplateHtml, type ThemeSettingsSchema } from "./renderer.js";

const installThemeSchema = z.object({
  templateId: z.string().uuid(),
  name: z.string().min(1).max(200).optional(),
  publish: z.boolean().optional(),
});

const updateTenantThemeSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  customSettings: z.record(z.any()).optional(),
  customCss: z.string().max(40000).optional(),
  versionLabel: z.string().max(160).optional(),
});

export async function themeEngineRoutes(app: FastifyInstance) {
  // 1. Browse & Filter 2,000+ Open-Source Templates (paginated for smooth gallery performance)
  app.get("/templates", async (req) => {
    const q = req.query as {
      search?: string;
      category?: string;
      layout?: string;
      colorScheme?: string;
      page?: string;
      limit?: string;
    };

    const page = Math.max(1, Number(q.page ?? 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(q.limit ?? 24) || 24));
    const offset = (page - 1) * limit;

    const conditions: string[] = ["is_active = TRUE"];
    const params: unknown[] = [];

    if (q.search?.trim()) {
      params.push(`%${q.search.trim()}%`);
      conditions.push(`(name ILIKE $${params.length} OR slug ILIKE $${params.length} OR category ILIKE $${params.length})`);
    }
    if (q.category && q.category !== "all") {
      params.push(q.category);
      conditions.push(`category = $${params.length}`);
    }
    if (q.layout && q.layout !== "all") {
      params.push(q.layout);
      conditions.push(`layout_style = $${params.length}`);
    }
    if (q.colorScheme && q.colorScheme !== "all") {
      params.push(q.colorScheme);
      conditions.push(`color_scheme = $${params.length}`);
    }

    const whereSql = conditions.join(" AND ");

    const [countRes, rowsRes, facetsRes] = await Promise.all([
      pool.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM templates WHERE ${whereSql}`,
        params
      ),
      pool.query(
        `SELECT id, slug, name, category, layout_style, color_scheme, source_repo, license,
                thumbnail_desktop_url, thumbnail_mobile_url, storage_path, default_schema, created_at
         FROM templates
         WHERE ${whereSql}
         ORDER BY created_at DESC, name ASC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      pool.query<{ category: string; count: number }>(
        `SELECT category, COUNT(*)::int AS count FROM templates WHERE is_active = TRUE GROUP BY category ORDER BY count DESC`
      ),
    ]);

    return {
      data: rowsRes.rows,
      meta: {
        page,
        limit,
        total: countRes.rows[0]?.total ?? 0,
        categories: facetsRes.rows,
      },
    };
  });

  // Helper: fetch real published products + variants + stock for a tenant
  async function loadTenantCatalogForRender(tenantId: string) {
    const [prodRes, varRes, catRes] = await Promise.all([
      pool.query<{
        id: string;
        name: string;
        slug: string;
        description: string | null;
        images: unknown;
        category_name: string | null;
      }>(
        `SELECT p.id, p.name, p.slug, p.description, p.images, c.name AS category_name
         FROM products p
         LEFT JOIN categories c ON c.id = p.category_id AND c.tenant_id = p.tenant_id
         WHERE p.tenant_id = $1 AND p.is_published = TRUE
         ORDER BY p.created_at DESC
         LIMIT 36`,
        [tenantId]
      ),
      pool.query<{
        id: string;
        product_id: string;
        name: string;
        sku: string;
        price: number;
        available: number;
      }>(
        `SELECT v.id, v.product_id, v.name, v.sku, v.price::float8,
                COALESCE(SUM(b.on_hand - b.reserved), 0)::int AS available
         FROM product_variants v
         LEFT JOIN inventory_balances b ON b.variant_id = v.id AND b.tenant_id = v.tenant_id
         WHERE v.tenant_id = $1 AND v.is_active = TRUE
         GROUP BY v.id
         ORDER BY v.created_at ASC`,
        [tenantId]
      ),
      pool.query<{ id: string; name: string; slug: string }>(
        `SELECT id, name, slug FROM categories WHERE tenant_id = $1 ORDER BY sort_order ASC, name ASC`,
        [tenantId]
      ),
    ]);

    const varsByProd = new Map<string, typeof varRes.rows>();
    for (const v of varRes.rows) {
      const arr = varsByProd.get(v.product_id) ?? [];
      arr.push(v);
      varsByProd.set(v.product_id, arr);
    }

    const products = prodRes.rows.map((p) => {
      const variants = varsByProd.get(p.id) ?? [];
      const firstVar = variants[0];
      const totalAvail = variants.reduce((s, v) => s + v.available, 0);
      return {
        id: p.id,
        variant_id: firstVar?.id ?? null,
        name: p.name,
        slug: p.slug,
        description: p.description,
        images: Array.isArray(p.images) ? (p.images as string[]) : [],
        price: firstVar?.price ?? 0,
        available: totalAvail,
        category_name: p.category_name,
        variants,
      };
    });

    return { products, categories: catRes.rows };
  }

  // 2. Live Interactive Demo Preview of ANY Template (binds real active tenant catalog so checkout works!)
  app.get("/templates/:slug/preview", async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const q = req.query as { mini?: string };
    const { rows } = await pool.query(
      `SELECT id, slug, name, storage_path, default_schema FROM templates WHERE slug = $1 AND is_active = TRUE`,
      [slug]
    );
    const tpl = rows[0];
    if (!tpl) throw notFound("Template not found");

    // Bind first active tenant so Demo Preview displays real ERP products and can place real orders!
    const { rows: tenantRows } = await pool.query<{
      id: string;
      name: string;
      slug: string;
      currency: string;
    }>(`SELECT id, name, slug, currency FROM tenants WHERE is_active = TRUE ORDER BY created_at ASC LIMIT 1`);
    const activeTenant = tenantRows[0];

    const catalog = activeTenant
      ? await loadTenantCatalogForRender(activeTenant.id)
      : { products: [], categories: [] };

    const apiOrigin = `${req.protocol}://${req.headers.host ?? "localhost:4000"}`;

    const html = await renderTemplateHtml(tpl.storage_path, {
      store: activeTenant
        ? {
            id: activeTenant.id,
            name: activeTenant.name,
            slug: activeTenant.slug,
            currency: activeTenant.currency,
          }
        : { id: "preview", name: tpl.name, slug: tpl.slug, currency: "AZN" },
      apiBaseUrl: `${apiOrigin}/api/v1`,
      page: "home",
      products: catalog.products,
      categories: catalog.categories,
      settings: tpl.default_schema as ThemeSettingsSchema,
      editorMode: false,
      miniPreview: q.mini === "1",
    });

    reply.header("Content-Type", "text/html; charset=utf-8");
    return reply.send(html);
  });

  // 3. List Tenant's Installed Themes (Theme Library + Published Theme)
  app.get("/tenant-themes", { preHandler: [requireTenant] }, async (req) => {
    const { rows } = await pool.query(
      `SELECT tt.id, tt.tenant_id, tt.template_id, tt.name, tt.is_published,
              tt.custom_settings, tt.custom_css, tt.created_at, tt.updated_at,
              t.slug AS template_slug, t.name AS template_name, t.category,
              t.thumbnail_desktop_url, t.thumbnail_mobile_url, t.storage_path, t.license
       FROM tenant_themes tt
       JOIN templates t ON t.id = tt.template_id
       WHERE tt.tenant_id = $1
       ORDER BY tt.is_published DESC, tt.updated_at DESC`,
      [req.auth!.tenantId]
    );
    return { data: rows };
  });

  // 4. Get Single Tenant Theme + Version History
  app.get("/tenant-themes/:id", { preHandler: [requireTenant] }, async (req) => {
    const { id } = req.params as { id: string };
    const { rows } = await pool.query(
      `SELECT tt.*, t.slug AS template_slug, t.name AS template_name, t.category,
              t.thumbnail_desktop_url, t.thumbnail_mobile_url, t.storage_path, t.default_schema
       FROM tenant_themes tt
       JOIN templates t ON t.id = tt.template_id
       WHERE tt.tenant_id = $1 AND tt.id = $2`,
      [req.auth!.tenantId, id]
    );
    const theme = rows[0];
    if (!theme) throw notFound("Theme not found");

    const { rows: versions } = await pool.query(
      `SELECT id, version_number, label, created_at
       FROM tenant_theme_versions
       WHERE tenant_id = $1 AND tenant_theme_id = $2
       ORDER BY version_number DESC
       LIMIT 20`,
      [req.auth!.tenantId, id]
    );

    return { data: { ...theme, versions } };
  });

  // 5. Install Template into Tenant Theme Library (clones default_schema)
  app.post(
    "/tenant-themes/install",
    { preHandler: [requireRole(["owner", "admin"])] },
    async (req, reply) => {
      const parsed = installThemeSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const tenantId = req.auth!.tenantId!;
      const userId = req.auth!.userId;

      const created = await withTransaction(async (client) => {
        const { rows: tRows } = await client.query(
          `SELECT id, name, default_schema FROM templates WHERE id = $1 AND is_active = TRUE`,
          [parsed.data.templateId]
        );
        const tpl = tRows[0];
        if (!tpl) throw notFound("Template not found");

        const { rows: existingPublished } = await client.query(
          `SELECT id FROM tenant_themes WHERE tenant_id = $1 AND is_published = TRUE`,
          [tenantId]
        );
        const shouldPublish = parsed.data.publish === true || existingPublished.length === 0;

        if (shouldPublish) {
          await client.query(
            `UPDATE tenant_themes SET is_published = FALSE WHERE tenant_id = $1 AND is_published = TRUE`,
            [tenantId]
          );
        }

        const { rows: inserted } = await client.query(
          `INSERT INTO tenant_themes (tenant_id, template_id, name, is_published, custom_settings, custom_css)
           VALUES ($1, $2, $3, $4, $5::jsonb, '')
           RETURNING *`,
          [
            tenantId,
            tpl.id,
            parsed.data.name ?? `${tpl.name} Theme`,
            shouldPublish,
            JSON.stringify(tpl.default_schema ?? {}),
          ]
        );
        const row = inserted[0]!;

        await client.query(
          `INSERT INTO tenant_theme_versions (tenant_id, tenant_theme_id, version_number, label, custom_settings, custom_css, created_by)
           VALUES ($1, $2, 1, 'Initial install', $3::jsonb, '', $4)`,
          [tenantId, row.id, JSON.stringify(tpl.default_schema ?? {}), userId]
        );

        return row;
      });

      return reply.code(201).send({ data: created });
    }
  );

  // 6. Save Customizer Changes + Push Snapshot to Version History
  app.patch(
    "/tenant-themes/:id",
    { preHandler: [requireRole(["owner", "admin"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const parsed = updateTenantThemeSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const tenantId = req.auth!.tenantId!;
      const userId = req.auth!.userId;

      const updated = await withTransaction(async (client) => {
        const { rows } = await client.query(
          `UPDATE tenant_themes
           SET name = COALESCE($3, name),
               custom_settings = COALESCE($4::jsonb, custom_settings),
               custom_css = COALESCE($5, custom_css),
               updated_at = NOW()
           WHERE tenant_id = $1 AND id = $2
           RETURNING *`,
          [
            tenantId,
            id,
            parsed.data.name ?? null,
            parsed.data.customSettings ? JSON.stringify(parsed.data.customSettings) : null,
            parsed.data.customCss ?? null,
          ]
        );
        const row = rows[0];
        if (!row) throw notFound("Theme not found");

        const { rows: maxV } = await client.query<{ next_v: number }>(
          `SELECT COALESCE(MAX(version_number), 0)::int + 1 AS next_v
           FROM tenant_theme_versions
           WHERE tenant_id = $1 AND tenant_theme_id = $2`,
          [tenantId, id]
        );

        await client.query(
          `INSERT INTO tenant_theme_versions (tenant_id, tenant_theme_id, version_number, label, custom_settings, custom_css, created_by)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)`,
          [
            tenantId,
            id,
            maxV[0]?.next_v ?? 1,
            parsed.data.versionLabel ?? "Customizer save",
            JSON.stringify(row.custom_settings),
            row.custom_css ?? "",
            userId,
          ]
        );

        return row;
      });

      return { data: updated };
    }
  );

  // 7. Publish a Theme (ACID swap — only 1 published per tenant)
  app.post(
    "/tenant-themes/:id/publish",
    { preHandler: [requireRole(["owner", "admin"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const tenantId = req.auth!.tenantId!;

      const published = await withTransaction(async (client) => {
        await client.query(
          `UPDATE tenant_themes SET is_published = FALSE WHERE tenant_id = $1 AND is_published = TRUE`,
          [tenantId]
        );
        const { rows } = await client.query(
          `UPDATE tenant_themes SET is_published = TRUE, updated_at = NOW()
           WHERE tenant_id = $1 AND id = $2
           RETURNING *`,
          [tenantId, id]
        );
        if (!rows[0]) throw notFound("Theme not found");
        return rows[0];
      });

      return { data: published };
    }
  );

  // 8. Duplicate Theme
  app.post(
    "/tenant-themes/:id/duplicate",
    { preHandler: [requireRole(["owner", "admin"])] },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const tenantId = req.auth!.tenantId!;
      const { rows: srcRows } = await pool.query(
        `SELECT * FROM tenant_themes WHERE tenant_id = $1 AND id = $2`,
        [tenantId, id]
      );
      const src = srcRows[0];
      if (!src) throw notFound("Theme not found");

      const { rows } = await pool.query(
        `INSERT INTO tenant_themes (tenant_id, template_id, name, is_published, custom_settings, custom_css)
         VALUES ($1, $2, $3, FALSE, $4::jsonb, $5)
         RETURNING *`,
        [tenantId, src.template_id, `${src.name} (Copy)`, JSON.stringify(src.custom_settings), src.custom_css]
      );
      return reply.code(201).send({ data: rows[0] });
    }
  );

  // 9. Reset Theme to Template's Default Schema
  app.post(
    "/tenant-themes/:id/reset",
    { preHandler: [requireRole(["owner", "admin"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const tenantId = req.auth!.tenantId!;

      const { rows: tRows } = await pool.query(
        `SELECT t.default_schema
         FROM tenant_themes tt
         JOIN templates t ON t.id = tt.template_id
         WHERE tt.tenant_id = $1 AND tt.id = $2`,
        [tenantId, id]
      );
      if (!tRows[0]) throw notFound("Theme not found");

      const { rows } = await pool.query(
        `UPDATE tenant_themes
         SET custom_settings = $3::jsonb, custom_css = '', updated_at = NOW()
         WHERE tenant_id = $1 AND id = $2
         RETURNING *`,
        [tenantId, id, JSON.stringify(tRows[0].default_schema)]
      );
      return { data: rows[0] };
    }
  );

  // 10. Rollback to a Historical Version Snapshot
  app.post(
    "/tenant-themes/:id/rollback/:versionId",
    { preHandler: [requireRole(["owner", "admin"])] },
    async (req) => {
      const { id, versionId } = req.params as { id: string; versionId: string };
      const tenantId = req.auth!.tenantId!;

      const { rows: vRows } = await pool.query(
        `SELECT custom_settings, custom_css
         FROM tenant_theme_versions
         WHERE tenant_id = $1 AND tenant_theme_id = $2 AND id = $3`,
        [tenantId, id, versionId]
      );
      const snap = vRows[0];
      if (!snap) throw notFound("Version snapshot not found");

      const { rows } = await pool.query(
        `UPDATE tenant_themes
         SET custom_settings = $3::jsonb, custom_css = $4, updated_at = NOW()
         WHERE tenant_id = $1 AND id = $2
         RETURNING *`,
        [tenantId, id, JSON.stringify(snap.custom_settings), snap.custom_css]
      );
      return { data: rows[0] };
    }
  );

  // 11. Delete Draft Theme
  app.delete(
    "/tenant-themes/:id",
    { preHandler: [requireRole(["owner", "admin"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const { rows } = await pool.query(
        `DELETE FROM tenant_themes WHERE tenant_id = $1 AND id = $2 AND is_published = FALSE RETURNING id`,
        [req.auth!.tenantId, id]
      );
      if (!rows[0]) throw badRequest("Cannot delete published theme or theme not found");
      return { data: { deleted: id } };
    }
  );

  // 12. Render Live Sandboxed Iframe HTML for Customizer & Live Preview (injects real tenant products + variants + Liquid)
  app.get("/tenant-themes/:id/render", async (req, reply) => {
    const { id } = req.params as { id: string };
    const q = req.query as { page?: string; editor?: string; mini?: string };

    const { rows: ttRows } = await pool.query(
      `SELECT tt.*, t.storage_path, tn.name AS store_name, tn.slug AS store_slug, tn.currency AS store_currency
       FROM tenant_themes tt
       JOIN templates t ON t.id = tt.template_id
       JOIN tenants tn ON tn.id = tt.tenant_id
       WHERE tt.id = $1`,
      [id]
    );
    const row = ttRows[0];
    if (!row) throw notFound("Theme not found");

    const catalog = await loadTenantCatalogForRender(row.tenant_id);
    const apiOrigin = `${req.protocol}://${req.headers.host ?? "localhost:4000"}`;

    const html = await renderTemplateHtml(row.storage_path, {
      store: {
        id: row.tenant_id,
        name: row.store_name,
        slug: row.store_slug,
        currency: row.store_currency,
      },
      apiBaseUrl: `${apiOrigin}/api/v1`,
      page: q.page ?? "home",
      products: catalog.products,
      categories: catalog.categories,
      settings: row.custom_settings as ThemeSettingsSchema,
      customCss: row.custom_css ?? "",
      editorMode: q.editor !== "false",
      miniPreview: q.mini === "1",
    });

    reply.header("Content-Type", "text/html; charset=utf-8");
    return reply.send(html);
  });
}
