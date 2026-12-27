"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Calendar,
  Download,
  Eye,
  Maximize2,
  MoreHorizontal,
  Play,
  Plus,
  Search,
  Terminal,
} from "lucide-react";
import { ErpShell } from "@/components/erp-shell";
import { LiveGlobe3D } from "@/components/three/live-globe-3d";
import {
  Badge,
  Button,
  Card,
  IndexTable,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";

interface OverviewData {
  sales: {
    active_orders: number;
    pending_orders: number;
    gross_revenue: number;
    total_cogs: number;
    gross_profit: number;
  };
  inventory: {
    total_units_on_hand: number;
    total_units_reserved: number;
    total_units_incoming: number;
    inventory_value: number;
  };
  topProducts: Array<{
    product_name: string;
    variant_name: string;
    sku: string;
    units_sold: number;
    revenue: number;
  }>;
}

const REPORTS_LIBRARY = [
  { id: "rep-1", title: "Total sales over time", category: "Sales", lastViewed: "Today", author: "Vendora System" },
  { id: "rep-2", title: "Net profit & WMS COGS breakdown", category: "Profit", lastViewed: "Today", author: "Vendora System" },
  { id: "rep-3", title: "Sessions by social referrer (Instagram / WhatsApp)", category: "Acquisition", lastViewed: "Yesterday", author: "Vendora System" },
  { id: "rep-4", title: "ABC Inventory valuation by warehouse", category: "Inventory", lastViewed: "2 days ago", author: "Vendora System" },
  { id: "rep-5", title: "Returning vs First-time customer cohort", category: "Customers", lastViewed: "3 days ago", author: "Vendora System" },
];

function AnalyticsContent() {
  const searchParams = useSearchParams();
  const view = searchParams.get("view") ?? "overview";

  const [data, setData] = useState<OverviewData | null>(null);
  const [dateRange, setDateRange] = useState("Today");
  const [compareTo, setCompareTo] = useState("Nov 27, 2026");
  const [locationSearch, setLocationSearch] = useState("");
  const [qlQuery, setQlQuery] = useState(
    "FROM sales SHOW total_sales, gross_profit, orders GROUP BY day SINCE -30d UNTIL today COMPARE TO previous_period ORDER BY day ASC VISUALIZE total_sales TYPE line"
  );

  useEffect(() => {
    apiFetch<OverviewData>("/analytics/overview").then(setData).catch(console.error);
  }, []);

  const gross = data?.sales.gross_revenue ?? 0;
  const orders = data?.sales.active_orders ?? 0;
  const cogs = data?.sales.total_cogs ?? 0;
  const profit = data?.sales.gross_profit ?? 0;
  const sessions = Math.max(orders * 18, 64);

  // ---- 1. LIVE VIEW (2026 Split-Screen: 42% Left Metrics + 58% Luminous 3D Globe) ----
  if (view === "live") {
    return (
      <ErpShell hideHeader fullBleed>
        <div className="grid min-h-full flex-1 bg-card lg:grid-cols-12">
          {/* Left 42% Scrollable Metrics Column */}
          <div className="flex flex-col gap-3.5 border-r border-border p-5 lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <h1 className="heading-md text-foreground">Live View</h1>
              <span className="body-xs inline-flex items-center gap-1.5 text-muted-foreground">
                <span className="h-2 w-2 animate-pulse rounded-full bg-info" />
                Just now
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Card className="p-4">
                <p className="body-xs font-medium-p border-b border-dotted border-muted-foreground/60 w-fit text-foreground">
                  Visitors right now
                </p>
                <p className="heading-lg mt-2 tabular-nums">7</p>
              </Card>
              <Card className="p-4">
                <p className="body-xs font-medium-p border-b border-dotted border-muted-foreground/60 w-fit text-foreground">
                  Total sales
                </p>
                <div className="mt-2 flex items-end justify-between">
                  <p className="heading-lg tabular-nums">AZN {gross.toFixed(0)}</p>
                  <span className="h-0.5 w-10 rounded-full bg-viz-primary" />
                </div>
              </Card>
              <Card className="p-4">
                <p className="body-xs font-medium-p border-b border-dotted border-muted-foreground/60 w-fit text-foreground">
                  Sessions
                </p>
                <div className="mt-2 flex items-end justify-between">
                  <p className="heading-lg tabular-nums">{sessions}</p>
                  <span className="h-0.5 w-10 rounded-full bg-viz-primary" />
                </div>
              </Card>
              <Card className="p-4">
                <p className="body-xs font-medium-p border-b border-dotted border-muted-foreground/60 w-fit text-foreground">
                  Orders
                </p>
                <div className="mt-2 flex items-end justify-between">
                  <p className="heading-lg tabular-nums">{orders}</p>
                  <span className="h-0.5 w-10 rounded-full bg-viz-primary" />
                </div>
              </Card>
            </div>

            {/* 3-Column Customer Behavior Funnel Card */}
            <Card className="p-4">
              <p className="body-sm font-semibold-p mb-3">Customer behavior</p>
              <div className="grid grid-cols-3 divide-x divide-border">
                <div className="pr-3">
                  <p className="body-xs text-muted-foreground">Active carts</p>
                  <p className="heading-md mt-1.5 tabular-nums">3</p>
                </div>
                <div className="px-3">
                  <p className="body-xs text-muted-foreground">Checking out</p>
                  <p className="heading-md mt-1.5 tabular-nums">1</p>
                </div>
                <div className="pl-3">
                  <p className="body-xs text-muted-foreground">Purchased</p>
                  <p className="heading-md mt-1.5 tabular-nums">{orders}</p>
                </div>
              </div>
            </Card>

            {/* Sessions by Location */}
            <Card className="flex-1 p-4">
              <p className="body-sm font-semibold-p border-b border-dotted border-muted-foreground/60 w-fit">
                Sessions by location
              </p>
              <div className="body-sm mt-4 space-y-2.5">
                <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                  <span>Baku, Azerbaijan</span>
                  <span className="font-semibold-p tabular-nums">78%</span>
                </div>
                <div className="flex items-center justify-between px-3 py-1.5">
                  <span>Sumqayit, Azerbaijan</span>
                  <span className="font-semibold-p tabular-nums">14%</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                  <span>Ganja, Azerbaijan</span>
                  <span className="font-semibold-p tabular-nums">8%</span>
                </div>
              </div>
            </Card>
          </div>

          {/* Right 58% Luminous Pastel Mint-Blue 3D Globe Stage */}
          <div className="relative flex min-h-96 flex-col items-center justify-center overflow-hidden bg-card p-6 lg:col-span-7">
            {/* Floating Top-Right Search Pill & View Controls */}
            <div className="absolute right-5 top-5 z-20 flex items-center gap-2">
              <div className="polaris-card-shadow flex h-9 items-center gap-2 rounded-full border border-border bg-card px-3.5">
                <Search className="h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={locationSearch}
                  onChange={(e) => setLocationSearch(e.target.value)}
                  placeholder="Search location"
                  className="h-6 w-40 border-0 bg-transparent p-0 focus:outline-none"
                />
              </div>
              <Button size="sm" variant="outline" className="h-9 w-9 p-0" title="Visibility">
                <Eye className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="h-9 w-9 p-0" title="Fullscreen">
                <Maximize2 className="h-4 w-4" />
              </Button>
            </div>

            <LiveGlobe3D variant="luminous" className="h-full min-h-96 w-full" />

            {/* Floating Bottom-Right Legend Pills */}
            <div className="absolute bottom-5 right-5 z-20 flex items-center gap-2">
              <span className="polaris-card-shadow body-xs font-medium-p inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-magic" />
                Orders
              </span>
              <span className="polaris-card-shadow body-xs font-medium-p inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-viz-primary" />
                Visitors right now
              </span>
            </div>
          </div>
        </div>
      </ErpShell>
    );
  }

  // ---- 2. REPORTS LIBRARY & VENDORA-QL EXPLORER ----
  if (view === "reports") {
    return (
      <ErpShell title="Reports & VendoraQL Explorer" backHref="/analytics">
        <Card className="mb-4 p-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="heading-xs flex items-center gap-2">
              <Terminal className="h-4 w-4 text-foreground" />
              <span>Query Editor (VendoraQL)</span>
            </div>
            <Button size="slim" variant="primary">
              <Play className="h-3 w-3" />
              <span>Run query</span>
            </Button>
          </div>
          <Textarea
            rows={2}
            value={qlQuery}
            onChange={(e) => setQlQuery(e.target.value)}
            className="body-sm bg-muted font-mono"
          />
        </Card>

        <IndexTable
          columns={[
            {
              key: "title",
              header: "Report name",
              render: (r) => <span className="font-semibold-p">{r.title}</span>,
            },
            {
              key: "cat",
              header: "Category",
              render: (r) => <Badge tone="info">{r.category}</Badge>,
            },
            { key: "view", header: "Last viewed", render: (r) => r.lastViewed },
            { key: "by", header: "Created by", render: (r) => r.author },
          ]}
          rows={REPORTS_LIBRARY}
        />
      </ErpShell>
    );
  }

  // ---- 3. 2026 ANALYTICS OVERVIEW (Sparkline Row + 68/32 Bento Chart & Zebra Ledger) ----
  const breakdownRows = [
    { label: "Gross sales", value: `AZN ${gross.toFixed(2)}`, link: true },
    { label: "Discounts", value: "AZN 0.00", link: true },
    { label: "Returns & reversals", value: "AZN 0.00", link: true },
    { label: "Net sales", value: `AZN ${gross.toFixed(2)}`, link: true },
    { label: "WMS COGS", value: `-AZN ${cogs.toFixed(2)}`, link: false },
    { label: "Shipping charges", value: "AZN 0.00", link: true },
    { label: "Taxes", value: "AZN 0.00", link: true },
    { label: "Gross profit", value: `AZN ${profit.toFixed(2)}`, link: true, bold: true },
  ];

  return (
    <ErpShell
      title="Analytics"
      subtitle="Refreshed today at 5:48 PM"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" className="h-8 w-8 p-0" title="More">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </Button>
          <Button size="sm" variant="primary">
            <Plus className="h-3.5 w-3.5" />
            <span>New exploration</span>
          </Button>
        </div>
      }
    >
      {/* Pill Filter Strip */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 shadow-2xs">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
          <Select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="body-sm font-medium-p h-6 w-auto border-0 bg-transparent p-0 focus:outline-none"
          >
            <option>Today</option>
            <option>Last 7 days</option>
            <option>Last 30 days</option>
            <option>Last 90 days</option>
          </Select>
          <span className="h-1.5 w-1.5 rounded-full bg-info" />
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 shadow-2xs">
          <Select
            value={compareTo}
            onChange={(e) => setCompareTo(e.target.value)}
            className="body-sm font-medium-p h-6 w-auto border-0 bg-transparent p-0 focus:outline-none"
          >
            <option>Nov 27, 2026</option>
            <option>Previous period</option>
            <option>Previous year</option>
          </Select>
        </div>

        <span className="body-sm font-medium-p inline-flex h-8 items-center rounded-full border border-border bg-muted px-3 text-foreground">
          AZN ₼
        </span>
      </div>

      {/* Top 4 Sparkline KPI Cards */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AnalyticsMetricCard title="Gross sales" value={`AZN ${gross.toFixed(0)}`} />
        <AnalyticsMetricCard title="Returning customer rate" value="31.5%" />
        <AnalyticsMetricCard title="Orders fulfilled" value={String(orders)} />
        <AnalyticsMetricCard title="Orders" value={String(orders)} />
      </div>

      {/* 68 / 32 Bento Row: Total sales over time + Zebra-striped Total sales breakdown */}
      <div className="mb-4 grid gap-4 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-8">
          <div>
            <span className="body-sm font-semibold-p border-b border-dotted border-muted-foreground">
              Total sales over time
            </span>
            <p className="heading-lg mt-1.5 tabular-nums">
              AZN {gross.toFixed(2)}
            </p>
          </div>

          <svg viewBox="0 0 600 165" className="mt-4 h-44 w-full">
            {[25, 75, 125].map((y) => (
              <line
                key={y}
                x1="0"
                y1={y}
                x2="600"
                y2={y}
                stroke="var(--p-color-border-secondary)"
              />
            ))}
            <path
              d="M 0 132 L 90 122 L 180 116 L 270 104 L 360 98 L 450 86 L 540 78 L 600 72"
              fill="none"
              stroke="var(--p-color-viz-comparison)"
              strokeWidth="1.75"
              strokeDasharray="4 4"
            />
            <path
              d="M 0 126 L 90 108 L 180 112 L 270 84 L 360 76 L 450 54 L 540 46 L 600 32"
              fill="none"
              stroke="var(--p-color-viz-primary)"
              strokeWidth="2.2"
            />
          </svg>

          <div className="body-xs mt-3 flex items-center justify-center gap-5 text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-viz-primary" />
              Nov 28, 2026
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-info/40" />
              {compareTo}
            </span>
          </div>
        </Card>

        {/* Zebra-Striped Total Sales Breakdown Ledger */}
        <Card className="p-5 lg:col-span-4">
          <span className="body-sm font-semibold-p border-b border-dotted border-muted-foreground">
            Total sales breakdown
          </span>
          <div className="body-sm mt-3.5 space-y-1 tabular-nums">
            {breakdownRows.map((row, idx) => (
              <div
                key={row.label}
                className={`flex items-center justify-between rounded-lg px-2.5 py-2 ${
                  idx % 2 === 1 ? "bg-muted/60" : ""
                }`}
              >
                <span className={row.link ? "text-link" : "text-muted-foreground"}>
                  {row.label}
                </span>
                <div className="flex items-center gap-3">
                  <span className={row.bold ? "font-semibold-p text-foreground" : "font-medium-p"}>
                    {row.value}
                  </span>
                  <span className="text-muted-foreground">—</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </ErpShell>
  );
}

function AnalyticsMetricCard({
  title,
  value,
}: {
  title: string;
  value: string;
}) {
  return (
    <Card className="p-4">
      <span className="body-xs font-semibold-p border-b border-dotted border-muted-foreground/70 text-foreground">
        {title}
      </span>
      <div className="mt-2.5 flex items-end justify-between">
        <p className="heading-md tabular-nums text-foreground">{value}</p>
        <svg viewBox="0 0 60 16" className="h-4 w-14">
          <path
            d="M 2 13 L 16 10 L 30 12 L 44 6 L 58 3"
            fill="none"
            stroke="var(--p-color-viz-primary)"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </Card>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<div className="body-sm p-6">Loading analytics...</div>}>
      <AnalyticsContent />
    </Suspense>
  );
}
