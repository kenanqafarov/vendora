import { createOrderSchema } from "@vendora/shared";
import type { FastifyInstance } from "fastify";
import { pool } from "../../db/pool.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { createOrderForTenant } from "../orders/service.js";

export async function storefrontRoutes(app: FastifyInstance) {
  // Public storefront catalog & dynamic tenant theme (no auth required)
  app.get("/storefront/:slug", async (req) => {
    const { slug } = req.params as { slug: string };

    const { rows: tenants } = await pool.query<{
      id: string;
      name: string;
      slug: string;
      currency: string;
      theme_config: Record<string, unknown>;
    }>(
      `SELECT id, name, slug, currency, theme_config
       FROM tenants WHERE slug = $1 AND is_active = TRUE`,
      [slug.toLowerCase()]
    );
    const tenant = tenants[0];
    if (!tenant) throw notFound("Store not found", "STORE_NOT_FOUND");

    const { rows: categories } = await pool.query(
      `SELECT id, name, slug, sort_order
       FROM categories WHERE tenant_id = $1 ORDER BY sort_order ASC, name ASC`,
      [tenant.id]
    );

    const { rows: products } = await pool.query(
      `SELECT id, category_id, name, slug, description, images
       FROM products WHERE tenant_id = $1 AND is_published = TRUE
       ORDER BY created_at DESC`,
      [tenant.id]
    );

    const { rows: variants } = await pool.query(
      `SELECT v.id, v.product_id, v.name, v.sku, v.unit, v.pack_size,
              v.price::float8, v.image_url,
              COALESCE(SUM(b.on_hand - b.reserved), 0)::int AS available
       FROM product_variants v
       LEFT JOIN inventory_balances b ON b.tenant_id = v.tenant_id AND b.variant_id = v.id
       WHERE v.tenant_id = $1 AND v.is_active = TRUE
       GROUP BY v.id
       ORDER BY v.created_at ASC`,
      [tenant.id]
    );

    const variantsByProduct = new Map<string, typeof variants>();
    for (const v of variants) {
      const list = variantsByProduct.get(v.product_id) ?? [];
      list.push(v);
      variantsByProduct.set(v.product_id, list);
    }

    return {
      data: {
        store: {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          currency: tenant.currency,
          themeConfig: tenant.theme_config,
        },
        categories,
        products: products.map((p) => ({
          ...p,
          variants: variantsByProduct.get(p.id) ?? [],
        })),
      },
    };
  });

  // Public storefront checkout -> ACID order creation + stock reservation in ERP
  app.post("/storefront/:slug/orders", async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const { rows: tenants } = await pool.query<{
      id: string;
      name: string;
      currency: string;
      theme_config: { whatsappPhone?: string };
    }>(
      `SELECT id, name, currency, theme_config
       FROM tenants WHERE slug = $1 AND is_active = TRUE`,
      [slug.toLowerCase()]
    );
    const tenant = tenants[0];
    if (!tenant) throw notFound("Store not found", "STORE_NOT_FOUND");

    const parsed = createOrderSchema.safeParse({
      ...(req.body as Record<string, unknown>),
      channel: "storefront",
    });
    if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten());
    const idempotencyKey = (req.headers["idempotency-key"] as string | undefined) ?? null;

    const order = await createOrderForTenant({
      tenantId: tenant.id,
      input: parsed.data,
      createdByUserId: null,
      idempotencyKey,
    });

    const waPhone = tenant.theme_config?.whatsappPhone?.replace(/[^0-9]/g, "");
    const whatsappUrl = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
          `Salam! ${tenant.name} mağazasından sifariş verdim.\nSifariş №: ${order.order_number}\nMəbləğ: ${order.total_amount} ${tenant.currency}`
        )}`
      : null;

    return reply.code(201).send({
      data: {
        orderId: order.id,
        orderNumber: order.order_number,
        status: order.status,
        totalAmount: Number(order.total_amount),
        currency: tenant.currency,
        whatsappUrl,
      },
    });
  });
}
