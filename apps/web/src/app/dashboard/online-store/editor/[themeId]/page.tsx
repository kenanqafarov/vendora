"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  FileText,
  Grid3x3,
  History,
  Image as ImageIcon,
  ImagePlus,
  Keyboard,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  Magnet,
  Monitor,
  Palette,
  Plus,
  Redo2,
  RotateCcw,
  Ruler,
  Save,
  Search,
  Settings,
  ShoppingBag,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  Unlock,
  Wand2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  BREAKPOINT_WIDTHS,
  resolveResponsive,
  resolveResponsiveScalar,
  type Breakpoint,
  type Layout,
  type LinkTarget,
  type SiteDocument,
} from "@vendora/shared";
import {
  Badge,
  Button,
  ColorPickerInput,
  FileInput,
  Input,
  Modal,
  Select,
  Textarea,
  Toast,
} from "@/components/ui/primitives";
import { PagesAndRoutesPanel } from "@/editor/PagesAndRoutesPanel";
import { getElementDef, listElementDefs, type LiveProductSummary } from "@/editor/registry";
import {
  findSelectedElement,
  useEditorStore,
  type InspectorTabId,
  type LeftPanelId,
} from "@/editor/store";
import { apiFetch } from "@/lib/api";
import { getSession } from "@/lib/session";
import { uploadLocalImages } from "@/lib/upload";
import { cn } from "@/lib/utils";

interface VersionItem {
  id: string;
  version_number: number;
  label: string;
  created_at: string;
}

interface SiteDocumentApiResponse {
  siteDocumentId: string;
  themeId: string;
  themeName: string;
  isPublished: boolean;
  version: number;
  publishedVersion: number | null;
  store: { name: string; slug: string; currency: string };
  document: SiteDocument;
  versions: VersionItem[];
  products: LiveProductSummary[];
}

const LEFT_RAIL_ITEMS: Array<{ id: LeftPanelId; label: string; icon: typeof Plus }> = [
  { id: "add", label: "Add", icon: Plus },
  { id: "sections", label: "Sections", icon: LayoutGrid },
  { id: "pages", label: "Pages", icon: FileText },
  { id: "layers", label: "Layers", icon: Layers },
  { id: "theme", label: "Theme", icon: Palette },
  { id: "media", label: "Media", icon: ImageIcon },
  { id: "store", label: "Store", icon: ShoppingBag },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function WixVisualEditorPage() {
  const params = useParams<{ themeId: string }>();
  const themeId = params.themeId;
  const router = useRouter();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const canvasScrollRef = useRef<HTMLDivElement>(null);
  const panRef = useRef<{ startX: number; startY: number; scrollLeft: number; scrollTop: number } | null>(null);
  const [panning, setPanning] = useState(false);
  const [mediaUrlDraft, setMediaUrlDraft] = useState("");
  const [iframeReady, setIframeReady] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [uploadingImg, setUploadingImg] = useState(false);
  const [versions, setVersions] = useState<VersionItem[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [redirectOpen, setRedirectOpen] = useState(false);
  const [redirectFrom, setRedirectFrom] = useState("");
  const [redirectTo, setRedirectTo] = useState("");
  const [redirectStatus, setRedirectStatus] = useState<301 | 302>(301);
  const [publishing, setPublishing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const doc = useEditorStore((s) => s.document);
  const serverVersion = useEditorStore((s) => s.serverVersion);
  const themeName = useEditorStore((s) => s.themeName);
  const isPublished = useEditorStore((s) => s.isPublished);
  const storeMeta = useEditorStore((s) => s.storeMeta);
  const products = useEditorStore((s) => s.products);
  const activePageId = useEditorStore((s) => s.activePageId);
  const previewItemId = useEditorStore((s) => s.previewItemId);
  const breakpoint = useEditorStore((s) => s.breakpoint);
  const zoom = useEditorStore((s) => s.zoom);
  const snapEnabled = useEditorStore((s) => s.snapEnabled);
  const showRulers = useEditorStore((s) => s.showRulers);
  const showGrid = useEditorStore((s) => s.showGrid);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const selectedSectionId = useEditorStore((s) => s.selectedSectionId);
  const activeLeftPanel = useEditorStore((s) => s.activeLeftPanel);
  const activeInspectorTab = useEditorStore((s) => s.activeInspectorTab);
  const saveStatus = useEditorStore((s) => s.saveStatus);
  const pastCount = useEditorStore((s) => s.past.length);
  const futureCount = useEditorStore((s) => s.future.length);

  const initDocument = useEditorStore((s) => s.initDocument);
  const setActivePageId = useEditorStore((s) => s.setActivePageId);
  const setBreakpoint = useEditorStore((s) => s.setBreakpoint);
  const setZoom = useEditorStore((s) => s.setZoom);
  const toggleSnap = useEditorStore((s) => s.toggleSnap);
  const toggleRulers = useEditorStore((s) => s.toggleRulers);
  const toggleGrid = useEditorStore((s) => s.toggleGrid);
  const selectElement = useEditorStore((s) => s.selectElement);
  const toggleSelectElement = useEditorStore((s) => s.toggleSelectElement);
  const setSelectedIds = useEditorStore((s) => s.setSelectedIds);
  const selectAllInSection = useEditorStore((s) => s.selectAllInSection);
  const selectSection = useEditorStore((s) => s.selectSection);
  const setLeftPanel = useEditorStore((s) => s.setLeftPanel);
  const setInspectorTab = useEditorStore((s) => s.setInspectorTab);
  const setSaveStatus = useEditorStore((s) => s.setSaveStatus);
  const markSaved = useEditorStore((s) => s.markSaved);
  const setPublished = useEditorStore((s) => s.setPublished);
  const addElement = useEditorStore((s) => s.addElement);
  const updateElementLayout = useEditorStore((s) => s.updateElementLayout);
  const batchUpdateLayouts = useEditorStore((s) => s.batchUpdateLayouts);
  const nudgeSelected = useEditorStore((s) => s.nudgeSelected);
  const updateElementStyle = useEditorStore((s) => s.updateElementStyle);
  const updateElementProps = useEditorStore((s) => s.updateElementProps);
  const renameElement = useEditorStore((s) => s.renameElement);
  const toggleLock = useEditorStore((s) => s.toggleLock);
  const toggleHide = useEditorStore((s) => s.toggleHide);
  const reorderZIndex = useEditorStore((s) => s.reorderZIndex);
  const duplicateSelected = useEditorStore((s) => s.duplicateSelected);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const copySelected = useEditorStore((s) => s.copySelected);
  const cutSelected = useEditorStore((s) => s.cutSelected);
  const pasteClipboard = useEditorStore((s) => s.pasteClipboard);
  const copyStyle = useEditorStore((s) => s.copyStyle);
  const pasteStyle = useEditorStore((s) => s.pasteStyle);
  const alignSelected = useEditorStore((s) => s.alignSelected);
  const distributeSelected = useEditorStore((s) => s.distributeSelected);
  const groupSelected = useEditorStore((s) => s.groupSelected);
  const ungroupSelected = useEditorStore((s) => s.ungroupSelected);
  const resetBreakpointOverrides = useEditorStore((s) => s.resetBreakpointOverrides);
  const addSection = useEditorStore((s) => s.addSection);
  const deleteSection = useEditorStore((s) => s.deleteSection);
  const moveSection = useEditorStore((s) => s.moveSection);
  const updateSectionHeight = useEditorStore((s) => s.updateSectionHeight);
  const updateThemeColor = useEditorStore((s) => s.updateThemeColor);
  const updateThemeTokens = useEditorStore((s) => s.updateThemeTokens);
  const updateElementBinding = useEditorStore((s) => s.updateElementBinding);
  const updateElementLink = useEditorStore((s) => s.updateElementLink);
  const updateElementAnimation = useEditorStore((s) => s.updateElementAnimation);
  const autoGenerateMobileLayout = useEditorStore((s) => s.autoGenerateMobileLayout);
  const addSectionPreset = useEditorStore((s) => s.addSectionPreset);
  const addAsset = useEditorStore((s) => s.addAsset);
  const deleteAsset = useEditorStore((s) => s.deleteAsset);
  const replaceDocument = useEditorStore((s) => s.replaceDocument);
  const addRedirect = useEditorStore((s) => s.addRedirect);
  const deleteRedirect = useEditorStore((s) => s.deleteRedirect);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);

  // Load SiteDocument from backend
  useEffect(() => {
    if (!getSession()) {
      router.replace("/login");
      return;
    }
    apiFetch<SiteDocumentApiResponse>(`/site-documents/${themeId}`)
      .then((res) => {
        setVersions(res.versions ?? []);
        initDocument({
          themeId: res.themeId,
          themeName: res.themeName,
          isPublished: res.isPublished,
          version: res.version,
          store: res.store,
          document: res.document,
          products: res.products,
        });
      })
      .catch((err) => {
        console.error(err);
        setToast(err instanceof Error ? err.message : "Failed to load site document");
      });
  }, [themeId, router, initDocument]);

  const handleSave = useCallback(
    async (silent = false) => {
      const state = useEditorStore.getState();
      if (!state.document) return;
      state.setSaveStatus("saving");
      try {
        const res = await apiFetch<{ version: number }>(`/site-documents/${themeId}`, {
          method: "PUT",
          body: JSON.stringify({
            document: state.document,
            expectedVersion: state.serverVersion,
          }),
        });
        state.markSaved(res.version);
        if (!silent) setToast("Draft saved");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Save failed";
        state.setSaveStatus("error", msg);
        setToast(msg);
      }
    },
    [themeId]
  );

  // 1.5s Debounced Autosave
  useEffect(() => {
    if (saveStatus !== "dirty") return;
    const t = window.setTimeout(() => {
      void handleSave(true);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [saveStatus, doc, handleSave]);

  // Warn before leaving with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saveStatus === "dirty" || saveStatus === "saving") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveStatus]);

  // Shared keyboard shortcut handler (used by both parent window & iframe postMessage)
  const handleShortcut = useCallback(
    (ev: { key: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => {
      const mod = ev.ctrlKey || ev.metaKey;
      const k = ev.key.toLowerCase();

      if (mod && k === "/") {
        setShortcutsOpen((v) => !v);
        return;
      }
      if (mod && k === "z") {
        if (ev.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && k === "y") {
        redo();
        return;
      }
      if (mod && k === "s") {
        void handleSave(false);
        return;
      }
      if (mod && k === "d") {
        duplicateSelected();
        return;
      }
      if (mod && k === "g") {
        if (ev.shiftKey) ungroupSelected();
        else groupSelected();
        return;
      }
      if (mod && k === "c") {
        copySelected();
        setToast("Copied to clipboard");
        return;
      }
      if (mod && k === "x") {
        cutSelected();
        return;
      }
      if (mod && k === "v") {
        pasteClipboard();
        return;
      }
      if (mod && k === "a") {
        selectAllInSection();
        return;
      }
      if (mod && k === "0") {
        setZoom(0.85);
        return;
      }
      if (mod && k === "1") {
        setZoom(1);
        return;
      }
      if (mod && k === "l" && selectedIds[0]) {
        toggleLock(selectedIds[0]);
        return;
      }
      if (mod && ev.shiftKey && k === "h" && selectedIds[0]) {
        toggleHide(selectedIds[0]);
        return;
      }
      if (mod && ev.key === "]" && selectedIds[0]) {
        reorderZIndex(selectedIds[0], ev.shiftKey ? "front" : "forward");
        return;
      }
      if (mod && ev.key === "[" && selectedIds[0]) {
        reorderZIndex(selectedIds[0], ev.shiftKey ? "back" : "backward");
        return;
      }
      if (ev.key === "Escape") {
        selectElement(null);
        return;
      }
      if (ev.key === "Delete" || ev.key === "Backspace") {
        deleteSelected();
        return;
      }
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(ev.key)) {
        const step = ev.shiftKey ? 10 : 1;
        const dx = ev.key === "ArrowLeft" ? -step : ev.key === "ArrowRight" ? step : 0;
        const dy = ev.key === "ArrowUp" ? -step : ev.key === "ArrowDown" ? step : 0;
        nudgeSelected(dx, dy);
      }
    },
    [
      copySelected,
      cutSelected,
      deleteSelected,
      duplicateSelected,
      handleSave,
      nudgeSelected,
      pasteClipboard,
      redo,
      reorderZIndex,
      selectAllInSection,
      selectElement,
      selectedIds,
      setZoom,
      toggleHide,
      toggleLock,
      undo,
    ]
  );

  // Global keyboard shortcuts on parent window
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Delete", "Backspace", "Escape"].includes(e.key) ||
        (mod && ["z", "y", "c", "x", "v", "d", "g", "s", "a", "l", "h", "0", "1", "[", "]", "/"].includes(k))
      ) {
        e.preventDefault();
        handleShortcut({ key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleShortcut]);

  // Listen for iframe messages (ready, select, commit-layouts, section-height, marquee, toolbar, keydown)
  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      const msg = ev.data as {
        type?: string;
        elementId?: string | null;
        sectionId?: string | null;
        multi?: boolean;
        ids?: string[];
        updates?: Array<{ id: string; patch: Partial<Layout> }>;
        height?: number;
        action?: string;
        id?: string;
        html?: string;
        text?: string;
        key?: string;
        ctrlKey?: boolean;
        metaKey?: boolean;
        shiftKey?: boolean;
        dx?: number;
        dy?: number;
      };
      if (!msg?.type) return;

      if (msg.type === "vendora:canvas-pan" && canvasScrollRef.current) {
        canvasScrollRef.current.scrollLeft -= msg.dx ?? 0;
        canvasScrollRef.current.scrollTop -= msg.dy ?? 0;
        return;
      }

      if (msg.type === "vendora:canvas-ready") {
        setIframeReady(true);
      } else if (msg.type === "vendora:canvas-select") {
        if (msg.elementId) {
          if (msg.multi) toggleSelectElement(msg.elementId, msg.sectionId ?? undefined);
          else selectElement(msg.elementId, msg.sectionId ?? undefined);
        } else {
          selectSection(msg.sectionId ?? null);
        }
      } else if (msg.type === "vendora:marquee-select") {
        setSelectedIds(msg.ids ?? [], msg.sectionId ?? undefined);
      } else if (msg.type === "vendora:commit-layouts" && msg.updates) {
        batchUpdateLayouts(msg.updates);
      } else if (msg.type === "vendora:commit-section-height" && msg.sectionId && msg.height) {
        updateSectionHeight(msg.sectionId, msg.height);
      } else if (msg.type === "vendora:commit-text" && msg.id) {
        updateElementProps(msg.id, { html: msg.html ?? "", text: msg.text ?? "" });
      } else if (msg.type === "vendora:toolbar-action" && msg.action && msg.id) {
        if (msg.action === "copy") { copySelected(); setToast("Copied"); }
        else if (msg.action === "cut") cutSelected();
        else if (msg.action === "paste") pasteClipboard();
        else if (msg.action === "copyStyle") { copyStyle(); setToast("Style copied"); }
        else if (msg.action === "pasteStyle") pasteStyle();
        else if (msg.action === "duplicate") duplicateSelected();
        else if (msg.action === "delete") deleteSelected();
        else if (msg.action === "lock") toggleLock(msg.id);
        else if (msg.action === "hide") toggleHide(msg.id);
        else if (msg.action === "front") reorderZIndex(msg.id, "front");
        else if (msg.action === "forward") reorderZIndex(msg.id, "forward");
        else if (msg.action === "backward") reorderZIndex(msg.id, "backward");
        else if (msg.action === "back") reorderZIndex(msg.id, "back");
        else if (msg.action === "alignCenterH") alignSelected("centerH");
      } else if (msg.type === "vendora:keydown" && msg.key) {
        handleShortcut({
          key: msg.key,
          ctrlKey: Boolean(msg.ctrlKey),
          metaKey: Boolean(msg.metaKey),
          shiftKey: Boolean(msg.shiftKey),
        });
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [
    alignSelected,
    batchUpdateLayouts,
    copySelected,
    copyStyle,
    cutSelected,
    deleteSelected,
    duplicateSelected,
    handleShortcut,
    pasteClipboard,
    pasteStyle,
    reorderZIndex,
    selectElement,
    selectSection,
    setSelectedIds,
    toggleHide,
    toggleLock,
    toggleSelectElement,
    updateElementProps,
    updateSectionHeight,
  ]);

  // Sync document & UI flags to isolated canvas iframe
  useEffect(() => {
    if (!iframeReady || !doc || !iframeRef.current?.contentWindow) return;
    const activeProd = products.find((p) => p.id === previewItemId) ?? products[0] ?? null;
    iframeRef.current.contentWindow.postMessage(
      {
        type: "vendora:canvas-sync",
        document: doc,
        pageId: activePageId,
        breakpoint,
        selectedIds,
        selectedSectionId,
        snapEnabled,
        showGrid,
        products,
        currency: storeMeta.currency,
        dynamicItem: activeProd,
      },
      "*"
    );
  }, [
    iframeReady,
    doc,
    activePageId,
    previewItemId,
    breakpoint,
    selectedIds,
    selectedSectionId,
    snapEnabled,
    showGrid,
    products,
    storeMeta.currency,
  ]);

  const handleRestoreVersion = async (versionId: string) => {
    try {
      const res = await apiFetch<{ version: number; document: SiteDocument }>(
        `/site-documents/${themeId}/restore/${versionId}`,
        { method: "POST" }
      );
      replaceDocument(res.document, res.version);
      setHistoryOpen(false);
      setToast("Version restored into draft");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Restore failed");
    }
  };

  const handlePublish = async () => {
    if (!doc) return;
    setPublishing(true);
    try {
      if (saveStatus === "dirty") {
        await handleSave(true);
      }
      const pub = await apiFetch<VersionItem>(`/site-documents/${themeId}/publish`, {
        method: "POST",
        body: JSON.stringify({ label: "Published from Editor" }),
      });
      setVersions((prev) => [pub, ...prev]);
      setPublished(true);
      setToast("Site published live");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setPublishing(false);
    }
  };

  if (!doc) {
    return (
      <div className="body-sm flex h-screen items-center justify-center bg-background text-muted-foreground">
        Visual Site Editor yüklənir...
      </div>
    );
  }

  const activePage = doc.pages.find((p) => p.id === activePageId) ?? doc.pages[0]!;
  const selectedEl = findSelectedElement(doc, selectedIds[0]);
  const selectedDef = selectedEl ? getElementDef(selectedEl.type) : undefined;
  const selectedLayout = selectedEl ? resolveResponsive(selectedEl.layout, breakpoint) : null;
  const selectedStyle = selectedEl ? resolveResponsive(selectedEl.style, breakpoint) : null;
  const allDefs = listElementDefs().filter((d) =>
    searchQuery.trim()
      ? d.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.category.toLowerCase().includes(searchQuery.toLowerCase())
      : true
  );
  const canvasWidth = BREAKPOINT_WIDTHS[breakpoint];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-muted/40 text-foreground">
      {/* TOP BAR */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-3">
        <div className="flex items-center gap-2">
          <Link href="/dashboard/online-store/themes">
            <Button size="slim" variant="ghost" title="Back to Themes">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <span className="heading-xs hidden sm:inline">{themeName || storeMeta.name}</span>
          <Badge tone={isPublished ? "success" : "neutral"}>
            {isPublished ? "Live" : "Draft"}
          </Badge>

          <Select
            value={activePage.id}
            onChange={(e) => setActivePageId(e.target.value)}
            className="body-xs h-8 w-40"
          >
            {doc.pages.map((pg) => (
              <option key={pg.id} value={pg.id}>
                {pg.name} ({pg.route})
              </option>
            ))}
          </Select>
        </div>

        {/* Center: Breakpoints + Snap/Grid/Rulers + Zoom + Undo/Redo */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-lg border border-border bg-background p-0.5">
            {(
              [
                { id: "desktop" as Breakpoint, icon: Monitor, label: "Desktop (1280px)" },
                { id: "tablet" as Breakpoint, icon: Tablet, label: "Tablet (768px)" },
                { id: "mobile" as Breakpoint, icon: Smartphone, label: "Mobile (375px)" },
              ] as const
            ).map((bp) => {
              const IconComp = bp.icon;
              return (
                <button
                  key={bp.id}
                  type="button"
                  title={bp.label}
                  onClick={() => setBreakpoint(bp.id)}
                  className={cn(
                    "cursor-pointer rounded-md p-1.5 transition",
                    breakpoint === bp.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <IconComp className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>

          {/* Auto-Generate Mobile Layout CTA when in Mobile Breakpoint */}
          {breakpoint === "mobile" && (
            <Button
              size="slim"
              variant="outline"
              onClick={() => {
                autoGenerateMobileLayout();
                setToast("Mobile layout auto-generated");
              }}
              title="Stack elements vertically for 375px mobile"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Auto Mobile</span>
            </Button>
          )}

          {/* Snap / Grid / Rulers toggles */}
          <div className="hidden items-center gap-0.5 rounded-lg border border-border bg-background p-0.5 lg:flex">
            <button
              type="button"
              onClick={toggleSnap}
              title="Toggle Smart Snapping (hold Ctrl to bypass)"
              className={cn(
                "cursor-pointer rounded-md p-1.5 transition",
                snapEnabled ? "bg-info-subtle text-info-subtle-foreground" : "text-muted-foreground"
              )}
            >
              <Magnet className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleGrid}
              title="Toggle 12-Column Grid"
              className={cn(
                "cursor-pointer rounded-md p-1.5 transition",
                showGrid ? "bg-info-subtle text-info-subtle-foreground" : "text-muted-foreground"
              )}
            >
              <Grid3x3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleRulers}
              title="Toggle Rulers"
              className={cn(
                "cursor-pointer rounded-md p-1.5 transition",
                showRulers ? "bg-info-subtle text-info-subtle-foreground" : "text-muted-foreground"
              )}
            >
              <Ruler className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="hidden items-center gap-0.5 rounded-lg border border-border bg-background px-1 py-0.5 md:flex">
            <button
              type="button"
              onClick={() => setZoom(zoom - 0.1)}
              className="cursor-pointer rounded p-1 text-muted-foreground hover:text-foreground"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="body-xs min-w-11 cursor-pointer text-center font-mono"
              title="Reset zoom to 100% (Ctrl+1)"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom(zoom + 0.1)}
              className="cursor-pointer rounded p-1 text-muted-foreground hover:text-foreground"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-0.5 rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              disabled={pastCount === 0}
              onClick={undo}
              title="Undo (Ctrl+Z)"
              className="cursor-pointer rounded-md p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={futureCount === 0}
              onClick={redo}
              title="Redo (Ctrl+Y)"
              className="cursor-pointer rounded-md p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Autosave status + Save + Preview + Publish */}
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "body-xs hidden rounded-full px-2 py-0.5 font-medium sm:inline-flex",
              saveStatus === "saved" && "bg-success-subtle text-success-subtle-foreground",
              saveStatus === "saving" && "bg-info-subtle text-info-subtle-foreground",
              saveStatus === "dirty" && "bg-warning-subtle text-warning-subtle-foreground",
              saveStatus === "error" && "bg-critical-subtle text-critical-subtle-foreground"
            )}
          >
            {saveStatus === "saving"
              ? "Saving..."
              : saveStatus === "dirty"
                ? "Autosave..."
                : saveStatus === "error"
                  ? "Error"
                  : "Saved"}
          </span>
          <Button
            size="slim"
            variant="ghost"
            onClick={() => setHistoryOpen(true)}
            title="Version History"
          >
            <History className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="slim"
            variant="ghost"
            onClick={() => setShortcutsOpen(true)}
            title="Keyboard Shortcuts (Ctrl+/)"
          >
            <Keyboard className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => void handleSave(false)} disabled={saveStatus === "saving"}>
            <Save className="h-3.5 w-3.5" />
            <span>Save</span>
          </Button>
          {storeMeta.slug && (
            <a href={`/s/${storeMeta.slug}`} target="_blank" rel="noreferrer">
              <Button size="sm" variant="outline">
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Preview</span>
              </Button>
            </a>
          )}
          <Button size="sm" onClick={handlePublish} disabled={publishing}>
            <Check className="h-3.5 w-3.5" />
            <span>{publishing ? "Publishing..." : "Publish"}</span>
          </Button>
        </div>
      </header>

      {/* BODY */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT ICON RAIL */}
        <nav className="flex w-13 shrink-0 flex-col items-center gap-1 border-r border-border bg-card py-2">
          {LEFT_RAIL_ITEMS.map((item) => {
            const IconComp = item.icon;
            const active = activeLeftPanel === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={item.label}
                onClick={() => setLeftPanel(active ? null : item.id)}
                className={cn(
                  "flex h-10 w-10 cursor-pointer flex-col items-center justify-center rounded-xl transition",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <IconComp className="h-4 w-4" />
              </button>
            );
          })}
        </nav>

        {/* COLLAPSIBLE LEFT PANEL */}
        {activeLeftPanel && (
          <aside className="flex w-68 shrink-0 flex-col border-r border-border bg-card">
            <div className="border-b border-border px-3.5 py-2.5">
              <p className="heading-xs capitalize">{activeLeftPanel}</p>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {activeLeftPanel === "add" && (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search elements..."
                      className="body-xs h-8 pl-8"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {allDefs.map((def) => {
                      const IconComp = def.icon;
                      return (
                        <button
                          key={def.type}
                          type="button"
                          onClick={() => addElement(def.type)}
                          className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-border bg-muted/40 p-3 text-center transition hover:border-ring hover:bg-card"
                        >
                          <IconComp className="h-4 w-4 text-muted-foreground" />
                          <span className="body-xs font-medium">{def.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeLeftPanel === "sections" && (
                <div className="space-y-4">
                  {/* Active Page Sections (Select, Reorder, Delete) */}
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Page Sections ({activePage.sections.length})
                    </p>
                    {activePage.sections.map((sec, idx) => (
                      <div
                        key={sec.id}
                        onClick={() => selectSection(sec.id)}
                        className={cn(
                          "flex cursor-pointer items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-xs transition",
                          selectedSectionId === sec.id && selectedIds.length === 0
                            ? "border-ring bg-info-subtle text-info-subtle-foreground"
                            : "border-border hover:bg-muted/50"
                        )}
                      >
                        <span className="truncate font-medium">{sec.name}</span>
                        <div className="flex shrink-0 items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSection(sec.id, "up")}
                            title="Move up"
                            className="cursor-pointer rounded px-1 py-0.5 text-[11px] hover:bg-black/10 disabled:opacity-30"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={idx >= activePage.sections.length - 1}
                            onClick={() => moveSection(sec.id, "down")}
                            title="Move down"
                            className="cursor-pointer rounded px-1 py-0.5 text-[11px] hover:bg-black/10 disabled:opacity-30"
                          >
                            ↓
                          </button>
                          {activePage.sections.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                deleteSection(sec.id);
                                setToast(`Section "${sec.name}" deleted`);
                              }}
                              title="Delete section"
                              className="cursor-pointer rounded p-1 text-critical-subtle-foreground hover:bg-critical-subtle"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Prebuilt Section Presets */}
                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Add Section
                    </p>
                    {(
                      [
                        { id: "hero", label: "Hero Banner", desc: "Headline, subtitle, CTA + showcase image" },
                        { id: "features", label: "Features 3-Column", desc: "3 trust cards side by side" },
                        { id: "products", label: "Products Showcase", desc: "Live ERP warehouse product grid" },
                        { id: "cta", label: "Promo CTA Banner", desc: "High-contrast callout strip" },
                        { id: "blank", label: "Blank Section", desc: "Empty full-width strip" },
                      ] as const
                    ).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          addSectionPreset(preset.id);
                          setToast(`${preset.label} added`);
                        }}
                        className="w-full cursor-pointer rounded-xl border border-border bg-muted/30 p-3 text-left transition hover:border-ring hover:bg-card"
                      >
                        <p className="body-xs font-semibold">{preset.label}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{preset.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeLeftPanel === "pages" && (
                <PagesAndRoutesPanel onToast={setToast} />
              )}

              {/* UPGRADED LAYERS PANEL: Double-click rename, Lock, Hide, Delete */}
              {activeLeftPanel === "layers" && (
                <div className="space-y-2.5">
                  {activePage.sections.map((sec) => (
                    <div key={sec.id} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => selectSection(sec.id)}
                        className={cn(
                          "body-xs flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 font-semibold",
                          selectedSectionId === sec.id && selectedIds.length === 0
                            ? "bg-info-subtle text-info-subtle-foreground"
                            : "hover:bg-muted"
                        )}
                      >
                        <span className="truncate">{sec.name}</span>
                        <span className="text-muted-foreground">{sec.children.length}</span>
                      </button>
                      <div className="ml-3 space-y-0.5 border-l border-border pl-2">
                        {sec.children.map((el) => {
                          const isHidden = el.hidden
                            ? resolveResponsiveScalar(el.hidden, breakpoint)
                            : false;
                          const isSelected = selectedIds.includes(el.id);
                          return (
                            <div
                              key={el.id}
                              onClick={() => selectElement(el.id, sec.id)}
                              onDoubleClick={() => {
                                setRenamingId(el.id);
                                setRenameDraft(el.name);
                              }}
                              className={cn(
                                "body-xs group flex cursor-pointer items-center justify-between gap-1 rounded-md px-2 py-1 transition",
                                isSelected
                                  ? "bg-info-subtle font-medium text-info-subtle-foreground"
                                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                                isHidden && "opacity-45"
                              )}
                            >
                              {renamingId === el.id ? (
                                <input
                                  autoFocus
                                  value={renameDraft}
                                  onChange={(e) => setRenameDraft(e.target.value)}
                                  onBlur={() => {
                                    renameElement(el.id, renameDraft);
                                    setRenamingId(null);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      renameElement(el.id, renameDraft);
                                      setRenamingId(null);
                                    } else if (e.key === "Escape") {
                                      setRenamingId(null);
                                    }
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                  className="h-5 w-full rounded border border-ring bg-background px-1 text-xs text-foreground outline-none"
                                />
                              ) : (
                                <span className="truncate">{el.name}</span>
                              )}

                              <div
                                className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleLock(el.id)}
                                  title={el.locked ? "Unlock" : "Lock"}
                                  className="cursor-pointer rounded p-0.5 hover:bg-black/10"
                                >
                                  {el.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleHide(el.id)}
                                  title={isHidden ? "Show" : "Hide"}
                                  className="cursor-pointer rounded p-0.5 hover:bg-black/10"
                                >
                                  {isHidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeLeftPanel === "theme" && (
                <div className="space-y-4">
                  {/* 1-Click Cohesive Theme Presets */}
                  <div className="space-y-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Quick Palettes
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        {
                          name: "Pure Minimal",
                          colors: { primary: "#111827", secondary: "#2563EB", accent: "#2563EB", background: "#FFFFFF", text: "#111827" },
                        },
                        {
                          name: "Obsidian Luxe",
                          colors: { primary: "#C89B3C", secondary: "#8F6B20", accent: "#C89B3C", background: "#0A0A0C", text: "#FAFAFA" },
                        },
                        {
                          name: "Ocean Fresh",
                          colors: { primary: "#0284C7", secondary: "#0369A1", accent: "#0EA5E9", background: "#F0F9FF", text: "#0C1E2C" },
                        },
                        {
                          name: "Warm Earth",
                          colors: { primary: "#B86B35", secondary: "#7C3F19", accent: "#D97706", background: "#FBF7F2", text: "#231914" },
                        },
                      ].map((p) => (
                        <button
                          key={p.name}
                          type="button"
                          onClick={() => {
                            updateThemeTokens({ colors: p.colors });
                            setToast(`${p.name} palette applied`);
                          }}
                          className="cursor-pointer rounded-xl border border-border bg-muted/30 p-2.5 text-left transition hover:border-ring hover:bg-card"
                        >
                          <div className="mb-1.5 flex gap-1">
                            {[p.colors.background, p.colors.primary, p.colors.accent, p.colors.text].map((hex, i) => (
                              <span
                                key={i}
                                style={{ backgroundColor: hex }}
                                className="h-3.5 w-3.5 rounded-full border border-border"
                              />
                            ))}
                          </div>
                          <p className="body-xs font-medium">{p.name}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Ordered Color Palette */}
                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Brand Colors
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(["primary", "secondary", "accent", "background", "text"] as const).map((k) => (
                        <div key={k} className="space-y-1">
                          <label className="body-xs capitalize text-muted-foreground">{k}</label>
                          <ColorPickerInput
                            value={doc.theme.colors[k] ?? "#111827"}
                            onChange={(e) => updateThemeColor(k, e.target.value)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Typography & Corner Radius */}
                  <div className="space-y-2.5 border-t border-border pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Typography &amp; Layout
                    </p>
                    <div className="space-y-1">
                      <label className="body-xs text-muted-foreground">Heading Font</label>
                      <Select
                        value={doc.theme.fonts.heading}
                        onChange={(e) => updateThemeTokens({ headingFont: e.target.value })}
                      >
                        <option value="Inter, sans-serif">Inter (Modern)</option>
                        <option value="'Playfair Display', serif">Playfair Display (Luxury)</option>
                        <option value="'Space Grotesk', sans-serif">Space Grotesk (Tech)</option>
                        <option value="'Plus Jakarta Sans', sans-serif">Plus Jakarta (Clean)</option>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Corner Radius</span>
                        <span className="font-mono">{doc.theme.radius}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={28}
                        value={doc.theme.radius}
                        onChange={(e) => updateThemeTokens({ radius: Number(e.target.value) })}
                        className="w-full accent-primary"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="body-xs text-muted-foreground">Page Width</label>
                      <Select
                        value={String(doc.theme.pageWidth)}
                        onChange={(e) => updateThemeTokens({ pageWidth: Number(e.target.value) })}
                      >
                        <option value="1080">Compact (1080px)</option>
                        <option value="1280">Standard (1280px)</option>
                        <option value="1440">Wide (1440px)</option>
                      </Select>
                    </div>
                  </div>
                </div>
              )}

              {activeLeftPanel === "settings" && (
                <div className="space-y-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    301 / 302 Redirects ({doc.settings.redirects.length})
                  </p>
                  {doc.settings.redirects.length === 0 ? (
                    <p className="body-xs text-muted-foreground">
                      Səhifə slug-ını dəyişdikdə 301 yönləndirmə avtomatik bura düşür.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {doc.settings.redirects.map((r) => (
                        <div
                          key={r.from}
                          className="flex items-center justify-between rounded-lg border border-border px-2.5 py-1.5 font-mono text-[11px]"
                        >
                          <span className="truncate">
                            {r.from} → {r.to}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteRedirect(r.from)}
                            className="cursor-pointer text-critical-subtle-foreground"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <Button
                    size="slim"
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      setRedirectFrom("");
                      setRedirectTo("");
                      setRedirectStatus(301);
                      setRedirectOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Redirect</span>
                  </Button>
                </div>
              )}

              {activeLeftPanel === "media" && (
                <div className="space-y-3">
                  {/* Reliable Clickable Upload Dropzone */}
                  <input
                    ref={mediaInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                      const picked = e.target.files ? Array.from(e.target.files) : [];
                      e.target.value = "";
                      if (picked.length === 0) return;
                      setUploadingImg(true);
                      try {
                        const urls = await uploadLocalImages(picked);
                        urls.forEach((url, idx) =>
                          addAsset({
                            url,
                            name: picked[idx]?.name ?? `Image ${idx + 1}`,
                            kind: "image",
                          })
                        );
                        setToast(`${urls.length} şəkil yükləndi`);
                      } catch (err) {
                        setToast(err instanceof Error ? err.message : "Upload failed");
                      } finally {
                        setUploadingImg(false);
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingImg}
                    onClick={() => mediaInputRef.current?.click()}
                    className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-border bg-muted/30 px-3 py-5 text-center transition hover:border-ring hover:bg-card disabled:opacity-50"
                  >
                    {uploadingImg ? (
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    ) : (
                      <ImagePlus className="h-5 w-5 text-muted-foreground" />
                    )}
                    <span className="body-xs font-semibold">
                      {uploadingImg ? "Yüklənir..." : "Kompüterdən şəkil seç"}
                    </span>
                    <span className="text-[11px] text-muted-foreground">PNG, JPG, WebP (maks 8MB)</span>
                  </button>

                  {/* Add Image by URL */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const url = mediaUrlDraft.trim();
                      if (!url) return;
                      addAsset({ url, name: "External Image", kind: "image" });
                      setMediaUrlDraft("");
                      setToast("Şəkil əlavə edildi");
                    }}
                    className="flex gap-1.5"
                  >
                    <Input
                      value={mediaUrlDraft}
                      onChange={(e) => setMediaUrlDraft(e.target.value)}
                      placeholder="və ya şəkil URL..."
                      className="body-xs h-8"
                    />
                    <Button type="submit" size="slim" variant="outline">
                      Add
                    </Button>
                  </form>

                  {doc.assets.length === 0 ? (
                    <p className="body-xs text-muted-foreground">
                      Yüklənmiş şəkil yoxdur. Yuxarıdan yükləyib klikləyərək canvas-a əlavə edin.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {doc.assets.map((ast) => (
                        <div key={ast.id} className="group relative overflow-hidden rounded-lg border border-border">
                          <img
                            src={ast.url}
                            alt={ast.name}
                            onClick={() => {
                              addElement("image");
                              const newest = useEditorStore.getState().selectedIds[0];
                              if (newest) updateElementProps(newest, { src: ast.url, alt: ast.name });
                              setToast("Şəkil canvas-a əlavə edildi");
                            }}
                            className="aspect-square w-full cursor-pointer object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => deleteAsset(ast.id)}
                            className="absolute right-1 top-1 cursor-pointer rounded bg-black/65 p-1 text-white opacity-0 transition group-hover:opacity-100"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeLeftPanel === "store" && (
                <div className="space-y-2.5">
                  <div className="rounded-xl border border-border bg-muted/40 p-3">
                    <p className="body-xs font-semibold">Live ERP Sync Active</p>
                    <p className="body-xs mt-0.5 text-muted-foreground">
                      {products.length} published product(s) ready from inventory.
                    </p>
                  </div>
                  <Button size="sm" variant="outline" className="w-full" onClick={() => addElement("productGrid")}>
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>Insert Product Grid</span>
                  </Button>
                  <Button size="sm" variant="outline" className="w-full" onClick={() => addElement("cartButton")}>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Insert Cart Button</span>
                  </Button>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* CENTER CANVAS: Top/Left Rulers + Isolated Iframe */}
        <div
          className="relative flex flex-1 flex-col overflow-hidden bg-muted/60"
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              setZoom(zoom + (e.deltaY < 0 ? 0.08 : -0.08));
            }
          }}
        >
          {/* Top Pixel Ruler */}
          {showRulers && (
            <div className="flex h-6 shrink-0 items-end border-b border-border bg-card/90 pl-6 font-mono text-[9px] text-muted-foreground select-none">
              <div className="mx-auto flex overflow-hidden" style={{ width: `${Math.round(canvasWidth * zoom)}px` }}>
                {Array.from({ length: Math.ceil(canvasWidth / 100) }).map((_, i) => (
                  <div
                    key={i}
                    style={{ width: `${Math.round(100 * zoom)}px` }}
                    className="shrink-0 border-l border-border pl-1"
                  >
                    {i * 100}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div
            ref={canvasScrollRef}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (e.button === 2 || e.button === 1) {
                e.preventDefault();
                const el = canvasScrollRef.current;
                if (!el) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setPanning(true);
                panRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  scrollLeft: el.scrollLeft,
                  scrollTop: el.scrollTop,
                };
              }
            }}
            onPointerMove={(e) => {
              if (!panRef.current || !canvasScrollRef.current) return;
              const dx = e.clientX - panRef.current.startX;
              const dy = e.clientY - panRef.current.startY;
              canvasScrollRef.current.scrollLeft = panRef.current.scrollLeft - dx;
              canvasScrollRef.current.scrollTop = panRef.current.scrollTop - dy;
            }}
            onPointerUp={(e) => {
              if (!panRef.current) return;
              panRef.current = null;
              setPanning(false);
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                // Ignore
              }
            }}
            className={cn("relative flex min-h-0 flex-1 overflow-auto", panning && "cursor-grabbing select-none")}
          >
            {/* Left Pixel Ruler */}
            {showRulers && (
              <div className="sticky left-0 z-10 w-6 shrink-0 border-r border-border bg-card/90 font-mono text-[9px] text-muted-foreground select-none">
                {Array.from({ length: 14 }).map((_, i) => (
                  <div
                    key={i}
                    style={{ height: `${Math.round(100 * zoom)}px` }}
                    className="border-t border-border pt-0.5 text-center"
                  >
                    {i * 100}
                  </div>
                ))}
              </div>
            )}

            <main className="flex flex-1 justify-center p-6">
              <div
                style={{
                  width: `${canvasWidth}px`,
                  transform: `scale(${zoom})`,
                  transformOrigin: "top center",
                }}
                className="h-fit min-h-[760px] shrink-0 overflow-hidden rounded-xl border border-border bg-white shadow-2xl"
              >
                <iframe
                  ref={iframeRef}
                  src="/editor-canvas"
                  title="Site Canvas"
                  className="h-[1100px] w-full border-0"
                />
              </div>
            </main>
          </div>
        </div>

        {/* RIGHT INSPECTOR */}
        <aside className="hidden w-76 shrink-0 flex-col border-l border-border bg-card lg:flex">
          <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
            <div>
              <p className="heading-xs">
                {selectedIds.length > 1
                  ? `${selectedIds.length} elements selected`
                  : selectedEl
                    ? selectedEl.name
                    : "Page / Section"}
              </p>
              <p className="body-xs font-mono text-muted-foreground">
                {selectedEl ? selectedEl.type : activePage.route}
              </p>
            </div>
            {selectedIds.length > 0 ? (
              <Button
                size="slim"
                variant="ghost"
                onClick={deleteSelected}
                className="text-critical-subtle-foreground"
                title="Delete selected element (Del)"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            ) : (
              selectedSectionId &&
              activePage.sections.length > 1 && (
                <Button
                  size="slim"
                  variant="ghost"
                  onClick={() => {
                    deleteSection(selectedSectionId);
                    setToast("Section deleted");
                  }}
                  className="text-critical-subtle-foreground"
                  title="Delete selected section"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )
            )}
          </div>

          <div className="grid grid-cols-4 border-b border-border bg-muted/30 p-1">
            {(["design", "layout", "interactions", "settings"] as InspectorTabId[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setInspectorTab(tab)}
                className={cn(
                  "cursor-pointer rounded-md py-1 text-[11px] font-medium capitalize transition",
                  activeInspectorTab === tab
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="body-sm flex-1 space-y-3.5 overflow-y-auto p-3.5">
            {!selectedEl && (
              <p className="body-xs text-muted-foreground">
                Element seçin, sürüşdürün, 8 nöqtədən ölçüləndirin və ya fırladın. Çoxlu seçim üçün boş sahədə dartın.
              </p>
            )}

            {selectedEl && selectedDef && activeInspectorTab === "design" && (
              <div className="space-y-3">
                {selectedDef.inspector.map((field) => {
                  const val =
                    field.target === "props"
                      ? selectedEl.props[field.key]
                      : (selectedStyle as Record<string, unknown> | null)?.[field.key];
                  const setVal = (v: unknown) => {
                    if (field.target === "props") {
                      updateElementProps(selectedEl.id, { [field.key]: v });
                    } else {
                      updateElementStyle(selectedEl.id, { [field.key]: v });
                    }
                  };

                  if (field.control === "textarea") {
                    return (
                      <div key={field.key} className="space-y-1">
                        <label className="body-xs font-medium text-muted-foreground">{field.label}</label>
                        <Textarea
                          rows={3}
                          value={String(val ?? "")}
                          onChange={(e) => setVal(e.target.value)}
                        />
                      </div>
                    );
                  }
                  if (field.control === "color") {
                    return (
                      <div key={field.key} className="space-y-1">
                        <label className="body-xs font-medium text-muted-foreground">{field.label}</label>
                        <ColorPickerInput
                          value={String(val ?? "#111827")}
                          onChange={(e) => setVal(e.target.value)}
                        />
                      </div>
                    );
                  }
                  if (field.control === "slider") {
                    const num = Number(val ?? field.min ?? 0);
                    return (
                      <div key={field.key} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">{field.label}</span>
                          <span className="font-mono">
                            {num}
                            {field.unit ?? ""}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={field.min ?? 0}
                          max={field.max ?? 100}
                          step={field.step ?? 1}
                          value={num}
                          onChange={(e) => setVal(Number(e.target.value))}
                          className="w-full accent-primary"
                        />
                      </div>
                    );
                  }
                  if (field.control === "select" && field.options) {
                    return (
                      <div key={field.key} className="space-y-1">
                        <label className="body-xs font-medium text-muted-foreground">{field.label}</label>
                        <Select
                          value={String(val ?? field.options[0]?.value ?? "")}
                          onChange={(e) => setVal(e.target.value)}
                        >
                          {field.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                    );
                  }
                  if (field.control === "image") {
                    return (
                      <div key={field.key} className="space-y-2 rounded-xl border border-dashed border-border p-2.5">
                        <div className="flex items-center justify-between">
                          <label className="body-xs flex items-center gap-1 font-medium text-muted-foreground">
                            <ImagePlus className="h-3.5 w-3.5" />
                            {field.label}
                          </label>
                          {uploadingImg && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        </div>
                        <FileInput
                          accept="image/*"
                          onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                            if (!e.target.files?.length) return;
                            setUploadingImg(true);
                            try {
                              const urls = await uploadLocalImages(e.target.files);
                              if (urls[0]) {
                                setVal(urls[0]);
                                setToast("Image uploaded");
                              }
                            } catch (err) {
                              setToast(err instanceof Error ? err.message : "Upload failed");
                            } finally {
                              setUploadingImg(false);
                              e.target.value = "";
                            }
                          }}
                        />
                        <Input
                          value={String(val ?? "")}
                          onChange={(e) => setVal(e.target.value)}
                          placeholder="https://..."
                        />
                      </div>
                    );
                  }
                  return (
                    <div key={field.key} className="space-y-1">
                      <label className="body-xs font-medium text-muted-foreground">{field.label}</label>
                      <Input value={String(val ?? "")} onChange={(e) => setVal(e.target.value)} />
                    </div>
                  );
                })}

                {/* Universal Border, Opacity & Shadow Controls */}
                {selectedStyle && (
                  <div className="space-y-3 border-t border-border pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Appearance &amp; Border
                    </p>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Opacity</span>
                        <span className="font-mono">{Math.round((selectedStyle.opacity ?? 1) * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={Math.round((selectedStyle.opacity ?? 1) * 100)}
                        onChange={(e) =>
                          updateElementStyle(selectedEl.id, { opacity: Number(e.target.value) / 100 })
                        }
                        className="w-full accent-primary"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="body-xs text-muted-foreground">Border (px)</label>
                        <Input
                          type="number"
                          min={0}
                          max={24}
                          value={selectedStyle.borderWidth ?? 0}
                          onChange={(e) =>
                            updateElementStyle(selectedEl.id, {
                              borderWidth: Number(e.target.value) || 0,
                              borderStyle: Number(e.target.value) > 0 ? "solid" : "none",
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="body-xs text-muted-foreground">Border color</label>
                        <ColorPickerInput
                          value={selectedStyle.borderColor ?? "#E5E7EB"}
                          onChange={(e) =>
                            updateElementStyle(selectedEl.id, { borderColor: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="body-xs text-muted-foreground">Shadow</label>
                      <Select
                        value={selectedStyle.boxShadow ?? "none"}
                        onChange={(e) =>
                          updateElementStyle(selectedEl.id, {
                            boxShadow: e.target.value === "none" ? undefined : e.target.value,
                          })
                        }
                      >
                        <option value="none">None</option>
                        <option value="0 2px 8px rgba(0,0,0,0.08)">Soft</option>
                        <option value="0 10px 25px rgba(0,0,0,0.14)">Medium</option>
                        <option value="0 24px 48px rgba(0,0,0,0.24)">Deep</option>
                      </Select>
                    </div>
                  </div>
                )}
              </div>
            )}

            {selectedEl && selectedLayout && activeInspectorTab === "layout" && (
              <div className="space-y-4">
                {/* Align & Distribute Bar */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Align &amp; Distribute
                  </p>
                  <div className="grid grid-cols-6 gap-1 rounded-lg bg-muted p-1">
                    <button type="button" title="Align Left" onClick={() => alignSelected("left")} className="flex cursor-pointer justify-center rounded p-1.5 hover:bg-card"><AlignStartVertical className="h-3.5 w-3.5" /></button>
                    <button type="button" title="Align Center H" onClick={() => alignSelected("centerH")} className="flex cursor-pointer justify-center rounded p-1.5 hover:bg-card"><AlignCenterVertical className="h-3.5 w-3.5" /></button>
                    <button type="button" title="Align Right" onClick={() => alignSelected("right")} className="flex cursor-pointer justify-center rounded p-1.5 hover:bg-card"><AlignEndVertical className="h-3.5 w-3.5" /></button>
                    <button type="button" title="Align Top" onClick={() => alignSelected("top")} className="flex cursor-pointer justify-center rounded p-1.5 hover:bg-card"><AlignStartHorizontal className="h-3.5 w-3.5" /></button>
                    <button type="button" title="Align Middle V" onClick={() => alignSelected("centerV")} className="flex cursor-pointer justify-center rounded p-1.5 hover:bg-card"><AlignCenterHorizontal className="h-3.5 w-3.5" /></button>
                    <button type="button" title="Align Bottom" onClick={() => alignSelected("bottom")} className="flex cursor-pointer justify-center rounded p-1.5 hover:bg-card"><AlignEndHorizontal className="h-3.5 w-3.5" /></button>
                  </div>
                  {selectedIds.length >= 3 && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <Button size="slim" variant="outline" onClick={() => distributeSelected("horizontal")}>
                        <AlignHorizontalSpaceAround className="h-3.5 w-3.5" />
                        <span>Distribute H</span>
                      </Button>
                      <Button size="slim" variant="outline" onClick={() => distributeSelected("vertical")}>
                        <AlignVerticalSpaceAround className="h-3.5 w-3.5" />
                        <span>Distribute V</span>
                      </Button>
                    </div>
                  )}
                </div>

                {/* Breakpoint Override Reset (Tablet / Mobile) */}
                {breakpoint !== "desktop" && (selectedEl.layout[breakpoint] || selectedEl.style[breakpoint]) && (
                  <div className="flex items-center justify-between rounded-lg bg-info-subtle px-2.5 py-2 text-info-subtle-foreground">
                    <span className="body-xs font-medium capitalize">{breakpoint} override active</span>
                    <button
                      type="button"
                      onClick={() => resetBreakpointOverrides(selectedEl.id)}
                      className="body-xs inline-flex cursor-pointer items-center gap-1 underline"
                    >
                      <RotateCcw className="h-3 w-3" /> Reset
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="body-xs text-muted-foreground">X (px)</label>
                    <Input
                      type="number"
                      value={selectedLayout.x}
                      onChange={(e) =>
                        updateElementLayout(selectedEl.id, { x: Number(e.target.value) || 0 })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="body-xs text-muted-foreground">Y (px)</label>
                    <Input
                      type="number"
                      value={selectedLayout.y}
                      onChange={(e) =>
                        updateElementLayout(selectedEl.id, { y: Number(e.target.value) || 0 })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="body-xs text-muted-foreground">Width (px)</label>
                    <Input
                      type="number"
                      value={selectedLayout.width.value}
                      onChange={(e) =>
                        updateElementLayout(selectedEl.id, {
                          width: { ...selectedLayout.width, value: Math.max(16, Number(e.target.value) || 16) },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="body-xs text-muted-foreground">Height (px)</label>
                    <Input
                      type="number"
                      value={selectedLayout.height.value}
                      onChange={(e) =>
                        updateElementLayout(selectedEl.id, {
                          height: { ...selectedLayout.height, value: Math.max(12, Number(e.target.value) || 12) },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="body-xs text-muted-foreground">Rotation (°)</label>
                    <Input
                      type="number"
                      value={selectedLayout.rotation}
                      onChange={(e) =>
                        updateElementLayout(selectedEl.id, { rotation: Number(e.target.value) || 0 })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="body-xs text-muted-foreground">Z-Index</label>
                    <Input
                      type="number"
                      value={selectedLayout.zIndex}
                      onChange={(e) =>
                        updateElementLayout(selectedEl.id, { zIndex: Number(e.target.value) || 1 })
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {selectedEl && activeInspectorTab === "settings" && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="body-xs text-muted-foreground">Element Name</label>
                  <Input
                    value={selectedEl.name}
                    onChange={(e) => renameElement(selectedEl.id, e.target.value)}
                  />
                </div>
                <div className="space-y-1 border-t border-border pt-3">
                  <label className="body-xs font-semibold text-muted-foreground">
                    Dynamic Data Binding (Products)
                  </label>
                  <Select
                    value={
                      selectedEl.binding?.props[selectedEl.type === "image" ? "src" : "text"] ?? ""
                    }
                    onChange={(e) => {
                      const propKey = selectedEl.type === "image" ? "src" : "text";
                      updateElementBinding(selectedEl.id, propKey, e.target.value || null);
                    }}
                  >
                    <option value="">None (Static)</option>
                    {selectedEl.type === "image" ? (
                      <option value="product.images[0]">product.images[0]</option>
                    ) : (
                      <>
                        <option value="product.name">product.name</option>
                        <option value="product.price">product.price</option>
                        <option value="product.description">product.description</option>
                      </>
                    )}
                  </Select>
                </div>
              </div>
            )}

            {selectedEl && activeInspectorTab === "interactions" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Click Link Target
                  </p>
                  <Select
                    value={selectedEl.link?.type ?? "none"}
                    onChange={(e) => {
                      const t = e.target.value;
                      if (t === "none") updateElementLink(selectedEl.id, undefined);
                      else if (t === "page")
                        updateElementLink(selectedEl.id, {
                          type: "page",
                          pageId: doc.pages[0]?.id ?? "",
                        });
                      else if (t === "url")
                        updateElementLink(selectedEl.id, { type: "url", url: "https://", newTab: true });
                      else if (t === "email")
                        updateElementLink(selectedEl.id, { type: "email", email: "" });
                      else if (t === "phone")
                        updateElementLink(selectedEl.id, { type: "phone", phone: "+994" });
                      else if (t === "scrollTop")
                        updateElementLink(selectedEl.id, { type: "scrollTop" });
                    }}
                  >
                    <option value="none">No Link</option>
                    <option value="page">Internal Page</option>
                    <option value="url">External URL</option>
                    <option value="email">Email (mailto)</option>
                    <option value="phone">Phone (tel)</option>
                    <option value="scrollTop">Scroll to Top</option>
                  </Select>

                  {selectedEl.link?.type === "page" && (
                    <Select
                      value={selectedEl.link.pageId}
                      onChange={(e) =>
                        updateElementLink(selectedEl.id, { type: "page", pageId: e.target.value })
                      }
                    >
                      {doc.pages.map((pg) => (
                        <option key={pg.id} value={pg.id}>
                          {pg.name} ({pg.route})
                        </option>
                      ))}
                    </Select>
                  )}

                  {selectedEl.link?.type === "url" && (
                    <Input
                      value={selectedEl.link.url}
                      onChange={(e) =>
                        updateElementLink(selectedEl.id, {
                          ...(selectedEl.link as Extract<LinkTarget, { type: "url" }>),
                          url: e.target.value,
                        })
                      }
                      placeholder="https://example.com"
                    />
                  )}

                  {selectedEl.link?.type === "email" && (
                    <Input
                      value={selectedEl.link.email}
                      onChange={(e) =>
                        updateElementLink(selectedEl.id, { type: "email", email: e.target.value })
                      }
                      placeholder="info@store.az"
                    />
                  )}

                  {selectedEl.link?.type === "phone" && (
                    <Input
                      value={selectedEl.link.phone}
                      onChange={(e) =>
                        updateElementLink(selectedEl.id, { type: "phone", phone: e.target.value })
                      }
                      placeholder="+994501234567"
                    />
                  )}
                </div>

                <div className="space-y-2 border-t border-border pt-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Entrance Animation
                  </p>
                  <Select
                    value={selectedEl.animation?.entrance?.effect ?? "none"}
                    onChange={(e) => {
                      const eff = e.target.value;
                      if (eff === "none") {
                        updateElementAnimation(selectedEl.id, undefined);
                      } else {
                        updateElementAnimation(selectedEl.id, {
                          entrance: {
                            effect: eff as "fade" | "slide" | "zoom" | "bounce" | "flip",
                            duration: 500,
                            delay: 0,
                            once: true,
                          },
                        });
                      }
                    }}
                  >
                    <option value="none">None</option>
                    <option value="fade">Fade In</option>
                    <option value="slide">Slide Up</option>
                    <option value="zoom">Zoom In</option>
                    <option value="bounce">Bounce</option>
                  </Select>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Add 301 / 302 Redirect Modal */}
      <Modal open={redirectOpen} title="Add URL Redirect" onClose={() => setRedirectOpen(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!redirectFrom.trim() || !redirectTo.trim()) return;
            addRedirect(redirectFrom.trim(), redirectTo.trim(), redirectStatus);
            setRedirectOpen(false);
            setToast(`${redirectStatus} Redirect added`);
          }}
          className="space-y-3.5"
        >
          <div className="space-y-1">
            <label className="body-sm font-medium">From path</label>
            <Input
              required
              value={redirectFrom}
              onChange={(e) => setRedirectFrom(e.target.value)}
              placeholder="/kohne-sehife"
              className="font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium">To path</label>
            <Input
              required
              value={redirectTo}
              onChange={(e) => setRedirectTo(e.target.value)}
              placeholder="/yeni-sehife"
              className="font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium">Status code</label>
            <Select
              value={String(redirectStatus)}
              onChange={(e) => setRedirectStatus(Number(e.target.value) as 301 | 302)}
            >
              <option value="301">301 — Permanent Redirect</option>
              <option value="302">302 — Temporary Redirect</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setRedirectOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Redirect</Button>
          </div>
        </form>
      </Modal>

      {/* Version History Modal */}
      <Modal open={historyOpen} title="Published Version History" onClose={() => setHistoryOpen(false)}>
        {versions.length === 0 ? (
          <p className="body-sm text-muted-foreground">
            Hələ dərc olunmuş versiya yoxdur. Publish etdikdə tarixçə burada yaranacaq.
          </p>
        ) : (
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {versions.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5"
              >
                <div>
                  <p className="body-sm font-semibold">
                    v{v.version_number} · {v.label}
                  </p>
                  <p className="body-xs font-mono text-muted-foreground">
                    {new Date(v.created_at).toLocaleString()}
                  </p>
                </div>
                <Button size="slim" variant="outline" onClick={() => void handleRestoreVersion(v.id)}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restore</span>
                </Button>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Keyboard Shortcuts Cheat-Sheet Modal (Ctrl+/) */}
      <Modal open={shortcutsOpen} title="Keyboard Shortcuts" onClose={() => setShortcutsOpen(false)}>
        <div className="grid grid-cols-2 gap-2 text-xs">
          {[
            ["Ctrl + Z / Y", "Undo / Redo"],
            ["Ctrl + S", "Save Draft"],
            ["Ctrl + C / X / V", "Copy / Cut / Paste"],
            ["Ctrl + D", "Duplicate"],
            ["Arrow / Shift+Arrow", "Nudge 1px / 10px"],
            ["Delete / Backspace", "Delete selected"],
            ["Ctrl + ] / [", "Bring Forward / Back"],
            ["Ctrl + L", "Lock / Unlock"],
            ["Ctrl + Shift + H", "Hide on breakpoint"],
            ["Ctrl + A", "Select all in section"],
            ["Ctrl + Wheel", "Zoom canvas"],
            ["Double-click text", "Inline rich text edit"],
          ].map(([keys, desc]) => (
            <div key={keys} className="flex items-center justify-between rounded-lg border border-border px-2.5 py-1.5">
              <span className="font-mono font-semibold">{keys}</span>
              <span className="text-muted-foreground">{desc}</span>
            </div>
          ))}
        </div>
      </Modal>

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
}
