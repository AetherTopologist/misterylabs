/**
 * CC-R2-C2 The Boundary — view model for the Bureau card (pure; no engine state).
 *
 * REFERENCE PRESETS ONLY. Every preset is a prescribed plane wave on prescribed planar media. None of them is the
 * engine's physical operating point, and none implies that any material region can be generated around a craft.
 * Uses interface.ts (qualified in Gates C2-A/C2-B) and, for the provisional Drude preset, immersedCompare.ts.
 */
import { C } from "./fields";
import { immersedMedium, DEFAULT_IMMERSED_NE } from "./immersedCompare";
import { BOUNDARY_BANNER, boundaryResiduals, energyLedger, planarField, poynting, absorbedDensityPlanar, solveStack, p3abs2, type Cx, type Ledger, type BcResidual, type PlanarMedium, type Pol, type Stack, type StackSolution } from "./interface";

export type BoundaryPresetId = "invisible" | "brewster" | "tir" | "resonant" | "absorbing" | "evanescent" | "drude-dry" | "drude-humid";
export type Geometry = "slab" | "half-space";

export type BoundaryState = {
  preset: BoundaryPresetId | "custom";
  freqHz: number;
  thetaDeg: number;
  pol: Pol;
  /** ambient (incidence) relative permittivity: real, > 0 */
  ambientEps: number;
  /** the prescribed material: ε′ and loss ε″ (ε_r = ε′ − jε″) */
  epsRe: number;
  epsIm: number;
  geometry: Geometry;
  /** slab thickness (m) */
  d: number;
  /** medium beyond the slab: relative permittivity (real), default = ambient */
  exitEps: number;
};

export const BOUNDARY_PRESETS: { id: BoundaryPresetId; title: string; note: string; state: Omit<BoundaryState, "preset"> }[] = [
  { id: "invisible", title: "1 · Invisible boundary", note: "A slab with exactly the ambient permittivity: the geometric boundary exists, the electromagnetic one does not (R = 0, T = 1).", state: { freqHz: 1e8, thetaDeg: 30, pol: "TE", ambientEps: 1, epsRe: 1, epsIm: 0, geometry: "slab", d: 2, exitEps: 1 } },
  { id: "brewster", title: "2 · Brewster window", note: "TM incidence at θ_B = atan(n2/n1) = 56.31° on a glass-like slab (ε = 2.25): both faces are reflectionless.", state: { freqHz: 1e8, thetaDeg: (Math.atan(1.5) * 180) / Math.PI, pol: "TM", ambientEps: 1, epsRe: 2.25, epsIm: 0, geometry: "slab", d: 2, exitEps: 1 } },
  { id: "tir", title: "3 · Total internal reflection", note: "From ε = 2.25 into a vacuum half-space at 60° (beyond θ_c = 41.8°): |Γ| = 1 and an evanescent field with zero normal energy flux.", state: { freqHz: 1e8, thetaDeg: 60, pol: "TE", ambientEps: 2.25, epsRe: 1, epsIm: 0, geometry: "half-space", d: 0, exitEps: 2.25 } },
  { id: "resonant", title: "4 · Resonant slab", note: "ε = 4 slab, d = 2 × λ/(2n) = 1.499 m at normal incidence: Fabry–Pérot resonance, T = 1, internal standing wave.", state: { freqHz: 1e8, thetaDeg: 0, pol: "TE", ambientEps: 1, epsRe: 4, epsIm: 0, geometry: "slab", d: C / 1e8 / 2, exitEps: 1 } },
  { id: "absorbing", title: "5 · Absorbing slab", note: "ε = 2.25 − 0.25j, d = 3 m: reflection, attenuated transmission and volumetric dissipation (prescribed reference, not air).", state: { freqHz: 1e8, thetaDeg: 25, pol: "TM", ambientEps: 1, epsRe: 2.25, epsIm: 0.25, geometry: "slab", d: 3, exitEps: 1 } },
  { id: "evanescent", title: "6 · Evanescent barrier", note: "Frustrated TIR: glass | 0.6 m vacuum gap | glass at 60°: energy tunnels through a layer in which the field does not propagate.", state: { freqHz: 1e8, thetaDeg: 60, pol: "TE", ambientEps: 2.25, epsRe: 1, epsIm: 0, geometry: "slab", d: 0.6, exitEps: 2.25 } },
  { id: "drude-dry", title: "7a · Provisional Drude, dry air", note: "PROVISIONAL constant-ν Drude slab (n_e = 1e15 m⁻³ PRESCRIBED, ν from the provisional dry mobility), 20 m thick. No plasma is generated; the slab is a prescribed comparison region.", state: { freqHz: 1e8, thetaDeg: 20, pol: "TE", ambientEps: 1, epsRe: NaN, epsIm: NaN, geometry: "slab", d: 20, exitEps: 1 } },
  { id: "drude-humid", title: "7b · Provisional Drude, humid air", note: "Same as 7a with the provisional 1.5 % H₂O mobility point (lower ν, less loss).", state: { freqHz: 1e8, thetaDeg: 20, pol: "TE", ambientEps: 1, epsRe: NaN, epsIm: NaN, geometry: "slab", d: 20, exitEps: 1 } },
];

/** Resolve a preset (filling the provisional Drude ε at the preset frequency). */
export function presetState(id: BoundaryPresetId): BoundaryState {
  const p = BOUNDARY_PRESETS.find((q) => q.id === id)!;
  const s: BoundaryState = { preset: id, ...p.state };
  if (id === "drude-dry" || id === "drude-humid") {
    const m = immersedMedium(id, s.freqHz, DEFAULT_IMMERSED_NE);
    s.epsRe = m.epsR.re;
    s.epsIm = -m.epsR.im;
  }
  return s;
}
export const DEFAULT_BOUNDARY_STATE: BoundaryState = presetState("absorbing");

export function stackOf(s: BoundaryState): Stack {
  const mat: PlanarMedium = { epsR: { re: s.epsRe, im: -Math.abs(s.epsIm) }, muR: 1, label: "prescribed material" };
  const amb: PlanarMedium = { epsR: { re: s.ambientEps, im: 0 }, muR: 1, label: "ambient" };
  if (s.geometry === "half-space") return { ambient: amb, layers: [], substrate: mat };
  return { ambient: amb, layers: [{ medium: mat as never, d: Math.max(0, s.d) }], substrate: { epsR: { re: s.exitEps, im: 0 }, muR: 1, label: "exit" } };
}

export type BoundaryGrid = {
  nx: number;
  nz: number;
  /** x from −span/2 to +span/2, z from zMin to zMax (z increases into the material; drawn downward) */
  span: number;
  zMin: number;
  zMax: number;
  eInc: Float64Array;
  eRef: Float64Array;
  eTra: Float64Array;
  eTot: Float64Array;
  hTot: Float64Array;
  /** tangential component shown for phase / animation: E_y (TE) or H_y (TM), complex */
  tRe: Float64Array;
  tIm: Float64Array;
  /** |Ẽ| of the total field, for the local phase floor */
  sx: Float64Array;
  sz: Float64Array;
  sAbs: Float64Array;
  pAbs: Float64Array;
  /** medium index per cell (0 ambient, 1 slab, 2 exit/substrate) */
  region: Uint8Array;
};

export type BoundaryView = {
  state: BoundaryState;
  ok: boolean;
  refused?: string;
  banner: readonly string[];
  sol: StackSolution;
  ledger: Ledger | null;
  residuals: BcResidual[];
  grid: BoundaryGrid | null;
  lambda0: number;
  lambdaAmbient: number;
  interfaces: number[];
  /** ε of each region for the geometry panel */
  regionEps: Cx[];
  provenance: string;
  elapsedMs: number;
};

/** Compute the Boundary view: solution, independent ledger, residuals and an x–z slice. */
export function boundaryView(state: BoundaryState, n = 150): BoundaryView {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const stack = stackOf(state);
  const sol = solveStack(stack, { freqHz: state.freqHz, thetaRad: (state.thetaDeg * Math.PI) / 180, pol: state.pol });
  const lambda0 = C / state.freqHz;
  const lambdaAmbient = lambda0 / Math.sqrt(state.ambientEps);
  const interfaces = state.geometry === "slab" ? [0, Math.max(0, state.d)] : [0];
  const regionEps: Cx[] = [{ re: state.ambientEps, im: 0 }, { re: state.epsRe, im: -Math.abs(state.epsIm) }, ...(state.geometry === "slab" ? [{ re: state.exitEps, im: 0 }] : [])];
  const provenance = state.preset === "drude-dry" || state.preset === "drude-humid" ? "PROVISIONAL Drude ε (constant-ν model, ν from the provisional mobility source, n_e PRESCRIBED 1e15 m⁻³). Reference preset, not the engine operating point." : "Prescribed reference medium (not air unless stated). Reference preset, not the engine operating point.";
  const done = (extra: Partial<BoundaryView>): BoundaryView => ({ state, ok: sol.ok, refused: sol.refused, banner: BOUNDARY_BANNER, sol, ledger: null, residuals: [], grid: null, lambda0, lambdaAmbient, interfaces, regionEps, provenance, elapsedMs: (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0, ...extra });
  if (!sol.ok) return done({});
  const ledger = energyLedger(sol, 16, 12);
  const residuals = boundaryResiduals(sol);
  const dz = state.geometry === "slab" ? Math.max(0, state.d) : 0;
  const pad = Math.max(1.5 * lambdaAmbient, 0.35 * dz);
  const zMin = -pad;
  const zMax = dz + pad;
  const span = zMax - zMin;
  const nx = n;
  const nz = n;
  const g: BoundaryGrid = {
    nx, nz, span, zMin, zMax,
    eInc: new Float64Array(nx * nz), eRef: new Float64Array(nx * nz), eTra: new Float64Array(nx * nz), eTot: new Float64Array(nx * nz), hTot: new Float64Array(nx * nz),
    tRe: new Float64Array(nx * nz), tIm: new Float64Array(nx * nz), sx: new Float64Array(nx * nz), sz: new Float64Array(nx * nz), sAbs: new Float64Array(nx * nz), pAbs: new Float64Array(nx * nz), region: new Uint8Array(nx * nz),
  };
  for (let j = 0; j < nz; j++) {
    const z = zMin + ((j + 0.5) / nz) * span;
    for (let i = 0; i < nx; i++) {
      const x = -span / 2 + ((i + 0.5) / nx) * span;
      const k = j * nx + i;
      const tot = planarField(sol, x, z);
      g.region[k] = Math.min(2, tot.medium);
      g.eTot[k] = Math.sqrt(p3abs2(tot.E));
      g.hTot[k] = Math.sqrt(p3abs2(tot.H));
      g.eInc[k] = Math.sqrt(p3abs2(planarField(sol, x, z, "incident").E));
      g.eRef[k] = Math.sqrt(p3abs2(planarField(sol, x, z, "reflected").E));
      g.eTra[k] = Math.sqrt(p3abs2(planarField(sol, x, z, "transmitted").E));
      const t = state.pol === "TE" ? tot.E.y : tot.H.y;
      g.tRe[k] = t.re;
      g.tIm[k] = t.im;
      const S = poynting(tot);
      g.sx[k] = S.x;
      g.sz[k] = S.z;
      g.sAbs[k] = Math.hypot(S.x, S.z);
      g.pAbs[k] = absorbedDensityPlanar(sol, tot);
    }
  }
  return done({ ledger, residuals, grid: g });
}

export { BOUNDARY_BANNER };

/**
 * Phase reliability on a Boundary grid (same rule set as immersedCompare.phaseQuality, adapted to a scalar field):
 * 1 = low amplitude: |t| below 1e-3 of the maximum |t| within ±4 cells (a node of a standing wave: phase undefined;
 *     a LOCAL window, so smooth attenuation is never masked), 2 = unresolved: > 90° jump to a neighbour, 0 = reliable.
 */
export function phaseQualityGrid(re: Float64Array, im: Float64Array, nx: number, nz: number, win = 4): Uint8Array {
  const q = new Uint8Array(nx * nz);
  const mag = new Float64Array(nx * nz);
  for (let k = 0; k < nx * nz; k++) mag[k] = Math.hypot(re[k], im[k]);
  const ph = (k: number) => Math.atan2(im[k], re[k]);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    let mx = 0;
    for (let jj = Math.max(0, j - win); jj <= Math.min(nz - 1, j + win); jj++) for (let ii = Math.max(0, i - win); ii <= Math.min(nx - 1, i + win); ii++) mx = Math.max(mx, mag[jj * nx + ii]);
    if (!(mag[k] > 1e-3 * mx)) { q[k] = 1; continue; }
    let jump = 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
      const d = ph(jj * nx + ii) - ph(k);
      jump = Math.max(jump, Math.abs(Math.atan2(Math.sin(d), Math.cos(d))));
    }
    q[k] = jump > Math.PI / 2 ? 2 : 0;
  }
  return q;
}
