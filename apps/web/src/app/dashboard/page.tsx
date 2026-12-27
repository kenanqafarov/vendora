"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  AudioLines,
  CheckCircle2,
  Clock,
  Globe,
  History,
  Loader2,
  MapPin,
  Mic,
  MousePointerClick,
  Package,
  Play,
  Plus,
  ShoppingCart,
  Terminal,
  TrendingUp,
  X,
} from "lucide-react";
import { ErpShell } from "@/components/erp-shell";
import { LiveGlobe3D } from "@/components/three/live-globe-3d";
import { Badge, Button, Card, Textarea } from "@/components/ui/primitives";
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
  lowStockAlerts: Array<{
    warehouse_name: string;
    product_name: string;
    variant_name: string;
    sku: string;
    available: number;
    reorder_point: number;
  }>;
  topProducts: Array<{
    product_name: string;
    variant_name: string;
    sku: string;
    units_sold: number;
    revenue: number;
  }>;
}

const LIVE_SESSIONS = [
  { id: "v-1", city: "Baku, AZ", page: "/s/demo-petcare (Catalog)", status: "Active cart", age: "02s" },
  { id: "v-2", city: "Sumqayit, AZ", page: "/s/demo-petcare (Checkout)", status: "Checking out", age: "14s" },
  { id: "v-3", city: "Ganja, AZ", page: "/s/demo-petcare (B2B Wholesale)", status: "Browsing", age: "31s" },
];

export default function DashboardPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [prompt, setPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [showShippingCard, setShowShippingCard] = useState(true);

  const [liveVisitors, setLiveVisitors] = useState(3);
  const [visitorInspectorOpen, setVisitorInspectorOpen] = useState(false);
  const [bakuClock, setBakuClock] = useState("10:48:00");

  useEffect(() => {
    const fetchMetrics = () => {
      apiFetch<OverviewData>("/analytics/overview")
        .then(setData)
        .catch(console.error);
    };
    fetchMetrics();

    // Precision 1-second horological chronometer + 6-second visitor telemetry check
    let tick = 0;
    const timer = window.setInterval(() => {
      tick += 1;
      setBakuClock(
        new Date().toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
      if (tick % 6 === 0) {
        setLiveVisitors((prev) => {
          const delta = Math.random() > 0.45 ? 1 : -1;
          return Math.max(2, Math.min(8, prev + delta));
        });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const ordersCount = data?.sales.active_orders ?? 0;
  const pendingOrders = data?.sales.pending_orders ?? 2;
  const totalSales = data?.sales.gross_revenue ?? 0;
  const grossProfit = data?.sales.gross_profit ?? 0;
  const sessionsCount = Math.max(ordersCount * 26, 78);
  const conversionRate =
    sessionsCount > 0 ? ((ordersCount / sessionsCount) * 100).toFixed(2) : "2.56";

  const handleAskAi = (e?: FormEvent, customPrompt?: string) => {
    e?.preventDefault();
    const text = (customPrompt ?? prompt).trim();
    if (!text) return;
    setPrompt("");
    setAiReply(null);
    window.dispatchEvent(
      new CustomEvent("vendora:ai-chat", { detail: { message: text } })
    );
  };

  return (
    <ErpShell hideHeader hideFloatingDock fullBleed>
      <div className="vendora-notebook-grid relative flex min-h-full w-full flex-1 flex-col justify-between overflow-hidden bg-card px-6 py-4 md:px-10 md:py-6">
        {/* Top-Right Horological 3D Continental Globe with smooth radial edge mask (zero clipping) */}
        <div className="globe-soft-mask pointer-events-auto absolute -right-24 -top-20 z-0 h-144 w-144 opacity-85">
          <LiveGlobe3D variant="watermark" className="h-full w-full" />
        </div>

        {/* 1. Precision Horological Top Telemetry Bar */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-3.5">
          {/* Left: Period + Chronometer Timepiece Pill */}
          <div className="flex items-center gap-3">
            <div className="body-sm font-medium-p flex items-center gap-1.5 text-muted-foreground">
              <span>Last 30 days</span>
              <span>·</span>
              <span>All channels</span>
            </div>
            <span className="body-xs font-medium-p hidden items-center gap-1.5 rounded-full border border-border bg-muted/70 px-2.5 py-0.5 font-mono text-muted-foreground sm:inline-flex">
              <Clock className="h-3 w-3 text-foreground" />
              <span className="tabular-nums text-foreground">{bakuClock}</span>
              <span>AZT</span>
            </span>
          </div>

          {/* Center: Precision Tabular KPI Gauges */}
          <div className="flex flex-wrap items-center gap-6 md:gap-12">
            <div className="group">
              <p className="body-xs tracking-wide text-muted-foreground">Sessions</p>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="body-md font-semibold-p tabular-nums text-foreground">
                  {sessionsCount}
                </span>
                <TrendingUp className="h-3 w-3 text-muted-foreground" />
                <span className="body-xs font-mono tabular-nums text-muted-foreground">
                  +14.2%
                </span>
              </div>
            </div>

            <div className="h-6 w-px bg-border/70" />

            <div>
              <p className="body-xs tracking-wide text-muted-foreground">Total sales</p>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="body-md font-semibold-p tabular-nums text-foreground">
                  {totalSales.toFixed(2)} AZN
                </span>
                <span className="body-xs font-mono tabular-nums text-muted-foreground">
                  {grossProfit > 0 ? `+${grossProfit.toFixed(0)} net` : "—"}
                </span>
              </div>
            </div>

            <div className="h-6 w-px bg-border/70" />

            <div>
              <p className="body-xs tracking-wide text-muted-foreground">Orders</p>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="body-md font-semibold-p tabular-nums text-foreground">
                  {ordersCount}
                </span>
                <span className="body-xs font-mono tabular-nums text-muted-foreground">
                  +12.0%
                </span>
              </div>
            </div>

            <div className="h-6 w-px bg-border/70" />

            <div>
              <p className="body-xs tracking-wide text-muted-foreground">Conversion rate</p>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="body-md font-semibold-p tabular-nums text-foreground">
                  {conversionRate}%
                </span>
                <span className="body-xs font-semibold-p inline-flex items-center font-mono tabular-nums text-success-subtle-foreground">
                  <ArrowUpRight className="h-3 w-3" />
                  +338%
                </span>
              </div>
            </div>
          </div>

          {/* Right: Live Visitor Telemetry Inspector */}
          <div className="relative">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setVisitorInspectorOpen((v) => !v)}
              className="body-sm font-medium-p flex items-center gap-2 rounded-full border border-border bg-card/90 px-3 shadow-xs backdrop-blur-xs hover:bg-accent"
            >
              <span className="text-muted-foreground">Live visitors</span>
              <span className="font-semibold-p font-mono text-foreground tabular-nums">
                {liveVisitors}
              </span>
              <span className="relative flex h-2.5 w-2.5 items-center justify-center">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
              </span>
            </Button>

            {visitorInspectorOpen && (
              <div className="polaris-popover-shadow absolute right-0 top-10 z-50 w-84 rounded-xl border border-border bg-card p-3.5 text-left">
                <div className="mb-2.5 flex items-center justify-between border-b border-border pb-2">
                  <div className="flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5 text-success-subtle-foreground" />
                    <span className="heading-xs">Active Storefront Telemetry</span>
                  </div>
                  <Badge tone="success" progress="complete">
                    {liveVisitors} active
                  </Badge>
                </div>

                <div className="space-y-1.5">
                  {LIVE_SESSIONS.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/50 px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <p className="body-xs font-semibold-p flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 text-info-subtle-foreground" />
                          {s.city}
                        </p>
                        <p className="body-xs truncate font-mono text-muted-foreground">
                          {s.page}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <Badge tone="info">{s.status}</Badge>
                        <p className="body-xs mt-0.5 font-mono tabular-nums text-muted-foreground">
                          {s.age}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-border pt-2">
                  <span className="body-xs font-mono tabular-nums text-muted-foreground">
                    SYNC {bakuClock}
                  </span>
                  <Link
                    href="/analytics?view=live"
                    className="body-xs font-semibold-p flex items-center gap-1 text-link hover:underline"
                  >
                    <Globe className="h-3 w-3" />
                    <span>Full 3D Globe →</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 2. Center Greeting & Precision AI Command Console */}
        <div className="relative z-10 mx-auto my-auto w-full max-w-2xl py-6 text-center">
          <h1 className="heading-xl tracking-tight text-foreground">
            Hey there!
            <br />
            Let&apos;s continue growing your business.
          </h1>

          {/* Central AI Prompt Card */}
          <form
            onSubmit={handleAskAi}
            className="polaris-popover-shadow mt-6 overflow-hidden rounded-2xl border border-border bg-card/95 p-4 text-left backdrop-blur-md transition focus-within:border-ring"
          >
            <Textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleAskAi();
                }
              }}
              placeholder="Work with Vendora AI"
              className="body-md min-h-11 resize-none border-0 bg-transparent px-2 py-1.5 shadow-none focus:outline-none"
            />

            <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-2.5">
              <div className="flex items-center gap-2.5">
                <span className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center">
                  <span
                    className={`vendora-bot-ring pointer-events-none absolute inset-0 rounded-full border border-dashed ${
                      aiLoading ? "border-success" : "border-border-tertiary/60"
                    }`}
                  />
                  <img
                    src="/vendora-ai-avatar.jpg"
                    alt="Vendora AI"
                    className="vendora-bot-alive h-7 w-7 cursor-pointer rounded-full border border-border object-cover shadow-2xs"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5 items-center justify-center">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success ring-1 ring-card" />
                  </span>
                </span>
                <span className="body-xs font-medium-p text-muted-foreground">
                  Vendora AI · Live Store Context
                </span>
              </div>

              <div className="flex items-center gap-1 text-muted-foreground">
                <Button
                  type="button"
                  size="slim"
                  variant="ghost"
                  onClick={() =>
                    handleAskAi(
                      undefined,
                      "Summarize my recent store orders, revenue, and low stock items."
                    )
                  }
                  className="body-xs gap-1 rounded-full px-2.5"
                >
                  <History className="h-3.5 w-3.5" />
                  <span>Recents</span>
                </Button>
                <span className="text-border">|</span>
                <Button
                  type="button"
                  size="slim"
                  variant="ghost"
                  onClick={() => setAiReply(null)}
                  title="New prompt"
                >
                  <Plus className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="slim"
                  variant="ghost"
                  onClick={() =>
                    handleAskAi(undefined, "Give me 3 actionable growth tips for my catalog.")
                  }
                  title="Voice / Quick prompt"
                >
                  <Mic className="h-4 w-4" />
                </Button>
                <Button
                  type="submit"
                  size="slim"
                  variant="ghost"
                  disabled={aiLoading}
                  title="Run Vendora AI"
                >
                  {aiLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <AudioLines className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            {aiReply && (
              <div className="body-sm mt-3 rounded-xl border border-border bg-muted p-3 text-foreground">
                <div className="mb-1 flex items-center justify-between">
                  <span className="body-xs font-semibold-p flex items-center gap-1.5">
                    <img
                      src="/vendora-ai-avatar.jpg"
                      alt="Vendora AI"
                      className="h-4 w-4 rounded-full object-cover"
                    />
                    Vendora AI
                  </span>
                  <Button
                    type="button"
                    size="slim"
                    variant="ghost"
                    onClick={() => setAiReply(null)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
                <p className="leading-relaxed">{aiReply}</p>
              </div>
            )}
          </form>

          {/* Action Pill Counters Below Prompt */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              href="/orders"
              className="body-sm font-medium-p inline-flex h-8 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-foreground shadow-2xs transition hover:bg-accent"
            >
              <span>Fulfill orders</span>
              <span className="body-xs font-semibold-p flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 font-mono tabular-nums">
                {pendingOrders}
              </span>
            </Link>

            {(data?.lowStockAlerts.length ?? 0) > 0 && (
              <Link
                href="/inventory"
                className="body-sm font-medium-p inline-flex h-8 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-foreground shadow-2xs transition hover:bg-accent"
              >
                <span>Low stock alerts</span>
                <span className="body-xs font-semibold-p flex h-5 min-w-5 items-center justify-center rounded-full bg-warning-subtle px-1.5 font-mono tabular-nums text-warning-subtle-foreground">
                  {data?.lowStockAlerts.length}
                </span>
              </Link>
            )}
          </div>
        </div>

        {/* 3. Bottom 3 Horological Precision Cards (Full-Width) */}
        <div className="relative z-10 grid w-full gap-5 md:grid-cols-3">
          {/* Card 1: Video / Tutorial Card with Live Studio Telemetry Preview */}
          <Card className="group overflow-hidden p-3 transition hover:border-ring">
            <div className="relative flex h-44 flex-col justify-between overflow-hidden rounded-lg border border-sidebar-border bg-sidebar p-4 text-sidebar-foreground">
              <div className="flex items-center justify-between">
                <span className="body-xs font-mono uppercase tracking-wider text-sidebar-muted">
                  CH-01 · WMS Masterclass
                </span>
                <span className="body-xs font-mono tabular-nums text-success">
                  03:24 HD
                </span>
              </div>

              <div className="my-auto flex items-center justify-center">
                <Link
                  href="/products"
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-sidebar-border bg-card text-foreground shadow-md transition group-hover:scale-105"
                >
                  <Play className="ml-0.5 h-4 w-4 fill-current" />
                </Link>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between font-mono text-sidebar-muted">
                  <span className="body-xs">Multi-Warehouse &amp; B2B Tiers</span>
                  <span className="body-xs tabular-nums">68%</span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-sidebar-accent">
                  <div className="h-full w-2/3 rounded-full bg-success" />
                </div>
              </div>
            </div>
            <div className="mt-3 px-1 pb-1">
              <Link href="/products" className="heading-sm hover:underline">
                Learn the dropshipping &amp; ERP basics
              </Link>
              <p className="body-xs mt-1 text-muted-foreground">
                Set up multi-warehouse stock, B2B tiers, and automated order routing.
              </p>
            </div>
          </Card>

          {/* Card 2: Improve your conversion rate (Precision Funnel Telemetry) */}
          <Card className="group overflow-hidden p-3 transition hover:border-ring">
            <div className="relative flex h-44 flex-col justify-between overflow-hidden rounded-lg border border-border bg-warning-subtle/70 p-4 text-warning-subtle-foreground">
              <div className="flex items-center justify-between">
                <span className="body-xs font-semibold-p inline-flex items-center gap-1.5 rounded-full bg-sidebar px-2.5 py-0.5 text-sidebar-foreground">
                  <CheckCircle2 className="h-3 w-3 text-success" />
                  0 tasks completed
                </span>
                <span className="body-xs font-mono font-semibold-p tabular-nums">
                  CVR {conversionRate}%
                </span>
              </div>

              <div className="my-auto flex items-center justify-center gap-5">
                <div className="flex flex-col items-center gap-1">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-2xs">
                    <ShoppingCart className="h-5 w-5" strokeWidth={1.75} />
                  </div>
                  <span className="body-xs font-mono tabular-nums">18.4% Cart</span>
                </div>

                <div className="h-px w-12 border-b border-dashed border-warning-subtle-foreground/60" />

                <div className="flex flex-col items-center gap-1">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-warning text-warning-foreground shadow-2xs">
                    <MousePointerClick className="h-5 w-5" strokeWidth={1.75} />
                  </div>
                  <span className="body-xs font-mono tabular-nums">{conversionRate}% Paid</span>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-warning-subtle-foreground/15 pt-2 font-mono">
                <span className="body-xs">10 Storefront Themes Ready</span>
                <span className="body-xs font-semibold-p">A/B 50:50</span>
              </div>
            </div>
            <div className="mt-3 px-1 pb-1">
              <Link href="/online-store" className="heading-sm hover:underline">
                Improve your conversion rate
              </Link>
              <p className="body-xs mt-1 text-muted-foreground">
                Customize your storefront theme and run 50/50 A/B checkout experiments.
              </p>
            </div>
          </Card>

          {/* Card 3: Review shipping rates (Logistics & Zone Matrix) */}
          {showShippingCard && (
            <Card className="group relative overflow-hidden p-3 transition hover:border-ring">
              <div className="relative flex h-44 flex-col justify-between overflow-hidden rounded-lg border border-border bg-muted/60 p-4">
                <div className="flex items-center justify-between">
                  <span className="body-xs font-mono uppercase tracking-wider text-muted-foreground">
                    ZONE-AZ · Freight Matrix
                  </span>
                  <Button
                    type="button"
                    size="slim"
                    variant="ghost"
                    onClick={() => setShowShippingCard(false)}
                    className="h-6 w-6 rounded-full bg-card p-0 text-muted-foreground shadow-2xs hover:text-foreground"
                    title="Dismiss"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>

                <div className="my-auto flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 shadow-2xs">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                      <Package className="h-5 w-5 text-foreground" strokeWidth={1.75} />
                    </div>
                    <div>
                      <p className="body-sm font-semibold-p">Baku &amp; Absheron Express</p>
                      <p className="body-xs font-mono text-muted-foreground">
                        Same-day · 0.00 – 5.00 AZN
                      </p>
                    </div>
                  </div>
                  <Badge tone="success">Active</Badge>
                </div>

                <div className="flex items-center justify-between font-mono text-muted-foreground">
                  <span className="body-xs">2 Warehouses Synced</span>
                  <span className="body-xs text-foreground">AZN / USD</span>
                </div>
              </div>
              <div className="mt-3 px-1 pb-1">
                <Link href="/settings" className="heading-sm hover:underline">
                  Review shipping rates
                </Link>
                <p className="body-xs mt-1 text-muted-foreground">
                  Verify regional delivery zones, courier manifests, and B2B freight rules.
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>
    </ErpShell>
  );
}
