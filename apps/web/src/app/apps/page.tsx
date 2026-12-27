"use client";

import { useState } from "react";
import { Blocks, CheckCircle2, MessageSquare, ShieldCheck, Truck, Webhook } from "lucide-react";
import { ErpShell } from "@/components/erp-shell";
import { Badge, Button, Card, Toast } from "@/components/ui/primitives";

const APPS = [
  {
    id: "app-wa",
    name: "WhatsApp Order Bridge & Instant Alerts",
    category: "Sales & Messaging",
    installed: true,
    desc: "Sends 1-click formatted order receipts and reorder reminders directly via WhatsApp.",
    icon: MessageSquare,
  },
  {
    id: "app-wms",
    name: "Vendora Heavy ERP / WMS Engine",
    category: "Inventory & Operations",
    installed: true,
    desc: "Multi-warehouse balances, append-only ledger, PO goods receipts, WAC cost & batch expiry.",
    icon: Blocks,
  },
  {
    id: "app-wh",
    name: "Webhooks & HMAC Event Dispatcher",
    category: "Developer Tools",
    installed: true,
    desc: "Real-time HMAC-SHA256 webhooks for orders/create, inventory_levels/update, and products/update.",
    icon: Webhook,
  },
  {
    id: "app-courier",
    name: "Baku Express Local Courier Dispatch",
    category: "Shipping & Fulfillment",
    installed: false,
    desc: "Automated zone routing and courier manifest generation for same-day Baku deliveries.",
    icon: Truck,
  },
  {
    id: "app-tax",
    name: "e-Qaimə & Tax Invoice Exporter",
    category: "Finance & Accounting",
    installed: false,
    desc: "Export B2B wholesale orders in local tax invoice XML/CSV format.",
    icon: ShieldCheck,
  },
];

export default function AppsPage() {
  const [installedIds, setInstalledIds] = useState<Set<string>>(
    new Set(APPS.filter((a) => a.installed).map((a) => a.id))
  );
  const [toast, setToast] = useState<string | null>(null);

  const toggleApp = (id: string, name: string) => {
    setInstalledIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        setToast(`Uninstalled ${name}`);
      } else {
        next.add(id);
        setToast(`Installed ${name}`);
      }
      return next;
    });
  };

  return (
    <ErpShell
      title="Apps & Integrations"
      subtitle="Extend your store with first-party ERP modules and local commerce integrations."
    >
      <div className="grid gap-4 md:grid-cols-2">
        {APPS.map((app) => {
          const IconComp = app.icon;
          const isInstalled = installedIds.has(app.id);
          return (
            <Card key={app.id} className="flex flex-col justify-between p-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted">
                      <IconComp className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="heading-xs">{app.name}</h2>
                      <p className="body-xs text-muted-foreground">
                        {app.category}
                      </p>
                    </div>
                  </div>
                  {isInstalled ? (
                    <Badge tone="success">
                      <CheckCircle2 className="h-3 w-3" />
                      Installed
                    </Badge>
                  ) : (
                    <Badge>App Store</Badge>
                  )}
                </div>
                <p className="body-sm mt-3 text-muted-foreground">
                  {app.desc}
                </p>
              </div>
              <div className="mt-4 flex justify-end border-t border-border pt-3">
                <Button
                  size="sm"
                  variant={isInstalled ? "outline" : "primary"}
                  onClick={() => toggleApp(app.id, app.name)}
                >
                  {isInstalled ? "Configure / Disable" : "Install app"}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
      <Toast message={toast} onClose={() => setToast(null)} />
    </ErpShell>
  );
}
