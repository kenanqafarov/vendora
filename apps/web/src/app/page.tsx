import { ArrowRight, Boxes, Layers, Store, Warehouse } from "lucide-react";

const modules = [
  {
    icon: Store,
    title: "Self-Serve Storefront",
    description:
      "Hər biznes öz brend rəngi, loqosu və kataloqu ilə dəqiqələr içində onlayn mağaza açır.",
  },
  {
    icon: Warehouse,
    title: "Heavy-Duty ERP / WMS",
    description:
      "Çox-anbar qalıqları, append-only stok jurnalı, alış sifarişləri, köçürmələr və sayım.",
  },
  {
    icon: Boxes,
    title: "Variantlar, Paket & Partiya",
    description:
      "SKU/barkod, ədəd və qutu vahidləri, B2C/B2B qiymətlər və son istifadə tarixi nəzarəti.",
  },
  {
    icon: Layers,
    title: "Multi-Tenant & Mobilə Hazır API",
    description:
      "Sərt tenant_id izolyasiyası, ACID tranzaksiyalar və Expo mobil tətbiqə hazır REST/JSON API.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-20">
      <div className="mb-12 space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
          <span>Vendora Platform</span>
          <span>/</span>
          <span>Phase 1 Foundation</span>
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          One Platform. Storefront + Heavy ERP.
        </h1>
        <p className="max-w-2xl text-base text-muted-foreground">
          Multi-tenant onlayn mağaza infrastrukturu və peşəkar anbar/satış idarəetmə sistemi.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <a
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            <span>ERP Panelə Keç</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </a>
          <a
            href="/s/demo-petcare"
            className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-muted"
          >
            <span>Demo Storefront</span>
          </a>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2">
        {modules.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-lg border border-border bg-card p-5 transition hover:border-foreground/20"
            >
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-md border border-border bg-muted text-foreground">
                <Icon className="h-4 w-4" strokeWidth={1.75} />
              </div>
              <h2 className="text-sm font-semibold text-foreground">{item.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {item.description}
              </p>
            </div>
          );
        })}
      </section>
    </main>
  );
}
