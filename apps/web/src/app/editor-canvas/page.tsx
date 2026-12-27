"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Copy,
  Italic,
  Layers,
  Lock,
  RemoveFormatting,
  RotateCw,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Unlock,
} from "lucide-react";
import {
  resolveResponsive,
  resolveResponsiveScalar,
  type Breakpoint,
  type ElementNode,
  type Layout,
  type Section,
  type SiteDocument,
} from "@vendora/shared";
import { SiteRenderer } from "@/editor/SiteRenderer";
import type { LiveProductSummary } from "@/editor/registry";
import { computeSnap, rectsIntersect, type BoxRect, type SnapGuide } from "@/editor/snapping";

type HandleDir = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

const HANDLE_STYLES: Record<HandleDir, React.CSSProperties> = {
  nw: { left: -5, top: -5, cursor: "nwse-resize" },
  n: { left: "50%", top: -5, transform: "translateX(-50%)", cursor: "ns-resize" },
  ne: { right: -5, top: -5, cursor: "nesw-resize" },
  e: { right: -5, top: "50%", transform: "translateY(-50%)", cursor: "ew-resize" },
  se: { right: -5, bottom: -5, cursor: "nwse-resize" },
  s: { left: "50%", bottom: -5, transform: "translateX(-50%)", cursor: "ns-resize" },
  sw: { left: -5, bottom: -5, cursor: "nesw-resize" },
  w: { left: -5, top: "50%", transform: "translateY(-50%)", cursor: "ew-resize" },
};

interface SyncMessage {
  type: "vendora:canvas-sync";
  document: SiteDocument;
  pageId: string;
  breakpoint: Breakpoint;
  selectedIds: string[];
  selectedSectionId: string | null;
  snapEnabled: boolean;
  showGrid: boolean;
  products: LiveProductSummary[];
  currency: string;
  dynamicItem?: Record<string, unknown> | null;
}

interface ActiveGesture {
  kind: "drag" | "resize" | "rotate" | "marquee" | "section-resize";
  startClientX: number;
  startClientY: number;
  sectionId?: string;
  handleDir?: HandleDir;
  initialLayouts: Record<string, Layout>;
  initialSectionHeight?: number;
  centerX?: number;
  centerY?: number;
}

interface OverlayBox {
  id: string;
  sectionId: string;
  node: ElementNode;
  layout: Layout;
  absLeft: number;
  absTop: number;
  width: number;
  height: number;
  rotation: number;
}

function findElementSection(doc: SiteDocument, pageId: string, elId: string): Section | null {
  for (const gs of doc.globalSections) {
    if (gs.children.some((c) => c.id === elId)) return gs;
  }
  const pg = doc.pages.find((p) => p.id === pageId) ?? doc.pages[0];
  if (!pg) return null;
  for (const sec of pg.sections) {
    if (sec.children.some((c) => c.id === elId)) return sec;
  }
  return null;
}

export default function EditorCanvasIframePage() {
  const [payload, setPayload] = useState<SyncMessage | null>(null);
  const [hovered, setHovered] = useState<{ id: string; name: string; rect: BoxRect } | null>(null);
  const [boxes, setBoxes] = useState<OverlayBox[]>([]);
  const [sectionRects, setSectionRects] = useState<Record<string, { top: number; left: number; width: number; height: number }>>({});
  const [guides, setGuides] = useState<SnapGuide[]>([]);
  const [hud, setHud] = useState<{ x: number; y: number; text: string } | null>(null);
  const [marquee, setMarquee] = useState<BoxRect | null>(null);
  const [liveOverrides, setLiveOverrides] = useState<Record<string, Partial<Layout>>>({});
  const [liveSecHeight, setLiveSecHeight] = useState<{ id: string; height: number } | null>(null);
  const [editingTextBox, setEditingTextBox] = useState<OverlayBox | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    elementId: string;
    isText: boolean;
    locked: boolean;
  } | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const richEditRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<ActiveGesture | null>(null);
  const rightPanRef = useRef<{ lastScreenX: number; lastScreenY: number; moved: boolean } | null>(null);
  const [isRightPanning, setIsRightPanning] = useState(false);
  const liveOverridesRef = useRef<Record<string, Partial<Layout>>>({});
  const liveSecHeightRef = useRef<{ id: string; height: number } | null>(null);

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const data = ev.data as SyncMessage | undefined;
      if (data?.type === "vendora:canvas-sync") {
        setPayload(data);
        setLiveOverrides({});
        liveOverridesRef.current = {};
        setLiveSecHeight(null);
        liveSecHeightRef.current = null;
      }
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "vendora:canvas-ready" }, "*");
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Forward keyboard shortcuts from inside iframe to parent editor
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const relevant =
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Delete", "Backspace", "Escape"].includes(e.key) ||
        ((e.ctrlKey || e.metaKey) && ["z", "y", "c", "x", "v", "d", "s", "a", "l", "h", "[", "]"].includes(e.key.toLowerCase()));
      if (relevant) {
        e.preventDefault();
        window.parent.postMessage(
          {
            type: "vendora:keydown",
            key: e.key,
            ctrlKey: e.ctrlKey,
            metaKey: e.metaKey,
            shiftKey: e.shiftKey,
          },
          "*"
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Measure selected element bounding boxes + section rects in iframe coordinates
  useEffect(() => {
    if (!payload) return;
    const measure = () => {
      const nextSecRects: Record<string, { top: number; left: number; width: number; height: number }> = {};
      document.querySelectorAll<HTMLElement>("[data-sec-id]").forEach((secEl) => {
        const id = secEl.dataset.secId;
        if (!id) return;
        const inner = (secEl.firstElementChild as HTMLElement | null) ?? secEl;
        const r = inner.getBoundingClientRect();
        nextSecRects[id] = {
          top: r.top + window.scrollY,
          left: r.left + window.scrollX,
          width: r.width,
          height: r.height,
        };
      });
      setSectionRects(nextSecRects);

      const nextBoxes: OverlayBox[] = [];
      for (const id of payload.selectedIds) {
        const sec = findElementSection(payload.document, payload.pageId, id);
        const node = sec?.children.find((c) => c.id === id);
        if (!sec || !node) continue;
        const secRect = nextSecRects[sec.id];
        if (!secRect) continue;
        const baseLayout = resolveResponsive(node.layout, payload.breakpoint);
        const ov = liveOverrides[id];
        const layout: Layout = ov ? { ...baseLayout, ...ov } : baseLayout;
        const elDom = document.querySelector<HTMLElement>(`[data-el-id="${id}"]`);
        const width = layout.width.unit === "px" ? layout.width.value : (elDom?.offsetWidth ?? 160);
        const height = layout.height.unit === "px" ? layout.height.value : (elDom?.offsetHeight ?? 48);
        nextBoxes.push({
          id,
          sectionId: sec.id,
          node,
          layout,
          absLeft: secRect.left + layout.x,
          absTop: secRect.top + layout.y,
          width,
          height,
          rotation: layout.rotation,
        });
      }
      setBoxes(nextBoxes);
    };

    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
    };
  }, [payload, liveOverrides, liveSecHeight]);

  // Apply live GPU transform preview directly on DOM nodes during active gesture (60fps!)
  useEffect(() => {
    for (const [id, ov] of Object.entries(liveOverrides)) {
      const dom = document.querySelector<HTMLElement>(`[data-el-id="${id}"]`);
      if (!dom) continue;
      if (ov.x !== undefined) dom.style.left = `${ov.x}px`;
      if (ov.y !== undefined) dom.style.top = `${ov.y}px`;
      if (ov.width) dom.style.width = `${ov.width.value}${ov.width.unit}`;
      if (ov.height) dom.style.height = `${ov.height.value}${ov.height.unit}`;
      if (ov.rotation !== undefined) dom.style.transform = ov.rotation ? `rotate(${ov.rotation}deg)` : "";
    }
  }, [liveOverrides]);

  useEffect(() => {
    if (!liveSecHeight) return;
    const secDom = document.querySelector<HTMLElement>(`[data-sec-id="${liveSecHeight.id}"]`);
    if (secDom) {
      secDom.style.minHeight = `${liveSecHeight.height}px`;
      const inner = secDom.firstElementChild as HTMLElement | null;
      if (inner) inner.style.minHeight = `${liveSecHeight.height}px`;
    }
  }, [liveSecHeight]);

  const commitInlineText = () => {
    if (!editingTextBox || !richEditRef.current) {
      setEditingTextBox(null);
      return;
    }
    const html = richEditRef.current.innerHTML;
    const text = richEditRef.current.innerText;
    window.parent.postMessage(
      { type: "vendora:commit-text", id: editingTextBox.id, html, text },
      "*"
    );
    setEditingTextBox(null);
  };

  const execRichCmd = (cmd: string, value?: string) => {
    richEditRef.current?.focus();
    document.execCommand(cmd, false, value);
  };

  const handleRootPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    setContextMenu(null);
    if (!payload) return;
    // Right-click or Middle-click drag anywhere inside canvas -> pan via screenX/screenY (zero iframe feedback loop!)
    if (e.button === 2 || e.button === 1) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      rightPanRef.current = { lastScreenX: e.screenX, lastScreenY: e.screenY, moved: false };
      setIsRightPanning(true);
      return;
    }
    if (e.button !== 0) return;
    if (editingTextBox) {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-wix-inline-editor]")) return;
      commitInlineText();
    }
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("[data-wix-overlay-control]")) return;

    const elDom = target.closest<HTMLElement>("[data-el-id]");
    const secDom = target.closest<HTMLElement>("[data-sec-id]");

    if (elDom) {
      const elId = elDom.dataset.elId!;
      const secId = secDom?.dataset.secId ?? null;
      e.preventDefault();
      e.stopPropagation();

      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        window.parent.postMessage(
          { type: "vendora:canvas-select", elementId: elId, sectionId: secId, multi: true },
          "*"
        );
        return;
      }

      const alreadySelected = payload.selectedIds.includes(elId);
      const activeIds = alreadySelected ? payload.selectedIds : [elId];
      if (!alreadySelected) {
        window.parent.postMessage(
          { type: "vendora:canvas-select", elementId: elId, sectionId: secId, multi: false },
          "*"
        );
      }

      // Check lock
      const sec = findElementSection(payload.document, payload.pageId, elId);
      const node = sec?.children.find((c) => c.id === elId);
      if (node?.locked) return;

      const initialLayouts: Record<string, Layout> = {};
      for (const id of activeIds) {
        const s = findElementSection(payload.document, payload.pageId, id);
        const n = s?.children.find((c) => c.id === id);
        if (n && !n.locked) {
          initialLayouts[id] = resolveResponsive(n.layout, payload.breakpoint);
        }
      }

      e.currentTarget.setPointerCapture(e.pointerId);
      gestureRef.current = {
        kind: "drag",
        startClientX: e.clientX,
        startClientY: e.clientY,
        sectionId: sec?.id,
        initialLayouts,
      };
      return;
    }

    // Clicked empty space -> start marquee selection + select section
    if (secDom) {
      window.parent.postMessage(
        { type: "vendora:canvas-select", elementId: null, sectionId: secDom.dataset.secId ?? null },
        "*"
      );
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    gestureRef.current = {
      kind: "marquee",
      startClientX: e.clientX + window.scrollX,
      startClientY: e.clientY + window.scrollY,
      sectionId: secDom?.dataset.secId,
      initialLayouts: {},
    };
  };

  const startResize = (box: OverlayBox, dir: HandleDir) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || box.node.locked) return;
    e.preventDefault();
    e.stopPropagation();
    rootRef.current?.setPointerCapture(e.pointerId);
    gestureRef.current = {
      kind: "resize",
      handleDir: dir,
      startClientX: e.clientX,
      startClientY: e.clientY,
      sectionId: box.sectionId,
      initialLayouts: { [box.id]: box.layout },
    };
  };

  const startRotate = (box: OverlayBox) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || box.node.locked) return;
    e.preventDefault();
    e.stopPropagation();
    rootRef.current?.setPointerCapture(e.pointerId);
    gestureRef.current = {
      kind: "rotate",
      startClientX: e.clientX,
      startClientY: e.clientY,
      sectionId: box.sectionId,
      initialLayouts: { [box.id]: box.layout },
      centerX: box.absLeft + box.width / 2 - window.scrollX,
      centerY: box.absTop + box.height / 2 - window.scrollY,
    };
  };

  const startSectionResize = (secId: string, curHeight: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    rootRef.current?.setPointerCapture(e.pointerId);
    gestureRef.current = {
      kind: "section-resize",
      startClientX: e.clientX,
      startClientY: e.clientY,
      sectionId: secId,
      initialLayouts: {},
      initialSectionHeight: curHeight,
    };
  };

  const handleRootPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!payload) return;
    if (rightPanRef.current) {
      const dx = e.screenX - rightPanRef.current.lastScreenX;
      const dy = e.screenY - rightPanRef.current.lastScreenY;
      if (dx === 0 && dy === 0) return;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) rightPanRef.current.moved = true;
      rightPanRef.current.lastScreenX = e.screenX;
      rightPanRef.current.lastScreenY = e.screenY;
      window.parent.postMessage({ type: "vendora:canvas-pan", dx, dy }, "*");
      return;
    }
    const g = gestureRef.current;

    if (!g) {
      // Hover detection
      const target = e.target as HTMLElement | null;
      const elDom = target?.closest<HTMLElement>("[data-el-id]");
      if (elDom && !payload.selectedIds.includes(elDom.dataset.elId ?? "")) {
        const r = elDom.getBoundingClientRect();
        setHovered({
          id: elDom.dataset.elId ?? "",
          name: elDom.dataset.elName ?? elDom.dataset.elType ?? "Element",
          rect: {
            id: elDom.dataset.elId ?? "",
            x: r.left + window.scrollX,
            y: r.top + window.scrollY,
            width: r.width,
            height: r.height,
          },
        });
      } else {
        setHovered(null);
      }
      return;
    }

    if (g.kind === "drag") {
      let dx = e.clientX - g.startClientX;
      let dy = e.clientY - g.startClientY;
      if (e.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0;
        else dx = 0;
      }

      const ids = Object.keys(g.initialLayouts);
      const nextOv: Record<string, Partial<Layout>> = {};
      let nextGuides: SnapGuide[] = [];

      // Single-element smart-guide snapping (disabled when holding Ctrl/Cmd)
      const primaryId = ids[0];
      if (ids.length === 1 && primaryId && payload.snapEnabled && !e.ctrlKey && !e.metaKey && g.sectionId) {
        const init = g.initialLayouts[primaryId]!;
        const sec = findElementSection(payload.document, payload.pageId, primaryId);
        const secRect = sectionRects[g.sectionId];
        if (sec && secRect) {
          const siblings: BoxRect[] = sec.children
            .filter((c) => c.id !== primaryId)
            .map((c) => {
              const l = resolveResponsive(c.layout, payload.breakpoint);
              return { id: c.id, x: l.x, y: l.y, width: l.width.value, height: l.height.value };
            });
          const snap = computeSnap(
            { id: primaryId, x: Math.round(init.x + dx), y: Math.round(init.y + dy), width: init.width.value, height: init.height.value },
            siblings,
            Math.round(secRect.width),
            Math.round(secRect.height),
            5
          );
          nextOv[primaryId] = { x: snap.x, y: snap.y };
          nextGuides = snap.guides.map((gd) => ({
            ...gd,
            pos: gd.orientation === "vertical" ? secRect.left + gd.pos : secRect.top + gd.pos,
            start: gd.orientation === "vertical" ? secRect.top + gd.start : secRect.left + gd.start,
            end: gd.orientation === "vertical" ? secRect.top + gd.end : secRect.left + gd.end,
          }));
          setHud({ x: e.clientX + 14, y: e.clientY + 14, text: `X: ${snap.x}  Y: ${snap.y}` });
        }
      } else {
        for (const id of ids) {
          const init = g.initialLayouts[id]!;
          nextOv[id] = { x: Math.round(init.x + dx), y: Math.round(init.y + dy) };
        }
        if (primaryId && nextOv[primaryId]) {
          setHud({ x: e.clientX + 14, y: e.clientY + 14, text: `X: ${nextOv[primaryId]!.x}  Y: ${nextOv[primaryId]!.y}` });
        }
      }

      liveOverridesRef.current = nextOv;
      setLiveOverrides(nextOv);
      setGuides(nextGuides);
      return;
    }

    if (g.kind === "resize" && g.handleDir) {
      const id = Object.keys(g.initialLayouts)[0];
      if (!id) return;
      const init = g.initialLayouts[id]!;
      const dx = e.clientX - g.startClientX;
      const dy = e.clientY - g.startClientY;
      const dir = g.handleDir;

      let x = init.x;
      let y = init.y;
      let w = init.width.value;
      let h = init.height.value;

      if (dir.includes("e")) w = Math.max(20, Math.round(init.width.value + dx));
      if (dir.includes("s")) h = Math.max(16, Math.round(init.height.value + dy));
      if (dir.includes("w")) {
        const nw = Math.max(20, Math.round(init.width.value - dx));
        x = Math.round(init.x + (init.width.value - nw));
        w = nw;
      }
      if (dir.includes("n")) {
        const nh = Math.max(16, Math.round(init.height.value - dy));
        y = Math.round(init.y + (init.height.value - nh));
        h = nh;
      }

      // Shift or locked aspect ratio preserves ratio on corner drags
      if ((e.shiftKey || init.aspectRatioLocked) && dir.length === 2 && init.height.value > 0) {
        const ratio = init.width.value / init.height.value;
        h = Math.max(16, Math.round(w / ratio));
      }

      // Alt resizes symmetrically from center
      if (e.altKey) {
        x = Math.round(init.x - (w - init.width.value) / 2);
        y = Math.round(init.y - (h - init.height.value) / 2);
      }

      const ov: Record<string, Partial<Layout>> = {
        [id]: {
          x,
          y,
          width: { ...init.width, value: w },
          height: { ...init.height, value: h },
        },
      };
      liveOverridesRef.current = ov;
      setLiveOverrides(ov);
      setHud({ x: e.clientX + 14, y: e.clientY + 14, text: `${w} × ${h}px` });
      return;
    }

    if (g.kind === "rotate" && g.centerX !== undefined && g.centerY !== undefined) {
      const id = Object.keys(g.initialLayouts)[0];
      if (!id) return;
      const rad = Math.atan2(e.clientY - g.centerY, e.clientX - g.centerX);
      let deg = Math.round((rad * 180) / Math.PI + 90);
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      if (deg < -180) deg += 360;
      if (deg > 180) deg -= 360;

      const ov: Record<string, Partial<Layout>> = { [id]: { rotation: deg } };
      liveOverridesRef.current = ov;
      setLiveOverrides(ov);
      setHud({ x: e.clientX + 14, y: e.clientY + 14, text: `${deg}°` });
      return;
    }

    if (g.kind === "section-resize" && g.sectionId && g.initialSectionHeight !== undefined) {
      const nextH = Math.max(80, Math.round(g.initialSectionHeight + (e.clientY - g.startClientY)));
      const next = { id: g.sectionId, height: nextH };
      liveSecHeightRef.current = next;
      setLiveSecHeight(next);
      setHud({ x: e.clientX + 14, y: e.clientY + 14, text: `Section H: ${nextH}px` });
      return;
    }

    if (g.kind === "marquee") {
      const curX = e.clientX + window.scrollX;
      const curY = e.clientY + window.scrollY;
      const x = Math.min(g.startClientX, curX);
      const y = Math.min(g.startClientY, curY);
      const width = Math.abs(curX - g.startClientX);
      const height = Math.abs(curY - g.startClientY);
      setMarquee({ id: "marquee", x, y, width, height });
    }
  };

  const handleRootPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (rightPanRef.current) {
      const wasPan = rightPanRef.current.moved;
      rightPanRef.current = null;
      setIsRightPanning(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      if (wasPan) {
        // Suppress context menu immediately following a right-click pan drag
        (window as unknown as { __vSuppressCtxUntil?: number }).__vSuppressCtxUntil = Date.now() + 200;
      }
      return;
    }
    const g = gestureRef.current;
    if (!g) return;
    gestureRef.current = null;
    setGuides([]);
    setHud(null);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    if (g.kind === "drag" || g.kind === "resize" || g.kind === "rotate") {
      const entries = Object.entries(liveOverridesRef.current);
      if (entries.length > 0) {
        window.parent.postMessage(
          {
            type: "vendora:commit-layouts",
            updates: entries.map(([id, patch]) => ({ id, patch })),
          },
          "*"
        );
      }
      return;
    }

    if (g.kind === "section-resize" && liveSecHeightRef.current) {
      window.parent.postMessage(
        {
          type: "vendora:commit-section-height",
          sectionId: liveSecHeightRef.current.id,
          height: liveSecHeightRef.current.height,
        },
        "*"
      );
      return;
    }

    if (g.kind === "marquee" && marquee && marquee.width > 6 && marquee.height > 6) {
      const hitIds: string[] = [];
      document.querySelectorAll<HTMLElement>("[data-el-id]").forEach((elDom) => {
        const r = elDom.getBoundingClientRect();
        const box: BoxRect = {
          id: elDom.dataset.elId ?? "",
          x: r.left + window.scrollX,
          y: r.top + window.scrollY,
          width: r.width,
          height: r.height,
        };
        if (rectsIntersect(marquee, box)) hitIds.push(box.id);
      });
      window.parent.postMessage(
        { type: "vendora:marquee-select", ids: hitIds, sectionId: g.sectionId ?? null },
        "*"
      );
    }
    setMarquee(null);
  };

  if (!payload) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Inter, sans-serif", fontSize: 13, color: "#6B7280" }}>
        Canvas hazırlanır...
      </div>
    );
  }

  const activeSec =
    payload.document.pages
      .find((p) => p.id === payload.pageId)
      ?.sections.find((s) => s.id === payload.selectedSectionId) ??
    payload.document.globalSections.find((s) => s.id === payload.selectedSectionId);
  const activeSecRect = activeSec ? sectionRects[activeSec.id] : undefined;
  const activeSecHeight = activeSec
    ? resolveResponsiveScalar(activeSec.props.height, payload.breakpoint)
    : 0;

  return (
    <div
      ref={rootRef}
      onPointerDown={handleRootPointerDown}
      onPointerMove={handleRootPointerMove}
      onPointerUp={handleRootPointerUp}
      onDoubleClick={(e) => {
        if (!payload) return;
        const target = e.target as HTMLElement | null;
        const elDom = target?.closest<HTMLElement>("[data-el-id]");
        if (!elDom) return;
        const elId = elDom.dataset.elId;
        const box = boxes.find((b) => b.id === elId);
        if (box && (box.node.type === "text" || box.node.type === "heading") && !box.node.locked) {
          e.stopPropagation();
          setEditingTextBox(box);
        }
      }}
      onContextMenu={(e) => {
        if (!payload) return;
        e.preventDefault();
        const suppressUntil = (window as unknown as { __vSuppressCtxUntil?: number }).__vSuppressCtxUntil ?? 0;
        if (Date.now() < suppressUntil) return;
        const target = e.target as HTMLElement | null;
        const elDom = target?.closest<HTMLElement>("[data-el-id]");
        if (!elDom) return;
        e.stopPropagation();
        const elId = elDom.dataset.elId!;
        const secDom = target?.closest<HTMLElement>("[data-sec-id]");
        if (!payload.selectedIds.includes(elId)) {
          window.parent.postMessage(
            { type: "vendora:canvas-select", elementId: elId, sectionId: secDom?.dataset.secId ?? null, multi: false },
            "*"
          );
        }
        const sec = findElementSection(payload.document, payload.pageId, elId);
        const node = sec?.children.find((c) => c.id === elId);
        setContextMenu({
          x: Math.min(e.clientX, window.innerWidth - 210),
          y: Math.min(e.clientY, window.innerHeight - 310),
          elementId: elId,
          isText: node?.type === "text" || node?.type === "heading",
          locked: Boolean(node?.locked),
        });
      }}
      style={{
        minHeight: "100vh",
        position: "relative",
        userSelect: editingTextBox ? "text" : "none",
        cursor: isRightPanning ? "grabbing" : undefined,
      }}
    >
      <SiteRenderer
        document={payload.document}
        pageId={payload.pageId}
        breakpoint={payload.breakpoint}
        isEditor
        products={payload.products}
        currency={payload.currency}
        dynamicItem={payload.dynamicItem ?? null}
      />

      {/* Optional 12-Column Page Grid Overlay */}
      {payload.showGrid && (
        <div
          style={{
            pointerEvents: "none",
            position: "fixed",
            inset: 0,
            maxWidth: `${payload.document.theme.pageWidth}px`,
            margin: "0 auto",
            display: "grid",
            gridTemplateColumns: "repeat(12, 1fr)",
            gap: 16,
            padding: "0 16px",
            zIndex: 900,
          }}
        >
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} style={{ backgroundColor: "rgba(37,99,235,0.06)", height: "100%" }} />
          ))}
        </div>
      )}

      {/* Hover Outline + Element Name Pill */}
      {hovered && (
        <div
          style={{
            pointerEvents: "none",
            position: "absolute",
            left: hovered.rect.x,
            top: hovered.rect.y,
            width: hovered.rect.width,
            height: hovered.rect.height,
            outline: "1px dashed #2563EB",
            zIndex: 910,
          }}
        >
          <span
            style={{
              position: "absolute",
              top: -18,
              left: 0,
              background: "#2563EB",
              color: "#fff",
              fontSize: 10,
              fontFamily: "Inter, sans-serif",
              fontWeight: 600,
              padding: "1px 6px",
              borderRadius: 4,
              whiteSpace: "nowrap",
            }}
          >
            {hovered.name}
          </span>
        </div>
      )}

      {/* Selected Section Bottom-Edge Height Resize Handle */}
      {activeSec && activeSecRect && payload.selectedIds.length === 0 && (
        <div
          data-wix-overlay-control
          style={{
            position: "absolute",
            left: activeSecRect.left,
            top: activeSecRect.top,
            width: activeSecRect.width,
            height: liveSecHeight?.id === activeSec.id ? liveSecHeight.height : activeSecRect.height,
            outline: "2px solid #2563EB",
            pointerEvents: "none",
            zIndex: 915,
          }}
        >
          <span
            style={{
              position: "absolute",
              top: 6,
              left: 8,
              background: "#2563EB",
              color: "#fff",
              fontSize: 10,
              fontFamily: "Inter, sans-serif",
              fontWeight: 600,
              padding: "2px 8px",
              borderRadius: 4,
            }}
          >
            {activeSec.name} · {liveSecHeight?.id === activeSec.id ? liveSecHeight.height : activeSecHeight}px
          </span>
          <button
            type="button"
            title="Drag to resize section height"
            onPointerDown={startSectionResize(activeSec.id, activeSecHeight)}
            style={{
              pointerEvents: "auto",
              position: "absolute",
              bottom: -6,
              left: "50%",
              transform: "translateX(-50%)",
              width: 48,
              height: 10,
              borderRadius: 999,
              border: "2px solid #2563EB",
              background: "#fff",
              cursor: "ns-resize",
            }}
          />
        </div>
      )}

      {/* Selected Element Bounding Boxes (8 Resize Handles + Rotate Handle + Floating Mini Toolbar) */}
      {boxes.map((box, idx) => (
        <div
          key={box.id}
          style={{
            pointerEvents: "none",
            position: "absolute",
            left: box.absLeft,
            top: box.absTop,
            width: box.width,
            height: box.height,
            transform: box.rotation ? `rotate(${box.rotation}deg)` : undefined,
            outline: box.node.locked ? "2px dashed #F59E0B" : "2px solid #2563EB",
            zIndex: 920 + idx,
          }}
        >
          {/* Floating Mini Toolbar on primary selected element */}
          {idx === 0 && (
            <div
              data-wix-overlay-control
              style={{
                pointerEvents: "auto",
                position: "absolute",
                top: -36,
                left: 0,
                display: "flex",
                alignItems: "center",
                gap: 2,
                background: "#111827",
                color: "#fff",
                padding: "4px 6px",
                borderRadius: 8,
                fontFamily: "Inter, sans-serif",
                fontSize: 11,
                boxShadow: "0 8px 24px rgba(0,0,0,0.28)",
                whiteSpace: "nowrap",
              }}
            >
              <span style={{ color: "#93C5FD", fontWeight: 600, padding: "0 4px" }}>
                {box.node.name}
              </span>
              {(box.node.type === "text" || box.node.type === "heading") && !box.node.locked && (
                <button
                  type="button"
                  title="Edit text (Double-click)"
                  onClick={() => setEditingTextBox(box)}
                  style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 3, display: "flex" }}
                >
                  <Type size={13} />
                </button>
              )}
              <button
                type="button"
                title="Bring forward (Ctrl+])"
                onClick={() => window.parent.postMessage({ type: "vendora:toolbar-action", action: "forward", id: box.id }, "*")}
                style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 3, display: "flex" }}
              >
                <Layers size={13} />
              </button>
              <button
                type="button"
                title="Duplicate (Ctrl+D)"
                onClick={() => window.parent.postMessage({ type: "vendora:toolbar-action", action: "duplicate", id: box.id }, "*")}
                style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 3, display: "flex" }}
              >
                <Copy size={13} />
              </button>
              <button
                type="button"
                title={box.node.locked ? "Unlock (Ctrl+L)" : "Lock (Ctrl+L)"}
                onClick={() => window.parent.postMessage({ type: "vendora:toolbar-action", action: "lock", id: box.id }, "*")}
                style={{ background: "transparent", border: "none", color: box.node.locked ? "#FBBF24" : "#fff", cursor: "pointer", padding: 3, display: "flex" }}
              >
                {box.node.locked ? <Lock size={13} /> : <Unlock size={13} />}
              </button>
              <button
                type="button"
                title="Delete (Del)"
                onClick={() => window.parent.postMessage({ type: "vendora:toolbar-action", action: "delete", id: box.id }, "*")}
                style={{ background: "transparent", border: "none", color: "#F87171", cursor: "pointer", padding: 3, display: "flex" }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          )}

          {/* Rotation Handle + 8 Resize Handles (only when single unlocked element) */}
          {boxes.length === 1 && !box.node.locked && (
            <>
              <button
                type="button"
                data-wix-overlay-control
                title="Rotate (hold Shift for 15° steps)"
                onPointerDown={startRotate(box)}
                style={{
                  pointerEvents: "auto",
                  position: "absolute",
                  top: -28,
                  left: "50%",
                  transform: "translateX(-50%)",
                  width: 20,
                  height: 20,
                  borderRadius: 999,
                  border: "1.5px solid #2563EB",
                  background: "#fff",
                  color: "#2563EB",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "grab",
                }}
              >
                <RotateCw size={11} />
              </button>

              {(["nw", "n", "ne", "e", "se", "s", "sw", "w"] as HandleDir[]).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  data-wix-overlay-control
                  aria-label={`Resize ${dir}`}
                  onPointerDown={startResize(box, dir)}
                  style={{
                    pointerEvents: "auto",
                    position: "absolute",
                    width: 10,
                    height: 10,
                    borderRadius: 999,
                    border: "2px solid #2563EB",
                    background: "#fff",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                    ...HANDLE_STYLES[dir],
                  }}
                />
              ))}
            </>
          )}
        </div>
      ))}

      {/* Magenta Smart Guides */}
      {guides.map((g, i) => (
        <div
          key={i}
          style={
            g.orientation === "vertical"
              ? {
                  pointerEvents: "none",
                  position: "absolute",
                  left: g.pos,
                  top: g.start,
                  width: 1,
                  height: Math.max(1, g.end - g.start),
                  backgroundColor: "#EC4899",
                  zIndex: 950,
                }
              : {
                  pointerEvents: "none",
                  position: "absolute",
                  left: g.start,
                  top: g.pos,
                  height: 1,
                  width: Math.max(1, g.end - g.start),
                  backgroundColor: "#EC4899",
                  zIndex: 950,
                }
          }
        />
      ))}

      {/* Marquee Selection Box */}
      {marquee && (
        <div
          style={{
            pointerEvents: "none",
            position: "absolute",
            left: marquee.x,
            top: marquee.y,
            width: marquee.width,
            height: marquee.height,
            border: "1px solid #2563EB",
            backgroundColor: "rgba(37, 99, 235, 0.12)",
            zIndex: 960,
          }}
        />
      )}

      {/* Live Coordinate / Dimension / Angle HUD */}
      {hud && (
        <div
          style={{
            pointerEvents: "none",
            position: "fixed",
            left: hud.x,
            top: hud.y,
            background: "#111827",
            color: "#fff",
            fontFamily: "monospace",
            fontSize: 11,
            fontWeight: 600,
            padding: "3px 8px",
            borderRadius: 6,
            boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
            zIndex: 999,
          }}
        >
          {hud.text}
        </div>
      )}

      {/* INLINE RICH TEXT EDITOR + FLOATING FORMATTING TOOLBAR */}
      {editingTextBox && (
        <div
          data-wix-inline-editor
          style={{
            position: "absolute",
            left: editingTextBox.absLeft,
            top: editingTextBox.absTop,
            width: editingTextBox.width,
            minHeight: editingTextBox.height,
            zIndex: 980,
          }}
        >
          {/* Floating Rich Text Toolbar */}
          <div
            onMouseDown={(e) => e.preventDefault()}
            style={{
              position: "absolute",
              top: -42,
              left: 0,
              display: "flex",
              alignItems: "center",
              gap: 2,
              background: "#111827",
              color: "#fff",
              padding: "5px 8px",
              borderRadius: 10,
              boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
              whiteSpace: "nowrap",
              fontFamily: "Inter, sans-serif",
            }}
          >
            <button type="button" onClick={() => execRichCmd("bold")} title="Bold" style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 4 }}><Bold size={13} /></button>
            <button type="button" onClick={() => execRichCmd("italic")} title="Italic" style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 4 }}><Italic size={13} /></button>
            <button type="button" onClick={() => execRichCmd("underline")} title="Underline" style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 4 }}><Underline size={13} /></button>
            <button type="button" onClick={() => execRichCmd("strikeThrough")} title="Strikethrough" style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 4 }}><Strikethrough size={13} /></button>
            <span style={{ width: 1, height: 14, background: "rgba(255,255,255,0.2)", margin: "0 4px" }} />
            <button type="button" onClick={() => execRichCmd("justifyLeft")} title="Align Left" style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 4 }}><AlignLeft size={13} /></button>
            <button type="button" onClick={() => execRichCmd("justifyCenter")} title="Align Center" style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 4 }}><AlignCenter size={13} /></button>
            <button type="button" onClick={() => execRichCmd("justifyRight")} title="Align Right" style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 4 }}><AlignRight size={13} /></button>
            <span style={{ width: 1, height: 14, background: "rgba(255,255,255,0.2)", margin: "0 4px" }} />
            <input
              type="color"
              title="Text color"
              defaultValue={resolveResponsive(editingTextBox.node.style, payload.breakpoint).color ?? "#111827"}
              onChange={(e) => execRichCmd("foreColor", e.target.value)}
              style={{ width: 20, height: 20, border: "none", background: "transparent", cursor: "pointer" }}
            />
            <button type="button" onClick={() => execRichCmd("removeFormat")} title="Clear formatting" style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 4 }}><RemoveFormatting size={13} /></button>
            <button
              type="button"
              onClick={commitInlineText}
              style={{ marginLeft: 4, background: "#2563EB", border: "none", color: "#fff", borderRadius: 6, padding: "3px 8px", fontSize: 11, fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              <Check size={12} /> Done
            </button>
          </div>

          {/* ContentEditable Surface */}
          <div
            ref={richEditRef}
            contentEditable
            suppressContentEditableWarning
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                commitInlineText();
              }
            }}
            dangerouslySetInnerHTML={{
              __html:
                typeof editingTextBox.node.props.html === "string" && editingTextBox.node.props.html
                  ? editingTextBox.node.props.html
                  : String(editingTextBox.node.props.text ?? ""),
            }}
            style={{
              width: "100%",
              minHeight: editingTextBox.height,
              outline: "2px solid #2563EB",
              background: "rgba(255,255,255,0.96)",
              color: resolveResponsive(editingTextBox.node.style, payload.breakpoint).color ?? "#111827",
              fontSize: `${resolveResponsive(editingTextBox.node.style, payload.breakpoint).fontSize ?? 16}px`,
              fontWeight: resolveResponsive(editingTextBox.node.style, payload.breakpoint).fontWeight ?? 400,
              lineHeight: resolveResponsive(editingTextBox.node.style, payload.breakpoint).lineHeight ?? 1.35,
              textAlign: resolveResponsive(editingTextBox.node.style, payload.breakpoint).textAlign ?? "left",
              padding: 4,
              borderRadius: 4,
              cursor: "text",
            }}
          />
        </div>
      )}

      {/* RIGHT-CLICK WIX CONTEXT MENU */}
      {contextMenu && (
        <div
          data-wix-overlay-control
          style={{
            position: "fixed",
            left: contextMenu.x,
            top: contextMenu.y,
            width: 196,
            background: "#111827",
            color: "#F9FAFB",
            borderRadius: 10,
            padding: 6,
            fontFamily: "Inter, sans-serif",
            fontSize: 12,
            boxShadow: "0 16px 40px rgba(0,0,0,0.4)",
            border: "1px solid rgba(255,255,255,0.12)",
            zIndex: 1000,
          }}
        >
          {[
            ...(contextMenu.isText && !contextMenu.locked
              ? [{ label: "Edit Text", action: "editText" }]
              : []),
            { label: "Copy (Ctrl+C)", action: "copy" },
            { label: "Cut (Ctrl+X)", action: "cut" },
            { label: "Paste (Ctrl+V)", action: "paste" },
            { label: "Duplicate (Ctrl+D)", action: "duplicate" },
            { label: "Copy Style", action: "copyStyle" },
            { label: "Paste Style", action: "pasteStyle" },
            { label: "Bring to Front", action: "front" },
            { label: "Send to Back", action: "back" },
            { label: "Align Center", action: "alignCenterH" },
            { label: contextMenu.locked ? "Unlock" : "Lock", action: "lock" },
            { label: "Hide on Breakpoint", action: "hide" },
            { label: "Delete (Del)", action: "delete", danger: true },
          ].map((item) => (
            <button
              key={item.action}
              type="button"
              onClick={() => {
                if (item.action === "editText") {
                  const box = boxes.find((b) => b.id === contextMenu.elementId);
                  if (box) setEditingTextBox(box);
                } else {
                  window.parent.postMessage(
                    { type: "vendora:toolbar-action", action: item.action, id: contextMenu.elementId },
                    "*"
                  );
                }
                setContextMenu(null);
              }}
              style={{
                width: "100%",
                textAlign: "left",
                background: "transparent",
                border: "none",
                color: "danger" in item && item.danger ? "#F87171" : "#F9FAFB",
                padding: "6px 10px",
                borderRadius: 6,
                cursor: "pointer",
                display: "block",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.1)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
