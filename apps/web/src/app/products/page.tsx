"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  Gift,
  ImagePlus,
  Layers,
  Loader2,
  Package,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ErpShell } from "@/components/erp-shell";
import { FloatingObjects3D } from "@/components/three/floating-objects-3d";
import {
  Badge,
  Button,
  Card,
  FileInput,
  IndexTable,
  Input,
  Modal,
  Select,
  Textarea,
  Toast,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { deleteLocalImage, uploadLocalImages } from "@/lib/upload";

interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  unit: string;
  pack_size: number;
  cost_price: number;
  price: number;
  wholesale_price: number | null;
  reorder_point: number;
  image_url: string | null;
  total_on_hand: number;
  total_reserved: number;
  total_available: number;
  total_incoming: number;
}

interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  images: string[];
  category_name: string | null;
  is_published: boolean;
  variants: ProductVariant[];
}

function ProductsContent() {
  const searchParams = useSearchParams();
  const subView = searchParams.get("view");

  const [products, setProducts] = useState<Product[]>([]);
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Create product state
  const [csvText, setCsvText] = useState(
    "name,variant_name,sku,unit,pack_size,cost_price,price,wholesale_price,reorder_point\nVitaminli Su 200mL,1 ədəd,VIT-200-1,pcs,1,0.55,1.80,1.15,30\nVitaminli Su 200mL,12-lik Qutu,VIT-200-12,box,12,6.20,19.50,13.00,10"
  );
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sku, setSku] = useState("");
  const [variantName, setVariantName] = useState("Default Title");
  const [unit, setUnit] = useState("pcs");
  const [packSize, setPackSize] = useState("1");
  const [costPrice, setCostPrice] = useState("0");
  const [price, setPrice] = useState("");
  const [wholesalePrice, setWholesalePrice] = useState("");
  const [reorderPoint, setReorderPoint] = useState("10");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Edit product state
  const [editing, setEditing] = useState<Product | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editCost, setEditCost] = useState("");
  const [editPublished, setEditPublished] = useState(true);
  const [editImages, setEditImages] = useState<string[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);

  const load = useCallback(() => {
    apiFetch<Product[]>("/products").then(setProducts).catch(console.error);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleUploadCreateImages = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setUploading(true);
    try {
      const urls = await uploadLocalImages(e.target.files);
      setImages((prev) => [...prev, ...urls]);
      setToast(`${urls.length} image(s) uploaded to local server`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleUploadEditImages = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setUploading(true);
    try {
      const urls = await uploadLocalImages(e.target.files);
      setEditImages((prev) => [...prev, ...urls]);
      setToast(`${urls.length} image(s) uploaded`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const slug = `${name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")}-${Date.now().toString().slice(-4)}`;

    try {
      await apiFetch("/products", {
        method: "POST",
        body: JSON.stringify({
          name,
          slug,
          description: description.trim() || null,
          images,
          isPublished: true,
          variants: [
            {
              name: variantName,
              sku: sku.toUpperCase(),
              unit,
              packSize: Number(packSize) || 1,
              costPrice: Number(costPrice) || 0,
              price: Number(price),
              wholesalePrice: wholesalePrice ? Number(wholesalePrice) : null,
              reorderPoint: Number(reorderPoint) || 5,
              imageUrl: images[0] ?? null,
            },
          ],
        }),
      });
      setOpen(false);
      setName("");
      setDescription("");
      setSku("");
      setPrice("");
      setWholesalePrice("");
      setImages([]);
      setToast("Product created & synced to Online Store");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  };

  const openEditModal = (p: Product) => {
    setEditing(p);
    setEditName(p.name);
    setEditDesc(p.description ?? "");
    setEditPrice(String(p.variants[0]?.price ?? 0));
    setEditCost(String(p.variants[0]?.cost_price ?? 0));
    setEditPublished(p.is_published);
    const existing = Array.isArray(p.images) ? p.images : [];
    const fallback = p.variants[0]?.image_url ? [p.variants[0].image_url] : [];
    setEditImages(existing.length > 0 ? existing : fallback);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      await apiFetch(`/products/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editName,
          description: editDesc,
          isPublished: editPublished,
          images: editImages,
          defaultPrice: Number(editPrice) || 0,
          defaultCostPrice: Number(editCost) || 0,
        }),
      });
      setEditing(null);
      setToast("Product updated & synced to Storefront");
      load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await apiFetch(`/products/${id}`, { method: "DELETE" });
      setEditing(null);
      setToast("Product deleted");
      load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Cannot delete product with existing orders");
    }
  };

  const handleCsvImport = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiFetch<{ imported: number }>("/products/import-csv", {
        method: "POST",
        body: JSON.stringify({ csv: csvText }),
      });
      setCsvOpen(false);
      setToast(`Imported ${res.imported} products/variants`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    }
  };

  if (subView === "collections") {
    return (
      <ErpShell title="Collections" backHref="/products">
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4" />
                <h2 className="heading-md">All active products (Smart)</h2>
              </div>
              <Badge tone="success">Automated</Badge>
            </div>
            <p className="body-sm mt-2 font-mono text-muted-foreground">
              Rule: product.is_published == true AND inventory.available &gt; 0
            </p>
            <p className="body-sm font-medium-p mt-2">{products.length} products matched</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4" />
                <h2 className="heading-md">B2B wholesale pack catalog</h2>
              </div>
              <Badge tone="info">Smart rule</Badge>
            </div>
            <p className="body-sm mt-2 font-mono text-muted-foreground">
              Rule: variant.pack_size &gt;= 6 OR variant.wholesale_price IS NOT NULL
            </p>
          </Card>
        </div>
      </ErpShell>
    );
  }

  if (subView === "gift_cards") {
    return (
      <ErpShell title="Gift cards" backHref="/products">
        <Card className="p-6 text-center">
          <Gift className="mx-auto h-8 w-8 text-muted-foreground" />
          <h2 className="heading-md mt-2">Sell digital gift cards</h2>
          <p className="body-sm mt-1 text-muted-foreground">
            Issue prepaid store credit codes for loyal B2C customers or corporate partners.
          </p>
        </Card>
      </ErpShell>
    );
  }

  const filtered = products.filter((p) => {
    if (tab === "active" && !p.is_published) return false;
    if (tab === "draft" && p.is_published) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.variants.some((v) => v.sku.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <ErpShell
      title="Products"
      subtitle="Where it all starts"
      actions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setCsvOpen(true)}>
            <Upload className="h-3.5 w-3.5" />
            <span>Import</span>
          </Button>
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            <span>Add product</span>
          </Button>
        </div>
      }
    >
      <Card className="mb-5 grid items-center gap-4 overflow-hidden p-5 sm:grid-cols-2">
        <div className="space-y-3">
          <div>
            <h2 className="heading-lg text-foreground">Products</h2>
            <p className="body-lg text-muted-foreground">Where it all starts</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>Add product</span>
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setCsvOpen(true)}>
              Import
            </Button>
          </div>
          <p className="body-sm max-w-md text-muted-foreground">
            Every product and gallery image added here syncs automatically to your Online Store themes and Visual Editor.
          </p>
        </div>
        <div className="hidden sm:block">
          <FloatingObjects3D />
        </div>
      </Card>

      <IndexTable
        tabs={[
          { id: "all", label: "All", count: products.length },
          {
            id: "active",
            label: "Active",
            count: products.filter((p) => p.is_published).length,
          },
          {
            id: "draft",
            label: "Draft",
            count: products.filter((p) => !p.is_published).length,
          },
        ]}
        activeTab={tab}
        onTabChange={setTab}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search products or SKU..."
        onRowClick={openEditModal}
        columns={[
          {
            key: "product",
            header: "Product",
            render: (p) => {
              const thumb = (Array.isArray(p.images) && p.images[0]) || p.variants[0]?.image_url;
              const imgCount = Array.isArray(p.images) ? p.images.length : 0;
              return (
                <div className="flex items-center gap-3">
                  <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
                    {thumb ? (
                      <img src={thumb} alt={p.name} className="h-full w-full object-cover" />
                    ) : (
                      <Package className="h-4 w-4 text-muted-foreground" />
                    )}
                    {imgCount > 1 && (
                      <span className="body-xs font-semibold-p absolute bottom-0 right-0 rounded-tl bg-sidebar/85 px-1 text-sidebar-foreground">
                        {imgCount}
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="font-semibold-p">{p.name}</p>
                    <p className="body-xs font-mono text-muted-foreground">
                      {p.variants.map((v) => v.sku).join(", ")}
                    </p>
                  </div>
                </div>
              );
            },
          },
          {
            key: "status",
            header: "Status",
            render: (p) => (
              <Badge tone={p.is_published ? "success" : "info"}>
                {p.is_published ? "Active" : "Draft"}
              </Badge>
            ),
          },
          {
            key: "inventory",
            header: "Inventory",
            render: (p) => {
              const totalAvail = p.variants.reduce((s, v) => s + v.total_available, 0);
              const totalRes = p.variants.reduce((s, v) => s + v.total_reserved, 0);
              return (
                <span className={totalAvail <= 0 ? "font-medium-p text-critical-subtle-foreground" : ""}>
                  {totalAvail} in stock for {p.variants.length} variant(s)
                  {totalRes > 0 ? ` (${totalRes} committed)` : ""}
                </span>
              );
            },
          },
          {
            key: "price",
            header: "Price (B2C / B2B)",
            align: "right",
            render: (p) => {
              const v = p.variants[0];
              if (!v) return "—";
              return (
                <div>
                  <span className="font-semibold-p">{v.price.toFixed(2)} AZN</span>
                  {v.wholesale_price !== null && (
                    <span className="body-xs block text-muted-foreground">
                      B2B: {v.wholesale_price.toFixed(2)} AZN
                    </span>
                  )}
                </div>
              );
            },
          },
          {
            key: "act",
            header: "",
            align: "right",
            render: (p) => (
              <Button
                size="slim"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  openEditModal(p);
                }}
              >
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </Button>
            ),
          },
        ]}
        rows={filtered}
      />

      {/* Create Product Modal with Multi-Image Local Upload */}
      <Modal open={open} title="Add product" onClose={() => setOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Title</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Vitamin Drinking Water 200mL"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="body-sm font-medium-p">Description</label>
            <Textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write product details, materials, ingredients, or usage instructions..."
            />
          </div>

          {/* Multi-Image Upload Gallery */}
          <div className="space-y-2 rounded-xl border border-dashed border-border bg-muted/30 p-3">
            <div className="flex items-center justify-between">
              <label className="body-sm font-medium-p flex items-center gap-1.5">
                <ImagePlus className="h-4 w-4 text-muted-foreground" />
                <span>Product images (multi-select)</span>
              </label>
              {uploading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            </div>
            <FileInput
              accept="image/*"
              multiple
              onChange={handleUploadCreateImages}
            />
            {images.length > 0 && (
              <div className="mt-2 grid grid-cols-4 gap-2">
                {images.map((url, idx) => (
                  <div
                    key={url}
                    className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-card"
                  >
                    <img src={url} alt="" className="h-full w-full object-cover" />
                    <Button
                      type="button"
                      size="slim"
                      variant="danger"
                      onClick={() => {
                        setImages((prev) => prev.filter((_, i) => i !== idx));
                        deleteLocalImage(url);
                      }}
                      className="absolute right-1 top-1 h-5 w-5 p-0"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Option / Variant</label>
              <Input
                value={variantName}
                onChange={(e) => setVariantName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium-p">SKU</label>
              <Input
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="PRD-001"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Cost per item</label>
              <Input
                type="number"
                step="0.01"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Price (B2C)</label>
              <Input
                type="number"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium-p">B2B price</label>
              <Input
                type="number"
                step="0.01"
                value={wholesalePrice}
                onChange={(e) => setWholesalePrice(e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="body-sm font-medium-p">UOM</label>
              <Input value={unit} onChange={(e) => setUnit(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Pack size</label>
              <Input
                type="number"
                min="1"
                value={packSize}
                onChange={(e) => setPackSize(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Reorder point</label>
              <Input
                type="number"
                min="0"
                value={reorderPoint}
                onChange={(e) => setReorderPoint(e.target.value)}
              />
            </div>
          </div>
          {error && <p className="body-sm text-critical-subtle-foreground">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={uploading}>
              Save product
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Product Modal (Images, Description, Price, Status, Delete) */}
      <Modal
        open={Boolean(editing)}
        title={editing ? `Edit · ${editing.name}` : ""}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <form onSubmit={handleSaveEdit} className="space-y-3.5">
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Title</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <label className="body-sm font-medium-p">Description</label>
              <Textarea
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                placeholder="Product description shown on Storefront Product Detail Page..."
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="body-sm font-medium-p">Price (AZN)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="body-sm font-medium-p">Cost (WAC)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={editCost}
                  onChange={(e) => setEditCost(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="body-sm font-medium-p">Status</label>
                <Select
                  value={editPublished ? "active" : "draft"}
                  onChange={(e) => setEditPublished(e.target.value === "active")}
                >
                  <option value="active">Active (Live)</option>
                  <option value="draft">Draft</option>
                </Select>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-dashed border-border bg-muted/30 p-3">
              <div className="flex items-center justify-between">
                <label className="body-sm font-medium-p flex items-center gap-1.5">
                  <ImagePlus className="h-4 w-4 text-muted-foreground" />
                  <span>Gallery images ({editImages.length})</span>
                </label>
                {uploading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
              </div>
              <FileInput accept="image/*" multiple onChange={handleUploadEditImages} />
              {editImages.length > 0 && (
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {editImages.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative aspect-square overflow-hidden rounded-lg border border-border bg-card"
                    >
                      <img src={url} alt="" className="h-full w-full object-cover" />
                      <Button
                        type="button"
                        size="slim"
                        variant="danger"
                        onClick={() => {
                          setEditImages((prev) => prev.filter((_, i) => i !== idx));
                          deleteLocalImage(url);
                        }}
                        className="absolute right-1 top-1 h-5 w-5 p-0"
                        title="Remove image"
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                size="sm"
                variant="danger"
                onClick={() => handleDeleteProduct(editing.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={savingEdit || uploading}>
                  {savingEdit ? "Saving..." : "Save changes"}
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={csvOpen} title="Import products by CSV" onClose={() => setCsvOpen(false)}>
        <form onSubmit={handleCsvImport} className="space-y-3.5">
          <Textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="font-mono"
            required
          />
          {error && <p className="body-sm text-critical-subtle-foreground">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCsvOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Upload and import</Button>
          </div>
        </form>
      </Modal>

      <Toast message={toast} onClose={() => setToast(null)} />
    </ErpShell>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="body-sm p-6">Loading products...</div>}>
      <ProductsContent />
    </Suspense>
  );
}
