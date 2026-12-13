/**
 * CC-R2-C3 Gate C3-B — finite-region electromagnetic solver: discrete-dipole (coupled-dipole) form of the volume
 * integral equation. Prescribed, stationary, passive, isotropic material cells in a LOSSLESS homogeneous background.
 *
 * DERIVATION (this repository's convention e^{+jωt}, peak phasors; background ε_b real > 0, μ = 1; k = k0√ε_b).
 *  Volume integral equation: Ẽ(r) = Ẽ_inc(r) + k0² ∫_V 𝔾(r, r′) (ε_s(r′) − ε_b) Ẽ(r′) dV′ / ε_b … written with the
 *  induced polarization P̃ = ε0(ε_s − ε_b) Ẽ (excess over the background) as
 *      Ẽ(r) = Ẽ_inc(r) + ∫_V 𝔾(r − r′) P̃(r′) dV′ / (ε0 ε_b).
 *  Background Green dyadic (field of a point dipole p̃ in the background, outgoing e^{−jkR}):
 *      𝔾(R) p̃ = e^{−jkR}/(4πR) [ k²(𝟙 − R̂R̂) + (1/R² + jk/R)(3R̂R̂ − 𝟙) ] p̃
 *  (the e^{−iωt} textbook form with i → −j; checked against fields.ts / immersed.ts dipole fields in tests).
 *  DISCRETIZATION: a cubic lattice of spacing d; cell j carries a point dipole p̃_j = P̃_j d³. Collocation at the
 *  cell centres gives the coupled-dipole system
 *      p̃_j = α_j [ Ẽ_inc(r_j) + Σ_{i≠j} 𝔾(r_j − r_i) p̃_i / (ε0 ε_b) ]          (A)
 *  SELF TERM. The principal-value singular cell integral plus the depolarization of a cube (Lorentz −1/3) gives
 *  the Clausius–Mossotti polarizability α_CM = 3 ε0 ε_b d³ (ε_r − 1)/(ε_r + 2), ε_r = ε_s/ε_b. RADIATION REACTION:
 *  a point dipole must radiate the power P_rad = ω k³ |p̃|²/(12π ε0 ε_b) that the static α_CM omits; the exact
 *  point-dipole correction is α = α_CM / (1 + j (k³/(6π ε0 ε_b)) α_CM)  (Draine 1988, conjugated to e^{+jωt}).
 *  It makes a single lossless dipole satisfy the optical theorem exactly. Errors of this self term are O(kd)² and
 *  O(|m| k d); they are MEASURED below (no tuned constants such as LDR coefficients are used).
 *  LINEAR SYSTEM: (𝟙 − α 𝔾/(ε0ε_b)) p̃ = α Ẽ_inc, size 3N, non-Hermitian complex symmetric; solved by BiCGSTAB
 *  with residual history. The matrix–vector product is a lattice convolution evaluated by zero-padded 3D FFT
 *  (exact for a regular lattice; O(M log M), M = (2n)³ padded to powers of two).
 *  GEOMETRY: equal-volume rule: the lattice spacing is set so that N d³ equals the true volume (a_eff convention).
 *  DIAGNOSTICS (all from p̃): C_ext = −(k/(ε0ε_b|E0|²)) Σ Im(Ẽ_inc,j*·p̃_j); C_abs(dipole) = −(ω/2)Σ Im(Ẽ_loc*·p̃)
 *  minus radiated power, per I; C_sca INDEPENDENTLY by far-field angular integration of the array radiation;
 *  C_abs(volume) = ½ωε0ε″ Σ |Ẽ_j|² d³ / I with the macroscopic cell field Ẽ_j = p̃_j /(ε0(ε_s − ε_b) d³).
 */
import { C_, type Cx } from "./interface";
import { EPS0, MU0 } from "./fields";

const { cx, add, sub, mul, div, conj, abs2, scl } = C_;
const ETA0 = Math.sqrt(MU0 / EPS0);
const C0 = 1 / Math.sqrt(MU0 * EPS0);

export type V3 = [number, number, number];
export type Lattice = {
  /** lattice spacing (m) */
  d: number;
  /** integer index box size */
  n: [number, number, number];
  /** occupied cells: integer indices and relative permittivity per cell */
  idx: Int32Array;
  eps: Cx[];
  /** physical origin of index (0,0,0) */
  origin: V3;
};
export type PlaneWave = { kind: "plane"; dir: V3; pol: Cx[]; e0?: number };
export type PointDipoles = { kind: "dipoles"; dipoles: { r: V3; p: Cx[] }[] };
export type Incident = PlaneWave | PointDipoles;
export type Polarizability = "cm-rr" | "ldr";
export type Backend = "fft" | "direct";
export type DdaProblem = {
  lattice: Lattice;
  k0: number;
  epsB?: number;
  incident: Incident;
  tol?: number;
  maxIter?: number;
  /** CC-R2-C4: self-term prescription. "cm-rr" (default, C3 baseline) or "ldr" (Draine & Goodman 1993). */
  polarizability?: Polarizability;
  /** CC-R2-C4: "fft" (default, C3) or "direct" (matrix-free O(N²) per product, O(N) memory; reference backend). */
  backend?: Backend;
  /** CC-R2-C4: called after each BiCGSTAB iteration; return false to cancel (the solution is then marked refused). */
  onIteration?: (it: number, residual: number) => boolean | void;
};
export type DdaSolution = {
  ok: boolean;
  refused?: string;
  N: number;
  k: number;
  p: Float64Array; // interleaved re/im, 3 components per dipole
  pos: Float64Array;
  alpha: Cx[];
  einc: Float64Array;
  iterations: number;
  residuals: number[];
  converged: boolean;
  Cext: number;
  CabsDipole: number;
  elapsedMs: number;
  problem: DdaProblem;
};

/* ------------------------------------------------------------------------------------------- FFT (radix-2) */
function fft1(re: Float64Array, im: Float64Array, off: number, stride: number, n: number, inv: boolean, tr: Float64Array, ti: Float64Array) {
  for (let i = 0; i < n; i++) { tr[i] = re[off + i * stride]; ti[i] = im[off + i * stride]; }
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = tr[i]; tr[i] = tr[j]; tr[j] = t; t = ti[i]; ti[i] = ti[j]; ti[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inv ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let j = 0; j < len / 2; j++) {
        const ar = tr[i + j], ai = ti[i + j];
        const br = tr[i + j + len / 2] * cr - ti[i + j + len / 2] * ci;
        const bi = tr[i + j + len / 2] * ci + ti[i + j + len / 2] * cr;
        tr[i + j] = ar + br; ti[i + j] = ai + bi;
        tr[i + j + len / 2] = ar - br; ti[i + j + len / 2] = ai - bi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  const s = inv ? 1 / n : 1;
  for (let i = 0; i < n; i++) { re[off + i * stride] = tr[i] * s; im[off + i * stride] = ti[i] * s; }
}
function fft3(re: Float64Array, im: Float64Array, M: [number, number, number], inv: boolean) {
  const [a, b, c] = M;
  const tr = new Float64Array(Math.max(a, b, c)), ti = new Float64Array(Math.max(a, b, c));
  for (let j = 0; j < b; j++) for (let k = 0; k < c; k++) fft1(re, im, (k * b + j) * a, 1, a, inv, tr, ti);
  for (let i = 0; i < a; i++) for (let k = 0; k < c; k++) fft1(re, im, k * b * a + i, a, b, inv, tr, ti);
  for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) fft1(re, im, j * a + i, a * b, c, inv, tr, ti);
}
const pow2 = (n: number) => { let p = 1; while (p < n) p <<= 1; return p; };

/** Green dyadic 𝔾(R)/(ε0ε_b) as 6 complex components (xx, yy, zz, xy, xz, yz); R ≠ 0. */
export function greenTensor(R: V3, k: number, epsB: number): Cx[] {
  const r = Math.hypot(R[0], R[1], R[2]);
  const u = [R[0] / r, R[1] / r, R[2] / r];
  const ph = cx(Math.cos(k * r), -Math.sin(k * r));
  const pre = scl(ph, 1 / (4 * Math.PI * r * EPS0 * epsB));
  const A = cx(k * k); // coefficient of (𝟙 − R̂R̂)
  const B = cx(1 / (r * r), k / r); // (1/R² + jk/R) multiplies (3R̂R̂ − 𝟙)
  const comp = (i: number, j: number) => {
    const d = i === j ? 1 : 0;
    return mul(pre, add(scl(A, d - u[i] * u[j]), scl(B, 3 * u[i] * u[j] - d)));
  };
  return [comp(0, 0), comp(1, 1), comp(2, 2), comp(0, 1), comp(0, 2), comp(1, 2)];
}

/** Incident field at r (this convention). */
export function incidentAt(inc: Incident, r: V3, k: number, epsB: number): Cx[] {
  if (inc.kind === "plane") {
    const e0 = inc.e0 ?? 1;
    const ph = -(k * (inc.dir[0] * r[0] + inc.dir[1] * r[1] + inc.dir[2] * r[2]));
    const f = cx(e0 * Math.cos(ph), e0 * Math.sin(ph));
    return inc.pol.map((c) => mul(c, f));
  }
  const out = [cx(0), cx(0), cx(0)];
  for (const d of inc.dipoles) {
    const G = greenTensor([r[0] - d.r[0], r[1] - d.r[1], r[2] - d.r[2]], k, epsB);
    const T = [[G[0], G[3], G[4]], [G[3], G[1], G[5]], [G[4], G[5], G[2]]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out[i] = add(out[i], mul(T[i][j], d.p[j]));
  }
  return out;
}

/** Clausius–Mossotti polarizability with radiation reaction (this convention). */
export function polarizability(epsS: Cx, epsB: number, d: number, k: number): Cx {
  const er = scl(epsS, 1 / epsB);
  const acm = scl(div(sub(er, cx(1)), add(er, cx(2))), 3 * EPS0 * epsB * d ** 3);
  const rr = scl(acm, k ** 3 / (6 * Math.PI * EPS0 * epsB));
  return div(acm, add(cx(1), mul(cx(0, 1), rr)));
}

/** Lattice-dispersion-relation coefficients (Draine & Goodman 1993, ApJ 405, 685), derived from the lattice
 *  dispersion relation, not fitted to scattering results. */
export const LDR_B = { b1: -1.8915316, b2: 0.1648469, b3: -1.7700004 } as const;

/**
 * LDR polarizability, converted from the Gaussian e^{−iωt} form
 *   α = α_CM / {1 + (α_CM/d³)[(b1 + m²b2 + m²b3 S)(kd)² − (2/3) i (kd)³]}
 * to SI (α_G = α_SI/(4πε0ε_b)) and e^{+jωt} (i → −j):
 *   α = α_CM / {1 + (α_CM/(4πε0ε_b d³))(b1 + m²b2 + m²b3 S)(kd)² + j k³α_CM/(6πε0ε_b)}.
 * The last term is exactly the radiation-reaction term of polarizability(). S = Σ_j (â_j ê_j)² depends on the
 * incident direction â and polarization ê; for non-plane-wave incidence the orientation average S = 1/5 is used
 * (declared approximation).
 */
export function polarizabilityLDR(epsS: Cx, epsB: number, d: number, k: number, S: number): Cx {
  const er = scl(epsS, 1 / epsB);
  const acm = scl(div(sub(er, cx(1)), add(er, cx(2))), 3 * EPS0 * epsB * d ** 3);
  const kd2 = (k * d) ** 2;
  const brack = add(cx(LDR_B.b1), scl(er, LDR_B.b2 + LDR_B.b3 * S));
  const lat = scl(mul(acm, brack), kd2 / (4 * Math.PI * EPS0 * epsB * d ** 3));
  const rr = scl(acm, k ** 3 / (6 * Math.PI * EPS0 * epsB));
  return div(acm, add(add(cx(1), lat), mul(cx(0, 1), rr)));
}

/** S = Σ_j (â_j ê_j)² for a plane wave (|ê_j|² used for complex polarization); 1/5 otherwise. */
export function ldrS(inc: Incident): number {
  if (inc.kind !== "plane") return 0.2;
  const n = Math.hypot(...inc.pol.map((c) => Math.hypot(c.re, c.im)));
  let S = 0;
  for (let a = 0; a < 3; a++) S += inc.dir[a] ** 2 * (abs2(inc.pol[a]) / (n * n));
  return S;
}

type F64 = Float64Array<ArrayBufferLike>;
type Operator = { apply: (x: F64) => F64; N: number };

function buildOperator(L: Lattice, k: number, epsB: number, alpha: Cx[]): Operator {
  const N = L.eps.length;
  const [nx, ny, nz] = L.n;
  const M: [number, number, number] = [pow2(2 * nx), pow2(2 * ny), pow2(2 * nz)];
  const MM = M[0] * M[1] * M[2];
  // FFT of the 6 Green components on the periodic padded grid (offsets wrapped)
  const Gre: Float64Array[] = [], Gim: Float64Array[] = [];
  for (let c = 0; c < 6; c++) { Gre.push(new Float64Array(MM)); Gim.push(new Float64Array(MM)); }
  for (let iz = -nz + 1; iz < nz; iz++) for (let iy = -ny + 1; iy < ny; iy++) for (let ix = -nx + 1; ix < nx; ix++) {
    if (ix === 0 && iy === 0 && iz === 0) continue;
    const G = greenTensor([ix * L.d, iy * L.d, iz * L.d], k, epsB);
    const q = ((iz + M[2]) % M[2]) * M[1] * M[0] + ((iy + M[1]) % M[1]) * M[0] + ((ix + M[0]) % M[0]);
    for (let c = 0; c < 6; c++) { Gre[c][q] = G[c].re; Gim[c][q] = G[c].im; }
  }
  for (let c = 0; c < 6; c++) fft3(Gre[c], Gim[c], M, false);
  const cellIndex = new Int32Array(N);
  for (let j = 0; j < N; j++) {
    const ix = L.idx[3 * j], iy = L.idx[3 * j + 1], iz = L.idx[3 * j + 2];
    cellIndex[j] = iz * M[1] * M[0] + iy * M[0] + ix;
  }
  const Pre = [new Float64Array(MM), new Float64Array(MM), new Float64Array(MM)];
  const Pim = [new Float64Array(MM), new Float64Array(MM), new Float64Array(MM)];
  const comp = [[0, 3, 4], [3, 1, 5], [4, 5, 2]];
  const apply = (x: F64) => {
    for (let a = 0; a < 3; a++) { Pre[a].fill(0); Pim[a].fill(0); }
    for (let j = 0; j < N; j++) for (let a = 0; a < 3; a++) { Pre[a][cellIndex[j]] = x[6 * j + 2 * a]; Pim[a][cellIndex[j]] = x[6 * j + 2 * a + 1]; }
    for (let a = 0; a < 3; a++) fft3(Pre[a], Pim[a], M, false);
    const Ere = [new Float64Array(MM), new Float64Array(MM), new Float64Array(MM)];
    const Eim = [new Float64Array(MM), new Float64Array(MM), new Float64Array(MM)];
    for (let q = 0; q < MM; q++) for (let a = 0; a < 3; a++) {
      let sr = 0, si = 0;
      for (let b = 0; b < 3; b++) { const c = comp[a][b]; const gr = Gre[c][q], gi = Gim[c][q], pr = Pre[b][q], pi = Pim[b][q]; sr += gr * pr - gi * pi; si += gr * pi + gi * pr; }
      Ere[a][q] = sr; Eim[a][q] = si;
    }
    for (let a = 0; a < 3; a++) fft3(Ere[a], Eim[a], M, true);
    // y = x − α (G x)
    const y = new Float64Array(6 * N);
    for (let j = 0; j < N; j++) {
      const al = alpha[j];
      for (let a = 0; a < 3; a++) {
        const er = Ere[a][cellIndex[j]], ei = Eim[a][cellIndex[j]];
        y[6 * j + 2 * a] = x[6 * j + 2 * a] - (al.re * er - al.im * ei);
        y[6 * j + 2 * a + 1] = x[6 * j + 2 * a + 1] - (al.re * ei + al.im * er);
      }
    }
    return y;
  };
  return { apply, N };
}

/** Matrix-free direct operator: y = x − α Σ_{i≠j} G(r_j − r_i) x_i, Green tensor evaluated on the fly.
 *  O(N²) work per product, O(N) memory (no stored matrix, no FFT grid). Reference backend for the FFT path. */
function buildDirect(L: Lattice, k: number, epsB: number, alpha: Cx[]): Operator {
  const N = L.eps.length;
  const apply = (x: F64) => {
    const y = new Float64Array(6 * N);
    for (let j = 0; j < N; j++) {
      let e0r = 0, e0i = 0, e1r = 0, e1i = 0, e2r = 0, e2i = 0;
      for (let i = 0; i < N; i++) {
        if (i === j) continue;
        const G = greenTensor([(L.idx[3 * j] - L.idx[3 * i]) * L.d, (L.idx[3 * j + 1] - L.idx[3 * i + 1]) * L.d, (L.idx[3 * j + 2] - L.idx[3 * i + 2]) * L.d], k, epsB);
        const xr0 = x[6 * i], xi0 = x[6 * i + 1], xr1 = x[6 * i + 2], xi1 = x[6 * i + 3], xr2 = x[6 * i + 4], xi2 = x[6 * i + 5];
        const g = (c: number, xr: number, xi: number): [number, number] => [G[c].re * xr - G[c].im * xi, G[c].re * xi + G[c].im * xr];
        const a0 = g(0, xr0, xi0), a1 = g(3, xr1, xi1), a2 = g(4, xr2, xi2);
        e0r += a0[0] + a1[0] + a2[0]; e0i += a0[1] + a1[1] + a2[1];
        const b0 = g(3, xr0, xi0), b1 = g(1, xr1, xi1), b2 = g(5, xr2, xi2);
        e1r += b0[0] + b1[0] + b2[0]; e1i += b0[1] + b1[1] + b2[1];
        const c0 = g(4, xr0, xi0), c1 = g(5, xr1, xi1), c2 = g(2, xr2, xi2);
        e2r += c0[0] + c1[0] + c2[0]; e2i += c0[1] + c1[1] + c2[1];
      }
      const al = alpha[j];
      const E = [[e0r, e0i], [e1r, e1i], [e2r, e2i]];
      for (let a = 0; a < 3; a++) {
        y[6 * j + 2 * a] = x[6 * j + 2 * a] - (al.re * E[a][0] - al.im * E[a][1]);
        y[6 * j + 2 * a + 1] = x[6 * j + 2 * a + 1] - (al.re * E[a][1] + al.im * E[a][0]);
      }
    }
    return y;
  };
  return { apply, N };
}

/** Bytes the FFT operator allocates for a lattice box (6 Green spectra + 3 P + 3 E complex arrays, Float64). */
export function fftOperatorBytes(n: [number, number, number]): { padded: number; greenBytes: number; workBytes: number } {
  const M = pow2(2 * n[0]) * pow2(2 * n[1]) * pow2(2 * n[2]);
  return { padded: M, greenBytes: 6 * 2 * 8 * M, workBytes: 6 * 2 * 8 * M };
}

/* complex vector helpers on interleaved arrays */
const dotU = (a: F64, b: F64): Cx => { let r = 0, i = 0; for (let q = 0; q < a.length; q += 2) { r += a[q] * b[q] + a[q + 1] * b[q + 1]; i += a[q] * b[q + 1] - a[q + 1] * b[q]; } return cx(r, i); }; // conj(a)·b
const nrm = (a: F64) => { let s = 0; for (let q = 0; q < a.length; q++) s += a[q] * a[q]; return Math.sqrt(s); };
const axpy = (y: F64, a: Cx, x: F64, out: F64 = y) => { for (let q = 0; q < x.length; q += 2) { const xr = x[q], xi = x[q + 1]; out[q] = y[q] + a.re * xr - a.im * xi; out[q + 1] = y[q + 1] + a.re * xi + a.im * xr; } return out; };

/** BiCGSTAB for A x = b. */
function bicgstab(A: Operator, b: F64, tol: number, maxIter: number, onIt?: (it: number, r: number) => boolean | void) {
  const n = b.length;
  let x: F64 = new Float64Array(n);
  let r: F64 = b.slice();
  const r0 = r.slice();
  let rho = cx(1), al = cx(1), om = cx(1);
  let v: F64 = new Float64Array(n), p: F64 = new Float64Array(n);
  const bn = nrm(b);
  const res: number[] = [nrm(r) / bn];
  let it = 0;
  let cancelled = false;
  for (; it < maxIter && res[res.length - 1] > tol; it++) {
    const rho1 = dotU(r0, r);
    const beta = mul(div(rho1, rho), div(al, om));
    // p = r + β(p − ω v)
    const pv = axpy(p, scl(om, -1), v, new Float64Array(n));
    p = axpy(r, beta, pv, new Float64Array(n));
    v = A.apply(p);
    al = div(rho1, dotU(r0, v));
    const s = axpy(r, scl(al, -1), v, new Float64Array(n));
    if (nrm(s) / bn < tol) { x = axpy(x, al, p); res.push(nrm(s) / bn); it++; break; }
    const t = A.apply(s);
    om = div(dotU(t, s), dotU(t, t));
    x = axpy(axpy(x, al, p), om, s);
    r = axpy(s, scl(om, -1), t, new Float64Array(n));
    rho = rho1;
    res.push(nrm(r) / bn);
    if (onIt && onIt(it + 1, res[res.length - 1]) === false) { cancelled = true; it++; break; }
  }
  // true residual
  const Ax = A.apply(x);
  let tr = 0;
  for (let q = 0; q < n; q++) tr += (b[q] - Ax[q]) ** 2;
  return { x, res, it, trueResidual: Math.sqrt(tr) / bn, cancelled };
}

export function ddaSolve(pr: DdaProblem): DdaSolution & { trueResidual: number } {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const L = pr.lattice;
  const epsB = pr.epsB ?? 1;
  const k = pr.k0 * Math.sqrt(epsB);
  const N = L.eps.length;
  const fail = (refused: string) => ({ ok: false, refused, N, k, p: new Float64Array(0), pos: new Float64Array(0), alpha: [], einc: new Float64Array(0), iterations: 0, residuals: [], converged: false, Cext: NaN, CabsDipole: NaN, elapsedMs: 0, problem: pr, trueResidual: NaN });
  if (!(epsB > 0)) return fail("background must be lossless with ε_b > 0");
  if (L.eps.some((e) => e.im > 0)) return fail("active cell refused");
  if (N === 0) return fail("empty region");
  const pos = new Float64Array(3 * N);
  for (let j = 0; j < N; j++) for (let a = 0; a < 3; a++) pos[3 * j + a] = L.origin[a] + L.idx[3 * j + a] * L.d;
  const S = ldrS(pr.incident);
  const alpha = L.eps.map((e) => (pr.polarizability === "ldr" ? polarizabilityLDR(e, epsB, L.d, k, S) : polarizability(e, epsB, L.d, k)));
  const einc = new Float64Array(6 * N);
  const rhs = new Float64Array(6 * N);
  for (let j = 0; j < N; j++) {
    const E = incidentAt(pr.incident, [pos[3 * j], pos[3 * j + 1], pos[3 * j + 2]], k, epsB);
    for (let a = 0; a < 3; a++) {
      einc[6 * j + 2 * a] = E[a].re; einc[6 * j + 2 * a + 1] = E[a].im;
      const v = mul(alpha[j], E[a]);
      rhs[6 * j + 2 * a] = v.re; rhs[6 * j + 2 * a + 1] = v.im;
    }
  }
  const A = pr.backend === "direct" ? buildDirect(L, k, epsB, alpha) : buildOperator(L, k, epsB, alpha);
  const tol = pr.tol ?? 1e-10;
  const sol = bicgstab(A, rhs, tol, pr.maxIter ?? 500, pr.onIteration);
  if (sol.cancelled) return fail("cancelled");
  const p = sol.x;
  // C_ext and dipole absorption
  const e0 = pr.incident.kind === "plane" ? pr.incident.e0 ?? 1 : 1;
  const Iinc = (e0 * e0 * Math.sqrt(epsB)) / (2 * ETA0);
  const w = pr.k0 * C0;
  let ext = 0, absd = 0;
  for (let j = 0; j < N; j++) {
    let s = cx(0), pp = 0;
    for (let a = 0; a < 3; a++) {
      const pj = cx(p[6 * j + 2 * a], p[6 * j + 2 * a + 1]);
      s = add(s, mul(cx(einc[6 * j + 2 * a], -einc[6 * j + 2 * a + 1]), pj));
      pp += abs2(pj);
    }
    ext += -(w / 2) * s.im;
    // absorbed by dipole j: −(ω/2) Im(E_loc*·p) − P_rad with E_loc = p/α  ⇒ Im(|p|²/α*) …
    const inv = div(cx(1), conj(alpha[j]));
    absd += -(w / 2) * pp * inv.im - (w * k ** 3 * pp) / (12 * Math.PI * EPS0 * epsB);
  }
  return { ok: true, N, k, p, pos, alpha, einc, iterations: sol.it, residuals: sol.res, converged: sol.trueResidual < 10 * tol, Cext: ext / Iinc, CabsDipole: absd / Iinc, elapsedMs: (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0, problem: pr, trueResidual: sol.trueResidual };
}

const dipoleP = (s: DdaSolution, j: number): Cx[] => [0, 1, 2].map((a) => cx(s.p[6 * j + 2 * a], s.p[6 * j + 2 * a + 1]));

/** Scattered field at an observation point outside every cell (direct sum). */
export function ddaScattered(s: DdaSolution, r: V3): Cx[] {
  const epsB = s.problem.epsB ?? 1;
  const out = [cx(0), cx(0), cx(0)];
  for (let j = 0; j < s.N; j++) {
    const G = greenTensor([r[0] - s.pos[3 * j], r[1] - s.pos[3 * j + 1], r[2] - s.pos[3 * j + 2]], s.k, epsB);
    const T = [[G[0], G[3], G[4]], [G[3], G[1], G[5]], [G[4], G[5], G[2]]];
    const pj = dipoleP(s, j);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) out[a] = add(out[a], mul(T[a][b], pj[b]));
  }
  return out;
}

/** C_sca by far-field angular integration of the dipole-array radiation (independent of C_ext − C_abs). */
export function ddaCsca(s: DdaSolution, nt = 48, np = 64): number {
  const epsB = s.problem.epsB ?? 1;
  const e0 = s.problem.incident.kind === "plane" ? s.problem.incident.e0 ?? 1 : 1;
  // far field: Ẽ ~ e^{−jkr}/r · k²/(4π ε0 ε_b) (𝟙 − n̂n̂) Σ p̃_j e^{+jk n̂·r_j};  dP/dΩ = r²|Ẽ|²/(2η)
  const eta = ETA0 / Math.sqrt(epsB);
  const g = glN(nt);
  let acc = 0;
  for (let it = 0; it < nt; it++) {
    const ct = g.x[it], st = Math.sqrt(1 - ct * ct);
    for (let ip = 0; ip < np; ip++) {
      const ph = (2 * Math.PI * (ip + 0.5)) / np;
      const n: V3 = [st * Math.cos(ph), st * Math.sin(ph), ct];
      let Sx = cx(0), Sy = cx(0), Sz = cx(0);
      for (let j = 0; j < s.N; j++) {
        const arg = s.k * (n[0] * s.pos[3 * j] + n[1] * s.pos[3 * j + 1] + n[2] * s.pos[3 * j + 2]);
        const f = cx(Math.cos(arg), Math.sin(arg));
        Sx = add(Sx, mul(f, cx(s.p[6 * j], s.p[6 * j + 1])));
        Sy = add(Sy, mul(f, cx(s.p[6 * j + 2], s.p[6 * j + 3])));
        Sz = add(Sz, mul(f, cx(s.p[6 * j + 4], s.p[6 * j + 5])));
      }
      const nd = add(add(scl(Sx, n[0]), scl(Sy, n[1])), scl(Sz, n[2]));
      const tx = sub(Sx, scl(nd, n[0])), ty = sub(Sy, scl(nd, n[1])), tz = sub(Sz, scl(nd, n[2]));
      const amp = (s.k * s.k) / (4 * Math.PI * EPS0 * epsB);
      acc += g.w[it] * ((2 * Math.PI) / np) * amp * amp * (abs2(tx) + abs2(ty) + abs2(tz));
    }
  }
  const P = acc / (2 * eta);
  const Iinc = (e0 * e0) / (2 * eta);
  return P / Iinc;
}

/** Absorption from the macroscopic cell field: ½ωε0ε″ Σ|Ẽ_j|² d³ / I (discretization-consistency check). */
export function ddaCabsVolume(s: DdaSolution): number {
  const L = s.problem.lattice;
  const epsB = s.problem.epsB ?? 1;
  const e0 = s.problem.incident.kind === "plane" ? s.problem.incident.e0 ?? 1 : 1;
  const w = s.problem.k0 * C0;
  let acc = 0;
  for (let j = 0; j < s.N; j++) {
    const epsI = -L.eps[j].im;
    if (!(epsI > 0)) continue;
    const chi = scl(sub(L.eps[j], cx(epsB)), EPS0 * L.d ** 3);
    let e2 = 0;
    for (const pc of dipoleP(s, j)) e2 += abs2(div(pc, chi));
    acc += 0.5 * w * EPS0 * epsI * e2 * L.d ** 3;
  }
  return acc / ((e0 * e0 * Math.sqrt(epsB)) / (2 * ETA0));
}

function glN(n: number) {
  const x: number[] = [], w: number[] = [];
  for (let i = 1; i <= n; i++) {
    let z = Math.cos((Math.PI * (i - 0.25)) / (n + 0.5));
    for (let it = 0; it < 100; it++) {
      let p1 = 1, p2 = 0;
      for (let j = 1; j <= n; j++) { const p3 = p2; p2 = p1; p1 = ((2 * j - 1) * z * p2 - (j - 1) * p3) / j; }
      const pp = (n * (z * p1 - p2)) / (z * z - 1);
      const dz = p1 / pp;
      z -= dz;
      if (Math.abs(dz) < 1e-15) { x.push(z); w.push(2 / ((1 - z * z) * pp * pp)); break; }
    }
  }
  return { x, w };
}

/* ------------------------------------------------------------------------------------ CC-R2-C4 diagnostics */

/** Macroscopic cell field Ẽ_j = p̃_j /(ε0(ε_s − ε_b) d³) (the field compared with the Mie internal field). */
export function ddaCellField(s: DdaSolution, j: number): Cx[] {
  const L = s.problem.lattice;
  const chi = scl(sub(L.eps[j], cx(s.problem.epsB ?? 1)), EPS0 * L.d ** 3);
  return dipoleP(s, j).map((pc) => div(pc, chi));
}

/** Exciting (local) field at cell j: incident + field of all other dipoles = p̃_j/α_j. */
export function ddaLocalField(s: DdaSolution, j: number): { inc: Cx[]; others: Cx[]; total: Cx[] } {
  const inc = [0, 1, 2].map((a) => cx(s.einc[6 * j + 2 * a], s.einc[6 * j + 2 * a + 1]));
  const total = dipoleP(s, j).map((pc) => div(pc, s.alpha[j]));
  return { inc, others: total.map((t, a) => sub(t, inc[a])), total };
}

const vacuumOnly = (s: DdaSolution) => {
  if ((s.problem.epsB ?? 1) !== 1) throw new Error("stress / H fields: vacuum background only (ε_b = 1)");
};

/** Scattered E (V/m) and H (A/m) of the dipole array at r (outside every cell); vacuum background only.
 *  H of a dipole, e^{+jωt}: H = (ωk/4π)(R̂ × p̃) e^{−jkR}/R (1 − j/(kR)). */
export function ddaScatteredEH(s: DdaSolution, r: V3): { E: Cx[]; H: Cx[] } {
  vacuumOnly(s);
  const E = ddaScattered(s, r);
  const H = [cx(0), cx(0), cx(0)];
  const w = s.problem.k0 * C0, k = s.k;
  for (let j = 0; j < s.N; j++) {
    const R: V3 = [r[0] - s.pos[3 * j], r[1] - s.pos[3 * j + 1], r[2] - s.pos[3 * j + 2]];
    const d = Math.hypot(...R);
    const u = R.map((v) => v / d);
    const p = dipoleP(s, j);
    const cr = [sub(scl(p[2], u[1]), scl(p[1], u[2])), sub(scl(p[0], u[2]), scl(p[2], u[0])), sub(scl(p[1], u[0]), scl(p[0], u[1]))];
    const f = scl(mul(cx(Math.cos(k * d), -Math.sin(k * d)), cx(1, -1 / (k * d))), (w * k) / (4 * Math.PI * d));
    for (let a = 0; a < 3; a++) H[a] = add(H[a], mul(cr[a], f));
  }
  return { E, H };
}

/** Incident E and H at r: plane wave (H = d̂ × E/η0) or point dipoles (vacuum). */
export function incidentEH(s: DdaSolution, r: V3): { E: Cx[]; H: Cx[] } {
  vacuumOnly(s);
  const inc = s.problem.incident;
  const E = incidentAt(inc, r, s.k, 1);
  if (inc.kind === "plane") {
    const d = inc.dir;
    return { E, H: [sub(scl(E[2], d[1]), scl(E[1], d[2])), sub(scl(E[0], d[2]), scl(E[2], d[0])), sub(scl(E[1], d[0]), scl(E[0], d[1]))].map((c) => scl(c, 1 / ETA0)) };
  }
  const H = [cx(0), cx(0), cx(0)];
  const w = s.problem.k0 * C0, k = s.k;
  for (const dp of inc.dipoles) {
    const R: V3 = [r[0] - dp.r[0], r[1] - dp.r[1], r[2] - dp.r[2]];
    const dd = Math.hypot(...R);
    const u = R.map((v) => v / dd);
    const p = dp.p;
    const cr = [sub(scl(p[2], u[1]), scl(p[1], u[2])), sub(scl(p[0], u[2]), scl(p[2], u[0])), sub(scl(p[1], u[0]), scl(p[0], u[1]))];
    const f = scl(mul(cx(Math.cos(k * dd), -Math.sin(k * dd)), cx(1, -1 / (k * dd))), (w * k) / (4 * Math.PI * dd));
    for (let a = 0; a < 3; a++) H[a] = add(H[a], mul(cr[a], f));
  }
  return { E, H };
}

export type StressResult = { F: V3; torque: V3; Fincident: V3; Rs: number; nodes: number };

/**
 * Time-averaged force and torque on everything inside a sphere of radius Rs about `centre`, from the vacuum
 * Maxwell stress tensor ⟨T⟩ = ½Re[ε0ẼẼ* + μ0H̃H̃* − ½(ε0|Ẽ|² + μ0|H̃|²)𝟙] integrated over the sphere
 * (Gauss–Legendre in θ, uniform in φ). The sphere must lie in vacuum, enclose the whole material region and NO
 * source. `Fincident` is the same integral of the incident field alone (should vanish: sources outside).
 */
export function ddaStress(s: DdaSolution, Rs: number, centre: V3 = [0, 0, 0], nt = 24, np = 48): StressResult {
  vacuumOnly(s);
  for (let j = 0; j < s.N; j++) if (Math.hypot(s.pos[3 * j] - centre[0], s.pos[3 * j + 1] - centre[1], s.pos[3 * j + 2] - centre[2]) > Rs - s.problem.lattice.d) throw new Error("stress sphere must enclose the region with clearance ≥ d");
  if (s.problem.incident.kind === "dipoles") for (const d of s.problem.incident.dipoles) if (Math.hypot(d.r[0] - centre[0], d.r[1] - centre[1], d.r[2] - centre[2]) < Rs) throw new Error("stress sphere encloses a source: refused (material force only)");
  const g = glN(nt);
  const F: V3 = [0, 0, 0], Tq: V3 = [0, 0, 0], Fi: V3 = [0, 0, 0];
  const tens = (E: Cx[], H: Cx[], n: V3): V3 => {
    const e2 = abs2(E[0]) + abs2(E[1]) + abs2(E[2]), h2 = abs2(H[0]) + abs2(H[1]) + abs2(H[2]);
    const En = add(add(scl(E[0], n[0]), scl(E[1], n[1])), scl(E[2], n[2]));
    const Hn = add(add(scl(H[0], n[0]), scl(H[1], n[1])), scl(H[2], n[2]));
    const out: V3 = [0, 0, 0];
    for (let a = 0; a < 3; a++) out[a] = 0.5 * (EPS0 * mul(E[a], conj(En)).re + MU0 * mul(H[a], conj(Hn)).re - 0.5 * (EPS0 * e2 + MU0 * h2) * n[a]);
    return out;
  };
  for (let it = 0; it < nt; it++) {
    const ct = g.x[it], st = Math.sqrt(1 - ct * ct);
    for (let ip = 0; ip < np; ip++) {
      const ph = (2 * Math.PI * (ip + 0.5)) / np;
      const n: V3 = [st * Math.cos(ph), st * Math.sin(ph), ct];
      const r: V3 = [centre[0] + Rs * n[0], centre[1] + Rs * n[1], centre[2] + Rs * n[2]];
      const inc = incidentEH(s, r), sc = ddaScatteredEH(s, r);
      const E = inc.E.map((e, a) => add(e, sc.E[a])), H = inc.H.map((h, a) => add(h, sc.H[a]));
      const t = tens(E, H, n), ti = tens(inc.E, inc.H, n);
      const wgt = g.w[it] * ((2 * Math.PI) / np) * Rs * Rs;
      const rr: V3 = [Rs * n[0], Rs * n[1], Rs * n[2]];
      for (let a = 0; a < 3; a++) { F[a] += wgt * t[a]; Fi[a] += wgt * ti[a]; }
      Tq[0] += wgt * (rr[1] * t[2] - rr[2] * t[1]); Tq[1] += wgt * (rr[2] * t[0] - rr[0] * t[2]); Tq[2] += wgt * (rr[0] * t[1] - rr[1] * t[0]);
    }
  }
  return { F, torque: Tq, Fincident: Fi, Rs, nodes: nt * np };
}

/**
 * Coupled-dipole force (independent algebraic path; Hoekstra, Frijlink, Waters & Sloot 2001):
 *   ⟨F⟩ = ½ Re Σ_j Σ_a p̃_ja* ∇Ẽ_exc,a(r_j)     (equivalently ½Re Σ (p̃_j*·∇)… for the field derivative)
 * with Ẽ_exc = incident + field of all OTHER dipoles; derivatives by central differences of the analytic
 * fields (step h = 1e-4 d). O(N²); for verification on small N only.
 */
export function ddaDipoleForce(s: DdaSolution): V3 {
  const h = 1e-4 * s.problem.lattice.d;
  const epsB = s.problem.epsB ?? 1;
  const exc = (r: V3, skip: number): Cx[] => {
    const E = incidentAt(s.problem.incident, r, s.k, epsB);
    for (let i = 0; i < s.N; i++) {
      if (i === skip) continue;
      const G = greenTensor([r[0] - s.pos[3 * i], r[1] - s.pos[3 * i + 1], r[2] - s.pos[3 * i + 2]], s.k, epsB);
      const T = [[G[0], G[3], G[4]], [G[3], G[1], G[5]], [G[4], G[5], G[2]]];
      const p = dipoleP(s, i);
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) E[a] = add(E[a], mul(T[a][b], p[b]));
    }
    return E;
  };
  const F: V3 = [0, 0, 0];
  for (let j = 0; j < s.N; j++) {
    const r0: V3 = [s.pos[3 * j], s.pos[3 * j + 1], s.pos[3 * j + 2]];
    const p = dipoleP(s, j);
    for (let c = 0; c < 3; c++) {
      const rp: V3 = [...r0] as V3, rm: V3 = [...r0] as V3;
      rp[c] += h; rm[c] -= h;
      const Ep = exc(rp, j), Em = exc(rm, j);
      let acc = 0;
      for (let a = 0; a < 3; a++) acc += mul(conj(p[a]), scl(sub(Ep[a], Em[a]), 1 / (2 * h))).re;
      F[c] += 0.5 * acc;
    }
  }
  return F;
}
