"use client";

import { useState } from "react";
import { GitFork, Globe, Plus, Truck, X } from "lucide-react";
import { ErpShell } from "@/components/erp-shell";
import { Badge, Button, Card, IndexTable, Toast } from "@/components/ui/primitives";

const INITIAL_MARKETS = [
  {
    id: "mkt-az",
    name: "Azerbaijan",
    regions: "Baku, Sumqayit, Ganja + all regions",
    currency: "AZN (₼)",
    priceAdjustment: "Base price (0%)",
    languages: "Azerbaijani (az), Russian (ru)",
    duties: "Tax inclusive",
    status: "Active",
  },
  {
    id: "mkt-int",
    name: "International & GCC Export (B2B)",
    regions: "Turkey, Georgia, UAE",
    currency: "USD ($)",
    priceAdjustment: "+12% export handling",
    languages: "English (en), Turkish (tr)",
    duties: "Calculated at checkout",
    status: "Active",
  },
];

const INITIAL_SUGGESTIONS = [
  { id: "sug-1", label: "Create Turkey & Caucasus Export Market", currency: "TRY (₺)" },
  { id: "sug-2", label: "Create European Union B2B Market", currency: "EUR (€)" },
];

export default function MarketsPage() {
  const [markets, setMarkets] = useState(INITIAL_MARKETS);
  const [suggestions, setSuggestions] = useState(INITIAL_SUGGESTIONS);
  const [toast, setToast] = useState<string | null>(null);

  const acceptSuggestion = (sug: (typeof INITIAL_SUGGESTIONS)[number]) => {
    setMarkets((prev) => [
      ...prev,
      {
        id: `mkt-${Date.now()}`,
        name: sug.label.replace("Create ", ""),
        regions: "Cross-border zone",
        currency: sug.currency,
        priceAdjustment: "Base price (0%)",
        languages: "English (en)",
        duties: "Duties at checkout",
        status: "Active",
      },
    ]);
    setSuggestions((prev) => prev.filter((s) => s.id !== sug.id));
    setToast(`${sug.label.replace("Create ", "")} created`);
  };

  return (
    <ErpShell
      title="Markets"
      actions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setToast("Market graph view active")}>
            <GitFork className="h-3.5 w-3.5" />
            <span>Graph view</span>
          </Button>
          <Button size="sm" onClick={() => setToast("New regional market wizard opened")}>
            <Plus className="h-3.5 w-3.5" />
            <span>Create market</span>
          </Button>
        </div>
      }
    >
      <IndexTable
        columns={[
          {
            key: "name",
            header: "Market",
            render: (m) => (
              <div className="flex items-center gap-2.5">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="font-semibold-p">{m.name}</p>
                  <p className="body-xs text-muted-foreground">{m.regions}</p>
                </div>
              </div>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (m) => <Badge tone="success">{m.status}</Badge>,
          },
          { key: "curr", header: "Currency", render: (m) => <span className="font-semibold-p">{m.currency}</span> },
          { key: "adj", header: "Price adjustment", render: (m) => m.priceAdjustment },
          {
            key: "custom",
            header: "Customizations",
            render: () => <Truck className="h-4 w-4 text-muted-foreground" />,
          },
        ]}
        rows={markets}
      />

      {/* Lavender-tinted Vendora AI Market Suggestions (exact 2026 Markets pattern) */}
      {suggestions.length > 0 && (
        <Card className="mt-3 overflow-hidden border-magic/20 bg-magic-subtle/60">
          <div className="divide-y divide-magic/15">
            {suggestions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between px-4 py-2.5 text-magic-subtle-foreground"
              >
                <div className="flex items-center gap-2.5">
                  <img
                    src="/vendora-ai-avatar.jpg"
                    alt="Vendora AI"
                    className="h-5 w-5 rounded-full object-cover"
                  />
                  <span className="body-sm font-medium-p">{s.label}</span>
                  <Button
                    size="slim"
                    variant="ghost"
                    onClick={() => acceptSuggestion(s)}
                    className="h-6 w-6 rounded-full bg-magic/15 p-0 text-magic-subtle-foreground hover:bg-magic/25"
                    title="Add market"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <Button
                  size="slim"
                  variant="ghost"
                  onClick={() => setSuggestions((prev) => prev.filter((item) => item.id !== s.id))}
                  className="h-6 w-6 p-0 text-magic-subtle-foreground"
                  title="Dismiss"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Toast message={toast} onClose={() => setToast(null)} />
    </ErpShell>
  );
}
