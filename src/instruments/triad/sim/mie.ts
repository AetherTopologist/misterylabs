/**
 * CC-R2-C3 Gate C3-A — Mie scattering by a homogeneous isotropic sphere (analytical, reference solver).
 *
 * CONVENTIONS (this repository): real field = Re{Ẽ e^{+jωt}}, peak phasors, passive ε_r = ε′ − jε″ (ε″ ≥ 0).
 * The exterior (background) is lossless with real ε_b > 0, μ_b = 1. The sphere has ε_s (complex, passive) and a
 * DECLARED real permeability μ_s > 0 (complex μ is refused).
 *
 * DERIVATION OF THE OUTGOING-WAVE CONVENTION. With e^{+jωt}, an outgoing spherical wave is e^{−jkr}/r, i.e. the
 * spherical Hankel function h_n^(2)(kr) ~ jⁿ⁺¹ e^{−jkr}/(kr); a passive medium has Im k ≤ 0. Bohren & Huffman
 * (BH, 1983) use e^{−iωt}, h_n^(1) and Im m ≥ 0. Equality of the REAL fields, Re{Ẽ e^{jωt}} = Re{Ẽ_BH e^{−iωt}},
 * gives Ẽ = conj(Ẽ_BH). Conjugating BH's solution maps h^(1) → h^(2), e^{ikz} → e^{−jkz} and m_BH → conj(m_BH).
 * Hence: we evaluate the BH series with m_BH = conj(m) (Im m_BH ≥ 0), and every FIELD returned here is the complex
 * conjugate of the BH field. Cross sections, efficiencies, g and |S|² are real and identical in both conventions.
 * The scattering coefficients reported (aₙ, bₙ) are in BH form (with m_BH), stated as such.
 *
 * COEFFICIENTS (BH 4.53 with permeability, written with Riccati–Bessel ψₙ(x) = x jₙ(x), ξₙ(x) = x hₙ⁽¹⁾(x) and the
 * logarithmic derivative Dₙ(z) = [z jₙ(z)]′/[z jₙ(z)], z = m x; μ ≡ μ_s/μ_b):
 *   aₙ = (μ_b m ψₙ′ − μ_s Dₙ ψₙ)/(μ_b m ξₙ′ − μ_s Dₙ ξₙ) · … reduced: aₙ = (m̃ ψₙ′ − Dₙ ψₙ)/(m̃ ξₙ′ − Dₙ ξₙ), m̃ = m/μ
 *   bₙ = (ψₙ′ − m̃′ Dₙ ψₙ)/(ξₙ′ − m̃′ Dₙ ξₙ), m̃′ = m μ⁻¹·μ… (see code; reduces to BH 4.88 for μ = 1)
 *   internal (scaled, overflow-free): c̃ₙ = cₙ jₙ(mx) = i μ_s/(x[μ_s ξₙ′ − μ_b m Dₙ ξₙ]),
 *                                     d̃ₙ = dₙ jₙ(mx) = i μ_s/(x[μ_b m ξₙ′ − μ_s Dₙ ξₙ])
 *   (numerators from the Wronskian ψₙξₙ′ − ξₙψₙ′ = i.)
 * FIELDS (BH 4.37–4.52; x-polarized incident wave travelling +z, Eₙ = iⁿ E0 (2n+1)/(n(n+1))):
 *   E_i = Σ Eₙ (M⁽¹⁾_o1n − i N⁽¹⁾_e1n),     ηH_i = −Σ Eₙ (M⁽¹⁾_e1n + i N⁽¹⁾_o1n)
 *   E_s = Σ Eₙ (i aₙ N⁽³⁾_e1n − bₙ M⁽³⁾_o1n), ηH_s = Σ Eₙ (i bₙ N⁽³⁾_o1n + aₙ M⁽³⁾_e1n)
 *   E_1 = Σ Eₙ (cₙ M⁽¹⁾_o1n − i dₙ N⁽¹⁾_e1n), ηH_1 = −(m/μ) Σ Eₙ (dₙ M⁽¹⁾_e1n + i cₙ N⁽¹⁾_o1n)
 *   where η = η_b is the background impedance (H returned in A/m).
 * TRUNCATION: n_max = ⌈x + 4 x^{1/3} + 2⌉ (Wiscombe 1980) for far-field quantities; near fields at r ≈ a use the
 * same order (tested by convergence). Dₙ by downward recurrence from n ≥ max(n_max, |mx|) + 16. ψₙ by DOWNWARD
 * (Miller) recurrence normalized to ψ₀ = sin x (stable for x ≪ n, unlike BHMIE's upward ψ); χₙ upward (stable).
 * Internal fields need jₙ(m k r)/jₙ(mx); they are refused when |Im(mx)| > 300 (exponential range).
 *
 * WHAT IS NOT INDEPENDENT. C_ext from Σ(2n+1)Re(aₙ+bₙ) and from the optical theorem Re S(0) are the SAME algebraic
 * expression; C_abs = C_ext − C_sca is an identity. Independent checks therefore use: C_sca by angular integration
 * of |S₁|², |S₂|²; C_abs by VOLUME integration of p_abs over internal fields; C_ext and C_abs from Poynting flux of
 * the assembled total field through a sphere; and the external reference fixture (miepython) and the DDA solver.
 */
import { C_, type Cx } from "./interface";
import { EPS0, MU0 } from "./fields";

/** Free-space impedance from the repository constants (consistent with the stress tensor and power normalization). */
const ETA0 = Math.sqrt(MU0 / EPS0);

const { cx, add, sub, mul, div, conj, abs2, csqrt, scl } = C_;
const I = cx(0, 1);
const cexp = (z: Cx): Cx => { const e = Math.exp(z.re); return cx(e * Math.cos(z.im), e * Math.sin(z.im)); };
const csin = (z: Cx): Cx => cx(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im));
const ccos = (z: Cx): Cx => cx(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
const cabs = (z: Cx) => Math.hypot(z.re, z.im);
const pow_i = (n: number): Cx => [cx(1), cx(0, 1), cx(-1), cx(0, -1)][n & 3];

export type MieProblem = {
  /** sphere radius (m) */
  a: number;
  /** vacuum wavenumber k0 = 2π f / c (m⁻¹) */
  k0: number;
  /** sphere relative permittivity, this repo's convention (Im ≤ 0) */
  epsS: Cx;
  /** sphere relative permeability (real, > 0; declared) */
  muS?: number;
  /** background relative permittivity (real, > 0, lossless) */
  epsB?: number;
};

export type MieSolution = {
  ok: boolean;
  refused?: string;
  x: number;
  /** relative index in this repo's convention (Im ≤ 0) and as used in the BH series (conjugate) */
  m: Cx;
  mBH: Cx;
  nmax: number;
  /** BH-form coefficients, index n = 1..nmax at [n] */
  a: Cx[];
  b: Cx[];
  cT: Cx[];
  dT: Cx[];
  /** efficiencies (cross section / πa²) */
  Qext: number;
  Qsca: number;
  /** Q_ext − Q_sca (algebraic identity; NOT an independent absorption) */
  QabsIdentity: number;
  Qback: number;
  g: number;
  k: number;
  muS: number;
  epsB: number;
  epsS: Cx;
  a_: number;
  k0: number;
};

export const nStop = (x: number) => Math.ceil(x + 4 * Math.cbrt(x) + 2);

/** Complex spherical Bessel jₙ(z), n = 0..N, by downward Miller recurrence normalized to j₀ = sin z / z. */
export function sphJ(z: Cx, N: number): Cx[] {
  const out: Cx[] = new Array(N + 1);
  const az = cabs(z);
  if (az < 1e-8) {
    // series: j_n(z) ≈ zⁿ/(2n+1)!!
    let t = cx(1);
    let df = 1;
    for (let n = 0; n <= N; n++) {
      if (n > 0) { t = mul(t, z); df *= 2 * n + 1; }
      out[n] = scl(t, 1 / df);
    }
    return out;
  }
  // ratios r_n = j_n / j_{n−1} by downward continued-fraction recurrence r_n = z / (2n + 1 − z r_{n+1}) (no overflow)
  const start = N + 16 + Math.ceil(az) + Math.ceil(Math.sqrt(40 * (N + az)));
  const r: Cx[] = new Array(start + 2).fill(cx(0));
  for (let n = start; n >= 1; n--) r[n] = div(z, sub(cx(2 * n + 1), mul(z, r[n + 1])));
  out[0] = az < 1e-3 ? sub(cx(1), scl(mul(z, z), 1 / 6)) : div(csin(z), z);
  for (let n = 1; n <= N; n++) out[n] = mul(out[n - 1], r[n]);
  return out;
}

/** Real-argument spherical Neumann yₙ(x), n = 0..N, upward recurrence (stable). */
export function sphY(x: number, N: number): number[] {
  const y = new Array(N + 1).fill(0);
  y[0] = -Math.cos(x) / x;
  if (N >= 1) y[1] = -Math.cos(x) / (x * x) - Math.sin(x) / x;
  for (let n = 2; n <= N; n++) y[n] = ((2 * n - 1) / x) * y[n - 1] - y[n - 2];
  return y;
}

/** π_n(μ), τ_n(μ), n = 0..N (BH 4.47). */
export function angular(mu: number, N: number): { pi: number[]; tau: number[] } {
  const pi = new Array(N + 1).fill(0);
  const tau = new Array(N + 1).fill(0);
  if (N >= 1) pi[1] = 1;
  for (let n = 2; n <= N; n++) pi[n] = ((2 * n - 1) / (n - 1)) * mu * pi[n - 1] - (n / (n - 1)) * pi[n - 2];
  for (let n = 1; n <= N; n++) tau[n] = n * mu * pi[n] - (n + 1) * pi[n - 1];
  return { pi, tau };
}

export function mieSolve(p: MieProblem, nmaxOverride?: number): MieSolution {
  const muS = p.muS ?? 1;
  const epsB = p.epsB ?? 1;
  const blank = (refused: string): MieSolution => ({ ok: false, refused, x: NaN, m: cx(NaN), mBH: cx(NaN), nmax: 0, a: [], b: [], cT: [], dT: [], Qext: NaN, Qsca: NaN, QabsIdentity: NaN, Qback: NaN, g: NaN, k: NaN, muS, epsB, epsS: p.epsS, a_: p.a, k0: p.k0 });
  if (!(p.a > 0) || !(p.k0 > 0)) return blank("radius and frequency must be positive");
  if (!(epsB > 0)) return blank("background must be lossless with ε_b > 0");
  if (p.epsS.im > 0) return blank("active sphere refused (Im ε_s > 0 in the e^{+jωt} convention)");
  if (!(muS > 0)) return blank("μ_s must be real and positive (declared)");
  if (p.epsS.re === 0 && p.epsS.im === 0) return blank("ε_s = 0 refused");
  const k = p.k0 * Math.sqrt(epsB);
  const x = k * p.a;
  // relative index m = √(ε_s μ_s)/√ε_b on the passive branch (Im ≤ 0)
  let m = scl(csqrt(scl(p.epsS, muS)), 1 / Math.sqrt(epsB));
  if (m.im > 0) m = scl(m, -1);
  if (m.re < 0 && m.im === 0) m = scl(m, -1);
  const mBH = conj(m);
  const nmax = nmaxOverride ?? nStop(x);
  const mx = scl(mBH, x);
  // D_n(mx) downward
  // start well above max(n_max, |mx|): a start only 16 above |mx| (BHMIE practice) leaves ~1e-5 errors at |mx| ≈ 100
  const nmx = Math.max(nmax, Math.ceil(cabs(mx))) + 32 + Math.ceil(10 * Math.cbrt(cabs(mx)) + 0.5 * cabs(mx));
  const D: Cx[] = new Array(nmx + 1).fill(cx(0));
  for (let n = nmx; n >= 1; n--) {
    const nz = div(cx(n), mx);
    D[n - 1] = sub(nz, div(cx(1), add(D[n], nz)));
  }
  // ψ_n downward (via j_n), χ_n upward
  const jx = sphJ(cx(x), nmax);
  const yx = sphY(x, nmax);
  const psi = (n: number) => scl(jx[n], x);
  const xi = (n: number) => cx(x * jx[n].re, x * (jx[n].im + yx[n])); // x(j + i y), BH ξ
  const a: Cx[] = [cx(0)];
  const b: Cx[] = [cx(0)];
  const cT: Cx[] = [cx(0)];
  const dT: Cx[] = [cx(0)];
  // with μ_b = 1: aₙ = (m ψ′ − μ_s Dψ)/(m ξ′ − μ_s Dξ), bₙ = (μ_s ψ′ − m Dψ)/(μ_s ξ′ − m Dξ)
  for (let n = 1; n <= nmax; n++) {
    const ps = psi(n);
    const pd = sub(psi(n - 1), scl(ps, n / x));
    const xs = xi(n);
    const xd = sub(xi(n - 1), scl(xs, n / x));
    const Dn = D[n];
    a.push(div(sub(mul(mBH, pd), scl(mul(Dn, ps), muS)), sub(mul(mBH, xd), scl(mul(Dn, xs), muS))));
    b.push(div(sub(scl(pd, muS), mul(mul(mBH, Dn), ps)), sub(scl(xd, muS), mul(mul(mBH, Dn), xs))));
    // c̃ = i μ_s/(x[μ_s ξ′ − m D ξ]) (multiplies M), d̃ = i μ_s/(x[m ξ′ − μ_s D ξ]) (multiplies N)
    cT.push(div(scl(I, muS), scl(sub(scl(xd, muS), mul(mul(mBH, Dn), xs)), x)));
    dT.push(div(scl(I, muS), scl(sub(mul(mBH, xd), scl(mul(Dn, xs), muS)), x)));
  }
  let sExt = 0;
  let sSca = 0;
  let back = cx(0);
  let gsum = 0;
  for (let n = 1; n <= nmax; n++) {
    sExt += (2 * n + 1) * (a[n].re + b[n].re);
    sSca += (2 * n + 1) * (abs2(a[n]) + abs2(b[n]));
    back = add(back, scl(sub(a[n], b[n]), (2 * n + 1) * (n % 2 ? -1 : 1)));
    if (n < nmax) {
      const t1 = add(mul(a[n], conj(a[n + 1])), mul(b[n], conj(b[n + 1])));
      gsum += ((n * (n + 2)) / (n + 1)) * t1.re;
    }
    const t2 = mul(a[n], conj(b[n]));
    gsum += ((2 * n + 1) / (n * (n + 1))) * t2.re;
  }
  const Qext = (2 / (x * x)) * sExt;
  const Qsca = (2 / (x * x)) * sSca;
  const Qback = abs2(back) / (x * x);
  const g = (4 / (x * x * Qsca)) * gsum;
  return { ok: true, x, m, mBH, nmax, a, b, cT, dT, Qext, Qsca, QabsIdentity: Qext - Qsca, Qback, g, k, muS, epsB, epsS: p.epsS, a_: p.a, k0: p.k0 };
}

/** Amplitude scattering functions S₁(θ), S₂(θ) (BH 4.74; BH convention — |S|² is convention-free). */
export function amplitudes(s: MieSolution, theta: number, nmax = s.nmax): { S1: Cx; S2: Cx } {
  const { pi, tau } = angular(Math.cos(theta), nmax);
  let S1 = cx(0);
  let S2 = cx(0);
  for (let n = 1; n <= nmax; n++) {
    const f = (2 * n + 1) / (n * (n + 1));
    S1 = add(S1, scl(add(scl(s.a[n], pi[n]), scl(s.b[n], tau[n])), f));
    S2 = add(S2, scl(add(scl(s.a[n], tau[n]), scl(s.b[n], pi[n])), f));
  }
  return { S1, S2 };
}

/** Gauss–Legendre nodes on [−1, 1]. */
export function gl(n: number): { x: number[]; w: number[] } {
  const x: number[] = [];
  const w: number[] = [];
  for (let i = 1; i <= n; i++) {
    let z = Math.cos((Math.PI * (i - 0.25)) / (n + 0.5));
    for (let it = 0; it < 100; it++) {
      let p1 = 1;
      let p2 = 0;
      for (let j = 1; j <= n; j++) { const p3 = p2; p2 = p1; p1 = ((2 * j - 1) * z * p2 - (j - 1) * p3) / j; }
      const pp = (n * (z * p1 - p2)) / (z * z - 1);
      const dz = p1 / pp;
      z -= dz;
      if (Math.abs(dz) < 1e-16) {
        x.push(z);
        w.push(2 / ((1 - z * z) * pp * pp));
        break;
      }
    }
  }
  return { x, w };
}

/** Q_sca by angular integration of the amplitude functions (independent of the Σ(|a|²+|b|²) identity). */
export function qscaAngular(s: MieSolution, nodes = 2 * s.nmax + 20): number {
  const q = gl(nodes);
  let acc = 0;
  for (let i = 0; i < nodes; i++) {
    const { S1, S2 } = amplitudes(s, Math.acos(q.x[i]));
    acc += q.w[i] * (abs2(S1) + abs2(S2));
  }
  // C_sca = (π/k²) ∫₀^π (|S₁|²+|S₂|²) sinθ dθ ; Q = C/(πa²)
  return acc / (s.x * s.x);
}

export type Vec3C = { r: Cx; t: Cx; p: Cx };
export type SphField = { E: Vec3C; H: Vec3C; inside: boolean };
export type FieldPart = "total" | "incident" | "scattered";

/**
 * Fields at spherical point (r, θ, φ) about the sphere centre, incident x-polarized along +z with peak E0 = 1 V/m.
 * Returned in THIS repository's convention (conjugate of BH), components (r̂, θ̂, φ̂). H in A/m.
 */
export function mieField(s: MieSolution, r: number, theta: number, phi: number, part: FieldPart = "total", nmax = s.nmax): SphField {
  const inside = r < s.a_ && part !== "incident";
  const eta = ETA0 / Math.sqrt(s.epsB);
  const { pi, tau } = angular(Math.cos(theta), nmax);
  const st = Math.sin(theta);
  const cp = Math.cos(phi);
  const sp = Math.sin(phi);
  const Er = { v: cx(0) }, Et = { v: cx(0) }, Ep = { v: cx(0) };
  const Hr = { v: cx(0) }, Ht = { v: cx(0) }, Hp = { v: cx(0) };
  const acc = (t: { v: Cx }, c: Cx) => { t.v = add(t.v, c); };
  // radial functions
  type Rad = { z: Cx[]; dz: Cx[]; rho: Cx };
  const radial = (rho: Cx, kind: "j" | "h"): Rad => {
    const j = sphJ(rho, nmax);
    let z = j;
    if (kind === "h") {
      const y = sphY(rho.re, nmax);
      z = j.map((v, n) => cx(v.re, v.im + y[n]));
    }
    const dz: Cx[] = [cx(0)];
    for (let n = 1; n <= nmax; n++) dz.push(sub(z[n - 1], scl(div(z[n], rho), n))); // (ρ zₙ)′/ρ
    return { z, dz, rho };
  };
  // M_o1n, M_e1n, N_e1n, N_o1n components given radial z, dz, rho
  const addM = (coef: Cx, R: Rad, n: number, odd: boolean, tgt: "E" | "H") => {
    const zt = mul(coef, R.z[n]);
    const [r_, t_, p_] = tgt === "E" ? [Er, Et, Ep] : [Hr, Ht, Hp];
    void r_;
    if (odd) { acc(t_, scl(zt, cp * pi[n])); acc(p_, scl(zt, -sp * tau[n])); }
    else { acc(t_, scl(zt, -sp * pi[n])); acc(p_, scl(zt, -cp * tau[n])); }
  };
  const addN = (coef: Cx, R: Rad, n: number, even: boolean, tgt: "E" | "H") => {
    const [r_, t_, p_] = tgt === "E" ? [Er, Et, Ep] : [Hr, Ht, Hp];
    const zr = mul(coef, div(R.z[n], R.rho));
    const zd = mul(coef, R.dz[n]);
    const nn = n * (n + 1);
    if (even) { acc(r_, scl(zr, cp * nn * st * pi[n])); acc(t_, scl(zd, cp * tau[n])); acc(p_, scl(zd, -sp * pi[n])); }
    else { acc(r_, scl(zr, sp * nn * st * pi[n])); acc(t_, scl(zd, sp * tau[n])); acc(p_, scl(zd, cp * pi[n])); }
  };
  const En = (n: number) => scl(pow_i(n), (2 * n + 1) / (n * (n + 1)));
  if (inside) {
    if (part !== "total") throw new Error("inside the sphere only the total (or incident) field is defined");
    const mx = scl(s.mBH, s.x);
    if (Math.abs(mx.im) > 300) throw new Error("internal field refused: |Im(mx)| > 300");
    const jmx = sphJ(mx, nmax);
    const R = radial(scl(s.mBH, s.k * r), "j");
    const fH = scl(s.mBH, -1 / s.muS); // −(m/μ)
    for (let n = 1; n <= nmax; n++) {
      const e = En(n);
      const cn = div(s.cT[n], jmx[n]);
      const dn = div(s.dT[n], jmx[n]);
      addM(mul(e, cn), R, n, true, "E");
      addN(mul(e, mul(cx(0, -1), dn)), R, n, true, "E");
      addM(mul(fH, mul(e, dn)), R, n, false, "H");
      addN(mul(fH, mul(e, mul(I, cn))), R, n, false, "H");
    }
  } else {
    const rho = cx(s.k * r);
    if (part !== "scattered") {
      const R = radial(rho, "j");
      for (let n = 1; n <= nmax; n++) {
        const e = En(n);
        addM(e, R, n, true, "E");
        addN(mul(e, cx(0, -1)), R, n, true, "E");
        addM(scl(e, -1), R, n, false, "H");
        addN(mul(e, cx(0, -1)), R, n, false, "H");
      }
    }
    if (part !== "incident") {
      const R = radial(rho, "h");
      for (let n = 1; n <= nmax; n++) {
        const e = En(n);
        addN(mul(e, mul(I, s.a[n])), R, n, true, "E");
        addM(mul(e, scl(s.b[n], -1)), R, n, true, "E");
        addN(mul(e, mul(I, s.b[n])), R, n, false, "H");
        addM(mul(e, s.a[n]), R, n, false, "H");
      }
    }
  }
  // conjugate to this repository's e^{+jωt} convention; H = (ηH)/η
  const c = (v: Cx) => conj(v);
  return {
    E: { r: c(Er.v), t: c(Et.v), p: c(Ep.v) },
    H: { r: scl(c(Hr.v), 1 / eta), t: scl(c(Ht.v), 1 / eta), p: scl(c(Hp.v), 1 / eta) },
    inside,
  };
}

/** Exact incident plane wave (this convention): Ẽ = x̂ e^{−jkz}, H̃ = ŷ e^{−jkz}/η, in spherical components. */
export function incidentExact(s: MieSolution, r: number, theta: number, phi: number): { E: Vec3C; H: Vec3C } {
  const eta = ETA0 / Math.sqrt(s.epsB);
  const ph = cexp(cx(0, -s.k * r * Math.cos(theta)));
  const st = Math.sin(theta), ct = Math.cos(theta), sp = Math.sin(phi), cp = Math.cos(phi);
  // x̂ = sinθcosφ r̂ + cosθcosφ θ̂ − sinφ φ̂ ; ŷ = sinθ sinφ r̂ + cosθ sinφ θ̂ + cosφ φ̂
  return {
    E: { r: scl(ph, st * cp), t: scl(ph, ct * cp), p: scl(ph, -sp) },
    H: { r: scl(ph, (st * sp) / eta), t: scl(ph, (ct * sp) / eta), p: scl(ph, cp / eta) },
  };
}

/** p_abs-normalised volume integral: C_abs = k0 ε″ ∫|Ẽ/E0|² dV / √ε_b (exact identity ωε0η_b = k0/√ε_b). */
export function qabsVolume(s: MieSolution, nr = 24, nt = 24, np = 16, nmax = s.nmax): number {
  const epsI = -s.epsS.im;
  if (!(epsI > 0)) return 0;
  const R = gl(nr);
  const T = gl(nt);
  let acc = 0;
  for (let i = 0; i < nr; i++) {
    const r = 0.5 * s.a_ * (R.x[i] + 1);
    const wr = 0.5 * s.a_ * R.w[i] * r * r;
    for (let j = 0; j < nt; j++) {
      const th = Math.acos(T.x[j]);
      for (let q = 0; q < np; q++) {
        const ph = (2 * Math.PI * (q + 0.5)) / np; // trapezoid exact for the cos/sin(2φ) content
        const f = mieField(s, r, th, ph, "total", nmax);
        acc += wr * T.w[j] * ((2 * Math.PI) / np) * (abs2(f.E.r) + abs2(f.E.t) + abs2(f.E.p));
      }
    }
  }
  const Cabs = (s.k0 * epsI * acc) / Math.sqrt(s.epsB);
  return Cabs / (Math.PI * s.a_ * s.a_);
}

/** Net OUTWARD Poynting flux of a field part through a sphere of radius Rs (≥ a), divided by I·πa². */
export function fluxThroughSphere(s: MieSolution, Rs: number, part: FieldPart, nt = 2 * s.nmax + 24, np = 4 * s.nmax + 24): number {
  const T = gl(nt);
  const eta = ETA0 / Math.sqrt(s.epsB);
  const Iinc = 1 / (2 * eta);
  let acc = 0;
  for (let j = 0; j < nt; j++) {
    const th = Math.acos(T.x[j]);
    for (let q = 0; q < np; q++) {
      const ph = (2 * Math.PI * (q + 0.5)) / np;
      const f = mieField(s, Rs, th, ph, part);
      // S_r = ½ Re(E_θ H_φ* − E_φ H_θ*)
      const Sr = 0.5 * (mul(f.E.t, conj(f.H.p)).re - mul(f.E.p, conj(f.H.t)).re);
      acc += T.w[j] * ((2 * Math.PI) / np) * Rs * Rs * Sr;
    }
  }
  return acc / (Iinc * Math.PI * s.a_ * s.a_);
}

/** Rayleigh (electrostatic dipole) reference: α = 4πa³(ε−ε_b)/(ε+2ε_b), lossless background, μ = 1. */
export function rayleigh(p: MieProblem): { Qsca: number; Qabs: number; Qext: number } {
  const eb = p.epsB ?? 1;
  const k = p.k0 * Math.sqrt(eb);
  const er = scl(p.epsS, 1 / eb);
  const al = scl(div(sub(er, cx(1)), add(er, cx(2))), 4 * Math.PI * p.a ** 3);
  const G = Math.PI * p.a * p.a;
  const Csca = (k ** 4 * abs2(al)) / (6 * Math.PI);
  const Cabs = -k * al.im; // e^{+jωt}: Im α ≤ 0 for a passive sphere
  return { Qsca: Csca / G, Qabs: Cabs / G, Qext: (Csca + Cabs) / G };
}

/**
 * Time-averaged electromagnetic force on the sphere from the Maxwell stress tensor of the TOTAL field on an enclosing
 * vacuum sphere of radius Rs (requires ε_b = 1): F_i = ∮ T_ij n_j dA,
 * ⟨T⟩ = ½Re[ε0 E E* + μ0 H H* − ½(ε0|E|² + μ0|H|²) I] for peak phasors (the factor ½ is the time average).
 * Returned in N for E0 = 1 V/m, together with the Mie reference F_z = (I/c) C_pr, C_pr = C_ext − g C_sca.
 */
export function stressForce(s: MieSolution, Rs: number, nt = 2 * s.nmax + 24, np = 4 * s.nmax + 24, part: FieldPart = "total"): { F: { x: number; y: number; z: number }; FzMie: number } {
  if (s.epsB !== 1) throw new Error("stress tensor diagnostic qualified in a vacuum exterior only");
  const EPS = EPS0;
  const MU = MU0;
  const T = gl(nt);
  let fx = 0, fy = 0, fz = 0;
  for (let j = 0; j < nt; j++) {
    const th = Math.acos(T.x[j]);
    const st = Math.sin(th), ct = Math.cos(th);
    for (let q = 0; q < np; q++) {
      const ph = (2 * Math.PI * (q + 0.5)) / np;
      const sp = Math.sin(ph), cp = Math.cos(ph);
      const f = mieField(s, Rs, th, ph, part);
      // n̂ = r̂ ; T·n̂ = ½Re[ε0 E (E*·r̂) + μ0 H (H*·r̂)] − ¼(ε0|E|²+μ0|H|²) r̂   (in spherical components)
      const E2 = abs2(f.E.r) + abs2(f.E.t) + abs2(f.E.p);
      const H2 = abs2(f.H.r) + abs2(f.H.t) + abs2(f.H.p);
      const Erc = conj(f.E.r), Hrc = conj(f.H.r);
      const tr = 0.5 * (EPS * mul(f.E.r, Erc).re + MU * mul(f.H.r, Hrc).re) - 0.25 * (EPS * E2 + MU * H2);
      const tt = 0.5 * (EPS * mul(f.E.t, Erc).re + MU * mul(f.H.t, Hrc).re);
      const tp = 0.5 * (EPS * mul(f.E.p, Erc).re + MU * mul(f.H.p, Hrc).re);
      // spherical → Cartesian
      const vx = tr * st * cp + tt * ct * cp - tp * sp;
      const vy = tr * st * sp + tt * ct * sp + tp * cp;
      const vz = tr * ct - tt * st;
      const dA = T.w[j] * ((2 * Math.PI) / np) * Rs * Rs;
      fx += vx * dA; fy += vy * dA; fz += vz * dA;
    }
  }
  const eta = Math.sqrt(MU / EPS);
  const I0 = 1 / (2 * eta);
  const c = 1 / Math.sqrt(MU * EPS);
  const G = Math.PI * s.a_ * s.a_;
  const FzMie = ((I0 / c) * (s.Qext - s.g * s.Qsca) * G);
  return { F: { x: fx, y: fy, z: fz }, FzMie };
}

export const MIE_BANNER = ["ANALYTICAL REFERENCE: HOMOGENEOUS SPHERE, PLANE-WAVE INCIDENCE.", "PRESCRIBED, STATIONARY MATERIAL; NO MATERIAL MOTION COMPUTED."] as const;
void csin; void ccos;
