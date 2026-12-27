/**
 * Pure geometry & smart-guide snapping engine for the Wix-style canvas.
 * Computes snap adjustments (5px threshold) + magenta guide lines + distance indicators.
 */

export interface BoxRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapGuide {
  orientation: "vertical" | "horizontal";
  pos: number; // px relative to section content container
  start: number;
  end: number;
  distanceLabel?: string;
}

export interface SnapResult {
  x: number;
  y: number;
  guides: SnapGuide[];
}

export function computeSnap(
  moving: BoxRect,
  siblings: BoxRect[],
  containerWidth: number,
  containerHeight: number,
  threshold = 5
): SnapResult {
  let snappedX = moving.x;
  let snappedY = moving.y;
  const guides: SnapGuide[] = [];

  const mLeft = moving.x;
  const mCenterX = moving.x + moving.width / 2;
  const mRight = moving.x + moving.width;
  const mTop = moving.y;
  const mCenterY = moving.y + moving.height / 2;
  const mBottom = moving.y + moving.height;

  // Candidate vertical target lines (X)
  const vTargets: Array<{ pos: number; minY: number; maxY: number }> = [
    { pos: 0, minY: 0, maxY: containerHeight },
    { pos: Math.round(containerWidth / 2), minY: 0, maxY: containerHeight },
    { pos: containerWidth, minY: 0, maxY: containerHeight },
  ];
  // Candidate horizontal target lines (Y)
  const hTargets: Array<{ pos: number; minX: number; maxX: number }> = [
    { pos: 0, minX: 0, maxX: containerWidth },
    { pos: Math.round(containerHeight / 2), minX: 0, maxX: containerWidth },
    { pos: containerHeight, minX: 0, maxX: containerWidth },
  ];

  for (const s of siblings) {
    if (s.id === moving.id) continue;
    vTargets.push(
      { pos: s.x, minY: s.y, maxY: s.y + s.height },
      { pos: Math.round(s.x + s.width / 2), minY: s.y, maxY: s.y + s.height },
      { pos: s.x + s.width, minY: s.y, maxY: s.y + s.height }
    );
    hTargets.push(
      { pos: s.y, minX: s.x, maxX: s.x + s.width },
      { pos: Math.round(s.y + s.height / 2), minX: s.x, maxX: s.x + s.width },
      { pos: s.y + s.height, minX: s.x, maxX: s.x + s.width }
    );
  }

  let bestDx = threshold + 1;
  let bestVGuide: SnapGuide | null = null;
  for (const t of vTargets) {
    for (const [edge, offset] of [
      [mLeft, 0],
      [mCenterX, moving.width / 2],
      [mRight, moving.width],
    ] as const) {
      const dist = Math.abs(edge - t.pos);
      if (dist < bestDx) {
        bestDx = dist;
        snappedX = Math.round(t.pos - offset);
        bestVGuide = {
          orientation: "vertical",
          pos: t.pos,
          start: Math.min(mTop, t.minY),
          end: Math.max(mBottom, t.maxY),
        };
      }
    }
  }
  if (bestVGuide) guides.push(bestVGuide);

  let bestDy = threshold + 1;
  let bestHGuide: SnapGuide | null = null;
  for (const t of hTargets) {
    for (const [edge, offset] of [
      [mTop, 0],
      [mCenterY, moving.height / 2],
      [mBottom, moving.height],
    ] as const) {
      const dist = Math.abs(edge - t.pos);
      if (dist < bestDy) {
        bestDy = dist;
        snappedY = Math.round(t.pos - offset);
        bestHGuide = {
          orientation: "horizontal",
          pos: t.pos,
          start: Math.min(mLeft, t.minX),
          end: Math.max(mRight, t.maxX),
        };
      }
    }
  }
  if (bestHGuide) guides.push(bestHGuide);

  return { x: snappedX, y: snappedY, guides };
}

export function rectsIntersect(a: BoxRect, b: BoxRect): boolean {
  return !(
    a.x + a.width < b.x ||
    b.x + b.width < a.x ||
    a.y + a.height < b.y ||
    b.y + b.height < a.y
  );
}
