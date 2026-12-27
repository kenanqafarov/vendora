"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Building2, Filter, Plus } from "lucide-react";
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

interface Customer {
  id: string;
  type: "b2c" | "b2b";
  full_name: string;
  company_name: string | null;
  phone: string;
  address: string | null;
  order_count: number;
  total_spent: number;
}

function CustomersContent() {
  const searchParams = useSearchParams();
  const subView = searchParams.get("view");

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [segmentQuery, setSegmentQuery] = useState(
    "number_of_orders >= 1 AND amount_spent > 0"
  );
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [type, setType] = useState<"b2c" | "b2b">("b2c");
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  const load = useCallback(() => {
    apiFetch<Customer[]>("/customers").then(setCustomers).catch(console.error);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch("/customers", {
      method: "POST",
      body: JSON.stringify({
        type,
        fullName,
        companyName: companyName || null,
        phone,
        address: address || null,
      }),
    });
    setOpen(false);
    setFullName("");
    setCompanyName("");
    setPhone("");
    setAddress("");
    setToast("Customer added");
    load();
  };

  if (subView === "segments") {
    const matched = customers.filter((c) => {
      if (segmentQuery.includes("type = 'b2b'")) return c.type === "b2b";
      if (segmentQuery.includes("number_of_orders >= 1")) return c.order_count >= 1;
      return true;
    });
    return (
      <ErpShell title="Segments" backHref="/customers">
        <Card className="mb-4 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="body-sm font-semibold-p flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5" />
              VendoraQL Segment Query Editor
            </span>
            <Badge tone="info">{matched.length} customers match</Badge>
          </div>
          <div className="flex gap-2">
            <Input
              value={segmentQuery}
              onChange={(e) => setSegmentQuery(e.target.value)}
              className="body-sm flex-1 bg-muted font-mono"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSegmentQuery("type = 'b2b'")}
            >
              B2B Companies preset
            </Button>
          </div>
        </Card>
        <IndexTable
          columns={[
            { key: "name", header: "Customer", render: (c) => <span className="font-semibold-p">{c.full_name}</span> },
            { key: "phone", header: "Phone", render: (c) => c.phone },
            { key: "orders", header: "Orders", align: "right", render: (c) => `${c.order_count} orders` },
            {
              key: "spent",
              header: "Amount spent",
              align: "right",
              render: (c) => `${c.total_spent.toFixed(2)} AZN`,
            },
          ]}
          rows={matched}
        />
      </ErpShell>
    );
  }

  const filtered = customers.filter((c) => {
    if (subView === "companies" || tab === "b2b") return c.type === "b2b";
    if (tab === "b2c") return c.type === "b2c";
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        c.full_name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.company_name ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <ErpShell
      title={subView === "companies" ? "Companies (B2B)" : "Customers"}
      actions={
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          <span>Add customer</span>
        </Button>
      }
    >
      <IndexTable
        tabs={[
          { id: "all", label: "All", count: customers.length },
          {
            id: "b2c",
            label: "B2C Retail",
            count: customers.filter((c) => c.type === "b2c").length,
          },
          {
            id: "b2b",
            label: "B2B Companies",
            count: customers.filter((c) => c.type === "b2b").length,
          },
        ]}
        activeTab={tab}
        onTabChange={setTab}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search customers..."
        columns={[
          {
            key: "name",
            header: "Customer name",
            render: (c) => (
              <div className="flex items-center gap-2">
                {c.type === "b2b" && <Building2 className="h-3.5 w-3.5 text-muted-foreground" />}
                <div>
                  <p className="font-semibold-p">{c.full_name}</p>
                  {c.company_name && (
                    <p className="body-xs text-muted-foreground">
                      {c.company_name}
                    </p>
                  )}
                </div>
              </div>
            ),
          },
          {
            key: "sub",
            header: "Segment",
            render: (c) => (
              <Badge tone={c.type === "b2b" ? "info" : "success"}>
                {c.type === "b2b" ? "B2B Wholesale" : "Subscribed"}
              </Badge>
            ),
          },
          {
            key: "loc",
            header: "Location",
            render: (c) => c.address ?? "Baku, Azerbaijan",
          },
          {
            key: "orders",
            header: "Orders",
            align: "right",
            render: (c) => `${c.order_count} orders`,
          },
          {
            key: "spent",
            header: "Amount spent",
            align: "right",
            render: (c) => <span className="font-semibold-p">{c.total_spent.toFixed(2)} AZN</span>,
          },
        ]}
        rows={filtered}
      />

      <Modal open={open} title="Add customer" onClose={() => setOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Customer type</label>
            <Select value={type} onChange={(e) => setType(e.target.value as "b2c" | "b2b")}>
              <option value="b2c">B2C Individual</option>
              <option value="b2b">B2B Company</option>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Full name</label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          {type === "b2b" && (
            <div className="space-y-1">
              <label className="body-sm font-medium-p">Company name</label>
              <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            </div>
          )}
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Phone</label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Address</label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save customer</Button>
          </div>
        </form>
      </Modal>

      <Toast message={toast} onClose={() => setToast(null)} />
    </ErpShell>
  );
}

export default function CustomersPage() {
  return (
    <Suspense fallback={<div className="body-sm p-6">Loading customers...</div>}>
      <CustomersContent />
    </Suspense>
  );
}
