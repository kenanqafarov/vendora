import type { TenantRole } from "@vendora/shared";
import type { FastifyRequest } from "fastify";
import { pool } from "../db/pool.js";
import { forbidden, unauthorized } from "../lib/errors.js";
import { verifyAccessToken } from "../lib/jwt.js";

export interface AuthContext {
  userId: string;
  email: string;
  tenantId?: string;
  tenantSlug?: string;
  role?: TenantRole;
}

declare module "fastify" {
  interface FastifyRequest {
    auth?: AuthContext;
  }
}

function extractBearerToken(req: FastifyRequest): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const cookieToken = req.cookies?.vendora_access;
  if (cookieToken) return cookieToken;
  return null;
}

export async function requireAuth(req: FastifyRequest): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) throw unauthorized("Missing access token");

  const payload = verifyAccessToken(token);
  if (!payload) throw unauthorized("Invalid or expired access token");

  req.auth = {
    userId: payload.sub,
    email: payload.email,
  };
}

export async function requireTenant(req: FastifyRequest): Promise<void> {
  if (!req.auth) await requireAuth(req);
  const userId = req.auth!.userId;

  const tenantIdHeader = req.headers["x-tenant-id"] as string | undefined;
  const tenantSlugHeader = req.headers["x-tenant-slug"] as string | undefined;

  let queryText: string;
  let params: unknown[];

  if (tenantIdHeader) {
    queryText = `
      SELECT m.tenant_id, t.slug, m.role
      FROM tenant_memberships m
      JOIN tenants t ON t.id = m.tenant_id
      WHERE m.user_id = $1 AND m.tenant_id = $2 AND t.is_active = TRUE
    `;
    params = [userId, tenantIdHeader];
  } else if (tenantSlugHeader) {
    queryText = `
      SELECT m.tenant_id, t.slug, m.role
      FROM tenant_memberships m
      JOIN tenants t ON t.id = m.tenant_id
      WHERE m.user_id = $1 AND t.slug = $2 AND t.is_active = TRUE
    `;
    params = [userId, tenantSlugHeader];
  } else {
    // Fallback to user's first active tenant membership
    queryText = `
      SELECT m.tenant_id, t.slug, m.role
      FROM tenant_memberships m
      JOIN tenants t ON t.id = m.tenant_id
      WHERE m.user_id = $1 AND t.is_active = TRUE
      ORDER BY m.created_at ASC
      LIMIT 1
    `;
    params = [userId];
  }

  const { rows } = await pool.query<{
    tenant_id: string;
    slug: string;
    role: TenantRole;
  }>(queryText, params);

  const membership = rows[0];
  if (!membership) {
    throw forbidden("No active membership found for requested tenant", "TENANT_ACCESS_DENIED");
  }

  req.auth!.tenantId = membership.tenant_id;
  req.auth!.tenantSlug = membership.slug;
  req.auth!.role = membership.role;
}

export function requireRole(allowed: TenantRole[]) {
  return async (req: FastifyRequest): Promise<void> => {
    if (!req.auth?.tenantId) await requireTenant(req);
    if (!req.auth?.role || !allowed.includes(req.auth.role)) {
      throw forbidden(`Role '${req.auth?.role ?? "none"}' is not allowed for this action`);
    }
  };
}
