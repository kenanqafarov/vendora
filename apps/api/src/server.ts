import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import Fastify from "fastify";
import { env } from "./config/env.js";
import { pool } from "./db/pool.js";
import { AppError } from "./lib/errors.js";
import { aiRoutes } from "./modules/ai/routes.js";
import { analyticsRoutes } from "./modules/analytics/routes.js";
import { authRoutes } from "./modules/auth/routes.js";
import { catalogRoutes } from "./modules/catalog/routes.js";
import { customerRoutes } from "./modules/customers/routes.js";
import { inventoryRoutes } from "./modules/inventory/routes.js";
import { orderRoutes } from "./modules/orders/routes.js";
import { purchasingRoutes } from "./modules/purchasing/routes.js";
import { siteBuilderRoutes } from "./modules/site-builder/routes.js";
import { storefrontRoutes } from "./modules/storefront/routes.js";
import { tenantRoutes } from "./modules/tenants/routes.js";
import { themeEngineRoutes } from "./modules/themes/routes.js";
import { uploadRoutes } from "./modules/uploads/routes.js";

export function buildServer() {
  const app = Fastify({
    logger: true,
    bodyLimit: 25 * 1024 * 1024,
  });

  app.register(cors, {
    origin: true,
    credentials: true,
  });

  app.register(cookie);

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof AppError) {
      return reply.code(err.statusCode).send({
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
        },
      });
    }
    app.log.error(err);
    return reply.code(500).send({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Unexpected server error",
      },
    });
  });

  app.get("/health", async () => {
    const { rows } = await pool.query<{ now: string }>("SELECT NOW()::text AS now");
    return {
      status: "ok",
      service: "vendora-api",
      dbTime: rows[0]?.now ?? null,
    };
  });

  app.register(
    async (v1) => {
      v1.get("/health", async () => ({ data: { status: "ok", version: "0.1.0" } }));
      await v1.register(authRoutes);
      await v1.register(tenantRoutes);
      await v1.register(catalogRoutes);
      await v1.register(inventoryRoutes);
      await v1.register(purchasingRoutes);
      await v1.register(customerRoutes);
      await v1.register(orderRoutes);
      await v1.register(analyticsRoutes);
      await v1.register(aiRoutes);
      await v1.register(storefrontRoutes);
      await v1.register(themeEngineRoutes);
      await v1.register(siteBuilderRoutes);
      await v1.register(uploadRoutes);
    },
    { prefix: "/api/v1" }
  );

  return app;
}

const isMain = process.argv[1]?.endsWith("server.ts") || process.argv[1]?.endsWith("server.js");
if (isMain) {
  const app = buildServer();
  app.listen({ port: env.API_PORT, host: env.API_HOST }).catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
}
