"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Megaphone, Plus, Workflow } from "lucide-react";
import { ErpShell } from "@/components/erp-shell";
import { Badge, Button, Card, IndexTable, Toast } from "@/components/ui/primitives";

const CAMPAIGNS = [
  {
    id: "cmp-1",
    name: "Instagram Bio Launch — Autumn 2026",
    channel: "Instagram / Meta UTM",
    status: "Active",
    sessions: 1420,
    sales: "1,840.00 AZN",
    orders: 64,
    aov: "28.75 AZN",
  },
  {
    id: "cmp-2",
    name: "WhatsApp B2B Office Reorder Blast",
    channel: "WhatsApp Direct",
    status: "Active",
    sessions: 380,
    sales: "2,490.00 AZN",
    orders: 31,
    aov: "80.32 AZN",
  },
  {
    id: "cmp-3",
    name: "TikTok PetCare Short-Form Video",
    channel: "TikTok Organic",
    status: "Completed",
    sessions: 2910,
    sales: "920.00 AZN",
    orders: 49,
    aov: "18.77 AZN",
  },
];

const AUTOMATIONS = [
  {
    id: "auto-1",
    name: "Abandoned checkout recovery (1h & 24h)",
    trigger: "Checkout started → Not completed after 60m",
    action: "Send WhatsApp / Email link with 5% incentive",
    conversion: "14.2% recovered",
    active: true,
  },
  {
    id: "auto-2",
    name: "Welcome new customer series",
    trigger: "First order delivered",
    action: "Send WELCOME10 code for 2nd order",
    conversion: "22.8% repeat rate",
    active: true,
  },
  {
    id: "auto-3",
    name: "Low-stock B2B VIP replenishment alert",
    trigger: "14 days since last wholesale order",
    action: "Notify Sales Operator & send 1-click reorder link",
    conversion: "38.0% converted",
    active: true,
  },
];

function MarketingContent() {
  const searchParams = useSearchParams();
  const view = searchParams.get("view") ?? "overview";
  const [toast, setToast] = useState<string | null>(null);

  return (
    <ErpShell
      title={
        view === "automations"
          ? "Automations"
          : view === "attribution"
            ? "Attribution"
            : "Marketing"
      }
      actions={
        <Button
          size="sm"
          onClick={() => setToast("New UTM marketing campaign draft initialized")}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Create campaign</span>
        </Button>
      }
    >
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="body-sm text-muted-foreground">
            Sessions from marketing
          </p>
          <p className="heading-lg mt-1 tabular-nums">4,710</p>
          <p className="body-xs text-success-subtle-foreground">+19% vs previous 30d</p>
        </Card>
        <Card className="p-4">
          <p className="body-sm text-muted-foreground">
            Sales attributed to marketing
          </p>
          <p className="heading-lg mt-1 tabular-nums">5,250.00 AZN</p>
          <p className="body-xs text-success-subtle-foreground">+27% vs previous 30d</p>
        </Card>
        <Card className="p-4">
          <p className="body-sm text-muted-foreground">
            Attributed Average Order Value (AOV)
          </p>
          <p className="heading-lg mt-1 tabular-nums">36.45 AZN</p>
          <p className="body-xs text-muted-foreground">144 attributed orders</p>
        </Card>
      </div>

      {view === "automations" ? (
        <div className="space-y-3">
          {AUTOMATIONS.map((a) => (
            <Card key={a.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Workflow className="h-4 w-4 text-magic-subtle-foreground" />
                  <div>
                    <p className="heading-xs">{a.name}</p>
                    <div className="body-sm mt-1 flex flex-wrap items-center gap-2 text-muted-foreground">
                      <span className="rounded bg-muted px-2 py-0.5 font-mono">
                        Trigger: {a.trigger}
                      </span>
                      <ArrowRight className="h-3 w-3" />
                      <span className="rounded bg-muted px-2 py-0.5 font-mono">
                        Action: {a.action}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="success">{a.conversion}</Badge>
                  <Badge tone="info">Active flow</Badge>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <IndexTable
          columns={[
            {
              key: "name",
              header: "Campaign / UTM Source",
              render: (r) => (
                <div className="flex items-center gap-2">
                  <Megaphone className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="font-semibold-p">{r.name}</span>
                </div>
              ),
            },
            { key: "ch", header: "Channel", render: (r) => r.channel },
            {
              key: "st",
              header: "Status",
              render: (r) => (
                <Badge tone={r.status === "Active" ? "success" : "neutral"}>
                  {r.status}
                </Badge>
              ),
            },
            { key: "sess", header: "Sessions", align: "right", render: (r) => r.sessions },
            { key: "ord", header: "Orders", align: "right", render: (r) => r.orders },
            { key: "aov", header: "AOV", align: "right", render: (r) => r.aov },
            {
              key: "sales",
              header: "Attributed sales",
              align: "right",
              render: (r) => <span className="font-semibold-p">{r.sales}</span>,
            },
          ]}
          rows={CAMPAIGNS}
        />
      )}
      <Toast message={toast} onClose={() => setToast(null)} />
    </ErpShell>
  );
}

export default function MarketingPage() {
  return (
    <Suspense fallback={<div className="body-sm p-6">Loading marketing...</div>}>
      <MarketingContent />
    </Suspense>
  );
}
