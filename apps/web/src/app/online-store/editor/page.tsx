"use client";

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Code2,
  Columns2,
  Columns3,
  Columns4,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  Heading,
  HelpCircle,
  Image as ImageIcon,
  ImagePlus,
  LayoutGrid,
  LayoutList,
  Loader2,
  Megaphone,
  MessageSquareQuote,
  Monitor,
  MousePointerClick,
  Paintbrush,
  Palette,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Tablet,
  Tag,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import {
  StorefrontRenderer,
  type StorefrontProduct,
  type StorefrontThemeConfig,
} from "@/components/storefront/storefront-renderer";
import {
  Button,
  ColorPickerInput,
  FileInput,
  Input,
  Modal,
  Select,
  Textarea,
  Toast,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { getSession } from "@/lib/session";
import {
  autoDetectPagesFromBundle,
  createCanvasElement,
  createSection,
  normalizeRoutePath,
  PRESET_THEMES,
  type CanvasElement,
  type CanvasElementKind,
  type SectionLayout,
  type SectionType,
  type StorefrontPageConfig,
  type StorefrontSection,
} from "@/lib/themes";
import { uploadLocalImages } from "@/lib/upload";
import { cn } from "@/lib/utils";

interface TenantData {
  id: string;
  name: string;
  slug: string;
  currency: string;
  theme_config: StorefrontThemeConfig;
}

interface StorefrontPreviewData {
  categories: Array<{ id: string; name: string; slug: string }>;
  products: StorefrontProduct[];
}

const BASIC_ELEMENTS_TILES: Array<{
  id: string;
  kind: CanvasElementKind;
  label: string;
  icon: typeof Type;
  overrides?: Partial<CanvasElement>;
}> = [
  {
    id: "title",
    kind: "text",
    label: "Title",
    icon: Heading,
    overrides: {
      content: "Modern & Elegant",
      fontSize: 32,
      fontWeight: "700",
      width: 320,
      height: 54,
    },
  },
  {
    id: "text",
    kind: "text",
    label: "Text",
    icon: Type,
    overrides: {
      content: "İki dəfə klikləyib mətni dəyişin",
      fontSize: 15,
      fontWeight: "400",
      width: 280,
      height: 60,
    },
  },
  { id: "image", kind: "image", label: "Image", icon: ImageIcon },
  { id: "button", kind: "button", label: "Button", icon: MousePointerClick },
  { id: "shape", kind: "shape", label: "Box", icon: Square },
  { id: "badge", kind: "badge", label: "Badge", icon: Tag },
];

const SECTION_TILES: Array<{
  type: SectionType;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { type: "hero", label: "Hero Banner", icon: Sparkles },
  { type: "featured_products", label: "Products Grid", icon: ShoppingBag },
  { type: "image_block", label: "Gallery Image", icon: ImagePlus },
  { type: "text_box", label: "Text Block", icon: FileText },
  { type: "features_grid", label: "Features", icon: LayoutGrid },
  { type: "banner_cta", label: "Promo CTA", icon: Megaphone },
  { type: "testimonials", label: "Reviews", icon: MessageSquareQuote },
  { type: "faq", label: "FAQ List", icon: HelpCircle },
  { type: "custom_template", label: "Embed Code", icon: Code2 },
];

export default function ThemeVisualEditorPage() {
  const router = useRouter();
  const [tenant, setTenant] = useState<TenantData | null>(null);
  const [previewData, setPreviewData] = useState<StorefrontPreviewData>({
    categories: [],
    products: [],
  });

  const [config, setConfig] = useState<StorefrontThemeConfig>({});
  const [pages, setPages] = useState<StorefrontPageConfig[]>([]);
  const [historyPast, setHistoryPast] = useState<StorefrontPageConfig[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<StorefrontPageConfig[][]>([]);
  const [dirty, setDirty] = useState(false);

  const [activePageId, setActivePageId] = useState<string>("page-home");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);

  // Studio UI states (WeWeb + Weebly style)
  const [leftTab, setLeftTab] = useState<"elements" | "navigator" | "pages" | "theme">("elements");
  const [rightTab, setRightTab] = useState<"style" | "settings">("style");
  const [previewMode, setPreviewMode] = useState(false);
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [navSearch, setNavSearch] = useState("");
  const [collapsedSecIds, setCollapsedSecIds] = useState<Record<string, boolean>>({});

  const [newPageOpen, setNewPageOpen] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState("");
  const [newPagePath, setNewPagePath] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const s = getSession();
    if (!s) {
      router.replace("/login");
      return;
    }

    apiFetch<TenantData>("/tenants/current")
      .then(async (t) => {
        setTenant(t);
        const tc = t.theme_config ?? {};
        const fallback = PRESET_THEMES[0]!;
        const detectedPages = autoDetectPagesFromBundle({
          pages: tc.pages,
          sections: tc.sections,
        });

        setConfig({
          themeId: tc.themeId ?? fallback.id,
          themeName: tc.themeName ?? fallback.name,
          primaryColor: tc.primaryColor ?? fallback.tokens.primaryColor,
          accentColor: tc.accentColor ?? fallback.tokens.accentColor,
          bgColor: tc.bgColor ?? fallback.tokens.bgColor,
          textColor: tc.textColor ?? fallback.tokens.textColor,
          fontFamily: tc.fontFamily ?? "sans",
          radius: tc.radius ?? "0.5rem",
          whatsappPhone: tc.whatsappPhone ?? "",
          customCss: tc.customCss ?? "",
        });
        setPages(detectedPages);
        const firstPage = detectedPages[0]!;
        setActivePageId(firstPage.id);
        setSelectedId(firstPage.sections[0]?.id ?? null);

        const sf = await apiFetch<{
          categories: Array<{ id: string; name: string; slug: string }>;
          products: StorefrontProduct[];
        }>(`/storefront/${t.slug}`, { auth: false });
        setPreviewData({ categories: sf.categories, products: sf.products });
      })
      .catch(console.error);
  }, [router]);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const sections = activePage?.sections ?? [];
  const selectedSection = sections.find((s) => s.id === selectedId) ?? null;
  const selectedElements: CanvasElement[] = Array.isArray(selectedSection?.settings._elements)
    ? (selectedSection.settings._elements as CanvasElement[])
    : [];
  const selectedElement = selectedElements.find((el) => el.id === selectedElementId) ?? null;

  const commitPages = useCallback(
    (updater: (prev: StorefrontPageConfig[]) => StorefrontPageConfig[], recordHistory = true) => {
      setDirty(true);
      setPages((prev) => {
        const next = updater(prev);
        if (recordHistory) {
          setHistoryPast((past) => [...past.slice(-29), prev]);
          setHistoryFuture([]);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1]!;
      setPages((current) => {
        setHistoryFuture((f) => [current, ...f.slice(0, 29)]);
        return previous;
      });
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0]!;
      setPages((current) => {
        setHistoryPast((p) => [...p.slice(-29), current]);
        return next;
      });
      return future.slice(1);
    });
  }, []);

  const setActivePageSections = useCallback(
    (updater: (prev: StorefrontSection[]) => StorefrontSection[], recordHistory = true) => {
      if (!activePage) return;
      commitPages(
        (prevPages) =>
          prevPages.map((pg) =>
            pg.id === activePage.id ? { ...pg, sections: updater(pg.sections) } : pg
          ),
        recordHistory
      );
    },
    [activePage, commitPages]
  );

  const updateSectionFieldById = useCallback(
    (sectionId: string, key: string, value: unknown) => {
      setActivePageSections((prev) =>
        prev.map((s) =>
          s.id === sectionId ? { ...s, settings: { ...s.settings, [key]: value } } : s
        )
      );
    },
    [setActivePageSections]
  );

  const updateSectionSetting = (key: string, value: unknown) => {
    if (!selectedId) return;
    updateSectionFieldById(selectedId, key, value);
  };

  const updateSectionLayout = useCallback(
    (sectionId: string, patch: Partial<SectionLayout>, recordHistory = false) => {
      setActivePageSections(
        (prev) =>
          prev.map((s) => {
            if (s.id !== sectionId) return s;
            const currentLayout = (s.settings._layout as SectionLayout | undefined) ?? {};
            return {
              ...s,
              settings: { ...s.settings, _layout: { ...currentLayout, ...patch } },
            };
          }),
        recordHistory
      );
    },
    [setActivePageSections]
  );

  const resetSectionLayout = useCallback(
    (sectionId: string) => {
      setActivePageSections((prev) =>
        prev.map((s) => {
          if (s.id !== sectionId) return s;
          const nextSettings = { ...s.settings };
          delete nextSettings._layout;
          return { ...s, settings: nextSettings };
        })
      );
      setToast("Section size & position reset");
    },
    [setActivePageSections]
  );

  const addFreeElement = useCallback(
    (
      kind: CanvasElementKind,
      overrides?: Partial<CanvasElement>,
      targetSectionId?: string
    ) => {
      const secId = targetSectionId ?? selectedId ?? sections[0]?.id;
      if (!secId) {
        setToast("Əvvəlcə səhifəyə bir bölmə əlavə edin");
        return;
      }
      const created = createCanvasElement(kind, overrides);
      setActivePageSections((prev) =>
        prev.map((s) => {
          if (s.id !== secId) return s;
          const list = Array.isArray(s.settings._elements)
            ? (s.settings._elements as CanvasElement[])
            : [];
          return { ...s, settings: { ...s.settings, _elements: [...list, created] } };
        })
      );
      setSelectedId(secId);
      setSelectedElementId(created.id);
      setPreviewMode(false);
    },
    [sections, selectedId, setActivePageSections]
  );

  const handleAddSection = useCallback(
    (type: SectionType, insertAtIdx?: number) => {
      const created = createSection(type);
      setActivePageSections((prev) => {
        if (insertAtIdx === undefined || insertAtIdx < 0 || insertAtIdx >= prev.length) {
          return [...prev, created];
        }
        const next = [...prev];
        next.splice(insertAtIdx + 1, 0, created);
        return next;
      });
      setSelectedId(created.id);
      setSelectedElementId(null);
      setPreviewMode(false);
    },
    [setActivePageSections]
  );

  const handleDropPaletteItem = useCallback(
    (sectionId: string, sectionIdx: number, payload: string, relX: number, relY: number) => {
      try {
        const parsed = JSON.parse(payload) as
          | { mode: "element"; kind: CanvasElementKind; overrides?: Partial<CanvasElement> }
          | { mode: "section"; type: SectionType };
        if (parsed.mode === "element") {
          addFreeElement(
            parsed.kind,
            { ...(parsed.overrides ?? {}), x: relX, y: relY },
            sectionId
          );
          setToast(`Dropped ${parsed.kind} at (${relX}, ${relY})`);
        } else if (parsed.mode === "section") {
          handleAddSection(parsed.type, sectionIdx);
          setToast(`Inserted ${parsed.type.replace("_", " ")} section`);
        }
      } catch {
        // Ignore invalid payload
      }
    },
    [addFreeElement, handleAddSection]
  );

  const updateCanvasElement = useCallback(
    (sectionId: string, elementId: string, patch: Partial<CanvasElement>, recordHistory = false) => {
      setActivePageSections(
        (prev) =>
          prev.map((s) => {
            if (s.id !== sectionId) return s;
            const list = Array.isArray(s.settings._elements)
              ? (s.settings._elements as CanvasElement[])
              : [];
            return {
              ...s,
              settings: {
                ...s.settings,
                _elements: list.map((el) => (el.id === elementId ? { ...el, ...patch } : el)),
              },
            };
          }),
        recordHistory
      );
    },
    [setActivePageSections]
  );

  const duplicateCanvasElement = useCallback(
    (sectionId: string, el: CanvasElement) => {
      const copy: CanvasElement = {
        ...el,
        id: `el-${el.kind}-${Date.now().toString().slice(-5)}`,
        x: el.x + 24,
        y: el.y + 24,
      };
      setActivePageSections((prev) =>
        prev.map((s) => {
          if (s.id !== sectionId) return s;
          const list = Array.isArray(s.settings._elements)
            ? (s.settings._elements as CanvasElement[])
            : [];
          return { ...s, settings: { ...s.settings, _elements: [...list, copy] } };
        })
      );
      setSelectedId(sectionId);
      setSelectedElementId(copy.id);
    },
    [setActivePageSections]
  );

  const deleteCanvasElement = useCallback(
    (sectionId: string, elementId: string) => {
      setActivePageSections((prev) =>
        prev.map((s) => {
          if (s.id !== sectionId) return s;
          const list = Array.isArray(s.settings._elements)
            ? (s.settings._elements as CanvasElement[])
            : [];
          return {
            ...s,
            settings: { ...s.settings, _elements: list.filter((el) => el.id !== elementId) },
          };
        })
      );
      if (selectedElementId === elementId) setSelectedElementId(null);
    },
    [selectedElementId, setActivePageSections]
  );

  const moveSection = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= sections.length || fromIdx === toIdx) return;
    setActivePageSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      if (moved) next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const toggleVisibility = (id: string) => {
    setActivePageSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s))
    );
  };

  const duplicateSection = (sec: StorefrontSection) => {
    const copy: StorefrontSection = {
      ...JSON.parse(JSON.stringify(sec)),
      id: `sec-${sec.type}-${Date.now().toString().slice(-5)}`,
    };
    setActivePageSections((prev) => [...prev, copy]);
    setSelectedId(copy.id);
    setSelectedElementId(null);
  };

  const deleteSection = useCallback(
    (id: string) => {
      setActivePageSections((prev) => prev.filter((s) => s.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
        setSelectedElementId(null);
      }
    },
    [selectedId, setActivePageSections]
  );

  const handleUploadSectionImage = async (
    e: ChangeEvent<HTMLInputElement>,
    fieldKey = "imageUrl"
  ) => {
    if (!e.target.files?.length) return;
    setUploadingImg(true);
    try {
      const urls = await uploadLocalImages(e.target.files);
      if (urls[0]) {
        updateSectionSetting(fieldKey, urls[0]);
        setToast("Image uploaded");
      }
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const handleUploadElementImage = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length || !selectedId || !selectedElementId) return;
    setUploadingImg(true);
    try {
      const urls = await uploadLocalImages(e.target.files);
      if (urls[0]) {
        updateCanvasElement(selectedId, selectedElementId, { imageUrl: urls[0] }, true);
        setToast("Element image uploaded");
      }
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  // Studio Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (isEditingText) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        if (isEditingText) return;
        e.preventDefault();
        handleRedo();
        return;
      }
      if (isEditingText || previewMode) return;

      if (e.key === "Escape") {
        setSelectedElementId(null);
        setSelectedId(null);
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedId && selectedElementId) {
          e.preventDefault();
          deleteCanvasElement(selectedId, selectedElementId);
        } else if (selectedId) {
          e.preventDefault();
          deleteSection(selectedId);
        }
        return;
      }
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        if (selectedId && selectedElement) {
          e.preventDefault();
          updateCanvasElement(selectedId, selectedElement.id, {
            x: selectedElement.x + dx,
            y: selectedElement.y + dy,
          });
        } else if (selectedSection) {
          e.preventDefault();
          const cur = (selectedSection.settings._layout as SectionLayout | undefined) ?? {};
          updateSectionLayout(selectedSection.id, {
            offsetX: (cur.offsetX ?? 0) + dx,
            offsetY: (cur.offsetY ?? 0) + dy,
          });
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    deleteCanvasElement,
    deleteSection,
    handleRedo,
    handleUndo,
    previewMode,
    selectedElement,
    selectedElementId,
    selectedId,
    selectedSection,
    updateCanvasElement,
    updateSectionLayout,
  ]);

  const handleCreatePage = (e: FormEvent) => {
    e.preventDefault();
    const title = newPageTitle.trim();
    const path = normalizeRoutePath(
      newPagePath || `/${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
    );
    if (!title) return;
    const created: StorefrontPageConfig = {
      id: `page-${Date.now().toString().slice(-5)}`,
      title,
      path,
      sections: [
        createSection("text_box", {
          heading: title,
          body: `${title} səhifəsi üçün məzmununuzu redaktordan fərdiləşdirin.`,
        }),
      ],
    };
    commitPages((prev) => [...prev, created]);
    setActivePageId(created.id);
    setSelectedId(created.sections[0]?.id ?? null);
    setSelectedElementId(null);
    setNewPageTitle("");
    setNewPagePath("");
    setNewPageOpen(false);
    setLeftTab("navigator");
    setToast(`Page "${title}" (${path}) created`);
  };

  const updatePageMeta = (
    pageId: string,
    patch: Partial<Pick<StorefrontPageConfig, "title" | "path">>
  ) => {
    commitPages((prev) =>
      prev.map((pg) =>
        pg.id === pageId
          ? {
              ...pg,
              title: patch.title ?? pg.title,
              path: patch.path !== undefined ? normalizeRoutePath(patch.path) : pg.path,
            }
          : pg
      )
    );
  };

  const deletePage = (pageId: string) => {
    if (pages.length <= 1) return;
    const remaining = pages.filter((p) => p.id !== pageId);
    commitPages(() => remaining);
    if (activePageId === pageId && remaining[0]) {
      setActivePageId(remaining[0].id);
      setSelectedId(remaining[0].sections[0]?.id ?? null);
      setSelectedElementId(null);
    }
    setToast("Page route removed");
  };

  const handleSavePublish = async () => {
    setSaving(true);
    try {
      const homePage = pages.find((p) => p.path === "/") ?? pages[0];
      await apiFetch("/tenants/current", {
        method: "PATCH",
        body: JSON.stringify({
          themeConfig: {
            ...config,
            sections: homePage?.sections ?? sections,
            pages,
          },
        }),
      });
      setDirty(false);
      setToast("Website published live");
    } finally {
      setSaving(false);
    }
  };

  const handleExportBundle = () => {
    const fallback = PRESET_THEMES[0]!;
    const homePage = pages.find((p) => p.path === "/") ?? pages[0];
    const bundle = {
      schemaVersion: "1.0",
      id: config.themeId ?? "custom-theme",
      name: config.themeName ?? "Custom Vendora Theme",
      category: "Custom",
      tokens: {
        primaryColor: config.primaryColor ?? fallback.tokens.primaryColor,
        accentColor: config.accentColor ?? fallback.tokens.accentColor,
        bgColor: config.bgColor ?? fallback.tokens.bgColor,
        textColor: config.textColor ?? fallback.tokens.textColor,
        fontFamily: config.fontFamily ?? "sans",
        radius: config.radius ?? "0.5rem",
      },
      customCss: config.customCss ?? "",
      sections: homePage?.sections ?? sections,
      pages,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${bundle.id}.vendora.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!tenant) {
    return (
      <div className="body-sm flex h-screen items-center justify-center bg-background text-muted-foreground">
        Website Builder yüklənir...
      </div>
    );
  }

  const liveThemeConfig: StorefrontThemeConfig = {
    ...config,
    sections,
    pages,
  };

  const filteredNavSections = sections.filter((s) =>
    navSearch.trim()
      ? s.type.replace("_", " ").toLowerCase().includes(navSearch.toLowerCase()) ||
        (Array.isArray(s.settings._elements) &&
          (s.settings._elements as CanvasElement[]).some((el) =>
            (el.content ?? el.kind).toLowerCase().includes(navSearch.toLowerCase())
          ))
      : true
  );

  const selectedSecLayout = (selectedSection?.settings._layout as SectionLayout | undefined) ?? {};

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-muted/40 text-foreground">
      {/* TOP STUDIO BAR (WeWeb-inspired crisp toolbar) */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-3">
        {/* Left: Exit + Mode Icons + Page Selector + Saved Status */}
        <div className="flex items-center gap-2">
          <Link href="/online-store">
            <Button size="slim" variant="ghost" title="Back to Online Store" className="rounded-lg">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>

          <div className="h-5 w-px bg-border" />

          <div className="flex items-center gap-0.5 rounded-lg bg-muted p-0.5">
            {[
              { id: "elements" as const, icon: Plus, label: "Elements" },
              { id: "navigator" as const, icon: LayoutList, label: "Navigator" },
              { id: "pages" as const, icon: FileText, label: "Pages" },
              { id: "theme" as const, icon: Palette, label: "Theme" },
            ].map((t) => {
              const IconComp = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLeftTab(t.id)}
                  title={t.label}
                  className={cn(
                    "flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition",
                    leftTab === t.id
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <IconComp className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">{t.label}</span>
                </button>
              );
            })}
          </div>

          <Select
            value={activePage?.id ?? ""}
            onChange={(e) => {
              const next = pages.find((p) => p.id === e.target.value);
              if (next) {
                setActivePageId(next.id);
                setSelectedId(next.sections[0]?.id ?? null);
                setSelectedElementId(null);
              }
            }}
            className="body-xs h-8 w-40 rounded-lg"
          >
            {pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.path})
              </option>
            ))}
          </Select>

          <span
            className={cn(
              "hidden rounded-full px-2.5 py-0.5 text-[11px] font-medium sm:inline-flex",
              dirty
                ? "bg-warning-subtle text-warning-subtle-foreground"
                : "bg-success-subtle text-success-subtle-foreground"
            )}
          >
            {dirty ? "Unsaved" : "Saved"}
          </span>
        </div>

        {/* Center: Undo/Redo + Edit/Preview + Viewport Switcher */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              disabled={historyPast.length === 0}
              onClick={handleUndo}
              title="Undo (Ctrl+Z)"
              className="cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={historyFuture.length === 0}
              onClick={handleRedo}
              title="Redo (Ctrl+Y)"
              className="cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Edit vs Preview Mode Toggle */}
          <div className="flex items-center gap-0.5 rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => setPreviewMode(false)}
              title="Edit mode"
              className={cn(
                "cursor-pointer rounded-md p-1.5 transition",
                !previewMode
                  ? "bg-info-subtle text-info-subtle-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode(true)}
              title="Live preview mode"
              className={cn(
                "cursor-pointer rounded-md p-1.5 transition",
                previewMode
                  ? "bg-info-subtle text-info-subtle-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Viewport Switcher */}
          <div className="hidden items-center gap-0.5 rounded-lg border border-border bg-background p-0.5 sm:flex">
            {[
              { id: "desktop" as const, icon: Monitor, label: "Desktop" },
              { id: "tablet" as const, icon: Tablet, label: "Tablet" },
              { id: "mobile" as const, icon: Smartphone, label: "Mobile" },
            ].map((v) => {
              const IconComp = v.icon;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setViewport(v.id)}
                  title={v.label}
                  className={cn(
                    "cursor-pointer rounded-md p-1.5 transition",
                    viewport === v.id
                      ? "bg-success-subtle text-success-subtle-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <IconComp className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Export + Publish */}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleExportBundle}
            className="hidden sm:inline-flex"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </Button>
          <Button size="sm" variant="primary" onClick={handleSavePublish} disabled={saving}>
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "Publishing..." : "Publish"}</span>
          </Button>
        </div>
      </header>

      {/* 3-PANE STUDIO WORKSPACE */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT PANEL: Elements 2-Col Drag Grid | WeWeb Navigator Tree | Pages | Theme */}
        {!previewMode && (
          <aside className="flex w-72 shrink-0 flex-col border-r border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
              <p className="heading-xs capitalize">
                {leftTab === "elements"
                  ? "Elements"
                  : leftTab === "navigator"
                    ? "Navigator"
                    : leftTab === "pages"
                      ? "Pages & Routes"
                      : "Theme Design"}
              </p>
              <span className="body-xs text-muted-foreground">
                {leftTab === "elements" ? "Drag or click" : `${sections.length} blocks`}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {/* 1. WEEBLY-STYLE 2-COLUMN DRAGGABLE ELEMENTS GRID */}
              {leftTab === "elements" && (
                <div className="space-y-4">
                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Basic (Drag onto canvas)
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {BASIC_ELEMENTS_TILES.map((tile) => {
                        const IconComp = tile.icon;
                        return (
                          <button
                            key={tile.id}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                "application/x-vendora-palette",
                                JSON.stringify({
                                  mode: "element",
                                  kind: tile.kind,
                                  overrides: tile.overrides,
                                })
                              );
                              e.dataTransfer.effectAllowed = "copy";
                            }}
                            onClick={() => addFreeElement(tile.kind, tile.overrides)}
                            className="group flex cursor-grab flex-col items-center justify-center gap-1.5 rounded-xl border border-border bg-muted/40 px-2 py-3.5 text-center transition hover:border-ring hover:bg-card hover:shadow-xs active:cursor-grabbing"
                          >
                            <IconComp className="h-5 w-5 text-muted-foreground transition group-hover:text-foreground" />
                            <span className="body-xs font-medium">{tile.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Sections &amp; Store
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {SECTION_TILES.map((tile) => {
                        const IconComp = tile.icon;
                        return (
                          <button
                            key={tile.type}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                "application/x-vendora-palette",
                                JSON.stringify({ mode: "section", type: tile.type })
                              );
                              e.dataTransfer.effectAllowed = "copy";
                            }}
                            onClick={() => handleAddSection(tile.type)}
                            className="group flex cursor-grab flex-col items-center justify-center gap-1.5 rounded-xl border border-border bg-muted/40 px-2 py-3 text-center transition hover:border-ring hover:bg-card hover:shadow-xs active:cursor-grabbing"
                          >
                            <IconComp className="h-4 w-4 text-muted-foreground transition group-hover:text-foreground" />
                            <span className="body-xs font-medium">{tile.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* 2. WEWEB-STYLE HIERARCHICAL NAVIGATOR TREE */}
              {leftTab === "navigator" && (
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      value={navSearch}
                      onChange={(e) => setNavSearch(e.target.value)}
                      placeholder="Search layers..."
                      className="body-xs h-8 pl-8"
                    />
                  </div>

                  <div className="space-y-1">
                    {filteredNavSections.map((sec, idx) => {
                      const secElements = Array.isArray(sec.settings._elements)
                        ? (sec.settings._elements as CanvasElement[])
                        : [];
                      const isCollapsed = collapsedSecIds[sec.id] ?? false;
                      const isSecSelected = selectedId === sec.id && !selectedElementId;

                      return (
                        <div key={sec.id} className="space-y-0.5">
                          <div
                            draggable
                            onDragStart={() => setDragIndex(idx)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => {
                              if (dragIndex !== null) moveSection(dragIndex, idx);
                              setDragIndex(null);
                            }}
                            onClick={() => {
                              setSelectedId(sec.id);
                              setSelectedElementId(null);
                            }}
                            className={cn(
                              "body-xs group flex cursor-pointer items-center justify-between gap-1 rounded-lg px-2 py-1.5 transition",
                              isSecSelected
                                ? "font-semibold-p bg-info-subtle text-info-subtle-foreground"
                                : "hover:bg-muted",
                              !sec.visible && "opacity-45"
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCollapsedSecIds((prev) => ({
                                    ...prev,
                                    [sec.id]: !isCollapsed,
                                  }));
                                }}
                                className="cursor-pointer rounded p-0.5 hover:bg-black/5"
                              >
                                {secElements.length > 0 ? (
                                  isCollapsed ? (
                                    <ChevronRight className="h-3 w-3" />
                                  ) : (
                                    <ChevronDown className="h-3 w-3" />
                                  )
                                ) : (
                                  <GripVertical className="h-3 w-3 text-muted-foreground" />
                                )}
                              </button>
                              <span className="truncate capitalize">
                                {sec.type.replace("_", " ")}
                              </span>
                            </div>

                            <div
                              className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => moveSection(idx, idx - 1)}
                                className="cursor-pointer rounded p-0.5 hover:bg-black/10"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveSection(idx, idx + 1)}
                                className="cursor-pointer rounded p-0.5 hover:bg-black/10"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleVisibility(sec.id)}
                                className="cursor-pointer rounded p-0.5 hover:bg-black/10"
                              >
                                {sec.visible ? (
                                  <Eye className="h-3 w-3" />
                                ) : (
                                  <EyeOff className="h-3 w-3" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteSection(sec.id)}
                                className="cursor-pointer rounded p-0.5 text-critical-subtle-foreground hover:bg-critical-subtle"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          {/* Nested Child Canvas Elements */}
                          {!isCollapsed && secElements.length > 0 && (
                            <div className="ml-4 space-y-0.5 border-l border-border pl-2">
                              {secElements.map((el) => {
                                const isElSel =
                                  selectedId === sec.id && selectedElementId === el.id;
                                return (
                                  <div
                                    key={el.id}
                                    onClick={() => {
                                      setSelectedId(sec.id);
                                      setSelectedElementId(el.id);
                                    }}
                                    className={cn(
                                      "body-xs group flex cursor-pointer items-center justify-between gap-1 rounded-md px-2 py-1 transition",
                                      isElSel
                                        ? "font-semibold-p bg-info-subtle text-info-subtle-foreground"
                                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                    )}
                                  >
                                    <span className="truncate capitalize">
                                      {el.kind}
                                      {el.content ? `: ${el.content.slice(0, 16)}` : ""}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        deleteCanvasElement(sec.id, el.id);
                                      }}
                                      className="cursor-pointer rounded p-0.5 opacity-0 hover:text-critical-subtle-foreground group-hover:opacity-100"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. PAGES & ROUTES */}
              {leftTab === "pages" && (
                <div className="space-y-2.5">
                  {pages.map((pg) => {
                    const isCurrent = pg.id === activePage?.id;
                    return (
                      <div
                        key={pg.id}
                        onClick={() => {
                          setActivePageId(pg.id);
                          setSelectedId(pg.sections[0]?.id ?? null);
                          setSelectedElementId(null);
                        }}
                        className={cn(
                          "cursor-pointer space-y-2 rounded-xl border p-3 transition",
                          isCurrent ? "border-ring bg-muted/60" : "border-border hover:bg-muted/30"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="body-sm font-semibold-p">{pg.title}</span>
                          </div>
                          {pg.path !== "/" && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deletePage(pg.id);
                              }}
                              className="cursor-pointer rounded p-1 text-critical-subtle-foreground hover:bg-critical-subtle"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <Input
                            value={pg.title}
                            onChange={(e) => updatePageMeta(pg.id, { title: e.target.value })}
                            placeholder="Title"
                            className="body-xs h-7"
                          />
                          <Input
                            value={pg.path}
                            disabled={pg.path === "/"}
                            onChange={(e) => updatePageMeta(pg.id, { path: e.target.value })}
                            placeholder="/route"
                            className="body-xs h-7 font-mono"
                          />
                        </div>
                      </div>
                    );
                  })}

                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2 w-full"
                    onClick={() => setNewPageOpen(true)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add page &amp; route</span>
                  </Button>
                </div>
              )}

              {/* 4. THEME TOKENS & CSS */}
              {leftTab === "theme" && (
                <div className="body-sm space-y-3">
                  <div className="space-y-1">
                    <label className="font-medium-p">Theme name</label>
                    <Input
                      value={config.themeName ?? ""}
                      onChange={(e) => {
                        setDirty(true);
                        setConfig({ ...config, themeName: e.target.value });
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="font-medium-p">Primary</label>
                      <ColorPickerInput
                        value={config.primaryColor ?? "#111827"}
                        onChange={(e) => {
                          setDirty(true);
                          setConfig({ ...config, primaryColor: e.target.value });
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-medium-p">Accent</label>
                      <ColorPickerInput
                        value={config.accentColor ?? "#2563EB"}
                        onChange={(e) => {
                          setDirty(true);
                          setConfig({ ...config, accentColor: e.target.value });
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-medium-p">Background</label>
                      <ColorPickerInput
                        value={config.bgColor ?? "#FFFFFF"}
                        onChange={(e) => {
                          setDirty(true);
                          setConfig({ ...config, bgColor: e.target.value });
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-medium-p">Text</label>
                      <ColorPickerInput
                        value={config.textColor ?? "#111827"}
                        onChange={(e) => {
                          setDirty(true);
                          setConfig({ ...config, textColor: e.target.value });
                        }}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium-p">Typography</label>
                    <Select
                      value={config.fontFamily ?? "sans"}
                      onChange={(e) => {
                        setDirty(true);
                        setConfig({
                          ...config,
                          fontFamily: e.target.value as StorefrontThemeConfig["fontFamily"],
                        });
                      }}
                    >
                      <option value="sans">Inter Sans (Modern)</option>
                      <option value="serif">Editorial Serif (Luxury)</option>
                      <option value="rounded">Soft Rounded</option>
                      <option value="mono">Monospace</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium-p">Custom CSS</label>
                    <Textarea
                      rows={6}
                      value={config.customCss ?? ""}
                      onChange={(e) => {
                        setDirty(true);
                        setConfig({ ...config, customCss: e.target.value });
                      }}
                      placeholder=".vendora-storefront h1 { letter-spacing: -0.02em; }"
                      className="body-xs font-mono"
                    />
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* CENTER STAGE: Responsive Interactive Canvas */}
        <div
          onClick={() => !previewMode && setSelectedElementId(null)}
          className="flex flex-1 justify-center overflow-y-auto bg-muted/50 p-4 sm:p-6"
        >
          <div
            className={cn(
              "h-fit min-h-full overflow-hidden rounded-xl border border-border bg-card shadow-xl transition-all duration-300",
              viewport === "desktop" && "w-full",
              viewport === "tablet" && "w-3xl max-w-full",
              viewport === "mobile" && "w-sm max-w-full"
            )}
          >
            <StorefrontRenderer
              store={tenant}
              categories={previewData.categories}
              products={previewData.products}
              themeConfig={liveThemeConfig}
              currentRoute={activePage?.path ?? "/"}
              editorMode={!previewMode}
              selectedSectionId={selectedId}
              selectedElementId={selectedElementId}
              onSelectSection={(id) => {
                setSelectedId(id);
                setSelectedElementId(null);
              }}
              onSelectElement={(secId, elId) => {
                setSelectedId(secId);
                setSelectedElementId(elId);
              }}
              onUpdateSectionLayout={(secId, patch) => updateSectionLayout(secId, patch)}
              onResetSectionLayout={resetSectionLayout}
              onMoveSection={moveSection}
              onToggleSectionVisible={toggleVisibility}
              onDuplicateSection={duplicateSection}
              onDeleteSection={deleteSection}
              onUpdateSectionField={updateSectionFieldById}
              onUpdateElement={(secId, elId, patch) => updateCanvasElement(secId, elId, patch)}
              onDuplicateElement={duplicateCanvasElement}
              onDeleteElement={deleteCanvasElement}
              onDropPaletteItem={handleDropPaletteItem}
              onNavigateRoute={(targetPath) => {
                const match = pages.find(
                  (p) => normalizeRoutePath(p.path) === normalizeRoutePath(targetPath)
                );
                if (match) {
                  setActivePageId(match.id);
                  setSelectedId(match.sections[0]?.id ?? null);
                  setSelectedElementId(null);
                }
              }}
            />
          </div>
        </div>

        {/* RIGHT INSPECTOR (WeWeb-style Visual Style & Settings Panel) */}
        {!previewMode && (
          <aside className="hidden w-80 shrink-0 flex-col border-l border-border bg-card lg:flex">
            {/* Inspector Header */}
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <div>
                <p className="heading-xs capitalize">
                  {selectedElement
                    ? selectedElement.kind
                    : selectedSection
                      ? selectedSection.type.replace("_", " ")
                      : "Inspector"}
                </p>
                <p className="body-xs text-muted-foreground">
                  {selectedElement ? "Free Canvas Element" : `Route ${activePage?.path ?? "/"}`}
                </p>
              </div>
              {(selectedElement || selectedSection) && (
                <button
                  type="button"
                  onClick={() => {
                    if (selectedElement && selectedId) {
                      deleteCanvasElement(selectedId, selectedElement.id);
                    } else if (selectedSection) {
                      deleteSection(selectedSection.id);
                    }
                  }}
                  title="Delete selected"
                  className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-critical-subtle hover:text-critical-subtle-foreground"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* WeWeb Style | Settings Icon Tab Bar */}
            <div className="grid grid-cols-2 border-b border-border bg-muted/30 p-1">
              <button
                type="button"
                onClick={() => setRightTab("style")}
                className={cn(
                  "flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition",
                  rightTab === "style"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Paintbrush className="h-3.5 w-3.5" />
                <span>Style &amp; Size</span>
              </button>
              <button
                type="button"
                onClick={() => setRightTab("settings")}
                className={cn(
                  "flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition",
                  rightTab === "settings"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Content</span>
              </button>
            </div>

            <div className="body-sm flex-1 space-y-4 overflow-y-auto p-4">
              {!selectedSection && !selectedElement && (
                <p className="text-muted-foreground">
                  Soldan element sürüşdürüb atın və ya canvas-da istənilən bloka klikləyin.
                </p>
              )}

              {/* STYLE TAB: FREE ELEMENT */}
              {rightTab === "style" && selectedElement && selectedId && (
                <div className="space-y-4">
                  {/* Sizing Sliders */}
                  <div className="space-y-3 border-b border-border pb-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Sizing &amp; Position
                    </p>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Width</span>
                        <span className="font-mono font-medium">{selectedElement.width}px</span>
                      </div>
                      <input
                        type="range"
                        min={48}
                        max={900}
                        value={selectedElement.width}
                        onChange={(e) =>
                          updateCanvasElement(selectedId, selectedElement.id, {
                            width: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#2563EB]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Height</span>
                        <span className="font-mono font-medium">{selectedElement.height}px</span>
                      </div>
                      <input
                        type="range"
                        min={28}
                        max={640}
                        value={selectedElement.height}
                        onChange={(e) =>
                          updateCanvasElement(selectedId, selectedElement.id, {
                            height: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#2563EB]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="body-xs text-muted-foreground">X (px)</label>
                        <Input
                          type="number"
                          value={selectedElement.x}
                          onChange={(e) =>
                            updateCanvasElement(selectedId, selectedElement.id, {
                              x: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="body-xs text-muted-foreground">Y (px)</label>
                        <Input
                          type="number"
                          value={selectedElement.y}
                          onChange={(e) =>
                            updateCanvasElement(selectedId, selectedElement.id, {
                              y: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* Appearance Sliders */}
                  <div className="space-y-3 border-b border-border pb-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Appearance
                    </p>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Corner Radius</span>
                        <span className="font-mono font-medium">
                          {selectedElement.borderRadius ?? 8}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={64}
                        value={Math.min(64, selectedElement.borderRadius ?? 8)}
                        onChange={(e) =>
                          updateCanvasElement(selectedId, selectedElement.id, {
                            borderRadius: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#2563EB]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Opacity</span>
                        <span className="font-mono font-medium">
                          {Math.round((selectedElement.opacity ?? 1) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={Math.round((selectedElement.opacity ?? 1) * 100)}
                        onChange={(e) =>
                          updateCanvasElement(selectedId, selectedElement.id, {
                            opacity: Number(e.target.value) / 100,
                          })
                        }
                        className="w-full accent-[#2563EB]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Rotation</span>
                        <span className="font-mono font-medium">
                          {selectedElement.rotation ?? 0}°
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={selectedElement.rotation ?? 0}
                        onChange={(e) =>
                          updateCanvasElement(selectedId, selectedElement.id, {
                            rotation: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#2563EB]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="body-xs text-muted-foreground">Background</label>
                        <ColorPickerInput
                          value={
                            selectedElement.bgColor && selectedElement.bgColor !== "transparent"
                              ? selectedElement.bgColor
                              : "#ffffff"
                          }
                          onChange={(e) =>
                            updateCanvasElement(selectedId, selectedElement.id, {
                              bgColor: e.target.value,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="body-xs text-muted-foreground">Text</label>
                        <ColorPickerInput
                          value={selectedElement.textColor ?? "#111827"}
                          onChange={(e) =>
                            updateCanvasElement(selectedId, selectedElement.id, {
                              textColor: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* Typography */}
                  {(selectedElement.kind === "text" ||
                    selectedElement.kind === "button" ||
                    selectedElement.kind === "badge") && (
                    <div className="space-y-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Typography
                      </p>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Font Size</span>
                          <span className="font-mono font-medium">
                            {selectedElement.fontSize ?? 16}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={11}
                          max={72}
                          value={selectedElement.fontSize ?? 16}
                          onChange={(e) =>
                            updateCanvasElement(selectedId, selectedElement.id, {
                              fontSize: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#2563EB]"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2 pt-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => duplicateCanvasElement(selectedId, selectedElement)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Duplicate</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      className="flex-1"
                      onClick={() => deleteCanvasElement(selectedId, selectedElement.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </Button>
                  </div>
                </div>
              )}

              {/* CONTENT TAB: FREE ELEMENT */}
              {rightTab === "settings" && selectedElement && selectedId && (
                <div className="space-y-3">
                  {(selectedElement.kind === "text" ||
                    selectedElement.kind === "button" ||
                    selectedElement.kind === "badge") && (
                    <div className="space-y-1">
                      <label className="font-medium-p">Mətn</label>
                      <Textarea
                        rows={3}
                        value={selectedElement.content ?? ""}
                        onChange={(e) =>
                          updateCanvasElement(selectedId, selectedElement.id, {
                            content: e.target.value,
                          })
                        }
                      />
                    </div>
                  )}

                  {selectedElement.kind === "button" && (
                    <div className="space-y-1">
                      <label className="font-medium-p">Route Link</label>
                      <Input
                        value={selectedElement.href ?? "/catalog"}
                        onChange={(e) =>
                          updateCanvasElement(selectedId, selectedElement.id, {
                            href: e.target.value,
                          })
                        }
                        className="font-mono"
                      />
                    </div>
                  )}

                  {selectedElement.kind === "image" && (
                    <div className="space-y-2 rounded-xl border border-dashed border-border p-3">
                      <div className="flex items-center justify-between">
                        <label className="font-medium-p flex items-center gap-1.5">
                          <ImagePlus className="h-3.5 w-3.5" />
                          Şəkil yüklə
                        </label>
                        {uploadingImg && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      </div>
                      <FileInput accept="image/*" onChange={handleUploadElementImage} />
                      <Input
                        value={selectedElement.imageUrl ?? ""}
                        onChange={(e) =>
                          updateCanvasElement(selectedId, selectedElement.id, {
                            imageUrl: e.target.value,
                          })
                        }
                        placeholder="və ya şəkil URL..."
                      />
                    </div>
                  )}
                </div>
              )}

              {/* STYLE TAB: SECTION (WeWeb Sizing + Layout Sliders) */}
              {rightTab === "style" && selectedSection && !selectedElement && (
                <div className="space-y-4">
                  {/* Layout Presets */}
                  {(selectedSection.type === "hero" || selectedSection.type === "text_box") && (
                    <div className="space-y-2 border-b border-border pb-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Alignment
                      </p>
                      <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
                        {[
                          { id: "left", icon: AlignLeft },
                          { id: "center", icon: AlignCenter },
                          { id: "right", icon: AlignRight },
                        ].map((al) => {
                          const IconComp = al.icon;
                          const active = String(selectedSection.settings.align ?? "left") === al.id;
                          return (
                            <button
                              key={al.id}
                              type="button"
                              onClick={() => updateSectionSetting("align", al.id)}
                              className={cn(
                                "flex cursor-pointer items-center justify-center rounded-md py-1.5 transition",
                                active
                                  ? "bg-card text-foreground shadow-xs"
                                  : "text-muted-foreground hover:text-foreground"
                              )}
                            >
                              <IconComp className="h-4 w-4" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {selectedSection.type === "featured_products" && (
                    <div className="space-y-2 border-b border-border pb-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Grid Columns
                      </p>
                      <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
                        {[
                          { cols: 2, icon: Columns2 },
                          { cols: 3, icon: Columns3 },
                          { cols: 4, icon: Columns4 },
                        ].map((c) => {
                          const IconComp = c.icon;
                          const active = Number(selectedSection.settings.columns ?? 3) === c.cols;
                          return (
                            <button
                              key={c.cols}
                              type="button"
                              onClick={() => updateSectionSetting("columns", c.cols)}
                              className={cn(
                                "flex cursor-pointer items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition",
                                active
                                  ? "bg-card text-foreground shadow-xs"
                                  : "text-muted-foreground hover:text-foreground"
                              )}
                            >
                              <IconComp className="h-3.5 w-3.5" />
                              <span>{c.cols}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* WeWeb Sizing Sliders */}
                  <div className="space-y-3 border-b border-border pb-4">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Sizing
                      </p>
                      <button
                        type="button"
                        onClick={() => resetSectionLayout(selectedSection.id)}
                        className="body-xs flex cursor-pointer items-center gap-1 text-muted-foreground hover:text-foreground"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Reset</span>
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Width</span>
                        <span className="font-mono font-medium">
                          {selectedSecLayout.widthPct ?? 100}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={35}
                        max={100}
                        value={selectedSecLayout.widthPct ?? 100}
                        onChange={(e) =>
                          updateSectionLayout(selectedSection.id, {
                            widthPct: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#2563EB]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Min Height</span>
                        <span className="font-mono font-medium">
                          {selectedSecLayout.minHeight ? `${selectedSecLayout.minHeight}px` : "Auto"}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={900}
                        step={10}
                        value={selectedSecLayout.minHeight ?? 0}
                        onChange={(e) =>
                          updateSectionLayout(selectedSection.id, {
                            minHeight: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#2563EB]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="body-xs text-muted-foreground">Offset X (px)</label>
                        <Input
                          type="number"
                          value={selectedSecLayout.offsetX ?? 0}
                          onChange={(e) =>
                            updateSectionLayout(selectedSection.id, {
                              offsetX: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="body-xs text-muted-foreground">Offset Y (px)</label>
                        <Input
                          type="number"
                          value={selectedSecLayout.offsetY ?? 0}
                          onChange={(e) =>
                            updateSectionLayout(selectedSection.id, {
                              offsetY: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Opacity</span>
                        <span className="font-mono font-medium">
                          {Math.round((selectedSecLayout.opacity ?? 1) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={Math.round((selectedSecLayout.opacity ?? 1) * 100)}
                        onChange={(e) =>
                          updateSectionLayout(selectedSection.id, {
                            opacity: Number(e.target.value) / 100,
                          })
                        }
                        className="w-full accent-[#2563EB]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* CONTENT TAB: SECTION */}
              {rightTab === "settings" && selectedSection && !selectedElement && (
                <div className="space-y-3">
                  {selectedSection.type === "announcement_bar" && (
                    <div className="space-y-1">
                      <label className="font-medium-p">Elan mətni</label>
                      <Input
                        value={String(selectedSection.settings.text ?? "")}
                        onChange={(e) => updateSectionSetting("text", e.target.value)}
                      />
                    </div>
                  )}

                  {selectedSection.type === "hero" && (
                    <>
                      <div className="space-y-1">
                        <label className="font-medium-p">Badge</label>
                        <Input
                          value={String(selectedSection.settings.badge ?? "")}
                          onChange={(e) => updateSectionSetting("badge", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium-p">Başlıq</label>
                        <Input
                          value={String(selectedSection.settings.title ?? "")}
                          onChange={(e) => updateSectionSetting("title", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium-p">Alt başlıq</label>
                        <Textarea
                          rows={3}
                          value={String(selectedSection.settings.subtitle ?? "")}
                          onChange={(e) => updateSectionSetting("subtitle", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium-p">Düymə mətni</label>
                        <Input
                          value={String(selectedSection.settings.ctaText ?? "")}
                          onChange={(e) => updateSectionSetting("ctaText", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium-p">Düymə linki (Route)</label>
                        <Input
                          value={String(selectedSection.settings.ctaHref ?? "/catalog")}
                          onChange={(e) => updateSectionSetting("ctaHref", e.target.value)}
                          className="font-mono"
                        />
                      </div>
                      <div className="space-y-1.5 rounded-xl border border-dashed border-border p-2.5">
                        <div className="flex items-center justify-between">
                          <label className="font-medium-p flex items-center gap-1">
                            <ImagePlus className="h-3.5 w-3.5" />
                            Hero Şəkli
                          </label>
                          {uploadingImg && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        </div>
                        <FileInput
                          accept="image/*"
                          onChange={(e) => handleUploadSectionImage(e, "imageUrl")}
                        />
                        <Input
                          value={String(selectedSection.settings.imageUrl ?? "")}
                          onChange={(e) => updateSectionSetting("imageUrl", e.target.value)}
                          placeholder="və ya şəkil URL..."
                        />
                      </div>
                    </>
                  )}

                  {selectedSection.type === "image_block" && (
                    <>
                      <div className="space-y-1.5 rounded-xl border border-dashed border-border p-2.5">
                        <div className="flex items-center justify-between">
                          <label className="font-medium-p flex items-center gap-1">
                            <ImagePlus className="h-3.5 w-3.5" />
                            Şəkil yüklə
                          </label>
                          {uploadingImg && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        </div>
                        <FileInput
                          accept="image/*"
                          onChange={(e) => handleUploadSectionImage(e, "imageUrl")}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium-p">Şəkil URL</label>
                        <Input
                          value={String(selectedSection.settings.imageUrl ?? "")}
                          onChange={(e) => updateSectionSetting("imageUrl", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium-p">Alt yazı</label>
                        <Input
                          value={String(selectedSection.settings.caption ?? "")}
                          onChange={(e) => updateSectionSetting("caption", e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  {selectedSection.type === "text_box" && (
                    <>
                      <div className="space-y-1">
                        <label className="font-medium-p">Başlıq</label>
                        <Input
                          value={String(selectedSection.settings.heading ?? "")}
                          onChange={(e) => updateSectionSetting("heading", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium-p">Mətn</label>
                        <Textarea
                          rows={5}
                          value={String(selectedSection.settings.body ?? "")}
                          onChange={(e) => updateSectionSetting("body", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium-p">Düymə mətni</label>
                        <Input
                          value={String(selectedSection.settings.buttonText ?? "")}
                          onChange={(e) => updateSectionSetting("buttonText", e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  {selectedSection.type === "featured_products" && (
                    <>
                      <div className="space-y-1">
                        <label className="font-medium-p">Bölmə başlığı</label>
                        <Input
                          value={String(selectedSection.settings.heading ?? "")}
                          onChange={(e) => updateSectionSetting("heading", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium-p">Alt başlıq</label>
                        <Input
                          value={String(selectedSection.settings.subheading ?? "")}
                          onChange={(e) => updateSectionSetting("subheading", e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  {selectedSection.type === "banner_cta" && (
                    <>
                      <div className="space-y-1">
                        <label className="font-medium-p">Başlıq</label>
                        <Input
                          value={String(selectedSection.settings.title ?? "")}
                          onChange={(e) => updateSectionSetting("title", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium-p">Alt mətn</label>
                        <Input
                          value={String(selectedSection.settings.subtitle ?? "")}
                          onChange={(e) => updateSectionSetting("subtitle", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium-p">Düymə</label>
                        <Input
                          value={String(selectedSection.settings.buttonText ?? "")}
                          onChange={(e) => updateSectionSetting("buttonText", e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  {(selectedSection.type === "features_grid" ||
                    selectedSection.type === "testimonials" ||
                    selectedSection.type === "faq") && (
                    <>
                      <div className="space-y-1">
                        <label className="font-medium-p">Bölmə başlığı</label>
                        <Input
                          value={String(selectedSection.settings.heading ?? "")}
                          onChange={(e) => updateSectionSetting("heading", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium-p">Elementlər (JSON)</label>
                        <Textarea
                          rows={10}
                          value={JSON.stringify(selectedSection.settings.items ?? [], null, 2)}
                          onChange={(e) => {
                            try {
                              updateSectionSetting("items", JSON.parse(e.target.value));
                            } catch {
                              // Wait for valid JSON
                            }
                          }}
                          className="body-xs font-mono"
                        />
                      </div>
                    </>
                  )}

                  {selectedSection.type === "custom_template" && (
                    <div className="space-y-1">
                      <label className="font-medium-p">HTML / Liquid Template</label>
                      <Textarea
                        rows={12}
                        value={String(selectedSection.settings.template ?? "")}
                        onChange={(e) => updateSectionSetting("template", e.target.value)}
                        className="body-xs font-mono"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Add Page / Route Modal */}
      <Modal open={newPageOpen} title="Create Page & Route" onClose={() => setNewPageOpen(false)}>
        <form onSubmit={handleCreatePage} className="space-y-3.5">
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Page title</label>
            <Input
              value={newPageTitle}
              onChange={(e) => setNewPageTitle(e.target.value)}
              placeholder="e.g. Wholesale / Campaigns"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="body-sm font-medium-p">Route path</label>
            <Input
              value={newPagePath}
              onChange={(e) => setNewPagePath(e.target.value)}
              placeholder="/wholesale"
              className="font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setNewPageOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create route</Button>
          </div>
        </form>
      </Modal>

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
}
