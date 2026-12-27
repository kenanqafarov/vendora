import { createProductSchema } from "@vendora/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { pool, withTransaction } from "../../db/pool.js";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { requireRole, requireTenant } from "../../middleware/auth.js";

const createCategorySchema = z.object({
  name: z.string().min(1).max(160),
  slug: z.string().min(1).max(160),
  parentId: z.string().uuid().optional().nullable(),
  sortOrder: z.number().int().default(0),
});

const updateProductSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(4000).optional().nullable(),
  categoryId: z.string().uuid().optional().nullable(),
  isPublished: z.boolean().optional(),
  images: z.array(z.string().min(1)).max(20).optional(),
  defaultPrice: z.number().nonnegative().optional(),
  defaultCostPrice: z.number().nonnegative().optional(),
});

export async function catalogRoutes(app: FastifyInstance) {
  app.get("/categories", { preHandler: [requireTenant] }, async (req) => {
    const { rows } = await pool.query(
      `SELECT id, parent_id, name, slug, sort_order, created_at
       FROM categories
       WHERE tenant_id = $1
       ORDER BY sort_order ASC, name ASC`,
      [req.auth!.tenantId]
    );
    return { data: rows };
  });

  app.post(
    "/categories",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req, reply) => {
      const parsed = createCategorySchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const { name, slug, parentId, sortOrder } = parsed.data;

      try {
        const { rows } = await pool.query(
          `INSERT INTO categories (tenant_id, parent_id, name, slug, sort_order)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, parent_id, name, slug, sort_order, created_at`,
          [req.auth!.tenantId, parentId ?? null, name, slug, sortOrder]
        );
        return reply.code(201).send({ data: rows[0] });
      } catch (err: unknown) {
        if ((err as { code?: string }).code === "23505") {
          throw conflict("Category slug already exists", "CATEGORY_SLUG_EXISTS");
        }
        throw err;
      }
    }
  );

  app.get("/products", { preHandler: [requireTenant] }, async (req) => {
    const tenantId = req.auth!.tenantId!;
    const { rows: products } = await pool.query(
      `SELECT p.id, p.category_id, c.name AS category_name, p.name, p.slug,
              p.description, p.images, p.is_published, p.created_at, p.updated_at
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id AND c.tenant_id = p.tenant_id
       WHERE p.tenant_id = $1
       ORDER BY p.created_at DESC`,
      [tenantId]
    );

    const { rows: variants } = await pool.query(
      `SELECT v.id, v.product_id, v.name, v.sku, v.barcode, v.unit, v.pack_size,
              v.cost_price::float8, v.price::float8, v.wholesale_price::float8,
              v.reorder_point, v.track_expiry, v.image_url, v.is_active,
              COALESCE(SUM(b.on_hand), 0)::int AS total_on_hand,
              COALESCE(SUM(b.reserved), 0)::int AS total_reserved,
              COALESCE(SUM(b.on_hand - b.reserved), 0)::int AS total_available,
              COALESCE(SUM(b.incoming), 0)::int AS total_incoming
       FROM product_variants v
       LEFT JOIN inventory_balances b
         ON b.tenant_id = v.tenant_id AND b.variant_id = v.id
       WHERE v.tenant_id = $1
       GROUP BY v.id
       ORDER BY v.created_at ASC`,
      [tenantId]
    );

    const variantsByProduct = new Map<string, typeof variants>();
    for (const v of variants) {
      const list = variantsByProduct.get(v.product_id) ?? [];
      list.push(v);
      variantsByProduct.set(v.product_id, list);
    }

    const data = products.map((p) => ({
      ...p,
      variants: variantsByProduct.get(p.id) ?? [],
    }));

    return { data };
  });

  app.post(
    "/products",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req, reply) => {
      const parsed = createProductSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const { categoryId, name, slug, description, isPublished, variants } = parsed.data;
      const rawBody = req.body as { images?: string[] };
      const images = Array.isArray(rawBody?.images)
        ? rawBody.images.filter((x) => typeof x === "string" && x.trim().length > 0)
        : [];
      const tenantId = req.auth!.tenantId!;

      try {
        const created = await withTransaction(async (client) => {
          const {
            rows: [product],
          } = await client.query(
            `INSERT INTO products (tenant_id, category_id, name, slug, description, images, is_published)
             VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
             RETURNING id, category_id, name, slug, description, images, is_published, created_at`,
            [
              tenantId,
              categoryId ?? null,
              name,
              slug,
              description ?? null,
              JSON.stringify(images),
              isPublished,
            ]
          );

          const createdVariants = [];
          for (const v of variants) {
            const {
              rows: [variant],
            } = await client.query(
              `INSERT INTO product_variants (
                 tenant_id, product_id, name, sku, barcode, unit, pack_size,
                 cost_price, price, wholesale_price, reorder_point, track_expiry, image_url
               )
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
               RETURNING id, product_id, name, sku, barcode, unit, pack_size,
                         cost_price::float8, price::float8, wholesale_price::float8,
                         reorder_point, track_expiry, image_url`,
              [
                tenantId,
                product.id,
                v.name,
                v.sku,
                v.barcode ?? null,
                v.unit,
                v.packSize,
                v.costPrice,
                v.price,
                v.wholesalePrice ?? null,
                v.reorderPoint,
                v.trackExpiry,
                v.imageUrl ?? null,
              ]
            );
            createdVariants.push(variant);
          }

          return { ...product, variants: createdVariants };
        });

        return reply.code(201).send({ data: created });
      } catch (err: unknown) {
        if ((err as { code?: string }).code === "23505") {
          throw conflict("Product slug or variant SKU already exists", "DUPLICATE_PRODUCT_OR_SKU");
        }
        throw err;
      }
    }
  );

  app.patch(
    "/products/:id",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const parsed = updateProductSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
      const {
        name,
        description,
        categoryId,
        isPublished,
        images,
        defaultPrice,
        defaultCostPrice,
      } = parsed.data;

      const { rows } = await pool.query(
        `UPDATE products
         SET name = COALESCE($3, name),
             description = COALESCE($4, description),
             category_id = COALESCE($5, category_id),
             is_published = COALESCE($6, is_published),
             images = COALESCE($7::jsonb, images),
             updated_at = NOW()
         WHERE tenant_id = $1 AND id = $2
         RETURNING id, category_id, name, slug, description, images, is_published, updated_at`,
        [
          req.auth!.tenantId,
          id,
          name ?? null,
          description !== undefined ? description : null,
          categoryId ?? null,
          isPublished ?? null,
          images !== undefined ? JSON.stringify(images) : null,
        ]
      );

      if (!rows[0]) throw notFound("Product not found");

      if (defaultPrice !== undefined || defaultCostPrice !== undefined || (images && images[0])) {
        await pool.query(
          `UPDATE product_variants
           SET price = COALESCE($3, price),
               cost_price = COALESCE($4, cost_price),
               image_url = COALESCE($5, image_url),
               updated_at = NOW()
           WHERE tenant_id = $1 AND product_id = $2`,
          [
            req.auth!.tenantId,
            id,
            defaultPrice ?? null,
            defaultCostPrice ?? null,
            images && images[0] ? images[0] : null,
          ]
        );
      }

      return { data: rows[0] };
    }
  );

  app.delete(
    "/products/:id",
    { preHandler: [requireRole(["owner", "admin"])] },
    async (req) => {
      const { id } = req.params as { id: string };
      const { rowCount } = await pool.query(
        `DELETE FROM products WHERE tenant_id = $1 AND id = $2`,
        [req.auth!.tenantId, id]
      );
      if (!rowCount) throw notFound("Product not found");
      return { data: { deleted: id } };
    }
  );

  // Bulk CSV product/variant import (ACID transaction)
  app.post(
    "/products/import-csv",
    { preHandler: [requireRole(["owner", "admin", "warehouse_manager"])] },
    async (req, reply) => {
      const schema = z.object({
        csv: z.string().min(1),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) throw badRequest("csv field is required");

      const lines = parsed.data.csv
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        throw badRequest("CSV must include a header row and at least one data row");
      }

      const tenantId = req.auth!.tenantId!;
      const header = lines[0]!.split(",").map((h) => h.trim().toLowerCase());
      const col = (name: string) => header.indexOf(name);

      const idxName = col("name");
      const idxSku = col("sku");
      const idxPrice = col("price");
      if (idxName === -1 || idxSku === -1 || idxPrice === -1) {
        throw badRequest("CSV header must contain at least: name, sku, price");
      }

      const idxVariant = col("variant_name");
      const idxUnit = col("unit");
      const idxPack = col("pack_size");
      const idxCost = col("cost_price");
      const idxWholesale = col("wholesale_price");
      const idxReorder = col("reorder_point");

      const importedCount = await withTransaction(async (client) => {
        let count = 0;
        for (let i = 1; i < lines.length; i++) {
          const cols = lines[i]!.split(",").map((c) => c.trim());
          const name = cols[idxName];
          const sku = cols[idxSku]?.toUpperCase();
          const price = Number(cols[idxPrice]);
          if (!name || !sku || Number.isNaN(price)) continue;

          const variantName = (idxVariant >= 0 && cols[idxVariant]) || "Standart";
          const unit = (idxUnit >= 0 && cols[idxUnit]) || "pcs";
          const packSize = Math.max(1, Number(idxPack >= 0 ? cols[idxPack] : 1) || 1);
          const costPrice = Math.max(0, Number(idxCost >= 0 ? cols[idxCost] : 0) || 0);
          const wholesaleRaw = idxWholesale >= 0 ? cols[idxWholesale] : "";
          const wholesalePrice = wholesaleRaw ? Number(wholesaleRaw) : null;
          const reorderPoint = Math.max(0, Number(idxReorder >= 0 ? cols[idxReorder] : 5) || 5);

          const slug = name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "") || `prod-${i}`;

          const {
            rows: [product],
          } = await client.query<{ id: string }>(
            `INSERT INTO products (tenant_id, name, slug, is_published)
             VALUES ($1, $2, $3, TRUE)
             ON CONFLICT (tenant_id, slug) DO UPDATE SET name = EXCLUDED.name, updated_at = NOW()
             RETURNING id`,
            [tenantId, name, slug]
          );

          await client.query(
            `INSERT INTO product_variants (
               tenant_id, product_id, name, sku, unit, pack_size,
               cost_price, price, wholesale_price, reorder_point
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
             ON CONFLICT (tenant_id, sku)
             DO UPDATE SET name = EXCLUDED.name,
                           price = EXCLUDED.price,
                           cost_price = EXCLUDED.cost_price,
                           wholesale_price = EXCLUDED.wholesale_price,
                           reorder_point = EXCLUDED.reorder_point,
                           updated_at = NOW()`,
            [
              tenantId,
              product!.id,
              variantName,
              sku,
              unit,
              packSize,
              costPrice,
              price,
              wholesalePrice,
              reorderPoint,
            ]
          );
          count++;
        }
        return count;
      });

      return reply.code(201).send({ data: { imported: importedCount } });
    }
  );
}
