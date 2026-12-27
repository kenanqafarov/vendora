"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Store } from "lucide-react";
import { Button, Card, Input } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { saveSession, type StoredTenant } from "@/lib/session";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("owner@demopetcare.az");
  const [password, setPassword] = useState("Vendora123!");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{
        accessToken: string;
        refreshToken: string;
        user: { id: string; fullName: string; email: string };
        tenants: StoredTenant[];
      }>("/auth/login", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email, password }),
      });

      const firstTenant = res.tenants[0];
      if (!firstTenant) {
        setError("Bu hesabla bağlı aktiv mağaza tapılmadı.");
        return;
      }

      saveSession({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        user: res.user,
        tenants: res.tenants,
        activeTenantId: firstTenant.tenant_id,
      });

      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Giriş uğursuz oldu");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <Card className="w-full max-w-sm p-6">
        <div className="mb-6 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Store className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div>
            <h1 className="heading-md text-foreground">Vendora Giriş</h1>
            <p className="body-sm text-muted-foreground">ERP və mağaza idarəetmə paneli</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="body-sm font-medium-p text-foreground">Email</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <label className="body-sm font-medium-p text-foreground">Şifrə</label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <p className="body-sm rounded-md bg-critical-subtle px-3 py-2 text-critical-subtle-foreground">
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Giriş edilir..." : "Daxil ol"}
          </Button>
        </form>

        <div className="body-sm mt-5 border-t border-border pt-4 text-center text-muted-foreground">
          Yeni mağaza açmaq istəyirsiniz?{" "}
          <Link href="/register" className="font-medium-p text-foreground underline">
            Qeydiyyatdan keçin
          </Link>
        </div>
      </Card>
    </main>
  );
}
