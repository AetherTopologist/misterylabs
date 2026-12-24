/** Geographic plate for a partial photograph. No disc, no recentering. */
import { glyphGain, glyphStroke, type GlyphScale } from "../a17/experiments";
import { weaveFabric, type Fabric, type FabricPatch, type FabricStatus } from "../a17/fabric";
import { convexHull, evalInv, expandHull, fitBidir, invJacobianDet, pointInPoly, type Bidir, type XY } from "../a17/kernel";
import { buildTissot, type TissotField, type TissotMetric, type TissotSample } from "../a17/tissot";
import type { ControlPoint } from "./datasets";
import { HISTORICAL_RASTER } from "./provenance";

export const OPENING = {
  lonStep: 0.5,
  latStep: 0.5,
  fabricOpacity: 0.58,
  glyphColor: "#d1242f",
  glyphScale: "normalized" as GlyphScale,
  glyphRadiusKm: 100,
  metric: "wgs84" as TissotMetric,
  lambda: 0.01,
};

export type PlateExtent = "supported" | "frame";

export const SUPPORT_NOTE =
  "The checkerboard and the red glyphs are the landmark-supported region. The photograph's rectangle is not that hull. Sky and unsupported atmosphere are not measured geography.";

export const FRAME_WARNING =
  "Full-frame extrapolation. Dashed cells and gray glyphs leave the landmark hull. They are not measured geometry, and they are not a map of the sky or the limb.";

export type PlatePoint = ControlPoint & { withhold?: boolean };

export type LandmarkSupport = {
  image: XY[];
  geo: XY[];
};

export type FingerPlate = {
  model: Bidir;
  fabric: Fabric;
  tissot: TissotField;
  extrapolatedGlyphs: TissotSample[];
  support: LandmarkSupport;
  extent: PlateExtent;
  warning: string | null;
  requested: { lonStep: number; latStep: number };
  width: number;
  height: number;
};

const MEASURED: ReadonlySet<FabricStatus> = new Set(["valid", "folded", "singular", "overlap"]);

function bounds(points: PlatePoint[]) {
  let lon0 = Infinity;
  let lon1 = -Infinity;
  let lat0 = Infinity;
  let lat1 = -Infinity;
  for (const p of points) {
    lon0 = Math.min(lon0, p.lon);
    lon1 = Math.max(lon1, p.lon);
    lat0 = Math.min(lat0, p.lat);
    lat1 = Math.max(lat1, p.lat);
  }
  const padLon = Math.max(0.5, (lon1 - lon0) * 0.08);
  const padLat = Math.max(0.35, (lat1 - lat0) * 0.12);
  return { lon0: lon0 - padLon, lon1: lon1 + padLon, lat0: lat0 - padLat, lat1: lat1 + padLat };
}

function centroid(pts: XY[]): XY {
  let x = 0;
  let y = 0;
  for (const p of pts) {
    x += p.x;
    y += p.y;
  }
  const n = Math.max(pts.length, 1);
  return { x: x / n, y: y / n };
}

/** Photograph rectangle. This is not the geographic support. */
export function imageHull(width: number, height: number): XY[] {
  return [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];
}

export function landmarkSupport(points: PlatePoint[]): LandmarkSupport {
  const ready = points.filter((p) => !p.withhold);
  const image = convexHull(ready.map((p) => ({ x: p.x, y: p.y })));
  const geo = convexHull(ready.map((p) => ({ x: p.lon, y: p.lat })));
  return {
    image: image.length >= 3 ? expandHull(image, 1.02) : image,
    geo: geo.length >= 3 ? expandHull(geo, 1.02) : geo,
  };
}

export function inSupport(point: { x: number; y: number; lon: number; lat: number }, support: LandmarkSupport): boolean {
  return pointInPoly({ x: point.x, y: point.y }, support.image) && pointInPoly({ x: point.lon, y: point.lat }, support.geo);
}

function inPhotograph(point: XY, width: number, height: number): boolean {
  return point.x >= 0 && point.y >= 0 && point.x <= width && point.y <= height;
}

function presentFabric(fabric: Fabric, support: LandmarkSupport, extent: PlateExtent, width: number, height: number): Fabric {
  const patches: FabricPatch[] = [];
  for (const patch of fabric.patches) {
    if (patch.status === "outside" || patch.pts.length < 3) continue;
    const center = centroid(patch.pts);
    if (!inPhotograph(center, width, height)) continue;
    const measuredHere = pointInPoly(center, support.image) && patch.geo.every((g) => pointInPoly({ x: g.lon, y: g.lat }, support.geo));
    let status = patch.status;
    if (MEASURED.has(status) && !measuredHere) status = "extrapolated";
    if (extent === "supported" && !MEASURED.has(status)) continue;
    patches.push(status === patch.status ? patch : { ...patch, status });
  }
  const dots = fabric.dots.filter((dot) => {
    if (!inPhotograph(dot, width, height)) return false;
    if (extent === "supported") return MEASURED.has(dot.status) && pointInPoly(dot, support.image);
    return dot.status !== "outside";
  });
  return { ...fabric, patches, dots };
}

export function buildFingerPlate(
  points: PlatePoint[],
  opts?: Partial<typeof OPENING> & { width?: number; height?: number; extent?: PlateExtent },
): FingerPlate | null {
  const ready = points.filter((p) => !p.withhold);
  if (ready.length < 6) return null;
  const opening = { ...OPENING, ...opts };
  const extent = opts?.extent ?? "supported";
  const width = opts?.width ?? HISTORICAL_RASTER.width;
  const height = opts?.height ?? HISTORICAL_RASTER.height;
  const model = fitBidir(
    ready.map((p) => ({ x: p.x, y: p.y })),
    ready.map((p) => ({ lon: p.lon, lat: p.lat })),
    opening.lambda,
  );
  const support = landmarkSupport(ready);
  const box = bounds(ready);
  const safeHull = extent === "frame" ? imageHull(width, height) : support.image;
  const woven = weaveFabric({
    at(lon, lat) {
      const xy = evalInv(model, { lon, lat });
      return { x: xy.x, y: xy.y, det: invJacobianDet(model, lon, lat) };
    },
    safeHull,
    llHull: support.geo,
    ...box,
    lonStep: opening.lonStep,
    latStep: opening.latStep,
  });
  const fabric = presentFabric(woven, support, extent, width, height);
  const nodes: { lon: number; lat: number }[] = [];
  for (let lon = box.lon0; lon <= box.lon1 + 1e-9; lon += fabric.lonStep) {
    for (let lat = box.lat0; lat <= box.lat1 + 1e-9; lat += fabric.latStep) nodes.push({ lon, lat });
  }
  const field = buildTissot({
    model,
    metric: opening.metric,
    nodes,
    inside(_lon, _lat, xy) {
      return inPhotograph(xy, width, height);
    },
  });
  const measured = field.samples.filter((sample) => inSupport(sample, support));
  const extrapolatedGlyphs = extent === "frame" ? field.samples.filter((sample) => !inSupport(sample, support)) : [];
  return {
    model,
    fabric,
    tissot: { ...field, samples: measured },
    extrapolatedGlyphs,
    support,
    extent,
    warning: extent === "frame" ? FRAME_WARNING : null,
    requested: { lonStep: opening.lonStep, latStep: opening.latStep },
    width,
    height,
  };
}

export function deformationGlyph(
  sample: { sigmaMax: number; orientation: "expected" | "reversed" | "singular" },
  platePerScreen: number,
  cssWidth: number,
) {
  const sizePx = Math.max(3.5, Math.min(6, cssWidth / 110));
  const gain = glyphGain(sample, {
    scale: OPENING.glyphScale,
    sizePx,
    radius: OPENING.glyphRadiusKm,
    metric: OPENING.metric,
    platePerScreen,
  });
  return { gain, sizePx, stroke: glyphStroke(sample.orientation, OPENING.glyphColor) };
}
