/**
 * Field bureau state. Reads engine.sources() and topology.survey.
 * Never writes a hypothesis flag into the solver.
 */

import { create } from "zustand";
import { engine } from "./engine";
import { fieldAt } from "./fields";
import type { Dipole, Vec } from "./fields";
import { sampleStrongField } from "./qed";
import { spectroscopy, type SpectroOrigin, type SpectroView } from "./qualify";
import { buildLedger, type LedgerReport } from "./ledger";
import { evaluateMedium, mediumPreset, mediumSamplePoint, withElectronDensity, type MediumReport, type SampleId, type SourceState } from "./medium";
import type { QedReadout } from "./types";
import { fieldInMedium, wave, type HomogeneousMedium, type Wave } from "./immersed";
import { DEFAULT_BOUNDARY_STATE, boundaryView, type BoundaryState, type BoundaryView } from "./boundaryView";
import { DEFAULT_IMMERSED_NE, immersedMedium, immersedSlice, pointMetrics, type ImmersedMediumId, type PointMetrics, type SliceSet } from "./immersedCompare";
import {
  instantOf,
  searchNulls,
  survey,
  symmetryScore,
  type NullHit,
  type SliceGrid,
  type SurveyResult,
  type SurveySettings,
} from "./topology";

export type BureauSettings = SurveySettings & {
  showLines: boolean;
  showSlice: boolean;
  showExclusion: boolean;
  showSymmetry: boolean;
  showArrows: boolean;
  auto: boolean;
  advanced: boolean;
  obsDeg: number;
  /** CC-R1B diagnostics. Off by default so the default survey cost is unchanged. */
  spectro: boolean;
  spectroOrigin: SpectroOrigin;
  /** CC-R2-A Medium Gate. Off by default; read-only; never touches the engine or the optical hypothesis namespace. */
  medium: boolean;
  mediumPreset: string;
  /** User n_e override for class-B presets (m⁻³). null keeps the preset value. */
  mediumNe: number | null;
  mediumSample: SampleId;
  /** CC-R2-C1 The Immersed Field. Off by default; separate homogeneous-medium kernel; never touches the engine kernel. */
  immersed: boolean;
  immersedMedium: ImmersedMediumId;
  /** Prescribed n_e for the Drude media (m⁻³). null keeps DEFAULT_IMMERSED_NE. */
  immersedNe: number | null;
  /** CC-R2-C2 The Boundary. Off by default; prescribed plane wave on prescribed planar media; reads no engine state. */
  boundary: boolean;
  boundaryState: BoundaryState;
  /** CC-R2-C4 The Finite Region Bureau. Off by default; solves run on demand in a Web Worker, never per frame. */
  finiteRegion: boolean;
};

export type FieldShot = {
  which: "a" | "b";
  dipoles: Dipole[];
  params: Record<string, string | number | boolean>;
  qed: QedReadout;
};

export type CompareView = {
  changed: string[];
  text: string;
  meanAbsLog: number;
  rgba: Uint8Array;
  n: number;
  nullA: string;
  nullB: string;
  symmetryA: string;
  symmetryB: string;
  invariants: string;
  ratioLine: string;
};

export type ViewGeom = {
  lines: { pts: Vec[]; mag: number[] }[];
  arrows: { p: Vec; d: Vec }[];
  nulls: (NullHit & { view: Vec })[];
  slice: SliceGrid;
  perp: SliceGrid | null;
};

const PARAM_KEYS = [
  "orient",
  "phaseA",
  "phaseB",
  "phaseC",
  "eRef",
  "activeCount",
  "freqHz",
  "orbitRadius",
  "orbitRate",
  "speed",
  "seatBendDeg",
  "frame",
  "mode",
  "simulateAmplitude",
  "spacing",
] as const;

export const DEFAULT_BUREAU: BureauSettings = {
  showLines: false,
  showSlice: false,
  showExclusion: false,
  showSymmetry: false,
  showArrows: false,
  auto: true,
  advanced: false,
  seeds: 8,
  steps: 16,
  stepM: 0,
  direction: "both",
  offsetM: 0,
  plane: "orbit",
  quantity: "b",
  perp: false,
  nullDetail: "light",
  nullVerifier: "legacy",
  obsDeg: 0,
  spectro: false,
  spectroOrigin: "aircraft",
  medium: false,
  mediumPreset: "vacuum",
  mediumNe: null,
  mediumSample: "ring",
  immersed: false,
  immersedMedium: "drude-dry",
  immersedNe: null,
  boundary: false,
  boundaryState: DEFAULT_BOUNDARY_STATE,
  finiteRegion: false,
};

export type MediumView = { report: MediumReport; ledger: LedgerReport; elapsedMs: number };

/** Delivered source state for the Medium Gate: engine.sources() after the energy budget, plus the energy snapshot. Reads only. */
export function engineSourceState(dipoles: Dipole[], eng: Pick<typeof engine, "params" | "snapshot" | "formation"> = engine): SourceState {
  const p = eng.params;
  const snap = eng.snapshot();
  const form = eng.formation();
  return {
    kind: "engine-delivered",
    freqHz: p.freqHz,
    eRef: p.eRef,
    rRef: p.rRef,
    orbitRadius: form.radius,
    dipoles,
    tasMs: snap.tas,
    energy: {
      pRad: snap.pRad,
      pDraw: snap.pDraw,
      pBudget: snap.pBudget,
      eChem: snap.eChem,
      eChem0: snap.eChem0,
      scale: snap.scale,
      limited: snap.limited,
      empty: snap.empty,
      efficiency: p.efficiency,
    },
  };
}

export function mediumView(settings: Pick<BureauSettings, "mediumPreset" | "mediumNe" | "mediumSample">, dipoles: Dipole[]): MediumView {
  const t0 = performance.now();
  const form = engine.formation();
  const src = engineSourceState(dipoles);
  const spec = withElectronDensity(mediumPreset(settings.mediumPreset), settings.mediumNe);
  const sample = mediumSamplePoint(settings.mediumSample, { origin: form.origin, e1: form.e1 }, form.radius, dipoles);
  const report = evaluateMedium(spec, src, sample);
  return { report, ledger: buildLedger(src, report), elapsedMs: performance.now() - t0 };
}

export type ImmersedView = {
  medium: HomogeneousMedium;
  vacuum: HomogeneousMedium;
  wave: Wave;
  vac: SliceSet;
  med: SliceSet;
  freqHz: number;
  span: number;
  ne: number;
  point: { label: string; vac: PointMetrics; med: PointMetrics };
  /** Slice cell size and the vacuum / medium wavelengths (m). Phase is under-sampled when cell > λ/2. */
  cellM: number;
  lambdaVacM: number;
  lambdaMedM: number;
  /** Live source positions in slice coordinates (u along e1, v along e2, metres from the formation origin). */
  sources: { u: number; v: number }[];
  /** engine simulation time of the snapshot (s): with the settings, this reproduces the view. */
  simTime: number;
  elapsedMs: number;
};

/** The Immersed Field: identical engine-delivered vacuum moments (fixture C) evaluated in vacuum and in the chosen medium. */
export function immersedView(settings: Pick<BureauSettings, "immersedMedium" | "immersedNe">, dipoles: Dipole[], nOverride?: number): ImmersedView {
  const t0 = performance.now();
  const form = engine.formation();
  const axes = { origin: form.origin, e1: form.e1, e2: form.e2, n: form.n };
  const ne = settings.immersedNe ?? DEFAULT_IMMERSED_NE;
  const vacuum = immersedMedium("vacuum", form.freqHz);
  const medium = immersedMedium(settings.immersedMedium, form.freqHz, ne);
  const span = Math.max(80, form.radius * 3.1);
  const w = wave(form.freqHz, medium);
  const lambdaVacM = 299792458 / form.freqHz;
  const lambdaMedM = w.k.re > 0 ? (2 * Math.PI) / w.k.re : Infinity;
  // CC-R2-C2: cell ≤ λ/5 of the shorter wavelength (56 … 256 cells per side). λ/3 met Nyquist but left most of the
  // phase panel with > 90° neighbour jumps (research/triad/cc-r2-c2/outputs/convergence.md).
  const n = nOverride ?? Math.max(56, Math.min(256, Math.ceil(span / (Math.min(lambdaVacM, lambdaMedM) / 5)) + 1));
  const sample = mediumSamplePoint("ring", { origin: form.origin, e1: form.e1 }, form.radius, dipoles);
  return {
    medium,
    vacuum,
    wave: w,
    vac: immersedSlice(dipoles, form.freqHz, vacuum, axes, span, n),
    med: immersedSlice(dipoles, form.freqHz, medium, axes, span, n, w),
    freqHz: form.freqHz,
    span,
    ne,
    point: {
      label: sample.label,
      vac: pointMetrics(fieldInMedium(dipoles, sample.p, form.freqHz, vacuum), form.freqHz, vacuum, form.n),
      med: pointMetrics(fieldInMedium(dipoles, sample.p, form.freqHz, medium, { wave: w }), form.freqHz, medium, form.n),
    },
    cellM: span / (n - 1),
    lambdaVacM,
    lambdaMedM,
    sources: dipoles
      .filter((d) => !d.dark && d.pAmp > 0)
      .map((d) => {
        const r = { x: d.x - form.origin.x, y: d.y - form.origin.y, z: d.z - form.origin.z };
        return { u: r.x * form.e1.x + r.y * form.e1.y + r.z * form.e1.z, v: r.x * form.e2.x + r.y * form.e2.y + r.z * form.e2.z };
      }),
    simTime: engine.now(),
    elapsedMs: performance.now() - t0,
  };
}

type BureauStore = {
  settings: BureauSettings;
  probeM: number | null;
  rev: number;
  computing: boolean;
  result: SurveyResult | null;
  spectro: SpectroView | null;
  medium: MediumView | null;
  immersed: ImmersedView | null;
  /** The Boundary view. Computed by setBoundary only (never in recompute: it depends on no engine state). */
  boundary: BoundaryView | null;
  view: ViewGeom | null;
  shotA: FieldShot | null;
  shotB: FieldShot | null;
  compare: CompareView | null;
  ride: string | null;
  note: string;
  setSettings: (partial: Partial<BureauSettings>) => void;
  setProbe: (probeM: number | null) => void;
  setRide: (ride: string | null) => void;
  /** Toggle / update The Boundary and recompute its (engine-independent) view. */
  setBoundary: (partial: { on?: boolean; state?: BoundaryState }) => void;
  recompute: (detail?: SurveySettings["nullDetail"]) => void;
  compareShots: () => void;
};

function paramSnap(): Record<string, string | number | boolean> {
  const p = engine.params;
  const out: Record<string, string | number | boolean> = {};
  for (const key of PARAM_KEYS) out[key] = p[key] as string | number | boolean;
  return out;
}

function toViewGeom(result: SurveyResult): ViewGeom {
  return {
    lines: result.lines.map((line) => ({ mag: line.mag, pts: line.pts.map((p) => engine.toView(p)) })),
    arrows: result.arrows.map((a) => ({ p: engine.toView(a.p), d: a.d })),
    nulls: result.nulls.map((n) => ({ ...n, view: engine.toView(n.p) })),
    slice: result.slice,
    perp: result.perp,
  };
}

export function noteFieldFreeze(which: "a" | "b", qed: QedReadout) {
  const shot: FieldShot = { which, dipoles: engine.sources(), params: paramSnap(), qed };
  if (which === "a") useBureau.setState({ shotA: shot, compare: null });
  else useBureau.setState({ shotB: shot, compare: null });
}

function diffGrid(a: Dipole[], b: Dipole[], freqA: number, freqB: number, phase: number) {
  const form = engine.formation();
  const n = 16;
  const span = Math.max(80, form.radius * 3.1);
  const rgba = new Uint8Array(n * n * 4);
  let acc = 0;
  let count = 0;
  const eps = 1e-18;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1) - 0.5) * span;
      const v = (j / (n - 1) - 0.5) * span;
      const p = {
        x: form.origin.x + form.e1.x * u + form.e2.x * v,
        y: form.origin.y + form.e1.y * u + form.e2.y * v,
        z: form.origin.z + form.e1.z * u + form.e2.z * v,
      };
      const fa = instantOf(fieldAt(a, p, freqA), phase);
      const fb = instantOf(fieldAt(b, p, freqB), phase);
      const o = (j * n + i) * 4;
      if (fa.invalid || fb.invalid) {
        rgba[o] = 90;
        rgba[o + 1] = 28;
        rgba[o + 2] = 36;
        rgba[o + 3] = 200;
        continue;
      }
      const ba = Math.hypot(fa.B.x, fa.B.y, fa.B.z);
      const bb = Math.hypot(fb.B.x, fb.B.y, fb.B.z);
      const d = Math.log10(bb + eps) - Math.log10(ba + eps);
      acc += Math.abs(d);
      count++;
      const t = Math.max(-1, Math.min(1, d / 1.5));
      const mag = Math.abs(t);
      if (t >= 0) {
        rgba[o] = Math.round(40 + 190 * mag);
        rgba[o + 1] = Math.round(90 - 40 * mag);
        rgba[o + 2] = Math.round(160 - 90 * mag);
      } else {
        rgba[o] = Math.round(40 + 20 * mag);
        rgba[o + 1] = Math.round(110 + 40 * mag);
        rgba[o + 2] = Math.round(170 + 40 * mag);
      }
      rgba[o + 3] = 220;
    }
  }
  return { rgba, n, meanAbsLog: count ? acc / count : 0 };
}

export const useBureau = create<BureauStore>((set, get) => ({
  settings: { ...DEFAULT_BUREAU },
  probeM: null,
  rev: 0,
  computing: false,
  result: null,
  spectro: null,
  medium: null,
  immersed: null,
  boundary: null,
  view: null,
  shotA: null,
  shotB: null,
  compare: null,
  ride: null,
  note: "The drawing has not been sampled yet.",
  setSettings: (partial) => set({ settings: { ...get().settings, ...partial } }),
  setProbe: (probeM) => set({ probeM }),
  setRide: (ride) => set({ ride }),
  setBoundary: ({ on, state }) => {
    const prev = get().settings;
    const settings = { ...prev, boundary: on ?? prev.boundary, boundaryState: state ?? prev.boundaryState };
    set({ settings, boundary: settings.boundary ? boundaryView(settings.boundaryState) : null });
  },
  recompute: (detail) => {
    const prev = get().settings;
    const settings = detail && detail !== prev.nullDetail ? { ...prev, nullDetail: detail } : prev;
    const form = engine.formation();
    const dipoles = engine.sources();
    const result = survey({
      dipoles,
      freqHz: form.freqHz,
      obsPhaseRad: (settings.obsDeg || 0) * (Math.PI / 180),
      axes: { origin: form.origin, e1: form.e1, e2: form.e2, n: form.n },
      radius: form.radius,
      settings,
      probeM: get().probeM,
      speed: form.speed,
      orbitRate: form.orbitRate,
    });
    const spectro = settings.spectro
      ? spectroscopy(dipoles, form.freqHz, { origin: form.origin, e1: form.e1, e2: form.e2, n: form.n }, form.radius, settings.spectroOrigin)
      : null;
    const medium = settings.medium ? mediumView(settings, dipoles) : null;
    const immersed = settings.immersed ? immersedView(settings, dipoles) : null;
    const slow = result.elapsedMs > 90 ? " Sampling ran long. Lower seed density if the frame stutters." : "";
    set({
      settings,
      result,
      spectro,
      medium,
      immersed,
      view: toViewGeom(result),
      rev: get().rev + 1,
      computing: false,
      note: `${result.nullNote} ${result.ampNullNote} ${result.symmetry.text}${slow}`,
    });
  },
  compareShots: () => {
    const { shotA, shotB, settings } = get();
    if (!shotA || !shotB) return;
    const form = engine.formation();
    const phase = (settings.obsDeg || 0) * (Math.PI / 180);
    const axes = { origin: form.origin, e1: form.e1, e2: form.e2, n: form.n };
    const symA = symmetryScore(shotA.dipoles, shotA.params.freqHz as number, phase, axes, form.radius);
    const symB = symmetryScore(shotB.dipoles, shotB.params.freqHz as number, phase, axes, form.radius);
    const nullA = searchNulls(shotA.dipoles, shotA.params.freqHz as number, phase, axes, form.radius, "light");
    const nullB = searchNulls(shotB.dipoles, shotB.params.freqHz as number, phase, axes, form.radius, "light");
    const changed = PARAM_KEYS.filter((key) => shotA.params[key] !== shotB.params[key]).map(
      (key) => `${key}: ${String(shotA.params[key])} → ${String(shotB.params[key])}`,
    );
    const qA = sampleStrongField(shotA.dipoles, shotA.params.freqHz as number);
    const qB = sampleStrongField(shotB.dipoles, shotB.params.freqHz as number);
    const grid = diffGrid(shotA.dipoles, shotB.dipoles, shotA.params.freqHz as number, shotB.params.freqHz as number, phase);
    const one = changed.length === 1;
    const ratio = (e: number, eps: number) => (e > 0 ? (eps / e).toFixed(3) : "—");
    const ratioLine = `ε/|E| ${ratio(qA.ePeak, qA.eps)} → ${ratio(qB.ePeak, qB.eps)}`;
    const invariants = `Peak |E| ${qA.ePeak.toExponential(3)} → ${qB.ePeak.toExponential(3)} V/m. ε ${qA.eps.toExponential(3)} → ${qB.eps.toExponential(3)} V/m. ${ratioLine}. The constant-field series takes ε, not peak |E|. Dipole moment is recalibrated when frequency changes, because E0 is defined at the reference range.`;
    const text = [
      one ? `One stored control differs. ${changed[0]}.` : `${changed.length} stored controls differ. Coupled changes are listed, not collapsed into a single cause.`,
      changed.join("; ") || "No stored control differs. The dipole positions can still differ if the aircraft moved between freezes.",
      invariants,
      `ℱ ${qA.F.toExponential(3)} → ${qB.F.toExponential(3)}. 𝒢 ${qA.G.toExponential(3)} → ${qB.G.toExponential(3)}.`,
      `Mean |Δ log10 |B|| on the shared slice = ${grid.meanAbsLog.toFixed(3)}. Amber means |B| grew from A to B. Blue means it fell. Excluded cells stay dark.`,
      "ε is the invariant the constant-field series uses. It is not peak |E|. Neither number arms a bore, a metric, or a transport.",
    ].join(" ");
    set({
      compare: {
        changed,
        text,
        meanAbsLog: grid.meanAbsLog,
        rgba: grid.rgba,
        n: grid.n,
        nullA: nullA.note,
        nullB: nullB.note,
        symmetryA: symA.text,
        symmetryB: symB.text,
        invariants,
        ratioLine,
      },
    });
  },
}));

/** turns: ring diameter 2R / λ. side: equilateral side √3 R / λ. kR: electrical size. */
export function wavelengthTurns(freqHz: number, radius: number) {
  const lambda = 299792458 / Math.max(freqHz, 1);
  return { lambda, turns: (2 * radius) / lambda, side: (Math.sqrt(3) * radius) / lambda, kR: (2 * Math.PI * radius) / lambda };
}

const scheduled: number[] = [];

export function schedule(ms: number, fn: () => void) {
  const id = window.setTimeout(fn, ms);
  scheduled.push(id);
  return id;
}

export function stopScheduled() {
  while (scheduled.length) {
    const id = scheduled.pop();
    if (id != null) window.clearTimeout(id);
  }
  useBureau.setState({ ride: null });
}
