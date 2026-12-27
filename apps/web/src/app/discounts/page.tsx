"use client";

import { useState, type FormEvent } from "react";
import { Copy, Percent, Plus, Tag } from "lucide-react";
import { ErpShell } from "@/components/erp-shell";
import {
  Badge,
  Button,
  IndexTable,
  Input,
  Modal,
  Select,
  Toast,
} from "@/components/ui/primitives";

interface DiscountItem {
  id: string;
  code: string;
  type: "percentage" | "fixed";
  value: number;
  minOrder: number;
  status: "active" | "scheduled" | "expired";
  usedCount: number;
}

const INITIAL_DISCOUNTS: DiscountItem[] = [
  { id: "d-1", code: "WELCOME10", type: "percentage", value: 10, minOrder: 15, status: "active", usedCount: 12 },
  { id: "d-2", code: "B2B-TOPDAN", type: "percentage", value: 15, minOrder: 100, status: "active", usedCount: 4 },
];

export default function DiscountsPage() {
  const [discounts, setDiscounts] = useState<DiscountItem[]>(INITIAL_DISCOUNTS);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [type, setType] = useState<"percentage" | "fixed">("percentage");
  const [value, setValue] = useState("10");
  const [minOrder, setMinOrder] = useState("0");

  const filtered = discounts.filter((d) => {
    if (filter !== "all" && d.status !== filter) return false;
    if (search.trim() && !d.code.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase().replace(/\s+/g, "");
    if (!cleanCode) return;
    setDiscounts((prev) => [
      { id: `d-${Date.now()}`, code: cleanCode, type, value: Number(value) || 0, minOrder: Number(minOrder) || 0, status: "active", usedCount: 0 },
      ...prev,
    ]);
    setOpen(false);
    setCode("");
    setToast(`Created discount code ${cleanCode}`);
  };

  const toggleStatus = (id: string) => {
    setDiscounts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status: d.status === "active" ? "expired" : "active" } : d))
    );
  };

  return (
    <ErpShell
      title="Discounts"
      subtitle="Create promo codes, automatic discounts, and B2B volume offers."
      actions={
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          <span>Create discount</span>
        </Button>
      }
    >
      <IndexTable
        tabs={[
          { id: "all", label: "All", count: discounts.length },
          { id: "active", label: "Active", count: discounts.filter((d) => d.status === "active").length },
          { id: "expired", label: "Expired", count: discounts.filter((d) => d.status === "expired").length },
        ]}
        activeTab={filter}
        onTabChange={setFilter}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search discount codes..."
        columns={[
          {
            key: "code",
            header: "Title / Code",
            render: (d) => (
              <div className="flex items-center gap-2">
                <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="font-semibold-p font-mono">{d.code}</span>
                <Button
                  type="button"
                  size="slim"
                  variant="ghost"
                  onClick={() => {
                    navigator.clipboard?.writeText(d.code);
                    setToast(`Copied ${d.code}`);
                  }}
                  aria-label="Copy code"
                >
                  <Copy className="h-3 w-3" />
                </Button>
              </div>
            ),
          },
          {
            key: "st",
            header: "Status",
            render: (d) => (
              <Badge tone={d.status === "active" ? "success" : "neutral"}>
                {d.status === "active" ? "Active" : "Expired"}
              </Badge>
            ),
          },
          {
            key: "val",
            header: "Value",
            render: (d) => (
              <span className="font-medium-p">
                {d.type === "percentage" ? `${d.value}% off` : `${d.value} AZN off`}
              </span>
            ),
          },
          {
            key: "min",
            header: "Minimum purchase",
            render: (d) => (d.minOrder > 0 ? `${d.minOrder} AZN` : "None"),
          },
          { key: "used", header: "Used", align: "right", render: (d) => `${d.usedCount} used` },
          {
            key: "act",
            header: "Action",
            align: "right",
            render: (d) => (
              <Button size="slim" variant="outline" onClick={() => toggleStatus(d.id)}>
                {d.status === "active" ? "Deactivate" : "Activate"}
              </Button>
            ),
          },
        ]}
        rows={filtered}
      />

      <Modal open={open} title="Create discount code" onClose={() => setOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Discount code</label>
            <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="SUMMER20" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Type</label>
              <Select value={type} onChange={(e) => setType(e.target.value as "percentage" | "fixed")}>
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed amount (AZN)</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Value</label>
              <Input type="number" min="1" value={value} onChange={(e) => setValue(e.target.value)} required />
            </div>
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Minimum order (AZN)</label>
            <Input type="number" min="0" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">
              <Percent className="h-3.5 w-3.5" />
              <span>Save discount</span>
            </Button>
          </div>
        </form>
      </Modal>

      <Toast message={toast} onClose={() => setToast(null)} />
    </ErpShell>
  );
}
