"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Move,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";

type HandleDir = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

const HANDLE_CURSORS: Record<HandleDir, string> = {
  nw: "cursor-nwse-resize",
  n: "cursor-ns-resize",
  ne: "cursor-nesw-resize",
  e: "cursor-ew-resize",
  se: "cursor-nwse-resize",
  s: "cursor-ns-resize",
  sw: "cursor-nesw-resize",
  w: "cursor-ew-resize",
};

const HANDLE_POSITIONS: Record<HandleDir, string> = {
  nw: "-left-1.5 -top-1.5",
  n: "left-1/2 -top-1.5 -translate-x-1/2",
  ne: "-right-1.5 -top-1.5",
  e: "-right-1.5 top-1/2 -translate-y-1/2",
  se: "-bottom-1.5 -right-1.5",
  s: "-bottom-1.5 left-1/2 -translate-x-1/2",
  sw: "-bottom-1.5 -left-1.5",
  w: "-left-1.5 top-1/2 -translate-y-1/2",
};

export interface WixElementBoxProps {
  label: string;
  selected: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  zIndex?: number;
  opacity?: number;
  onSelect: () => void;
  onChangeGeometry: (patch: { x: number; y: number; width: number; height: number }) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  onDoubleClick?: () => void;
  children: ReactNode;
}

/**
 * Free-floating Wix-style interactive bounding box for canvas elements
 * (Text, Image, Button, Shape, Badge):
 * - Smooth Pointer-Capture Drag (X/Y)
 * - 8-Point Resize Handles (NW, N, NE, E, SE, S, SW, W)
 * - Live Coordinate/Dimension HUD
 * - Floating Wix Quick Action Bar
 */
export function WixElementBox({
  label,
  selected,
  x,
  y,
  width,
  height,
  rotation = 0,
  zIndex = 20,
  opacity = 1,
  onSelect,
  onChangeGeometry,
  onDuplicate,
  onDelete,
  onBringForward,
  onSendBackward,
  onDoubleClick,
  children,
}: WixElementBoxProps) {
  const [dragging, setDragging] = useState(false);
  const [resizing, setResizing] = useState(false);
  const dragOrigin = useRef<{
    startX: number;
    startY: number;
    initX: number;
    initY: number;
    initW: number;
    initH: number;
    dir?: HandleDir;
  } | null>(null);

  const startDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    // Allow clicking inputs/textareas inside inline edit mode without hijacking
    const targetTag = (e.target as HTMLElement)?.tagName;
    if (targetTag === "INPUT" || targetTag === "TEXTAREA") return;
    e.stopPropagation();
    onSelect();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragOrigin.current = {
      startX: e.clientX,
      startY: e.clientY,
      initX: x,
      initY: y,
      initW: width,
      initH: height,
    };
  };

  const moveDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragOrigin.current) return;
    e.stopPropagation();
    const dx = e.clientX - dragOrigin.current.startX;
    const dy = e.clientY - dragOrigin.current.startY;
    onChangeGeometry({
      x: Math.round(dragOrigin.current.initX + dx),
      y: Math.round(dragOrigin.current.initY + dy),
      width: dragOrigin.current.initW,
      height: dragOrigin.current.initH,
    });
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    e.stopPropagation();
    setDragging(false);
    dragOrigin.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  };

  const startResize = (dir: HandleDir) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect();
    e.currentTarget.setPointerCapture(e.pointerId);
    setResizing(true);
    dragOrigin.current = {
      startX: e.clientX,
      startY: e.clientY,
      initX: x,
      initY: y,
      initW: width,
      initH: height,
      dir,
    };
  };

  const moveResize = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!resizing || !dragOrigin.current?.dir) return;
    e.stopPropagation();
    const { startX, startY, initX, initY, initW, initH, dir } = dragOrigin.current;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    let nextX = initX;
    let nextY = initY;
    let nextW = initW;
    let nextH = initH;

    const minW = 48;
    const minH = 28;

    if (dir.includes("e")) nextW = Math.max(minW, Math.round(initW + dx));
    if (dir.includes("s")) nextH = Math.max(minH, Math.round(initH + dy));
    if (dir.includes("w")) {
      const candidateW = Math.max(minW, Math.round(initW - dx));
      nextX = Math.round(initX + (initW - candidateW));
      nextW = candidateW;
    }
    if (dir.includes("n")) {
      const candidateH = Math.max(minH, Math.round(initH - dy));
      nextY = Math.round(initY + (initH - candidateH));
      nextH = candidateH;
    }

    onChangeGeometry({ x: nextX, y: nextY, width: nextW, height: nextH });
  };

  const endResize = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!resizing) return;
    e.stopPropagation();
    setResizing(false);
    dragOrigin.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  return (
    <div
      style={{
        position: "absolute",
        left: `${x}px`,
        top: `${y}px`,
        width: `${width}px`,
        height: `${height}px`,
        zIndex: selected ? Math.max(zIndex, 40) : zIndex,
        opacity,
        transform: rotation ? `rotate(${rotation}deg)` : undefined,
      }}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onDoubleClick?.();
      }}
      className={cn(
        "group select-none",
        dragging ? "cursor-grabbing" : "cursor-grab",
        selected
          ? "ring-2 ring-[#2563EB] ring-offset-0"
          : "hover:ring-1 hover:ring-dashed hover:ring-[#2563EB]/75"
      )}
    >
      {/* Floating Wix Quick Action Toolbar */}
      {selected && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="absolute -top-9 left-0 z-50 flex items-center gap-0.5 rounded-lg bg-[#111827] px-1.5 py-1 text-[11px] font-medium text-white shadow-lg"
        >
          <span className="mr-1 flex items-center gap-1 px-1 text-[10px] font-semibold uppercase tracking-wide text-[#93C5FD]">
            <Move className="h-3 w-3" />
            {label}
          </span>
          <button
            type="button"
            onClick={onBringForward}
            title="Bring forward"
            className="cursor-pointer rounded p-1 hover:bg-white/15"
          >
            <Layers className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onSendBackward}
            title="Send backward"
            className="cursor-pointer rounded p-1 hover:bg-white/15"
          >
            <ArrowDown className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            title="Duplicate"
            className="cursor-pointer rounded p-1 hover:bg-white/15"
          >
            <Copy className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            title="Delete (Del)"
            className="cursor-pointer rounded p-1 text-red-400 hover:bg-red-500/20"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Live Position & Dimension HUD while dragging or resizing */}
      {selected && (dragging || resizing) && (
        <div className="pointer-events-none absolute -bottom-7 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#2563EB] px-2 py-0.5 font-mono text-[10px] font-semibold text-white shadow">
          {width} × {height}px · X:{x} Y:{y}
        </div>
      )}

      {/* 8 Wix Resize Handles */}
      {selected &&
        (["nw", "n", "ne", "e", "se", "s", "sw", "w"] as HandleDir[]).map((dir) => (
          <button
            key={dir}
            type="button"
            aria-label={`Resize ${dir}`}
            onPointerDown={startResize(dir)}
            onPointerMove={moveResize}
            onPointerUp={endResize}
            className={cn(
              "absolute z-50 h-3 w-3 rounded-full border-2 border-[#2563EB] bg-white shadow-sm transition-transform hover:scale-125",
              HANDLE_POSITIONS[dir],
              HANDLE_CURSORS[dir]
            )}
          />
        ))}

      {/* Inner Element Content */}
      <div className="h-full w-full overflow-hidden">{children}</div>
    </div>
  );
}

export interface WixSectionBoxProps {
  label: string;
  selected: boolean;
  visible: boolean;
  index: number;
  total: number;
  offsetX: number;
  offsetY: number;
  widthPct: number;
  minHeight: number;
  zIndex: number;
  opacity: number;
  isDropTarget: boolean;
  onSelect: () => void;
  onChangeLayout: (patch: {
    offsetX?: number;
    offsetY?: number;
    widthPct?: number;
    minHeight?: number;
  }) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggleVisible: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onResetLayout: () => void;
  onDragStartReorder: () => void;
  onDragOverReorder: () => void;
  onDropReorder: () => void;
  onDropPaletteItem?: (payload: string, relX: number, relY: number) => void;
  children: ReactNode;
}

/**
 * Wix-style interactive wrapper for page sections:
 * - Drag & drop reorder directly on the canvas (with blue insertion indicator)
 * - Free X/Y drag via Move handle
 * - Interactive Left / Right / Bottom / Corner resize handles (Width % & Min Height px)
 * - Floating Wix Section Toolbar (Label, Move Up/Down, Visibility, Duplicate, Reset, Delete)
 */
export function WixSectionBox({
  label,
  selected,
  visible,
  index,
  total,
  offsetX,
  offsetY,
  widthPct,
  minHeight,
  zIndex,
  opacity,
  isDropTarget,
  onSelect,
  onChangeLayout,
  onMoveUp,
  onMoveDown,
  onToggleVisible,
  onDuplicate,
  onDelete,
  onResetLayout,
  onDragStartReorder,
  onDragOverReorder,
  onDropReorder,
  onDropPaletteItem,
  children,
}: WixSectionBoxProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [activeMode, setActiveMode] = useState<"idle" | "move" | "resize">("idle");
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    initOffsetX: number;
    initOffsetY: number;
    initWidthPct: number;
    initHeight: number;
    parentWidth: number;
    dir?: "e" | "w" | "s" | "se" | "sw";
  } | null>(null);

  const startMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect();
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveMode("move");
    const rect = boxRef.current?.getBoundingClientRect();
    gestureRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initOffsetX: offsetX,
      initOffsetY: offsetY,
      initWidthPct: widthPct,
      initHeight: minHeight || Math.round(rect?.height ?? 160),
      parentWidth: boxRef.current?.parentElement?.clientWidth ?? 1000,
    };
  };

  const onMovePointer = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (activeMode !== "move" || !gestureRef.current) return;
    e.stopPropagation();
    const dx = e.clientX - gestureRef.current.startX;
    const dy = e.clientY - gestureRef.current.startY;
    // Snap to X=0 when within ±6px
    const rawX = Math.round(gestureRef.current.initOffsetX + dx);
    const snappedX = Math.abs(rawX) <= 6 ? 0 : rawX;
    onChangeLayout({
      offsetX: snappedX,
      offsetY: Math.round(gestureRef.current.initOffsetY + dy),
    });
  };

  const endMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (activeMode !== "move") return;
    e.stopPropagation();
    setActiveMode("idle");
    gestureRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const startResize =
    (dir: "e" | "w" | "s" | "se" | "sw") => (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      onSelect();
      e.currentTarget.setPointerCapture(e.pointerId);
      setActiveMode("resize");
      const rect = boxRef.current?.getBoundingClientRect();
      gestureRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        initOffsetX: offsetX,
        initOffsetY: offsetY,
        initWidthPct: widthPct,
        initHeight: minHeight || Math.round(rect?.height ?? 160),
        parentWidth: boxRef.current?.parentElement?.clientWidth ?? 1000,
        dir,
      };
    };

  const onResizePointer = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (activeMode !== "resize" || !gestureRef.current?.dir) return;
    e.stopPropagation();
    const { startX, startY, initWidthPct, initHeight, parentWidth, dir } = gestureRef.current;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    const patch: { widthPct?: number; minHeight?: number } = {};
    if (dir === "e" || dir === "se") {
      const deltaPct = (dx / Math.max(parentWidth, 320)) * 100 * 2;
      patch.widthPct = Math.min(100, Math.max(35, Math.round(initWidthPct + deltaPct)));
    }
    if (dir === "w" || dir === "sw") {
      const deltaPct = (-dx / Math.max(parentWidth, 320)) * 100 * 2;
      patch.widthPct = Math.min(100, Math.max(35, Math.round(initWidthPct + deltaPct)));
    }
    if (dir === "s" || dir === "se" || dir === "sw") {
      patch.minHeight = Math.max(56, Math.round(initHeight + dy));
    }
    onChangeLayout(patch);
  };

  const endResize = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (activeMode !== "resize") return;
    e.stopPropagation();
    setActiveMode("idle");
    gestureRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const hasCustomLayout = offsetX !== 0 || offsetY !== 0 || widthPct !== 100 || minHeight > 0;

  return (
    <div
      ref={boxRef}
      draggable={!selected}
      onDragStart={(e) => {
        if (selected) return;
        e.dataTransfer.effectAllowed = "move";
        onDragStartReorder();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOverReorder();
      }}
      onDrop={(e) => {
        e.preventDefault();
        const palettePayload = e.dataTransfer.getData("application/x-vendora-palette");
        if (palettePayload && onDropPaletteItem) {
          const rect = boxRef.current?.getBoundingClientRect();
          const relX = rect ? Math.max(8, Math.round(e.clientX - rect.left - 60)) : 48;
          const relY = rect ? Math.max(8, Math.round(e.clientY - rect.top - 24)) : 48;
          onDropPaletteItem(palettePayload, relX, relY);
          return;
        }
        onDropReorder();
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      style={{
        width: `${widthPct}%`,
        minHeight: minHeight > 0 ? `${minHeight}px` : undefined,
        transform: offsetX || offsetY ? `translate3d(${offsetX}px, ${offsetY}px, 0)` : undefined,
        zIndex: selected ? Math.max(zIndex, 30) : zIndex,
        opacity: visible ? opacity : 0.35,
      }}
      className={cn(
        "group/sec relative mx-auto transition-shadow",
        isDropTarget && "border-t-4 border-[#2563EB]",
        selected
          ? "outline-2 outline-[#2563EB] -outline-offset-2"
          : "cursor-pointer hover:outline-2 hover:outline-dashed hover:outline-[#2563EB]/65 hover:-outline-offset-2"
      )}
    >
      {/* Floating Wix Section Action Bar */}
      {selected && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-3 top-2 z-40 flex flex-wrap items-center gap-0.5 rounded-lg bg-[#111827]/95 px-2 py-1 text-[11px] font-medium text-white shadow-xl backdrop-blur-sm"
        >
          <button
            type="button"
            onPointerDown={startMove}
            onPointerMove={onMovePointer}
            onPointerUp={endMove}
            title="Drag to move X / Y position"
            className="mr-1 inline-flex cursor-grab items-center gap-1 rounded bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white active:cursor-grabbing"
          >
            <Move className="h-3 w-3" />
            <span>{label}</span>
          </button>

          <button
            type="button"
            disabled={index === 0}
            onClick={onMoveUp}
            title="Move section up"
            className="cursor-pointer rounded p-1 hover:bg-white/15 disabled:opacity-30"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={index >= total - 1}
            onClick={onMoveDown}
            title="Move section down"
            className="cursor-pointer rounded p-1 hover:bg-white/15 disabled:opacity-30"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleVisible}
            title={visible ? "Hide section" : "Show section"}
            className="cursor-pointer rounded p-1 hover:bg-white/15"
          >
            {visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            title="Duplicate section"
            className="cursor-pointer rounded p-1 hover:bg-white/15"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          {hasCustomLayout && (
            <button
              type="button"
              onClick={onResetLayout}
              title="Reset size & position"
              className="cursor-pointer rounded p-1 text-amber-300 hover:bg-white/15"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onDelete}
            title="Delete section (Del)"
            className="cursor-pointer rounded p-1 text-red-400 hover:bg-red-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Live Dimension & Offset HUD while dragging/resizing */}
      {selected && activeMode !== "idle" && (
        <div className="pointer-events-none absolute right-3 top-2 z-50 rounded-md bg-[#2563EB] px-2 py-0.5 font-mono text-[10px] font-semibold text-white shadow">
          W:{widthPct}% · H:{minHeight || "auto"}px · X:{offsetX} Y:{offsetY}
        </div>
      )}

      {/* Section Resize Handles (Right, Left, Bottom, SE, SW) */}
      {selected && (
        <>
          <button
            type="button"
            aria-label="Resize width right"
            onPointerDown={startResize("e")}
            onPointerMove={onResizePointer}
            onPointerUp={endResize}
            className="absolute right-0 top-1/2 z-40 h-8 w-2.5 -translate-y-1/2 translate-x-1/2 cursor-ew-resize rounded-full border-2 border-[#2563EB] bg-white shadow"
          />
          <button
            type="button"
            aria-label="Resize width left"
            onPointerDown={startResize("w")}
            onPointerMove={onResizePointer}
            onPointerUp={endResize}
            className="absolute left-0 top-1/2 z-40 h-8 w-2.5 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize rounded-full border-2 border-[#2563EB] bg-white shadow"
          />
          <button
            type="button"
            aria-label="Resize height bottom"
            onPointerDown={startResize("s")}
            onPointerMove={onResizePointer}
            onPointerUp={endResize}
            className="absolute bottom-0 left-1/2 z-40 h-2.5 w-10 -translate-x-1/2 translate-y-1/2 cursor-ns-resize rounded-full border-2 border-[#2563EB] bg-white shadow"
          />
          <button
            type="button"
            aria-label="Resize bottom right corner"
            onPointerDown={startResize("se")}
            onPointerMove={onResizePointer}
            onPointerUp={endResize}
            className="absolute -bottom-1.5 -right-1.5 z-40 h-3.5 w-3.5 cursor-nwse-resize rounded-full border-2 border-[#2563EB] bg-white shadow"
          />
          <button
            type="button"
            aria-label="Resize bottom left corner"
            onPointerDown={startResize("sw")}
            onPointerMove={onResizePointer}
            onPointerUp={endResize}
            className="absolute -bottom-1.5 -left-1.5 z-40 h-3.5 w-3.5 cursor-nesw-resize rounded-full border-2 border-[#2563EB] bg-white shadow"
          />
        </>
      )}

      {children}
    </div>
  );
}
