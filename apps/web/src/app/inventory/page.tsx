"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeftRight, CheckCircle2, Plus, Send, SlidersHorizontal } from "lucide-react";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiFetch } from "@/lib/api";

interface BalanceRow {
  id: string;
  warehouse_id: string;
  warehouse_name: string;
  warehouse_code: string;
  variant_id: string;
  product_name: string;
  variant_name: string;
  sku: string;
  on_hand: number;
  reserved: number;
  available: number;
  incoming: number;
  reorder_point: number;
  is_low_stock: boolean;
  stock_value: number;
}

interface MovementRow {
  id: string;
  warehouse_name: string;
  sku: string;
  product_name: string;
  variant_name: string;
  movement_type: string;
  quantity_delta: number;
  unit_cost: number | null;
  reason_code: string | null;
  note: string | null;
  created_at: string;
}

interface WarehouseRow {
  id: string;
  name: string;
  code: string;
  address: string | null;
  is_default: boolean;
}

interface TransferRow {
  id: string;
  transfer_number: string;
  status: string;
  from_warehouse_name: string;
  to_warehouse_name: string;
  note: string | null;
  created_at: string;
}

interface ProductOption {
  name: string;
  variants: Array<{ id: string; name: string; sku: string }>;
}

function InventoryContent() {
  const searchParams = useSearchParams();
  const initialTab =
    (searchParams.get("tab") as "balances" | "ledger" | "transfers" | "warehouses") ??
    "balances";

  const [tab, setTab] = useState<"balances" | "ledger" | "transfers" | "warehouses">(
    initialTab
  );
  const [search, setSearch] = useState("");
  const [balances, setBalances] = useState<BalanceRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [transfers, setTransfers] = useState<TransferRow[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [adjOpen, setAdjOpen] = useState(false);
  const [whOpen, setWhOpen] = useState(false);
  const [trOpen, setTrOpen] = useState(false);

  const [warehouseId, setWarehouseId] = useState("");
  const [variantId, setVariantId] = useState("");
  const [quantityDelta, setQuantityDelta] = useState("10");
  const [reason, setReason] = useState("opening_balance");
  const [batchCode, setBatchCode] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [note, setNote] = useState("");

  const [whName, setWhName] = useState("");
  const [whCode, setWhCode] = useState("");
  const [whAddress, setWhAddress] = useState("");

  const [fromWhId, setFromWhId] = useState("");
  const [toWhId, setToWhId] = useState("");
  const [trQty, setTrQty] = useState("10");
  const [trNote, setTrNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [b, m, tr, w, p] = await Promise.all([
      apiFetch<Omit<BalanceRow, "id">[]>("/inventory/balances"),
      apiFetch<MovementRow[]>("/inventory/movements?limit=60"),
      apiFetch<TransferRow[]>("/inventory/transfers"),
      apiFetch<WarehouseRow[]>("/warehouses"),
      apiFetch<ProductOption[]>("/products"),
    ]);
    setBalances(b.map((row) => ({ ...row, id: `${row.warehouse_id}-${row.variant_id}` })));
    setMovements(m);
    setTransfers(tr);
    setWarehouses(w);
    setProducts(p);
    if (!warehouseId && w[0]) setWarehouseId(w[0].id);
    if (!fromWhId && w[0]) setFromWhId(w[0].id);
    if (!toWhId && w[1]) setToWhId(w[1].id);
    if (!variantId && p[0]?.variants[0]) setVariantId(p[0].variants[0].id);
  }, [warehouseId, fromWhId, toWhId, variantId]);

  useEffect(() => {
    loadAll().catch(console.error);
  }, [loadAll]);

  const handleAdjust = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/inventory/adjustments", {
        method: "POST",
        body: JSON.stringify({
          warehouseId,
          variantId,
          quantityDelta: Number(quantityDelta),
          reason,
          batchCode: batchCode || null,
          expiryDate: expiryDate || null,
          note: note || null,
        }),
      });
      setAdjOpen(false);
      setBatchCode("");
      setExpiryDate("");
      setNote("");
      setToast("Stock movement recorded via ACID transaction");
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  };

  const handleCreateWarehouse = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/warehouses", {
        method: "POST",
        body: JSON.stringify({
          name: whName,
          code: whCode,
          address: whAddress || null,
        }),
      });
      setWhOpen(false);
      setWhName("");
      setWhCode("");
      setWhAddress("");
      setToast("New warehouse created");
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  };

  const handleCreateTransfer = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/inventory/transfers", {
        method: "POST",
        body: JSON.stringify({
          fromWarehouseId: fromWhId,
          toWarehouseId: toWhId,
          note: trNote || null,
          items: [{ variantId, quantity: Number(trQty) }],
        }),
      });
      setTrOpen(false);
      setTrNote("");
      setTab("transfers");
      setToast("Inter-warehouse transfer created");
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  };

  const handleTransferAction = async (id: string, action: "dispatch" | "receive") => {
    await apiFetch(`/inventory/transfers/${id}/${action}`, { method: "POST" });
    setToast(action === "dispatch" ? "Transfer dispatched" : "Transfer received");
    loadAll();
  };

  const allVariants = products.flatMap((p) =>
    p.variants.map((v) => ({ id: v.id, label: `${p.name} — ${v.name} (${v.sku})` }))
  );

  const filteredBalances = balances.filter((b) =>
    !search.trim()
      ? true
      : b.product_name.toLowerCase().includes(search.toLowerCase()) ||
        b.sku.toLowerCase().includes(search.toLowerCase()) ||
        b.warehouse_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <ErpShell
      title="Inventory (WMS)"
      subtitle="Multi-warehouse stock balances, append-only ledger, batch tracking, and inter-warehouse transfers."
      actions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setWhOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            <span>Location</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={warehouses.length < 2}
            onClick={() => setTrOpen(true)}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Transfer</span>
          </Button>
          <Button size="sm" onClick={() => setAdjOpen(true)}>
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Adjust stock</span>
          </Button>
        </div>
      }
    >
      <div className="mb-4">
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className="rounded-lg border border-border bg-muted p-1">
            <TabsTrigger value="balances">Balances ({balances.length})</TabsTrigger>
            <TabsTrigger value="ledger">Stock ledger ({movements.length})</TabsTrigger>
            <TabsTrigger value="transfers">Transfers ({transfers.length})</TabsTrigger>
            <TabsTrigger value="warehouses">Locations ({warehouses.length})</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {tab === "balances" && (
        <IndexTable
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Filter by SKU, product, warehouse..."
          columns={[
            {
              key: "wh",
              header: "Location",
              render: (b) => <span className="font-medium-p">{b.warehouse_name}</span>,
            },
            {
              key: "sku",
              header: "Product / SKU",
              render: (b) => (
                <div>
                  <p className="font-semibold-p">
                    {b.product_name} — {b.variant_name}
                  </p>
                  <p className="body-xs font-mono text-muted-foreground">{b.sku}</p>
                </div>
              ),
            },
            { key: "oh", header: "On hand", align: "right", render: (b) => b.on_hand },
            {
              key: "res",
              header: "Committed",
              align: "right",
              render: (b) => (
                <span className="text-warning-subtle-foreground">{b.reserved}</span>
              ),
            },
            {
              key: "avail",
              header: "Available",
              align: "right",
              render: (b) => (
                <Badge tone={b.is_low_stock ? "critical" : "success"}>
                  {b.available}
                </Badge>
              ),
            },
            {
              key: "inc",
              header: "Incoming",
              align: "right",
              render: (b) => (
                <span className="text-info-subtle-foreground">{b.incoming}</span>
              ),
            },
            {
              key: "val",
              header: "Asset value",
              align: "right",
              render: (b) => (
                <span className="font-semibold-p">{b.stock_value.toFixed(2)} AZN</span>
              ),
            },
          ]}
          rows={filteredBalances}
        />
      )}

      {tab === "ledger" && (
        <IndexTable
          columns={[
            {
              key: "dt",
              header: "Timestamp",
              render: (m) => (
                <span className="body-sm text-muted-foreground">
                  {new Date(m.created_at).toLocaleString("az-AZ")}
                </span>
              ),
            },
            {
              key: "type",
              header: "Movement",
              render: (m) => (
                <Badge tone={m.quantity_delta > 0 ? "success" : "info"}>
                  {m.movement_type}
                </Badge>
              ),
            },
            { key: "wh", header: "Location", render: (m) => m.warehouse_name },
            {
              key: "sku",
              header: "SKU / Product",
              render: (m) => (
                <span>
                  <span className="font-medium-p font-mono">{m.sku}</span> ·{" "}
                  {m.product_name}
                </span>
              ),
            },
            {
              key: "delta",
              header: "Delta",
              align: "right",
              render: (m) => (
                <span className="font-semibold-p">
                  {m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}
                </span>
              ),
            },
            {
              key: "note",
              header: "Reason / Note",
              render: (m) => m.note ?? m.reason_code ?? "—",
            },
          ]}
          rows={movements}
        />
      )}

      {tab === "transfers" && (
        <IndexTable
          columns={[
            {
              key: "num",
              header: "Transfer #",
              render: (tr) => (
                <span className="font-semibold-p font-mono">{tr.transfer_number}</span>
              ),
            },
            {
              key: "route",
              header: "Origin → Destination",
              render: (tr) => `${tr.from_warehouse_name} → ${tr.to_warehouse_name}`,
            },
            {
              key: "st",
              header: "Status",
              render: (tr) => (
                <Badge
                  tone={
                    tr.status === "received"
                      ? "success"
                      : tr.status === "in_transit"
                        ? "warning"
                        : "neutral"
                  }
                >
                  {tr.status}
                </Badge>
              ),
            },
            { key: "note", header: "Note", render: (tr) => tr.note ?? "—" },
            {
              key: "act",
              header: "Action",
              align: "right",
              render: (tr) => (
                <div className="flex justify-end gap-1.5">
                  {tr.status === "draft" && (
                    <Button
                      size="slim"
                      variant="outline"
                      onClick={() => handleTransferAction(tr.id, "dispatch")}
                    >
                      <Send className="h-3 w-3" />
                      <span>Dispatch</span>
                    </Button>
                  )}
                  {tr.status === "in_transit" && (
                    <Button
                      size="slim"
                      onClick={() => handleTransferAction(tr.id, "receive")}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Receive</span>
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
          rows={transfers}
        />
      )}

      {tab === "warehouses" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {warehouses.map((w) => (
            <Card key={w.id} className="p-4">
              <div className="flex items-center justify-between">
                <h3 className="heading-md">{w.name}</h3>
                {w.is_default && <Badge tone="info">Primary</Badge>}
              </div>
              <p className="body-sm mt-1 font-mono text-muted-foreground">{w.code}</p>
              <p className="body-sm mt-2 text-muted-foreground">
                {w.address ?? "No address set"}
              </p>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={adjOpen}
        title="ACID stock adjustment / stocktake"
        onClose={() => setAdjOpen(false)}
      >
        <form onSubmit={handleAdjust} className="space-y-3.5">
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Location</label>
            <Select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              required
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Variant</label>
            <Select
              value={variantId}
              onChange={(e) => setVariantId(e.target.value)}
              required
            >
              {allVariants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Quantity delta (+ / -)</label>
              <Input
                type="number"
                value={quantityDelta}
                onChange={(e) => setQuantityDelta(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Reason</label>
              <Select value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="opening_balance">Opening balance</option>
                <option value="count_correction">Stocktake count</option>
                <option value="damaged">Damaged</option>
                <option value="expired">Expired</option>
                <option value="lost">Lost</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Batch / Lot</label>
              <Input
                value={batchCode}
                onChange={(e) => setBatchCode(e.target.value)}
                placeholder="LOT-2026-01"
              />
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Expiry date</label>
              <Input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Note</label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          {error && <p className="body-sm text-critical-subtle-foreground">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAdjOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Commit movement</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={trOpen}
        title="Create inter-warehouse transfer"
        onClose={() => setTrOpen(false)}
      >
        <form onSubmit={handleCreateTransfer} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Origin</label>
              <Select
                value={fromWhId}
                onChange={(e) => setFromWhId(e.target.value)}
                required
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Destination</label>
              <Select
                value={toWhId}
                onChange={(e) => setToWhId(e.target.value)}
                required
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Variant</label>
            <Select
              value={variantId}
              onChange={(e) => setVariantId(e.target.value)}
              required
            >
              {allVariants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Quantity</label>
            <Input
              type="number"
              min="1"
              value={trQty}
              onChange={(e) => setTrQty(e.target.value)}
              required
            />
          </div>
          {error && <p className="body-sm text-critical-subtle-foreground">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setTrOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create transfer</Button>
          </div>
        </form>
      </Modal>

      <Modal open={whOpen} title="Add warehouse location" onClose={() => setWhOpen(false)}>
        <form onSubmit={handleCreateWarehouse} className="space-y-3.5">
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Location name</label>
            <Input
              value={whName}
              onChange={(e) => setWhName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Code</label>
            <Input
              value={whCode}
              onChange={(e) => setWhCode(e.target.value)}
              placeholder="WH-2"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Address</label>
            <Input
              value={whAddress}
              onChange={(e) => setWhAddress(e.target.value)}
            />
          </div>
          {error && <p className="body-sm text-critical-subtle-foreground">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setWhOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save location</Button>
          </div>
        </form>
      </Modal>

      <Toast message={toast} onClose={() => setToast(null)} />
    </ErpShell>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={<div className="body-sm p-6">Loading inventory...</div>}>
      <InventoryContent />
    </Suspense>
  );
}
