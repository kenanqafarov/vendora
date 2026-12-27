"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import type { Breakpoint, SiteDocument } from "@vendora/shared";
import {
  StorefrontRenderer,
  type StorefrontProduct,
  type StorefrontThemeConfig,
} from "@/components/storefront/storefront-renderer";
import { SiteRenderer } from "@/editor/SiteRenderer";
import type { LiveProductSummary } from "@/editor/registry";
import { apiFetch } from "@/lib/api";

interface StorefrontApiResponse {
  store: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    themeConfig: StorefrontThemeConfig;
  };
  categories: Array<{ id: string; name: string; slug: string }>;
  products: StorefrontProduct[];
}

interface PublicSiteDocResponse {
  store: { id: string; name: string; slug: string; currency: string };
  document: SiteDocument;
}

export default function TenantStorefrontPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [data, setData] = useState<StorefrontApiResponse | null>(null);
  const [siteDoc, setSiteDoc] = useState<SiteDocument | null>(null);
  const [bp, setBp] = useState<Breakpoint>("desktop");
  const [notFoundErr, setNotFoundErr] = useState(false);

  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      if (w <= 767) setBp("mobile");
      else if (w <= 1024) setBp("tablet");
      else setBp("desktop");
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const load = useCallback(() => {
    apiFetch<StorefrontApiResponse>(`/storefront/${slug}`, { auth: false })
      .then(setData)
      .catch(() => setNotFoundErr(true));

    apiFetch<PublicSiteDocResponse>(`/site-documents/public/${slug}`, { auth: false })
      .then((res) => setSiteDoc(res.document))
      .catch(() => setSiteDoc(null));
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  if (notFoundErr) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6 text-center">
        <div>
          <h1 className="heading-lg">Mağaza tapılmadı</h1>
          <p className="body-md mt-1 text-muted-foreground">
            Bu Vendora mağaza ünvanı mövcud deyil.
          </p>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="body-md flex min-h-screen items-center justify-center text-muted-foreground">
        Mağaza yüklənir...
      </main>
    );
  }

  if (siteDoc) {
    const homePage = siteDoc.pages.find((p) => p.isHome) ?? siteDoc.pages[0];
    if (homePage) {
      const summaries: LiveProductSummary[] = data.products.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        description: p.description,
        images: p.images ?? [],
        price: p.variants[0]?.price ?? 0,
        variant_id: p.variants[0]?.id ?? null,
        available: p.variants.reduce((s, v) => s + v.available, 0),
      }));

      return (
        <SiteRenderer
          document={siteDoc}
          pageId={homePage.id}
          breakpoint={bp}
          isEditor={false}
          storeSlug={data.store.slug}
          products={summaries}
          currency={data.store.currency}
        />
      );
    }
  }

  return (
    <StorefrontRenderer
      store={data.store}
      categories={data.categories}
      products={data.products}
      themeConfig={data.store.themeConfig ?? {}}
      onOrderComplete={load}
    />
  );
}
