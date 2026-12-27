"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PackageCheck, Plus } from "lucide-react";
import { ErpShell } from "@/components/erp-shell";
import {
  Badge,
  Button,
  Card,
  IndexTable,
  Input,
  Modal,
  Select,
  Toast,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";

interface Supplier {
  id: string;
  name: string;
  contact_name: string | null;
  phone: string | null;
}

interface PurchaseOrder {
  id: string;
  po_number: string;
  status: string;
  total_cost: number;
  supplier_name: string;
  warehouse_name: string;
  created_at: string;
}

interface PoDetail extends PurchaseOrder {
  items: Array<{
    id: string;
    variant_id: string;
    product_name: string;
    variant_name: string;
    sku: string;
    ordered_qty: number;
    received_qty: number;
    unit_cost: number;
  }>;
}

interface Warehouse {
  id: string;
  name: string;
}

interface ProductOption {
  name: string;
  variants: Array<{ id: string; name: string; sku: string; cost_price: number }>;
}

export default function PurchasingPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [supOpen, setSupOpen] = useState(false);
  const [poOpen, setPoOpen] = useState(false);
  const [receivePo, setReceivePo] = useState<PoDetail | null>(null);
  const [receiveQtys, setReceiveQtys] = useState<Record<string, string>>({});
  const [receiveBatch, setReceiveBatch] = useState("");
  const [receiveExpiry, setReceiveExpiry] = useState("");

  const [supName, setSupName] = useState("");
  const [supPhone, setSupPhone] = useState("");

  const [supplierId, setSupplierId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [variantId, setVariantId] = useState("");
  const [orderedQty, setOrderedQty] = useState("50");
  const [unitCost, setUnitCost] = useState("1.00");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [s, p, w, pr] = await Promise.all([
      apiFetch<Supplier[]>("/suppliers"),
      apiFetch<PurchaseOrder[]>("/purchase-orders"),
      apiFetch<Warehouse[]>("/warehouses"),
      apiFetch<ProductOption[]>("/products"),
    ]);
    setSuppliers(s);
    setPos(p);
    setWarehouses(w);
    setProducts(pr);
    if (!supplierId && s[0]) setSupplierId(s[0].id);
    if (!warehouseId && w[0]) setWarehouseId(w[0].id);
    if (!variantId && pr[0]?.variants[0]) setVariantId(pr[0].variants[0].id);
  }, [supplierId, warehouseId, variantId]);

  useEffect(() => {
    load().catch(console.error);
  }, [load]);

  const handleCreateSupplier = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    await apiFetch("/suppliers", {
      method: "POST",
      body: JSON.stringify({ name: supName, phone: supPhone || null }),
    });
    setSupOpen(false);
    setSupName("");
    setSupPhone("");
    setToast("Supplier added");
    load();
  };

  const handleCreatePo = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const created = await apiFetch<{ id: string }>("/purchase-orders", {
      method: "POST",
      body: JSON.stringify({
        warehouseId,
        supplierId,
        items: [{ variantId, orderedQty: Number(orderedQty), unitCost: Number(unitCost) }],
      }),
    });
    await apiFetch(`/purchase-orders/${created.id}/order`, { method: "POST" });
    setPoOpen(false);
    setToast("Purchase order placed — incoming stock updated");
    load();
  };

  const openReceiveModal = async (poId: string) => {
    const detail = await apiFetch<PoDetail>(`/purchase-orders/${poId}`);
    const initial: Record<string, string> = {};
    for (const item of detail.items) {
      initial[item.variant_id] = String(item.ordered_qty - item.received_qty);
    }
    setReceiveQtys(initial);
    setReceiveBatch("");
    setReceiveExpiry("");
    setReceivePo(detail);
  };

  const handleReceiveSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!receivePo) return;
    const items = receivePo.items
      .map((item) => ({
        variantId: item.variant_id,
        receiveQty: Number(receiveQtys[item.variant_id] ?? 0),
        batchCode: receiveBatch || null,
        expiryDate: receiveExpiry || null,
      }))
      .filter((i) => i.receiveQty > 0);
    await apiFetch(`/purchase-orders/${receivePo.id}/receive`, {
      method: "POST",
      body: JSON.stringify({ items }),
    });
    setReceivePo(null);
    setToast("Goods received — stock and WAC cost updated");
    load();
  };

  const allVariants = products.flatMap((p) =>
    p.variants.map((v) => ({ id: v.id, label: `${p.name} — ${v.name} (${v.sku})` }))
  );

  return (
    <ErpShell
      title="Purchase orders"
      subtitle="Order stock from suppliers and receive inventory with automatic Weighted Average Cost (WAC) updates."
      actions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setSupOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            <span>Add supplier</span>
          </Button>
          <Button size="sm" onClick={() => setPoOpen(true)} disabled={!suppliers.length}>
            <Plus className="h-3.5 w-3.5" />
            <span>Create purchase order</span>
          </Button>
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <IndexTable
            columns={[
              {
                key: "po",
                header: "PO #",
                render: (po) => <span className="font-semibold-p font-mono">{po.po_number}</span>,
              },
              { key: "sup", header: "Supplier", render: (po) => po.supplier_name },
              { key: "wh", header: "Destination", render: (po) => po.warehouse_name },
              {
                key: "cost",
                header: "Total",
                align: "right",
                render: (po) => `${po.total_cost.toFixed(2)} AZN`,
              },
              {
                key: "st",
                header: "Status",
                render: (po) => (
                  <Badge
                    tone={
                      po.status === "received"
                        ? "success"
                        : po.status === "ordered"
                          ? "info"
                          : "neutral"
                    }
                  >
                    {po.status}
                  </Badge>
                ),
              },
              {
                key: "act",
                header: "Action",
                align: "right",
                render: (po) =>
                  (po.status === "ordered" || po.status === "partially_received") && (
                    <Button size="slim" variant="outline" onClick={() => openReceiveModal(po.id)}>
                      <PackageCheck className="h-3.5 w-3.5" />
                      <span>Receive</span>
                    </Button>
                  ),
              },
            ]}
            rows={pos}
          />
        </div>

        <Card className="h-fit p-4">
          <h2 className="heading-sm mb-3">Suppliers ({suppliers.length})</h2>
          <div className="divide-y divide-border">
            {suppliers.map((s) => (
              <div key={s.id} className="body-md py-2.5">
                <p className="font-medium-p">{s.name}</p>
                <p className="body-xs text-muted-foreground">{s.phone ?? "No phone"}</p>
              </div>
            ))}
            {!suppliers.length && (
              <p className="body-sm py-6 text-center text-muted-foreground">
                Add a supplier to create purchase orders.
              </p>
            )}
          </div>
        </Card>
      </div>

      <Modal open={supOpen} title="Add supplier" onClose={() => setSupOpen(false)}>
        <form onSubmit={handleCreateSupplier} className="space-y-3.5">
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Supplier name</label>
            <Input value={supName} onChange={(e) => setSupName(e.target.value)} required />
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Phone</label>
            <Input value={supPhone} onChange={(e) => setSupPhone(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setSupOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save supplier</Button>
          </div>
        </form>
      </Modal>

      <Modal open={poOpen} title="Create purchase order" onClose={() => setPoOpen(false)}>
        <form onSubmit={handleCreatePo} className="space-y-3.5">
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Supplier</label>
            <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} required>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Destination warehouse</label>
            <Select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} required>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Product variant</label>
            <Select value={variantId} onChange={(e) => setVariantId(e.target.value)} required>
              {allVariants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Quantity</label>
              <Input
                type="number"
                min="1"
                value={orderedQty}
                onChange={(e) => setOrderedQty(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Unit cost</label>
              <Input
                type="number"
                step="0.01"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                required
              />
            </div>
          </div>
          {error && <p className="body-sm text-critical-subtle-foreground">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPoOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Mark as ordered</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(receivePo)}
        title={`Receive inventory — ${receivePo?.po_number ?? ""}`}
        onClose={() => setReceivePo(null)}
      >
        {receivePo && (
          <form onSubmit={handleReceiveSubmit} className="space-y-4">
            <div className="divide-y divide-border rounded-lg border border-border">
              {receivePo.items.map((item) => {
                const remaining = item.ordered_qty - item.received_qty;
                return (
                  <div
                    key={item.id}
                    className="body-sm flex items-center justify-between gap-3 p-3"
                  >
                    <div>
                      <p className="font-semibold-p">
                        {item.product_name} — {item.variant_name}
                      </p>
                      <p className="text-muted-foreground">
                        {item.sku} · Remaining: {remaining}
                      </p>
                    </div>
                    <Input
                      type="number"
                      min="0"
                      max={remaining}
                      className="w-24 text-right tabular-nums"
                      value={receiveQtys[item.variant_id] ?? "0"}
                      onChange={(e) =>
                        setReceiveQtys((prev) => ({
                          ...prev,
                          [item.variant_id]: e.target.value,
                        }))
                      }
                    />
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                value={receiveBatch}
                onChange={(e) => setReceiveBatch(e.target.value)}
                placeholder="Lot / Batch (optional)"
              />
              <Input
                type="date"
                value={receiveExpiry}
                onChange={(e) => setReceiveExpiry(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setReceivePo(null)}>
                Cancel
              </Button>
              <Button type="submit">Confirm receipt</Button>
            </div>
          </form>
        )}
      </Modal>

      <Toast message={toast} onClose={() => setToast(null)} />
    </ErpShell>
  );
}
