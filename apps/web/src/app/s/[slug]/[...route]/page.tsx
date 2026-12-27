"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  matchRoute,
  normalizeRoute,
  type Breakpoint,
  type SiteDocument,
} from "@vendora/shared";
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

function useViewportBreakpoint(): Breakpoint {
  const [bp, setBp] = useState<Breakpoint>("desktop");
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
  return bp;
}

export default function TenantStorefrontDynamicRoutePage() {
  const params = useParams<{ slug: string; route?: string[] }>();
  const router = useRouter();
  const slug = params.slug;
  const segments = params.route ?? [];
  const rawPath = normalizeRoute(`/${segments.join("/")}`);
  const bp = useViewportBreakpoint();

  const [data, setData] = useState<StorefrontApiResponse | null>(null);
  const [siteDoc, setSiteDoc] = useState<SiteDocument | null>(null);
  const [siteDocLoaded, setSiteDocLoaded] = useState(false);
  const [notFoundErr, setNotFoundErr] = useState(false);

  const load = useCallback(() => {
    apiFetch<StorefrontApiResponse>(`/storefront/${slug}`, { auth: false })
      .then(setData)
      .catch(() => setNotFoundErr(true));

    apiFetch<PublicSiteDocResponse>(`/site-documents/public/${slug}`, { auth: false })
      .then((res) => setSiteDoc(res.document))
      .catch(() => setSiteDoc(null))
      .finally(() => setSiteDocLoaded(true));
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  // Apply configured 301/302 redirects from SiteDocument
  useEffect(() => {
    if (!siteDoc) return;
    const redir = siteDoc.settings.redirects.find(
      (r) => normalizeRoute(r.from) === rawPath
    );
    if (redir) {
      const target = normalizeRoute(redir.to);
      router.replace(target === "/" ? `/s/${slug}` : `/s/${slug}${target}`);
    }
  }, [siteDoc, rawPath, slug, router]);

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

  if (!data || !siteDocLoaded) {
    return (
      <main className="body-md flex min-h-screen items-center justify-center text-muted-foreground">
        Mağaza yüklənir...
      </main>
    );
  }

  // If this store has a published SiteDocument, ALWAYS resolve via SiteDocument (including /404 system page!)
  if (siteDoc) {
    const staticMatch = siteDoc.pages.find(
      (p) => p.type !== "dynamic" && p.type !== "system" && normalizeRoute(p.route) === rawPath
    );
    let matchedPage = staticMatch;
    let dynamicItem: Record<string, unknown> | null = null;

    if (!matchedPage) {
      for (const p of siteDoc.pages.filter((pg) => pg.type === "dynamic")) {
        const m = matchRoute(p.route, rawPath);
        if (m) {
          const paramVal = Object.values(m)[0];
          const prod = data.products.find((pr) => pr.slug === paramVal);
          if (prod) {
            matchedPage = p;
            dynamicItem = {
              id: prod.id,
              name: prod.name,
              slug: prod.slug,
              description: prod.description ?? "",
              images: prod.images ?? [],
              price: prod.variants[0]?.price ?? 0,
            };
          }
          break;
        }
      }
    }

    // No matching static or dynamic route -> render the SiteDocument's 404 system page!
    if (!matchedPage) {
      matchedPage =
        siteDoc.pages.find((p) => normalizeRoute(p.route) === "/404") ??
        siteDoc.pages.find((p) => p.type === "system");
    }

    if (matchedPage) {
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
          pageId={matchedPage.id}
          breakpoint={bp}
          isEditor={false}
          storeSlug={data.store.slug}
          products={summaries}
          currency={data.store.currency}
          dynamicItem={dynamicItem}
        />
      );
    }

    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <h1 className="heading-lg">404 — Səhifə tapılmadı</h1>
        <p className="body-md mt-1 text-muted-foreground">
          Axtardığınız ünvan ({rawPath}) bu mağazada mövcud deyil.
        </p>
        <a
          href={`/s/${slug}`}
          className="mt-4 inline-flex items-center rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground"
        >
          Ana səhifəyə qayıt
        </a>
      </main>
    );
  }

  // Fallback to legacy StorefrontRenderer ONLY if route exists in legacy pages or matches a real product
  const isProductDetail = segments[0] === "products" && Boolean(segments[1]);
  const productSlug = isProductDetail ? segments[1] ?? null : null;
  const matchedProduct = productSlug ? data.products.find((p) => p.slug === productSlug) : null;
  const legacyPages = data.store.themeConfig?.pages ?? [];
  const legacyRouteExists = legacyPages.some((p) => normalizeRoute(p.path) === rawPath);

  if (!matchedProduct && !legacyRouteExists) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <h1 className="heading-lg">404 — Səhifə tapılmadı</h1>
        <p className="body-md mt-1 text-muted-foreground">
          Axtardığınız ünvan ({rawPath}) bu mağazada mövcud deyil.
        </p>
        <a
          href={`/s/${slug}`}
          className="mt-4 inline-flex items-center rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground"
        >
          Ana səhifəyə qayıt
        </a>
      </main>
    );
  }

  const currentRoute = matchedProduct ? "/catalog" : rawPath;

  return (
    <StorefrontRenderer
      store={data.store}
      categories={data.categories}
      products={data.products}
      themeConfig={data.store.themeConfig ?? {}}
      currentRoute={currentRoute}
      activeProductSlug={matchedProduct ? productSlug : null}
      onOrderComplete={load}
    />
  );
}
