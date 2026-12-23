/** Tissot indicatrices of the geographic-to-plate map. A mapping diagnostic, not extrinsic curvature. */
import { evalFwd, evalInv, tpsGrad, type Bidir, type XY } from "./kernel";
import { EXPECTED_REFERENCE_SIGN, orientationOf, singularAbsFrom } from "./fabric";

export type Mat2 = { a: number; b: number; c: number; d: number };

export type TissotMetric = "raw" | "sphere" | "wgs84";

export type TissotSample = {
  lon: number;
  lat: number;
  x: number;
  y: number;
  sigmaMax: number;
  sigmaMin: number;
  anisotropy: number;
  areaScale: number;
  signedDet: number;
  principalDeg: number;
  majorX: number;
  majorY: number;
  minorX: number;
  minorY: number;
  orientation: "expected" | "reversed" | "singular";
  valid: boolean;
};

export const WGS84_A = 6378137;
export const WGS84_F = 1 / 298.257223563;
export const TISSOT_NOTE =
  "Tissot distortion is a property of the geographic-to-image map. Raw ellipses treat a degree of longitude and a degree of latitude as the same coordinate unit. Metric ellipses use the declared sphere or WGS84, so a degree of longitude shrinks with latitude. Neither is a measurement of physical extrinsic curvature.";

const DEG = Math.PI / 180;

export function plateJacobian(model: Bidir, lon: number, lat: number): Mat2 {
  const q = { x: lon, y: lat };
  const [xLon, xLat] = tpsGrad(model.invX, q);
  const [yLon, yLat] = tpsGrad(model.invY, q);
  return { a: xLon, b: xLat, c: yLon, d: yLat };
}

/** Meridional and prime-vertical radii, in meters per radian. Null at a pole. */
export function referenceRadii(
  latDeg: number,
  metric: "sphere" | "wgs84",
  sphereR = WGS84_A,
): { east: number; north: number } | null {
  const phi = latDeg * DEG;
  const cosine = Math.cos(phi);
  if (!Number.isFinite(latDeg) || Math.abs(cosine) < 1e-8) return null;
  if (metric === "sphere") return { east: sphereR * cosine, north: sphereR };
  const e2 = WGS84_F * (2 - WGS84_F);
  const s = Math.sin(phi);
  const w = Math.sqrt(1 - e2 * s * s);
  const prime = WGS84_A / w;
  const meridional = (WGS84_A * (1 - e2)) / (w * w * w);
  return { east: prime * cosine, north: meridional };
}

/** Degree Jacobian, or the same map in pixels per meter on the declared reference. */
export function metricJacobian(raw: Mat2, latDeg: number, metric: TissotMetric, sphereR = WGS84_A): Mat2 | null {
  if (metric === "raw") return raw;
  const radii = referenceRadii(latDeg, metric, sphereR);
  if (!radii || radii.east === 0 || radii.north === 0) return null;
  const east = (180 / Math.PI) / radii.east;
  const north = (180 / Math.PI) / radii.north;
  return { a: raw.a * east, b: raw.b * north, c: raw.c * east, d: raw.d * north };
}

export function singularFrame(m: Mat2): {
  sigmaMax: number;
  sigmaMin: number;
  majorX: number;
  majorY: number;
  minorX: number;
  minorY: number;
  det: number;
} {
  const { a, b, c, d } = m;
  const det = a * d - b * c;
  const p = a * a + c * c;
  const q = b * b + d * d;
  const r = a * b + c * d;
  const scale2 = p + q;
  const disc = Math.sqrt(Math.max(0, (p - q) * (p - q) + 4 * r * r));
  const lamMax = Math.max(0, (scale2 + disc) / 2);
  const sigmaMax = Math.sqrt(lamMax);
  // (scale2 - disc) cancels when one singular value is tiny. |det| = σmax σmin is stable.
  const sigmaMin = sigmaMax > 0 ? Math.abs(det) / sigmaMax : 0;
  const tol = 1e-10 * scale2;
  let vx = 1;
  let vy = 0;
  if (!(Math.abs(r) <= tol)) {
    vx = r;
    vy = lamMax - p;
    const vn = Math.hypot(vx, vy);
    if (vn <= Math.sqrt(Math.max(tol, 0)) || vn === 0) {
      vx = q > p ? 0 : 1;
      vy = q > p ? 1 : 0;
    } else {
      vx /= vn;
      vy /= vn;
    }
  } else if (q > p) {
    vx = 0;
    vy = 1;
  }
  let majorX = 1;
  let majorY = 0;
  const frob = Math.sqrt(scale2);
  if (sigmaMax > 1e-12 * Math.max(frob, 1e-30)) {
    majorX = (a * vx + b * vy) / sigmaMax;
    majorY = (c * vx + d * vy) / sigmaMax;
    const un = Math.hypot(majorX, majorY);
    if (un > 1e-12) {
      majorX /= un;
      majorY /= un;
    }
  }
  return {
    sigmaMax,
    sigmaMin,
    majorX,
    majorY,
    minorX: -majorY,
    minorY: majorX,
    det,
  };
}

export function analyzeJacobian(
  raw: Mat2,
  latDeg: number,
  metric: TissotMetric,
  singularAbs: number,
  referenceSign: -1 | 1 = EXPECTED_REFERENCE_SIGN,
  sphereR = WGS84_A,
): Omit<TissotSample, "lon" | "lat" | "x" | "y" | "valid"> | null {
  const scaled = metricJacobian(raw, latDeg, metric, sphereR);
  if (!scaled) return null;
  const frame = singularFrame(scaled);
  const orientation = orientationOf(frame.det, referenceSign, singularAbs);
  const anisotropy = frame.sigmaMin > 0 ? frame.sigmaMax / frame.sigmaMin : Number.POSITIVE_INFINITY;
  return {
    sigmaMax: frame.sigmaMax,
    sigmaMin: frame.sigmaMin,
    anisotropy,
    areaScale: Math.abs(frame.det),
    signedDet: frame.det,
    principalDeg: (Math.atan2(frame.majorY, frame.majorX) * 180) / Math.PI,
    majorX: frame.majorX,
    majorY: frame.majorY,
    minorX: frame.minorX,
    minorY: frame.minorY,
    orientation,
  };
}

/**
 * Image radii of a circle of equal longitude and latitude steps, in degrees.
 * This is an angular-coordinate circle, not a constant geodesic radius.
 */
export function angularCircleRadii(
  map: (lon: number, lat: number) => XY,
  lon: number,
  lat: number,
  radiusDeg: number,
  steps = 64,
): { major: number; minor: number; kind: "angular-degrees" } {
  const center = map(lon, lat);
  let major = 0;
  let minor = Infinity;
  for (let i = 0; i < steps; i++) {
    const theta = (2 * Math.PI * i) / steps;
    const hit = map(lon + radiusDeg * Math.cos(theta), lat + radiusDeg * Math.sin(theta));
    const distance = Math.hypot(hit.x - center.x, hit.y - center.y);
    major = Math.max(major, distance);
    minor = Math.min(minor, distance);
  }
  return { major, minor: Number.isFinite(minor) ? minor : 0, kind: "angular-degrees" };
}

/** @deprecated Use angularCircleRadii. The radius is degrees of longitude and latitude, not meters. */
export const finiteCircleRadii = angularCircleRadii;

/**
 * Image radii of a small circle of constant ground distance on the declared sphere.
 * North and east steps use the metric radii, so this is not an equal-degree circle.
 */
export function metricCircleRadii(
  map: (lon: number, lat: number) => XY,
  lon: number,
  lat: number,
  radiusM: number,
  sphereR = WGS84_A,
  steps = 64,
): { major: number; minor: number; kind: "metric-meters" } {
  const center = map(lon, lat);
  const cosine = Math.cos(lat * DEG);
  let major = 0;
  let minor = Infinity;
  for (let i = 0; i < steps; i++) {
    const theta = (2 * Math.PI * i) / steps;
    const north = radiusM * Math.cos(theta);
    const east = radiusM * Math.sin(theta);
    const dLat = (north / sphereR) / DEG;
    const dLon = Math.abs(cosine) < 1e-8 ? 0 : east / (sphereR * cosine) / DEG;
    const hit = map(lon + dLon, lat + dLat);
    const distance = Math.hypot(hit.x - center.x, hit.y - center.y);
    major = Math.max(major, distance);
    minor = Math.min(minor, distance);
  }
  return { major, minor: Number.isFinite(minor) ? minor : 0, kind: "metric-meters" };
}

export function ellipsePoint(sample: Pick<TissotSample, "majorX" | "majorY" | "minorX" | "minorY" | "sigmaMax" | "sigmaMin">, gain: number, theta: number): XY {
  const cu = Math.cos(theta) * sample.sigmaMax * gain;
  const su = Math.sin(theta) * sample.sigmaMin * gain;
  return {
    x: sample.majorX * cu + sample.minorX * su,
    y: sample.majorY * cu + sample.minorY * su,
  };
}

export type TissotField = {
  metric: TissotMetric;
  unit: "px/deg" | "px/m";
  /** Global sign against the declared north-up reference. A reflection is not a local reversal. */
  chart: "expected" | "reflected";
  samples: TissotSample[];
  note: string;
  at(lon: number, lat: number): TissotSample | null;
  probe(x: number, y: number): TissotSample | null;
};

export function buildTissot(opts: {
  model: Bidir;
  metric: TissotMetric;
  nodes: { lon: number; lat: number }[];
  inside(lon: number, lat: number, xy: XY): boolean;
  sphereR?: number;
}): TissotField {
  const sphereR = opts.sphereR ?? WGS84_A;
  const singularAbs = singularAbsFrom(
    opts.nodes.map((node) => {
      const raw = plateJacobian(opts.model, node.lon, node.lat);
      const scaled = metricJacobian(raw, node.lat, opts.metric, sphereR);
      return scaled ? Math.abs(scaled.a * scaled.d - scaled.b * scaled.c) : 0;
    }),
  );
  const rawAt = (lon: number, lat: number) => {
    const raw = plateJacobian(opts.model, lon, lat);
    return analyzeJacobian(raw, lat, opts.metric, singularAbs, EXPECTED_REFERENCE_SIGN, sphereR);
  };
  let expected = 0;
  let reversed = 0;
  for (const node of opts.nodes) {
    const xy = evalInv(opts.model, node);
    if (!opts.inside(node.lon, node.lat, xy)) continue;
    const body = rawAt(node.lon, node.lat);
    if (!body) continue;
    if (body.orientation === "expected") expected++;
    else if (body.orientation === "reversed") reversed++;
  }
  const reflected = expected === 0 && reversed > 0;
  const at = (lon: number, lat: number): TissotSample | null => {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
    const body = rawAt(lon, lat);
    const xy = evalInv(opts.model, { lon, lat });
    if (!body) {
      return {
        lon, lat, x: xy.x, y: xy.y,
        sigmaMax: 0, sigmaMin: 0, anisotropy: Number.POSITIVE_INFINITY, areaScale: 0, signedDet: 0,
        principalDeg: 0, majorX: 1, majorY: 0, minorX: 0, minorY: 1,
        orientation: "singular", valid: false,
      };
    }
    const orientation = reflected && body.orientation === "reversed" ? "expected" : body.orientation;
    return {
      lon, lat, x: xy.x, y: xy.y, ...body, orientation,
      valid: opts.inside(lon, lat, xy) && orientation !== "singular",
    };
  };
  const samples: TissotSample[] = [];
  for (const node of opts.nodes) {
    const sample = at(node.lon, node.lat);
    if (sample?.valid) samples.push(sample);
  }
  return {
    metric: opts.metric,
    unit: opts.metric === "raw" ? "px/deg" : "px/m",
    chart: reflected ? "reflected" : "expected",
    samples,
    note: reflected
      ? `The whole chart is reflected relative to the declared north-up reference. That global orientation is not a local reversal. ${TISSOT_NOTE}`
      : TISSOT_NOTE,
    at,
    probe(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      const ll = evalFwd(opts.model, { x, y });
      return at(ll.lon, ll.lat);
    },
  };
}
