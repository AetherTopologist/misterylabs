/**
 * Sagan's observer session. Local only. Not a validated experiment.
 * The stimulus is a calibration surface. The response is a human classification.
 * Neither is the other's measurement.
 */
import {
  CALIBRATION_DEFAULTS,
  materialRgb,
  project,
  type CalibrationSpec,
  type CapKind,
} from "./calibration";

export type Truth = Exclude<CapKind, never>;
export type Choice = Truth | "indeterminate";
export type Factor =
  | "baseline"
  | "projection"
  | "distance"
  | "focal"
  | "angle"
  | "curvature"
  | "texture"
  | "shade"
  | "ambiguous-orthographic";

export type Stimulus = {
  id: string;
  spec: CalibrationSpec;
  truth: Truth;
  factor: Factor;
};

export type TrialResponse = {
  stimulusId: string;
  choice: Choice;
  confidence: number;
  rtMs: number | null;
};

const BASE: CalibrationSpec = {
  ...CALIBRATION_DEFAULTS,
  projection: "perspective",
  distance: 6,
  focal: 4,
  magnification: 0.67,
  angleDeg: 0,
  radius: 2,
  aperture: 1,
  texture: "checker",
  density: 8,
  shade: "texture",
  wireframe: false,
  normals: false,
  indicatrices: false,
  axes: false,
  compare: false,
  compareWith: "opposing",
  displayGain: 150,
};

export function baselineSpec(truth: Truth, patch: Partial<CalibrationSpec> = {}): CalibrationSpec {
  return { ...BASE, ...patch, cap: truth, compare: false };
}

export function imageClassUnique(spec: CalibrationSpec): boolean {
  if (spec.shade !== "texture") return true;
  if (spec.normals || spec.indicatrices || spec.wireframe || spec.axes) return true;
  const pts: [number, number][] = [
    [spec.aperture * 0.4, spec.aperture * 0.15],
    [0, spec.aperture * 0.5],
    [-spec.aperture * 0.25, -spec.aperture * 0.2],
  ];
  const caps: Truth[] = ["convex", "concave", "plane"];
  let compared = 0;
  for (const [x, y] of pts) {
    const shots = caps.map((cap) => project({ ...spec, cap, compare: false }, x, y));
    const first = shots[0];
    if (!first?.valid) return true;
    for (const other of shots.slice(1)) {
      if (!other?.valid) return true;
      if (Math.hypot(first.u - other.u, first.v - other.v) > 1e-6) return true;
    }
    compared += 1;
  }
  return compared === 0;
}

function rngOf(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]!;
}

const FACTORS: { factor: Factor; patch: Partial<CalibrationSpec> }[] = [
  { factor: "baseline", patch: {} },
  { factor: "projection", patch: { projection: "orthographic" } },
  { factor: "distance", patch: { distance: 14 } },
  { factor: "focal", patch: { focal: 2.2 } },
  { factor: "angle", patch: { angleDeg: 28 } },
  { factor: "curvature", patch: { radius: 3.5 } },
  { factor: "texture", patch: { texture: "dots" } },
  { factor: "texture", patch: { texture: "graticule" } },
  { factor: "shade", patch: { shade: "shaded" } },
];

export function buildBlock(seed: number, count = 12): Stimulus[] {
  const rng = rngOf(seed);
  const truths: Truth[] = ["convex", "concave", "plane"];
  const stimuli: Stimulus[] = [
    { id: "hold", spec: baselineSpec("convex", { projection: "orthographic", angleDeg: 0, shade: "texture", texture: "checker" }), truth: "convex", factor: "ambiguous-orthographic" },
    { id: "hold", spec: baselineSpec("concave", { projection: "orthographic", angleDeg: 0, shade: "texture", texture: "checker" }), truth: "concave", factor: "ambiguous-orthographic" },
  ];
  const n = Math.max(count, stimuli.length);
  while (stimuli.length < n) {
    const truth = pick(rng, truths);
    const varied = pick(rng, FACTORS);
    stimuli.push({
      id: "hold",
      spec: baselineSpec(truth, varied.patch),
      truth,
      factor: varied.factor,
    });
  }
  for (let i = stimuli.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const swap = stimuli[i]!;
    stimuli[i] = stimuli[j]!;
    stimuli[j] = swap;
  }
  return stimuli.map((item, index) => ({ ...item, id: `${seed}-${index}-${item.factor}` }));
}

export type Ledger = {
  n: number;
  correct: number;
  indeterminate: number;
  /** Agreement with the hidden geometry among decided responses, including ambiguous pictures. */
  accuracy: number | null;
  identifiable: number;
  identifiableCorrect: number;
  identifiableAccuracy: number | null;
  ambiguous: number;
  ambiguousMatchedGeometry: number;
  concaveCalledConvex: number;
  matrix: Record<Truth, Record<Choice, number>>;
  byFactor: { factor: string; n: number; correct: number }[];
  confidenceWhenCorrect: number | null;
  confidenceWhenWrong: number | null;
};

const CHOICES: Choice[] = ["convex", "concave", "plane", "indeterminate"];

export function scoreBlock(stimuli: Stimulus[], responses: TrialResponse[]): Ledger {
  const matrix = {
    convex: { convex: 0, concave: 0, plane: 0, indeterminate: 0 },
    concave: { convex: 0, concave: 0, plane: 0, indeterminate: 0 },
    plane: { convex: 0, concave: 0, plane: 0, indeterminate: 0 },
  } as Ledger["matrix"];
  let correct = 0;
  let indeterminate = 0;
  let concaveCalledConvex = 0;
  let identifiable = 0;
  let identifiableCorrect = 0;
  let ambiguous = 0;
  let ambiguousMatchedGeometry = 0;
  let confRight = 0;
  let nRight = 0;
  let confWrong = 0;
  let nWrong = 0;
  const factors = new Map<string, { n: number; correct: number }>();
  const byId = new Map(stimuli.map((item) => [item.id, item]));
  for (const response of responses) {
    const stimulus = byId.get(response.stimulusId);
    if (!stimulus) continue;
    if (!CHOICES.includes(response.choice)) continue;
    matrix[stimulus.truth][response.choice] += 1;
    const hit = response.choice === stimulus.truth;
    const unique = imageClassUnique(stimulus.spec);
    if (response.choice === "indeterminate") indeterminate += 1;
    else if (hit) correct += 1;
    if (stimulus.truth === "concave" && response.choice === "convex") concaveCalledConvex += 1;
    if (unique) {
      if (response.choice !== "indeterminate") {
        identifiable += 1;
        if (hit) {
          identifiableCorrect += 1;
          confRight += response.confidence;
          nRight += 1;
        } else {
          confWrong += response.confidence;
          nWrong += 1;
        }
      }
    } else {
      ambiguous += 1;
      if (response.choice !== "indeterminate" && hit) ambiguousMatchedGeometry += 1;
    }
    const bucket = factors.get(stimulus.factor) ?? { n: 0, correct: 0 };
    bucket.n += 1;
    if (hit) bucket.correct += 1;
    factors.set(stimulus.factor, bucket);
  }
  const n = [...factors.values()].reduce((sum, item) => sum + item.n, 0);
  const decided = n - indeterminate;
  return {
    n,
    correct,
    indeterminate,
    accuracy: decided > 0 ? correct / decided : null,
    identifiable,
    identifiableCorrect,
    identifiableAccuracy: identifiable > 0 ? identifiableCorrect / identifiable : null,
    ambiguous,
    ambiguousMatchedGeometry,
    concaveCalledConvex,
    matrix,
    byFactor: [...factors.entries()].map(([factor, value]) => ({ factor, ...value })),
    confidenceWhenCorrect: nRight ? confRight / nRight : null,
    confidenceWhenWrong: nWrong ? confWrong / nWrong : null,
  };
}

export type TrialRow = {
  stimulusId: string;
  factor: string | null;
  truth: Truth | null;
  choice: Choice;
  confidence: number;
  rtMs: number | null;
  projection: string | null;
  distance: number | null;
  focal: number | null;
  angleDeg: number | null;
  radius: number | null;
  aperture: number | null;
  texture: string | null;
  shade: string | null;
  imageUnique: boolean | null;
};

export function exportTrials(stimuli: Stimulus[], responses: TrialResponse[]): TrialRow[] {
  return responses.map((response) => {
    const stimulus = stimuli.find((item) => item.id === response.stimulusId);
    return {
      stimulusId: response.stimulusId,
      factor: stimulus?.factor ?? null,
      truth: stimulus?.truth ?? null,
      choice: response.choice,
      confidence: response.confidence,
      rtMs: response.rtMs,
      projection: stimulus?.spec.projection ?? null,
      distance: stimulus?.spec.distance ?? null,
      focal: stimulus?.spec.focal ?? null,
      angleDeg: stimulus?.spec.angleDeg ?? null,
      radius: stimulus?.spec.radius ?? null,
      aperture: stimulus?.spec.aperture ?? null,
      texture: stimulus?.spec.texture ?? null,
      shade: stimulus?.spec.shade ?? null,
      imageUnique: stimulus ? imageClassUnique(stimulus.spec) : null,
    };
  });
}

export function trialsToCsv(rows: TrialRow[]): string {
  const header = ["stimulusId", "factor", "truth", "choice", "confidence", "rtMs", "projection", "distance", "focal", "angleDeg", "radius", "aperture", "texture", "shade", "imageUnique"] as const;
  const lines = [header.join(",")];
  for (const row of rows) {
    lines.push(header.map((key) => String(row[key] ?? "")).join(","));
  }
  return lines.join("\n");
}

export const LEDGER_NOTE =
  "Agreement with the hidden geometry is not the same claim as whether the picture uniquely supported one class. On a geometrically ambiguous trial the convex cap, the concave cap, and the plane make the same image, so any of those three answers agrees with the picture. A mismatch with the hidden geometry on that trial is not a misreading. The count of concave surfaces called convex is a tally of this block only. It does not characterize a visitor as biased.";

export const OBSERVER_LIMIT =
  "This is a local session on this page. It is not a validated psychological experiment and it is not a reproduction of Todd et al. (2007). Responses are not sent to a server and no personal information is asked for. A classification is a perception. Image anisotropy is the map. H, K, k1, and k2 are the surface. Those are three different claims.";

export function sharedAlbedo(): readonly [number, number, number] {
  return materialRgb();
}
