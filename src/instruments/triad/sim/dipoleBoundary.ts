/**
 * CC-R2-C2 Gate C2-C — an electric dipole near a planar boundary.
 *
 * SEPARATE MODULE. Uses the qualified C1 homogeneous kernel (immersed.ts) for free-space and image fields.
 * The default engine field kernel is not touched. No finite source size, no source impedance: every "power" here is
 * the power drawn by a prescribed (fixed-moment) point dipole, computed explicitly from the reaction field at the
 * source, and it is reported as such.
 *
 * Geometry for this module: interface z = 0, source medium 1 (lossless, ε1 > 0, μ = μ0) fills z > 0, medium 2 fills
 * z < 0. (The plane-wave solver interface.ts uses the opposite depth axis; the two are related by z → −z.)
 *
 * 1. EXACT — perfect electric conductor (PEC) half-space, method of images:
 *    image at the mirror point, p_img = 2(p·n̂)n̂ − p (perpendicular part kept, parallel part reversed), same phase.
 *    Fixed-moment radiated power relative to free space (closed forms, x = 2 k1 h):
 *      vertical:   P/P0 = 1 + 3 [ sin x / x³ − cos x / x² ]          (→ 2 as h → 0)
 *      horizontal: P/P0 = 1 − (3/2) [ sin x / x + cos x / x² − sin x / x³ ]   (→ 0 as h → 0)
 *
 * 2. QUASI-STATIC dielectric image (VALID ONLY for k1 R ≪ 1 and |k2| R ≪ 1, R the source–observer and source–image
 *    distances): with K = (ε2 − ε1)/(ε2 + ε1), region 1 sees the source plus an image p_img = K [2(p·n̂)n̂ − p] … i.e.
 *    p_⊥ → +K p_⊥, p_∥ → −K p_∥; region 2 sees a dipole 2ε2/(ε1 + ε2) · p at the source point radiating statically in ε2.
 *    Only the 1/r³ (near) term is meaningful; the module returns static fields and a validity flag.
 *
 * 3. GENERAL (Sommerfeld) — VERTICAL electric dipole (VED) only, qualified here; the horizontal dipole is a design note.
 *    Hertz potential Π = ẑ Π_z, Ẽ = ∇∇·Π + k²Π, H̃ = jωε ∇×Π, Π_free = p e^{−jk1R}/(4πε1 R).
 *    Sommerfeld identity: e^{−jkR}/R = ∫_0^∞ J0(k_ρ ρ) e^{−jk_z|z−h|} k_ρ/(j k_z) dk_ρ, k_z = √(k² − k_ρ²), Im k_z ≤ 0.
 *    Continuity of H_φ and E_ρ at z = 0 for every spectral component gives
 *      R(k_ρ) = (ε2 k_z1 − ε1 k_z2)/(ε2 k_z1 + ε1 k_z2)   (= the TM H-basis coefficient r_H of interface.ts),
 *      T(k_ρ) = 2 ε1 k_z1/(ε2 k_z1 + ε1 k_z2).
 *    With A = p/(4πε0ε1), e1 = e^{−jk_z1(z+h)}, e2 = e^{+jk_z2 z} e^{−jk_z1 h}:
 *      region 1 (reflected):   E_ρ = A∫ R k_ρ² J1 e1 dk_ρ,  E_z = A∫ R k_ρ³ J0 e1/(j k_z1) dk_ρ,  H_φ = ωε0ε1 A∫ R k_ρ² J1 e1/k_z1 dk_ρ
 *      region 2 (transmitted): E_ρ = −A∫ T k_ρ² (k_z2/k_z1) J1 e2 dk_ρ,  E_z = A∫ T k_ρ³ J0 e2/(j k_z1) dk_ρ,  H_φ = ωε0ε2 A∫ T k_ρ² J1 e2/k_z1 dk_ρ
 *    Integration path: the real k_ρ axis, split at k1 (branch point of k_z1, integrable 1/k_z1 singularity) and at
 *    Re k2 (branch point of k_z2). Maps: k_ρ = k1 sin u on [0, k1] (dk_ρ/k_z1 = du) and k_ρ = k1 cosh v on [k1, ∞)
 *    (dk_ρ/k_z1 = j dv) remove the singularity; composite Gauss–Legendre panels no wider than π/ρ (Bessel oscillation)
 *    or 2/ζ (exponential decay, ζ the total vertical path); the tail is cut where e^{−(k_ρ−k1)ζ} < 1e-20.
 *    Surface-wave poles: for Re ε2 > 0 the TM (Zenneck/Brewster) pole is off the proper real axis and the real-axis
 *    path is valid. For Re ε2 ≤ 0 a surface-plasmon pole can lie ON the path: REFUSED (not qualified).
 *    Fixed-moment power drawn by the dipole: P = P0 − ½ ω |p|² Im(E_z,refl(0, h)/p).
 */
import { C, EPS0, type Dipole, type Vec } from "./fields";
import { fieldInMedium, type HomogeneousMedium, type CV } from "./immersed";
import { C_, gaussLegendre1, type Cx } from "./interface";

const { cx, add, sub, mul, div, scl, csqrt, abs2, conj } = C_;

// ---------------------------------------------------------------- 1. PEC images
export type Plane = { point: Vec; normal: Vec };

/** Image of a dipole in a PEC plane: mirror position, p_img = 2(p·n̂)n̂ − p, same phase (K = 1 case of `imageDipole`). */
export function pecImage(d: Dipole, plane: Plane): Dipole {
  return imageDipole(d, plane, { re: 1, im: 0 });
}

/** Mirror image with complex factor K: p_⊥ → K p_⊥, p_∥ → −K p_∥. */
export function imageDipole(d: Dipole, plane: Plane, K: Cx): Dipole {
  const n = norm(plane.normal);
  const off = (d.x - plane.point.x) * n.x + (d.y - plane.point.y) * n.y + (d.z - plane.point.z) * n.z;
  const pn = d.ux * n.x + d.uy * n.y + d.uz * n.z;
  let u = { x: 2 * pn * n.x - d.ux, y: 2 * pn * n.y - d.uy, z: 2 * pn * n.z - d.uz };
  const L = Math.hypot(u.x, u.y, u.z) || 1;
  u = { x: u.x / L, y: u.y / L, z: u.z / L };
  const Km = Math.hypot(K.re, K.im);
  return { x: d.x - 2 * off * n.x, y: d.y - 2 * off * n.y, z: d.z - 2 * off * n.z, ux: u.x, uy: u.y, uz: u.z, pAmp: d.pAmp * L * Km, phase: d.phase + Math.atan2(K.im, K.re), dark: d.dark };
}

export const withPecImages = (ds: Dipole[], plane: Plane): Dipole[] => [...ds, ...ds.map((d) => pecImage(d, plane))];

/** Closed-form fixed-moment power ratio P/P0 of a dipole at height h above a PEC (x = 2 k h). */
export function pecPowerRatio(kh: number, orientation: "vertical" | "horizontal"): number {
  const x = 2 * kh;
  if (x < 1e-3) return orientation === "vertical" ? 2 - (x * x) / 10 : (x * x) / 5; // Taylor limits (error O(x⁴))
  if (orientation === "vertical") return 1 + 3 * (Math.sin(x) / x ** 3 - Math.cos(x) / x ** 2);
  return 1 - 1.5 * (Math.sin(x) / x + Math.cos(x) / x ** 2 - Math.sin(x) / x ** 3);
}

// ---------------------------------------------------------------- 2. quasi-static dielectric image
export type QuasiStatic = { K: Cx; image: Dipole; transmitted: Dipole; transmittedFactor: Cx; valid: boolean; kR: number };

/**
 * Quasi-static image of `d` in medium 1 (ε1 real) above medium 2 (ε2 complex) across `plane` (normal into medium 1).
 * `valid` requires max(k1, |k2|) × max(2h, rMax) < 0.1 — the electrostatic limit; outside it the image is NOT a solution.
 */
export function quasiStaticImage(d: Dipole, plane: Plane, eps1: number, eps2: Cx, freqHz: number, rMax: number): QuasiStatic {
  const e1 = cx(eps1);
  const K = div(sub(eps2, e1), add(eps2, e1));
  const tf = div(scl(eps2, 2), add(e1, eps2));
  const n = norm(plane.normal);
  const h = Math.abs((d.x - plane.point.x) * n.x + (d.y - plane.point.y) * n.y + (d.z - plane.point.z) * n.z);
  const k0 = (2 * Math.PI * freqHz) / C;
  const kmax = k0 * Math.max(Math.sqrt(eps1), Math.sqrt(Math.hypot(eps2.re, eps2.im)));
  const kR = kmax * Math.max(2 * h, rMax);
  const tm = Math.hypot(tf.re, tf.im);
  return { K, image: imageDipole(d, plane, K), transmitted: { ...d, pAmp: d.pAmp * tm, phase: d.phase + Math.atan2(tf.im, tf.re) }, transmittedFactor: tf, valid: kR < 0.1, kR };
}

/** Static (near-term) field of dipoles in a homogeneous medium of permittivity ε0 ε_r — the quasi-static reference. */
export function staticField(ds: Dipole[], p: Vec, epsR: Cx): { E: CV } {
  const m: HomogeneousMedium = { id: "qs", label: "quasi-static", epsR, muR: 1, provenance: "quasi-static reference" };
  // near term only, evaluated at f = 1e-30 Hz so that the retardation factor e^{−jkr} is exactly 1 in double precision
  return { E: fieldInMedium(ds, p, 1e-30, m, { terms: ["near"], exclusion: 1e-9 }).E };
}

// ---------------------------------------------------------------- Bessel J0, J1 (real argument)
/** J0 and J1 for real x ≥ 0: Miller backward recurrence for x ≤ 25 (≈1e-15), Hankel asymptotic series beyond. */
export function besselJ01(x: number): [number, number] {
  x = Math.abs(x);
  if (x === 0) return [1, 0];
  if (x < 1e-8) return [1 - (x * x) / 4, x / 2];
  if (x <= 25) {
    let N = 2 * Math.floor((x + 15 + Math.sqrt(40 * x)) / 2);
    if (N < 20) N = 20;
    let jp1 = 0;
    let j = 1e-30;
    let norm = 0;
    let j0 = 0;
    let j1 = 0;
    for (let k = N; k >= 1; k--) {
      const jm1 = ((2 * k) / x) * j - jp1;
      jp1 = j;
      j = jm1;
      if (Math.abs(j) > 1e250) {
        j *= 1e-250;
        jp1 *= 1e-250;
        norm *= 1e-250;
        j1 *= 1e-250;
      }
      if (k - 1 === 1) j1 = j;
      if ((k - 1) % 2 === 0 && k - 1 > 0) norm += 2 * j;
    }
    j0 = j;
    norm += j0;
    return [j0 / norm, j1 / norm];
  }
  const asym = (nu: number) => {
    const mu = 4 * nu * nu;
    let P = 1;
    let Q = 0;
    let term = 1;
    for (let k = 1; k < 60; k++) {
      const next = (term * (mu - (2 * k - 1) ** 2)) / (k * 8 * x);
      if (Math.abs(next) > Math.abs(term) && k > 2) break;
      term = next;
      if (k % 2 === 1) Q += (k % 4 === 1 ? 1 : -1) * term;
      else P += (k % 4 === 2 ? -1 : 1) * term;
      if (Math.abs(term) < 1e-17) break;
    }
    const chi = x - (nu / 2 + 0.25) * Math.PI;
    return Math.sqrt(2 / (Math.PI * x)) * (P * Math.cos(chi) - Q * Math.sin(chi));
  };
  return [asym(0), asym(1)];
}

// ---------------------------------------------------------------- 3. Sommerfeld VED
export type VedProblem = { freqHz: number; eps1: number; eps2: Cx; h: number; /** peak moment (C·m), phase 0 */ p: number };
export type CylField = { Erho: Cx; Ez: Cx; Hphi: Cx };
export type VedCheck = { ok: boolean; refused?: string };

export function vedQualified(pr: VedProblem): VedCheck {
  if (!(pr.eps1 > 0)) return { ok: false, refused: "source medium must be lossless with ε1 > 0" };
  if (pr.eps2.im > 0) return { ok: false, refused: "active lower medium refused" };
  if (!(pr.eps2.re > 0)) return { ok: false, refused: "Re ε2 ≤ 0: a surface-plasmon pole can lie on the real integration path — NOT QUALIFIED in CC-R2-C2" };
  if (!(pr.h > 0)) return { ok: false, refused: "source must be above the interface (h > 0)" };
  return { ok: true };
}

function kzP(k2: Cx, kr: number): Cx {
  let q = csqrt(sub(k2, cx(kr * kr)));
  if (q.im > 0 || (q.im === 0 && q.re < 0)) q = scl(q, -1);
  return q;
}

type Integrand = (kr: number, kz1: Cx) => [Cx, Cx, Cx];

/**
 * ∫_0^∞ G(k_ρ)/k_z1 dk_ρ for three integrands at once, with the singularity-removing maps described in the header.
 * `zeta` is the total vertical decay path (> 0), `rho` the radial distance (sets panel width).
 */
export type Segment = "all" | "propagating" | "evanescent";
function spectral(pr: VedProblem, rho: number, zeta: number, G: Integrand, nodes = 16, seg: Segment = "all"): [Cx, Cx, Cx] {
  const k0 = (2 * Math.PI * pr.freqHz) / C;
  const k1 = k0 * Math.sqrt(pr.eps1);
  const k2r = k0 * csqrt(pr.eps2).re;
  const gl = gaussLegendre1(nodes);
  const acc: [Cx, Cx, Cx] = [cx(0), cx(0), cx(0)];
  const addTo = (v: [Cx, Cx, Cx], wgt: Cx) => {
    for (let i = 0; i < 3; i++) acc[i] = add(acc[i], mul(v[i], wgt));
  };
  const width = Math.min(rho > 0 ? Math.PI / rho : Infinity, 2 / zeta, k1 / 4);
  // geometric refinement of the panels that touch the k2 branch point (√ endpoint behaviour when ε2 is near-lossless)
  const graded = (a: number, b: number, at: "a" | "b" | "none"): number[] => {
    if (at === "none") return [a, b];
    const e: number[] = [];
    const L = b - a;
    const lv = 14;
    if (at === "b") {
      e.push(a);
      for (let i = 1; i <= lv; i++) e.push(b - L * Math.pow(0.35, i));
      e.push(b);
      return e;
    }
    e.push(a);
    for (let i = lv; i >= 1; i--) e.push(a + L * Math.pow(0.35, i));
    e.push(b);
    return e;
  };
  // segment A: k_ρ = k1 sin u, u ∈ [0, π/2]
  const breaksA = [0, Math.PI / 2];
  if (k2r < k1 && k2r > 0) breaksA.splice(1, 0, Math.asin(k2r / k1));
  for (let s = 0; s + 1 < breaksA.length && seg !== "evanescent"; s++) {
    const ua = breaksA[s];
    const ub = breaksA[s + 1];
    const np = Math.max(2, Math.ceil((k1 * (Math.sin(ub) - Math.sin(ua))) / width) + 2);
    const panelsA: [number, number][] = [];
    for (let p = 0; p < np; p++) {
      const a = ua + ((ub - ua) * p) / np;
      const b = ua + ((ub - ua) * (p + 1)) / np;
      const hasK2 = breaksA.length === 3;
      const at = hasK2 && p === np - 1 && s === 0 ? "b" : hasK2 && p === 0 && s === 1 ? "a" : "none";
      const ed = graded(a, b, at);
      for (let q = 0; q + 1 < ed.length; q++) panelsA.push([ed[q], ed[q + 1]]);
    }
    for (const [a, b] of panelsA) {
      for (let i = 0; i < nodes; i++) {
        const u = 0.5 * (a + b) + 0.5 * (b - a) * gl.x[i];
        const kr = k1 * Math.sin(u);
        const kz1 = cx(k1 * Math.cos(u));
        addTo(G(kr, kz1), cx(0.5 * (b - a) * gl.w[i])); // dk_ρ/k_z1 = du
      }
    }
  }
  // segment B: k_ρ = k1 cosh v, v ∈ [0, v_max]
  // the spectral integrands decay at least like e^{−(k_ρ − k1) ζ} whatever ε2 is: the cut-off depends on k1 and ζ only
  const kmax = k1 * 1.5 + 46 / zeta;
  const breaksK = [k1, kmax];
  if (k2r > k1 && k2r < kmax) breaksK.splice(1, 0, k2r);
  for (let s = 0; s + 1 < breaksK.length && seg !== "propagating"; s++) {
    const ka = breaksK[s];
    const kb = breaksK[s + 1];
    const np = Math.max(2, Math.ceil((kb - ka) / width));
    const panelsB: [number, number][] = [];
    for (let p = 0; p < np; p++) {
      const a = ka + ((kb - ka) * p) / np;
      const b = ka + ((kb - ka) * (p + 1)) / np;
      const hasK2 = breaksK.length === 3;
      const at = hasK2 && p === np - 1 && s === 0 ? "b" : hasK2 && p === 0 && s === 1 ? "a" : "none";
      const ed = graded(a, b, at);
      for (let q = 0; q + 1 < ed.length; q++) panelsB.push([ed[q], ed[q + 1]]);
    }
    for (const [ka_, kb_] of panelsB) {
      const va = Math.acosh(Math.max(1, ka_ / k1));
      const vb = Math.acosh(kb_ / k1);
      for (let i = 0; i < nodes; i++) {
        const v = 0.5 * (va + vb) + 0.5 * (vb - va) * gl.x[i];
        const kr = k1 * Math.cosh(v);
        const kz1 = cx(0, -k1 * Math.sinh(v));
        addTo(G(kr, kz1), cx(0, 0.5 * (vb - va) * gl.w[i])); // dk_ρ/k_z1 = j dv
      }
    }
  }
  return acc;
}

const expmj = (z: Cx): Cx => C_.expmj(z);

/** Reflected (z > 0) or transmitted (z < 0) Sommerfeld field of the VED at (ρ, z). */
/** seg: "propagating" keeps k_ρ < k1 (waves that propagate in medium 1), "evanescent" keeps k_ρ > k1. */
export function vedField(pr: VedProblem, rho: number, z: number, nodes = 16, seg: Segment = "all"): CylField & VedCheck {
  const q = vedQualified(pr);
  if (!q.ok) return { ...q, Erho: cx(NaN), Ez: cx(NaN), Hphi: cx(NaN) };
  const w = 2 * Math.PI * pr.freqHz;
  const k0 = w / C;
  const k1sq = cx(k0 * k0 * pr.eps1);
  const k2sq = scl(pr.eps2, k0 * k0);
  const A = pr.p / (4 * Math.PI * EPS0 * pr.eps1);
  const e1 = cx(pr.eps1);
  if (z >= 0) {
    const zeta = z + pr.h;
    const [er, ez, hp] = spectral(pr, rho, zeta, (kr, kz1) => {
      const kz2 = kzP(k2sq, kr);
      const R = div(sub(mul(pr.eps2, kz1), mul(e1, kz2)), add(mul(pr.eps2, kz1), mul(e1, kz2)));
      const [J0, J1] = besselJ01(kr * rho);
      const e = expmj(scl(kz1, zeta));
      const Re_ = mul(R, e);
      return [scl(mul(Re_, kz1), kr * kr * J1), scl(mul(Re_, cx(0, -1)), kr * kr * kr * J0), scl(Re_, w * EPS0 * pr.eps1 * kr * kr * J1)];
    }, nodes, seg);
    return { ok: true, Erho: scl(er, A), Ez: scl(ez, A), Hphi: scl(hp, A) };
  }
  const zeta = pr.h - z;
  const [er, ez, hp] = spectral(pr, rho, zeta, (kr, kz1) => {
    const kz2 = kzP(k2sq, kr);
    const T = div(scl(kz1, 2 * pr.eps1), add(mul(pr.eps2, kz1), mul(e1, kz2)));
    const [J0, J1] = besselJ01(kr * rho);
    // e2 = e^{+j k_z2 z} e^{−j k_z1 h}
    const e2 = mul(expmj(scl(kz2, -z)), expmj(scl(kz1, pr.h)));
    const Te = mul(T, e2);
    return [scl(mul(Te, kz2), -kr * kr * J1), scl(mul(Te, cx(0, -1)), kr * kr * kr * J0), scl(mul(Te, pr.eps2), w * EPS0 * kr * kr * J1)];
  }, nodes);
  return { ok: true, Erho: scl(er, A), Ez: scl(ez, A), Hphi: scl(hp, A) };
}

/** Free-space VED field from the Sommerfeld identity (R = 1, ζ = |z − h|): a quadrature check only. */
export function vedDirectSpectral(pr: VedProblem, rho: number, z: number, nodes = 16): CylField {
  const w = 2 * Math.PI * pr.freqHz;
  const A = pr.p / (4 * Math.PI * EPS0 * pr.eps1);
  const zeta = Math.abs(z - pr.h);
  const sgn = z >= pr.h ? 1 : -1;
  const [er, ez, hp] = spectral(pr, rho, zeta, (kr, kz1) => {
    const [J0, J1] = besselJ01(kr * rho);
    const e = expmj(scl(kz1, zeta));
    return [scl(mul(e, kz1), sgn * kr * kr * J1), scl(mul(e, cx(0, -1)), kr * kr * kr * J0), scl(e, w * EPS0 * pr.eps1 * kr * kr * J1)];
  }, nodes);
  return { Erho: scl(er, A), Ez: scl(ez, A), Hphi: scl(hp, A) };
}

/** Free-space (direct) VED field in cylindrical components from the qualified C1 kernel. */
export function vedDirect(pr: VedProblem, rho: number, z: number): CylField {
  const m: HomogeneousMedium = { id: "m1", label: "medium 1", epsR: cx(pr.eps1), muR: 1, provenance: "source medium" };
  const d: Dipole = { x: 0, y: 0, z: pr.h, ux: 0, uy: 0, uz: 1, pAmp: pr.p, phase: 0, dark: false };
  const f = fieldInMedium([d], { x: rho, y: 0, z }, pr.freqHz, m, { exclusion: 1e-12 });
  return { Erho: cx(f.E.xr, f.E.xi), Ez: cx(f.E.zr, f.E.zi), Hphi: cx(f.H.yr, f.H.yi) };
}

/** Power drawn by the fixed-moment VED: free-space P0 plus the reaction of the reflected field at the source. */
export function vedPower(pr: VedProblem): { P0: number; P: number; ratio: number } {
  const w = 2 * Math.PI * pr.freqHz;
  const k1 = (w / C) * Math.sqrt(pr.eps1);
  const P0 = (w * k1 ** 3 * pr.p * pr.p) / (12 * Math.PI * EPS0 * pr.eps1);
  const r = vedField(pr, 0, pr.h);
  const P = P0 - 0.5 * w * pr.p * r.Ez.im;
  return { P0, P, ratio: P / P0 };
}

/**
 * Energy closure in the lossless source medium: outward ⟨S⟩ flux through the closed surface (hemisphere of radius Rs
 * about the origin + the disk z = 0⁺, ρ < Rs) from the TOTAL field (C1 direct + Sommerfeld reflected), compared with
 * the fixed-moment power drawn at the source (vedPower). The two are computed independently.
 */
export function vedSurfaceClosure(pr: VedProblem, Rs: number, nTheta = 48, nRho = 64, nodes = 16): { surface: number; hemisphere: number; disk: number; source: number; residual: number } {
  const total = (rho: number, z: number): CylField => {
    const d = vedDirect(pr, rho, z);
    const r = vedField(pr, rho, z, nodes);
    return { Erho: add(d.Erho, r.Erho), Ez: add(d.Ez, r.Ez), Hphi: add(d.Hphi, r.Hphi) };
  };
  const gl = gaussLegendre1(nTheta);
  let hemi = 0;
  for (let i = 0; i < nTheta; i++) {
    const th = (Math.PI / 4) * (gl.x[i] + 1);
    const f = total(Rs * Math.sin(th), Rs * Math.cos(th));
    const Sz = 0.5 * mul(f.Erho, conj(f.Hphi)).re;
    const Sr = -0.5 * mul(f.Ez, conj(f.Hphi)).re;
    hemi += (Math.PI / 4) * gl.w[i] * (Sr * Math.sin(th) + Sz * Math.cos(th)) * 2 * Math.PI * Rs * Rs * Math.sin(th);
  }
  // disk: panels refined near ρ = 0 and around ρ ≈ h, out to Rs
  const glr = gaussLegendre1(16);
  const edges = [0];
  for (let i = 1; i <= nRho / 16; i++) edges.push(Rs * (i / (nRho / 16)) ** 2);
  let disk = 0;
  for (let p = 0; p + 1 < edges.length; p++) {
    const a = edges[p];
    const b = edges[p + 1];
    for (let i = 0; i < 16; i++) {
      const rho = 0.5 * (a + b) + 0.5 * (b - a) * glr.x[i];
      const f = total(rho, 0);
      const Sz = 0.5 * mul(f.Erho, conj(f.Hphi)).re;
      disk += 0.5 * (b - a) * glr.w[i] * -Sz * 2 * Math.PI * rho; // outward normal −ẑ
    }
  }
  const source = vedPower(pr).P;
  return { surface: hemi + disk, hemisphere: hemi, disk, source, residual: (hemi + disk - source) / source };
}

function norm(v: Vec): Vec {
  const L = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / L, y: v.y / L, z: v.z / L };
}

export { abs2 as cAbs2 };
