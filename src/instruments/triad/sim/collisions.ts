/**
 * TRIAD CC-R2-B: microscopic-to-macroscopic collision diagnostics (domain L-M). Read-only and pure.
 *
 * Averages momentum-transfer cross sections over a DECLARED electron energy distribution (EEDF) to get
 * collision frequencies and the AC conductivity. It never solves for the EEDF: a Maxwellian is a
 * declared reference, and an external EEDF is someone else's calculation. No cross-section data are
 * bundled (LXCat does not authorize third-party redistribution); tables are supplied by the caller.
 *
 * Conventions (two-term, isotropic EEDF; Hagelaar & Pitchford, PSST 14, 722, 2005):
 *   ε in eV; f(ε) in eV^-3/2, normalized ∫ f(ε) ε^{1/2} dε = 1; v(ε) = √(2eε/m).
 *   ν(ε) = N Σ_s x_s σ_m,s(ε) v(ε)                                     (momentum-transfer frequency)
 *   rate average           ⟨ν⟩      = ∫ ν(ε) f(ε) ε^{1/2} dε            (= N⟨σ_m v⟩)
 *   DC (mobility) average  1/ν_DC   = −(2/3) ∫ ε^{3/2}/ν(ε) df/dε dε     (σ_DC = n e²/(m ν_DC))
 *   AC conductivity        σ(ω)     = −(2/3)(n e²/m) ∫ ε^{3/2}/(ν(ε) + jω) df/dε dε
 * For constant ν all three reduce exactly to Drude. They differ when ν depends on energy: ⟨ν⟩ is not
 * the frequency that belongs in the Drude formula.
 */

import { KB, ME, QE } from "./phys.ts";

export const AMU = 1.66053906660e-27;

/** Standard atomic weights (g/mol), IUPAC. */
export const MOLAR_MASS: Record<string, number> = { N2: 28.0134, O2: 31.9988, Ar: 39.948, CO2: 44.0095, H2O: 18.0153 };

export type ProcessKind = "elastic" | "effective" | "rotational" | "vibrational" | "electronic" | "attachment" | "ionization";

export type CrossSectionTable = {
  species: string;
  kind: ProcessKind;
  /** Energies in eV, strictly increasing. */
  e: number[];
  /** Cross sections in m². */
  s: number[];
  source: string;
};

/** A momentum-transfer mixture: one table per species, all of one kind (never mix elastic with effective). */
export type Mixture = { components: { x: number; table: CrossSectionTable }[] };

export type EEDFClass = "thermal-maxwellian" | "prescribed-Te-maxwellian" | "external" | "unsolved-nonequilibrium";

export type EEDF =
  | { cls: "thermal-maxwellian" | "prescribed-Te-maxwellian"; TeK: number }
  | { cls: "external"; e: number[]; f: number[]; source: string }
  | { cls: "unsolved-nonequilibrium"; reason: string };

export const EEDF_LABEL: Record<EEDFClass, string> = {
  "thermal-maxwellian": "Thermal Maxwellian reference (T_e = T_gas)",
  "prescribed-Te-maxwellian": "Maxwellian at a prescribed T_e (declared, not solved)",
  external: "Externally calculated EEDF (imported; not computed by TRIAD)",
  "unsolved-nonequilibrium": "Non-equilibrium EEDF not solved by TRIAD (no average available)",
};

export function speed(eV: number) {
  return Math.sqrt((2 * QE * eV) / ME);
}

/** Linear interpolation inside the table range; null outside (no extrapolation). */
export function interp(t: { e: number[]; s: number[] }, eV: number): number | null {
  const { e, s } = t;
  if (!(eV >= e[0] && eV <= e[e.length - 1])) return null;
  let lo = 0;
  let hi = e.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (e[m] <= eV) lo = m;
    else hi = m;
  }
  const u = e[hi] === e[lo] ? 0 : (eV - e[lo]) / (e[hi] - e[lo]);
  return s[lo] + u * (s[hi] - s[lo]);
}

export function validateMixture(m: Mixture): string[] {
  const errs: string[] = [];
  const kinds = new Set(m.components.map((c) => c.table.kind));
  if ([...kinds].some((k) => k !== "elastic" && k !== "effective")) errs.push("Momentum-transfer mixture accepts only elastic or effective tables.");
  if (kinds.size > 1) errs.push("Mixture mixes elastic and effective momentum-transfer tables (would double-count inelastic momentum loss).");
  const xs = m.components.reduce((a, c) => a + c.x, 0);
  if (Math.abs(xs - 1) > 1e-6) errs.push(`Mole fractions sum to ${xs}, not 1.`);
  for (const c of m.components) {
    const { e, s } = c.table;
    if (e.length < 2 || e.length !== s.length) errs.push(`${c.table.species}: table length mismatch.`);
    for (let i = 1; i < e.length; i++) if (!(e[i] > e[i - 1])) errs.push(`${c.table.species}: energies not increasing at ${i}.`);
    if (s.some((v) => !(v >= 0))) errs.push(`${c.table.species}: negative or non-finite cross section.`);
  }
  return errs;
}

/** ν(ε)/N in m³/s, or null where any component is outside its table. */
export function nuPerN(m: Mixture, eV: number): number | null {
  let acc = 0;
  for (const c of m.components) {
    const s = interp(c.table, eV);
    if (s === null) return null;
    acc += c.x * s;
  }
  return acc * speed(eV);
}

export type Averages = {
  eedf: EEDFClass;
  /** null when the EEDF is unsolved or the coverage is insufficient. */
  nuRate: number | null;
  nuDC: number | null;
  /**
   * Energy-relaxation collision average ν_ε = ∫ ν_m ε^{3/2} f dε / ∫ ε^{3/2} f dε (elastic energy-loss weighting,
   * two-term theory). For a Maxwellian EEDF, ν_DC is the HARMONIC mean and ν_ε the ARITHMETIC mean of ν_m
   * under the same weight ε^{3/2} f, so ν_ε ≥ ν_DC for any σ_m(ε) (AM ≥ HM). Not true in general for
   * non-Maxwellian EEDFs, whose two weights differ.
   */
  nuEps: number | null;
  /** σ(ω)/(n e²/m) = 1/(ν_AC + jω) form, as a complex number (s). */
  kAC: { re: number; im: number } | null;
  /** Fraction of electrons (∫ f √ε) at energies outside every table's range. */
  outside: number;
  mean: number | null;
  notes: string[];
};

function maxwellian(TeK: number) {
  const kT = (KB * TeK) / QE; // eV
  const c = 2 / Math.sqrt(Math.PI) / Math.pow(kT, 1.5);
  return { kT, f: (e: number) => c * Math.exp(-e / kT), df: (e: number) => (-c / kT) * Math.exp(-e / kT) };
}

/**
 * EEDF averages on a fine grid (uniform in √ε, trapezoid). Electrons outside the tables' common range are
 * excluded from the integrals and reported in `outside`; if more than 1e-3 of the electrons fall outside,
 * the averages are withheld (null) rather than extrapolated.
 */
export function eedfAverages(m: Mixture, N: number, eedf: EEDF, omega = 0, n = 4000): Averages {
  const notes: string[] = [];
  const errs = validateMixture(m);
  if (errs.length) return { eedf: eedf.cls, nuRate: null, nuDC: null, nuEps: null, kAC: null, outside: 1, mean: null, notes: errs };
  if (eedf.cls === "unsolved-nonequilibrium") return { eedf: eedf.cls, nuRate: null, nuDC: null, nuEps: null, kAC: null, outside: 1, mean: null, notes: [eedf.reason] };
  let f: (e: number) => number;
  let df: (e: number) => number;
  let eMax: number;
  if (eedf.cls === "external") {
    const t = { e: eedf.e, s: eedf.f };
    f = (e) => interp(t, e) ?? 0;
    df = (e) => {
      const h = Math.max(1e-6, e * 1e-3);
      return (f(e + h) - f(Math.max(0, e - h))) / (e + h - Math.max(0, e - h));
    };
    eMax = eedf.e[eedf.e.length - 1];
    notes.push(`External EEDF: ${eedf.source}. Not computed by TRIAD.`);
  } else {
    const mw = maxwellian(eedf.TeK);
    f = mw.f;
    df = mw.df;
    eMax = 40 * mw.kT;
    if (eedf.cls === "prescribed-Te-maxwellian") notes.push("Maxwellian at a declared T_e: not a solved non-equilibrium distribution.");
  }
  const lo = Math.max(...m.components.map((c) => c.table.e[0]));
  const hi = Math.min(...m.components.map((c) => c.table.e[c.table.e.length - 1]));
  let norm = 0;
  let inside = 0;
  let rate = 0;
  let dc = 0;
  let acRe = 0;
  let acIm = 0;
  let mean = 0;
  let epsW = 0;
  let epsNu = 0;
  const umax = Math.sqrt(eMax);
  const du = umax / n;
  for (let i = 0; i <= n; i++) {
    const u = i * du;
    const e = u * u;
    const w = (i === 0 || i === n ? 0.5 : 1) * du * 2 * u; // dε = 2u du
    const fe = f(e);
    const se = Math.sqrt(e);
    norm += fe * se * w;
    mean += fe * se * e * w;
    if (e < lo || e > hi) continue;
    const nu = (nuPerN(m, e) ?? NaN) * N;
    if (!Number.isFinite(nu)) continue;
    inside += fe * se * w;
    rate += nu * fe * se * w;
    epsW += fe * e * se * w;
    epsNu += nu * fe * e * se * w;
    const g = -(2 / 3) * Math.pow(e, 1.5) * df(e) * w;
    if (nu > 0) dc += g / nu;
    const den = nu * nu + omega * omega;
    if (den > 0) {
      acRe += (g * nu) / den;
      acIm += (-g * omega) / den;
    }
  }
  const outside = Math.max(0, 1 - inside / norm);
  if (Math.abs(norm - 1) > 1e-3) notes.push(`EEDF normalization ∫f√ε = ${norm.toFixed(5)} (expected 1).`);
  if (outside > 1e-3) {
    notes.push(`${(outside * 100).toFixed(2)} % of electrons lie outside the tables (${lo}–${hi} eV): averages withheld, not extrapolated.`);
    return { eedf: eedf.cls, nuRate: null, nuDC: null, nuEps: null, kAC: null, outside, mean: mean / norm, notes };
  }
  return { eedf: eedf.cls, nuRate: rate / norm, nuDC: dc > 0 ? 1 / dc : null, nuEps: epsW > 0 ? epsNu / epsW : null, kAC: { re: acRe, im: acIm }, outside, mean: mean / norm, notes };
}

// ---------------------------------------------------------------- analytic reference cross sections (not data)
/** σ ∝ 1/v: constant ν0 at density N. Every average must return ν0 exactly. */
export function constantNuTable(nu0: number, N: number, eMin = 1e-6, eMax = 50, n = 6000): CrossSectionTable {
  const e: number[] = [];
  const s: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = eMin * Math.pow(eMax / eMin, i / (n - 1));
    e.push(x);
    s.push(nu0 / (N * speed(x)));
  }
  return { species: "analytic", kind: "effective", e, s, source: "analytic σ = ν0/(N v) (constant collision frequency)" };
}

/** Constant (hard-sphere) cross section. Maxwellian: ν_DC/⟨ν⟩ = 3π/8 exactly. */
export function constantSigmaTable(sigma: number, eMin = 0, eMax = 50): CrossSectionTable {
  return { species: "analytic", kind: "effective", e: [eMin, eMax], s: [sigma, sigma], source: "analytic constant σ (hard sphere)" };
}

/** Maxwellian mean speed √(8kT/πm). */
export function meanSpeed(TeK: number) {
  return Math.sqrt((8 * KB * TeK) / (Math.PI * ME));
}

/** Constant σ that would reproduce a measured zero-field N·μ at gas temperature T (model-dependent inversion). */
export function impliedConstantSigma(nMu: number, TK: number): number {
  // ν_DC = e N/(m Nμ) = (3π/8) N σ ⟨v⟩  →  σ = e/(m Nμ (3π/8) ⟨v⟩)
  return QE / (ME * nMu * ((3 * Math.PI) / 8) * meanSpeed(TK));
}

// ---------------------------------------------------------------- energy-loss and relaxation bounds
/**
 * Elastic recoil energy-loss fraction 2m/M. Inelastic channels (rotation, vibration) only ADD loss for
 * T_e > T_gas, so the smallest 2m/M among the constituents is a strict LOWER bound on the true fraction δ.
 */
export function deltaElasticMin(species: string[]): { delta: number; species: string } {
  let best = { delta: Infinity, species: "" };
  for (const sp of species) {
    const M = MOLAR_MASS[sp];
    if (!M) continue;
    const d = (2 * ME) / (M * AMU);
    if (d < best.delta) best = { delta: d, species: sp };
  }
  return best;
}

/**
 * CONDITIONAL BOUND CONVENTION (CC-R2-C1 reconciliation of CC-R2-B).
 *
 * The ν entering these bounds is the MOBILITY-EQUIVALENT ν_DC measured at the GAS temperature. The energy
 * balance needs ν_DC and the energy-relaxation average ν_ε at the ELECTRON temperature. What is established:
 *  - Maxwellian EEDF at T_e, elastic + inelastic loss: energy loss ≥ δ_min ν_ε (3/2) k (T_e − T_g) and
 *    ν_ε ≥ ν_DC (AM ≥ HM, see Averages.nuEps), so loss ≥ δ_min ν_DC(T_e) (3/2) k ΔT.
 *  - Absorbed power per electron ≤ e² E_rms² / (m ν_DC(T_e)) at any ω, because ν/(ν² + ω²) ≤ 1/ν.
 *  Hence ΔT_e ≤ e² E_rms² / ((3/2) k m δ_min ν_DC(T_e)²)  and  τ_ε ≤ 1/(δ_min ν_DC(T_e))  — RIGOROUS for a
 *  Maxwellian EEDF at T_e, but only with ν_DC at T_e, which is not measured.
 * What is NOT established: ν_DC(T_e) ≥ ν_DC(T_g) (needs σ_m(ε), not retrieved), that the heated EEDF is
 * Maxwellian, and the ω-dependent constant-ν form below. Every bound computed from the measured ν is
 * therefore a CONDITIONAL CONSTANT-ν MODEL BOUND.
 */
export const BOUND_LABEL = "conditional constant-ν model bound";

/** τ_ε ≤ 1/(δ_min ν). Conditional constant-ν model bound on the electron energy relaxation time (see BOUND_LABEL). */
export function tauEnergyUpper(nu: number, deltaMin: number): number | null {
  return nu > 0 && deltaMin > 0 ? 1 / (deltaMin * nu) : null;
}

/**
 * Steady electron heating (Raizer energy balance, constant ν): (3/2) k (T_e − T) = e² E_rms² / (m δ (ω² + ν²)).
 * With δ ≥ δ_min this is an upper bound on T_e − T UNDER THE CONSTANT-ν MODEL (conditional; see BOUND_LABEL).
 */
export function heatingUpper(eRms: number, nu: number, omega: number, deltaMin: number): number | null {
  if (!(eRms >= 0) || !(nu > 0) || !(deltaMin > 0)) return null;
  const e = (QE * QE * eRms * eRms) / (ME * deltaMin * (omega * omega + nu * nu));
  return e / (1.5 * KB);
}

/**
 * ω-free heating bound ΔT_e ≤ e² E_rms² / ((3/2) k m δ_min ν²). Rigorous for a Maxwellian EEDF at T_e when ν is
 * ν_DC(T_e); conditional when ν is the gas-temperature measurement (see BOUND_LABEL).
 */
export function heatingUpperOmegaFree(eRms: number, nu: number, deltaMin: number): number | null {
  return heatingUpper(eRms, nu, 0, deltaMin);
}

/**
 * W5 from an upper bound on τ_ε. ωτ_ε ≪ 1 means the electron energy follows the instantaneous field.
 * Only that side can be concluded from an upper bound; otherwise the regime is undetermined.
 */
export function w5Status(omega: number, tauUpper: number | null): { status: "instantaneous (quasi-static heating)" | "undetermined (bound insufficient)" | "not evaluable"; value: number | null } {
  if (tauUpper === null) return { status: "not evaluable", value: null };
  const x = omega * tauUpper;
  return { status: x < 0.1 ? "instantaneous (quasi-static heating)" : "undetermined (bound insufficient)", value: x };
}

/** Local gas heating time per kelvin with no transport and all absorbed power into the gas: (7/2) k N / p_abs. */
export function gasHeatingTimePerK(N: number, pAbs: number): number | null {
  return pAbs > 0 ? (3.5 * KB * N) / pAbs : null;
}

// ---------------------------------------------------------------- LXCat text parsing (user-supplied files)
/**
 * Parses the LXCat text format (blocks: KIND line, target line, parameter line, header lines,
 * COLUMNS:, a ----- line, rows, a ----- line). Returns tables with their header comments. Nothing is
 * bundled; the caller supplies a file it downloaded itself.
 */
export function parseLxcat(text: string): (CrossSectionTable & { header: string[] })[] {
  const lines = text.split(/\r?\n/);
  const out: (CrossSectionTable & { header: string[] })[] = [];
  const KIND: Record<string, ProcessKind> = { ELASTIC: "elastic", EFFECTIVE: "effective", EXCITATION: "electronic", IONIZATION: "ionization", ATTACHMENT: "attachment" };
  for (let i = 0; i < lines.length; i++) {
    const k = lines[i].trim().toUpperCase();
    if (!(k in KIND)) continue;
    const target = (lines[i + 1] ?? "").trim().split(/\s|->|<->/)[0];
    const header: string[] = [];
    let j = i + 2;
    while (j < lines.length && !/^-{5,}/.test(lines[j].trim())) header.push(lines[j++]);
    j++;
    const e: number[] = [];
    const s: number[] = [];
    while (j < lines.length && !/^-{5,}/.test(lines[j].trim())) {
      const p = lines[j].trim().split(/\s+/).map(Number);
      if (p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])) {
        e.push(p[0]);
        s.push(p[1]);
      }
      j++;
    }
    let kind = KIND[k];
    const proc = header.join(" ").toLowerCase();
    if (kind === "electronic" && /rot/.test(proc)) kind = "rotational";
    else if (kind === "electronic" && /vib|\bv\s*=|\(v/.test(proc)) kind = "vibrational";
    const src = header.find((h) => /^PROCESS:/i.test(h.trim())) ?? "";
    out.push({ species: target, kind, e, s, source: src.trim(), header });
    i = j;
  }
  return out;
}
