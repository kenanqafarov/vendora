import { loginSchema, registerSchema } from "@vendora/shared";
import type { FastifyInstance } from "fastify";
import { pool, withTransaction } from "../../db/pool.js";
import {
  generateRandomToken,
  hashPassword,
  sha256,
  verifyPassword,
} from "../../lib/crypto.js";
import { badRequest, conflict, unauthorized } from "../../lib/errors.js";
import { getRefreshTokenExpiresAt, signAccessToken } from "../../lib/jwt.js";
import { requireAuth } from "../../middleware/auth.js";

export async function authRoutes(app: FastifyInstance) {
  // Self-serve Shopify-style registration: creates user + tenant + owner role + default warehouse
  app.post("/auth/register", async (req, reply) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      throw badRequest("Validation failed", parsed.error.flatten());
    }
    const { fullName, email, password, storeName, storeSlug, currency } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    const result = await withTransaction(async (client) => {
      const existingUser = await client.query(
        "SELECT id FROM users WHERE email = $1",
        [normalizedEmail]
      );
      if (existingUser.rowCount && existingUser.rowCount > 0) {
        throw conflict("Email is already registered", "EMAIL_EXISTS");
      }

      const existingTenant = await client.query(
        "SELECT id FROM tenants WHERE slug = $1",
        [storeSlug]
      );
      if (existingTenant.rowCount && existingTenant.rowCount > 0) {
        throw conflict("Store slug is already taken", "SLUG_EXISTS");
      }

      const passwordHash = hashPassword(password);
      const {
        rows: [user],
      } = await client.query<{ id: string; full_name: string; email: string }>(
        `INSERT INTO users (full_name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, full_name, email`,
        [fullName, normalizedEmail, passwordHash]
      );

      const {
        rows: [tenant],
      } = await client.query<{
        id: string;
        name: string;
        slug: string;
        currency: string;
        theme_config: Record<string, unknown>;
      }>(
        `INSERT INTO tenants (name, slug, currency)
         VALUES ($1, $2, $3)
         RETURNING id, name, slug, currency, theme_config`,
        [storeName, storeSlug, currency.toUpperCase()]
      );

      await client.query(
        `INSERT INTO tenant_memberships (tenant_id, user_id, role)
         VALUES ($1, $2, 'owner')`,
        [tenant!.id, user!.id]
      );

      const {
        rows: [warehouse],
      } = await client.query<{ id: string; name: string; code: string }>(
        `INSERT INTO warehouses (tenant_id, name, code, is_default)
         VALUES ($1, 'Əsas Anbar', 'WH-MAIN', TRUE)
         RETURNING id, name, code`,
        [tenant!.id]
      );

      const rawRefresh = generateRandomToken();
      await client.query(
        `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [user!.id, sha256(rawRefresh), getRefreshTokenExpiresAt()]
      );

      const accessToken = signAccessToken(user!.id, user!.email);
      return { user: user!, tenant: tenant!, warehouse: warehouse!, accessToken, refreshToken: rawRefresh };
    });

    reply.setCookie("vendora_access", result.accessToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 15,
    });

    return reply.code(201).send({
      data: {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        user: result.user,
        tenant: result.tenant,
        defaultWarehouse: result.warehouse,
      },
    });
  });

  app.post("/auth/login", async (req, reply) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw badRequest("Validation failed", parsed.error.flatten());
    }
    const { email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    const { rows } = await pool.query<{
      id: string;
      full_name: string;
      email: string;
      password_hash: string;
      is_active: boolean;
    }>("SELECT id, full_name, email, password_hash, is_active FROM users WHERE email = $1", [
      normalizedEmail,
    ]);

    const user = rows[0];
    if (!user || !user.is_active || !verifyPassword(password, user.password_hash)) {
      throw unauthorized("Invalid email or password", "INVALID_CREDENTIALS");
    }

    const { rows: memberships } = await pool.query<{
      tenant_id: string;
      name: string;
      slug: string;
      currency: string;
      role: string;
    }>(
      `SELECT m.tenant_id, t.name, t.slug, t.currency, m.role
       FROM tenant_memberships m
       JOIN tenants t ON t.id = m.tenant_id
       WHERE m.user_id = $1 AND t.is_active = TRUE
       ORDER BY m.created_at ASC`,
      [user.id]
    );

    const rawRefresh = generateRandomToken();
    await pool.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [user.id, sha256(rawRefresh), getRefreshTokenExpiresAt()]
    );

    const accessToken = signAccessToken(user.id, user.email);

    reply.setCookie("vendora_access", accessToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 15,
    });

    return {
      data: {
        accessToken,
        refreshToken: rawRefresh,
        user: { id: user.id, fullName: user.full_name, email: user.email },
        tenants: memberships,
      },
    };
  });

  app.post("/auth/refresh", async (req, reply) => {
    const body = req.body as { refreshToken?: string } | undefined;
    if (!body?.refreshToken) {
      throw badRequest("refreshToken is required");
    }

    const tokenHash = sha256(body.refreshToken);
    const { rows } = await pool.query<{
      id: string;
      user_id: string;
      email: string;
      expires_at: Date;
      revoked_at: Date | null;
    }>(
      `SELECT rt.id, rt.user_id, u.email, rt.expires_at, rt.revoked_at
       FROM refresh_tokens rt
       JOIN users u ON u.id = rt.user_id
       WHERE rt.token_hash = $1 AND u.is_active = TRUE`,
      [tokenHash]
    );

    const record = rows[0];
    if (!record || record.revoked_at || new Date(record.expires_at) < new Date()) {
      throw unauthorized("Invalid or expired refresh token");
    }

    const accessToken = signAccessToken(record.user_id, record.email);
    reply.setCookie("vendora_access", accessToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 15,
    });

    return { data: { accessToken } };
  });

  app.post("/auth/logout", async (req, reply) => {
    const body = req.body as { refreshToken?: string } | undefined;
    if (body?.refreshToken) {
      await pool.query(
        "UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1",
        [sha256(body.refreshToken)]
      );
    }
    reply.clearCookie("vendora_access", { path: "/" });
    return { data: { loggedOut: true } };
  });

  app.get("/auth/me", { preHandler: [requireAuth] }, async (req) => {
    const userId = req.auth!.userId;
    const {
      rows: [user],
    } = await pool.query<{ id: string; full_name: string; email: string }>(
      "SELECT id, full_name, email FROM users WHERE id = $1",
      [userId]
    );

    const { rows: tenants } = await pool.query(
      `SELECT m.tenant_id, t.name, t.slug, t.currency, t.theme_config, t.enabled_modules, m.role
       FROM tenant_memberships m
       JOIN tenants t ON t.id = m.tenant_id
       WHERE m.user_id = $1 AND t.is_active = TRUE`,
      [userId]
    );

    return { data: { user, tenants } };
  });
}
