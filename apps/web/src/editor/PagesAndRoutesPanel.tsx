"use client";

import { useState, type FormEvent } from "react";
import { Copy, Globe, Home, Plus, Trash2 } from "lucide-react";
import { slugifyAz, validateRoute } from "@vendora/shared";
import { Badge, Button, Input, Modal, Select, Textarea } from "@/components/ui/primitives";
import { useEditorStore } from "./store";
import { cn } from "@/lib/utils";

export function PagesAndRoutesPanel({ onToast }: { onToast: (msg: string) => void }) {
  const doc = useEditorStore((s) => s.document);
  const activePageId = useEditorStore((s) => s.activePageId);
  const products = useEditorStore((s) => s.products);
  const previewItemId = useEditorStore((s) => s.previewItemId);
  const storeMeta = useEditorStore((s) => s.storeMeta);

  const setActivePageId = useEditorStore((s) => s.setActivePageId);
  const setPreviewItemId = useEditorStore((s) => s.setPreviewItemId);
  const addPage = useEditorStore((s) => s.addPage);
  const updatePageRoute = useEditorStore((s) => s.updatePageRoute);
  const updatePageMeta = useEditorStore((s) => s.updatePageMeta);
  const setHomePage = useEditorStore((s) => s.setHomePage);
  const duplicatePage = useEditorStore((s) => s.duplicatePage);
  const deletePage = useEditorStore((s) => s.deletePage);

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRoute, setNewRoute] = useState("");
  const [routeTouched, setRouteTouched] = useState(false);
  const [newType, setNewType] = useState<"static" | "dynamic">("static");
  const [newTemplate, setNewTemplate] = useState<"blank" | "about" | "contact" | "product">("blank");

  const [editRouteVal, setEditRouteVal] = useState("");
  const [createRedirect, setCreateRedirect] = useState(true);

  if (!doc) return null;
  const activePage = doc.pages.find((p) => p.id === activePageId) ?? doc.pages[0]!;

  const computedRoute =
    routeTouched
      ? newRoute
      : newType === "dynamic"
        ? "/products/[handle]"
        : `/${slugifyAz(newName)}`;

  const addValidation = newName.trim()
    ? validateRoute(computedRoute || "/", doc.pages)
    : { ok: true };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !addValidation.ok) return;
    addPage({
      name: newName.trim(),
      route: computedRoute || "/",
      type: newType,
      template: newType === "dynamic" ? "product" : newTemplate,
    });
    onToast(`Page "${newName.trim()}" (${computedRoute}) created`);
    setNewName("");
    setNewRoute("");
    setRouteTouched(false);
    setAddOpen(false);
  };

  const handleRouteSave = () => {
    const res = validateRoute(editRouteVal, doc.pages, activePage.id);
    if (!res.ok) {
      onToast(res.error ?? "Invalid route");
      return;
    }
    updatePageRoute(activePage.id, editRouteVal, createRedirect);
    onToast(createRedirect ? "Route updated + 301 redirect created" : "Route updated");
    setEditRouteVal("");
  };

  return (
    <div className="space-y-4">
      <Button size="sm" className="w-full" onClick={() => setAddOpen(true)}>
        <Plus className="h-3.5 w-3.5" />
        <span>Add Page &amp; Route</span>
      </Button>

      {/* Page List */}
      <div className="space-y-1.5">
        {doc.pages.map((pg) => {
          const active = pg.id === activePage.id;
          return (
            <div
              key={pg.id}
              onClick={() => {
                setActivePageId(pg.id);
                setEditRouteVal("");
              }}
              className={cn(
                "cursor-pointer rounded-xl border px-3 py-2 transition",
                active ? "border-ring bg-muted" : "border-border hover:bg-muted/40"
              )}
            >
              <div className="flex items-center justify-between gap-1.5">
                <p className="body-xs font-semibold truncate">{pg.name}</p>
                <div className="flex shrink-0 items-center gap-1">
                  {pg.isHome && <Badge tone="info">Home</Badge>}
                  {pg.type === "dynamic" && <Badge tone="magic">Dynamic</Badge>}
                  {pg.type === "system" && <Badge tone="neutral">System</Badge>}
                </div>
              </div>
              <p className="body-xs mt-0.5 font-mono text-muted-foreground">{pg.route}</p>
            </div>
          );
        })}
      </div>

      {/* Active Page Settings & SEO */}
      <div className="space-y-3 border-t border-border pt-3">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Page Settings &amp; SEO
        </p>

        {/* Dynamic Page Preview Item Selector */}
        {activePage.type === "dynamic" && (
          <div className="space-y-1 rounded-lg bg-magic-subtle p-2.5">
            <label className="body-xs font-semibold text-magic-subtle-foreground">
              Preview Product Item
            </label>
            <Select
              value={previewItemId ?? ""}
              onChange={(e) => setPreviewItemId(e.target.value || null)}
              className="body-xs h-8"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (/products/{p.slug})
                </option>
              ))}
            </Select>
          </div>
        )}

        <div className="space-y-1">
          <label className="body-xs text-muted-foreground">Page Name</label>
          <Input
            value={activePage.name}
            onChange={(e) => updatePageMeta(activePage.id, { name: e.target.value })}
          />
        </div>

        {!activePage.isHome && activePage.type !== "system" && (
          <div className="space-y-1.5 rounded-lg border border-border p-2.5">
            <label className="body-xs text-muted-foreground">Route Slug</label>
            <div className="flex gap-1.5">
              <Input
                value={editRouteVal || activePage.route}
                onChange={(e) => setEditRouteVal(e.target.value)}
                className="body-xs h-8 font-mono"
              />
              <Button size="slim" variant="outline" onClick={handleRouteSave}>
                Apply
              </Button>
            </div>
            <label className="body-xs flex items-center gap-1.5 text-muted-foreground">
              <input
                type="checkbox"
                checked={createRedirect}
                onChange={(e) => setCreateRedirect(e.target.checked)}
              />
              Auto-create 301 redirect
            </label>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="body-xs flex items-center gap-2">
            <input
              type="checkbox"
              checked={activePage.showHeader}
              onChange={(e) => updatePageMeta(activePage.id, { showHeader: e.target.checked })}
            />
            Show Global Header
          </label>
          <label className="body-xs flex items-center gap-2">
            <input
              type="checkbox"
              checked={activePage.showFooter}
              onChange={(e) => updatePageMeta(activePage.id, { showFooter: e.target.checked })}
            />
            Show Global Footer
          </label>
          <label className="body-xs flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(activePage.seo.noindex)}
              onChange={(e) => updatePageMeta(activePage.id, { noindex: e.target.checked })}
            />
            Hide from search engines (noindex)
          </label>
        </div>

        {/* SEO Title & Description + Live Google Snippet */}
        <div className="space-y-2 border-t border-border pt-2.5">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>SEO Title</span>
              <span className="font-mono">{(activePage.seo.title ?? "").length}/60</span>
            </div>
            <Input
              value={activePage.seo.title ?? ""}
              onChange={(e) => updatePageMeta(activePage.id, { seoTitle: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>Meta Description</span>
              <span className="font-mono">{(activePage.seo.description ?? "").length}/160</span>
            </div>
            <Textarea
              rows={2}
              value={activePage.seo.description ?? ""}
              onChange={(e) => updatePageMeta(activePage.id, { seoDescription: e.target.value })}
            />
          </div>
          {/* Live Google Snippet Preview */}
          <div className="rounded-lg border border-border bg-background p-2.5">
            <p className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
              <Globe className="h-3 w-3" />
              /s/{storeMeta.slug || "store"}
              {activePage.route === "/" ? "" : activePage.route}
            </p>
            <p className="mt-0.5 truncate text-xs font-semibold text-primary">
              {activePage.seo.title || activePage.name}
            </p>
            <p className="line-clamp-2 text-[11px] text-muted-foreground">
              {activePage.seo.description || "Meta təsvir əlavə edin..."}
            </p>
          </div>
        </div>

        {/* Quick Page Actions */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {!activePage.isHome && activePage.type === "static" && (
            <Button size="slim" variant="outline" onClick={() => setHomePage(activePage.id)}>
              <Home className="h-3 w-3" />
              <span>Set Home</span>
            </Button>
          )}
          <Button size="slim" variant="outline" onClick={() => duplicatePage(activePage.id)}>
            <Copy className="h-3 w-3" />
            <span>Duplicate</span>
          </Button>
          {!activePage.isHome && activePage.type !== "system" && (
            <Button
              size="slim"
              variant="danger"
              onClick={() => {
                deletePage(activePage.id);
                onToast("Page deleted");
              }}
            >
              <Trash2 className="h-3 w-3" />
              <span>Delete</span>
            </Button>
          )}
        </div>
      </div>

      {/* Add Page Modal */}
      <Modal open={addOpen} title="Add Page & Route" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleAddSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label className="body-sm font-medium">Page Name</label>
            <Input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="məs: Haqqımızda, Çatdırılma, Məhsul Detalı"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="body-sm font-medium">Page Type</label>
              <Select
                value={newType}
                onChange={(e) => {
                  setNewType(e.target.value as "static" | "dynamic");
                  setRouteTouched(false);
                }}
              >
                <option value="static">Static Page</option>
                <option value="dynamic">Dynamic Route (Products)</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium">Template</label>
              <Select
                value={newType === "dynamic" ? "product" : newTemplate}
                disabled={newType === "dynamic"}
                onChange={(e) =>
                  setNewTemplate(e.target.value as "blank" | "about" | "contact" | "product")
                }
              >
                <option value="blank">Blank Canvas</option>
                <option value="about">About / Story</option>
                <option value="contact">Contact Page</option>
                <option value="product">Product Detail (Bound)</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="body-sm font-medium">Route Path (auto-transliterated)</label>
            <Input
              value={computedRoute}
              onChange={(e) => {
                setRouteTouched(true);
                setNewRoute(e.target.value);
              }}
              placeholder="/haqqimizda"
              className="font-mono"
            />
            {!addValidation.ok && (
              <p className="body-xs text-critical-subtle-foreground">{addValidation.error}</p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!newName.trim() || !addValidation.ok}>
              Create Page
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
