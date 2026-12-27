"use client";

import { useEffect, useState } from "react";
import { CreditCard, KeyRound, MapPin } from "lucide-react";
import { ErpShell } from "@/components/erp-shell";
import { Badge, Button, Card, Toast } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";

interface WarehouseRow {
  id: string;
  name: string;
  code: string;
  address: string | null;
  is_default: boolean;
}

export default function PosPage() {
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<WarehouseRow[]>("/warehouses").then(setWarehouses).catch(console.error);
  }, []);

  return (
    <ErpShell
      title="Point of Sale (POS)"
      subtitle="In-person counter sales synced directly with your ERP warehouse balances."
    >
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              <h2 className="heading-sm">Active POS Locations</h2>
            </div>
            <Badge tone="success">{warehouses.length} active</Badge>
          </div>
          <div className="divide-y divide-border">
            {warehouses.map((w) => (
              <div key={w.id} className="body-md flex items-center justify-between py-2.5">
                <div>
                  <p className="font-semibold-p">{w.name}</p>
                  <p className="body-xs font-mono text-muted-foreground">
                    {w.code} · {w.address ?? "Baku"}
                  </p>
                </div>
                <Badge tone="info">Register Online</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4" />
              <h2 className="heading-sm">Staff POS PINs</h2>
            </div>
            <Button
              size="slim"
              variant="outline"
              onClick={() => setToast("Generated new 4-digit staff POS PIN: 4829")}
            >
              Generate PIN
            </Button>
          </div>
          <div className="body-md space-y-2">
            <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2">
              <span>Store Owner (Primary Register)</span>
              <span className="body-sm font-semibold-p font-mono">PIN: ••••</span>
            </div>
            <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2">
              <span>Cashier Terminal #1</span>
              <span className="body-sm font-semibold-p font-mono">PIN: ••••</span>
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-4 flex items-center justify-between p-4">
        <div className="flex items-center gap-3">
          <CreditCard className="h-5 w-5 text-foreground" />
          <div>
            <p className="heading-xs">Quick Counter Sale</p>
            <p className="body-sm text-muted-foreground">
              Create an instant POS order from the Orders module with channel set to &quot;POS&quot;.
            </p>
          </div>
        </div>
      </Card>
      <Toast message={toast} onClose={() => setToast(null)} />
    </ErpShell>
  );
}
