"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  Check,
  Clock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Printer,
  Send,
  User,
} from "lucide-react";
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

interface OrderRow {
  id: string;
  order_number: string;
  channel: string;
  status: string;
  payment_status: string;
  payment_method: string;
  customer_name: string;
  customer_phone: string;
  shipping_address: string | null;
  total_amount: number;
  warehouse_name: string;
  created_at: string;
}

interface OrderDetail extends OrderRow {
  subtotal: number;
  discount_total: number;
  total_cost: number;
  note: string | null;
  items: Array<{
    id: string;
    product_name: string;
    variant_name: string;
    sku: string;
    quantity: number;
    unit_price: number;
    line_total: number;
  }>;
  history: Array<{
    id: string;
    from_status: string | null;
    to_status: string;
    note: string | null;
    created_at: string;
  }>;
}

interface ProductOption {
  name: string;
  variants: Array<{ id: string; name: string; sku: string; price: number }>;
}

const ABANDONED_CHECKOUTS = [
  {
    id: "chk-101",
    checkoutNumber: "#CHK-9041",
    customer: "Aysel Məmmədova (+994503314455)",
    email: "aysel.m@example.com",
    items: "2 × Vitaminli Su 200mL (12-lik Qutu)",
    total: "39.00 AZN",
    recoveryStatus: "Not sent",
    createdAt: "2 hours ago",
  },
  {
    id: "chk-102",
    checkoutNumber: "#CHK-9038",
    customer: "Rəşad Əliyev (+994557728899)",
    email: "rashad@example.com",
    items: "4 × Pişiklər üçün İçməli Su 200mL",
    total: "6.00 AZN",
    recoveryStatus: "Email sent",
    createdAt: "Yesterday",
  },
];

function OrdersContent() {
  const searchParams = useSearchParams();
  const subView = searchParams.get("view");

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [editingOrder, setEditingOrder] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editChannel, setEditChannel] = useState("instagram");
  const [savingEdit, setSavingEdit] = useState(false);
  const [comment, setComment] = useState("");
  const [addingNote, setAddingNote] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [channel, setChannel] = useState("instagram");
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [o, p] = await Promise.all([
      apiFetch<OrderRow[]>("/orders"),
      apiFetch<ProductOption[]>("/products"),
    ]);
    setOrders(o);
    setProducts(p);
    if (!variantId && p[0]?.variants[0]) setVariantId(p[0].variants[0].id);
  }, [variantId]);

  useEffect(() => {
    load().catch(console.error);
  }, [load]);

  const openOrderDetail = async (id: string) => {
    const d = await apiFetch<OrderDetail>(`/orders/${id}`);
    setDetail(d);
    setEditName(d.customer_name);
    setEditPhone(d.customer_phone);
    setEditAddress(d.shipping_address ?? "");
    setEditChannel(d.channel);
    setEditingOrder(false);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSavingEdit(true);
    try {
      await apiFetch(`/orders/${detail.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          customerName: editName,
          customerPhone: editPhone,
          shippingAddress: editAddress || null,
          channel: editChannel,
        }),
      });
      setEditingOrder(false);
      setToast("Order details updated");
      await openOrderDetail(detail.id);
      load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to update order");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAddTimelineNote = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!detail || !comment.trim() || addingNote) return;
    setAddingNote(true);
    try {
      await apiFetch(`/orders/${detail.id}/notes`, {
        method: "POST",
        body: JSON.stringify({ note: comment.trim() }),
      });
      setComment("");
      setToast("Timeline note added");
      await openOrderDetail(detail.id);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to add note");
    } finally {
      setAddingNote(false);
    }
  };

  const handleStatusChange = async (orderId: string, status: string, note?: string) => {
    await apiFetch(`/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, note: note ?? null }),
    });
    setToast(`Order status updated to ${status}`);
    load();
    if (detail?.id === orderId) openOrderDetail(orderId);
  };

  const handlePaymentToggle = async (orderId: string, current: string) => {
    const next = current === "paid" ? "unpaid" : "paid";
    await apiFetch(`/orders/${orderId}/payment`, {
      method: "PATCH",
      body: JSON.stringify({ paymentStatus: next }),
    });
    setToast(`Payment marked as ${next}`);
    load();
    if (detail?.id === orderId) openOrderDetail(orderId);
  };

  const handleCreateOrder = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/orders", {
        method: "POST",
        body: JSON.stringify({
          channel,
          paymentMethod: "cash",
          customerSnapshot: {
            fullName: customerName,
            phone: customerPhone,
            address: shippingAddress || null,
          },
          items: [{ variantId, quantity: Number(quantity) }],
        }),
      });
      setOpen(false);
      setCustomerName("");
      setCustomerPhone("");
      setShippingAddress("");
      setToast("Order created and stock reserved");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  };

  if (subView === "abandoned") {
    return (
      <ErpShell title="Abandoned checkouts" backHref="/orders">
        <IndexTable
          columns={[
            {
              key: "num",
              header: "Checkout",
              render: (r) => <span className="font-semibold-p font-mono">{r.checkoutNumber}</span>,
            },
            { key: "date", header: "Date", render: (r) => r.createdAt },
            { key: "cust", header: "Customer", render: (r) => r.customer },
            { key: "items", header: "Items", render: (r) => r.items },
            {
              key: "status",
              header: "Recovery status",
              render: (r) => (
                <Badge tone={r.recoveryStatus === "Email sent" ? "success" : "warning"}>
                  {r.recoveryStatus}
                </Badge>
              ),
            },
            { key: "total", header: "Total", align: "right", render: (r) => r.total },
            {
              key: "act",
              header: "Action",
              align: "right",
              render: (r) => (
                <Button
                  size="slim"
                  variant="outline"
                  onClick={() => setToast(`Recovery email queued for ${r.email}`)}
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Send recovery email</span>
                </Button>
              ),
            },
          ]}
          rows={ABANDONED_CHECKOUTS}
        />
        <Toast message={toast} onClose={() => setToast(null)} />
      </ErpShell>
    );
  }

  if (subView === "shipping_labels") {
    return (
      <ErpShell title="Shipping labels" backHref="/orders">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="heading-md">Packing slips and courier waybills</h2>
              <p className="body-sm mt-1 text-muted-foreground">
                Print standard A4/A6 thermal shipping labels for confirmed and preparing orders.
              </p>
            </div>
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              <span>Print active batch ({orders.length})</span>
            </Button>
          </div>
        </Card>
      </ErpShell>
    );
  }

  const filtered = orders.filter((o) => {
    if (subView === "drafts") return o.status === "new";
    if (tab === "unfulfilled") return o.status !== "delivered" && o.status !== "cancelled";
    if (tab === "unpaid") return o.payment_status !== "paid";
    if (tab === "delivered") return o.status === "delivered";
    if (tab === "cancelled") return o.status === "cancelled";
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        o.order_number.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const allVariants = products.flatMap((p) =>
    p.variants.map((v) => ({
      id: v.id,
      label: `${p.name} — ${v.name} (${v.price.toFixed(2)} AZN)`,
    }))
  );

  return (
    <ErpShell
      title={subView === "drafts" ? "Draft orders" : "Orders"}
      actions={
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          <span>Create order</span>
        </Button>
      }
    >
      <IndexTable
        tabs={[
          { id: "all", label: "All", count: orders.length },
          {
            id: "unfulfilled",
            label: "Unfulfilled",
            count: orders.filter((o) => o.status !== "delivered" && o.status !== "cancelled").length,
          },
          {
            id: "unpaid",
            label: "Unpaid",
            count: orders.filter((o) => o.payment_status !== "paid").length,
          },
          {
            id: "delivered",
            label: "Fulfilled",
            count: orders.filter((o) => o.status === "delivered").length,
          },
          {
            id: "cancelled",
            label: "Cancelled",
            count: orders.filter((o) => o.status === "cancelled").length,
          },
        ]}
        activeTab={tab}
        onTabChange={setTab}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Filter orders by #, customer, phone..."
        onRowClick={(row) => openOrderDetail(row.id)}
        bulkActions={[
          {
            label: "Mark as fulfilled",
            onClick: (ids) => ids.forEach((id) => handleStatusChange(id, "delivered")),
          },
          {
            label: "Mark as paid",
            onClick: (ids) => ids.forEach((id) => handlePaymentToggle(id, "unpaid")),
          },
        ]}
        columns={[
          {
            key: "order",
            header: "Order",
            render: (o) => <span className="font-semibold-p font-mono">{o.order_number}</span>,
          },
          {
            key: "date",
            header: "Date",
            render: (o) => (
              <span className="text-muted-foreground">
                {new Date(o.created_at).toLocaleString("az-AZ")}
              </span>
            ),
          },
          {
            key: "customer",
            header: "Customer",
            render: (o) => (
              <div>
                <p className="font-medium-p">{o.customer_name}</p>
                <p className="body-xs text-muted-foreground">{o.customer_phone}</p>
              </div>
            ),
          },
          {
            key: "channel",
            header: "Channel",
            render: (o) => <Badge tone="neutral">{o.channel}</Badge>,
          },
          {
            key: "total",
            header: "Total",
            align: "right",
            render: (o) => <span className="font-semibold-p">{o.total_amount.toFixed(2)} AZN</span>,
          },
          {
            key: "payment",
            header: "Payment status",
            render: (o) => (
              <Badge
                tone={o.payment_status === "paid" ? "neutral" : "warning"}
                progress={o.payment_status === "paid" ? "complete" : "incomplete"}
              >
                {o.payment_status === "paid" ? "Paid" : "Payment pending"}
              </Badge>
            ),
          },
          {
            key: "fulfillment",
            header: "Fulfillment status",
            render: (o) => (
              <Badge
                tone={
                  o.status === "delivered"
                    ? "success"
                    : o.status === "cancelled"
                      ? "critical"
                      : "caution"
                }
                progress={o.status === "delivered" ? "complete" : "incomplete"}
              >
                {o.status === "delivered"
                  ? "Fulfilled"
                  : o.status === "cancelled"
                    ? "Cancelled"
                    : `Unfulfilled (${o.status})`}
              </Badge>
            ),
          },
        ]}
        rows={filtered}
      />

      <Modal
        open={Boolean(detail)}
        title={detail ? `${detail.order_number} · ${detail.customer_name}` : ""}
        onClose={() => {
          setDetail(null);
          setEditingOrder(false);
        }}
      >
        {detail && (
          <div className="body-md space-y-4">
            {/* Status & Quick Actions Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/50 p-3">
              <div className="flex items-center gap-2">
                <Badge
                  tone={detail.payment_status === "paid" ? "success" : "warning"}
                  progress={detail.payment_status === "paid" ? "complete" : "incomplete"}
                >
                  {detail.payment_status}
                </Badge>
                <Badge tone="info">{detail.status}</Badge>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  size="slim"
                  variant="outline"
                  onClick={() => setEditingOrder((v) => !v)}
                >
                  <Pencil className="h-3 w-3" />
                  <span>{editingOrder ? "Cancel edit" : "Edit"}</span>
                </Button>
                <Button
                  size="slim"
                  variant="outline"
                  onClick={() => handlePaymentToggle(detail.id, detail.payment_status)}
                >
                  {detail.payment_status === "paid" ? "Mark unpaid" : "Capture payment"}
                </Button>
                {detail.status !== "delivered" && detail.status !== "cancelled" && (
                  <Button
                    size="slim"
                    onClick={() => handleStatusChange(detail.id, "delivered", "Fulfilled from WMS")}
                  >
                    Fulfill items
                  </Button>
                )}
                {detail.status !== "cancelled" && detail.status !== "delivered" && (
                  <Button
                    size="slim"
                    variant="danger"
                    onClick={() => handleStatusChange(detail.id, "cancelled", "Cancelled & restocked")}
                  >
                    Cancel &amp; restock
                  </Button>
                )}
              </div>
            </div>

            {/* Customer & Shipping Details (View or Inline Edit Form) */}
            <div className="rounded-xl border border-border bg-card p-3.5">
              {editingOrder ? (
                <form onSubmit={handleSaveEdit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="body-xs font-medium-p text-muted-foreground">
                        Customer name
                      </label>
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="body-xs font-medium-p text-muted-foreground">
                        Phone
                      </label>
                      <Input
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="body-xs font-medium-p text-muted-foreground">
                        Sales channel
                      </label>
                      <Select
                        value={editChannel}
                        onChange={(e) => setEditChannel(e.target.value)}
                      >
                        <option value="storefront">Online Store</option>
                        <option value="instagram">Instagram</option>
                        <option value="whatsapp">WhatsApp</option>
                        <option value="phone">Phone</option>
                        <option value="pos">Point of Sale</option>
                        <option value="b2b">B2B Wholesale</option>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <label className="body-xs font-medium-p text-muted-foreground">
                        Shipping address
                      </label>
                      <Input
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        placeholder="Baku, Azerbaijan"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      size="slim"
                      variant="outline"
                      onClick={() => setEditingOrder(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="slim" disabled={savingEdit}>
                      <Check className="h-3 w-3" />
                      <span>{savingEdit ? "Saving..." : "Save changes"}</span>
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="body-sm grid gap-2 sm:grid-cols-3">
                  <div className="flex items-center gap-2 text-foreground">
                    <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="font-medium-p truncate">{detail.customer_name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate font-mono">{detail.customer_phone}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{detail.shipping_address || "No address"}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Line Items */}
            <div className="rounded-xl border border-border p-3.5">
              <p className="heading-xs mb-2">Line items</p>
              <div className="divide-y divide-border">
                {detail.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-medium-p">{item.product_name}</p>
                      <p className="body-xs text-muted-foreground">
                        {item.variant_name} · SKU: {item.sku}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p>
                        {item.quantity} × {Number(item.unit_price).toFixed(2)} AZN
                      </p>
                      <p className="font-semibold-p">{Number(item.line_total).toFixed(2)} AZN</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Financial Summary */}
            <div className="rounded-xl border border-border bg-muted/30 p-3.5 tabular-nums">
              <div className="body-sm flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span>{Number(detail.subtotal).toFixed(2)} AZN</span>
              </div>
              <div className="body-sm mt-1 flex justify-between text-muted-foreground">
                <span>COGS (WMS cost)</span>
                <span>{Number(detail.total_cost).toFixed(2)} AZN</span>
              </div>
              <div className="font-semibold-p mt-2 flex justify-between border-t border-border pt-2">
                <span>Total</span>
                <span>{Number(detail.total_amount).toFixed(2)} AZN</span>
              </div>
            </div>

            {/* Polished Order Timeline & Working Note Composer */}
            <div className="rounded-xl border border-border bg-card p-3.5">
              <div className="mb-3 flex items-center justify-between">
                <p className="heading-xs flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Order timeline</span>
                </p>
                <span className="body-xs text-muted-foreground">
                  {detail.history.length} events
                </span>
              </div>

              <div className="relative ml-2 space-y-3 border-l border-border pl-4">
                {detail.history.map((h) => (
                  <div key={h.id} className="body-sm relative">
                    <span className="absolute -left-5 top-1.5 h-2 w-2 rounded-full border border-border bg-foreground" />
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium-p text-foreground">
                        {h.from_status && h.from_status !== h.to_status
                          ? `${h.from_status} → ${h.to_status}`
                          : h.from_status === h.to_status
                            ? "Note"
                            : `Created (${h.to_status})`}
                      </p>
                      <span className="body-xs font-mono text-muted-foreground">
                        {new Date(h.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    {h.note && (
                      <p className="mt-0.5 rounded-lg bg-muted/60 px-2.5 py-1.5 text-foreground">
                        {h.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddTimelineNote} className="mt-3.5 flex items-center gap-2">
                <Input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Leave a timeline note..."
                  className="flex-1"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={addingNote || !comment.trim()}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{addingNote ? "Posting..." : "Post"}</span>
                </Button>
              </form>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={open} title="Create order" onClose={() => setOpen(false)}>
        <form onSubmit={handleCreateOrder} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Sales channel</label>
              <Select value={channel} onChange={(e) => setChannel(e.target.value)}>
                <option value="instagram">Instagram</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="phone">Phone</option>
                <option value="pos">Point of Sale</option>
                <option value="b2b">B2B Wholesale</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Quantity</label>
              <Input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </div>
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
              <label className="body-sm font-medium-p">Customer name</label>
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Phone</label>
              <Input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Shipping address</label>
            <Input
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
            />
          </div>
          {error && <p className="body-sm text-critical-subtle-foreground">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create & reserve stock</Button>
          </div>
        </form>
      </Modal>

      <Toast message={toast} onClose={() => setToast(null)} />
    </ErpShell>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="body-sm p-6">Loading orders...</div>}>
      <OrdersContent />
    </Suspense>
  );
}
