"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Database,
  ExternalLink,
  FileCode2,
  Globe,
  History,
  Lock,
  MapPin,
  Receipt,
  Search,
  Settings,
  Shield,
  Store,
  Truck,
  Users,
} from "lucide-react";
import { ErpShell } from "@/components/erp-shell";
import {
  Badge,
  Button,
  Card,
  ColorPickerInput,
  ContextualSaveBar,
  Input,
  Select,
  Toast,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";

interface TenantDetails {
  id: string;
  name: string;
  slug: string;
  currency: string;
  theme_config: {
    primaryColor?: string;
    accentColor?: string;
    radius?: string;
    heroTitle?: string;
    heroSubtitle?: string;
    whatsappPhone?: string;
  };
}

const SETTINGS_SECTIONS = [
  { id: "general", label: "General", icon: Store },
  { id: "plan", label: "Plan & Billing", icon: Receipt },
  { id: "users", label: "Users & permissions", icon: Users },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "checkout", label: "Checkout", icon: Lock },
  { id: "shipping", label: "Shipping & delivery", icon: Truck },
  { id: "taxes", label: "Taxes & duties", icon: Shield },
  { id: "locations", label: "Locations (WMS)", icon: MapPin },
  { id: "domains", label: "Domains", icon: Globe },
  { id: "notifications", label: "Notifications & Webhooks", icon: Bell },
  { id: "metafields", label: "Custom data (Metafields)", icon: Database },
  { id: "policies", label: "Policies & Languages", icon: FileCode2 },
  { id: "activity", label: "Store activity log", icon: History },
];

export default function SettingsPage() {
  const [activeSection, setActiveSection] = useState("general");
  const [settingsSearch, setSettingsSearch] = useState("");
  const [tenant, setTenant] = useState<TenantDetails | null>(null);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("AZN");
  const [primaryColor, setPrimaryColor] = useState("");
  const [accentColor, setAccentColor] = useState("");
  const [radius, setRadius] = useState("0.5rem");
  const [heroTitle, setHeroTitle] = useState("");
  const [heroSubtitle, setHeroSubtitle] = useState("");
  const [whatsappPhone, setWhatsappPhone] = useState("");

  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadTenant = () => {
    apiFetch<TenantDetails>("/tenants/current")
      .then((t) => {
        setTenant(t);
        setName(t.name);
        setCurrency(t.currency);
        setPrimaryColor(t.theme_config?.primaryColor ?? "");
        setAccentColor(t.theme_config?.accentColor ?? "");
        setRadius(t.theme_config?.radius ?? "0.5rem");
        setHeroTitle(t.theme_config?.heroTitle ?? "");
        setHeroSubtitle(t.theme_config?.heroSubtitle ?? "");
        setWhatsappPhone(t.theme_config?.whatsappPhone ?? "");
        setDirty(false);
      })
      .catch(console.error);
  };

  useEffect(() => {
    loadTenant();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiFetch("/tenants/current", {
        method: "PATCH",
        body: JSON.stringify({
          name,
          currency,
          themeConfig: {
            primaryColor,
            accentColor,
            radius,
            heroTitle: heroTitle || null,
            heroSubtitle: heroSubtitle || null,
            whatsappPhone: whatsappPhone || null,
          },
        }),
      });
      setDirty(false);
      setToast("Settings saved");
    } finally {
      setSaving(false);
    }
  };

  const filteredSections = SETTINGS_SECTIONS.filter((s) =>
    s.label.toLowerCase().includes(settingsSearch.toLowerCase())
  );

  const storeInitials = (tenant?.name ?? "VN")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  // Dedicated 2026 Dark Secondary Settings Drawer (beside auto-collapsed 56px icon rail)
  const secondaryDrawer = (
    <aside className="hidden w-60 shrink-0 flex-col justify-between bg-sidebar px-3 py-3 text-sidebar-foreground md:flex">
      <div className="flex flex-1 flex-col overflow-y-auto">
        <Link
          href="/dashboard"
          className="heading-sm mb-3 flex items-center gap-2 px-1 text-sidebar-foreground hover:opacity-85"
        >
          <ChevronLeft className="h-4 w-4 text-sidebar-muted" />
          <span>Settings</span>
        </Link>

        <div className="mb-3 flex h-8 items-center gap-2 rounded-xl border border-sidebar-border/80 bg-sidebar-accent px-2.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-sidebar-muted" />
          <Input
            value={settingsSearch}
            onChange={(e) => setSettingsSearch(e.target.value)}
            placeholder="Search settings"
            className="body-sm h-6 border-0 bg-transparent p-0 text-sidebar-foreground placeholder:text-sidebar-muted focus:outline-none"
          />
        </div>

        {/* Store Identity Block */}
        <div className="mb-3 flex items-center justify-between rounded-xl px-2 py-1.5">
          <div className="min-w-0">
            <p className="body-sm font-semibold-p truncate text-sidebar-foreground">
              {tenant?.name ?? "Vendora Store"}
            </p>
            <p className="body-xs truncate font-mono text-sidebar-muted">
              {tenant ? `${tenant.slug}.vendora.az` : "..."}
            </p>
          </div>
          <span className="body-xs font-semibold-p flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-success text-success-foreground">
            {storeInitials}
          </span>
        </div>

        <nav className="space-y-0.5">
          {filteredSections.map((s) => {
            const IconComp = s.icon;
            const active = activeSection === s.id;
            return (
              <Button
                key={s.id}
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setActiveSection(s.id)}
                className={`body-sm h-8 w-full justify-start rounded-xl px-2.5 ${
                  active
                    ? "sidebar-active-pill font-semibold-p text-sidebar-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent-hover hover:text-sidebar-foreground"
                }`}
              >
                <IconComp className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                <span className="truncate">{s.label}</span>
              </Button>
            );
          })}
        </nav>
      </div>

      {/* Sticky User Profile Footer */}
      <div className="mt-2 flex items-center gap-2.5 border-t border-sidebar-border/60 pt-3">
        <span className="body-xs font-semibold-p flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success text-success-foreground">
          VA
        </span>
        <div className="min-w-0">
          <p className="body-xs font-semibold-p truncate text-sidebar-foreground">
            Vendora Admin
          </p>
          <p className="body-xs truncate text-sidebar-muted">owner@vendora.az</p>
        </div>
      </div>
    </aside>
  );

  return (
    <ErpShell hideHeader forceIconRail secondarySidebar={secondaryDrawer}>
      <div className="mx-auto w-full max-w-2xl py-2">
        <ContextualSaveBar
          dirty={dirty}
          saving={saving}
          onDiscard={loadTenant}
          onSave={handleSave}
        />

        {/* Centered 2026 Store Header + Seller Health Pill */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="heading-xs flex h-8 w-8 items-center justify-center rounded-lg bg-warning text-warning-foreground">
              {storeInitials}
            </span>
            <h1 className="heading-xl text-foreground">
              {tenant?.name ?? "Vendora Store"}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="neutral" progress="complete">
              Verified merchant health
            </Badge>
            {tenant && (
              <Link href={`/s/${tenant.slug}`} target="_blank">
                <Button size="sm" variant="outline">
                  <span>View store</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Grouped Checklist Card */}
        <Card className="mb-6 overflow-hidden">
          <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-3">
            <span className="body-sm font-medium-p flex items-center gap-2 text-foreground">
              <Lock className="h-3.5 w-3.5 text-muted-foreground" />
              2 steps to complete Vendora ERP merchant verification
            </span>
            <span className="body-xs font-medium-p text-muted-foreground">View benefits</span>
          </div>
          <div className="divide-y divide-border">
            <div className="flex items-center justify-between px-4 py-3 hover:bg-muted/30">
              <span className="body-md">Verify business entity &amp; tax ID (VOEN)</span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="flex items-center justify-between px-4 py-3 hover:bg-muted/30">
              <span className="body-md">Connect warehouse dispatch courier</span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </div>
          </div>
        </Card>

        {activeSection === "general" && (
          <Card className="p-5">
            <h2 className="heading-sm mb-4">
              Store details &amp; Dynamic Storefront Theme
            </h2>
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="body-sm font-medium-p">Store name</label>
                  <Input
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setDirty(true);
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="body-sm font-medium-p">Default currency</label>
                  <Select
                    value={currency}
                    onChange={(e) => {
                      setCurrency(e.target.value);
                      setDirty(true);
                    }}
                  >
                    <option value="AZN">AZN — Azerbaijani Manat</option>
                    <option value="USD">USD — US Dollar</option>
                    <option value="EUR">EUR — Euro</option>
                    <option value="TRY">TRY — Turkish Lira</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="body-sm font-medium-p">Primary brand color</label>
                  <div className="flex items-center gap-2">
                    <ColorPickerInput
                      value={primaryColor}
                      onChange={(e) => {
                        setPrimaryColor(e.target.value);
                        setDirty(true);
                      }}
                      className="w-12"
                    />
                    <Input
                      value={primaryColor}
                      onChange={(e) => {
                        setPrimaryColor(e.target.value);
                        setDirty(true);
                      }}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="body-sm font-medium-p">Accent color</label>
                  <div className="flex items-center gap-2">
                    <ColorPickerInput
                      value={accentColor}
                      onChange={(e) => {
                        setAccentColor(e.target.value);
                        setDirty(true);
                      }}
                      className="w-12"
                    />
                    <Input
                      value={accentColor}
                      onChange={(e) => {
                        setAccentColor(e.target.value);
                        setDirty(true);
                      }}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="body-sm font-medium-p">Corner radius</label>
                  <Select
                    value={radius}
                    onChange={(e) => {
                      setRadius(e.target.value);
                      setDirty(true);
                    }}
                  >
                    <option value="0rem">Sharp (0px)</option>
                    <option value="0.375rem">Subtle (6px)</option>
                    <option value="0.5rem">Default (8px)</option>
                    <option value="0.75rem">Rounded (12px)</option>
                    <option value="1rem">Soft (16px)</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="body-sm font-medium-p">Storefront Hero Headline</label>
                <Input
                  value={heroTitle}
                  onChange={(e) => {
                    setHeroTitle(e.target.value);
                    setDirty(true);
                  }}
                />
              </div>
              <div className="space-y-1">
                <label className="body-sm font-medium-p">Storefront Hero Subtitle</label>
                <Input
                  value={heroSubtitle}
                  onChange={(e) => {
                    setHeroSubtitle(e.target.value);
                    setDirty(true);
                  }}
                />
              </div>
              <div className="space-y-1">
                <label className="body-sm font-medium-p">WhatsApp Order Bridge Phone</label>
                <Input
                  value={whatsappPhone}
                  onChange={(e) => {
                    setWhatsappPhone(e.target.value);
                    setDirty(true);
                  }}
                  placeholder="+994501112233"
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={handleSave} disabled={saving}>
                  {saving ? "Saving..." : "Save changes"}
                </Button>
              </div>
            </div>
          </Card>
        )}

        {activeSection !== "general" && (
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                <h2 className="heading-sm capitalize">
                  {activeSection} Configuration
                </h2>
              </div>
              <Badge tone="success">Configured</Badge>
            </div>
            <p className="body-sm mt-2 text-muted-foreground">
              Active for tenant{" "}
              <span className="font-semibold-p font-mono">{tenant?.slug}</span> with Asia/Baku timezone and strict PostgreSQL multi-tenant isolation.
            </p>
          </Card>
        )}
      </div>

      <Toast message={toast} onClose={() => setToast(null)} />
    </ErpShell>
  );
}
