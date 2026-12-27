"use client";

import { applyPatches, enablePatches, produceWithPatches, type Patch } from "immer";
import { create } from "zustand";
import {
  genId,
  normalizeRoute,
  resolveResponsive,
  type Animation,
  type Asset,
  type Breakpoint,
  type ElementNode,
  type Layout,
  type LinkTarget,
  type Page,
  type Section,
  type SiteDocument,
  type StyleProps,
} from "@vendora/shared";
import { getElementDef, type LiveProductSummary } from "./registry";

enablePatches();

export type LeftPanelId =
  | "add"
  | "sections"
  | "pages"
  | "layers"
  | "theme"
  | "media"
  | "store"
  | "settings";

export type InspectorTabId = "design" | "layout" | "interactions" | "settings";
export type SaveStatus = "saved" | "saving" | "dirty" | "error";

interface HistoryEntry {
  patches: Patch[];
  inversePatches: Patch[];
  prevSelectedIds: string[];
  nextSelectedIds: string[];
}

export interface EditorStoreState {
  // Persisted document state
  document: SiteDocument | null;
  serverVersion: number;
  themeId: string | null;
  themeName: string;
  isPublished: boolean;
  storeMeta: { name: string; slug: string; currency: string };
  products: LiveProductSummary[];

  // UI state (separate from document)
  activePageId: string;
  previewItemId: string | null;
  breakpoint: Breakpoint;
  zoom: number;
  snapEnabled: boolean;
  showRulers: boolean;
  showGrid: boolean;
  selectedIds: string[];
  selectedSectionId: string | null;
  activeLeftPanel: LeftPanelId | null;
  activeInspectorTab: InspectorTabId;
  saveStatus: SaveStatus;
  saveError: string | null;
  clipboardNodes: ElementNode[];
  copiedStyle: StyleProps | null;

  // Immer patch history (max 200 steps)
  past: HistoryEntry[];
  future: HistoryEntry[];

  // Lifecycle & UI actions
  initDocument: (payload: {
    themeId: string;
    themeName: string;
    isPublished: boolean;
    version: number;
    store: { name: string; slug: string; currency: string };
    document: SiteDocument;
    products: LiveProductSummary[];
  }) => void;
  setActivePageId: (pageId: string) => void;
  setPreviewItemId: (id: string | null) => void;
  setBreakpoint: (bp: Breakpoint) => void;
  setZoom: (zoom: number) => void;
  toggleSnap: () => void;
  toggleRulers: () => void;
  toggleGrid: () => void;
  selectElement: (id: string | null, sectionId?: string | null) => void;
  toggleSelectElement: (id: string, sectionId?: string | null) => void;
  setSelectedIds: (ids: string[], sectionId?: string | null) => void;
  selectAllInSection: () => void;
  selectSection: (sectionId: string | null) => void;
  setLeftPanel: (panel: LeftPanelId | null) => void;
  setInspectorTab: (tab: InspectorTabId) => void;
  setSaveStatus: (status: SaveStatus, error?: string | null) => void;
  markSaved: (newVersion: number) => void;
  setPublished: (published: boolean) => void;

  // Typed Command Layer (all mutations go through here -> Immer patches)
  runCommand: (recipe: (draft: SiteDocument) => void, nextSelectedIds?: string[]) => void;
  addElement: (type: string, sectionId?: string, pos?: { x: number; y: number }) => void;
  updateElementLayout: (elementId: string, patch: Partial<Layout>) => void;
  batchUpdateLayouts: (updates: Array<{ id: string; patch: Partial<Layout> }>) => void;
  nudgeSelected: (dx: number, dy: number) => void;
  updateElementStyle: (elementId: string, patch: Partial<StyleProps>) => void;
  updateElementProps: (elementId: string, patch: Record<string, unknown>) => void;
  renameElement: (elementId: string, name: string) => void;
  toggleLock: (elementId: string) => void;
  toggleHide: (elementId: string) => void;
  reorderZIndex: (elementId: string, dir: "forward" | "backward" | "front" | "back") => void;
  duplicateSelected: (offsetX?: number, offsetY?: number) => void;
  deleteSelected: () => void;
  copySelected: () => void;
  cutSelected: () => void;
  pasteClipboard: () => void;
  copyStyle: () => void;
  pasteStyle: () => void;
  alignSelected: (axis: "left" | "centerH" | "right" | "top" | "centerV" | "bottom") => void;
  distributeSelected: (axis: "horizontal" | "vertical") => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  resetBreakpointOverrides: (elementId: string) => void;
  addSection: (name?: string) => void;
  deleteSection: (sectionId: string) => void;
  moveSection: (sectionId: string, dir: "up" | "down") => void;
  updateSectionHeight: (sectionId: string, height: number) => void;
  updateThemeColor: (key: string, value: string) => void;
  updateThemeTokens: (patch: {
    colors?: Record<string, string>;
    headingFont?: string;
    bodyFont?: string;
    radius?: number;
    pageWidth?: number;
  }) => void;
  addPage: (input: {
    name: string;
    route: string;
    type: "static" | "dynamic";
    template: "blank" | "about" | "contact" | "product";
  }) => void;
  updatePageRoute: (pageId: string, newRoute: string, createRedirect: boolean) => void;
  updatePageMeta: (
    pageId: string,
    patch: {
      name?: string;
      isHidden?: boolean;
      showHeader?: boolean;
      showFooter?: boolean;
      seoTitle?: string;
      seoDescription?: string;
      noindex?: boolean;
    }
  ) => void;
  setHomePage: (pageId: string) => void;
  duplicatePage: (pageId: string) => void;
  deletePage: (pageId: string) => void;
  addRedirect: (from: string, to: string, status?: 301 | 302) => void;
  deleteRedirect: (from: string) => void;
  updateElementBinding: (elementId: string, propKey: string, fieldPath: string | null) => void;
  updateElementLink: (elementId: string, link: LinkTarget | undefined) => void;
  updateElementAnimation: (elementId: string, anim: Animation | undefined) => void;
  autoGenerateMobileLayout: () => void;
  addSectionPreset: (preset: "blank" | "hero" | "features" | "products" | "cta") => void;
  addAsset: (asset: Omit<Asset, "id">) => void;
  deleteAsset: (assetId: string) => void;
  replaceDocument: (nextDoc: SiteDocument, version: number) => void;

  // History
  undo: () => void;
  redo: () => void;
}

function findNodeInList(list: ElementNode[], id: string): ElementNode | null {
  for (const el of list) {
    if (el.id === id) return el;
    if (el.children) {
      const hit = findNodeInList(el.children, id);
      if (hit) return hit;
    }
  }
  return null;
}

function findNodeInDoc(doc: SiteDocument, id: string): ElementNode | null {
  for (const gs of doc.globalSections) {
    const hit = findNodeInList(gs.children, id);
    if (hit) return hit;
  }
  for (const pg of doc.pages) {
    for (const sec of pg.sections) {
      const hit = findNodeInList(sec.children, id);
      if (hit) return hit;
    }
  }
  return null;
}

function findSectionById(doc: SiteDocument, sectionId: string): Section | null {
  for (const gs of doc.globalSections) {
    if (gs.id === sectionId) return gs;
  }
  for (const pg of doc.pages) {
    for (const sec of pg.sections) {
      if (sec.id === sectionId) return sec;
    }
  }
  return null;
}

function findSectionContainingElement(doc: SiteDocument, elId: string): Section | null {
  for (const gs of doc.globalSections) {
    if (findNodeInList(gs.children, elId)) return gs;
  }
  for (const pg of doc.pages) {
    for (const sec of pg.sections) {
      if (findNodeInList(sec.children, elId)) return sec;
    }
  }
  return null;
}

function removeNodesInList(list: ElementNode[], ids: Set<string>): ElementNode[] {
  return list
    .filter((el) => !ids.has(el.id))
    .map((el) =>
      el.children ? { ...el, children: removeNodesInList(el.children, ids) } : el
    );
}

function cloneNodeWithNewIds(node: ElementNode, dx: number, dy: number): ElementNode {
  const copy: ElementNode = structuredClone(node);
  copy.id = genId("el");
  copy.name = `${node.name} Copy`;
  copy.layout.desktop.x += dx;
  copy.layout.desktop.y += dy;
  if (copy.layout.tablet?.x !== undefined) copy.layout.tablet.x += dx;
  if (copy.layout.tablet?.y !== undefined) copy.layout.tablet.y += dy;
  if (copy.layout.mobile?.x !== undefined) copy.layout.mobile.x += dx;
  if (copy.layout.mobile?.y !== undefined) copy.layout.mobile.y += dy;
  if (copy.children) {
    copy.children = copy.children.map((c) => cloneNodeWithNewIds(c, 0, 0));
  }
  return copy;
}

export const useEditorStore = create<EditorStoreState>((set, get) => ({
  document: null,
  serverVersion: 1,
  themeId: null,
  themeName: "",
  isPublished: false,
  storeMeta: { name: "Vendora Store", slug: "", currency: "AZN" },
  products: [],

  activePageId: "",
  previewItemId: null,
  breakpoint: "desktop",
  zoom: 1,
  snapEnabled: true,
  showRulers: true,
  showGrid: false,
  selectedIds: [],
  selectedSectionId: null,
  activeLeftPanel: "add",
  activeInspectorTab: "design",
  saveStatus: "saved",
  saveError: null,
  clipboardNodes: [],
  copiedStyle: null,

  past: [],
  future: [],

  initDocument: (payload) =>
    set({
      themeId: payload.themeId,
      themeName: payload.themeName,
      isPublished: payload.isPublished,
      serverVersion: payload.version,
      storeMeta: payload.store,
      document: payload.document,
      products: payload.products,
      activePageId: payload.document.pages[0]?.id ?? "",
      previewItemId: payload.products[0]?.id ?? null,
      selectedSectionId: payload.document.pages[0]?.sections[0]?.id ?? null,
      selectedIds: [],
      past: [],
      future: [],
      saveStatus: "saved",
      saveError: null,
    }),

  setActivePageId: (pageId) =>
    set((s) => {
      const pg = s.document?.pages.find((p) => p.id === pageId);
      return {
        activePageId: pageId,
        selectedIds: [],
        selectedSectionId: pg?.sections[0]?.id ?? null,
      };
    }),

  setPreviewItemId: (id) => set({ previewItemId: id }),
  setBreakpoint: (bp) => set({ breakpoint: bp }),
  setZoom: (zoom) => set({ zoom: Math.min(4, Math.max(0.25, Number(zoom.toFixed(2)))) }),
  toggleSnap: () => set((s) => ({ snapEnabled: !s.snapEnabled })),
  toggleRulers: () => set((s) => ({ showRulers: !s.showRulers })),
  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),

  selectElement: (id, sectionId) =>
    set((s) => ({
      selectedIds: id ? [id] : [],
      selectedSectionId: sectionId !== undefined ? sectionId : s.selectedSectionId,
    })),

  toggleSelectElement: (id, sectionId) =>
    set((s) => {
      const exists = s.selectedIds.includes(id);
      const next = exists ? s.selectedIds.filter((x) => x !== id) : [...s.selectedIds, id];
      return {
        selectedIds: next,
        selectedSectionId: sectionId !== undefined ? sectionId : s.selectedSectionId,
      };
    }),

  setSelectedIds: (ids, sectionId) =>
    set((s) => ({
      selectedIds: ids,
      selectedSectionId: sectionId !== undefined ? sectionId : s.selectedSectionId,
    })),

  selectAllInSection: () => {
    const state = get();
    if (!state.document || !state.selectedSectionId) return;
    const sec = findSectionById(state.document, state.selectedSectionId);
    if (!sec) return;
    const unlockedIds = sec.children.filter((c) => !c.locked).map((c) => c.id);
    set({ selectedIds: unlockedIds });
  },

  selectSection: (sectionId) => set({ selectedSectionId: sectionId, selectedIds: [] }),
  setLeftPanel: (panel) => set({ activeLeftPanel: panel }),
  setInspectorTab: (tab) => set({ activeInspectorTab: tab }),
  setSaveStatus: (status, error = null) => set({ saveStatus: status, saveError: error }),
  markSaved: (newVersion) => set({ serverVersion: newVersion, saveStatus: "saved", saveError: null }),
  setPublished: (published) => set({ isPublished: published }),

  runCommand: (recipe, nextSelectedIds) => {
    const state = get();
    if (!state.document) return;
    const [nextDoc, patches, inversePatches] = produceWithPatches(state.document, recipe);
    if (patches.length === 0) return;

    const entry: HistoryEntry = {
      patches,
      inversePatches,
      prevSelectedIds: state.selectedIds,
      nextSelectedIds: nextSelectedIds ?? state.selectedIds,
    };

    set({
      document: nextDoc,
      selectedIds: nextSelectedIds ?? state.selectedIds,
      past: [...state.past.slice(-199), entry],
      future: [],
      saveStatus: "dirty",
    });
  },

  addElement: (type, sectionId, pos) => {
    const state = get();
    const def = getElementDef(type);
    if (!state.document || !def) return;
    const page = state.document.pages.find((p) => p.id === state.activePageId);
    const targetSecId = sectionId ?? state.selectedSectionId ?? page?.sections[0]?.id;
    if (!targetSecId) return;

    const baseLayout = structuredClone(def.defaults.layout);
    if (pos) {
      baseLayout.x = pos.x;
      baseLayout.y = pos.y;
    }

    const newNode: ElementNode = {
      id: genId("el"),
      type: def.type,
      name: def.label,
      layout: { desktop: baseLayout },
      style: { desktop: structuredClone(def.defaults.style) },
      props: structuredClone(def.defaults.props),
      children: def.canHaveChildren ? [] : undefined,
    };

    get().runCommand((draft) => {
      const sec = findSectionById(draft, targetSecId);
      if (sec) sec.children.push(newNode);
    }, [newNode.id]);
  },

  updateElementLayout: (elementId, patch) => {
    get().batchUpdateLayouts([{ id: elementId, patch }]);
  },

  batchUpdateLayouts: (updates) => {
    if (updates.length === 0) return;
    const bp = get().breakpoint;
    get().runCommand((draft) => {
      for (const { id, patch } of updates) {
        const node = findNodeInDoc(draft, id);
        if (!node || node.locked) continue;
        if (bp === "desktop") {
          Object.assign(node.layout.desktop, patch);
        } else {
          node.layout[bp] = { ...(node.layout[bp] ?? {}), ...patch };
        }
      }
    });
  },

  nudgeSelected: (dx, dy) => {
    const state = get();
    if (!state.document || state.selectedIds.length === 0) return;
    const bp = state.breakpoint;
    const updates: Array<{ id: string; patch: Partial<Layout> }> = [];
    for (const id of state.selectedIds) {
      const node = findNodeInDoc(state.document, id);
      if (!node || node.locked) continue;
      const cur = resolveResponsive(node.layout, bp);
      updates.push({ id, patch: { x: cur.x + dx, y: cur.y + dy } });
    }
    get().batchUpdateLayouts(updates);
  },

  updateElementStyle: (elementId, patch) => {
    const bp = get().breakpoint;
    get().runCommand((draft) => {
      const node = findNodeInDoc(draft, elementId);
      if (!node) return;
      if (bp === "desktop") {
        Object.assign(node.style.desktop, patch);
      } else {
        node.style[bp] = { ...(node.style[bp] ?? {}), ...patch };
      }
    });
  },

  updateElementProps: (elementId, patch) => {
    get().runCommand((draft) => {
      const node = findNodeInDoc(draft, elementId);
      if (!node) return;
      Object.assign(node.props, patch);
    });
  },

  renameElement: (elementId, name) => {
    const clean = name.trim();
    if (!clean) return;
    get().runCommand((draft) => {
      const node = findNodeInDoc(draft, elementId);
      if (node) node.name = clean;
    });
  },

  toggleLock: (elementId) => {
    get().runCommand((draft) => {
      const node = findNodeInDoc(draft, elementId);
      if (node) node.locked = !node.locked;
    });
  },

  toggleHide: (elementId) => {
    const bp = get().breakpoint;
    get().runCommand((draft) => {
      const node = findNodeInDoc(draft, elementId);
      if (!node) return;
      if (!node.hidden) node.hidden = { desktop: false };
      if (bp === "desktop") {
        node.hidden.desktop = !node.hidden.desktop;
      } else {
        const cur = node.hidden[bp] ?? node.hidden.desktop;
        node.hidden[bp] = !cur;
      }
    });
  },

  reorderZIndex: (elementId, dir) => {
    get().runCommand((draft) => {
      const sec = findSectionContainingElement(draft, elementId);
      const node = findNodeInDoc(draft, elementId);
      if (!sec || !node) return;
      const zValues = sec.children.map((c) => c.layout.desktop.zIndex);
      const maxZ = Math.max(10, ...zValues);
      const minZ = Math.min(1, ...zValues);
      if (dir === "forward") node.layout.desktop.zIndex += 1;
      else if (dir === "backward") node.layout.desktop.zIndex = Math.max(0, node.layout.desktop.zIndex - 1);
      else if (dir === "front") node.layout.desktop.zIndex = maxZ + 1;
      else if (dir === "back") node.layout.desktop.zIndex = Math.max(0, minZ - 1);
    });
  },

  duplicateSelected: (offsetX = 16, offsetY = 16) => {
    const state = get();
    if (!state.document || state.selectedIds.length === 0) return;
    const newIds: string[] = [];
    get().runCommand((draft) => {
      for (const id of state.selectedIds) {
        const sec = findSectionContainingElement(draft, id);
        const orig = findNodeInDoc(draft, id);
        if (!sec || !orig) continue;
        const copy = cloneNodeWithNewIds(orig, offsetX, offsetY);
        sec.children.push(copy);
        newIds.push(copy.id);
      }
    }, newIds);
  },

  deleteSelected: () => {
    const ids = new Set(get().selectedIds);
    if (ids.size === 0) return;
    get().runCommand((draft) => {
      for (const gs of draft.globalSections) {
        gs.children = removeNodesInList(gs.children, ids);
      }
      for (const pg of draft.pages) {
        for (const sec of pg.sections) {
          sec.children = removeNodesInList(sec.children, ids);
        }
      }
    }, []);
  },

  copySelected: () => {
    const state = get();
    if (!state.document || state.selectedIds.length === 0) return;
    const nodes: ElementNode[] = [];
    for (const id of state.selectedIds) {
      const n = findNodeInDoc(state.document, id);
      if (n) nodes.push(structuredClone(n));
    }
    set({ clipboardNodes: nodes });
    try {
      void navigator.clipboard?.writeText(
        JSON.stringify({ __vendoraClipboard: true, nodes })
      );
    } catch {
      // Clipboard API optional
    }
  },

  cutSelected: () => {
    get().copySelected();
    get().deleteSelected();
  },

  pasteClipboard: () => {
    const state = get();
    if (!state.document || state.clipboardNodes.length === 0) return;
    const page = state.document.pages.find((p) => p.id === state.activePageId);
    const targetSecId = state.selectedSectionId ?? page?.sections[0]?.id;
    if (!targetSecId) return;

    const clones = state.clipboardNodes.map((n) => cloneNodeWithNewIds(n, 16, 16));
    get().runCommand((draft) => {
      const sec = findSectionById(draft, targetSecId);
      if (sec) sec.children.push(...clones);
    }, clones.map((c) => c.id));
  },

  copyStyle: () => {
    const state = get();
    const node = findSelectedElement(state.document, state.selectedIds[0]);
    if (!node) return;
    set({ copiedStyle: structuredClone(resolveResponsive(node.style, state.breakpoint)) });
  },

  pasteStyle: () => {
    const state = get();
    if (!state.copiedStyle || state.selectedIds.length === 0) return;
    const styleToApply = structuredClone(state.copiedStyle);
    const bp = state.breakpoint;
    get().runCommand((draft) => {
      for (const id of state.selectedIds) {
        const node = findNodeInDoc(draft, id);
        if (!node) continue;
        if (bp === "desktop") Object.assign(node.style.desktop, styleToApply);
        else node.style[bp] = { ...(node.style[bp] ?? {}), ...styleToApply };
      }
    });
  },

  alignSelected: (axis) => {
    const state = get();
    if (!state.document || state.selectedIds.length === 0) return;
    const bp = state.breakpoint;
    const items = state.selectedIds
      .map((id) => {
        const n = findNodeInDoc(state.document!, id);
        if (!n || n.locked) return null;
        return { id, layout: resolveResponsive(n.layout, bp) };
      })
      .filter((x): x is { id: string; layout: Layout } => x !== null);
    if (items.length === 0) return;

    // Align relative to section when 1 element selected, else relative to selection bounding box
    let minX = 0;
    let maxX = state.document.theme.pageWidth;
    let minY = 0;
    let maxY = 480;

    if (items.length === 1) {
      const sec = findSectionContainingElement(state.document, items[0]!.id);
      if (sec) {
        maxY = sec.props.height[bp] ?? sec.props.height.desktop;
      }
    } else {
      minX = Math.min(...items.map((i) => i.layout.x));
      maxX = Math.max(...items.map((i) => i.layout.x + i.layout.width.value));
      minY = Math.min(...items.map((i) => i.layout.y));
      maxY = Math.max(...items.map((i) => i.layout.y + i.layout.height.value));
    }

    const updates = items.map(({ id, layout }) => {
      const w = layout.width.value;
      const h = layout.height.value;
      if (axis === "left") return { id, patch: { x: Math.round(minX) } };
      if (axis === "centerH") return { id, patch: { x: Math.round((minX + maxX - w) / 2) } };
      if (axis === "right") return { id, patch: { x: Math.round(maxX - w) } };
      if (axis === "top") return { id, patch: { y: Math.round(minY) } };
      if (axis === "centerV") return { id, patch: { y: Math.round((minY + maxY - h) / 2) } };
      return { id, patch: { y: Math.round(maxY - h) } };
    });

    get().batchUpdateLayouts(updates);
  },

  distributeSelected: (axis) => {
    const state = get();
    if (!state.document || state.selectedIds.length < 3) return;
    const bp = state.breakpoint;
    const items = state.selectedIds
      .map((id) => {
        const n = findNodeInDoc(state.document!, id);
        if (!n || n.locked) return null;
        return { id, layout: resolveResponsive(n.layout, bp) };
      })
      .filter((x): x is { id: string; layout: Layout } => x !== null);
    if (items.length < 3) return;

    if (axis === "horizontal") {
      items.sort((a, b) => a.layout.x - b.layout.x);
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const totalSpan = last.layout.x + last.layout.width.value - first.layout.x;
      const sumW = items.reduce((s, i) => s + i.layout.width.value, 0);
      const gap = (totalSpan - sumW) / (items.length - 1);
      let cursor = first.layout.x;
      const updates = items.map((item) => {
        const u = { id: item.id, patch: { x: Math.round(cursor) } };
        cursor += item.layout.width.value + gap;
        return u;
      });
      get().batchUpdateLayouts(updates);
    } else {
      items.sort((a, b) => a.layout.y - b.layout.y);
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const totalSpan = last.layout.y + last.layout.height.value - first.layout.y;
      const sumH = items.reduce((s, i) => s + i.layout.height.value, 0);
      const gap = (totalSpan - sumH) / (items.length - 1);
      let cursor = first.layout.y;
      const updates = items.map((item) => {
        const u = { id: item.id, patch: { y: Math.round(cursor) } };
        cursor += item.layout.height.value + gap;
        return u;
      });
      get().batchUpdateLayouts(updates);
    }
  },

  groupSelected: () => {
    const state = get();
    if (!state.document || state.selectedIds.length < 2) return;
    const bp = state.breakpoint;
    const primaryId = state.selectedIds[0]!;
    const sec = findSectionContainingElement(state.document, primaryId);
    if (!sec) return;
    const idSet = new Set(state.selectedIds);
    const members = sec.children.filter((c) => idSet.has(c.id));
    if (members.length < 2) return;

    const rects = members.map((m) => resolveResponsive(m.layout, bp));
    const minX = Math.min(...rects.map((r) => r.x));
    const minY = Math.min(...rects.map((r) => r.y));
    const maxX = Math.max(...rects.map((r) => r.x + r.width.value));
    const maxY = Math.max(...rects.map((r) => r.y + r.height.value));

    const groupId = genId("grp");
    const groupNode: ElementNode = {
      id: groupId,
      type: "container",
      name: `Group (${members.length})`,
      layout: {
        desktop: {
          mode: "absolute",
          x: minX,
          y: minY,
          width: { value: Math.max(40, maxX - minX), unit: "px" },
          height: { value: Math.max(40, maxY - minY), unit: "px" },
          rotation: 0,
          zIndex: Math.max(...rects.map((r) => r.zIndex)),
        },
      },
      style: { desktop: { backgroundColor: "transparent" } },
      props: { isGroup: true },
      children: members.map((m) => {
        const clone = structuredClone(m);
        clone.layout.desktop.x -= minX;
        clone.layout.desktop.y -= minY;
        return clone;
      }),
    };

    get().runCommand((draft) => {
      const targetSec = findSectionById(draft, sec.id);
      if (!targetSec) return;
      targetSec.children = targetSec.children.filter((c) => !idSet.has(c.id));
      targetSec.children.push(groupNode);
    }, [groupId]);
  },

  ungroupSelected: () => {
    const state = get();
    if (!state.document || state.selectedIds.length !== 1) return;
    const grpId = state.selectedIds[0]!;
    const sec = findSectionContainingElement(state.document, grpId);
    const grp = sec?.children.find((c) => c.id === grpId);
    if (!sec || !grp || !grp.children || grp.children.length === 0) return;

    const gx = grp.layout.desktop.x;
    const gy = grp.layout.desktop.y;
    const released = grp.children.map((child) => {
      const c = structuredClone(child);
      c.layout.desktop.x += gx;
      c.layout.desktop.y += gy;
      return c;
    });

    get().runCommand((draft) => {
      const targetSec = findSectionById(draft, sec.id);
      if (!targetSec) return;
      targetSec.children = targetSec.children.filter((c) => c.id !== grpId);
      targetSec.children.push(...released);
    }, released.map((r) => r.id));
  },

  resetBreakpointOverrides: (elementId) => {
    const bp = get().breakpoint;
    if (bp === "desktop") return;
    get().runCommand((draft) => {
      const node = findNodeInDoc(draft, elementId);
      if (!node) return;
      delete node.layout[bp];
      delete node.style[bp];
    });
  },

  addSection: (name = "New Section") => {
    const pageId = get().activePageId;
    const newSec: Section = {
      id: genId("sec"),
      name,
      props: { height: { desktop: 420, mobile: 480 } },
      style: { desktop: { backgroundColor: "#FFFFFF" } },
      children: [],
    };
    get().runCommand((draft) => {
      const pg = draft.pages.find((p) => p.id === pageId);
      if (pg) pg.sections.push(newSec);
    }, []);
    set({ selectedSectionId: newSec.id });
  },

  deleteSection: (sectionId) => {
    const pageId = get().activePageId;
    const page = get().document?.pages.find((p) => p.id === pageId);
    if (!page || page.sections.length <= 1) return;
    get().runCommand((draft) => {
      const pg = draft.pages.find((p) => p.id === pageId);
      if (!pg || pg.sections.length <= 1) return;
      pg.sections = pg.sections.filter((s) => s.id !== sectionId);
    }, []);
    const remaining = get().document?.pages.find((p) => p.id === pageId)?.sections[0]?.id ?? null;
    set({ selectedSectionId: remaining, selectedIds: [] });
  },

  moveSection: (sectionId, dir) => {
    const pageId = get().activePageId;
    get().runCommand((draft) => {
      const pg = draft.pages.find((p) => p.id === pageId);
      if (!pg) return;
      const idx = pg.sections.findIndex((s) => s.id === sectionId);
      const target = dir === "up" ? idx - 1 : idx + 1;
      if (idx < 0 || target < 0 || target >= pg.sections.length) return;
      const [moved] = pg.sections.splice(idx, 1);
      if (moved) pg.sections.splice(target, 0, moved);
    });
  },

  updateSectionHeight: (sectionId, height) => {
    const bp = get().breakpoint;
    const clamped = Math.max(80, Math.round(height));
    get().runCommand((draft) => {
      const sec = findSectionById(draft, sectionId);
      if (!sec) return;
      sec.props.height[bp] = clamped;
    });
  },

  updateThemeColor: (key, value) => {
    get().runCommand((draft) => {
      draft.theme.colors[key] = value;
    });
  },

  updateThemeTokens: (patch) => {
    get().runCommand((draft) => {
      if (patch.colors) {
        Object.assign(draft.theme.colors, patch.colors);
      }
      if (patch.headingFont !== undefined) draft.theme.fonts.heading = patch.headingFont;
      if (patch.bodyFont !== undefined) draft.theme.fonts.body = patch.bodyFont;
      if (patch.radius !== undefined) draft.theme.radius = patch.radius;
      if (patch.pageWidth !== undefined) draft.theme.pageWidth = patch.pageWidth;
    });
  },

  addPage: ({ name, route, type, template }) => {
    const normRoute = normalizeRoute(route);
    const primary = get().document?.theme.colors.primary ?? "#111827";
    const text = get().document?.theme.colors.text ?? "#111827";
    const bg = get().document?.theme.colors.background ?? "#FFFFFF";
    const radius = get().document?.theme.radius ?? 12;

    const children: ElementNode[] = [];
    if (template === "product" || type === "dynamic") {
      children.push(
        {
          id: genId("el"),
          type: "image",
          name: "Product Image",
          layout: { desktop: { mode: "absolute", x: 48, y: 48, width: { value: 520, unit: "px" }, height: { value: 440, unit: "px" }, rotation: 0, zIndex: 10, aspectRatioLocked: true } },
          style: { desktop: { borderRadius: radius, objectFit: "cover", overflow: "hidden" } },
          props: { src: "", alt: "Product" },
          binding: { props: { src: "product.images[0]" } },
        },
        {
          id: genId("el"),
          type: "heading",
          name: "Product Title",
          layout: { desktop: { mode: "absolute", x: 616, y: 64, width: { value: 580, unit: "px" }, height: { value: 64, unit: "px" }, rotation: 0, zIndex: 11 } },
          style: { desktop: { fontSize: 36, fontWeight: 700, color: text, lineHeight: 1.15 } },
          props: { text: "Product Title", tag: "h1" },
          binding: { props: { text: "product.name" } },
        },
        {
          id: genId("el"),
          type: "text",
          name: "Product Price",
          layout: { desktop: { mode: "absolute", x: 616, y: 142, width: { value: 260, unit: "px" }, height: { value: 40, unit: "px" }, rotation: 0, zIndex: 11 } },
          style: { desktop: { fontSize: 24, fontWeight: 700, color: primary, lineHeight: 1.2 } },
          props: { text: "0.00 AZN" },
          binding: { props: { text: "product.price" }, format: "currency" },
        },
        {
          id: genId("el"),
          type: "text",
          name: "Product Description",
          layout: { desktop: { mode: "absolute", x: 616, y: 204, width: { value: 560, unit: "px" }, height: { value: 140, unit: "px" }, rotation: 0, zIndex: 10 } },
          style: { desktop: { fontSize: 15, fontWeight: 400, color: text, lineHeight: 1.6 } },
          props: { text: "Məhsul haqqında məlumat..." },
          binding: { props: { text: "product.description" } },
        },
        {
          id: genId("el"),
          type: "button",
          name: "Add to Cart CTA",
          layout: { desktop: { mode: "absolute", x: 616, y: 372, width: { value: 220, unit: "px" }, height: { value: 48, unit: "px" }, rotation: 0, zIndex: 12 } },
          style: { desktop: { backgroundColor: primary, color: "#FFFFFF", fontSize: 14, fontWeight: 600, borderRadius: radius } },
          props: { label: "Səbətə Əlavə Et" },
        }
      );
    } else if (template === "about" || template === "contact") {
      children.push(
        {
          id: genId("el"),
          type: "heading",
          name: `${name} Heading`,
          layout: { desktop: { mode: "absolute", x: 80, y: 64, width: { value: 640, unit: "px" }, height: { value: 56, unit: "px" }, rotation: 0, zIndex: 10 } },
          style: { desktop: { fontSize: 40, fontWeight: 700, color: text, lineHeight: 1.15 } },
          props: { text: name, tag: "h1" },
        },
        {
          id: genId("el"),
          type: "text",
          name: `${name} Body`,
          layout: { desktop: { mode: "absolute", x: 80, y: 140, width: { value: 680, unit: "px" }, height: { value: 120, unit: "px" }, rotation: 0, zIndex: 10 } },
          style: { desktop: { fontSize: 16, fontWeight: 400, color: text, lineHeight: 1.6 } },
          props: {
            text:
              template === "contact"
                ? "Bizimlə əlaqə saxlamaq üçün telefon, WhatsApp və ya ünvan məlumatlarınızı bura əlavə edin."
                : "Brend hekayənizi, dəyərlərinizi və komandanızı müştərilərinizə tanıdın.",
          },
        }
      );
    }

    const newPage: Page = {
      id: genId("pg"),
      name,
      route: normRoute,
      type,
      dataSource: type === "dynamic" ? { collection: "products", paramField: "slug" } : undefined,
      isHome: false,
      isHidden: false,
      order: get().document?.pages.length ?? 1,
      seo: { title: name, description: "" },
      showHeader: true,
      showFooter: true,
      sections: [
        {
          id: genId("sec"),
          name: `${name} Main`,
          props: { height: { desktop: 560, mobile: 640 } },
          style: { desktop: { backgroundColor: bg } },
          children,
        },
      ],
    };

    get().runCommand((draft) => {
      draft.pages.push(newPage);
      const mainNav = draft.navigation[0];
      if (mainNav?.autoSync && type === "static") {
        mainNav.items.push({
          id: genId("ni"),
          label: name,
          link: { type: "page", pageId: newPage.id },
        });
      }
    }, []);
    set({ activePageId: newPage.id, selectedSectionId: newPage.sections[0]?.id ?? null });
  },

  updatePageRoute: (pageId, newRoute, createRedirect) => {
    const norm = normalizeRoute(newRoute);
    get().runCommand((draft) => {
      const pg = draft.pages.find((p) => p.id === pageId);
      if (!pg || pg.isHome) return;
      const oldRoute = pg.route;
      if (oldRoute === norm) return;
      pg.route = norm;
      if (createRedirect && !draft.settings.redirects.some((r) => r.from === oldRoute)) {
        draft.settings.redirects.push({ from: oldRoute, to: norm, status: 301 });
      }
    });
  },

  updatePageMeta: (pageId, patch) => {
    get().runCommand((draft) => {
      const pg = draft.pages.find((p) => p.id === pageId);
      if (!pg) return;
      if (patch.name !== undefined) pg.name = patch.name;
      if (patch.isHidden !== undefined) pg.isHidden = patch.isHidden;
      if (patch.showHeader !== undefined) pg.showHeader = patch.showHeader;
      if (patch.showFooter !== undefined) pg.showFooter = patch.showFooter;
      if (patch.seoTitle !== undefined) pg.seo.title = patch.seoTitle;
      if (patch.seoDescription !== undefined) pg.seo.description = patch.seoDescription;
      if (patch.noindex !== undefined) pg.seo.noindex = patch.noindex;
    });
  },

  setHomePage: (pageId) => {
    get().runCommand((draft) => {
      for (const pg of draft.pages) {
        if (pg.id === pageId) {
          pg.isHome = true;
          pg.route = "/";
        } else if (pg.isHome) {
          pg.isHome = false;
          pg.route = `/page-${pg.id.slice(-4)}`;
        }
      }
    });
  },

  duplicatePage: (pageId) => {
    const state = get();
    const orig = state.document?.pages.find((p) => p.id === pageId);
    if (!orig) return;
    const copy: Page = structuredClone(orig);
    copy.id = genId("pg");
    copy.name = `${orig.name} Copy`;
    copy.isHome = false;
    copy.type = orig.type === "system" ? "static" : orig.type;
    copy.route = `${orig.route === "/" ? "" : orig.route}-copy-${Date.now().toString().slice(-3)}`;
    copy.sections = copy.sections.map((s) => ({
      ...s,
      id: genId("sec"),
      children: s.children.map((c) => cloneNodeWithNewIds(c, 0, 0)),
    }));
    get().runCommand((draft) => {
      draft.pages.push(copy);
    }, []);
    set({ activePageId: copy.id, selectedSectionId: copy.sections[0]?.id ?? null });
  },

  deletePage: (pageId) => {
    const state = get();
    const target = state.document?.pages.find((p) => p.id === pageId);
    if (!target || target.isHome || target.type === "system") return;
    get().runCommand((draft) => {
      draft.pages = draft.pages.filter((p) => p.id !== pageId);
      for (const nav of draft.navigation) {
        nav.items = nav.items.filter(
          (i) => !(i.link.type === "page" && i.link.pageId === pageId)
        );
      }
    }, []);
    const nextHome = get().document?.pages[0];
    if (nextHome && get().activePageId === pageId) {
      set({ activePageId: nextHome.id, selectedSectionId: nextHome.sections[0]?.id ?? null });
    }
  },

  addRedirect: (from, to, status = 301) => {
    const normFrom = normalizeRoute(from);
    const normTo = normalizeRoute(to);
    get().runCommand((draft) => {
      draft.settings.redirects = draft.settings.redirects.filter((r) => r.from !== normFrom);
      draft.settings.redirects.push({ from: normFrom, to: normTo, status });
    });
  },

  deleteRedirect: (from) => {
    get().runCommand((draft) => {
      draft.settings.redirects = draft.settings.redirects.filter((r) => r.from !== from);
    });
  },

  updateElementBinding: (elementId, propKey, fieldPath) => {
    get().runCommand((draft) => {
      const node = findNodeInDoc(draft, elementId);
      if (!node) return;
      if (!fieldPath) {
        if (node.binding) {
          delete node.binding.props[propKey];
          if (Object.keys(node.binding.props).length === 0) delete node.binding;
        }
        return;
      }
      if (!node.binding) node.binding = { props: {} };
      node.binding.props[propKey] = fieldPath;
    });
  },

  updateElementLink: (elementId, link) => {
    get().runCommand((draft) => {
      const node = findNodeInDoc(draft, elementId);
      if (!node) return;
      if (link) node.link = link;
      else delete node.link;
    });
  },

  updateElementAnimation: (elementId, anim) => {
    get().runCommand((draft) => {
      const node = findNodeInDoc(draft, elementId);
      if (!node) return;
      if (anim) node.animation = anim;
      else delete node.animation;
    });
  },

  autoGenerateMobileLayout: () => {
    const activePageId = get().activePageId;
    get().runCommand((draft) => {
      const page = draft.pages.find((p) => p.id === activePageId);
      if (!page) return;
      const mobileW = 343; // 375px - 32px horizontal padding
      for (const sec of page.sections) {
        const sorted = [...sec.children].sort((a, b) => {
          const dy = a.layout.desktop.y - b.layout.desktop.y;
          return Math.abs(dy) > 24 ? dy : a.layout.desktop.x - b.layout.desktop.x;
        });
        let cursorY = 24;
        for (const el of sorted) {
          const d = el.layout.desktop;
          const aspect = d.width.value > 0 ? d.height.value / d.width.value : 0.5;
          const targetH =
            el.type === "image"
              ? Math.min(260, Math.max(140, Math.round(mobileW * aspect)))
              : el.type === "productGrid"
                ? 420
                : Math.max(36, Math.min(220, d.height.value));
          el.layout.mobile = {
            ...(el.layout.mobile ?? {}),
            x: 16,
            y: cursorY,
            width: { value: mobileW, unit: "px" },
            height: { value: targetH, unit: "px" },
          };
          const deskFs = el.style.desktop.fontSize;
          if (deskFs && deskFs > 28) {
            el.style.mobile = { ...(el.style.mobile ?? {}), fontSize: Math.round(deskFs * 0.62) };
          }
          cursorY += targetH + 16;
        }
        sec.props.height.mobile = Math.max(240, cursorY + 24);
      }
    });
  },

  addSectionPreset: (preset) => {
    const state = get();
    const doc = state.document;
    if (!doc) return;
    const primary = doc.theme.colors.primary ?? "#111827";
    const text = doc.theme.colors.text ?? "#111827";
    const bg = doc.theme.colors.background ?? "#FFFFFF";
    const radius = doc.theme.radius ?? 12;

    const children: ElementNode[] = [];
    let name = "Blank Section";
    let height = 420;
    let secBg = bg;

    if (preset === "hero") {
      name = "Hero Banner";
      height = 500;
      children.push(
        {
          id: genId("el"),
          type: "heading",
          name: "Hero Title",
          layout: { desktop: { mode: "absolute", x: 48, y: 110, width: { value: 560, unit: "px" }, height: { value: 116, unit: "px" }, rotation: 0, zIndex: 10 } },
          style: { desktop: { fontSize: 46, fontWeight: 700, color: text, lineHeight: 1.1 } },
          props: { text: "Yeni Mövsüm Kolleksiyası", tag: "h1" },
        },
        {
          id: genId("el"),
          type: "text",
          name: "Hero Subtitle",
          layout: { desktop: { mode: "absolute", x: 48, y: 240, width: { value: 500, unit: "px" }, height: { value: 64, unit: "px" }, rotation: 0, zIndex: 10 } },
          style: { desktop: { fontSize: 16, color: text, lineHeight: 1.55 } },
          props: { text: "Yüksək keyfiyyət, sürətli çatdırılma və zəmanətli alış-veriş." },
        },
        {
          id: genId("el"),
          type: "button",
          name: "Hero CTA",
          layout: { desktop: { mode: "absolute", x: 48, y: 326, width: { value: 190, unit: "px" }, height: { value: 48, unit: "px" }, rotation: 0, zIndex: 12 } },
          style: { desktop: { backgroundColor: primary, color: "#FFFFFF", fontSize: 14, fontWeight: 600, borderRadius: radius } },
          props: { label: "Kataloqa bax" },
        },
        {
          id: genId("el"),
          type: "image",
          name: "Hero Image",
          layout: { desktop: { mode: "absolute", x: 660, y: 56, width: { value: 572, unit: "px" }, height: { value: 388, unit: "px" }, rotation: 0, zIndex: 8, aspectRatioLocked: true } },
          style: { desktop: { borderRadius: radius, objectFit: "cover", overflow: "hidden" } },
          props: { src: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=1200&auto=format&fit=crop", alt: "Hero" },
        }
      );
    } else if (preset === "features") {
      name = "Features 3-Col";
      height = 320;
      ["Sürətli Çatdırılma", "100% Orijinal", "B2B Topdan Satış"].forEach((title, idx) => {
        const x = 48 + idx * 400;
        children.push(
          {
            id: genId("el"),
            type: "shape",
            name: `Feature Card ${idx + 1}`,
            layout: { desktop: { mode: "absolute", x, y: 56, width: { value: 376, unit: "px" }, height: { value: 200, unit: "px" }, rotation: 0, zIndex: 4 } },
            style: { desktop: { backgroundColor: "#F9FAFB", borderWidth: 1, borderStyle: "solid", borderColor: "#E5E7EB", borderRadius: radius } },
            props: {},
          },
          {
            id: genId("el"),
            type: "heading",
            name: title,
            layout: { desktop: { mode: "absolute", x: x + 24, y: 84, width: { value: 320, unit: "px" }, height: { value: 36, unit: "px" }, rotation: 0, zIndex: 8 } },
            style: { desktop: { fontSize: 20, fontWeight: 700, color: text } },
            props: { text: title, tag: "h3" },
          },
          {
            id: genId("el"),
            type: "text",
            name: `Feature Desc ${idx + 1}`,
            layout: { desktop: { mode: "absolute", x: x + 24, y: 128, width: { value: 320, unit: "px" }, height: { value: 84, unit: "px" }, rotation: 0, zIndex: 8 } },
            style: { desktop: { fontSize: 14, color: "#4B5563", lineHeight: 1.55 } },
            props: { text: "Anbardan birbaşa eyni gün göndəriş və real-time stok zəmanəti." },
          }
        );
      });
    } else if (preset === "products") {
      name = "Products Grid";
      height = 520;
      children.push(
        {
          id: genId("el"),
          type: "heading",
          name: "Products Heading",
          layout: { desktop: { mode: "absolute", x: 48, y: 32, width: { value: 460, unit: "px" }, height: { value: 42, unit: "px" }, rotation: 0, zIndex: 10 } },
          style: { desktop: { fontSize: 28, fontWeight: 700, color: text } },
          props: { text: "Ən Çox Satılanlar", tag: "h2" },
        },
        {
          id: genId("el"),
          type: "productGrid",
          name: "Live ERP Products",
          layout: { desktop: { mode: "absolute", x: 48, y: 92, width: { value: 1184, unit: "px" }, height: { value: 400, unit: "px" }, rotation: 0, zIndex: 10 } },
          style: { desktop: { borderRadius: radius } },
          props: { columns: 3, limit: 6 },
        }
      );
    } else if (preset === "cta") {
      name = "Promo Banner CTA";
      height = 240;
      secBg = primary;
      children.push(
        {
          id: genId("el"),
          type: "heading",
          name: "CTA Title",
          layout: { desktop: { mode: "absolute", x: 64, y: 68, width: { value: 680, unit: "px" }, height: { value: 48, unit: "px" }, rotation: 0, zIndex: 10 } },
          style: { desktop: { fontSize: 32, fontWeight: 700, color: "#FFFFFF" } },
          props: { text: "Korporativ və Topdan Sifarişlər", tag: "h2" },
        },
        {
          id: genId("el"),
          type: "text",
          name: "CTA Subtitle",
          layout: { desktop: { mode: "absolute", x: 64, y: 126, width: { value: 620, unit: "px" }, height: { value: 40, unit: "px" }, rotation: 0, zIndex: 10 } },
          style: { desktop: { fontSize: 15, color: "#E5E7EB" } },
          props: { text: "Ofis və mağazanız üçün xüsusi qiymət təklifi əldə edin." },
        },
        {
          id: genId("el"),
          type: "button",
          name: "CTA Button",
          layout: { desktop: { mode: "absolute", x: 980, y: 96, width: { value: 220, unit: "px" }, height: { value: 48, unit: "px" }, rotation: 0, zIndex: 12 } },
          style: { desktop: { backgroundColor: "#FFFFFF", color: primary, fontSize: 14, fontWeight: 700, borderRadius: radius } },
          props: { label: "Bizimlə Əlaqə" },
        }
      );
    }

    const newSec: Section = {
      id: genId("sec"),
      name,
      props: { height: { desktop: height, mobile: height + 120 } },
      style: { desktop: { backgroundColor: secBg } },
      children,
    };

    get().runCommand((draft) => {
      const pg = draft.pages.find((p) => p.id === state.activePageId);
      if (pg) pg.sections.push(newSec);
    }, []);
    set({ selectedSectionId: newSec.id });
  },

  addAsset: (asset) => {
    get().runCommand((draft) => {
      draft.assets.unshift({ ...asset, id: genId("ast") });
    });
  },

  deleteAsset: (assetId) => {
    get().runCommand((draft) => {
      draft.assets = draft.assets.filter((a) => a.id !== assetId);
    });
  },

  replaceDocument: (nextDoc, version) =>
    set({
      document: nextDoc,
      serverVersion: version,
      activePageId: nextDoc.pages[0]?.id ?? "",
      selectedIds: [],
      selectedSectionId: nextDoc.pages[0]?.sections[0]?.id ?? null,
      past: [],
      future: [],
      saveStatus: "saved",
    }),

  undo: () => {
    const state = get();
    if (!state.document || state.past.length === 0) return;
    const entry = state.past[state.past.length - 1]!;
    const prevDoc = applyPatches(state.document, entry.inversePatches);
    set({
      document: prevDoc,
      selectedIds: entry.prevSelectedIds,
      past: state.past.slice(0, -1),
      future: [entry, ...state.future],
      saveStatus: "dirty",
    });
  },

  redo: () => {
    const state = get();
    if (!state.document || state.future.length === 0) return;
    const entry = state.future[0]!;
    const nextDoc = applyPatches(state.document, entry.patches);
    set({
      document: nextDoc,
      selectedIds: entry.nextSelectedIds,
      past: [...state.past, entry],
      future: state.future.slice(1),
      saveStatus: "dirty",
    });
  },
}));

export function findSelectedElement(
  doc: SiteDocument | null,
  selectedId: string | undefined
): ElementNode | null {
  if (!doc || !selectedId) return null;
  return findNodeInDoc(doc, selectedId);
}
