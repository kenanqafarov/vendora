import { clearSession, getSession, saveSession } from "./session";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
  }
}

let inFlightRefresh: Promise<string | null> | null = null;

async function silentRefreshToken(): Promise<string | null> {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    const session = getSession();
    if (!session?.refreshToken) return null;

    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: session.refreshToken }),
        cache: "no-store",
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { data?: { accessToken?: string } };
      const newToken = json.data?.accessToken;
      if (!newToken) return null;

      saveSession({ ...session, accessToken: newToken });
      return newToken;
    } catch {
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {},
  _retried = false
): Promise<T> {
  const { auth = true, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has("Content-Type") && rest.body) {
    reqHeaders.set("Content-Type", "application/json");
  }

  if (auth) {
    const session = getSession();
    if (session?.accessToken) {
      reqHeaders.set("Authorization", `Bearer ${session.accessToken}`);
    }
    if (session?.activeTenantId) {
      reqHeaders.set("X-Tenant-ID", session.activeTenantId);
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: reqHeaders,
    cache: "no-store",
  });

  // Automatically refresh expired access token once and retry
  if (res.status === 401 && auth && !_retried) {
    const newToken = await silentRefreshToken();
    if (newToken) {
      return apiFetch<T>(path, options, true);
    }
    clearSession();
    if (typeof window !== "undefined" && window.location.pathname !== "/login") {
      window.location.href = "/login";
    }
  }

  const json = (await res.json().catch(() => ({}))) as {
    data?: T;
    error?: { code?: string; message?: string; details?: unknown };
  };

  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      json.error?.code ?? "REQUEST_FAILED",
      json.error?.message ?? `HTTP ${res.status}`,
      json.error?.details
    );
  }

  return json.data as T;
}
