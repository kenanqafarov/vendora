"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, Landmark } from "lucide-react";
import { ErpShell } from "@/components/erp-shell";
import { Badge, Card, IndexTable } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";

interface OverviewData {
  sales: {
    gross_revenue: number;
    total_cogs: number;
    gross_profit: number;
  };
  inventory: {
    inventory_value: number;
  };
}

const PAYOUTS = [
  {
    id: "pay-1",
    date: "2026-11-26",
    reference: "PAYOUT-AZ-8841",
    bank: "PASHA Bank Corporate IBAN (AZ21PASH...)",
    type: "Settlement",
    amount: "1,420.00 AZN",
    status: "Paid",
  },
  {
    id: "pay-2",
    date: "2026-11-24",
    reference: "PAYOUT-AZ-8790",
    bank: "Kapital Bank Business (AZ89AIIB...)",
    type: "Settlement",
    amount: "980.50 AZN",
    status: "Paid",
  },
  {
    id: "pay-3",
    date: "2026-11-20",
    reference: "BILL-PO-4402",
    bank: "Supplier PO Goods Receipt Settlement",
    type: "Supplier Bill",
    amount: "-410.00 AZN",
    status: "Paid",
  },
];

function FinanceContent() {
  const searchParams = useSearchParams();
  const view = searchParams.get("view") ?? "overview";
  const [data, setData] = useState<OverviewData | null>(null);

  useEffect(() => {
    apiFetch<OverviewData>("/analytics/overview").then(setData).catch(console.error);
  }, []);

  return (
    <ErpShell
      title={view === "payouts" ? "Payouts" : view === "bills" ? "Supplier Bills" : "Finance"}
    >
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="body-sm text-muted-foreground">
              Net Operating Revenue
            </span>
            <ArrowUpRight className="h-4 w-4 text-success-subtle-foreground" />
          </div>
          <p className="heading-lg mt-1.5 tabular-nums">
            {data ? `${data.sales.gross_revenue.toFixed(2)} AZN` : "0.00 AZN"}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="body-sm text-muted-foreground">
              Gross Profit (After WMS COGS)
            </span>
            <Landmark className="h-4 w-4 text-muted-foreground" />
          </div>
          <p className="heading-lg mt-1.5 tabular-nums text-success-subtle-foreground">
            {data ? `${data.sales.gross_profit.toFixed(2)} AZN` : "0.00 AZN"}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="body-sm text-muted-foreground">
              Inventory Asset Valuation
            </span>
            <ArrowDownLeft className="h-4 w-4 text-info-subtle-foreground" />
          </div>
          <p className="heading-lg mt-1.5 tabular-nums">
            {data ? `${data.inventory.inventory_value.toFixed(2)} AZN` : "0.00 AZN"}
          </p>
        </Card>
      </div>

      <IndexTable
        columns={[
          { key: "date", header: "Date", render: (p) => p.date },
          {
            key: "ref",
            header: "Reference",
            render: (p) => <span className="font-semibold-p font-mono">{p.reference}</span>,
          },
          { key: "bank", header: "Destination / Account", render: (p) => p.bank },
          { key: "type", header: "Type", render: (p) => <Badge>{p.type}</Badge> },
          {
            key: "st",
            header: "Status",
            render: (p) => <Badge tone="success">{p.status}</Badge>,
          },
          {
            key: "amt",
            header: "Amount",
            align: "right",
            render: (p) => <span className="font-semibold-p">{p.amount}</span>,
          },
        ]}
        rows={PAYOUTS}
      />
    </ErpShell>
  );
}

export default function FinancePage() {
  return (
    <Suspense fallback={<div className="body-sm p-6">Loading finance...</div>}>
      <FinanceContent />
    </Suspense>
  );
}
