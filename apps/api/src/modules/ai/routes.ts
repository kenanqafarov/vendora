import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { env } from "../../config/env.js";
import { pool } from "../../db/pool.js";
import { badRequest } from "../../lib/errors.js";
import { requireTenant } from "../../middleware/auth.js";

const chatSchema = z.object({
  message: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      })
    )
    .max(12)
    .optional(),
});

export async function aiRoutes(app: FastifyInstance) {
  app.post("/ai/chat", { preHandler: [requireTenant] }, async (req) => {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("Invalid chat payload", parsed.error.flatten());

    const tenantId = req.auth!.tenantId!;
    const { message, history = [] } = parsed.data;

    // Fetch live tenant ERP/WMS snapshot so OpenRouter answers with real numbers
    const [tenantRes, salesRes, invRes, lowStockRes] = await Promise.all([
      pool.query<{ name: string; slug: string; currency: string }>(
        "SELECT name, slug, currency FROM tenants WHERE id = $1",
        [tenantId]
      ),
      pool.query<{
        active_orders: number;
        pending_orders: number;
        gross_revenue: number;
        total_cogs: number;
        gross_profit: number;
      }>(
        `SELECT
           COUNT(*) FILTER (WHERE status <> 'cancelled')::int AS active_orders,
           COUNT(*) FILTER (WHERE status = 'new')::int AS pending_orders,
           COALESCE(SUM(total_amount) FILTER (WHERE status <> 'cancelled'), 0)::float8 AS gross_revenue,
           COALESCE(SUM(total_cost) FILTER (WHERE status <> 'cancelled'), 0)::float8 AS total_cogs,
           COALESCE(SUM(total_amount - total_cost) FILTER (WHERE status <> 'cancelled'), 0)::float8 AS gross_profit
         FROM orders WHERE tenant_id = $1`,
        [tenantId]
      ),
      pool.query<{
        total_on_hand: number;
        total_reserved: number;
        total_incoming: number;
        inventory_value: number;
      }>(
        `SELECT
           COALESCE(SUM(b.on_hand), 0)::int AS total_on_hand,
           COALESCE(SUM(b.reserved), 0)::int AS total_reserved,
           COALESCE(SUM(b.incoming), 0)::int AS total_incoming,
           COALESCE(ROUND(SUM(b.on_hand * v.cost_price)::numeric, 2), 0)::float8 AS inventory_value
         FROM inventory_balances b
         JOIN product_variants v ON v.id = b.variant_id AND v.tenant_id = b.tenant_id
         WHERE b.tenant_id = $1`,
        [tenantId]
      ),
      pool.query<{ product_name: string; sku: string; available: number }>(
        `SELECT p.name AS product_name, v.sku, (b.on_hand - b.reserved)::int AS available
         FROM inventory_balances b
         JOIN product_variants v ON v.id = b.variant_id AND v.tenant_id = b.tenant_id
         JOIN products p ON p.id = v.product_id AND p.tenant_id = b.tenant_id
         WHERE b.tenant_id = $1 AND (b.on_hand - b.reserved) <= v.reorder_point
         LIMIT 5`,
        [tenantId]
      ),
    ]);

    const store = tenantRes.rows[0];
    const sales = salesRes.rows[0];
    const inv = invRes.rows[0];
    const lowStock = lowStockRes.rows;

    const systemPrompt = [
      `You are Vendora AI, an expert commerce & heavy ERP/WMS assistant for the store "${store?.name ?? "Vendora Store"}" (slug: ${store?.slug}, currency: ${store?.currency ?? "AZN"}).`,
      `Reply concisely in the same language as the user (Azerbaijani or English). Never use emojis.`,
      `LIVE STORE SNAPSHOT:`,
      `- Active orders: ${sales?.active_orders ?? 0} (Pending new: ${sales?.pending_orders ?? 0})`,
      `- Gross revenue: ${(sales?.gross_revenue ?? 0).toFixed(2)} ${store?.currency ?? "AZN"}`,
      `- COGS: ${(sales?.total_cogs ?? 0).toFixed(2)} ${store?.currency ?? "AZN"}`,
      `- Gross profit: ${(sales?.gross_profit ?? 0).toFixed(2)} ${store?.currency ?? "AZN"}`,
      `- Inventory: ${inv?.total_on_hand ?? 0} on hand, ${inv?.total_reserved ?? 0} reserved, ${inv?.total_incoming ?? 0} incoming PO, total asset value ${(inv?.inventory_value ?? 0).toFixed(2)} ${store?.currency ?? "AZN"}`,
      `- Low stock alerts: ${lowStock.length ? lowStock.map((l) => `${l.product_name} (${l.sku}: ${l.available} left)`).join("; ") : "None"}`,
    ].join("\n");

    if (!env.OPENROUTER_API_KEY) {
      return {
        data: {
          provider: "openrouter-unconfigured",
          model: env.OPENROUTER_MODEL,
          reply: `OpenRouter API açarı (.env -> OPENROUTER_API_KEY) hələ daxil edilməyib. Canlı baza xülasəsi: ${sales?.active_orders ?? 0} aktiv sifariş, ${(sales?.gross_revenue ?? 0).toFixed(2)} ${store?.currency ?? "AZN"} satış, ${(sales?.gross_profit ?? 0).toFixed(2)} ${store?.currency ?? "AZN"} mənfəət, ${inv?.total_on_hand ?? 0} anbar qalığı. Real AI cavabları üçün .env faylına OPENROUTER_API_KEY əlavə edin.`,
        },
      };
    }

    const orRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://vendora.az",
        "X-Title": "Vendora AI",
      },
      body: JSON.stringify({
        model: env.OPENROUTER_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          ...history.map((h) => ({ role: h.role, content: h.content })),
          { role: "user", content: message },
        ],
        temperature: 0.4,
        max_tokens: 500,
      }),
    });

    if (!orRes.ok) {
      const errText = await orRes.text();
      req.log.error({ status: orRes.status, errText }, "OpenRouter error");
      return {
        data: {
          provider: "openrouter-error",
          model: env.OPENROUTER_MODEL,
          reply: `OpenRouter xətası (HTTP ${orRes.status}). Zəhmət olmasa OPENROUTER_API_KEY və model adını yoxlayın.`,
        },
      };
    }

    const json = (await orRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const reply =
      json.choices?.[0]?.message?.content?.trim() ||
      "Cavab generasiya edilə bilmədi.";

    return {
      data: {
        provider: "openrouter",
        model: env.OPENROUTER_MODEL,
        reply,
      },
    };
  });
}
