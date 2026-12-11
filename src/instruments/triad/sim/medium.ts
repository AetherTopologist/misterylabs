/**
 * TRIAD Medium Gate (CC-R2-A): read-only constitutive diagnostics, domain L-M.
 *
 * What it does: given a DECLARED medium state and the DELIVERED source state, it evaluates the
 * cold-electron scalar Drude response at the carrier frequency, regime descriptors, characteristic
 * lengths and times, and whether the vacuum field remains a valid prescribed input.
 *
 * What it does not do: it never computes electron density, never evolves material state, never
 * modifies the field, never writes into the engine, and never reads or writes the optical hypothesis
 * namespace (Params.constitutive, dnAlpha, rayMode, plasmaCosmetic). It imports only fields.ts.
 *
 * Conventions: engineering phasors F(t) = Re(F̃ e^{+jωt}); F̃ is a PEAK amplitude.
 * E_rms = √(½ Ẽ·Ẽ*). Passive medium: Im ε ≤ 0, Re σ ≥ 0. Propagation e^{j(ωt − kz)}, k = β − jα, α ≥ 0.
 */

import { deltaElasticMin, gasHeatingTimePerK, heatingUpper, tauEnergyUpper, w5Status, BOUND_LABEL, heatingUpperOmegaFree } from "./collisions.ts";
import { C, EPS0, MU0, R_MIN, fieldAt, solveDipoleMoment, type Dipole, type Vec } from "./fields.ts";

// ---------------------------------------------------------------- constants (CODATA 2018 exact / recommended)
import { KB, ME, QE } from "./phys.ts";
export { KB, ME, QE };
export const K_PER_EV = QE / KB; // 11604.518 K/eV
export const PA_PER_TORR = 101325 / 760;
export const TD = 1e-21; // 1 Townsend in V m²
/** Exclusion halo used by the field bureau (topology.ts EXCLUSION_HALO = R_MIN · 1.75). Duplicated so this module imports no topology. */
export const MEDIUM_HALO = R_MIN * 1.75;

/**
 * Zero-field electron mobility in dry air, N·μ = (4.7 ± 0.2)e6 cm s⁻¹ Td⁻¹ = 4.7e25 (V m s)⁻¹.
 * Primary: H.B. Milloy, I.D. Reid, R.W. Crompton, Aust. J. Phys. 28, 231 (1975), doi:10.1071/PH750231.
 * Drift tube, 294 K; the dry-air value was DEDUCED from measurements with small CO2 additions (abstract).
 * Verified at abstract/metadata level only (full text not accessible): PROVISIONAL.
 * Humid air (1.5 % H2O) has 8.4e5 cm s⁻¹ Td⁻¹, 5.6× LOWER (same paper).
 */
export const N_MU_SOURCE = "Milloy, Reid & Crompton, Aust. J. Phys. 28, 231 (1975), doi:10.1071/PH750231";
export const N_MU_T_REF = 294;
export const N_MU_HUMID_1P5 = 8.4e24;
export const N_MU_DRY_AIR = 4.7e25;
export const N_MU_DRY_AIR_UNC = 0.2e25;
/** Hard-sphere effective molecular diameter of air used for the mean free path. */
export const D_AIR = 3.7e-10;
/** ITU-R P.453 dry refractivity coefficient, N = 77.6 P[hPa] / T[K]. */
export const ITU_DRY_K1 = 77.6;

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- provenance and quantities
export type Provenance =
  | "USER_PRESCRIBED"
  | "ANALYTIC_DERIVED"
  | "LITERATURE"
  | "EMPIRICAL_ESTIMATE"
  | "ILLUSTRATIVE"
  | "UNAVAILABLE"
  | "ENGINE";

export const PROVENANCE_LABEL: Record<Provenance, string> = {
  USER_PRESCRIBED: "User prescribed",
  ANALYTIC_DERIVED: "Analytically derived",
  LITERATURE: "Literature sourced",
  EMPIRICAL_ESTIMATE: "Empirical estimate",
  ILLUSTRATIVE: "Illustrative assumption",
  UNAVAILABLE: "Unavailable",
  ENGINE: "Engine state",
};

export type Quantity = {
  key: string;
  /** PROVISIONAL marks a literature value whose primary source is not fully verified or is applied outside its conditions. */
  status?: "PROVISIONAL";
  label: string;
  /** null means not computed: the reason is in note. Never a silent 0. */
  value: number | null;
  unit: string;
  provenance: Provenance;
  meaning: string;
  source?: string;
  note?: string;
  /** Relative (fractional) 1σ-like uncertainty where known. */
  uncertainty?: number;
  text?: string;
};

function q(key: string, label: string, value: number | null, unit: string, provenance: Provenance, meaning: string, extra: Partial<Quantity> = {}): Quantity {
  const v = value === null || !Number.isFinite(value) ? null : value;
  return { key, label, value: v, unit, provenance, meaning, ...extra };
}

// ---------------------------------------------------------------- complex helpers
export type Cx = { re: number; im: number };
const cx = (re: number, im = 0): Cx => ({ re, im });
const cadd = (a: Cx, b: Cx): Cx => ({ re: a.re + b.re, im: a.im + b.im });
const csub = (a: Cx, b: Cx): Cx => ({ re: a.re - b.re, im: a.im - b.im });
const cmul = (a: Cx, b: Cx): Cx => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
export const cabs = (a: Cx) => Math.hypot(a.re, a.im);
export function cdiv(a: Cx, b: Cx): Cx {
  // Smith's algorithm: no overflow for large |b|.
  if (Math.abs(b.re) >= Math.abs(b.im)) {
    const r = b.im / b.re;
    const d = b.re + b.im * r;
    return { re: (a.re + a.im * r) / d, im: (a.im - a.re * r) / d };
  }
  const r = b.re / b.im;
  const d = b.re * r + b.im;
  return { re: (a.re * r + a.im) / d, im: (a.im * r - a.re) / d };
}

/** Principal square root, computed without cancellation. Re ≥ 0. */
export function csqrtPrincipal(z: Cx): Cx {
  if (z.re === 0 && z.im === 0) return cx(0, 0);
  const t = Math.sqrt((cabs(z) + Math.abs(z.re)) / 2);
  if (z.re >= 0) return { re: t, im: z.im / (2 * t) };
  return { re: Math.abs(z.im) / (2 * t), im: z.im < 0 ? -t : t };
}

/** √ε on the passive e^{+jωt} branch: Im ≤ 0 (so k = β − jα decays along +z). */
export function sqrtPassive(z: Cx): Cx {
  const s = csqrtPrincipal(z);
  if (s.im > 0) return { re: -s.re, im: -s.im };
  if (s.im === 0 && s.re < 0) return { re: -s.re, im: 0 };
  return s;
}

// ---------------------------------------------------------------- gas state
export type GasInput = { T?: number; p?: number; N?: number };
export type GasState = {
  T: number;
  p: number;
  N: number;
  derived: "T" | "p" | "N" | "none";
  mismatch: number | null;
  warnings: string[];
};

/** Ideal gas p = N k_B T. Any two derive the third; all three are checked to 1 %. */
export function resolveGas(g: GasInput): GasState | { refused: string } {
  const has = (v?: number) => v !== undefined && Number.isFinite(v);
  for (const [k, v] of Object.entries(g)) {
    if (has(v as number) && (v as number) <= 0) return { refused: `Gas ${k} must be > 0 (got ${v}).` };
  }
  const n = [has(g.T), has(g.p), has(g.N)].filter(Boolean).length;
  if (n < 2) return { refused: "Gas state needs two of T, p, N." };
  if (n === 3) {
    const T = g.T as number;
    const p = g.p as number;
    const N = g.N as number;
    const mismatch = Math.abs(p - N * KB * T) / p;
    const warnings = mismatch > 0.01 ? [`Gas state inconsistent: |p − N k_B T|/p = ${(mismatch * 100).toFixed(1)} % (> 1 %). Values used as given.`] : [];
    return { T, p, N, derived: "none", mismatch, warnings };
  }
  if (!has(g.N)) return { T: g.T as number, p: g.p as number, N: (g.p as number) / (KB * (g.T as number)), derived: "N", mismatch: null, warnings: [] };
  if (!has(g.p)) return { T: g.T as number, p: (g.N as number) * KB * (g.T as number), N: g.N as number, derived: "p", mismatch: null, warnings: [] };
  return { T: (g.p as number) / (KB * (g.N as number)), p: g.p as number, N: g.N as number, derived: "T", mismatch: null, warnings: [] };
}

/** ISA-1976 troposphere, valid 0 to 11 km geopotential. */
export function isaTroposphere(hM: number): { T: number; p: number; valid: boolean } {
  const valid = hM >= 0 && hM <= 11000;
  const h = Math.min(11000, Math.max(0, hM));
  const T = 288.15 - 0.0065 * h;
  const p = 101325 * Math.pow(T / 288.15, 5.25588);
  return { T, p, valid };
}

/** ITU-R P.453 dry term: (n − 1) = 77.6e-6 P[hPa]/T. ε_bg = n². Water vapour term not modelled. */
export function ituDryRefractivity(p: number, T: number): { nMinus1: number; epsBg: number } {
  const nMinus1 = (ITU_DRY_K1 * (p / 100)) / T * 1e-6;
  return { nMinus1, epsBg: (1 + nMinus1) * (1 + nMinus1) };
}

/** Thermal electron momentum-transfer frequency from the zero-field mobility: ν = e N / (m_e · Nμ). */
export function nuFromMobility(N: number, nMu = N_MU_DRY_AIR): number {
  return (QE * N) / (ME * nMu);
}

/** Patent-derived scaling ν ≈ 5e9 · p[Torr] s⁻¹ (heated-electron regime). PROVISIONAL BENCHMARK ONLY. */
export function nuPatentProvisional(p: number): number {
  return 5e9 * (p / PA_PER_TORR);
}

// ---------------------------------------------------------------- constitutive core
export function plasmaOmega(ne: number): number {
  return Math.sqrt(Math.max(0, ne) * QE * QE / (EPS0 * ME));
}

export function criticalDensity(omega: number, epsBg = 1): number {
  return (EPS0 * ME * omega * omega * epsBg) / (QE * QE);
}

export type DrudeResult = {
  omegaP: number;
  /** null when ω ≤ 0 (ε is not defined at zero frequency). */
  eps: Cx | null;
  sigma: Cx | null;
  /** n e²/(m ν). null when ν = 0 (unbounded) or n_e = 0. */
  sigmaDC: number | null;
  note: string;
};

/**
 * Scalar cold-electron Drude response, e^{+jωt}:
 *   σ = ε0 ωp² / (ν + jω),   ε_r = ε_bg − ωp² / [ω(ω − jν)].
 * n_e = 0 returns ε_bg exactly. Overflow-safe for large ν.
 */
export function drude(ne: number, nu: number, omega: number, epsBg = 1): DrudeResult {
  if (!(ne >= 0) || !(nu >= 0)) throw new Error("drude: n_e and ν must be ≥ 0");
  const wp = plasmaOmega(ne);
  const sigmaDC = ne > 0 && nu > 0 ? (ne * QE * QE) / (ME * nu) : null;
  if (!(omega > 0)) {
    return { omegaP: wp, eps: null, sigma: null, sigmaDC, note: "ε is not defined at ω = 0; σ_DC reported." };
  }
  if (ne === 0) return { omegaP: 0, eps: cx(epsBg, 0), sigma: cx(0, 0), sigmaDC: null, note: "No free electrons: ε = ε_bg." };
  const s = Math.max(nu, omega);
  const a = nu / s;
  const b = omega / s;
  const den = a * a + b * b;
  const wp2s = (wp / s) * wp; // ωp²/s
  // σ = ε0 ωp² (ν − jω)/(ν² + ω²)
  const sigma = { re: (EPS0 * wp2s * a) / den, im: (-EPS0 * wp2s * b) / den };
  // ε = ε_bg − ωp² (ω + jν)/(ω(ν² + ω²)) = ε_bg − (ωp²/s²)/den · (1 + jν/ω)
  const g = wp2s / s / den;
  const eps = { re: epsBg - g, im: -g * (nu / omega) };
  return { omegaP: wp, eps, sigma, sigmaDC, note: "" };
}

export type Propagation = {
  n: Cx;
  k: Cx;
  beta: number;
  alpha: number;
  /** Field (amplitude) e-fold length 1/α; null when α = 0. */
  LE: number | null;
  /** Intensity (power) e-fold length 1/(2α); null when α = 0. */
  LI: number | null;
  kind: "transparent" | "absorbing" | "evanescent" | "absorbing + reactive";
};

export function propagation(eps: Cx, omega: number, sigmaRe: number): Propagation {
  const n = sqrtPassive(eps);
  const k0 = omega / C;
  const k = { re: k0 * n.re, im: k0 * n.im };
  const alpha = Math.max(0, -k.im);
  const beta = k.re;
  let kind: Propagation["kind"] = "transparent";
  if (alpha > 0 && sigmaRe > 0) kind = eps.re < 0 ? "absorbing + reactive" : "absorbing";
  else if (alpha > 0) kind = "evanescent";
  return { n, k, beta, alpha, LE: alpha > 0 ? 1 / alpha : null, LI: alpha > 0 ? 1 / (2 * alpha) : null, kind };
}

/** Good-conductor skin depth √(2/(ωμ0σ_DC)), only inside its domain (|σ|/(ωε0) ≥ 10 ε_bg and ν ≥ 10 ω). */
export function skinDepth(d: DrudeResult, nu: number, omega: number, epsBg = 1): { value: number | null; valid: boolean; reason: string } {
  if (!d.sigma || d.sigmaDC === null) return { value: null, valid: false, reason: "No finite σ_DC." };
  const loading = cabs(d.sigma) / (omega * EPS0);
  const valid = loading >= 10 * epsBg && nu >= 10 * omega;
  if (!valid) return { value: null, valid, reason: `Not applicable: |σ|/(ωε0) = ${loading.toPrecision(3)}, ν/ω = ${(nu / omega).toPrecision(3)} (needs ≥ 10 ε_bg and ≥ 10).` };
  return { value: Math.sqrt(2 / (omega * MU0 * d.sigmaDC)), valid, reason: "" };
}

/** Weak-medium attenuation estimate α ≈ ωp² ν / (2c(ω² + ν²)). Used as an independent benchmark. */
export function alphaWeak(ne: number, nu: number, omega: number): number {
  const wp = plasmaOmega(ne);
  return (wp * wp * nu) / (2 * C * (omega * omega + nu * nu));
}

// ---------------------------------------------------------------- magnetized response (validity assessment only)
export type RLP = { R: Cx; L: Cx; P: Cx; omegaCe: number; ratio: number };

/**
 * Cold magnetized electron response in the circular basis about b̂, e^{+jωt}:
 *   R = ε_bg − ωp²/[ω(ω − jν + Ω)],  L = ε_bg − ωp²/[ω(ω − jν − Ω)],  P = ε_bg − ωp²/[ω(ω − jν)],
 * signed Ω = qB/m (negative for electrons). R multiplies e_R = (x̂ − jŷ)/√2, which rotates in the electron
 * gyration sense and is resonant at ω = |Ω_ce|. Electrons only; ions omitted (|Ω_i|/ν_i ≪ |Ω_e|/ν_e).
 * No propagation solver is built on this.
 */
export function magnetizedRLP(ne: number, nu: number, omega: number, bT: number, epsBg = 1): RLP {
  const wp2 = plasmaOmega(ne) ** 2;
  const Om = (-QE * bT) / ME;
  const term = (shift: number) => cdiv(cx(wp2, 0), cmul(cx(omega, 0), cx(omega + shift, -nu)));
  const R = csub(cx(epsBg), term(Om));
  const L = csub(cx(epsBg), term(-Om));
  const P = csub(cx(epsBg), term(0));
  return { R, L, P, omegaCe: Math.abs(Om), ratio: Math.abs(Om) / Math.hypot(omega, nu) };
}

/**
 * Independent 3×3 solve of j m(ω − jν) v = q(E + v × B) for the dielectric tensor ε = ε_bg I + n q v/(jωε0 E).
 * Returns the projection e^† ε e for a unit complex polarization e. Used only to fix handedness by test.
 */
export function tensorProjection(ne: number, nu: number, omega: number, B: Vec, e: [Cx, Cx, Cx], epsBg = 1): Cx {
  const qm = -QE / ME;
  // (jω + ν) v − qm (v × B) = qm E.  (v × B) = Bx v with Bx = [[0, Bz, −By], [−Bz, 0, Bx], [By, −Bx, 0]].
  const a = cx(nu, omega);
  const Bx = [
    [0, B.z, -B.y],
    [-B.z, 0, B.x],
    [B.y, -B.x, 0],
  ];
  const M: Cx[][] = [0, 1, 2].map((i) => [0, 1, 2].map((j) => csub(i === j ? a : cx(0), cx(qm * Bx[i][j], 0))));
  const rhs = e.map((v) => cmul(cx(qm, 0), v));
  const v = solve3(M, rhs);
  // J = n q v ; ε E = ε_bg E + J/(jωε0)
  const jw = cx(0, omega * EPS0);
  const dE = v.map((vi) => cdiv(cmul(cx(ne * -QE, 0), vi), jw));
  let out = cx(0);
  for (let i = 0; i < 3; i++) {
    const conj = { re: e[i].re, im: -e[i].im };
    out = cadd(out, cmul(conj, cadd(cmul(cx(epsBg), e[i]), dE[i])));
  }
  return out;
}

function solve3(M: Cx[][], b: Cx[]): Cx[] {
  const A = M.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < 3; c++) {
    let p = c;
    for (let r = c + 1; r < 3; r++) if (cabs(A[r][c]) > cabs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < 3; r++) {
      if (r === c) continue;
      const f = cdiv(A[r][c], A[c][c]);
      for (let k = c; k < 4; k++) A[r][k] = csub(A[r][k], cmul(f, A[c][k]));
    }
  }
  return [0, 1, 2].map((i) => cdiv(A[i][3], A[i][i]));
}

// ---------------------------------------------------------------- medium specification
export type IonizationClass = "A" | "B" | "C" | "D";
export const IONIZATION_CLASS_LABEL: Record<IonizationClass, string> = {
  A: "A — neutral (no free electrons)",
  B: "B — prescribed external ionization (declared, not computed)",
  C: "C — field-generated ionization (NOT IMPLEMENTED)",
  D: "D — evolving ionization balance (NOT IMPLEMENTED)",
};

export type CollisionModel = "mobility-thermal" | "patent-provisional" | "prescribed";

export type MediumSpec = {
  id: string;
  label: string;
  ionization: IonizationClass;
  gas: null | {
    composition: string;
    input: GasInput;
    provenance: Provenance;
    source: string;
  };
  /** "itu-dry" derives ε_bg from the gas; a number prescribes it. */
  epsBg: "itu-dry" | number;
  electrons: null | {
    ne: number;
    neProvenance: Provenance;
    Te?: number;
    TeProvenance?: Provenance;
    collision: CollisionModel;
    nu?: number;
  };
  B0: null | { tesla: number; dir: Vec; frame: string; provenance: Provenance };
  /** Declared homogeneous region size (m). Infinity: declared unbounded. null: not declared (validity then INSUFFICIENT INFORMATION for a medium). */
  regionM: number | null;
  /** Characteristic body length for Knudsen. */
  bodyM: number | null;
  note: string;
};

const DRY_AIR = "dry air (N₂ 0.7808, O₂ 0.2095, Ar 0.0093, CO₂ 0.0004)";

function isaGas(h: number, label: string): MediumSpec["gas"] {
  const s = isaTroposphere(h);
  return { composition: DRY_AIR, input: { T: s.T, p: s.p }, provenance: "LITERATURE", source: `ISA-1976 troposphere at ${label}` };
}

export const MEDIUM_PRESETS: MediumSpec[] = [
  {
    id: "vacuum",
    label: "Vacuum",
    ionization: "A",
    gas: null,
    epsBg: 1,
    electrons: null,
    B0: null,
    regionM: null,
    bodyM: null,
    note: "Identity reference. Matches the field kernel's own assumption.",
  },
  {
    id: "dry-air-sl",
    label: "Dry air, sea level (ISA)",
    ionization: "A",
    gas: isaGas(0, "0 m"),
    epsBg: "itu-dry",
    electrons: null,
    B0: { tesla: 50e-6, dir: { x: 0, y: 1, z: 0 }, frame: "world, +y up", provenance: "ILLUSTRATIVE" },
    regionM: Infinity,
    bodyM: 1,
    note: "Neutral gas only. Not an engine default: TRIAD has no atmospheric state.",
  },
  {
    id: "dry-air-fl350",
    label: "Dry air, FL350 (ISA, 10 668 m)",
    ionization: "A",
    gas: isaGas(10668, "10 668 m"),
    epsBg: "itu-dry",
    electrons: null,
    B0: { tesla: 50e-6, dir: { x: 0, y: 1, z: 0 }, frame: "world, +y up", provenance: "ILLUSTRATIVE" },
    regionM: Infinity,
    bodyM: 1,
    note: "Neutral gas only. Not an engine default.",
  },
  {
    id: "ionized-air-sl",
    label: "Externally ionized air, sea level",
    ionization: "B",
    gas: isaGas(0, "0 m"),
    epsBg: "itu-dry",
    electrons: { ne: 1e15, neProvenance: "ILLUSTRATIVE", collision: "mobility-thermal" },
    B0: { tesla: 50e-6, dir: { x: 0, y: 1, z: 0 }, frame: "world, +y up", provenance: "ILLUSTRATIVE" },
    regionM: Infinity,
    bodyM: 1,
    note: "Class B: no ionization source, delivery mechanism or power is modelled.",
  },
  {
    id: "collisionless-lab",
    label: "Collisionless reference (lab)",
    ionization: "B",
    gas: null,
    epsBg: 1,
    electrons: { ne: 1e12, neProvenance: "ILLUSTRATIVE", Te: K_PER_EV, TeProvenance: "ILLUSTRATIVE", collision: "prescribed", nu: 0 },
    B0: null,
    regionM: null,
    bodyM: null,
    note: "Analytic reference: ν = 0. Not an atmosphere.",
  },
  {
    id: "ionosphere-like",
    label: "Magnetized reference (ionosphere-like)",
    ionization: "B",
    gas: null,
    epsBg: 1,
    electrons: { ne: 1e10, neProvenance: "ILLUSTRATIVE", Te: 1000, TeProvenance: "ILLUSTRATIVE", collision: "prescribed", nu: 1e3 },
    B0: { tesla: 50e-6, dir: { x: 0, y: 1, z: 0 }, frame: "world, +y up", provenance: "ILLUSTRATIVE" },
    regionM: null,
    bodyM: null,
    note: "Magnetization validity reference. Not a TRIAD flight condition.",
  },
];

export function mediumPreset(id: string): MediumSpec {
  return MEDIUM_PRESETS.find((p) => p.id === id) ?? MEDIUM_PRESETS[0];
}

/** Returns the preset with n_e replaced by a user value (class B only). */
export function withElectronDensity(spec: MediumSpec, ne: number | null): MediumSpec {
  if (ne === null || !spec.electrons || spec.ionization !== "B") return spec;
  return { ...spec, electrons: { ...spec.electrons, ne, neProvenance: "USER_PRESCRIBED" } };
}

// ---------------------------------------------------------------- source state and sample
export type SourceKind = "engine-delivered" | "commanded-fixture";

export type SourceState = {
  kind: SourceKind;
  freqHz: number;
  eRef: number;
  rRef: number;
  orbitRadius: number;
  dipoles: Dipole[];
  tasMs: number;
  /** Energy snapshot, engine-delivered only. */
  energy: null | {
    pRad: number;
    pDraw: number;
    pBudget: number;
    eChem: number;
    eChem0: number;
    scale: number;
    limited: boolean;
    empty: boolean;
    efficiency: number;
  };
};

export type Sample = { label: string; p: Vec; origin: Vec };

// ---------------------------------------------------------------- report
export type Level = "adequate" | "marginal" | "requires self-consistent field solution" | "not modelled" | "not evaluable" | "not applicable";
/** Heuristic bands for the quantitative prescribed-field factors (CC-R2-A). Not derived error bounds. */
export const VALIDITY_BANDS = { adequateBelow: 0.1, requiresAtOrAbove: 1, magnetizedAdequateBelow: 0.01, magnetizedRequiresAtOrAbove: 0.1 } as const;
export const REQUIRES = "REQUIRES SELF-CONSISTENT FIELD SOLUTION";

export type ValidityFactor = { key: string; label: string; value: number | null; level: Level; note: string };
export type ConstitutiveVerdict = "VALID" | "VALID WITH WARNINGS" | "OUTSIDE MODEL DOMAIN";
export type Adequacy = "ADEQUATE" | "MARGINAL" | typeof REQUIRES;
export const INSUFFICIENT = "INSUFFICIENT INFORMATION";
export type FieldVerdict = Adequacy | typeof INSUFFICIENT;
export type Completeness = "COMPLETE" | typeof INSUFFICIENT;
export type MediumFieldNeed = "NOT INDICATED" | "INDICATED" | "UNDETERMINED";

export type Descriptor = Quantity & { band: string; criterion?: { name: string; met: boolean | null } };

export type MediumReport = {
  refused: string | null;
  spec: MediumSpec;
  sourceKind: SourceKind;
  convention: string;
  field: Quantity[];
  medium: Quantity[];
  response: Quantity[];
  descriptors: Descriptor[];
  description: string;
  lengths: Quantity[];
  times: Quantity[];
  validity: {
    factors: ValidityFactor[];
    /** Headline: REQUIRES if any evaluated factor requires it; otherwise INSUFFICIENT INFORMATION if any applicable factor is unevaluated; otherwise the adequacy. */
    field: FieldVerdict;
    /** Worst level over evaluated factors only. */
    adequacy: Adequacy;
    completeness: Completeness;
    missing: string[];
    /** Structural omissions that no CC-R2 phase evaluates (always listed). */
    scopeOmissions: string[];
    mediumFieldNeed: MediumFieldNeed;
    constitutive: ConstitutiveVerdict;
    constitutiveNotes: string[];
    statement: string;
  };
  warnings: string[];
  /** Raw numbers for the ledger and tests. */
  raw: {
    omega: number;
    eSq: number | null;
    eRms: number | null;
    excluded: boolean;
    minDist: number;
    pathM: number;
    eps: Cx | null;
    sigma: Cx | null;
    alpha: number | null;
    pAbs: number | null;
    commandedMoment: number;
    deliveredMoment: number;
    ratio: number | null;
    N: number | null;
    nu: number | null;
    ne: number;
  };
};

const live = (d: Dipole) => !d.dark && d.pAmp > 0;
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

function levelOf(x: number | null): Level {
  if (x === null || !Number.isFinite(x)) return "not evaluable";
  if (x < 0.1) return "adequate";
  if (x < 1) return "marginal";
  return "requires self-consistent field solution";
}

function eSqAt(dipoles: Dipole[], p: Vec, f: number) {
  const a = fieldAt(dipoles, p, f);
  const e2 = a.exR ** 2 + a.exI ** 2 + a.eyR ** 2 + a.eyI ** 2 + a.ezR ** 2 + a.ezI ** 2;
  const h2 = a.hxR ** 2 + a.hxI ** 2 + a.hyR ** 2 + a.hyI ** 2 + a.hzR ** 2 + a.hzI ** 2;
  return { e2, h2, invalid: a.invalid };
}

/** Field gradient length L_∇ = |Ẽ| / |∇|Ẽ|| by central differences (h = 0.25 m). */
function gradLength(dipoles: Dipole[], p: Vec, f: number): number | null {
  const h = 0.25;
  const m = (x: Vec) => Math.sqrt(eSqAt(dipoles, x, f).e2);
  const e0 = m(p);
  if (!(e0 > 0)) return null;
  const gx = (m({ ...p, x: p.x + h }) - m({ ...p, x: p.x - h })) / (2 * h);
  const gy = (m({ ...p, y: p.y + h }) - m({ ...p, y: p.y - h })) / (2 * h);
  const gz = (m({ ...p, z: p.z + h }) - m({ ...p, z: p.z - h })) / (2 * h);
  const g = Math.hypot(gx, gy, gz);
  return g > 0 ? e0 / g : null;
}

/**
 * Evaluate the Medium Gate. Pure: reads its arguments, returns a report, mutates nothing.
 */
export function evaluateMedium(spec: MediumSpec, src: SourceState, sample: Sample): MediumReport {
  const warnings: string[] = [];
  const omega = TAU * src.freqHz;
  const k0 = omega / C;
  const lives = src.dipoles.filter(live);
  const commandedMoment = solveDipoleMoment(src.eRef, src.freqHz, src.rRef);
  const deliveredMoment = lives.length ? lives[0].pAmp : 0;
  const ratio = commandedMoment > 0 ? deliveredMoment / commandedMoment : null;
  const minDist = lives.length ? Math.min(...lives.map((d) => dist(d, sample.p))) : Infinity;
  const pathM = lives.length ? Math.max(...lives.map((d) => dist(d, sample.p))) : 0;
  const excluded = minDist < MEDIUM_HALO;
  const fld = lives.length && !excluded ? eSqAt(src.dipoles, sample.p, src.freqHz) : null;
  const eSq = fld && !fld.invalid ? fld.e2 : null;
  const eRms = eSq === null ? null : Math.sqrt(eSq / 2);
  const Lgrad = fld && !fld.invalid ? gradLength(src.dipoles, sample.p, src.freqHz) : null;

  const engineSrc = src.kind === "engine-delivered";
  const srcProv: Provenance = engineSrc ? "ENGINE" : "USER_PRESCRIBED";
  const srcNote = engineSrc
    ? "engine.sources() after the energy budget (delivered moments)"
    : "R1B commanded-amplitude fixture: NOT an engine operating point";

  const base = (): MediumReport => ({
    refused: null,
    spec,
    sourceKind: src.kind,
    convention: "",
    field: [],
    medium: [],
    response: [],
    descriptors: [],
    description: "",
    lengths: [],
    times: [],
    validity: { factors: [], field: "ADEQUATE", adequacy: "ADEQUATE", completeness: "COMPLETE", missing: [], scopeOmissions: [], mediumFieldNeed: "NOT INDICATED", constitutive: "VALID", constitutiveNotes: [], statement: "" },
    warnings,
    raw: { omega, eSq, eRms, excluded, minDist, pathM, eps: null, sigma: null, alpha: null, pAbs: null, commandedMoment, deliveredMoment, ratio, N: null, nu: null, ne: 0 },
  });
  const R = base();

  // ---- 1. delivered field
  R.field.push(
    q("pCmd", "Commanded moment", commandedMoment, "C·m", "ANALYTIC_DERIVED", "Moment that would give E_ref at r_ref on the equator (solveDipoleMoment).", { source: `E_ref ${src.eRef} V/m at r_ref ${src.rRef} m` }),
    q("pDel", "Delivered moment", deliveredMoment, "C·m", srcProv, "Moment of each live source as the field kernel receives it.", { source: srcNote }),
    q("ratio", "Delivered / commanded", ratio, "–", "ANALYTIC_DERIVED", "Energy-budget amplitude scale √(P_budget/P_draw,cmd) when limited.", { note: engineSrc ? "" : "Fixture: 1 by construction." }),
    q("f", "Carrier frequency f", src.freqHz, "Hz", srcProv, "Engine carrier frequency."),
    q("omega", "Angular frequency ω = 2πf", omega, "rad/s", "ANALYTIC_DERIVED", "Every formula below takes ω, not f."),
    q("kR", "Source electrical size k₀R (L-F metadata)", k0 * src.orbitRadius, "–", "ANALYTIC_DERIVED", "Array descriptor, not a medium regime number.", { source: `R = ${src.orbitRadius} m` }),
    q("dmin", "Distance to nearest live source", Number.isFinite(minDist) ? minDist : null, "m", "ANALYTIC_DERIVED", `Inside ${MEDIUM_HALO} m the point-dipole field is excluded.`, { note: excluded ? "EXCLUDED: inside the halo; no local quantity is evaluated." : "" }),
    q("path", "Path length L_path (max source → sample)", pathM, "m", "ANALYTIC_DERIVED", "Longest straight path from a live source to the sample."),
    q("Epk", "|Ẽ| phasor norm √(Ẽ·Ẽ*)", eSq === null ? null : Math.sqrt(eSq), "V/m", srcProv, "Peak amplitude for linear polarization (peak phasor convention).", { note: eSq === null ? (excluded ? "Excluded sample." : "No live source.") : "" }),
    q("Erms", "E_rms = √(½ Ẽ·Ẽ*)", eRms, "V/m", "ANALYTIC_DERIVED", "Root-mean-square field over a carrier cycle."),
    q("Hpk", "|H̃| phasor norm", fld && !fld.invalid ? Math.sqrt(fld.h2) : null, "A/m", srcProv, "Peak magnetic field strength."),
  );
  R.convention = `F = Re(F̃ e^{+jωt}), F̃ peak; E_rms = √(½ Ẽ·Ẽ*); sample “${sample.label}”`;

  // ---- refusals
  if (spec.ionization === "C" || spec.ionization === "D") {
    R.refused = `${IONIZATION_CLASS_LABEL[spec.ionization]}. The Medium Gate evaluates only classes A and B.`;
    return R;
  }
  if (spec.electrons && (!(spec.electrons.ne >= 0) || (spec.electrons.nu !== undefined && !(spec.electrons.nu >= 0)) || (spec.electrons.Te !== undefined && !(spec.electrons.Te > 0)))) {
    R.refused = "Inadmissible input: n_e, ν must be ≥ 0 and T_e > 0.";
    return R;
  }
  if (spec.ionization === "A" && spec.electrons && spec.electrons.ne > 0) {
    R.refused = "Class A (neutral) cannot carry free electrons. Use class B to declare n_e.";
    return R;
  }

  // ---- 2. prescribed medium
  let gas: GasState | null = null;
  if (spec.gas) {
    const g = resolveGas(spec.gas.input);
    if ("refused" in g) {
      R.refused = g.refused;
      return R;
    }
    gas = g;
    warnings.push(...g.warnings);
  }
  let epsBg = 1;
  let epsBgProv: Provenance = "USER_PRESCRIBED";
  let epsBgSrc = "prescribed";
  if (spec.epsBg === "itu-dry") {
    if (!gas) {
      R.refused = "ε_bg 'itu-dry' needs a gas state.";
      return R;
    }
    epsBg = ituDryRefractivity(gas.p, gas.T).epsBg;
    epsBgProv = "LITERATURE";
    epsBgSrc = "ITU-R P.453 dry term 77.6 P/T; water vapour not modelled";
  } else {
    epsBg = spec.epsBg;
    if (!(epsBg >= 1)) warnings.push("ε_bg < 1 for a passive neutral gas.");
  }

  const ne = spec.electrons?.ne ?? 0;
  const Tg = gas?.T ?? null;
  const Te = spec.electrons?.Te ?? Tg;
  const TeProv: Provenance = spec.electrons?.Te !== undefined ? (spec.electrons.TeProvenance ?? "USER_PRESCRIBED") : Tg !== null ? "ILLUSTRATIVE" : "UNAVAILABLE";
  let nu: number | null = null;
  let nuProv: Provenance = "UNAVAILABLE";
  let nuSrc = "";
  let nuUnc: number | undefined;
  let nuStatus: "PROVISIONAL" | undefined;
  if (spec.electrons) {
    const c = spec.electrons.collision;
    if (c === "prescribed") {
      nu = spec.electrons.nu ?? null;
      nuProv = nu === null ? "UNAVAILABLE" : "USER_PRESCRIBED";
      nuSrc = "prescribed";
      if (nu !== null && gas) {
        const ref = nuFromMobility(gas.N);
        if (nu > 3 * ref || nu < ref / 3) warnings.push(`Prescribed ν differs from the mobility-derived thermal value (${ref.toExponential(2)} s⁻¹) by more than 3×.`);
      }
    } else if (!gas) {
      nuSrc = "needs a gas state";
    } else if (c === "mobility-thermal") {
      nu = nuFromMobility(gas.N);
      nuProv = "LITERATURE";
      nuUnc = N_MU_DRY_AIR_UNC / N_MU_DRY_AIR;
      nuSrc = `ν = eN/(m_e·Nμ), Nμ = (4.7 ± 0.2)e6 cm s⁻¹ Td⁻¹, ${N_MU_SOURCE}: drift tube at ${N_MU_T_REF} K, dry-air value deduced from CO₂-admixture measurements. Abstract-level verification only: PROVISIONAL. Thermal (zero-field) electrons; dry air only — 1.5 % H₂O lowers μ 5.6×.`;
      nuStatus = "PROVISIONAL";
      if (Math.abs(gas.T - N_MU_T_REF) > 10) warnings.push(`Mobility measured at ${N_MU_T_REF} K, applied at ${gas.T.toFixed(1)} K: temperature extrapolation uncertainty is not quantified (separate from the ±4 % measurement uncertainty).`);
    } else {
      nu = nuPatentProvisional(gas.p);
      nuProv = "ILLUSTRATIVE";
      nuSrc = "5e9·p[Torr]: patent-derived scaling, PROVISIONAL BENCHMARK ASSUMPTION, not a validated atmospheric default (describes heated electrons).";
      warnings.push("Collision frequency uses the provisional patent-derived scaling.");
    }
  }
  if (ne > 0 && nu === null) {
    R.refused = `Electron collision frequency unavailable (${nuSrc}).`;
    return R;
  }

  R.raw.N = gas?.N ?? null;
  R.raw.nu = nu;
  R.raw.ne = ne;
  R.medium.push(
    q("class", "Ionization class", null, "", spec.electrons ? spec.electrons.neProvenance : "USER_PRESCRIBED", "A neutral; B prescribed external. C and D are not implemented.", { text: IONIZATION_CLASS_LABEL[spec.ionization] }),
    q("comp", "Neutral composition", null, "", spec.gas ? "LITERATURE" : "USER_PRESCRIBED", "Background gas.", { text: spec.gas?.composition ?? "none (no neutral gas)" }),
    q("T", "Gas temperature T", gas?.T ?? null, "K", gas ? (gas.derived === "T" ? "ANALYTIC_DERIVED" : spec.gas!.provenance) : "UNAVAILABLE", "Neutral temperature.", { source: spec.gas?.source }),
    q("p", "Pressure p", gas?.p ?? null, "Pa", gas ? (gas.derived === "p" ? "ANALYTIC_DERIVED" : spec.gas!.provenance) : "UNAVAILABLE", "Neutral pressure.", { source: spec.gas?.source }),
    q("N", "Neutral density N", gas?.N ?? null, "m⁻³", gas ? (gas.derived === "N" ? "ANALYTIC_DERIVED" : spec.gas!.provenance) : "UNAVAILABLE", "Ideal gas p = N k_B T."),
    q("epsBg", "Background permittivity ε_bg", epsBg, "–", epsBgProv, "Neutral (bound-charge) response. Neutral absorption not modelled.", { source: epsBgSrc }),
    q("ne", "Electron density n_e", ne, "m⁻³", spec.electrons ? spec.electrons.neProvenance : "USER_PRESCRIBED", "DECLARED condition. Never an output of the TRIAD field.", { note: spec.ionization === "B" ? "Prescribed external ionization; no source, delivery mechanism or power is modelled." : "" }),
    q("Te", "Electron temperature T_e", ne > 0 ? Te : null, "K", ne > 0 ? TeProv : "UNAVAILABLE", "Thermal electrons assumed (T_e = T_g) unless prescribed. No heating model.", { note: ne > 0 && spec.electrons?.Te === undefined ? "T_e = T_g by assumption." : "" }),
    q("nu", "Electron momentum-transfer frequency ν", ne > 0 ? nu : null, "s⁻¹", ne > 0 ? nuProv : "UNAVAILABLE", "Constant-ν model; energy dependence of ν(ε) not modelled.", { source: nuSrc, uncertainty: nuUnc, status: nuStatus }),
    q("B0", "Static magnetic field |B₀|", spec.B0?.tesla ?? null, "T", spec.B0?.provenance ?? "UNAVAILABLE", "Used only for the magnetization validity assessment.", { note: spec.B0 ? `frame: ${spec.B0.frame}` : "not declared" }),
  );
  if (gas && ne > gas.N) warnings.push("n_e exceeds the neutral density N.");
  if (Te !== null && Tg !== null && ne > 0 && Te < Tg) warnings.push("T_e < T_g.");

  // ---- 3. constitutive response
  const d = drude(ne, nu ?? 0, omega, epsBg);
  const eps = d.eps;
  const sigma = d.sigma;
  const prop = eps && sigma ? propagation(eps, omega, sigma.re) : null;
  const skin = skinDepth(d, nu ?? 0, omega, epsBg);
  const pAbs = sigma && eSq !== null ? 0.5 * sigma.re * eSq : null;
  R.raw.eps = eps;
  R.raw.sigma = sigma;
  R.raw.alpha = prop?.alpha ?? null;
  R.raw.pAbs = pAbs;
  const respProv: Provenance = "ANALYTIC_DERIVED";
  R.response.push(
    q("model", "Model", null, "", respProv, "Cold-electron scalar Drude + neutral ε_bg, e^{+jωt}.", { text: ne > 0 ? "M2 cold collisional scalar Drude" : epsBg === 1 ? "M0 vacuum" : "M1 neutral dielectric" }),
    q("epsRe", "Re ε_r", eps?.re ?? null, "–", respProv, "ε_bg − ωp²/(ω² + ν²).", { note: eps ? "" : d.note }),
    q("epsIm", "Im ε_r", eps?.im ?? null, "–", respProv, "−ωp²ν/[ω(ω² + ν²)] ≤ 0 (passive)."),
    q("dEpsN", "Neutral contribution ε_bg − 1", epsBg - 1, "–", epsBgProv, "Bound-charge part of ε_r − 1."),
    q("dEpsE", "Free-electron contribution ε_r − ε_bg", eps ? cabs(csub(eps, cx(epsBg))) : null, "–", respProv, "Magnitude of the free-carrier susceptibility."),
    q("sigRe", "Re σ", sigma?.re ?? null, "S/m", respProv, "Dissipative conductivity ε0ωp²ν/(ν² + ω²) ≥ 0."),
    q("sigIm", "Im σ", sigma?.im ?? null, "S/m", respProv, "Reactive (inertial) conductivity."),
    q("sigDC", "σ_DC = n_e e²/(m_e ν)", d.sigmaDC, "S/m", respProv, "Zero-frequency limit.", { note: d.sigmaDC === null ? (ne > 0 ? "Unbounded (ν = 0)." : "No free electrons.") : "" }),
    q("nRe", "Re n", prop?.n.re ?? null, "–", respProv, "Phase index; branch Im k ≤ 0."),
    q("beta", "β = Re k", prop?.beta ?? null, "rad/m", respProv, "Phase constant."),
    q("alpha", "α = −Im k", prop?.alpha ?? null, "m⁻¹", respProv, "Field attenuation constant.", { note: prop ? `${prop.kind}${prop.kind === "evanescent" ? " (reactive, no dissipation)" : ""}` : "" }),
    q("dBm", "Attenuation 8.686 α", prop ? 8.685889638 * prop.alpha : null, "dB/m", respProv, "Power attenuation per metre."),
    q("pAbs", "Absorbed power density ½ Re σ |Ẽ|²", pAbs, "W/m³", respProv, "Cycle-averaged, local, prescribed field. ESTIMATE: the field is not self-consistent.", { note: pAbs === null ? (excluded ? "Excluded sample." : eSq === null ? "No field." : d.note) : "Neutral absorption not modelled." }),
    q("EN", "E_rms/N", eRms !== null && gas ? eRms / gas.N / TD : null, "Td", respProv, "Reduced field (heating similarity parameter only; no ionization verdict).", { note: gas ? "" : "No neutral density." }),
    q("EeffN", "E_eff/N = E_rms ν/√(ν² + ω²)/N", eRms !== null && gas && nu !== null && ne > 0 ? (eRms * nu) / Math.hypot(nu, omega) / gas.N / TD : null, "Td", respProv, "Effective reduced field for an RF-driven electron.", { note: ne > 0 && nu !== null ? "" : "Needs ν (free electrons)." }),
  );

  // ---- 3b. energy-loss bounds (CC-R2-B): elastic recoil 2m/M is a strict lower bound on δ
  const dMin = gas ? deltaElasticMin(["N2", "O2", "Ar", "CO2"]) : null;
  const dTe = fe0(ne) && nu !== null && eRms !== null && dMin ? heatingUpper(eRms, nu, omega, dMin.delta) : null;
  const dTe0 = fe0(ne) && nu !== null && eRms !== null && dMin ? heatingUpperOmegaFree(eRms, nu, dMin.delta) : null;
  const tauEpsUp = fe0(ne) && nu !== null && dMin ? tauEnergyUpper(nu, dMin.delta) : null;
  const w5 = w5Status(omega, tauEpsUp);
  const tGas = gas && pAbs !== null ? gasHeatingTimePerK(gas.N, pAbs) : null;
  R.response.push(
    q("dTe", "Electron heating bound T_e − T_g ≤ (conditional)", dTe, "K", "ANALYTIC_DERIVED", `Raizer steady balance with δ ≥ 2m/M_min (elastic recoil only): a ${BOUND_LABEL}. It uses the mobility-equivalent ν measured at T_g; the balance needs ν_DC and the energy-relaxation average ν_ε at T_e, which are not available.`, {
      note: dTe === null ? (fe0(ne) ? (eRms === null ? "No field at the sample." : "Needs ν and a gas composition.") : "No free electrons.") : `δ_min = ${dMin!.delta.toExponential(3)} (${dMin!.species}); constant ν. ω-free form e²E²/((3/2)k m δ_min ν²) = ${dTe0!.toPrecision(3)} K (rigorous for a Maxwellian EEDF only if ν = ν_DC(T_e))`,
    }),
  );

  // ---- 4. regime descriptors (coexisting)
  const wp = d.omegaP;
  const lamD = ne > 0 && Te !== null ? Math.sqrt((EPS0 * KB * Te) / (ne * QE * QE)) : null;
  const ND = lamD !== null ? (4 * Math.PI / 3) * ne * lamD ** 3 : null;
  const regionL = spec.regionM ?? pathM;
  const debyeL = Lgrad !== null ? Math.min(regionL, Lgrad) : regionL;
  const mfp = gas ? (KB * gas.T) / (Math.SQRT2 * Math.PI * D_AIR * D_AIR * gas.p) : null;
  const bodyL = spec.bodyM ?? null;
  const knL = bodyL !== null ? (Lgrad !== null ? Math.min(bodyL, Lgrad) : bodyL) : null;
  const rlp = spec.B0 && ne > 0 ? magnetizedRLP(ne, nu ?? 0, omega, spec.B0.tesla, epsBg) : null;
  const OmCe = spec.B0 ? (QE * spec.B0.tesla) / ME : null;
  const magRatio = OmCe !== null && ne > 0 ? OmCe / Math.hypot(omega, nu ?? 0) : null;
  const ionFrac = gas && ne > 0 ? ne / gas.N : null;
  const vth = Te !== null ? Math.sqrt((KB * Te) / ME) : null;
  const D = (k: string, label: string, value: number | null, unit: string, prov: Provenance, meaning: string, band: string, criterion?: Descriptor["criterion"], extra: Partial<Quantity> = {}): Descriptor => ({ ...q(k, label, value, unit, prov, meaning, extra), band, criterion });
  const fe = ne > 0;
  R.descriptors.push(
    D("nuOmega", "Collisionality ν/ω", fe && nu !== null ? nu / omega : null, "–", nuProv, "Collisions per radian of carrier phase.", fe && nu !== null ? (nu / omega > 1 ? "collisional (ν > ω): resistive response" : "weakly collisional (ν < ω): inertial response") : "no free electrons"),
    D("wpNu", "Collective damping ωp/ν", fe && nu ? wp / nu : null, "–", nuProv, "Plasma oscillations are overdamped when ν > 2ωp.", fe && nu !== null ? (nu > 2 * wp ? "overdamped plasma oscillations" : "underdamped plasma oscillations") : "–", { name: "plasma oscillations survive collisions", met: fe && nu !== null ? nu <= 2 * wp : null }),
    D("debye", "Debye screening λ_D/L", lamD !== null && debyeL > 0 ? lamD / debyeL : null, "–", TeProv, `Screening length vs L = ${debyeL.toPrecision(3)} m (min of region and field-gradient length).`, lamD === null ? "no free electrons" : lamD / debyeL < 0.1 ? "screened bulk" : "no quasi-neutral bulk at this scale", { name: "λ_D ≪ L", met: lamD === null ? null : lamD / debyeL < 0.1 }),
    D("ND", "Plasma parameter N_D", ND, "–", TeProv, "Electrons per Debye sphere.", ND === null ? "–" : ND > 10 ? "weakly coupled" : "not weakly coupled", { name: "N_D ≫ 1", met: ND === null ? null : ND > 10 }),
    D("qn", "Quasineutrality", null, "", "UNAVAILABLE", "Ion densities are not modelled; n_i = n_e is ASSUMED, not computed.", fe ? "assumed" : "–", undefined, { text: fe ? "assumed n_i = n_e (not computed)" : "no charges" }),
    D("mag", "Magnetization |Ω_ce|/|ω − jν|", magRatio, "–", spec.B0?.provenance ?? "UNAVAILABLE", "Scalar model needs < 0.01; 0.01–0.1 warning band.", magRatio === null ? (spec.B0 ? "no free electrons" : "B₀ not declared") : magRatio < 0.01 ? "unmagnetized (scalar OK)" : magRatio < 0.1 ? "weakly magnetized (warning)" : "magnetized: scalar invalid; R/L/P diagnostic shown"),
    D("magNu", "|Ω_ce|/ν", OmCe !== null && fe && nu ? OmCe / nu : null, "–", spec.B0?.provenance ?? "UNAVAILABLE", "Gyrations per collision.", "–"),
    D("kn", "Continuum Kn = λ_mfp/L", mfp !== null && knL ? mfp / knL : null, "–", "EMPIRICAL_ESTIMATE", `Hard-sphere d = ${D_AIR} m (±20 %). L = ${knL === null ? "–" : knL.toPrecision(3) + " m"}.`, mfp === null || !knL ? "no gas / no body length" : mfp / knL < 0.01 ? "continuum" : "rarefied"),
    D("wWp", "Driving-frequency response ω/ωp", fe ? omega / wp : null, "–", "ANALYTIC_DERIVED", "Carrier vs plasma frequency. Not a transparency or opacity threshold.", !fe ? "no free electrons" : eps && eps.re >= 0 ? "Re ε ≥ 0" : "Re ε < 0 (reactive below ωp)"),
    D("ionFrac", "Ionization fraction n_e/N", ionFrac, "–", "ANALYTIC_DERIVED", "> 1e-3: electron–ion collisions would be needed (not modelled).", ionFrac === null ? "–" : ionFrac > 1e-3 ? "Coulomb collisions missing" : "weakly ionized"),
    D("nc", "n_e / n_c", fe ? ne / criticalDensity(omega, epsBg) : null, "–", "ANALYTIC_DERIVED", "Relative to the collisionless critical density ε0 m ω² ε_bg/e². Reference only.", "–"),
  );
  // Composite description: built from separate criteria, never a single switch.
  if (!fe) {
    R.description = epsBg === 1 ? "Vacuum: no bound or free charge response." : "Neutral dielectric: bound-charge response only (ε_bg); no free electrons.";
  } else {
    const crit = R.descriptors.filter((x) => x.criterion).map((x) => `${x.criterion!.name}: ${x.criterion!.met === null ? "n/a" : x.criterion!.met ? "yes" : "no"}`);
    const resp = nu !== null && nu > omega ? "resistive (ν > ω)" : "inertial (ν < ω)";
    const ion = ionFrac !== null ? (ionFrac > 1e-3 ? "strongly ionized" : "weakly ionized") : "ionization fraction unknown";
    R.description = `Prescribed free electrons, ${ion}; EM response ${resp}. Collective criteria — ${crit.join("; ")}.`;
  }

  // ---- 5. lengths and times
  const L = (k: string, label: string, v: number | null, prov: Provenance, meaning: string, extra: Partial<Quantity> = {}) => q(k, label, v, "m", prov, meaning, extra);
  R.lengths.push(
    L("lam0", "Free-space wavelength λ₀", C / src.freqHz, "ANALYTIC_DERIVED", "c/f."),
    L("lamM", "Medium wavelength 2π/β", prop && prop.beta > 0 ? TAU / prop.beta : null, "ANALYTIC_DERIVED", "Wavelength in the medium.", { note: prop && prop.beta === 0 ? "β = 0 (evanescent)." : "" }),
    L("LE", "Amplitude attenuation length 1/α", prop?.LE ?? null, "ANALYTIC_DERIVED", "Field falls by e.", { note: prop && prop.alpha === 0 ? "α = 0: no attenuation in this model." : "" }),
    L("LI", "Intensity attenuation length 1/(2α)", prop?.LI ?? null, "ANALYTIC_DERIVED", "Power falls by e."),
    L("delta", "Good-conductor skin depth δ", skin.value, "ANALYTIC_DERIVED", "√(2/(ωμ0σ_DC)), only inside its domain.", { note: skin.reason }),
    L("lamD", "Debye length λ_D", lamD, TeProv, "√(ε0 k_B T_e/(n_e e²))."),
    L("mfp", "Mean free path λ_mfp", mfp, "EMPIRICAL_ESTIMATE", "k_B T/(√2 π d² p), hard sphere."),
    L("rL", "Electron Larmor radius v_th/|Ω_ce|", vth !== null && OmCe ? vth / OmCe : null, "ANALYTIC_DERIVED", "v_th = √(k_B T_e/m_e)."),
    L("Lgrad", "Field gradient length L_∇", Lgrad, "ANALYTIC_DERIVED", "|Ẽ|/|∇|Ẽ|| at the sample (central differences, h = 0.25 m)."),
    L("Lpath", "Path length L_path", pathM, "ANALYTIC_DERIVED", "Max source → sample distance."),
    L("Lregion", "Homogeneous region", spec.regionM, spec.regionM === null ? "UNAVAILABLE" : spec.regionM === Infinity ? "ILLUSTRATIVE" : "USER_PRESCRIBED", "Declared extent of the homogeneous medium.", {
      note: spec.regionM === null ? "Not declared." : "",
      text: spec.regionM === Infinity ? "unbounded (declared assumption)" : undefined,
    }),
  );
  const T = (k: string, label: string, v: number | null, prov: Provenance, meaning: string, extra: Partial<Quantity> = {}) => q(k, label, v, "s", prov, meaning, extra);
  R.times.push(
    T("Tc", "Carrier period 1/f", 1 / src.freqHz, "ANALYTIC_DERIVED", "One RF cycle."),
    T("tnu", "Collision time 1/ν", fe && nu ? 1 / nu : null, nuProv, "Mean time between momentum-transfer collisions."),
    T("Tp", "Plasma period 2π/ωp", fe ? TAU / wp : null, "ANALYTIC_DERIVED", "Collective oscillation period."),
    T("Tce", "Gyro-period 2π/|Ω_ce|", OmCe ? TAU / OmCe : null, "ANALYTIC_DERIVED", "Electron gyration period."),
    T("tm", "Momentum relaxation τ_m = 1/ν", fe && nu ? 1 / nu : null, nuProv, "Time to randomize electron momentum (sets the Drude response)."),
    T("teps", "Energy relaxation τ_ε ≤ 1/(δ_min ν) (conditional)", tauEpsUp, "ANALYTIC_DERIVED", `UPPER bound from elastic recoil alone (${BOUND_LABEL}): ν is the mobility-equivalent ν at T_g, not ν_DC(T_e). Distinct from τ_m.`, {
      note: tauEpsUp === null ? "Needs free electrons, ν and a gas composition." : `W5: ωτ_ε ≤ ${w5.value!.toPrecision(3)} → ${w5.status}`,
    }),
    T("ta", "Attachment time τ_a", null, "UNAVAILABLE", "Needs a qualified attachment rate (three-body O₂ at thermal energies). Not fabricated."),
    T("trec", "Recombination time", null, "UNAVAILABLE", "Needs ion densities and a recombination coefficient. Not fabricated."),
    T("tion", "Ionization time", null, "UNAVAILABLE", "Field-generated ionization is class C (not implemented)."),
    T("tgas", "Local gas heating time per kelvin (7/2)k N/p_abs", tGas, "ANALYTIC_DERIVED", "Neutral-gas heating if all local absorbed power stayed in the gas, with no conduction, convection or radiation. ESTIMATE on the prescribed field.", {
      note: tGas === null ? "Needs a gas and p_abs > 0." : "",
    }),
  );

  // ---- 6. prescribed-field validity
  const factors: ValidityFactor[] = [];
  const nIdx = prop?.n ?? null;
  const contrast = eps ? cabs(csub(eps, cx(1))) : null;
  const refl = nIdx ? cabs(cdiv(csub(nIdx, cx(1)), cadd(nIdx, cx(1)))) : null;
  factors.push({ key: "contrast", label: "Dielectric contrast |ε − 1|", value: contrast, level: levelOf(contrast), note: refl !== null ? `normal-incidence reflection |r| = ${refl.toPrecision(3)}` : "" });
  const phase = nIdx ? Math.abs(nIdx.re - 1) * k0 * pathM : null;
  factors.push({ key: "phase", label: "Accumulated phase |n′ − 1| k₀ L_path", value: phase, level: levelOf(phase), note: "rad over the path; a uniform k rescale leaves R1B q classes unchanged but not absolute phase" });
  const aL = prop ? prop.alpha * pathM : null;
  factors.push({ key: "atten", label: "Attenuation α L_path", value: aL, level: levelOf(aL), note: prop?.kind ?? "" });
  const loading = sigma ? cabs(sigma) / (omega * EPS0) : null;
  factors.push({ key: "loading", label: "Conductive loading |σ|/(ωε0)", value: loading, level: levelOf(loading), note: "free-carrier current relative to displacement current; sources see a loaded medium" });
  factors.push({ key: "mag", label: "Magnetized validity |Ω_ce|/|ω − jν|", value: magRatio, level: !fe ? "not applicable" : magRatio === null ? "not evaluable" : magRatio < 0.01 ? "adequate" : magRatio < 0.1 ? "marginal" : "requires self-consistent field solution", note: rlp ? `R = ${rlp.R.re.toPrecision(4)}${fmtIm(rlp.R.im)}, L = ${rlp.L.re.toPrecision(4)}${fmtIm(rlp.L.im)}, P = ${rlp.P.re.toPrecision(4)}${fmtIm(rlp.P.im)} (validity assessment only)` : spec.B0 ? "no free electrons" : "B₀ not declared" });
  const isVacuum = !fe && !gas && epsBg === 1;
  const inhom = spec.regionM !== null && spec.regionM < pathM;
  factors.push({
    key: "inhom",
    label: "Inhomogeneity (region vs path)",
    value: spec.regionM !== null && Number.isFinite(spec.regionM) && pathM > 0 ? spec.regionM / pathM : null,
    level: isVacuum ? "not applicable" : spec.regionM === null ? "not evaluable" : inhom ? "marginal" : "adequate",
    note: isVacuum ? "no medium" : spec.regionM === null ? "region not declared: homogeneity over the path is unknown" : spec.regionM === Infinity ? "declared unbounded homogeneous medium (illustrative assumption)" : inhom ? "medium boundary lies inside the path: interface not modelled" : "region covers the path",
  });
  factors.push({ key: "boundary", label: "Boundary / material (L-B)", value: null, level: "not modelled", note: "No boundary conditions enter the field. Structural omission in every CC-R2 phase so far." });
  factors.push({ key: "backreaction", label: "Field back-reaction", value: null, level: "not modelled", note: "The medium never modifies the field. Structural omission in every CC-R2 phase so far." });
  const order: Level[] = ["adequate", "marginal", "requires self-consistent field solution"];
  let worst = 0;
  for (const f of factors) {
    const i = order.indexOf(f.level);
    if (i > worst) worst = i;
  }
  const adequacy: Adequacy = worst === 0 ? "ADEQUATE" : worst === 1 ? "MARGINAL" : REQUIRES;
  const missing = factors.filter((f) => f.level === "not evaluable").map((f) => f.label);
  const completeness: Completeness = missing.length ? INSUFFICIENT : "COMPLETE";
  const fieldVerdict: FieldVerdict = adequacy === REQUIRES ? REQUIRES : completeness === INSUFFICIENT ? INSUFFICIENT : adequacy;
  const mediumFieldNeed: MediumFieldNeed = adequacy === REQUIRES ? "INDICATED" : completeness === INSUFFICIENT ? "UNDETERMINED" : "NOT INDICATED";
  const scopeOmissions = factors.filter((f) => f.level === "not modelled").map((f) => f.label);

  const cNotes: string[] = ["Constant-ν model: the energy dependence of ν is not modelled and its error is not quantified."];
  let cv = "VALID" as ConstitutiveVerdict;
  const warn = (s: string) => {
    cNotes.push(s);
    if (cv === "VALID") cv = "VALID WITH WARNINGS";
  };
  const outside = (s: string) => {
    cNotes.push(s);
    cv = "OUTSIDE MODEL DOMAIN";
  };
  if (!eps) outside("ω ≤ 0: ε is not defined.");
  if (magRatio !== null) {
    if (magRatio >= 0.1) outside(`Magnetized (|Ω|/|ω − jν| = ${magRatio.toPrecision(3)}): scalar Drude invalid; tensor values are a diagnostic only.`);
    else if (magRatio >= 0.01) warn(`Weakly magnetized (|Ω|/|ω − jν| = ${magRatio.toPrecision(3)}).`);
  }
  if (ionFrac !== null && ionFrac > 1e-3) warn("Ionization fraction > 1e-3: electron–ion collisions not included.");
  if (lamD !== null && debyeL > 0) {
    if (lamD / debyeL >= 1) outside("λ_D ≥ L: no quasi-neutral bulk; sheath physics dominates.");
    else if (lamD / debyeL >= 0.1) warn("λ_D/L ≥ 0.1: screening incomplete.");
  }
  if (fe && vth !== null && prop) {
    const keff = Math.max(cabs(prop.k), Lgrad ? 1 / Lgrad : 0, debyeL > 0 ? 1 / debyeL : 0);
    const w1 = (keff * vth) / Math.hypot(omega, nu ?? 0);
    if (w1 >= 0.1) warn(`W1 thermal correction k·v_th/|ω − jν| = ${w1.toPrecision(3)}.`);
  }
  if (fe && mfp !== null && Lgrad !== null && mfp / Lgrad >= 0.1) warn("W2 λ_mfp/L_∇ ≥ 0.1: nonlocal transport.");
  if (fe) {
    if (dTe === null) cNotes.push("W4 field heating: NOT EVALUABLE here (needs a field, ν and a gas composition).");
    else if (Tg !== null && dTe0 !== null && dTe0 < 0.1 * Tg) cNotes.push(`W4 field heating negligible under the constant-ν model (conditional): T_e − T_g ≤ ${dTe.toPrecision(3)} K (ω-free form ${dTe0.toPrecision(3)} K), elastic-only loss.`);
    else warn(`W4 field heating not excluded: ${BOUND_LABEL} T_e − T_g ≤ ${dTe.toPrecision(3)} K (ω-free form ${dTe0 === null ? "—" : dTe0.toPrecision(3)} K); the T_e = T_g and constant-ν assumptions are unverified here.`);
    cNotes.push(tauEpsUp === null ? "W5 energy relaxation: NOT EVALUABLE." : `W5 energy relaxation (${BOUND_LABEL}): ωτ_ε ≤ ${w5.value!.toPrecision(3)} → ${w5.status}.`);
  }
  if (fe && nuProv === "ILLUSTRATIVE") warn("ν from the provisional patent scaling (heated electrons) while T_e = T_g is assumed.");

  const statement =
    fieldVerdict === INSUFFICIENT
      ? `The evaluated factors are ${adequacy}, but the assessment is incomplete (${missing.join("; ")}): INSUFFICIENT INFORMATION to call the prescribed field adequate.`
      : fieldVerdict === REQUIRES
      ? `The constitutive calculation is ${cv === "OUTSIDE MODEL DOMAIN" ? "outside its domain" : "evaluable"}, but the vacuum field is NOT a valid prescribed input here: ${REQUIRES}.`
      : fieldVerdict === "MARGINAL"
        ? "The vacuum field is a marginal prescribed input: corrections of order 10–100 % are possible."
        : "The vacuum field is an adequate prescribed input for the evaluated factors. Boundary and back-reaction are absent regardless.";
  R.validity = { factors, field: fieldVerdict, adequacy, completeness, missing, scopeOmissions, mediumFieldNeed, constitutive: cv, constitutiveNotes: cNotes, statement };
  if (excluded) warnings.push(`Sample is ${minDist.toFixed(2)} m from a live source (inside the ${MEDIUM_HALO} m halo): local quantities are not evaluated.`);
  return R;
}

function fe0(ne: number) {
  return ne > 0;
}

function fmtIm(v: number) {
  return `${v < 0 ? " − " : " + "}${Math.abs(v).toPrecision(3)}j`;
}

/** Engineering display: value with SI-ish exponent. */
export function fmtQ(v: number | null, digits = 3): string {
  if (v === null || !Number.isFinite(v)) return "—";
  if (v === 0) return "0";
  // Near unity (ε, n): show the deviation, which is the physically relevant part.
  if (v !== 1 && Math.abs(v - 1) < 1e-2) return `1 ${v > 1 ? "+" : "−"} ${Math.abs(v - 1).toExponential(digits - 1)}`;
  const a = Math.abs(v);
  if (a >= 1e-3 && a < 1e5) return v.toPrecision(digits).replace(/\.?0+$/, (m) => (m.includes(".") ? "" : m));
  return v.toExponential(digits - 1);
}

export type SampleId = "ring" | "halo" | "outside";
export const SAMPLE_LABEL: Record<SampleId, string> = {
  ring: "ring interior, 0.7R along e₁",
  halo: "halo edge, 7.01 m radially outward of source 1",
  outside: "outside the ring, R + 30 m along e₁",
};

/** Sample points relative to the formation axes. Pure geometry. */
export function mediumSamplePoint(id: SampleId, axes: { origin: Vec; e1: Vec }, radius: number, dipoles: Dipole[]): Sample {
  const o = axes.origin;
  const along = (s: number): Vec => ({ x: o.x + axes.e1.x * s, y: o.y + axes.e1.y * s, z: o.z + axes.e1.z * s });
  if (id === "halo") {
    const d = dipoles.find(live) ?? dipoles[0];
    if (d) {
      let rx = d.x - o.x;
      let ry = d.y - o.y;
      let rz = d.z - o.z;
      const l = Math.hypot(rx, ry, rz) || 1;
      rx /= l;
      ry /= l;
      rz /= l;
      const s = MEDIUM_HALO + 0.01;
      return { label: SAMPLE_LABEL.halo, p: { x: d.x + rx * s, y: d.y + ry * s, z: d.z + rz * s }, origin: o };
    }
  }
  if (id === "outside") return { label: SAMPLE_LABEL.outside, p: along(radius + 30), origin: o };
  return { label: SAMPLE_LABEL.ring, p: along(0.7 * radius), origin: o };
}
