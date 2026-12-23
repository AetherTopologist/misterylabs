/** Screen framing for the plate. Landmark coordinates are never stored here. */

export type Domain = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  yDown: boolean;
};

export type Camera = { zoom: number; panX: number; panY: number };

export type Frame = {
  s: number;
  ox: number;
  oy: number;
  dw: number;
  dh: number;
  base: number;
};

export const ZOOM_MIN = 0.4;
export const ZOOM_MAX = 12;

export function clampZoom(zoom: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
}

export function fitCamera(): Camera {
  return { zoom: 1, panX: 0, panY: 0 };
}

export function frameOf(domain: Domain, width: number, height: number, camera: Camera, pad = 12): Frame {
  const dw = domain.maxX - domain.minX;
  const dh = domain.maxY - domain.minY;
  const base = Math.min((width - pad * 2) / dw, (height - pad * 2) / dh);
  const s = base * camera.zoom;
  return {
    s,
    ox: (width - dw * s) / 2 + camera.panX,
    oy: (height - dh * s) / 2 + camera.panY,
    dw,
    dh,
    base,
  };
}

export function screenToWorld(fr: Frame, sx: number, sy: number, domain: Domain): { x: number; y: number } {
  const nx = (sx - fr.ox) / (fr.dw * fr.s);
  const ny = (sy - fr.oy) / (fr.dh * fr.s);
  return {
    x: domain.minX + nx * (domain.maxX - domain.minX),
    y: domain.yDown ? domain.minY + ny * (domain.maxY - domain.minY) : domain.maxY - ny * (domain.maxY - domain.minY),
  };
}

/** Wheel zoom. The plate pixel under (sx, sy) stays under that pixel. Device pixel ratio is not an input. */
export function zoomAbout(
  domain: Domain,
  width: number,
  height: number,
  camera: Camera,
  sx: number,
  sy: number,
  factor: number,
  pad = 12,
): Camera {
  const before = frameOf(domain, width, height, camera, pad);
  const world = screenToWorld(before, sx, sy, domain);
  const zoom = clampZoom(camera.zoom * factor);
  const s = before.base * zoom;
  const nx = (world.x - domain.minX) / before.dw;
  const ny = domain.yDown
    ? (world.y - domain.minY) / before.dh
    : (domain.maxY - world.y) / before.dh;
  const ox = sx - nx * before.dw * s;
  const oy = sy - ny * before.dh * s;
  return {
    zoom,
    panX: ox - (width - before.dw * s) / 2,
    panY: oy - (height - before.dh * s) / 2,
  };
}

export function panBy(camera: Camera, dx: number, dy: number): Camera {
  return { ...camera, panX: camera.panX + dx, panY: camera.panY + dy };
}

export type NavTool = "navigate" | "move" | "place";

/** What a pointer-down is allowed to do. One finger on a phone does not pan unless direct touch is on. */
export function gestureIntent(opts: {
  coarse: boolean;
  directTouch: boolean;
  pointers: number;
  button: number;
  space: boolean;
  tool: NavTool;
  hit: boolean;
}): "pan" | "pinch" | "place" | "move" | "select" | "none" {
  if (opts.pointers >= 2) return opts.directTouch || !opts.coarse ? "pinch" : "none";
  if (opts.space || opts.button === 1) return "pan";
  if (opts.button !== 0) return "none";
  if (opts.coarse && !opts.directTouch) {
    if (opts.tool === "place") return "place";
    if (opts.hit && opts.tool === "move") return "move";
    if (opts.hit) return "select";
    return "none";
  }
  if (opts.tool === "place") return "place";
  if (opts.hit && opts.tool === "move") return "move";
  if (opts.tool === "navigate") return "pan";
  if (opts.hit) return "select";
  return "none";
}
export function nudgePlate(point: { x: number; y: number }, dx: number, dy: number): { x: number; y: number } {
  return { x: point.x + dx, y: point.y + dy };
}

/** Isolines of an existing sample grid. Display only. */
export function isoSegments(
  values: ArrayLike<number>,
  cols: number,
  rows: number,
  level: number,
): [number, number, number, number][] {
  const at = (c: number, r: number) => values[r * cols + c]!;
  const segs: [number, number, number, number][] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = at(c, r);
      const b = at(c + 1, r);
      const d = at(c, r + 1);
      const e = at(c + 1, r + 1);
      if (![a, b, d, e].every(Number.isFinite)) continue;
      const edge = (p: number, q: number, x0: number, y0: number, x1: number, y1: number) => {
        if ((p < level && q < level) || (p >= level && q >= level) || p === q) return null;
        const t = (level - p) / (q - p);
        return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t] as const;
      };
      const hits = [
        edge(a, b, c, r, c + 1, r),
        edge(b, e, c + 1, r, c + 1, r + 1),
        edge(d, e, c, r + 1, c + 1, r + 1),
        edge(a, d, c, r, c, r + 1),
      ].filter((hit): hit is readonly [number, number] => hit != null);
      if (hits.length >= 2) segs.push([hits[0]![0], hits[0]![1], hits[1]![0], hits[1]![1]]);
    }
  }
  return segs;
}
