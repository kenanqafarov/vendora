import {
  buildSiteDocumentFromLegacyTheme,
  migrateSiteDocument,
  SITE_SCHEMA_VERSION,
  siteDocumentSchema,
} from "@vendora/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { pool, withTransaction } from "../../db/pool.js";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { requireRole, requireTenant } from "../../middleware/auth.js";

const saveDraftBodySchema = z.object({
  document: siteDocumentSchema,
  expectedVersion: z.number().int().nonnegative().optional(),
});

const publishBodySchema = z.object({
  label: z.string().min(1).max(160).optional(),
});

export async function siteBuilderRoutes(app: FastifyInstance) {
  // 1. Get or lazily initialize SiteDocument for a tenant_theme
  app.get("/site-documents/:themeId", { preHandler: [requireTenant] }, async (req) => {
    const { themeId } = req.params as { themeId: string };
    const tenantId = req.auth!.tenantId!;

    const { rows: themeRows } = await pool.query<{
      id: string;
      template_id: string;
      name: string;
      is_published: boolean;
      custom_settings: Record<string, unknown>;
      store_name: string;
      store_slug: string;
      store_currency: string;
    }>(
      `SELECT tt.id, tt.template_id, tt.name, tt.is_published, tt.custom_settings,
              tn.name AS store_name, tn.slug AS store_slug, tn.currency AS store_currency
       FROM tenant_themes tt
       JOIN tenants tn ON tn.id = tt.tenant_id
       WHERE tt.tenant_id = $1 AND tt.id = $2`,
      [tenantId, themeId]
    );
    const themeRow = themeRows[0];
    if (!themeRow) throw notFound("Theme not found for this tenant");

    let { rows: docRows } = await pool.query<{
      id: string;
      document: unknown;
      version: number;
      schema_version: number;
      published_version: number | null;
      updated_at: string;
    }>(
      `SELECT id, document, version, schema_version, published_version, updated_at
       FROM site_documents
       WHERE tenant_id = $1 AND tenant_theme_id = $2`,
      [tenantId, themeId]
    );

    let docRecord = docRows[0];
    if (!docRecord) {
      const initialDoc = buildSiteDocumentFromLegacyTheme({
        tenantThemeId: themeRow.id,
        templateId: themeRow.template_id,
        storeName: themeRow.store_name,
        themeName: themeRow.name,
        legacySettings: themeRow.custom_settings,
      });

      const inserted = await pool.query<{
        id: string;
        document: unknown;
        version: number;
        schema_version: number;
        published_version: number | null;
        updated_at: string;
      }>(
        `INSERT INTO site_documents (tenant_id, tenant_theme_id, document, version, schema_version, updated_by)
         VALUES ($1, $2, $3::jsonb, 1, $4, $5)
         ON CONFLICT (tenant_id, tenant_theme_id) DO UPDATE SET updated_at = NOW()
         RETURNING id, document, version, schema_version, published_version, updated_at`,
        [tenantId, themeId, JSON.stringify(initialDoc), SITE_SCHEMA_VERSION, req.auth!.userId]
      );
      docRecord = inserted.rows[0]!;
    }

    const migrated = migrateSiteDocument(docRecord.document);
    migrated.version = docRecord.version;

    const [versionsRes, productsRes] = await Promise.all([
      pool.query(
        `SELECT id, version_number, label, is_published, created_at
         FROM site_document_versions
         WHERE tenant_id = $1 AND site_document_id = $2
         ORDER BY version_number DESC
         LIMIT 25`,
        [tenantId, docRecord.id]
      ),
      pool.query(
        `SELECT p.id, p.name, p.slug, p.description, p.images,
                COALESCE(MIN(v.price)::float8, 0) AS price,
                (ARRAY_AGG(v.id ORDER BY v.created_at ASC))[1] AS variant_id,
                COALESCE(SUM(b.on_hand - b.reserved), 0)::int AS available
         FROM products p
         LEFT JOIN product_variants v ON v.product_id = p.id AND v.tenant_id = p.tenant_id
         LEFT JOIN inventory_balances b ON b.variant_id = v.id AND b.tenant_id = p.tenant_id
         WHERE p.tenant_id = $1 AND p.is_published = TRUE
         GROUP BY p.id
         ORDER BY p.created_at DESC
         LIMIT 24`,
        [tenantId]
      ),
    ]);

    return {
      data: {
        siteDocumentId: docRecord.id,
        themeId: themeRow.id,
        themeName: themeRow.name,
        isPublished: themeRow.is_published,
        version: docRecord.version,
        publishedVersion: docRecord.published_version,
        updatedAt: docRecord.updated_at,
        store: {
          name: themeRow.store_name,
          slug: themeRow.store_slug,
          currency: themeRow.store_currency,
        },
        document: migrated,
        versions: versionsRes.rows,
        products: productsRes.rows,
      },
    };
  });

  // 2. Save Draft SiteDocument with Zod validation + optimistic concurrency check
  app.put(
    "/site-documents/:themeId",
    { preHandler: [requireRole(["owner", "admin"])] },
    async (req) => {
      const { themeId } = req.params as { themeId: string };
      const tenantId = req.auth!.tenantId!;

      const parsed = saveDraftBodySchema.safeParse(req.body);
      if (!parsed.success) {
        throw badRequest("Invalid SiteDocument payload", parsed.error.flatten());
      }

      const { rows: existing } = await pool.query<{ id: string; version: number }>(
        `SELECT id, version FROM site_documents WHERE tenant_id = $1 AND tenant_theme_id = $2`,
        [tenantId, themeId]
      );
      const cur = existing[0];
      if (!cur) throw notFound("Site document not found");

      if (
        parsed.data.expectedVersion !== undefined &&
        parsed.data.expectedVersion !== cur.version
      ) {
        throw conflict(
          "Document was updated in another session. Reload or overwrite.",
          "VERSION_CONFLICT",
          { serverVersion: cur.version, expectedVersion: parsed.data.expectedVersion }
        );
      }

      const nextVersion = cur.version + 1;
      const docToSave = {
        ...parsed.data.document,
        version: nextVersion,
        schemaVersion: SITE_SCHEMA_VERSION,
      };

      const { rows } = await pool.query<{ version: number; updated_at: string }>(
        `UPDATE site_documents
         SET document = $3::jsonb, version = $4, schema_version = $5, updated_by = $6, updated_at = NOW()
         WHERE tenant_id = $1 AND id = $2
         RETURNING version, updated_at`,
        [
          tenantId,
          cur.id,
          JSON.stringify(docToSave),
          nextVersion,
          SITE_SCHEMA_VERSION,
          req.auth!.userId,
        ]
      );

      return {
        data: {
          version: rows[0]!.version,
          updatedAt: rows[0]!.updated_at,
        },
      };
    }
  );

  // 3. Publish immutable snapshot + mark theme published
  app.post(
    "/site-documents/:themeId/publish",
    { preHandler: [requireRole(["owner", "admin"])] },
    async (req) => {
      const { themeId } = req.params as { themeId: string };
      const tenantId = req.auth!.tenantId!;
      const body = publishBodySchema.safeParse(req.body ?? {});
      const label = body.success && body.data.label ? body.data.label : "Published live";

      const result = await withTransaction(async (client) => {
        const { rows: docRows } = await client.query<{
          id: string;
          document: unknown;
          version: number;
        }>(
          `SELECT id, document, version FROM site_documents
           WHERE tenant_id = $1 AND tenant_theme_id = $2 FOR UPDATE`,
          [tenantId, themeId]
        );
        const docRow = docRows[0];
        if (!docRow) throw notFound("Site document not found");

        const { rows: vRows } = await client.query<{ id: string; version_number: number; created_at: string }>(
          `INSERT INTO site_document_versions (tenant_id, site_document_id, version_number, label, document, is_published, created_by)
           VALUES ($1, $2, $3, $4, $5::jsonb, TRUE, $6)
           RETURNING id, version_number, created_at`,
          [
            tenantId,
            docRow.id,
            docRow.version,
            label,
            JSON.stringify(docRow.document),
            req.auth!.userId,
          ]
        );

        await client.query(
          `UPDATE site_documents SET published_version = $3, updated_at = NOW()
           WHERE tenant_id = $1 AND id = $2`,
          [tenantId, docRow.id, docRow.version]
        );

        await client.query(
          `UPDATE tenant_themes SET is_published = FALSE WHERE tenant_id = $1 AND is_published = TRUE`,
          [tenantId]
        );
        await client.query(
          `UPDATE tenant_themes SET is_published = TRUE, updated_at = NOW()
           WHERE tenant_id = $1 AND id = $2`,
          [tenantId, themeId]
        );

        return vRows[0]!;
      });

      return { data: result };
    }
  );

  // 4. Restore historical version into draft
  app.post(
    "/site-documents/:themeId/restore/:versionId",
    { preHandler: [requireRole(["owner", "admin"])] },
    async (req) => {
      const { themeId, versionId } = req.params as { themeId: string; versionId: string };
      const tenantId = req.auth!.tenantId!;

      const { rows: docRows } = await pool.query<{ id: string; version: number }>(
        `SELECT id, version FROM site_documents WHERE tenant_id = $1 AND tenant_theme_id = $2`,
        [tenantId, themeId]
      );
      const docRow = docRows[0];
      if (!docRow) throw notFound("Site document not found");

      const { rows: verRows } = await pool.query<{ document: unknown }>(
        `SELECT document FROM site_document_versions
         WHERE tenant_id = $1 AND site_document_id = $2 AND id = $3`,
        [tenantId, docRow.id, versionId]
      );
      const snap = verRows[0];
      if (!snap) throw notFound("Version snapshot not found");

      const restored = migrateSiteDocument(snap.document);
      const nextVersion = docRow.version + 1;
      restored.version = nextVersion;

      await pool.query(
        `UPDATE site_documents SET document = $3::jsonb, version = $4, updated_by = $5, updated_at = NOW()
         WHERE tenant_id = $1 AND id = $2`,
        [tenantId, docRow.id, JSON.stringify(restored), nextVersion, req.auth!.userId]
      );

      return { data: { version: nextVersion, document: restored } };
    }
  );

  // 5. Public published SiteDocument endpoint for live storefront rendering
  app.get("/site-documents/public/:slug", async (req) => {
    const { slug } = req.params as { slug: string };
    const { rows } = await pool.query<{
      tenant_id: string;
      store_name: string;
      store_slug: string;
      store_currency: string;
      document: unknown;
    }>(
      `SELECT tn.id AS tenant_id, tn.name AS store_name, tn.slug AS store_slug, tn.currency AS store_currency,
              COALESCE(sdv.document, sd.document) AS document
       FROM tenants tn
       JOIN tenant_themes tt ON tt.tenant_id = tn.id AND tt.is_published = TRUE
       JOIN site_documents sd ON sd.tenant_id = tn.id AND sd.tenant_theme_id = tt.id
       LEFT JOIN LATERAL (
         SELECT document FROM site_document_versions
         WHERE site_document_id = sd.id AND is_published = TRUE
         ORDER BY version_number DESC LIMIT 1
       ) sdv ON TRUE
       WHERE tn.slug = $1 AND tn.is_active = TRUE
       LIMIT 1`,
      [slug.toLowerCase()]
    );
    const row = rows[0];
    if (!row) throw notFound("Published site document not found");

    return {
      data: {
        store: {
          id: row.tenant_id,
          name: row.store_name,
          slug: row.store_slug,
          currency: row.store_currency,
        },
        document: migrateSiteDocument(row.document),
      },
    };
  });
}
