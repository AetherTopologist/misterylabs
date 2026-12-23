/** Geographic texture for the plate. Display only. Not a curvature solver. */
import { pointInPoly, type XY } from "./kernel";

export type FabricStatus = "valid" | "folded" | "singular" | "overlap" | "extrapolated" | "outside";

export type FabricOrientation = "expected" | "reflected";

/**
 * Declared reference for det ∂(x, y)/∂(lon, lat).
 * Longitude increases east, latitude increases north, and plate Y is downward-positive,
 * so a north-up chart has a negative determinant. That global sign is not a fold.
 */
export const EXPECTED_REFERENCE_SIGN = -1 as const;

export const CELL_CAP = 1600;

export type FabricPatch = {
  pts: XY[];
  geo: { lon: number; lat: number }[];
  parity: 0 | 1;
  status: FabricStatus;
};

export type FabricDot = { x: number; y: number; status: FabricStatus };

export type Fabric = {
  patches: FabricPatch[];
  dots: FabricDot[];
  cells: number;
  lonStep: number;
  latStep: number;
  requestedLonStep: number;
  requestedLatStep: number;
  subdiv: number;
  orientation: FabricOrientation;
  referenceSign: -1 | 1;
  note: string;
};

const NOTE =
  "Cells follow the inverse thin-plate map from geographic latitude and longitude onto the plate. A bent boundary is that warp. It is not, by itself, a measurement of physical extrinsic curvature. Red hatch is a local orientation reversal against the declared north-up reference, not a negative determinant. A globally reflected chart is not a fold. Amber is a near-singular Jacobian. Violet is image overlap. A dashed cell crosses outside the geographic hull.";

type Sample = {
  x: number;
  y: number;
  lon: number;
  lat: number;
  det: number;
  inImg: boolean;
  inGeo: boolean;
};

type CellRec = {
  ring: XY[];
  centroid: XY;
  box: { minX: number; maxX: number; minY: number; maxY: number };
  micros: FabricPatch[];
};

function rank(parts: FabricStatus[]): FabricStatus {
  if (parts.every((status) => status === "outside")) return "outside";
  if (parts.some((status) => status === "folded")) return "folded";
  if (parts.some((status) => status === "singular")) return "singular";
  if (parts.some((status) => status === "outside" || status === "extrapolated")) return "extrapolated";
  return "valid";
}

export function gridIndex(value: number, step: number): number {
  return Math.round(value / step);
}

export function geographicGrid(opts: {
  lon0: number;
  lon1: number;
  lat0: number;
  lat1: number;
  lonStep: number;
  latStep: number;
}): {
  lons: number[];
  lats: number[];
  lonStep: number;
  latStep: number;
  requestedLonStep: number;
  requestedLatStep: number;
  coarsened: boolean;
} {
  const requestedLonStep = opts.lonStep;
  const requestedLatStep = opts.latStep;
  let lonStep = Number.isFinite(requestedLonStep) ? Math.max(0.25, requestedLonStep) : 0.25;
  let latStep = Number.isFinite(requestedLatStep) ? Math.max(0.25, requestedLatStep) : 0.25;
  let coarsened = lonStep !== requestedLonStep || latStep !== requestedLatStep;
  const spanLon = Math.max(lonStep, opts.lon1 - opts.lon0);
  const spanLat = Math.max(latStep, opts.lat1 - opts.lat0);
  while ((spanLon / lonStep) * (spanLat / latStep) > CELL_CAP) {
    lonStep *= 2;
    latStep *= 2;
    coarsened = true;
  }
  const snap = (value: number, step: number) => Math.round(value / step) * step;
  const lons: number[] = [];
  for (let lon = Math.ceil(opts.lon0 / lonStep - 1e-9) * lonStep; lon <= opts.lon1 + 1e-6; lon += lonStep) {
    lons.push(snap(lon, lonStep));
  }
  const lats: number[] = [];
  for (let lat = Math.ceil(opts.lat0 / latStep - 1e-9) * latStep; lat <= opts.lat1 + 1e-6; lat += latStep) {
    lats.push(snap(lat, latStep));
  }
  return { lons, lats, lonStep, latStep, requestedLonStep, requestedLatStep, coarsened };
}

/** Expected, locally reversed, or near-singular relative to a declared reference sign. */
export function orientationOf(
  det: number,
  referenceSign: -1 | 1,
  singularAbs: number,
): "expected" | "reversed" | "singular" {
  if (!Number.isFinite(det) || Math.abs(det) <= singularAbs) return "singular";
  return (det > 0 ? 1 : -1) === referenceSign ? "expected" : "reversed";
}

/** Absolute determinant small compared with the chart's own typical scale. */
export function singularAbsFrom(absValues: number[]): number {
  const xs = absValues.filter((value) => Number.isFinite(value) && value > 0).sort((a, b) => a - b);
  if (!xs.length) return 0;
  return xs[Math.floor((xs.length - 1) / 2)]! * 1e-4;
}

function cross(a: XY, b: XY, c: XY): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function properIntersect(a: XY, b: XY, c: XY, d: XY): boolean {
  const c1 = cross(a, b, c);
  const c2 = cross(a, b, d);
  const c3 = cross(c, d, a);
  const c4 = cross(c, d, b);
  if (c1 === 0 || c2 === 0 || c3 === 0 || c4 === 0) return false;
  return c1 > 0 !== c2 > 0 && c3 > 0 !== c4 > 0;
}

function selfIntersects(ring: XY[]): boolean {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % n]!;
    for (let j = i + 1; j < n; j++) {
      const gap = Math.min(Math.abs(i - j), n - Math.abs(i - j));
      if (gap <= 1) continue;
      const c = ring[j]!;
      const d = ring[(j + 1) % n]!;
      if (properIntersect(a, b, c, d)) return true;
    }
  }
  return false;
}

function boxOf(ring: XY[]): CellRec["box"] {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of ring) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, maxX, minY, maxY };
}

export function weaveFabric(opts: {
  at(lon: number, lat: number): { x: number; y: number; det: number };
  safeHull: XY[];
  llHull: XY[];
  lon0: number;
  lon1: number;
  lat0: number;
  lat1: number;
  lonStep: number;
  latStep: number;
  referenceSign?: -1 | 1;
}): Fabric {
  const referenceSign = opts.referenceSign ?? EXPECTED_REFERENCE_SIGN;
  const grid = geographicGrid(opts);
  const { lons, lats, lonStep, latStep, requestedLonStep, requestedLatStep, coarsened } = grid;
  const subdiv = Math.max(3, Math.min(6, Math.round(Math.max(lonStep, latStep))));
  const cache = new Map<string, Sample>();

  const sampleAt = (lon: number, lat: number): Sample => {
    const key = `${lon.toFixed(8)},${lat.toFixed(8)}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const hit = opts.at(lon, lat);
    const sample: Sample = {
      x: hit.x,
      y: hit.y,
      lon,
      lat,
      det: hit.det,
      inImg: opts.safeHull.length < 3 || pointInPoly({ x: hit.x, y: hit.y }, opts.safeHull),
      inGeo: opts.llHull.length < 3 || pointInPoly({ x: lon, y: lat }, opts.llHull),
    };
    cache.set(key, sample);
    return sample;
  };

  const nodes: Sample[] = [];
  for (const lon of lons) {
    for (const lat of lats) nodes.push(sampleAt(lon, lat));
  }
  const singularAbs = singularAbsFrom(nodes.map((node) => Math.abs(node.det)));
  let expected = 0;
  let reversed = 0;
  for (const node of nodes) {
    if (!node.inImg || !node.inGeo) continue;
    const orient = orientationOf(node.det, referenceSign, singularAbs);
    if (orient === "expected") expected++;
    else if (orient === "reversed") reversed++;
  }
  const reflected = expected === 0 && reversed > 0;

  const statusOf = (sample: Sample): FabricStatus => {
    if (!sample.inImg) return "outside";
    if (!sample.inGeo) return "extrapolated";
    const orient = orientationOf(sample.det, referenceSign, singularAbs);
    if (orient === "singular") return "singular";
    if (orient === "reversed" && !reflected) return "folded";
    return "valid";
  };

  const dots: FabricDot[] = nodes.map((node) => ({ x: node.x, y: node.y, status: statusOf(node) }));
  const patches: FabricPatch[] = [];
  const cells: CellRec[] = [];
  let cellCount = 0;

  for (let ix = 0; ix < lons.length - 1; ix++) {
    for (let iy = 0; iy < lats.length - 1; iy++) {
      const lonA = lons[ix]!;
      const latA = lats[iy]!;
      const lonB = lons[ix + 1]!;
      const latB = lats[iy + 1]!;
      const parity = (((gridIndex(lonA, lonStep) + gridIndex(latA, latStep)) % 2) + 2) % 2 as 0 | 1;
      cellCount++;
      const micros: FabricPatch[] = [];
      for (let u = 0; u < subdiv; u++) {
        for (let v = 0; v < subdiv; v++) {
          const corners = ([
            [u, v],
            [u + 1, v],
            [u + 1, v + 1],
            [u, v + 1],
          ] as const).map(([su, sv]) =>
            sampleAt(lonA + ((lonB - lonA) * su) / subdiv, latA + ((latB - latA) * sv) / subdiv),
          );
          const patch: FabricPatch = {
            pts: corners.map(({ x, y }) => ({ x, y })),
            geo: corners.map(({ lon, lat }) => ({ lon, lat })),
            parity,
            status: rank(corners.map(statusOf)),
          };
          micros.push(patch);
          patches.push(patch);
        }
      }
      const ring: XY[] = [];
      const pushRing = (lon: number, lat: number) => {
        const sample = sampleAt(lon, lat);
        const prev = ring[ring.length - 1];
        if (prev && prev.x === sample.x && prev.y === sample.y) return;
        ring.push({ x: sample.x, y: sample.y });
      };
      for (let u = 0; u < subdiv; u++) pushRing(lonA + ((lonB - lonA) * u) / subdiv, latA);
      for (let v = 0; v < subdiv; v++) pushRing(lonB, latA + ((latB - latA) * v) / subdiv);
      for (let u = subdiv; u > 0; u--) pushRing(lonA + ((lonB - lonA) * u) / subdiv, latB);
      for (let v = subdiv; v > 0; v--) pushRing(lonA, latA + ((latB - latA) * v) / subdiv);
      const centroid = sampleAt((lonA + lonB) / 2, (latA + latB) / 2);
      cells.push({ ring, centroid: { x: centroid.x, y: centroid.y }, box: boxOf(ring), micros });
    }
  }

  const overlap = new Set<number>();
  for (let i = 0; i < cells.length; i++) {
    if (selfIntersects(cells[i]!.ring)) overlap.add(i);
  }
  if (cells.length > 1) {
    const reach = cells.reduce((sum, cell) => sum + Math.max(cell.box.maxX - cell.box.minX, cell.box.maxY - cell.box.minY), 0);
    const bin = Math.max(reach / cells.length, 1e-6);
    const buckets = new Map<string, number[]>();
    const add = (key: string, index: number) => {
      const list = buckets.get(key);
      if (list) list.push(index);
      else buckets.set(key, [index]);
    };
    for (let i = 0; i < cells.length; i++) {
      const box = cells[i]!.box;
      const x0 = Math.floor(box.minX / bin);
      const x1 = Math.floor(box.maxX / bin);
      const y0 = Math.floor(box.minY / bin);
      const y1 = Math.floor(box.maxY / bin);
      if (x1 - x0 > 8 || y1 - y0 > 8) {
        add("*", i);
        continue;
      }
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) add(`${x}:${y}`, i);
    }
    const seen = new Set<string>();
    const consider = (i: number, j: number) => {
      if (i === j) return;
      const a = Math.min(i, j);
      const b = Math.max(i, j);
      const key = `${a}:${b}`;
      if (seen.has(key)) return;
      seen.add(key);
      if (overlap.has(a) && overlap.has(b)) return;
      const left = cells[a]!;
      const right = cells[b]!;
      if (
        left.box.maxX < right.box.minX ||
        right.box.maxX < left.box.minX ||
        left.box.maxY < right.box.minY ||
        right.box.maxY < left.box.minY
      ) {
        return;
      }
      if (pointInPoly(left.centroid, right.ring) || pointInPoly(right.centroid, left.ring)) {
        overlap.add(a);
        overlap.add(b);
      }
    };
    for (const list of buckets.values()) {
      for (let p = 0; p < list.length; p++) for (let q = p + 1; q < list.length; q++) consider(list[p]!, list[q]!);
    }
    const wide = buckets.get("*") ?? [];
    for (const i of wide) for (let j = 0; j < cells.length; j++) consider(i, j);
  }
  for (const index of overlap) {
    for (const patch of cells[index]!.micros) {
      if (patch.status !== "outside") patch.status = "overlap";
    }
    const centroid = cells[index]!.centroid;
    for (const dot of dots) {
      if (dot.x === centroid.x && dot.y === centroid.y && dot.status !== "outside") dot.status = "overlap";
    }
  }

  const spacing = coarsened
    ? `Requested ${requestedLonStep}° by ${requestedLatStep}°. Effective ${lonStep}° by ${latStep}°, because the weave stops at ${CELL_CAP} cells. `
    : "";
  const reflection = reflected
    ? "The whole chart is reflected relative to the declared north-up, downward-positive reference. That global orientation is not a fold. "
    : "";

  return {
    patches,
    dots,
    cells: cellCount,
    lonStep,
    latStep,
    requestedLonStep,
    requestedLatStep,
    subdiv,
    orientation: reflected ? "reflected" : "expected",
    referenceSign,
    note: `${spacing}${reflection}${NOTE}`,
  };
}

export function paintFabric(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  plateW: number,
  plateH: number,
  fabric: Fabric,
  draw: { checker: boolean; dots: boolean; dotR: number },
) {
  ctx.clearRect(0, 0, width, height);
  const sx = width / plateW;
  const sy = height / plateH;
  const to = (p: XY) => ({ x: p.x * sx, y: p.y * sy });
  const trace = (pts: XY[]) => {
    ctx.beginPath();
    pts.forEach((p, i) => {
      const q = to(p);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    });
    ctx.closePath();
  };
  if (draw.checker) {
    for (const patch of fabric.patches) {
      if (patch.status === "outside" || patch.pts.length < 3) continue;
      trace(patch.pts);
      if (patch.status === "valid") {
        ctx.fillStyle = patch.parity === 0 ? "rgba(196,164,106,0.78)" : "rgba(10,26,44,0.62)";
        ctx.fill();
      } else if (patch.status === "folded") {
        ctx.fillStyle = "rgba(183,28,28,0.28)";
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = "rgba(183,28,28,0.95)";
        ctx.lineWidth = 1;
        const box = patch.pts.reduce(
          (acc, p) => ({
            minX: Math.min(acc.minX, p.x),
            maxX: Math.max(acc.maxX, p.x),
            minY: Math.min(acc.minY, p.y),
            maxY: Math.max(acc.maxY, p.y),
          }),
          { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
        );
        ctx.beginPath();
        ctx.moveTo(box.minX * sx, box.minY * sy);
        ctx.lineTo(box.maxX * sx, box.maxY * sy);
        ctx.moveTo(box.minX * sx, box.maxY * sy);
        ctx.lineTo(box.maxX * sx, box.minY * sy);
        ctx.stroke();
        ctx.restore();
      } else if (patch.status === "overlap") {
        ctx.fillStyle = "rgba(106,76,156,0.35)";
        ctx.fill();
      } else if (patch.status === "singular") {
        ctx.save();
        ctx.strokeStyle = "rgba(212,160,23,0.95)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = "rgba(200,206,214,0.9)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  if (draw.dots) {
    const r = Math.max(1, draw.dotR) * sx;
    for (const dot of fabric.dots) {
      if (dot.status === "outside") continue;
      ctx.beginPath();
      ctx.arc(dot.x * sx, dot.y * sy, r, 0, Math.PI * 2);
      ctx.fillStyle =
        dot.status === "folded"
          ? "#b71c1c"
          : dot.status === "overlap"
            ? "#6a4c9c"
            : dot.status === "singular"
              ? "#d4a017"
              : dot.status === "extrapolated"
                ? "#8e98a3"
                : "#f4efe4";
      ctx.fill();
    }
  }
}
