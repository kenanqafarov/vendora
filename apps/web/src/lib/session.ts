export interface StoredTenant {
  tenant_id: string;
  name: string;
  slug: string;
  currency: string;
  role: string;
}

export interface StoredSession {
  accessToken: string;
  refreshToken?: string;
  user: { id: string; fullName: string; email: string };
  tenants: StoredTenant[];
  activeTenantId: string;
}

const STORAGE_KEY = "vendora_session_v1";

export function getSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function setActiveTenant(tenantId: string): void {
  const s = getSession();
  if (!s) return;
  saveSession({ ...s, activeTenantId: tenantId });
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}
