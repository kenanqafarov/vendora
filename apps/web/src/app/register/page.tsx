"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Store } from "lucide-react";
import { Button, Card, Input, Select } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { saveSession } from "@/lib/session";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeSlug, setStoreSlug] = useState("");
  const [currency, setCurrency] = useState("AZN");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleStoreNameChange = (val: string) => {
    setStoreName(val);
    const autoSlug = val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    setStoreSlug(autoSlug);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{
        accessToken: string;
        refreshToken: string;
        user: { id: string; full_name: string; email: string };
        tenant: { id: string; name: string; slug: string; currency: string };
      }>("/auth/register", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          fullName,
          email,
          password,
          storeName,
          storeSlug,
          currency,
        }),
      });

      saveSession({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        user: {
          id: res.user.id,
          fullName: res.user.full_name,
          email: res.user.email,
        },
        tenants: [
          {
            tenant_id: res.tenant.id,
            name: res.tenant.name,
            slug: res.tenant.slug,
            currency: res.tenant.currency,
            role: "owner",
          },
        ],
        activeTenantId: res.tenant.id,
      });

      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Qeydiyyat uğursuz oldu");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-10">
      <Card className="w-full max-w-md p-6">
        <div className="mb-6 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Store className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div>
            <h1 className="heading-md text-foreground">
              Yeni Vendora Mağazası Yarat
            </h1>
            <p className="body-sm text-muted-foreground">
              Öz onlayn mağazanız və ERP anbarınız 1 dəqiqəyə hazır olsun
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Ad və Soyad</label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Məs: Kənan Qafarov"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Email</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.az"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Şifrə (min. 8 simvol)</label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Mağaza / Brend adı</label>
              <Input
                value={storeName}
                onChange={(e) => handleStoreNameChange(e.target.value)}
                placeholder="Məs: Mır Mır Su"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Valyuta</label>
              <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                <option value="AZN">AZN</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="TRY">TRY</option>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Mağaza linki (slug)</label>
            <div className="flex items-center rounded-md border border-border bg-muted/40">
              <span className="body-sm px-2.5 text-muted-foreground">/s/</span>
              <Input
                value={storeSlug}
                onChange={(e) => setStoreSlug(e.target.value.toLowerCase())}
                placeholder="brend-adi"
                className="border-0 bg-transparent focus:border-0"
                required
              />
            </div>
          </div>

          {error && (
            <p className="body-sm rounded-md bg-critical-subtle px-3 py-2 text-critical-subtle-foreground">
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Yaradılır..." : "Mağazanı Yarat"}
          </Button>
        </form>

        <div className="body-sm mt-5 border-t border-border pt-4 text-center text-muted-foreground">
          Artıq hesabınız var?{" "}
          <Link href="/login" className="font-medium-p text-foreground underline">
            Daxil olun
          </Link>
        </div>
      </Card>
    </main>
  );
}
