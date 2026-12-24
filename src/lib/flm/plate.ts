/** Geographic plate for a partial photograph. No disc, no recentering. */
import { glyphGain, glyphStroke, type GlyphScale } from "../a17/experiments";
import { weaveFabric, type Fabric } from "../a17/fabric";
import { convexHull, evalInv, fitBidir, invJacobianDet, type Bidir, type XY } from "../a17/kernel";
import { buildTissot, type TissotField, type TissotMetric } from "../a17/tissot";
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

export type PlatePoint = ControlPoint & { withhold?: boolean };

export type FingerPlate = {
  model: Bidir;
  fabric: Fabric;
  tissot: TissotField;
  requested: { lonStep: number; latStep: number };
  width: number;
  height: number;
};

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

export function buildFingerPlate(points: PlatePoint[], opts?: Partial<typeof OPENING> & { width?: number; height?: number }): FingerPlate | null {
  const ready = points.filter((p) => !p.withhold);
  if (ready.length < 6) return null;
  const opening = { ...OPENING, ...opts };
  const width = opts?.width ?? HISTORICAL_RASTER.width;
  const height = opts?.height ?? HISTORICAL_RASTER.height;
  const model = fitBidir(
    ready.map((p) => ({ x: p.x, y: p.y })),
    ready.map((p) => ({ lon: p.lon, lat: p.lat })),
    opening.lambda,
  );
  const box = bounds(ready);
  const llHull = convexHull(ready.map((p) => ({ x: p.lon, y: p.lat })));
  const safeHull = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];
  const fabric = weaveFabric({
    at(lon, lat) {
      const xy = evalInv(model, { lon, lat });
      return { x: xy.x, y: xy.y, det: invJacobianDet(model, lon, lat) };
    },
    safeHull,
    llHull,
    ...box,
    lonStep: opening.lonStep,
    latStep: opening.latStep,
  });
  const nodes: { lon: number; lat: number }[] = [];
  for (let lon = box.lon0; lon <= box.lon1 + 1e-9; lon += fabric.lonStep) {
    for (let lat = box.lat0; lat <= box.lat1 + 1e-9; lat += fabric.latStep) nodes.push({ lon, lat });
  }
  const tissot = buildTissot({
    model,
    metric: opening.metric,
    nodes,
    inside(_lon, _lat, xy) {
      return xy.x >= -20 && xy.y >= -20 && xy.x <= width + 20 && xy.y <= height + 20;
    },
  });
  return { model, fabric, tissot, requested: { lonStep: opening.lonStep, latStep: opening.latStep }, width, height };
}

export function deformationGlyph(
  sample: { sigmaMax: number; orientation: "expected" | "reversed" | "singular" },
  platePerScreen: number,
  cssWidth: number,
) {
  const sizePx = Math.max(3.5, Math.min(OPENING.glyphRadiusKm > 0 ? 6 : 6, cssWidth / 110));
  const gain = glyphGain(sample, {
    scale: OPENING.glyphScale,
    sizePx,
    radius: OPENING.glyphRadiusKm,
    metric: OPENING.metric,
    platePerScreen,
  });
  return { gain, sizePx, stroke: glyphStroke(sample.orientation, OPENING.glyphColor) };
}

export function imageHull(width: number, height: number): XY[] {
  return [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];
}
