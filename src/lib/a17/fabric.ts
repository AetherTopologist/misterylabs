/** Geographic texture for the plate. Display only. Not a curvature solver. */
import { pointInPoly, type XY } from "./kernel";

export type FabricStatus = "valid" | "folded" | "extrapolated" | "outside";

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
  subdiv: number;
  note: string;
};

const NOTE =
  "Cells follow the inverse thin-plate map from geographic latitude and longitude onto the plate. A bent boundary is that warp. It is not, by itself, a measurement of physical extrinsic curvature. Red hatch marks a folded Jacobian. A dashed cell crosses outside the geographic hull.";

function rank(parts: FabricStatus[]): FabricStatus {
  if (parts.every((status) => status === "outside")) return "outside";
  if (parts.some((status) => status === "folded")) return "folded";
  if (parts.some((status) => status === "outside" || status === "extrapolated")) return "extrapolated";
  return "valid";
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
}): Fabric {
  let lonStep = Math.max(0.25, opts.lonStep);
  let latStep = Math.max(0.25, opts.latStep);
  let coarsened = false;
  const spanLon = Math.max(lonStep, opts.lon1 - opts.lon0);
  const spanLat = Math.max(latStep, opts.lat1 - opts.lat0);
  while ((spanLon / lonStep) * (spanLat / latStep) > 1600) {
    lonStep *= 2;
    latStep *= 2;
    coarsened = true;
  }
  const subdiv = Math.max(3, Math.min(6, Math.round(Math.max(lonStep, latStep))));
  const lons: number[] = [];
  for (let lon = Math.ceil(opts.lon0 / lonStep) * lonStep; lon <= opts.lon1 + 1e-6; lon += lonStep) lons.push(lon);
  const lats: number[] = [];
  for (let lat = Math.ceil(opts.lat0 / latStep) * latStep; lat <= opts.lat1 + 1e-6; lat += latStep) lats.push(lat);

  const classify = (lon: number, lat: number) => {
    const hit = opts.at(lon, lat);
    const inImg = opts.safeHull.length < 3 || pointInPoly({ x: hit.x, y: hit.y }, opts.safeHull);
    const inGeo = opts.llHull.length < 3 || pointInPoly({ x: lon, y: lat }, opts.llHull);
    let status: FabricStatus = "valid";
    if (!inImg) status = "outside";
    else if (!(hit.det >= 0)) status = "folded";
    else if (!inGeo) status = "extrapolated";
    return { x: hit.x, y: hit.y, status, lon, lat };
  };

  const patches: FabricPatch[] = [];
  const dots: FabricDot[] = [];
  for (const lon of lons) {
    for (const lat of lats) {
      const node = classify(lon, lat);
      dots.push({ x: node.x, y: node.y, status: node.status });
    }
  }

  let cells = 0;
  for (let ix = 0; ix < lons.length - 1; ix++) {
    for (let iy = 0; iy < lats.length - 1; iy++) {
      const lonA = lons[ix]!;
      const latA = lats[iy]!;
      const lonB = lons[ix + 1]!;
      const latB = lats[iy + 1]!;
      const parity = ((ix + iy) % 2) as 0 | 1;
      cells++;
      for (let u = 0; u < subdiv; u++) {
        for (let v = 0; v < subdiv; v++) {
          const corners = ([
            [u, v],
            [u + 1, v],
            [u + 1, v + 1],
            [u, v + 1],
          ] as const).map(([su, sv]) => classify(
            lonA + ((lonB - lonA) * su) / subdiv,
            latA + ((latB - latA) * sv) / subdiv,
          ));
          patches.push({
            pts: corners.map(({ x, y }) => ({ x, y })),
            geo: corners.map(({ lon, lat }) => ({ lon, lat })),
            parity,
            status: rank(corners.map((corner) => corner.status)),
          });
        }
      }
    }
  }

  return {
    patches,
    dots,
    cells,
    lonStep,
    latStep,
    subdiv,
    note: coarsened
      ? `The requested interval was finer than 1600 cells, so the weave used ${lonStep}° by ${latStep}°. ${NOTE}`
      : NOTE,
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
  if (draw.checker) {
    for (const patch of fabric.patches) {
      if (patch.status === "outside" || patch.pts.length < 3) continue;
      ctx.beginPath();
      patch.pts.forEach((p, i) => {
        const q = to(p);
        if (i === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      });
      ctx.closePath();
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
      ctx.fillStyle = dot.status === "folded" ? "#b71c1c" : dot.status === "extrapolated" ? "#8e98a3" : "#f4efe4";
      ctx.fill();
    }
  }
}
