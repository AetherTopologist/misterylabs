/**
 * CC-R2-C2 The Boundary — plane-wave propagation across planar interfaces and layered continua.
 *
 * SEPARATE MODULE. Imports only physical constants from fields.ts. The default engine field kernel is not touched.
 * No material motion, no finite (non-planar) region, no ionization kinetics, no back-reaction.
 *
 * ---------------------------------------------------------------- conventions
 * - Time dependence exp(+jωt); peak phasors (E_rms = |Ẽ|/√2). A plane wave is ∝ exp(−j k·r).
 * - Geometry: planar interfaces normal to ẑ; z increases INTO the stack. Ambient (incidence) medium 0 fills z < 0,
 *   layers j = 1 … N occupy [z_j, z_j + d_j], the substrate fills z > z_N + d_N. Plane of incidence x–z.
 * - Media: ε = ε0 ε_r with ε_r = ε′ − jε″ (passive: ε″ ≥ 0), μ = μ0 μ_r with μ_r REAL > 0 (no magnetic loss).
 *   The ambient must be lossless with ε_r > 0 (incidence from a lossy medium is a separate qualification problem:
 *   the incident "power" is then not uniquely defined, so it is refused here). The substrate may be a PEC.
 * - Conserved tangential wavevector k_x = k_0 n_0 sin θ (real: θ is the real incidence angle in the lossless
 *   ambient). Normal component in medium j: k_zj = √(k_j² − k_x²) on the PASSIVE OUTGOING branch Im k_zj ≤ 0
 *   (the downward wave e^{−j k_z z} decays or is bounded into +z), with Re k_zj ≥ 0 when Im k_zj = 0.
 *   Lossless evanescent: k_z = −j κ, κ > 0. Lossless ε < 0: always evanescent.
 *
 * ---------------------------------------------------------------- polarization bases and amplitudes
 * TE (s): Ẽ = ŷ E_y. From ∇×Ẽ = −jωμH̃:  H̃ = (k × Ẽ)/(ωμ) ⇒ H_x = −(k_z/ωμ) E_y, H_z = (k_x/ωμ) E_y.
 * TM (p): H̃ = ŷ H_y. From ∇×H̃ = jωεẼ:  Ẽ = −(k × H̃)/(ωε) ⇒ E_x = (k_z/ωε) H_y, E_z = −(k_x/ωε) H_y.
 * In every medium the field is a forward (+z, e^{−jk_z z}) and a backward (−z, e^{+jk_z z}) wave.
 * The solver's primary amplitude is the TANGENTIAL ELECTRIC field V (E_y for TE, E_x for TM). The tangential
 * magnetic field I is defined so that S_z = ½ Re(V I*):  I = −H_x (TE), I = H_y (TM).
 * Normal wave admittance Y = I/V of a forward wave:  Y_TE = k_z/(ωμ),  Y_TM = ωε/k_z  (impedance Z = 1/Y;
 * Z_TM = k_z/(ωε) is used for TM so that k_z = 0 stays finite). A backward wave has I = −Y V.
 *
 * ---------------------------------------------------------------- single interface (derivation)
 * Continuity of tangential Ẽ and H̃ at z = 0 (no free surface current) gives, in the tangential-E basis,
 *   V:  1 + Γ = τ        I:  Y_1 (1 − Γ) = Y_2 τ
 *   ⇒  Γ = (Y_1 − Y_2)/(Y_1 + Y_2) = (Z_2 − Z_1)/(Z_2 + Z_1),   τ = 1 + Γ = 2Y_1/(Y_1 + Y_2).
 * In this basis t = 1 + r holds for BOTH polarizations because V itself is continuous. Other bases:
 *   TE, E_y amplitude:          r_TE = Γ, t_TE = τ (E_y IS the tangential field).
 *   TM, H_y amplitude:          r_H = −Γ, t_H = τ Z_1/Z_2 = 1 − Γ = 1 + r_H (H_y is tangential and continuous).
 *   TM, field-vector amplitude e = η h with Ẽ = η (H̃ × k̂), η = k/(ωε) (Born & Wolf-type):
 *                               r_E = r_H, t_E = (η_2/η_1) t_H = (η_2/η_1)(1 + r_E)  ≠ 1 + r_E in general.
 * So "t = 1 + r" is a property of the tangential-field bases only.
 *
 * ---------------------------------------------------------------- layered stack (numerically stable)
 * Reflection-coefficient (Airy / Redheffer) recursion from the substrate upward, never a raw transfer matrix:
 *   r_{j,j+1}   single-interface Γ seen from medium j,
 *   Γ_top,j+1   = Γ_bot,j+1 · e^{−2j k_z,j+1 d_j+1}           (|e^{…}| ≤ 1 on the passive branch: no overflow),
 *   Γ_bot,j     = (r_{j,j+1} + Γ_top,j+1)/(1 + r_{j,j+1} Γ_top,j+1).
 * Amplitudes are referenced so every exponential used is bounded by 1: in layer j the forward wave a_j is
 * referenced to the TOP of the layer and the backward wave b_j to the BOTTOM:
 *   V_j(z) = a_j e^{−jk_z (z − z_top)} + b_j e^{+jk_z (z − z_bot)},   b_j = Γ_bot,j a_j e^{−jk_z d_j},
 *   a_{j+1} = (1 + r_{j,j+1}) a_j e^{−jk_z d_j} / (1 + r_{j,j+1} Γ_top,j+1).
 * log|a_j| is accumulated separately so transmittances below the double-precision range are still reported
 * (log10 T) instead of silently underflowing.
 *
 * ---------------------------------------------------------------- energy
 * ⟨S_z⟩ = ½ Re(V I*) (per unit area, exact for the plane wave), p_abs = ½ ω ε0 ε″ |Ẽ|² (W/m³).
 * R = |Γ_0|² (lossless ambient), T = ⟨S_z⟩ in the substrate / incident ⟨S_z⟩, A_j = ∫ p_abs dz over layer j.
 * The solver computes A_j by QUADRATURE of p_abs (layerAbsorption), independently of R, T and of the flux
 * difference S_z(top) − S_z(bottom); closure R + T + ΣA_j = 1 is therefore a check, not a definition.
 *
 * ---------------------------------------------------------------- boundary conditions
 * Declared: free surface charge σ_f = 0 and free surface current K_f = 0 at every dielectric interface, so
 * tangential Ẽ, tangential H̃, normal D̃ = εẼ and normal B̃ = μH̃ are continuous. At a PEC substrate tangential Ẽ = 0,
 * and the induced σ_f = n̂·D̃, K_f = n̂ × H̃ (n̂ = −ẑ, out of the conductor) are REPORTED, not assumed zero.
 */
import { C, EPS0, MU0 } from "./fields";

export type Cx = { re: number; im: number };
const cx = (re: number, im = 0): Cx => ({ re, im });
const add = (a: Cx, b: Cx): Cx => ({ re: a.re + b.re, im: a.im + b.im });
const sub = (a: Cx, b: Cx): Cx => ({ re: a.re - b.re, im: a.im - b.im });
const mul = (a: Cx, b: Cx): Cx => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const scl = (a: Cx, s: number): Cx => ({ re: a.re * s, im: a.im * s });
const conj = (a: Cx): Cx => ({ re: a.re, im: -a.im });
const abs2 = (a: Cx) => a.re * a.re + a.im * a.im;
function div(a: Cx, b: Cx): Cx {
  // Smith's algorithm (no premature overflow)
  if (Math.abs(b.re) >= Math.abs(b.im)) {
    const r = b.im / b.re;
    const d = b.re + b.im * r;
    return { re: (a.re + a.im * r) / d, im: (a.im - a.re * r) / d };
  }
  const r = b.re / b.im;
  const d = b.re * r + b.im;
  return { re: (a.re * r + a.im) / d, im: (a.im * r - a.re) / d };
}
function csqrt(a: Cx): Cx {
  const m = Math.hypot(a.re, a.im);
  if (m === 0) return cx(0, 0);
  const re = Math.sqrt((m + a.re) / 2);
  const im = Math.sqrt(Math.max(0, (m - a.re) / 2));
  return { re, im: a.im < 0 ? -im : im };
}
/** e^{−j z} for complex z (bounded by 1 when Im z ≤ 0 … callers only use it on the passive branch). */
function expmj(z: Cx): Cx {
  const m = Math.exp(z.im);
  return { re: m * Math.cos(z.re), im: -m * Math.sin(z.re) };
}
export const C_ = { cx, add, sub, mul, div, conj, abs2, csqrt, scl, expmj };

export type Pol = "TE" | "TM";
export type PlanarMedium = { kind?: "dielectric"; label?: string; epsR: Cx; muR: number } | { kind: "pec"; label?: string };
export type PlanarLayer = { medium: PlanarMedium & { kind?: "dielectric" }; d: number };
export type Stack = { ambient: PlanarMedium; layers: PlanarLayer[]; substrate: PlanarMedium };
export type Incidence = { freqHz: number; thetaRad: number; pol: Pol; /** peak |Ẽ_inc| (V/m), default 1 */ e0?: number };

const isPec = (m: PlanarMedium): m is { kind: "pec"; label?: string } => (m as { kind?: string }).kind === "pec";

/**
 * Passive outgoing branch: Im k_z ≤ 0, Re k_z ≥ 0 when Im k_z = 0. With `ambient` = (k_a², k_a cos θ) the radicand
 * is formed as (k² − k_a²) + (k_a cos θ)², which avoids the cancellation of k² − k_x² at grazing incidence.
 */
export function kzPassive(k2: Cx, kx: number, ambient?: { ka2: number; kza: number }): Cx {
  const rad = ambient ? add(sub(k2, cx(ambient.ka2)), cx(ambient.kza * ambient.kza)) : sub(k2, cx(kx * kx));
  let q = csqrt(rad);
  if (q.im > 0 || (q.im === 0 && q.re < 0)) q = scl(q, -1);
  return { re: q.re + 0, im: q.im + 0 };
}

export type MediumWave = { pec: boolean; epsR: Cx; muR: number; k2: Cx; kz: Cx; /** admittance Y (TE) or impedance Z (TM) */ yz: Cx };

function mediumWave(m: PlanarMedium, w: number, kx: number, pol: Pol, ambient: { ka2: number; kza: number }): MediumWave {
  if (isPec(m)) return { pec: true, epsR: cx(NaN), muR: 1, k2: cx(NaN), kz: cx(NaN), yz: cx(NaN) };
  const k0 = w / C;
  const k2 = scl(m.epsR, k0 * k0 * m.muR);
  const kz = kzPassive(k2, kx, ambient);
  // TE: Y = k_z/(ωμ);  TM: Z = k_z/(ωε)
  const yz = pol === "TE" ? scl(kz, 1 / (w * MU0 * m.muR)) : div(kz, scl(m.epsR, w * EPS0));
  return { pec: false, epsR: m.epsR, muR: m.muR, k2, kz, yz };
}

/** Single-interface tangential-E reflection Γ from medium a into medium b. */
function gammaAB(a: MediumWave, b: MediumWave, pol: Pol): Cx {
  if (b.pec) return cx(-1);
  // TE: (Y_a − Y_b)/(Y_a + Y_b);  TM: (Z_b − Z_a)/(Z_b + Z_a)
  return pol === "TE" ? div(sub(a.yz, b.yz), add(a.yz, b.yz)) : div(sub(b.yz, a.yz), add(b.yz, a.yz));
}

export type StackSolution = {
  ok: boolean;
  refused?: string;
  inc: Required<Incidence>;
  w: number;
  kx: number;
  /** media 0 … N+1 (ambient, layers, substrate) */
  media: MediumWave[];
  /** layer tops z_j (j = 1 … N), z of the substrate top at index N+1; ambient top = −∞ (index 0 holds 0) */
  zTop: number[];
  d: number[];
  /** forward amplitude at the top of medium j (ambient: at z = 0), backward amplitude at the bottom (ambient: z = 0) */
  a: Cx[];
  b: Cx[];
  /** log|a_j| accumulated multiplicatively (natural log), valid even where a_j underflows */
  logA: number[];
  gammaTop: Cx[];
  gammaBot: Cx[];
  /** ambient Γ (tangential E) and convenience coefficients for the single-interface case */
  gamma: Cx;
  R: number;
  T: number;
  log10T: number;
  /** incident ⟨S_z⟩ (W/m²) */
  sInc: number;
};

/** Solve a planar stack for one plane wave. */
export function solveStack(stack: Stack, inc: Incidence): StackSolution {
  const e0 = inc.e0 ?? 1;
  const w = 2 * Math.PI * inc.freqHz;
  const full: Required<Incidence> = { ...inc, e0 };
  const empty = (refused: string): StackSolution => ({ ok: false, refused, inc: full, w, kx: NaN, media: [], zTop: [], d: [], a: [], b: [], logA: [], gammaTop: [], gammaBot: [], gamma: cx(NaN), R: NaN, T: NaN, log10T: NaN, sInc: NaN });
  const amb = stack.ambient;
  if (isPec(amb)) return empty("ambient cannot be a PEC");
  if (amb.epsR.im !== 0 || !(amb.epsR.re > 0) || !(amb.muR > 0)) return empty("incidence medium must be lossless with ε_r > 0, μ_r > 0 (incidence from a lossy medium is a separate qualification problem)");
  if (!(inc.thetaRad >= 0 && inc.thetaRad < Math.PI / 2)) return empty("incidence angle must satisfy 0 ≤ θ < 90°");
  const all: PlanarMedium[] = [amb, ...stack.layers.map((l) => l.medium), stack.substrate];
  for (const m of all.slice(1)) {
    if (isPec(m)) continue;
    if (m.epsR.im > 0) return empty(`active medium refused (Im ε_r > 0): ${m.label ?? ""}`);
    if (!(m.muR > 0)) return empty("μ_r must be real and > 0");
  }
  if (stack.layers.some((l) => isPec(l.medium) || !(l.d >= 0))) return empty("layers must be dielectric with d ≥ 0");
  const k0 = w / C;
  const ka = k0 * Math.sqrt(amb.epsR.re * amb.muR);
  const kx = ka * Math.sin(inc.thetaRad);
  const ambient = { ka2: ka * ka, kza: ka * Math.cos(inc.thetaRad) };
  const media = all.map((m) => mediumWave(m, w, kx, inc.pol, ambient));
  // k_z = 0 exactly (critical incidence in a layer) makes the tangential-E basis degenerate for TM; nudge θ down by
  // one part in 1e12 (once). The ambient k_z = k_a cos θ > 0 for θ < 90°, so the ambient never triggers this.
  if (media.some((m) => !m.pec && m.kz.re === 0 && m.kz.im === 0) && inc.thetaRad > 0) {
    return solveStack(stack, { ...inc, thetaRad: inc.thetaRad * (1 - 1e-12) });
  }
  const N = stack.layers.length;
  const d = [0, ...stack.layers.map((l) => l.d), 0];
  const zTop = [0];
  let z = 0;
  for (let j = 1; j <= N + 1; j++) {
    zTop.push(z);
    z += d[j] ?? 0;
  }
  // upward recursion
  const gTop: Cx[] = new Array(N + 2);
  const gBot: Cx[] = new Array(N + 2);
  gTop[N + 1] = cx(0);
  gBot[N + 1] = cx(0);
  for (let j = N; j >= 0; j--) {
    const r = gammaAB(media[j], media[j + 1], inc.pol);
    const gt = gTop[j + 1];
    gBot[j] = media[j + 1].pec ? cx(-1) : div(add(r, gt), add(cx(1), mul(r, gt)));
    gTop[j] = j === 0 ? gBot[0] : mul(gBot[j], expmj(scl(media[j].kz, 2 * d[j])));
  }
  // incident tangential-E amplitude: TE a0 = E0; TM a0 = E0 cos θ (so that |Ẽ_inc| = E0)
  const a0 = inc.pol === "TE" ? e0 : e0 * Math.cos(inc.thetaRad);
  const a: Cx[] = new Array(N + 2);
  const b: Cx[] = new Array(N + 2);
  const logA: number[] = new Array(N + 2);
  a[0] = cx(a0);
  logA[0] = Math.log(Math.abs(a0));
  b[0] = mul(gBot[0], a[0]);
  for (let j = 0; j <= N; j++) {
    const prop = j === 0 ? cx(1) : expmj(scl(media[j].kz, d[j]));
    const arrive = mul(a[j], prop);
    if (j > 0) b[j] = mul(gBot[j], arrive);
    if (media[j + 1].pec) {
      a[j + 1] = cx(0);
      b[j + 1] = cx(0);
      logA[j + 1] = -Infinity;
      continue;
    }
    const r = gammaAB(media[j], media[j + 1], inc.pol);
    const fac = div(add(cx(1), r), add(cx(1), mul(r, gTop[j + 1])));
    a[j + 1] = mul(arrive, fac);
    logA[j + 1] = logA[j] + (j === 0 ? 0 : media[j].kz.im * d[j]) + 0.5 * Math.log(abs2(fac));
  }
  b[N + 1] = cx(0);
  const sInc = 0.5 * a0 * a0 * admittanceRe(media[0], inc.pol);
  const R = abs2(gBot[0]);
  const sub = media[N + 1];
  let T = 0;
  let log10T = -Infinity;
  if (!sub.pec) {
    const yRe = admittanceRe(sub, inc.pol);
    T = (0.5 * abs2(a[N + 1]) * yRe) / sInc;
    log10T = yRe > 0 ? (2 * logA[N + 1] + Math.log(0.5 * yRe / sInc)) / Math.LN10 : -Infinity;
  }
  return { ok: true, inc: full, w, kx, media, zTop, d, a, b, logA, gammaTop: gTop, gammaBot: gBot, gamma: gBot[0], R, T, log10T, sInc };
}

/** Re(Y) of a forward wave: TE Re(k_z)/(ωμ); TM Re(1/Z). */
function admittanceRe(m: MediumWave, pol: Pol): number {
  if (m.pec) return 0;
  return pol === "TE" ? m.yz.re : div(cx(1), m.yz).re;
}

/** Index of the medium containing depth z (boundaries belong to the medium below). */
export function mediumIndexAt(s: StackSolution, z: number): number {
  if (z < 0) return 0;
  const N = s.media.length - 2;
  for (let j = 1; j <= N; j++) if (z < s.zTop[j] + s.d[j]) return j;
  return N + 1;
}

export type Phasor3 = { x: Cx; y: Cx; z: Cx };
export type PlanarField = { E: Phasor3; H: Phasor3; medium: number; /** forward / backward tangential-E parts at z */ vF: Cx; vB: Cx };
export type Part = "total" | "incident" | "reflected" | "transmitted";

/**
 * Fields at (x, z) from the TANGENTIAL (V/I) formulas. part selects incident (forward wave in the ambient),
 * reflected (backward wave in the ambient), transmitted (everything below z = 0), or the total.
 */
export function planarField(s: StackSolution, x: number, z: number, part: Part = "total"): PlanarField {
  const j = mediumIndexAt(s, z);
  const m = s.media[j];
  const phx = expmj(cx(s.kx * x));
  const zero: Phasor3 = { x: cx(0), y: cx(0), z: cx(0) };
  if (m.pec) return { E: zero, H: zero, medium: j, vF: cx(0), vB: cx(0) };
  let vF: Cx;
  let vB: Cx;
  if (j === 0) {
    vF = mul(s.a[0], expmj(scl(m.kz, z)));
    vB = mul(s.b[0], expmj(scl(m.kz, -z)));
  } else {
    const top = s.zTop[j];
    vF = mul(s.a[j], expmj(scl(m.kz, z - top)));
    vB = j === s.media.length - 1 ? cx(0) : mul(s.b[j], expmj(scl(m.kz, -(z - top - s.d[j]))));
  }
  if (part === "incident") vB = cx(0);
  if (part === "reflected") vF = cx(0);
  if ((part === "incident" || part === "reflected") && j !== 0) {
    vF = cx(0);
    vB = cx(0);
  }
  if (part === "transmitted" && j === 0) {
    vF = cx(0);
    vB = cx(0);
  }
  const V = mul(add(vF, vB), phx);
  const dV = mul(sub(vF, vB), phx);
  const w = s.w;
  if (s.inc.pol === "TE") {
    const Y = m.yz;
    const I = mul(Y, dV); // I = −H_x
    const Hz = scl(V, s.kx / (w * MU0 * m.muR));
    return { E: { x: cx(0), y: V, z: cx(0) }, H: { x: scl(I, -1), y: cx(0), z: Hz }, medium: j, vF: mul(vF, phx), vB: mul(vB, phx) };
  }
  const Z = m.yz;
  const Hy = div(dV, Z); // I = H_y
  const Ez = mul(Hy, scl(div(cx(1), m.epsR), -s.kx / (w * EPS0)));
  return { E: { x: V, y: cx(0), z: Ez }, H: { x: cx(0), y: Hy, z: cx(0) }, medium: j, vF: mul(vF, phx), vB: mul(vB, phx) };
}

/**
 * The same fields assembled INDEPENDENTLY from explicit vector plane waves: complex wavevectors k± = (k_x, 0, ±k_z),
 * TE Ẽ = ŷ V± and H̃ = (k × Ẽ)/(ωμ); TM H̃ = ŷ (±V/Z) and Ẽ = −(k × H̃)/(ωε) — vector cross products, not the
 * scalar admittance formulas above. Used for boundary-condition residuals and Maxwell checks.
 */
export function planarFieldVector(s: StackSolution, x: number, z: number): PlanarField {
  const base = planarField(s, x, z);
  const j = base.medium;
  const m = s.media[j];
  if (m.pec) return base;
  const w = s.w;
  const kF = { x: cx(s.kx), y: cx(0), z: m.kz };
  const kB = { x: cx(s.kx), y: cx(0), z: scl(m.kz, -1) };
  const cross = (a: Phasor3, b: Phasor3): Phasor3 => ({ x: sub(mul(a.y, b.z), mul(a.z, b.y)), y: sub(mul(a.z, b.x), mul(a.x, b.z)), z: sub(mul(a.x, b.y), mul(a.y, b.x)) });
  const sc = (v: Phasor3, c: Cx): Phasor3 => ({ x: mul(v.x, c), y: mul(v.y, c), z: mul(v.z, c) });
  const ad = (a: Phasor3, b: Phasor3): Phasor3 => ({ x: add(a.x, b.x), y: add(a.y, b.y), z: add(a.z, b.z) });
  const mu = cx(w * MU0 * m.muR);
  const eps = scl(m.epsR, w * EPS0);
  if (s.inc.pol === "TE") {
    const EF = { x: cx(0), y: base.vF, z: cx(0) };
    const EB = { x: cx(0), y: base.vB, z: cx(0) };
    const H = ad(sc(cross(kF, EF), div(cx(1), mu)), sc(cross(kB, EB), div(cx(1), mu)));
    return { ...base, E: ad(EF, EB), H };
  }
  const HF = { x: cx(0), y: div(base.vF, m.yz), z: cx(0) };
  const HB = { x: cx(0), y: scl(div(base.vB, m.yz), -1), z: cx(0) };
  const minvEps = scl(div(cx(1), eps), -1);
  const E = ad(sc(cross(kF, HF), minvEps), sc(cross(kB, HB), minvEps));
  return { ...base, E, H: ad(HF, HB) };
}

export const p3abs2 = (v: Phasor3) => abs2(v.x) + abs2(v.y) + abs2(v.z);

/** Time-averaged Poynting vector ½ Re(Ẽ × H̃*) (W/m²). */
export function poynting(f: PlanarField): { x: number; y: number; z: number } {
  const E = f.E;
  const H = { x: conj(f.H.x), y: conj(f.H.y), z: conj(f.H.z) };
  return {
    x: 0.5 * sub(mul(E.y, H.z), mul(E.z, H.y)).re,
    y: 0.5 * sub(mul(E.z, H.x), mul(E.x, H.z)).re,
    z: 0.5 * sub(mul(E.x, H.y), mul(E.y, H.x)).re,
  };
}

/** p_abs = ½ ω ε0 ε″ |Ẽ|² (W/m³); zero in lossless media and PEC. */
export function absorbedDensityPlanar(s: StackSolution, f: PlanarField): number {
  const m = s.media[f.medium];
  if (m.pec) return 0;
  return 0.5 * s.w * EPS0 * -m.epsR.im * p3abs2(f.E);
}

/** Gauss–Legendre nodes on [−1, 1] (Golub–Welsch-free Newton iteration). */
const glCache = new Map<number, { x: Float64Array; w: Float64Array }>();
export function gaussLegendre1(n: number): { x: Float64Array; w: Float64Array } {
  const hit = glCache.get(n);
  if (hit) return hit;
  const x = new Float64Array(n);
  const wts = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let t = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let dp = 0;
    for (let it = 0; it < 100; it++) {
      let p0 = 1;
      let p1 = t;
      for (let k = 2; k <= n; k++) {
        const p2 = ((2 * k - 1) * t * p1 - (k - 1) * p0) / k;
        p0 = p1;
        p1 = p2;
      }
      dp = (n * (t * p1 - p0)) / (t * t - 1);
      const dt = p1 / dp;
      t -= dt;
      if (Math.abs(dt) < 1e-15) break;
    }
    x[i] = t;
    wts[i] = 2 / ((1 - t * t) * dp * dp);
  }
  const r = { x, w: wts };
  glCache.set(n, r);
  return r;
}

/**
 * ∫ p_abs dz over [z1, z2] inside one medium by composite Gauss–Legendre quadrature on panels graded toward the
 * entry face (attenuation e^{2 Im k_z z}). Independent of R, T and flux differences.
 */
export function absorbedBetween(s: StackSolution, z1: number, z2: number, panels = 16, nodes = 12): number {
  if (!(z2 > z1)) return 0;
  const gl = gaussLegendre1(nodes);
  const j = mediumIndexAt(s, (z1 + z2) / 2);
  const kzi = s.media[j].pec ? 0 : -s.media[j].kz.im;
  // grade panel widths geometrically when the layer is many decay lengths thick
  const L = z2 - z1;
  const decay = kzi > 0 ? 1 / (2 * kzi) : Infinity;
  const ratio = Number.isFinite(decay) && L > 4 * decay ? Math.min(4, Math.pow(L / decay, 1 / panels)) : 1;
  const edges = [z1];
  if (ratio === 1) for (let p = 1; p <= panels; p++) edges.push(z1 + (L * p) / panels);
  else {
    const h0 = (L * (ratio - 1)) / (Math.pow(ratio, panels) - 1);
    let zz = z1;
    for (let p = 0; p < panels; p++) {
      zz += h0 * Math.pow(ratio, p);
      edges.push(p === panels - 1 ? z2 : zz);
    }
  }
  let sum = 0;
  for (let p = 0; p < panels; p++) {
    const a = edges[p];
    const b = edges[p + 1];
    for (let i = 0; i < nodes; i++) {
      const zz = 0.5 * (a + b) + 0.5 * (b - a) * gl.x[i];
      sum += 0.5 * (b - a) * gl.w[i] * absorbedDensityPlanar(s, planarField(s, 0, zz));
    }
  }
  return sum;
}

export type Ledger = {
  R: number;
  T: number;
  /** per layer: absorbed fraction by quadrature, flux-difference fraction, and their difference */
  layers: { A: number; fluxDiff: number; residual: number }[];
  /** substrate (semi-infinite lossy): power entering, absorbed within depth `probeDepth`, flux still crossing it */
  substrate: { entering: number; absorbedToDepth: number; remainingFlux: number; probeDepth: number; residual: number } | null;
  sumA: number;
  /** 1 − R − T − ΣA (independent closure; A from quadrature) */
  closure: number;
};

/** Energy ledger with absorption from volumetric quadrature (independent of the R/T coefficients). */
export function energyLedger(s: StackSolution, panels = 16, nodes = 12): Ledger {
  const N = s.media.length - 2;
  const Sz = (z: number) => poynting(planarField(s, 0, z)).z / s.sInc;
  const layers = [];
  let sumA = 0;
  for (let j = 1; j <= N; j++) {
    const top = s.zTop[j];
    const bot = top + s.d[j];
    const A = absorbedBetween(s, top, bot, panels, nodes) / s.sInc;
    // flux just inside the layer faces (evaluate at the faces from the layer's own amplitudes)
    const fd = fluxInside(s, j, top) - fluxInside(s, j, bot);
    layers.push({ A, fluxDiff: fd, residual: A - fd });
    sumA += A;
  }
  let substrate: Ledger["substrate"] = null;
  const subM = s.media[N + 1];
  if (!subM.pec && subM.epsR.im < 0) {
    const top = s.zTop[N + 1];
    const kzi = -subM.kz.im;
    const depth = kzi > 0 ? Math.min(20 / (2 * kzi), 1e6) : 0;
    const entering = fluxInside(s, N + 1, top);
    const absorbedToDepth = absorbedBetween(s, top, top + depth, panels, nodes) / s.sInc;
    const remainingFlux = Sz(top + depth);
    substrate = { entering, absorbedToDepth, remainingFlux, probeDepth: depth, residual: entering - absorbedToDepth - remainingFlux };
  }
  return { R: s.R, T: s.T, layers, substrate, sumA, closure: 1 - s.R - s.T - sumA };
}

/** Normalized ⟨S_z⟩ evaluated with medium j's amplitudes at depth z (z may sit on j's faces). */
export function fluxInside(s: StackSolution, j: number, z: number): number {
  const m = s.media[j];
  if (m.pec) return 0;
  const top = s.zTop[j];
  const vF = j === 0 ? mul(s.a[0], expmj(scl(m.kz, z))) : mul(s.a[j], expmj(scl(m.kz, z - top)));
  const vB = j === 0 ? mul(s.b[0], expmj(scl(m.kz, -z))) : j === s.media.length - 1 ? cx(0) : mul(s.b[j], expmj(scl(m.kz, -(z - top - s.d[j]))));
  const V = add(vF, vB);
  const I = s.inc.pol === "TE" ? mul(m.yz, sub(vF, vB)) : div(sub(vF, vB), m.yz);
  return (0.5 * mul(V, conj(I)).re) / s.sInc;
}

export type BcResidual = {
  z: number;
  /** |ΔE_t|, |ΔH_t|, |Δ D_n|, |Δ B_n| normalized by the local field scale (|E|, |H|, |D|, |B| on the two sides) */
  eT: number;
  hT: number;
  dN: number;
  bN: number;
  /** PEC only: |induced σ_f| (C/m², phasor modulus) and |K_f| (A/m) */
  sigma?: number;
  kAbs?: number;
};

/** Boundary-condition residuals at every interface (vector fields, evaluated a hair above and below). */
export function boundaryResiduals(s: StackSolution, x = 0.37): BcResidual[] {
  const out: BcResidual[] = [];
  const N = s.media.length - 2;
  for (let j = 0; j <= N; j++) {
    const z = j === 0 ? 0 : s.zTop[j] + s.d[j];
    const above = vectorOnFace(s, j, x, z);
    const belowM = s.media[j + 1];
    const below = vectorOnFace(s, j + 1, x, z);
    const ea = above.E, ha = above.H;
    const eb = below.E, hb = below.H;
    const nrm = (a: number, b: number) => Math.max(Math.sqrt(a), Math.sqrt(b), 1e-300);
    const eScale = nrm(p3abs2(ea), p3abs2(eb));
    const hScale = nrm(p3abs2(ha), p3abs2(hb));
    const epsA = s.media[j].epsR;
    const muA = s.media[j].muR;
    if (belowM.pec) {
      // σ_f = n̂·D̃ with n̂ = −ẑ: |σ_f| = |ε E_z| just above the conductor (phasor modulus)
      const sig = Math.sqrt(abs2(mul(scl(epsA, EPS0), ea.z)));
      // K = n̂ × H with n̂ = −ẑ: K = (H_y, −H_x, 0)
      const kAbs = Math.sqrt(abs2(ha.y) + abs2(ha.x));
      out.push({ z, eT: Math.sqrt(abs2(ea.x) + abs2(ea.y)) / eScale, hT: NaN, dN: NaN, bN: Math.sqrt(abs2(scl(ha.z, MU0 * muA))) / Math.max(MU0 * muA * hScale, 1e-300), sigma: sig, kAbs });
      continue;
    }
    const epsB = belowM.epsR;
    const muB = belowM.muR;
    const dEt = Math.sqrt(abs2(sub(ea.x, eb.x)) + abs2(sub(ea.y, eb.y)));
    const dHt = Math.sqrt(abs2(sub(ha.x, hb.x)) + abs2(sub(ha.y, hb.y)));
    const Da = mul(epsA, ea.z);
    const Db = mul(epsB, eb.z);
    const dScale = Math.max(Math.sqrt(abs2(epsA) * p3abs2(ea)), Math.sqrt(abs2(epsB) * p3abs2(eb)), 1e-300);
    const Ba = scl(ha.z, muA);
    const Bb = scl(hb.z, muB);
    const bScale = Math.max(muA * Math.sqrt(p3abs2(ha)), muB * Math.sqrt(p3abs2(hb)), 1e-300);
    out.push({ z, eT: dEt / eScale, hT: dHt / hScale, dN: Math.sqrt(abs2(sub(Da, Db))) / dScale, bN: Math.sqrt(abs2(sub(Ba, Bb))) / bScale });
  }
  return out;
}

/** Vector field of medium j evaluated exactly at depth z (on one of its faces), by the independent vector path. */
function vectorOnFace(s: StackSolution, j: number, x: number, z: number): PlanarField {
  const m = s.media[j];
  const zero: Phasor3 = { x: cx(0), y: cx(0), z: cx(0) };
  if (m.pec) return { E: zero, H: zero, medium: j, vF: cx(0), vB: cx(0) };
  // a fake solution view that forces medium j at depth z
  const top = s.zTop[j];
  const vF = j === 0 ? mul(s.a[0], expmj(scl(m.kz, z))) : mul(s.a[j], expmj(scl(m.kz, z - top)));
  const vB = j === 0 ? mul(s.b[0], expmj(scl(m.kz, -z))) : j === s.media.length - 1 ? cx(0) : mul(s.b[j], expmj(scl(m.kz, -(z - top - s.d[j]))));
  const phx = expmj(cx(s.kx * x));
  const F = mul(vF, phx);
  const B = mul(vB, phx);
  const w = s.w;
  const cross = (a: Phasor3, b: Phasor3): Phasor3 => ({ x: sub(mul(a.y, b.z), mul(a.z, b.y)), y: sub(mul(a.z, b.x), mul(a.x, b.z)), z: sub(mul(a.x, b.y), mul(a.y, b.x)) });
  const sc = (v: Phasor3, c: Cx): Phasor3 => ({ x: mul(v.x, c), y: mul(v.y, c), z: mul(v.z, c) });
  const ad = (a: Phasor3, b: Phasor3): Phasor3 => ({ x: add(a.x, b.x), y: add(a.y, b.y), z: add(a.z, b.z) });
  const kF = { x: cx(s.kx), y: cx(0), z: m.kz };
  const kB = { x: cx(s.kx), y: cx(0), z: scl(m.kz, -1) };
  if (s.inc.pol === "TE") {
    const EF = { x: cx(0), y: F, z: cx(0) };
    const EB = { x: cx(0), y: B, z: cx(0) };
    const inv = div(cx(1), cx(w * MU0 * m.muR));
    return { E: ad(EF, EB), H: ad(sc(cross(kF, EF), inv), sc(cross(kB, EB), inv)), medium: j, vF: F, vB: B };
  }
  const HF = { x: cx(0), y: div(F, m.yz), z: cx(0) };
  const HB = { x: cx(0), y: scl(div(B, m.yz), -1), z: cx(0) };
  const minv = scl(div(cx(1), scl(m.epsR, w * EPS0)), -1);
  return { E: ad(sc(cross(kF, HF), minv), sc(cross(kB, HB), minv)), H: ad(HF, HB), medium: j, vF: F, vB: B };
}

export type InterfaceCoefficients = {
  /** tangential-E basis (both polarizations): t = 1 + r */
  gamma: Cx;
  tau: Cx;
  /** TE E_y basis (identical to tangential-E) */
  rTE?: Cx;
  tTE?: Cx;
  /** TM H_y basis: t_H = 1 + r_H */
  rH?: Cx;
  tH?: Cx;
  /** TM field-vector amplitude basis Ẽ = η(H̃ × k̂): r_E = r_H, t_E = (η2/η1) t_H */
  rE?: Cx;
  tE?: Cx;
  /** wave impedances η = ωμ/k = k/(ωε) of the two media (Ω) */
  eta1: Cx;
  eta2: Cx;
  /** normal wave admittances (S) */
  Y1: Cx;
  Y2: Cx;
  kz1: Cx;
  kz2: Cx;
  kx: number;
};

/** Single-interface coefficients in every declared amplitude basis (dielectric substrate only). */
export function interfaceCoefficients(m1: PlanarMedium, m2: PlanarMedium, inc: Incidence): InterfaceCoefficients | null {
  const s = solveStack({ ambient: m1, layers: [], substrate: m2 }, inc);
  if (!s.ok || s.media[1].pec) return null;
  const [a, b] = s.media;
  const w = s.w;
  const eta = (m: MediumWave) => div(cx(w * MU0 * m.muR), csqrt(m.k2));
  const Y = (m: MediumWave) => (inc.pol === "TE" ? m.yz : div(cx(1), m.yz));
  const gamma = s.gamma;
  const tau = add(cx(1), gamma);
  const out: InterfaceCoefficients = { gamma, tau, eta1: eta(a), eta2: eta(b), Y1: Y(a), Y2: Y(b), kz1: a.kz, kz2: b.kz, kx: s.kx };
  if (inc.pol === "TE") {
    out.rTE = gamma;
    out.tTE = tau;
  } else {
    out.rH = scl(gamma, -1);
    out.tH = mul(tau, div(a.yz, b.yz));
    out.rE = out.rH;
    out.tE = mul(out.tH, div(out.eta2, out.eta1));
  }
  return out;
}

export const BOUNDARY_BANNER = ["PLANAR INTERFACES ONLY.", "PRESCRIBED MATERIALS; NO MATERIAL MOTION COMPUTED.", "ARROWS ARE ELECTROMAGNETIC ENERGY FLUX, NOT AIR FLOW OR SPACETIME."] as const;
