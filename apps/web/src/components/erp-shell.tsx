"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import gsap from "gsap";
import {
  AudioLines,
  BarChart3,
  Bell,
  Bot,
  Check,
  ChevronRight,
  CreditCard,
  Eye,
  FileText,
  Globe,
  Grid,
  Home,
  Landmark,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Package,
  PanelLeft,
  PanelRight,
  Percent,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Sun,
  Tag,
  Terminal,
  Users,
  X,
} from "lucide-react";
import { Button, Input, Kbd } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import {
  clearSession,
  getSession,
  setActiveTenant,
  type StoredSession,
} from "@/lib/session";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  subItems?: Array<{ href: string; label: string }>;
}

const primaryNav: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: Home },
  {
    href: "/orders",
    label: "Orders",
    icon: ShoppingBag,
    subItems: [
      { href: "/orders?view=drafts", label: "Drafts" },
      { href: "/orders?view=shipping_labels", label: "Shipping labels" },
      { href: "/orders?view=abandoned", label: "Abandoned checkouts" },
    ],
  },
  {
    href: "/products",
    label: "Products",
    icon: Tag,
    subItems: [
      { href: "/products?view=collections", label: "Collections" },
      { href: "/inventory", label: "Inventory (WMS)" },
      { href: "/purchasing", label: "Purchase orders" },
      { href: "/inventory?tab=transfers", label: "Transfers" },
      { href: "/products?view=gift_cards", label: "Gift cards" },
    ],
  },
  {
    href: "/customers",
    label: "Customers",
    icon: Users,
    subItems: [
      { href: "/customers?view=segments", label: "Segments" },
      { href: "/customers?view=companies", label: "Companies (B2B)" },
    ],
  },
  {
    href: "/marketing",
    label: "Growth",
    icon: Megaphone,
    subItems: [
      { href: "/marketing?view=campaigns", label: "Campaigns" },
      { href: "/marketing?view=automations", label: "Automations" },
    ],
  },
  {
    href: "/discounts",
    label: "Discounts",
    icon: Percent,
  },
  {
    href: "/content",
    label: "Content",
    icon: FileText,
    subItems: [
      { href: "/content?view=metaobjects", label: "Metaobjects" },
      { href: "/content?view=files", label: "Files" },
      { href: "/content?view=menus", label: "Menus" },
      { href: "/content?view=blogs", label: "Blog posts" },
    ],
  },
  {
    href: "/markets",
    label: "Markets",
    icon: Globe,
  },
  {
    href: "/finance",
    label: "Finance",
    icon: Landmark,
    subItems: [
      { href: "/finance?view=payouts", label: "Payouts" },
      { href: "/finance?view=bills", label: "Supplier bills" },
    ],
  },
  {
    href: "/analytics",
    label: "Analytics",
    icon: BarChart3,
    subItems: [
      { href: "/analytics?view=reports", label: "Reports" },
      { href: "/analytics?view=live", label: "Live View" },
    ],
  },
];

const commandItems = [
  { href: "/dashboard", title: "Home", desc: "Dashboard & AI Command Center", section: "Core", icon: Home },
  { href: "/orders", title: "Orders", desc: "All orders, drafts, abandoned checkouts", section: "Core", icon: ShoppingBag },
  { href: "/products", title: "Products", desc: "Catalog, collections, gift cards", section: "Core", icon: Tag },
  { href: "/customers", title: "Customers", desc: "Profiles, segments, B2B companies", section: "Core", icon: Users },
  { href: "/marketing", title: "Growth", desc: "Campaigns, attribution, automations", section: "Core", icon: Megaphone },
  { href: "/discounts", title: "Discounts", desc: "Promo codes & volume offers", section: "Core", icon: Percent },
  { href: "/content", title: "Content", desc: "Metaobjects, files, menus, blogs", section: "Core", icon: FileText },
  { href: "/markets", title: "Markets", desc: "Regions, currencies, domain routing", section: "Core", icon: Globe },
  { href: "/finance", title: "Finance", desc: "Balance, payouts, supplier bills", section: "Core", icon: Landmark },
  { href: "/analytics", title: "Analytics", desc: "Overview, VendoraQL reports, Live View", section: "Core", icon: BarChart3 },
  { href: "/inventory", title: "Inventory (WMS)", desc: "Multi-location stock balances & ledger", section: "Operations", icon: Package },
  { href: "/purchasing", title: "Purchase Orders", desc: "Suppliers, goods receipt & WAC cost", section: "Operations", icon: Package },
  { href: "/online-store", title: "Online Store", desc: "10 themes, visual editor & A/B rollouts", section: "Sales channels", icon: Store },
  { href: "/pos", title: "Point of Sale", desc: "Retail registers & staff PINs", section: "Sales channels", icon: CreditCard },
  { href: "/apps", title: "Apps", desc: "Installed ERP modules & integrations", section: "System", icon: Grid },
  { href: "/settings", title: "Settings", desc: "Store details, billing, roles & domains", section: "System", icon: Settings },
];

let lastActiveParentHref: string | null = null;

export function ErpShell({
  title,
  subtitle,
  badge,
  backHref,
  actions,
  hideHeader = false,
  hideFloatingDock = false,
  fullBleed = false,
  forceIconRail = false,
  secondarySidebar,
  children,
}: {
  title?: string;
  subtitle?: string;
  badge?: ReactNode;
  backHref?: string;
  actions?: ReactNode;
  hideHeader?: boolean;
  hideFloatingDock?: boolean;
  fullBleed?: boolean;
  forceIconRail?: boolean;
  secondarySidebar?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const mainContentRef = useRef<HTMLDivElement>(null);
  const activeSubmenuRef = useRef<HTMLDivElement>(null);
  const [session, setSession] = useState<StoredSession | null>(null);
  const [ready, setReady] = useState(false);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [storeMenuOpen, setStoreMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(2);
  const [pendingOrdersCount, setPendingOrdersCount] = useState<number>(0);

  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");

  const [dockExpanded, setDockExpanded] = useState(false);
  const [sidePanelOpen, setSidePanelOpen] = useState(false);
  const [assistantInput, setAssistantInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const [messages, setMessages] = useState<
    Array<{ role: "assistant" | "user"; content: string }>
  >([
    {
      role: "assistant",
      content:
        "Salam. Mən Vendora AI. Canlı satış, mənfəət, anbar qalığı və kritik stoklar barədə istənilən sualı soruşa bilərsiniz.",
    },
  ]);

  useEffect(() => {
    const s = getSession();
    if (!s) {
      router.replace("/login");
      return;
    }
    setSession(s);
    const savedCollapse = window.localStorage.getItem("vendora_sidebar_collapsed");
    if (savedCollapse === "true") setCollapsed(true);
    const savedTheme = window.localStorage.getItem("vendora_theme");
    if (savedTheme === "dark") {
      setDarkMode(true);
      document.documentElement.setAttribute("data-theme", "dark");
    }
    setReady(true);

    apiFetch<{ sales: { pending_orders: number } }>("/analytics/overview")
      .then((res) => setPendingOrdersCount(res.sales.pending_orders ?? 0))
      .catch(() => {});
  }, [router]);

  useEffect(() => {
    if (!ready || !mainContentRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        mainContentRef.current,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.25, ease: "power2.out" }
      );
    }, mainContentRef);
    return () => ctx.revert();
  }, [pathname, ready]);

  const currentParentHref =
    pathname === "/inventory" || pathname === "/purchasing"
      ? "/products"
      : pathname;

  useEffect(() => {
    if (!ready) return;
    const el = activeSubmenuRef.current;
    const changedParent = lastActiveParentHref !== currentParentHref;
    lastActiveParentHref = currentParentHref;

    if (!el || !changedParent) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      const items = el.querySelectorAll("a");
      gsap.fromTo(
        el,
        { height: 0, opacity: 0 },
        {
          height: "auto",
          opacity: 1,
          duration: 0.42,
          ease: "power3.out",
          clearProps: "height",
        }
      );
      gsap.fromTo(
        items,
        { opacity: 0, y: -4, x: -4 },
        {
          opacity: 1,
          y: 0,
          x: 0,
          duration: 0.34,
          delay: 0.05,
          stagger: 0.055,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    }, el);

    return () => ctx.revert();
  }, [currentParentHref, ready]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setCollapsed((prev) => {
          const next = !prev;
          window.localStorage.setItem("vendora_sidebar_collapsed", String(next));
          return next;
        });
      }
      if (e.key === "Escape") {
        setCmdOpen(false);
        setStoreMenuOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Listen for central Home prompt submissions to smoothly hand off into the Right Side Chat Panel
  useEffect(() => {
    const onExternalPrompt = (e: Event) => {
      const detail = (e as CustomEvent<{ message?: string; openOnly?: boolean }>).detail;
      setSidePanelOpen(true);
      setDockExpanded(false);
      if (detail?.message) {
        const text = detail.message.trim();
        if (!text) return;
        setMessages((prev) => [...prev, { role: "user", content: text }]);
        setAiLoading(true);
        apiFetch<{ reply: string }>("/ai/chat", {
          method: "POST",
          body: JSON.stringify({ message: text, history: [] }),
        })
          .then((res) => {
            setMessages((prev) => [...prev, { role: "assistant", content: res.reply }]);
          })
          .catch((err) => {
            setMessages((prev) => [
              ...prev,
              {
                role: "assistant",
                content: err instanceof Error ? err.message : "AI request failed.",
              },
            ]);
          })
          .finally(() => setAiLoading(false));
      }
    };
    window.addEventListener("vendora:ai-chat", onExternalPrompt);
    return () => window.removeEventListener("vendora:ai-chat", onExternalPrompt);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, aiLoading, sidePanelOpen]);

  if (!ready || !session) {
    return (
      <div className="body-md flex min-h-screen items-center justify-center bg-sidebar text-sidebar-muted">
        Loading workspace...
      </div>
    );
  }

  const activeTenant =
    session.tenants.find((t) => t.tenant_id === session.activeTenantId) ??
    session.tenants[0];

  const storeInitials = (activeTenant?.name ?? "VN")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem("vendora_sidebar_collapsed", String(next));
      return next;
    });
  };

  const toggleTheme = () => {
    setDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.setAttribute("data-theme", "dark");
        window.localStorage.setItem("vendora_theme", "dark");
      } else {
        document.documentElement.removeAttribute("data-theme");
        window.localStorage.setItem("vendora_theme", "light");
      }
      return next;
    });
  };

  const handleTenantSwitch = (tenantId: string) => {
    setActiveTenant(tenantId);
    window.location.reload();
  };

  const handleLogout = () => {
    clearSession();
    router.replace("/login");
  };

  const handleOpenRouterChat = async (raw?: string) => {
    const text = (raw ?? assistantInput).trim();
    if (!text || aiLoading) return;
    setAssistantInput("");
    setDockExpanded(true);
    const nextHistory = [...messages, { role: "user" as const, content: text }];
    setMessages(nextHistory);
    setAiLoading(true);

    try {
      const res = await apiFetch<{ reply: string; model: string }>("/ai/chat", {
        method: "POST",
        body: JSON.stringify({
          message: text,
          history: messages.slice(-8),
        }),
      });
      setMessages((prev) => [...prev, { role: "assistant", content: res.reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: err instanceof Error ? err.message : "AI request failed.",
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const filteredCmds = commandItems.filter((item) => {
    const q = cmdQuery.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.desc.toLowerCase().includes(q) ||
      item.section.toLowerCase().includes(q)
    );
  });

  const groupedCmds = filteredCmds.reduce<Record<string, typeof commandItems>>(
    (acc, item) => {
      if (!acc[item.section]) acc[item.section] = [];
      acc[item.section]!.push(item);
      return acc;
    },
    {}
  );

  const isProductsSection =
    pathname === "/products" || pathname === "/inventory" || pathname === "/purchasing";
  const isCollapsed = forceIconRail || collapsed;

  return (
    <div className="flex h-screen overflow-hidden bg-sidebar">
      {/* Dark Collapsible Sidebar (2026 Obsidian Frame + Floating Canvas) */}
      <aside
        className={cn(
          "z-40 flex shrink-0 flex-col justify-between bg-sidebar text-sidebar-foreground transition-all duration-200",
          isCollapsed ? "w-14 border-r border-sidebar-border/60" : "w-60",
          mobileMenuOpen ? "fixed inset-y-0 left-0 w-60" : "hidden md:flex"
        )}
      >
        <div
          className={cn(
            "flex flex-1 flex-col overflow-y-auto pt-3",
            isCollapsed ? "items-center px-2" : "px-3"
          )}
        >
          {/* Top Row: Vendora Brand Emblem + Collapse Toggle (Ctrl+B) */}
          <div
            className={cn(
              "mb-3 flex w-full items-center",
              isCollapsed ? "flex-col gap-2" : "justify-between px-1"
            )}
          >
            <Link
              href="/dashboard"
              title="Vendora Home"
              className="flex items-center gap-2"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-success text-success-foreground shadow-xs">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 6.5L12 18.5L19 6.5" />
                </svg>
              </div>
              {!isCollapsed && (
                <span className="heading-md tracking-tight text-sidebar-foreground">
                  Vendora
                </span>
              )}
            </Link>
            {!forceIconRail && (
              <Button
                size="slim"
                variant="ghost"
                onClick={toggleCollapse}
                title={isCollapsed ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
                className="h-7 w-7 shrink-0 p-0 text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground"
              >
                <PanelLeft className="h-4 w-4" strokeWidth={1.6} />
              </Button>
            )}
          </div>

          {/* Search Pill */}
          <Button
            variant="ghost"
            onClick={() => setCmdOpen(true)}
            className={cn(
              "body-md mb-3.5 flex h-9 items-center rounded-xl border border-sidebar-border/80 bg-sidebar-accent text-sidebar-muted hover:bg-sidebar-accent-hover hover:text-sidebar-foreground",
              isCollapsed
                ? "w-9 justify-center px-0"
                : "w-full justify-between px-3.5 py-2"
            )}
            title="Search (Ctrl K)"
          >
            <span className="flex items-center gap-2.5">
              <Search className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
              {!isCollapsed && <span>Search</span>}
            </span>
            {!isCollapsed && (
              <Kbd className="bg-sidebar px-2 py-0.5 text-sidebar-muted">Ctrl K</Kbd>
            )}
          </Button>

          {/* Primary Nav */}
          <nav className={cn("w-full space-y-0.5", isCollapsed && "flex flex-col items-center")}>
            {primaryNav.map((item) => {
              const IconComp = item.icon;
              const isParentActive =
                pathname === item.href ||
                (item.href === "/products" && isProductsSection);

              return (
                <div key={item.href} className={cn(isCollapsed ? "w-9" : "w-full")}>
                  <Link
                    href={item.href}
                    title={isCollapsed ? item.label : undefined}
                    className={cn(
                      "body-md flex h-8 items-center rounded-xl transition-all duration-150",
                      isParentActive
                        ? "sidebar-active-pill font-semibold-p text-sidebar-foreground"
                        : "text-sidebar-foreground/85 hover:bg-sidebar-accent-hover hover:text-sidebar-foreground",
                      isCollapsed
                        ? "w-9 justify-center px-0"
                        : "justify-between px-2.5"
                    )}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <IconComp className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!isCollapsed && item.href === "/orders" && pendingOrdersCount > 0 && (
                      <span className="body-xs font-semibold-p flex h-5 min-w-5 items-center justify-center rounded-full bg-sidebar-accent px-1.5 text-sidebar-foreground tabular-nums">
                        {pendingOrdersCount}
                      </span>
                    )}
                  </Link>

                  {!isCollapsed && isParentActive && item.subItems && (
                    <div ref={activeSubmenuRef} className="overflow-hidden">
                      <div className="ml-4 mt-0.5 space-y-0.5 border-l border-sidebar-border pb-1 pl-2.5">
                        {item.subItems.map((sub) => {
                          const subPath = sub.href.split("?")[0];
                          const isSubActive = pathname === subPath && pathname !== item.href;
                          return (
                            <Link
                              key={sub.href}
                              href={sub.href}
                              className={cn(
                                "body-sm block rounded-lg px-2.5 py-1 transition-colors",
                                isSubActive
                                  ? "sidebar-active-pill font-semibold-p text-sidebar-foreground"
                                  : "text-sidebar-muted hover:bg-sidebar-accent-hover hover:text-sidebar-foreground"
                              )}
                            >
                              {sub.label}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Sales channels */}
          {!isCollapsed && (
            <div className="mt-5">
              <Link
                href="/online-store"
                className="body-xs font-medium-p mb-1.5 flex items-center gap-1 px-2.5 text-sidebar-muted hover:text-sidebar-foreground"
              >
                <span>Sales channels</span>
                <ChevronRight className="h-3 w-3" />
              </Link>
              <div className="space-y-0.5">
                <div
                  className={cn(
                    "body-md flex h-8 items-center justify-between rounded-xl px-2.5",
                    pathname === "/online-store"
                      ? "sidebar-active-pill font-semibold-p text-sidebar-foreground"
                      : "text-sidebar-foreground/85 hover:bg-sidebar-accent-hover hover:text-sidebar-foreground"
                  )}
                >
                  <Link href="/online-store" className="flex flex-1 items-center gap-2.5">
                    <Store className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                    <span>Online Store</span>
                  </Link>
                  {activeTenant && (
                    <Link
                      href={`/s/${activeTenant.slug}`}
                      target="_blank"
                      title="Open live storefront"
                      className="rounded-full p-1 text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
                <Link
                  href="/apps"
                  className="body-md flex h-8 items-center gap-2.5 rounded-xl px-2.5 text-sidebar-foreground/85 hover:bg-sidebar-accent-hover hover:text-sidebar-foreground"
                >
                  <Bot className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                  <span>Agentic</span>
                </Link>
                <Link
                  href="/pos"
                  className={cn(
                    "body-md flex h-8 items-center justify-between rounded-xl px-2.5",
                    pathname === "/pos"
                      ? "sidebar-active-pill font-semibold-p text-sidebar-foreground"
                      : "text-sidebar-foreground/85 hover:bg-sidebar-accent-hover hover:text-sidebar-foreground"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <CreditCard className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                    <span>Point of Sale</span>
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full bg-sidebar-muted" />
                </Link>
              </div>
            </div>
          )}

          {/* Apps */}
          {!isCollapsed && (
            <div className="mt-5">
              <Link
                href="/apps"
                className="body-xs font-medium-p mb-1.5 flex items-center gap-1 px-2.5 text-sidebar-muted hover:text-sidebar-foreground"
              >
                <span>Apps</span>
                <ChevronRight className="h-3 w-3" />
              </Link>
              <Link
                href="/apps"
                className={cn(
                  "body-md flex h-8 items-center gap-2.5 rounded-xl px-2.5",
                  pathname === "/apps"
                    ? "sidebar-active-pill font-semibold-p text-sidebar-foreground"
                    : "text-sidebar-foreground/85 hover:bg-sidebar-accent-hover hover:text-sidebar-foreground"
                )}
              >
                <Grid className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                <span>Installed Apps</span>
              </Link>
            </div>
          )}
        </div>

        {/* Bottom Pinned Footer: Settings + Store Avatar & Bell + Ambient Plan Card */}
        <div
          className={cn(
            "relative space-y-1 border-t border-sidebar-border/60 pt-2",
            isCollapsed ? "flex flex-col items-center px-2 pb-3" : "px-3 pb-3"
          )}
        >
          <Link
            href="/settings"
            title="Settings"
            className={cn(
              "body-md flex h-8 items-center gap-2.5 rounded-xl transition",
              pathname === "/settings"
                ? "sidebar-active-pill font-semibold-p text-sidebar-foreground"
                : "text-sidebar-foreground/85 hover:bg-sidebar-accent-hover hover:text-sidebar-foreground",
              isCollapsed ? "w-9 justify-center rounded-full px-0" : "px-2.5"
            )}
          >
            <Settings className="h-4 w-4 shrink-0" strokeWidth={1.6} />
            {!isCollapsed && <span>Settings</span>}
          </Link>

          <div
            className={cn(
              "flex items-center gap-1 pt-0.5",
              isCollapsed ? "justify-center" : "justify-between"
            )}
          >
            <Button
              variant="ghost"
              onClick={() => setStoreMenuOpen((v) => !v)}
              className={cn(
                "flex h-8 items-center gap-2 rounded-xl text-sidebar-foreground hover:bg-sidebar-accent",
                isCollapsed
                  ? "w-9 justify-center px-0"
                  : "min-w-0 flex-1 justify-start px-2"
              )}
              title={activeTenant?.name}
            >
              <span className="body-xs font-semibold-p flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-warning text-warning-foreground">
                {storeInitials}
              </span>
              {!isCollapsed && (
                <span className="body-sm font-semibold-p truncate">
                  {activeTenant?.name}
                </span>
              )}
            </Button>

            {!isCollapsed && (
              <Button
                size="slim"
                variant="ghost"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setUnreadCount(0);
                }}
                className="relative h-8 w-8 rounded-full text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground"
                title="Notifications"
              >
                <Bell className="h-4 w-4" strokeWidth={1.6} />
                {unreadCount > 0 && (
                  <span className="body-xs font-semibold-p absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-destructive-foreground">
                    {unreadCount}
                  </span>
                )}
              </Button>
            )}
          </div>

          {/* Ambient Glow Vendora Plan Footer Card (matches 2026 Admin bottom card) */}
          {!isCollapsed && (
            <div className="sidebar-plan-glow mt-2 rounded-2xl border border-sidebar-border/80 p-3">
              <p className="body-xs font-medium-p text-sidebar-foreground">
                Vendora ERP Pro · Active
              </p>
              <Link href="/settings" className="mt-2 block">
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full rounded-full border-transparent bg-card font-semibold-p text-foreground shadow-xs hover:bg-muted"
                >
                  Manage plan
                </Button>
              </Link>
            </div>
          )}

          {/* Store Switcher Popover */}
          {storeMenuOpen && (
            <div className="polaris-popover-shadow absolute bottom-14 left-3 z-50 w-56 rounded-xl border border-sidebar-border bg-sidebar p-1.5 text-sidebar-foreground">
              <p className="body-xs font-semibold-p px-2.5 py-1 uppercase tracking-wider text-sidebar-muted">
                Stores
              </p>
              {session.tenants.map((t) => (
                <Button
                  key={t.tenant_id}
                  variant="ghost"
                  onClick={() => handleTenantSwitch(t.tenant_id)}
                  className="body-sm flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-sidebar-foreground hover:bg-sidebar-accent"
                >
                  <span className="truncate">{t.name}</span>
                  {t.tenant_id === activeTenant?.tenant_id && (
                    <Check className="h-3.5 w-3.5 text-success" />
                  )}
                </Button>
              ))}
              <div className="my-1 border-t border-sidebar-border" />
              <Link
                href="/register"
                className="body-sm flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sidebar-foreground hover:bg-sidebar-accent"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create new store</span>
              </Link>
              <Button
                variant="ghost"
                onClick={toggleTheme}
                className="body-sm flex w-full items-center justify-start gap-2 rounded-md px-2.5 py-1.5 text-sidebar-foreground hover:bg-sidebar-accent"
              >
                {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span>{darkMode ? "Light theme" : "Dark theme"}</span>
              </Button>
              <Button
                variant="ghost"
                onClick={handleLogout}
                className="body-sm flex w-full items-center justify-start gap-2 rounded-md px-2.5 py-1.5 text-critical-subtle-foreground hover:bg-sidebar-accent"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log out</span>
              </Button>
            </div>
          )}
        </div>
      </aside>

      {/* Optional Dark Secondary Drawer (used in Settings like 2026 Admin) */}
      {secondarySidebar}

      {/* Main Floating Rounded Page Canvas (all 4 corners rounded ~18px inside obsidian frame) */}
      <div className="relative flex min-w-0 flex-1 overflow-hidden bg-background text-foreground md:my-2 md:mr-2 md:rounded-2xl">
        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col overflow-y-auto",
            !hideFloatingDock && "safe-bottom-pad"
          )}
        >
          {/* Mobile Slim Top Header (<md) */}
          <div className="flex h-12 items-center justify-between border-b border-sidebar-border bg-sidebar px-4 text-sidebar-foreground md:hidden">
            <Button
              size="slim"
              variant="ghost"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="text-sidebar-foreground"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="heading-sm">{activeTenant?.name}</span>
            <Button
              size="slim"
              variant="ghost"
              onClick={() => setCmdOpen(true)}
              className="text-sidebar-foreground"
            >
              <Search className="h-4 w-4" />
            </Button>
          </div>

          <main
            ref={mainContentRef}
            className={cn(
              "flex min-h-full w-full flex-1 flex-col",
              fullBleed
                ? "p-0"
                : "px-5 py-5 md:px-8 md:py-6"
            )}
          >
            {!hideHeader && title && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {backHref && (
                    <Link
                      href={backHref}
                      className="body-sm rounded-md border border-border bg-card px-2.5 py-1 text-foreground hover:bg-accent"
                    >
                      ←
                    </Link>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="heading-lg text-foreground">{title}</h1>
                      {badge}
                    </div>
                    {subtitle && (
                      <p className="body-sm mt-0.5 text-muted-foreground">
                        {subtitle}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">{actions}</div>
              </div>
            )}

            {children}
          </main>
        </div>

        {/* Right Side Panel for Vendora AI (Full Interactive Chat Drawer) */}
        {sidePanelOpen && (
          <aside className="flex w-96 shrink-0 flex-col border-l border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center">
                  <span className="vendora-bot-ring pointer-events-none absolute inset-0 rounded-full border border-dashed border-border-tertiary/60" />
                  <img
                    src="/vendora-ai-avatar.jpg"
                    alt="Vendora AI"
                    className="vendora-bot-alive h-6 w-6 rounded-full border border-border object-cover"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-success ring-1 ring-card" />
                </span>
                <div>
                  <p className="heading-xs text-foreground">Vendora AI</p>
                  <p className="body-xs text-muted-foreground">Live Store Context</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  size="slim"
                  variant="ghost"
                  onClick={() =>
                    setMessages([
                      {
                        role: "assistant",
                        content:
                          "Yeni söhbət açıldı. Satış, mənfəət, sifarişlər və anbar barədə soruşa bilərsiniz.",
                      },
                    ])
                  }
                  title="New chat"
                >
                  <Plus className="h-4 w-4" />
                </Button>
                <Button
                  size="slim"
                  variant="ghost"
                  onClick={() => setSidePanelOpen(false)}
                  title="Close chat"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={cn(
                    "body-sm whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 leading-relaxed",
                    m.role === "assistant"
                      ? "border border-border bg-muted/60 text-foreground"
                      : "ml-8 bg-primary text-primary-foreground"
                  )}
                >
                  {m.content}
                </div>
              ))}
              {aiLoading && (
                <div className="body-sm flex items-center gap-2 px-1 text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Vendora AI yazır...</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleOpenRouterChat();
              }}
              className="border-t border-border bg-card p-3"
            >
              <div className="flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1.5 focus-within:border-ring">
                <Input
                  value={assistantInput}
                  onChange={(e) => setAssistantInput(e.target.value)}
                  placeholder="Ask Vendora AI anything..."
                  className="body-sm h-7 flex-1 border-0 bg-transparent px-1 focus:outline-none"
                />
                <Button
                  type="submit"
                  size="slim"
                  variant="primary"
                  disabled={aiLoading || !assistantInput.trim()}
                >
                  <AudioLines className="h-3.5 w-3.5" />
                </Button>
              </div>
            </form>
          </aside>
        )}

        {/* Floating Assistant Pill Dock (hidden on Home where the central Hero AI card lives) */}
        {!hideFloatingDock && (
          <div className="pointer-events-none fixed bottom-4 left-1/2 z-40 w-full max-w-md -translate-x-1/2 px-4">
            {dockExpanded && !sidePanelOpen && (
              <div className="polaris-popover-shadow pointer-events-auto mb-2.5 max-h-72 overflow-y-auto rounded-xl border border-border bg-card p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="body-sm font-semibold-p flex items-center gap-1.5 text-foreground">
                    <img
                      src="/vendora-ai-avatar.jpg"
                      alt="Vendora AI"
                      className="h-5 w-5 rounded-full border border-border object-cover"
                    />
                    Vendora AI
                  </span>
                  <Button size="slim" variant="ghost" onClick={() => setDockExpanded(false)}>
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="space-y-2">
                  {messages.slice(-4).map((m, i) => (
                    <div
                      key={i}
                      className={cn(
                        "body-sm rounded-lg px-3 py-2 leading-relaxed",
                        m.role === "assistant"
                          ? "border border-border bg-muted text-foreground"
                          : "ml-8 bg-primary text-primary-foreground"
                      )}
                    >
                      {m.content}
                    </div>
                  ))}
                  {aiLoading && (
                    <div className="body-sm flex items-center gap-2 px-1 text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Vendora AI thinking...</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleOpenRouterChat();
              }}
              className="polaris-popover-shadow pointer-events-auto flex h-12 items-center gap-2 rounded-full border border-border bg-card px-3.5"
            >
              <span className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center">
                <span className="vendora-bot-ring pointer-events-none absolute inset-0 rounded-full border border-dashed border-border-tertiary/60" />
                <img
                  src="/vendora-ai-avatar.jpg"
                  alt="Vendora AI"
                  className="vendora-bot-alive h-6 w-6 cursor-pointer rounded-full border border-border object-cover"
                />
                <span className="absolute -bottom-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-success ring-1 ring-card" />
              </span>

              <Input
                value={assistantInput}
                onFocus={() => setDockExpanded(true)}
                onChange={(e) => setAssistantInput(e.target.value)}
                placeholder="Work with Vendora AI"
                className="h-7 flex-1 border-0 bg-transparent px-1 focus:outline-none"
              />

              <Button
                type="button"
                size="slim"
                variant="ghost"
                onClick={() =>
                  setMessages([
                    {
                      role: "assistant",
                      content: "New chat started. Ask about your sales, profit, or inventory.",
                    },
                  ])
                }
                title="New chat"
              >
                <Plus className="h-4 w-4" strokeWidth={1.75} />
              </Button>

              <Button
                type="button"
                size="slim"
                variant="ghost"
                onClick={() =>
                  handleOpenRouterChat("Analyze my store's live sales, profit, and stock status.")
                }
                title="Quick live ERP summary"
              >
                <AudioLines className="h-4 w-4" strokeWidth={1.75} />
              </Button>

              <Button
                type="button"
                size="slim"
                variant="ghost"
                onClick={() => {
                  setSidePanelOpen((v) => !v);
                  setDockExpanded(false);
                }}
                title="Toggle side panel"
              >
                <PanelRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </form>
          </div>
        )}
      </div>

      {/* Notifications Popover */}
      {notifOpen && (
        <div
          className="fixed inset-0 z-50 bg-sidebar/40"
          onClick={() => setNotifOpen(false)}
        >
          <div
            className="polaris-popover-shadow fixed bottom-14 left-56 w-80 rounded-xl border border-border bg-card p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="heading-sm">Notifications</span>
              <Button size="slim" variant="ghost" onClick={() => setUnreadCount(0)}>
                Mark all read
              </Button>
            </div>
            <div className="body-sm space-y-2">
              <div className="rounded-lg bg-muted p-2.5">
                <p className="font-semibold-p">Vendora AI Ready</p>
                <p className="mt-0.5 text-muted-foreground">
                  Assistant is connected to your live store sales, profit, and warehouse metrics.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Command Palette (Ctrl+K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-sidebar/55 px-4 pt-16 backdrop-blur-xs"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="polaris-modal-shadow w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-border px-5 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
              <Input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Search orders, products, customers, settings..."
                className="body-md h-7 border-0 bg-transparent px-0 focus:outline-none"
              />
              <Kbd>ESC</Kbd>
            </div>

            <div className="max-h-96 space-y-4 overflow-y-auto p-3.5">
              {Object.entries(groupedCmds).map(([section, items]) => (
                <div key={section}>
                  <p className="body-xs font-semibold-p mb-1.5 px-3 uppercase tracking-wider text-muted-foreground">
                    {section}
                  </p>
                  <div className="space-y-1">
                    {items.map((item) => {
                      const IconComp = item.icon;
                      const isCurrent = pathname === item.href;
                      return (
                        <Button
                          key={item.href}
                          variant="ghost"
                          onClick={() => {
                            setCmdOpen(false);
                            setCmdQuery("");
                            router.push(item.href);
                          }}
                          className={cn(
                            "flex h-auto w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors",
                            isCurrent
                              ? "bg-muted text-foreground"
                              : "text-foreground hover:bg-muted/80"
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
                              <IconComp className="h-4 w-4" strokeWidth={1.75} />
                            </span>
                            <div className="min-w-0">
                              <p className="body-md font-semibold-p truncate text-foreground">
                                {item.title}
                              </p>
                              <p className="body-xs truncate text-muted-foreground">
                                {item.desc}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {isCurrent && (
                              <span className="body-xs font-medium-p rounded-full bg-success-subtle px-2 py-0.5 text-success-subtle-foreground">
                                Current
                              </span>
                            )}
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          </div>
                        </Button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {filteredCmds.length === 0 && (
                <div className="py-10 text-center">
                  <p className="heading-sm text-foreground">No matching commands</p>
                  <p className="body-xs mt-1 text-muted-foreground">
                    Try searching for orders, inventory, themes, or settings.
                  </p>
                </div>
              )}
            </div>

            <div className="body-xs flex items-center justify-between border-t border-border bg-muted/40 px-5 py-2.5 text-muted-foreground">
              <span>Navigate anywhere in Vendora</span>
              <div className="flex items-center gap-2">
                <Kbd>Ctrl K</Kbd>
                <span>to toggle</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
