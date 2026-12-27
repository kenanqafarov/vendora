"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Monitor,
  Paintbrush,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { ErpShell } from "@/components/erp-shell";
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Textarea,
  Toast,
} from "@/components/ui/primitives";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

const API_ORIGIN =
  (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1").replace(/\/api\/v1\/?$/, "");

interface TemplateRecord {
  id: string;
  slug: string;
  name: string;
  category: string;
  layout_style: string;
  color_scheme: string;
  source_repo: string;
  license: string;
  thumbnail_desktop_url: string | null;
  thumbnail_mobile_url: string | null;
  storage_path: string;
  default_schema: {
    colors?: { primary?: string; secondary?: string; background?: string; text?: string };
  };
}

interface TenantThemeRecord {
  id: string;
  template_id: string;
  name: string;
  is_published: boolean;
  custom_css: string;
  updated_at: string;
  template_slug: string;
  template_name: string;
  category: string;
  license: string;
}

interface TemplatesMeta {
  page: number;
  limit: number;
  total: number;
  categories: Array<{ category: string; count: number }>;
}

function ThemeStoreWorkspace() {
  const router = useRouter();
  const [viewTab, setViewTab] = useState<"library" | "explore">("library");
  const [tenantThemes, setTenantThemes] = useState<TenantThemeRecord[]>([]);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [meta, setMeta] = useState<TemplatesMeta>({
    page: 1,
    limit: 9,
    total: 0,
    categories: [],
  });

  // Filters & Pagination for template explorer + library drafts
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [layout, setLayout] = useState("all");
  const [colorScheme, setColorScheme] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);
  const [libraryPage, setLibraryPage] = useState(1);
  const LIBRARY_PAGE_SIZE = 5;

  // Full-screen interactive Demo Preview state
  const [demoTemplate, setDemoTemplate] = useState<TemplateRecord | null>(null);
  const [demoViewport, setDemoViewport] = useState<"desktop" | "mobile">("desktop");

  // Edit CSS Code Modal
  const [cssTheme, setCssTheme] = useState<TenantThemeRecord | null>(null);
  const [cssDraft, setCssDraft] = useState("");

  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadTenantThemes = useCallback(() => {
    apiFetch<TenantThemeRecord[]>("/tenant-themes")
      .then(setTenantThemes)
      .catch(console.error);
  }, []);

  const loadTemplates = useCallback(() => {
    const qs = new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
      category,
      layout,
      colorScheme,
    });
    if (search.trim()) qs.set("search", search.trim());

    fetch(`${API_ORIGIN}/api/v1/templates?${qs.toString()}`)
      .then((r) => r.json())
      .then((json: { data: TemplateRecord[]; meta: TemplatesMeta }) => {
        setTemplates(json.data ?? []);
        if (json.meta) setMeta(json.meta);
      })
      .catch(console.error);
  }, [page, pageSize, category, layout, colorScheme, search]);

  useEffect(() => {
    loadTenantThemes();
  }, [loadTenantThemes]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const publishedTheme = tenantThemes.find((t) => t.is_published) ?? tenantThemes[0] ?? null;
  const draftThemes = tenantThemes.filter((t) => t.id !== publishedTheme?.id);
  const libraryTotalPages = Math.max(1, Math.ceil(draftThemes.length / LIBRARY_PAGE_SIZE));
  const safeLibraryPage = Math.min(libraryPage, libraryTotalPages);
  const pagedDraftThemes = draftThemes.slice(
    (safeLibraryPage - 1) * LIBRARY_PAGE_SIZE,
    safeLibraryPage * LIBRARY_PAGE_SIZE
  );

  const handleInstall = async (tpl: TemplateRecord, openCustomizer = false) => {
    setBusyId(tpl.id);
    try {
      const created = await apiFetch<TenantThemeRecord>("/tenant-themes/install", {
        method: "POST",
        body: JSON.stringify({
          templateId: tpl.id,
          name: `${tpl.name}`,
          publish: openCustomizer ? false : undefined,
        }),
      });
      setDemoTemplate(null);
      loadTenantThemes();
      setToast(`Installed "${tpl.name}" to Theme Library`);
      if (openCustomizer) {
        router.push(`/dashboard/online-store/editor/${created.id}`);
      } else {
        setViewTab("library");
      }
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Install failed");
    } finally {
      setBusyId(null);
    }
  };

  const handlePublish = async (id: string) => {
    setBusyId(id);
    try {
      await apiFetch(`/tenant-themes/${id}/publish`, { method: "POST", body: JSON.stringify({}) });
      loadTenantThemes();
      setToast("Theme published as live storefront");
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (id: string) => {
    setBusyId(id);
    try {
      await apiFetch(`/tenant-themes/${id}/duplicate`, { method: "POST", body: JSON.stringify({}) });
      loadTenantThemes();
      setToast("Theme duplicated into library");
    } finally {
      setBusyId(null);
    }
  };

  const handleReset = async (id: string) => {
    setBusyId(id);
    try {
      await apiFetch(`/tenant-themes/${id}/reset`, { method: "POST", body: JSON.stringify({}) });
      loadTenantThemes();
      setToast("Theme reset to template defaults");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await apiFetch(`/tenant-themes/${id}`, { method: "DELETE" });
      loadTenantThemes();
      setToast("Draft theme removed");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Cannot delete published theme");
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCss = async () => {
    if (!cssTheme) return;
    setBusyId(cssTheme.id);
    try {
      await apiFetch(`/tenant-themes/${cssTheme.id}`, {
        method: "PATCH",
        body: JSON.stringify({ customCss: cssDraft, versionLabel: "Custom CSS edit" }),
      });
      setCssTheme(null);
      loadTenantThemes();
      setToast("Custom CSS saved");
    } finally {
      setBusyId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(meta.total / meta.limit));

  return (
    <ErpShell
      title="Theme Store & Library"
      subtitle="Manage your published storefront theme, version snapshots, and explore open-source HTML/CSS templates."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={viewTab === "explore" ? "primary" : "outline"}
            onClick={() => setViewTab(viewTab === "explore" ? "library" : "explore")}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {viewTab === "explore"
                ? "Back to Theme Library"
                : `Explore Templates (${meta.total})`}
            </span>
          </Button>
          {publishedTheme && (
            <Link href={`/dashboard/online-store/editor/${publishedTheme.id}`}>
              <Button size="sm">
                <Paintbrush className="h-3.5 w-3.5" />
                <span>Customize</span>
              </Button>
            </Link>
          )}
        </div>
      }
    >
      <div className="mb-5">
        <Tabs value={viewTab} onValueChange={(v) => setViewTab(v as "library" | "explore")}>
          <TabsList className="rounded-full border border-border bg-muted p-1">
            <TabsTrigger value="library" className="rounded-full">
              Theme Library ({tenantThemes.length})
            </TabsTrigger>
            <TabsTrigger value="explore" className="rounded-full">
              Explore Open-Source Store ({meta.total})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {viewTab === "library" ? (
        <div className="space-y-6">
          {/* 1. Current Published Theme Hero Card */}
          {publishedTheme && (
            <Card className="overflow-hidden">
              <div className="grid gap-0 lg:grid-cols-12">
                {/* Live Mini Preview Iframe Container with balanced aspect ratio & no scrollbar */}
                <div className="relative h-60 overflow-hidden border-b border-border bg-muted/40 lg:col-span-5 lg:h-[270px] lg:border-b-0 lg:border-r">
                  <div className="relative h-full w-full overflow-hidden">
                    <iframe
                      src={`${API_ORIGIN}/api/v1/tenant-themes/${publishedTheme.id}/render?editor=false&mini=1`}
                      title={publishedTheme.name}
                      tabIndex={-1}
                      scrolling="no"
                      className="pointer-events-none absolute left-0 top-0 h-[800px] w-[1400px] origin-top-left scale-[0.35] border-0 bg-card select-none overflow-hidden"
                      style={{ overflow: "hidden", msOverflowStyle: "none", scrollbarWidth: "none" }}
                    />
                  </div>
                  <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-border/20" />
                </div>

                {/* Metadata & Shopify-style Actions */}
                <div className="flex flex-col justify-between p-5 lg:col-span-7 lg:p-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="success" progress="complete">
                        Current theme
                      </Badge>
                      <Badge tone="neutral">{publishedTheme.category}</Badge>
                      <Badge tone="info">{publishedTheme.license}</Badge>
                    </div>
                    <h2 className="heading-lg mt-2.5 text-foreground">{publishedTheme.name}</h2>
                    <p className="body-sm mt-1 text-muted-foreground">
                      Base template: <span className="font-medium-p">{publishedTheme.template_name}</span> · Last saved:{" "}
                      <span className="font-mono">
                        {new Date(publishedTheme.updated_at).toLocaleString()}
                      </span>
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                    <Link href={`/dashboard/online-store/editor/${publishedTheme.id}`}>
                      <Button size="sm">
                        <Paintbrush className="h-3.5 w-3.5" />
                        <span>Customize</span>
                      </Button>
                    </Link>
                    <a
                      href={`${API_ORIGIN}/api/v1/tenant-themes/${publishedTheme.id}/render?editor=false`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Button size="sm" variant="outline">
                        <Eye className="h-3.5 w-3.5" />
                        <span>Preview</span>
                      </Button>
                    </a>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === publishedTheme.id}
                      onClick={() => handleDuplicate(publishedTheme.id)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Duplicate</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busyId === publishedTheme.id}
                      onClick={() => handleReset(publishedTheme.id)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset to default</span>
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* 2. Installed Draft Themes in Library */}
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h3 className="heading-md text-foreground">Theme library</h3>
                <p className="body-sm text-muted-foreground">
                  Customize draft themes safely before publishing them live.
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setViewTab("explore")}>
                Explore more templates
              </Button>
            </div>

            {draftThemes.length === 0 ? (
              <div className="p-8 text-center">
                <p className="body-md text-muted-foreground">
                  No draft themes installed yet. Browse the open-source Theme Store to add one.
                </p>
              </div>
            ) : (
              <>
                <div className="divide-y divide-border">
                  {pagedDraftThemes.map((t) => (
                    <div
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="heading-sm text-foreground">{t.name}</p>
                          <Badge tone="neutral">Draft</Badge>
                          <Badge tone="info">{t.category}</Badge>
                        </div>
                        <p className="body-xs mt-1 text-muted-foreground">
                          Template: {t.template_name} · Updated{" "}
                          {new Date(t.updated_at).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="slim"
                          variant="outline"
                          disabled={busyId === t.id}
                          onClick={() => handlePublish(t.id)}
                        >
                          Publish
                        </Button>
                        <Link href={`/dashboard/online-store/editor/${t.id}`}>
                          <Button size="slim">Customize</Button>
                        </Link>
                        <Button
                          size="slim"
                          variant="ghost"
                          onClick={() => handleDelete(t.id)}
                          className="text-critical-subtle-foreground"
                          title="Delete draft"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Theme Library Drafts Pagination */}
                {libraryTotalPages > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-5 py-3">
                    <span className="body-xs text-muted-foreground">
                      Showing {(safeLibraryPage - 1) * LIBRARY_PAGE_SIZE + 1}–
                      {Math.min(safeLibraryPage * LIBRARY_PAGE_SIZE, draftThemes.length)} of{" "}
                      {draftThemes.length} drafts
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="slim"
                        variant="outline"
                        disabled={safeLibraryPage <= 1}
                        onClick={() => setLibraryPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        <span>Prev</span>
                      </Button>
                      {Array.from({ length: libraryTotalPages }, (_, idx) => idx + 1).map((num) => (
                        <Button
                          key={num}
                          size="slim"
                          variant={num === safeLibraryPage ? "primary" : "outline"}
                          onClick={() => setLibraryPage(num)}
                          className="min-w-8"
                        >
                          {num}
                        </Button>
                      ))}
                      <Button
                        size="slim"
                        variant="outline"
                        disabled={safeLibraryPage >= libraryTotalPages}
                        onClick={() => setLibraryPage((p) => Math.min(libraryTotalPages, p + 1))}
                      >
                        <span>Next</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      ) : (
        /* EXPLORE 2,000+ OPEN-SOURCE TEMPLATES GALLERY */
        <div className="space-y-4">
          <Card className="p-4">
            <div className="grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-5">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search templates by name, industry, or repo..."
                  className="pl-9"
                />
              </div>

              <div className="md:col-span-3">
                <Select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All Categories ({meta.total})</option>
                  {meta.categories.map((c) => (
                    <option key={c.category} value={c.category}>
                      {c.category} ({c.count})
                    </option>
                  ))}
                </Select>
              </div>

              <div className="md:col-span-2">
                <Select
                  value={layout}
                  onChange={(e) => {
                    setLayout(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All Layouts</option>
                  <option value="Editorial">Editorial</option>
                  <option value="Bento Grid">Bento Grid</option>
                  <option value="Product-First">Product-First</option>
                  <option value="Lookbook">Lookbook</option>
                  <option value="Dense Catalog">Dense Catalog</option>
                </Select>
              </div>

              <div className="md:col-span-2">
                <Select
                  value={colorScheme}
                  onChange={(e) => {
                    setColorScheme(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All Colors</option>
                  <option value="Light">Light</option>
                  <option value="Dark">Dark</option>
                  <option value="Warm">Warm</option>
                  <option value="Pastel">Pastel</option>
                </Select>
              </div>
            </div>
          </Card>

          {/* Template Cards Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((tpl) => {
              const colors = tpl.default_schema?.colors ?? {};
              const bgCol = colors.background ?? "#FFFFFF";
              const fgCol = colors.text ?? "#121212";
              const priCol = colors.primary ?? "#121212";
              const secCol = colors.secondary ?? "#005BD3";

              return (
                <Card key={tpl.id} className="flex flex-col justify-between overflow-hidden">
                  <div
                    onClick={() => setDemoTemplate(tpl)}
                    style={{ backgroundColor: bgCol, color: fgCol }}
                    className="group relative h-44 cursor-pointer overflow-hidden border-b border-border p-4"
                  >
                    {tpl.thumbnail_desktop_url ? (
                      <img
                        src={tpl.thumbnail_desktop_url}
                        alt={tpl.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <>
                        <div
                          style={{ backgroundColor: priCol }}
                          className="mb-3 h-2 w-full rounded-full opacity-90"
                        />
                        <div className="flex items-center justify-between">
                          <span className="body-xs font-bold">{tpl.name}</span>
                          <span
                            style={{ backgroundColor: priCol }}
                            className="body-xs rounded-full px-2.5 py-0.5 text-primary-foreground"
                          >
                            Shop
                          </span>
                        </div>
                        <div className="mt-4 space-y-2">
                          <div className="h-3 w-3/4 rounded bg-current opacity-20" />
                          <div className="h-2 w-1/2 rounded bg-current opacity-10" />
                        </div>
                        <div className="mt-5 grid grid-cols-3 gap-2">
                          {[1, 2, 3].map((k) => (
                            <div
                              key={k}
                              className="h-12 rounded-lg border border-current/15 bg-current/5"
                            />
                          ))}
                        </div>
                      </>
                    )}

                    <div className="absolute inset-0 flex items-center justify-center bg-sidebar/40 opacity-0 transition group-hover:opacity-100">
                      <span className="body-xs font-semibold-p inline-flex items-center gap-1.5 rounded-full bg-card px-3.5 py-1.5 text-foreground shadow">
                        <Eye className="h-3.5 w-3.5" />
                        Live Demo Preview
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="heading-sm text-foreground">{tpl.name}</h3>
                        <div className="flex items-center gap-1">
                          <span
                            style={{ backgroundColor: priCol }}
                            className="h-3.5 w-3.5 rounded-full border border-border"
                          />
                          <span
                            style={{ backgroundColor: secCol }}
                            className="h-3.5 w-3.5 rounded-full border border-border"
                          />
                        </div>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <Badge tone="info">{tpl.category}</Badge>
                        <Badge tone="neutral">{tpl.layout_style}</Badge>
                        <span className="body-xs font-mono text-muted-foreground">
                          {tpl.license}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-border pt-3">
                      <Button
                        size="slim"
                        variant="outline"
                        className="flex-1"
                        onClick={() => setDemoTemplate(tpl)}
                      >
                        <Eye className="h-3 w-3" />
                        <span>Demo</span>
                      </Button>
                      <Button
                        size="slim"
                        className="flex-1"
                        disabled={busyId === tpl.id}
                        onClick={() => handleInstall(tpl, true)}
                      >
                        {busyId === tpl.id ? "Installing..." : "Install & Customize"}
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Numbered Pagination Bar with Per-Page Selector */}
          <Card className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="body-sm text-muted-foreground">
                {meta.total === 0
                  ? "0 templates"
                  : `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, meta.total)} of ${meta.total} templates`}
              </span>
              <div className="flex items-center gap-1.5">
                <span className="body-xs text-muted-foreground">Per page:</span>
                <Select
                  value={String(pageSize)}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="body-xs h-7 w-18"
                >
                  <option value="6">6</option>
                  <option value="9">9</option>
                  <option value="12">12</option>
                  <option value="24">24</option>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                size="slim"
                variant="outline"
                disabled={page <= 1}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </Button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                .filter(
                  (num) =>
                    num === 1 ||
                    num === totalPages ||
                    Math.abs(num - page) <= 1
                )
                .map((num, i, arr) => {
                  const prev = arr[i - 1];
                  const showEllipsis = prev !== undefined && num - prev > 1;
                  return (
                    <span key={num} className="inline-flex items-center gap-1.5">
                      {showEllipsis && (
                        <span className="body-xs px-1 text-muted-foreground">...</span>
                      )}
                      <Button
                        size="slim"
                        variant={num === page ? "primary" : "outline"}
                        onClick={() => {
                          setPage(num);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="min-w-8"
                      >
                        {num}
                      </Button>
                    </span>
                  );
                })}

              <Button
                size="slim"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => {
                  setPage((p) => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Full-Screen Interactive Demo Preview Overlay */}
      {demoTemplate && (
        <div className="fixed inset-0 z-50 flex flex-col bg-sidebar">
          <div className="flex h-13 shrink-0 items-center justify-between border-b border-sidebar-border px-4 text-sidebar-foreground">
            <div className="flex items-center gap-3">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setDemoTemplate(null)}
              >
                <X className="h-3.5 w-3.5" />
                <span>Close</span>
              </Button>
              <div>
                <p className="heading-xs text-sidebar-foreground">{demoTemplate.name}</p>
                <p className="body-xs text-sidebar-muted">
                  {demoTemplate.category} · {demoTemplate.source_repo} ({demoTemplate.license})
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-full bg-sidebar-accent p-1">
              <Button
                size="slim"
                variant={demoViewport === "desktop" ? "primary" : "ghost"}
                onClick={() => setDemoViewport("desktop")}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>Desktop</span>
              </Button>
              <Button
                size="slim"
                variant={demoViewport === "mobile" ? "primary" : "ghost"}
                onClick={() => setDemoViewport("mobile")}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Mobile</span>
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={busyId === demoTemplate.id}
                onClick={() => handleInstall(demoTemplate, false)}
              >
                Add to Theme Library
              </Button>
              <Button
                size="sm"
                disabled={busyId === demoTemplate.id}
                onClick={() => handleInstall(demoTemplate, true)}
              >
                <Check className="h-3.5 w-3.5" />
                <span>Install &amp; Customize</span>
              </Button>
            </div>
          </div>

          <div className="flex flex-1 justify-center overflow-auto bg-background p-4">
            <iframe
              src={`${API_ORIGIN}/api/v1/templates/${demoTemplate.slug}/preview`}
              title={demoTemplate.name}
              className={cn(
                "h-full rounded-2xl border border-border bg-card shadow-2xl transition-all duration-300",
                demoViewport === "desktop" ? "w-full" : "w-sm"
              )}
            />
          </div>
        </div>
      )}

      {/* Custom CSS Code Modal */}
      <Modal
        open={Boolean(cssTheme)}
        title={cssTheme ? `Edit Custom CSS · ${cssTheme.name}` : ""}
        onClose={() => setCssTheme(null)}
      >
        <div className="space-y-3">
          <Textarea
            rows={10}
            value={cssDraft}
            onChange={(e) => setCssDraft(e.target.value)}
            placeholder="/* Override storefront CSS variables or selectors */"
            className="body-xs font-mono"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCssTheme(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveCss} disabled={busyId === cssTheme?.id}>
              Save CSS
            </Button>
          </div>
        </div>
      </Modal>

      <Toast message={toast} onClose={() => setToast(null)} />
    </ErpShell>
  );
}

export default function ThemesStorePage() {
  return <ThemeStoreWorkspace />;
}
