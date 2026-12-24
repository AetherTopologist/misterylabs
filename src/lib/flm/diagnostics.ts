/** Recomputed TPS diagnostics. The archived tables are not overwritten. */
import { fitBidir, evalFwd, haversineKm, type LL, type XY } from "../a17/kernel";
import { HISTORICAL_LOO, type ControlPoint, type HistoricalLooRow } from "./datasets";
import { HISTORICAL_LOO_LAMBDA } from "./provenance";

export type LoORow = {
  name: string;
  lonErrDeg: number;
  latErrDeg: number;
  errKm: number;
};

export type FitReport = {
  lambda: number;
  count: number;
  rmseLonDeg: number;
  rmseLatDeg: number;
  rmseKm: number;
  loo: LoORow[];
  looRmseKm: number;
};

export type HistoricalComparison = {
  compared: boolean;
  lambda: number;
  maxAbsKm: number | null;
  note: string;
};

function rms(values: number[]): number {
  if (!values.length) return 0;
  return Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / values.length);
}

export function inSample(points: ControlPoint[], lambda: number): Omit<FitReport, "loo" | "looRmseKm"> {
  const xy: XY[] = points.map((p) => ({ x: p.x, y: p.y }));
  const ll: LL[] = points.map((p) => ({ lon: p.lon, lat: p.lat }));
  const model = fitBidir(xy, ll, lambda);
  const lonErr: number[] = [];
  const latErr: number[] = [];
  const km: number[] = [];
  for (let i = 0; i < points.length; i++) {
    const pred = evalFwd(model, xy[i]!);
    lonErr.push(pred.lon - ll[i]!.lon);
    latErr.push(pred.lat - ll[i]!.lat);
    km.push(haversineKm(ll[i]!.lon, ll[i]!.lat, pred.lon, pred.lat));
  }
  return {
    lambda,
    count: points.length,
    rmseLonDeg: rms(lonErr),
    rmseLatDeg: rms(latErr),
    rmseKm: rms(km),
  };
}

/** Each landmark is withheld once. This is a map residual, not a statement about the lake surface. */
export function leaveOneOut(points: ControlPoint[], lambda: number): FitReport {
  const train = inSample(points, lambda);
  const loo: LoORow[] = [];
  for (let held = 0; held < points.length; held++) {
    const rest = points.filter((_, index) => index !== held);
    const xy: XY[] = rest.map((p) => ({ x: p.x, y: p.y }));
    const ll: LL[] = rest.map((p) => ({ lon: p.lon, lat: p.lat }));
    const model = fitBidir(xy, ll, lambda);
    const target = points[held]!;
    const pred = evalFwd(model, { x: target.x, y: target.y });
    loo.push({
      name: target.name,
      lonErrDeg: pred.lon - target.lon,
      latErrDeg: pred.lat - target.lat,
      errKm: haversineKm(target.lon, target.lat, pred.lon, pred.lat),
    });
  }
  return { ...train, loo, looRmseKm: rms(loo.map((row) => row.errKm)) };
}

export function withheldOnly(points: Array<ControlPoint & { withhold?: boolean }>, lambda: number): LoORow[] {
  const train = points.filter((p) => !p.withhold);
  const held = points.filter((p) => p.withhold);
  if (train.length < 6 || held.length === 0) return [];
  const model = fitBidir(
    train.map((p) => ({ x: p.x, y: p.y })),
    train.map((p) => ({ lon: p.lon, lat: p.lat })),
    lambda,
  );
  return held.map((target) => {
    const pred = evalFwd(model, { x: target.x, y: target.y });
    return {
      name: target.name,
      lonErrDeg: pred.lon - target.lon,
      latErrDeg: pred.lat - target.lat,
      errKm: haversineKm(target.lon, target.lat, pred.lon, pred.lat),
    };
  });
}

export function compareHistoricalLoo(rows: LoORow[], lambda = HISTORICAL_LOO_LAMBDA): HistoricalComparison {
  if (rows.length !== HISTORICAL_LOO.length || rows.some((row, i) => row.name !== HISTORICAL_LOO[i]!.name)) {
    return {
      compared: false,
      lambda,
      maxAbsKm: null,
      note: "The archived leave-one-out table belongs to control_points 15x.csv. It is not applied to another file.",
    };
  }
  let maxAbsKm = 0;
  for (let i = 0; i < rows.length; i++) {
    maxAbsKm = Math.max(maxAbsKm, Math.abs(rows[i]!.errKm - HISTORICAL_LOO[i]!.errKm));
  }
  return {
    compared: true,
    lambda,
    maxAbsKm,
    note:
      lambda === HISTORICAL_LOO_LAMBDA
        ? "Recomputed at λ = 0.01 against the archived 14-point table. The archived file is unchanged."
        : "This λ is not the archived setting. The comparison is shown so the difference stays visible.",
  };
}

export function historicalLooRmseKm(rows: readonly HistoricalLooRow[] = HISTORICAL_LOO): number {
  return rms(rows.map((row) => row.errKm));
}
