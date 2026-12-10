/**
 * Angular harmonic spectroscopy (TRIAD CC-R1B). Diagnostics only.
 *
 * Reads fields through a sampler. The kernel sampler calls fields.ts fieldAt and writes nothing
 * back into dipoles, Maxwell, QED, the controller, or the integrator. Synthetic samplers let the
 * mathematics be tested without the electromagnetic kernel.
 *
 * Conventions
 *   Phasor F̃(x); instantaneous F(x, t) = Re(F̃(x) e^{+jωt}) (fields.ts, topology.instantOf).
 *   Axis n̂ (unit), origin o. u1 = unit(e1 − (e1·n̂)n̂), u2 = n̂ × u1, so (u1, u2, n̂) is right-handed
 *   about +n̂ whatever the handedness of the caller's (e1, e2, n).
 *   Azimuth φ is measured right-handed about +n̂ from u1.
 *   R = rotation by δ = 2π/3 about +n̂ through o (Rodrigues, right-handed).
 *
 * q-class projection (vector-covariant: R acts on the vector, not only on the point)
 *   P_q F̃ (p) = (1/3) Σ_{m=0..2} e^{−j q m δ} R^{−m} F̃(R^m p),   q ∈ {0, +1, −1}
 *   Each P_q F̃ satisfies P_q F̃(Rp) = e^{j q δ} R P_q F̃(p) (the R1A q-class relation).
 *   Σ_q P_q = 1 (reconstruction); P_q P_q = P_q (idempotence); P_q P_q' = 0 (q ≠ q').
 *   Orthogonality ⟨P_q F, P_q' F⟩ = 0 holds for the sampling norm that sums over complete orbits
 *   {p, Rp, R²p}. Samples are therefore generated orbit-closed, and an orbit is excluded as a
 *   whole when any of its three points is excluded.
 *   Sampled class weight w_q = Σ_orbits Σ_m |P_q F̃(R^m p)|² / Σ_orbits Σ_m |F̃(R^m p)|².
 *   This is a weight over the sample set, not a field energy (no volume integral, no ε0/μ0).
 *
 * Angular Fourier on a ring p(φ) = o + ρ(cos φ u1 + sin φ u2) + z n̂, co-rotating cylindrical basis
 *   ρ̂ = cos φ u1 + sin φ u2,  φ̂ = −sin φ u1 + cos φ u2,  ẑ = n̂
 *   F_c(φ) = ĉ · F̃(p(φ))  (complex components, no conjugation), c ∈ {ρ, φ, z}
 *   F_c(φ) = Σ_m a_{c,m} e^{+j m φ},  a_{c,m} = (1/N) Σ_k F_c(φ_k) e^{−j m φ_k}
 *   In the co-rotating basis the q-class relation becomes F_c(φ + δ) = e^{j q δ} F_c(φ), which
 *   allows only m ≡ q (mod 3). Cartesian components of the same field do not obey that rule:
 *   x ± jy shift m by ∓1.
 *   Pattern motion: with e^{+jωt}, the term Re(a e^{j(mφ + ωt)}) has constant phase on φ = −ωt/m,
 *   so m > 0 moves in the −φ sense at angular rate ω/|m|. The sign flips in the e^{−iωt} convention.
 *
 * Distinctions kept in every text: source phase winding (emitter ordering), angular field
 * harmonics a_{c,m}, sampled angular spectral weight, and electromagnetic orbital angular momentum.
 * No OAM flux is computed here.
 */

import { MU0, fieldAt, type Dipole, type Vec } from "./fields.ts";

export type CV = { xr: number; xi: number; yr: number; yi: number; zr: number; zi: number };
export type C1 = { re: number; im: number };
export type Axes = { origin: Vec; e1: Vec; e2: Vec; n: Vec };
export type FieldPair = { E: CV; B: CV };
/** Returns null where the sample is invalid (inside a source exclusion). */
export type Sampler = (p: Vec) => FieldPair | null;

const TAU = Math.PI * 2;
export const DELTA = TAU / 3;

export const ZERO_CV: CV = { xr: 0, xi: 0, yr: 0, yi: 0, zr: 0, zi: 0 };

function unit(v: Vec): Vec {
  const L = Math.hypot(v.x, v.y, v.z);
  return L > 0 ? { x: v.x / L, y: v.y / L, z: v.z / L } : { x: 0, y: 0, z: 1 };
}
function dot(a: Vec, b: Vec) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}
function cross(a: Vec, b: Vec): Vec {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

export function frameOf(axes: Axes) {
  const n = unit(axes.n);
  const d = dot(axes.e1, n);
  const u1 = unit({ x: axes.e1.x - d * n.x, y: axes.e1.y - d * n.y, z: axes.e1.z - d * n.z });
  const u2 = cross(n, u1);
  return { o: axes.origin, n, u1, u2 };
}

export function rotV(v: Vec, k: Vec, ang: number): Vec {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const kd = dot(k, v);
  const kx = cross(k, v);
  return { x: v.x * c + kx.x * s + k.x * kd * (1 - c), y: v.y * c + kx.y * s + k.y * kd * (1 - c), z: v.z * c + kx.z * s + k.z * kd * (1 - c) };
}

export function rotP(p: Vec, o: Vec, k: Vec, ang: number): Vec {
  const r = rotV({ x: p.x - o.x, y: p.y - o.y, z: p.z - o.z }, k, ang);
  return { x: o.x + r.x, y: o.y + r.y, z: o.z + r.z };
}

export function rotCV(v: CV, k: Vec, ang: number): CV {
  const re = rotV({ x: v.xr, y: v.yr, z: v.zr }, k, ang);
  const im = rotV({ x: v.xi, y: v.yi, z: v.zi }, k, ang);
  return { xr: re.x, xi: im.x, yr: re.y, yi: im.y, zr: re.z, zi: im.z };
}

export function scaleCV(v: CV, re: number, im: number): CV {
  const m = (a: number, b: number) => [a * re - b * im, a * im + b * re];
  const [xr, xi] = m(v.xr, v.xi);
  const [yr, yi] = m(v.yr, v.yi);
  const [zr, zi] = m(v.zr, v.zi);
  return { xr, xi, yr, yi, zr, zi };
}

export function addCV(a: CV, b: CV): CV {
  return { xr: a.xr + b.xr, xi: a.xi + b.xi, yr: a.yr + b.yr, yi: a.yi + b.yi, zr: a.zr + b.zr, zi: a.zi + b.zi };
}

export function subCV(a: CV, b: CV): CV {
  return { xr: a.xr - b.xr, xi: a.xi - b.xi, yr: a.yr - b.yr, yi: a.yi - b.yi, zr: a.zr - b.zr, zi: a.zi - b.zi };
}

export function norm2CV(v: CV) {
  return v.xr * v.xr + v.xi * v.xi + v.yr * v.yr + v.yi * v.yi + v.zr * v.zr + v.zi * v.zi;
}

/** Hermitian inner product Σ a · conj(b). */
export function innerCV(a: CV, b: CV): C1 {
  return {
    re: a.xr * b.xr + a.xi * b.xi + a.yr * b.yr + a.yi * b.yi + a.zr * b.zr + a.zi * b.zi,
    im: a.xi * b.xr - a.xr * b.xi + a.yi * b.yr - a.yr * b.yi + a.zi * b.zr - a.zr * b.zi,
  };
}

/** Complex component c · F̃ with a real unit vector c. */
export function compOf(v: CV, c: Vec): C1 {
  return { re: v.xr * c.x + v.yr * c.y + v.zr * c.z, im: v.xi * c.x + v.yi * c.y + v.zi * c.z };
}

export function kernelSampler(dipoles: Dipole[], freqHz: number): Sampler {
  return (p) => {
    const f = fieldAt(dipoles, p, freqHz);
    if (f.invalid) return null;
    return {
      E: { xr: f.exR, xi: f.exI, yr: f.eyR, yi: f.eyI, zr: f.ezR, zi: f.ezI },
      B: { xr: MU0 * f.hxR, xi: MU0 * f.hxI, yr: MU0 * f.hyR, yi: MU0 * f.hyI, zr: MU0 * f.hzR, zi: MU0 * f.hzI },
    };
  };
}

export function nearestLive(p: Vec, dipoles: Dipole[]) {
  let best = Infinity;
  for (const d of dipoles) if (!d.dark && d.pAmp > 0) best = Math.min(best, Math.hypot(p.x - d.x, p.y - d.y, p.z - d.z));
  return best;
}

export type QClass = 0 | 1 | -1;
export const Q_CLASSES: QClass[] = [0, 1, -1];

export function qOfM(m: number): QClass {
  const r = ((m % 3) + 3) % 3;
  return r === 0 ? 0 : r === 1 ? 1 : -1;
}

/** P_q applied to the three-sample orbit values F̃(R^m p), m = 0, 1, 2; returns P_q F̃ at R^m p. */
export function projectOrbit(values: CV[], k: Vec, q: QClass): CV[] {
  const base = (() => {
    let acc = ZERO_CV;
    for (let m = 0; m < 3; m++) {
      const back = rotCV(values[m], k, -m * DELTA);
      acc = addCV(acc, scaleCV(back, Math.cos(-q * m * DELTA) / 3, Math.sin(-q * m * DELTA) / 3));
    }
    return acc;
  })();
  return [0, 1, 2].map((m) => scaleCV(rotCV(base, k, m * DELTA), Math.cos(q * m * DELTA), Math.sin(q * m * DELTA)));
}

export type OrbitPlan = { rings: number[]; lifts: number[]; perSector: number; angle0: number; halo: number };
export const DEFAULT_ORBIT_PLAN: OrbitPlan = { rings: [0.35, 0.7, 1.3], lifts: [-0.25, 0.25], perSector: 8, angle0: 0.07, halo: 7 };

/** Orbit-closed sample set: each base point and its images under R and R². */
export function orbitBases(axes: Axes, radius: number, plan: OrbitPlan): Vec[] {
  const f = frameOf(axes);
  const mid = plan.rings[Math.floor(plan.rings.length / 2)] ?? 0.7;
  const rows = plan.rings.map((rho) => ({ rho, w: 0 })).concat(plan.lifts.map((w) => ({ rho: mid, w })));
  const out: Vec[] = [];
  for (const row of rows) {
    for (let i = 0; i < plan.perSector; i++) {
      const a = plan.angle0 + (i / plan.perSector) * DELTA;
      const r = row.rho * radius;
      out.push({
        x: f.o.x + r * (Math.cos(a) * f.u1.x + Math.sin(a) * f.u2.x) + row.w * radius * f.n.x,
        y: f.o.y + r * (Math.cos(a) * f.u1.y + Math.sin(a) * f.u2.y) + row.w * radius * f.n.y,
        z: f.o.z + r * (Math.cos(a) * f.u1.z + Math.sin(a) * f.u2.z) + row.w * radius * f.n.z,
      });
    }
  }
  return out;
}

export type ClassStats = {
  evaluated: boolean;
  weights: Record<"0" | "1" | "-1", number>;
  total: number;
  /** max over samples |Σ_q P_q F − F| / max |F| */
  reconstruction: number;
  /** max over q of |P_q P_q F − P_q F| / max |F| */
  idempotence: number;
  /** max over q ≠ q' of |⟨P_q F, P_q' F⟩| / Σ|F|² (orbit-summed norm) */
  orthogonality: number;
  dominant: QClass | null;
  /** True when one class holds ≥ 1 − 1e-9 of the sampled weight. Not a symmetry claim on its own. */
  pure: boolean;
};

export type QDecomposition = {
  evaluated: boolean;
  orbits: number;
  excludedOrbits: number;
  E: ClassStats;
  B: ClassStats;
  /** Dominant class differs between E and B, or any weight differs by more than 0.05. */
  disagreement: boolean;
  disagreementText: string;
  text: string;
};

function emptyStats(): ClassStats {
  return { evaluated: false, weights: { "0": Number.NaN, "1": Number.NaN, "-1": Number.NaN }, total: 0, reconstruction: Number.NaN, idempotence: Number.NaN, orthogonality: Number.NaN, dominant: null, pure: false };
}

function classStats(orbits: CV[][], k: Vec): ClassStats {
  if (orbits.length === 0) return emptyStats();
  let total = 0;
  let maxF = 0;
  for (const o of orbits) for (const v of o) {
    total += norm2CV(v);
    maxF = Math.max(maxF, Math.sqrt(norm2CV(v)));
  }
  if (!(total > 0) || !Number.isFinite(total)) return emptyStats();
  const w: Record<string, number> = { "0": 0, "1": 0, "-1": 0 };
  let recon = 0;
  let idem = 0;
  const cross: Record<string, C1> = { "0|1": { re: 0, im: 0 }, "0|-1": { re: 0, im: 0 }, "1|-1": { re: 0, im: 0 } };
  for (const o of orbits) {
    const parts = Q_CLASSES.map((q) => projectOrbit(o, k, q));
    for (let m = 0; m < 3; m++) {
      let sum = ZERO_CV;
      for (let i = 0; i < 3; i++) {
        w[String(Q_CLASSES[i])] += norm2CV(parts[i][m]);
        sum = addCV(sum, parts[i][m]);
      }
      recon = Math.max(recon, Math.sqrt(norm2CV(subCV(sum, o[m]))) / maxF);
      for (const [a, b] of [[0, 1], [0, 2], [1, 2]] as const) {
        const key = `${Q_CLASSES[a]}|${Q_CLASSES[b]}`;
        const ip = innerCV(parts[a][m], parts[b][m]);
        cross[key].re += ip.re;
        cross[key].im += ip.im;
      }
    }
    for (let i = 0; i < 3; i++) {
      const again = projectOrbit(parts[i], k, Q_CLASSES[i]);
      for (let m = 0; m < 3; m++) idem = Math.max(idem, Math.sqrt(norm2CV(subCV(again[m], parts[i][m]))) / maxF);
    }
  }
  const weights = { "0": w["0"] / total, "1": w["1"] / total, "-1": w["-1"] / total };
  const ortho = Math.max(...Object.values(cross).map((c) => Math.hypot(c.re, c.im) / total));
  const ranked = Q_CLASSES.slice().sort((a, b) => weights[String(b) as "0"] - weights[String(a) as "0"]);
  const dominant = ranked[0];
  return {
    evaluated: true,
    weights,
    total,
    reconstruction: recon,
    idempotence: idem,
    orthogonality: ortho,
    dominant,
    pure: weights[String(dominant) as "0"] >= 1 - 1e-9,
  };
}

const pct = (x: number) => (Number.isFinite(x) ? `${(x * 100).toFixed(x > 0.999 || x < 0.001 ? 4 : 1)}%` : "—");

export function weightsText(s: ClassStats) {
  if (!s.evaluated) return "not evaluated";
  return `q0 ${pct(s.weights["0"])} · q+1 ${pct(s.weights["1"])} · q−1 ${pct(s.weights["-1"])}`;
}

/** Discrete C3 class decomposition of E and B over an orbit-closed sample set. */
export function qDecompose(sampler: Sampler, axes: Axes, radius: number, dipoles: Dipole[] | null, plan: OrbitPlan = DEFAULT_ORBIT_PLAN): QDecomposition {
  const f = frameOf(axes);
  const bases = orbitBases(axes, radius, plan);
  const eOrb: CV[][] = [];
  const bOrb: CV[][] = [];
  let excluded = 0;
  for (const p of bases) {
    const pts = [0, 1, 2].map((m) => rotP(p, f.o, f.n, m * DELTA));
    if (dipoles && pts.some((q) => nearestLive(q, dipoles) < plan.halo)) {
      excluded++;
      continue;
    }
    const s = pts.map((q) => sampler(q));
    if (s.some((x) => x == null)) {
      excluded++;
      continue;
    }
    eOrb.push(s.map((x) => x!.E));
    bOrb.push(s.map((x) => x!.B));
  }
  const E = classStats(eOrb, f.n);
  const B = classStats(bOrb, f.n);
  const evaluated = E.evaluated || B.evaluated;
  let disagreement = false;
  let disagreementText = "E and B were not both evaluated.";
  if (E.evaluated && B.evaluated) {
    const maxDiff = Math.max(...(["0", "1", "-1"] as const).map((key) => Math.abs(E.weights[key] - B.weights[key])));
    disagreement = E.dominant !== B.dominant || maxDiff > 0.05;
    disagreementText = disagreement
      ? `E and B disagree: dominant E class q = ${E.dominant}, B class q = ${B.dominant}, largest weight difference ${(maxDiff * 100).toFixed(1)} points.`
      : `E and B agree to within ${(maxDiff * 100).toFixed(2)} weight points.`;
  }
  const text = !evaluated
    ? `q-class decomposition not evaluated (${excluded} of ${bases.length} orbits excluded, or zero field).`
    : `Sampled q-class weights over ${eOrb.length} complete orbits (${excluded} excluded as whole orbits). E: ${weightsText(E)}. B: ${weightsText(B)}. ${disagreementText} These are weights over the sample set, not field energies. A dominant class is not an exact symmetry unless the R1A residual test passes.`;
  return { evaluated, orbits: eOrb.length, excludedOrbits: excluded, E, B, disagreement, disagreementText, text };
}

/* ------------------------------------------------------------------ ring spectra */

export type Component = "rho" | "phi" | "z";
export const COMPONENTS: Component[] = ["rho", "phi", "z"];

export type RingSpec = { rho: number; z: number };

export type ComponentSpectrum = { m: number[]; re: Float64Array; im: Float64Array };

export type RingSpectrum = {
  N: number;
  /** Highest |m| represented. For full rings M = floor((N − 1)/2). */
  M: number;
  method: "fft" | "lsq" | "none";
  masked: number;
  E: Record<Component, ComponentSpectrum>;
  B: Record<Component, ComponentSpectrum>;
  /** Relative on-sample reconstruction residual (E, B): truncation at M, for example the Nyquist bin. */
  onSample: { E: number; B: number };
  /** Relative residual at midpoints φ_k + π/N not used in the fit. */
  offSample: { E: number; B: number };
  /** Fraction of spectral power in 0.75 M < |m| ≤ M (aliasing/leakage indicator). */
  edgeFraction: { E: number; B: number };
  note: string;
};

export function ringPoint(axes: Axes, ring: RingSpec, radius: number, phi: number): { p: Vec; rho: Vec; phiHat: Vec; z: Vec } {
  const f = frameOf(axes);
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  const rhoHat = { x: c * f.u1.x + s * f.u2.x, y: c * f.u1.y + s * f.u2.y, z: c * f.u1.z + s * f.u2.z };
  const phiHat = { x: -s * f.u1.x + c * f.u2.x, y: -s * f.u1.y + c * f.u2.y, z: -s * f.u1.z + c * f.u2.z };
  const r = ring.rho * radius;
  return {
    p: { x: f.o.x + r * rhoHat.x + ring.z * radius * f.n.x, y: f.o.y + r * rhoHat.y + ring.z * radius * f.n.y, z: f.o.z + r * rhoHat.z + ring.z * radius * f.n.z },
    rho: rhoHat,
    phiHat,
    z: f.n,
  };
}

/** In-place radix-2 complex FFT, forward sign e^{−j2πkn/N}. N must be a power of two. */
export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const ai = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k + len / 2] = re[i + k] - ar;
        im[i + k + len / 2] = im[i + k] - ai;
        re[i + k] += ar;
        im[i + k] += ai;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

/** Solve a complex linear system A x = b (dense, partial pivoting). Returns null if singular. */
function csolve(Ar: number[][], Ai: number[][], br: number[], bi: number[]): { re: number[]; im: number[]; cond: number } | null {
  const n = br.length;
  let pmax = 0;
  let pmin = Infinity;
  for (let c = 0; c < n; c++) {
    let piv = c;
    let best = 0;
    for (let r = c; r < n; r++) {
      const m = Math.hypot(Ar[r][c], Ai[r][c]);
      if (m > best) {
        best = m;
        piv = r;
      }
    }
    if (!(best > 0)) return null;
    pmax = Math.max(pmax, best);
    pmin = Math.min(pmin, best);
    [Ar[c], Ar[piv]] = [Ar[piv], Ar[c]];
    [Ai[c], Ai[piv]] = [Ai[piv], Ai[c]];
    [br[c], br[piv]] = [br[piv], br[c]];
    [bi[c], bi[piv]] = [bi[piv], bi[c]];
    const dr = Ar[c][c];
    const di = Ai[c][c];
    const den = dr * dr + di * di;
    for (let r = c + 1; r < n; r++) {
      const fr = (Ar[r][c] * dr + Ai[r][c] * di) / den;
      const fi = (Ai[r][c] * dr - Ar[r][c] * di) / den;
      for (let k = c; k < n; k++) {
        Ar[r][k] -= fr * Ar[c][k] - fi * Ai[c][k];
        Ai[r][k] -= fr * Ai[c][k] + fi * Ar[c][k];
      }
      br[r] -= fr * br[c] - fi * bi[c];
      bi[r] -= fr * bi[c] + fi * br[c];
    }
  }
  const xr = new Array(n).fill(0);
  const xi = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sr = br[r];
    let si = bi[r];
    for (let k = r + 1; k < n; k++) {
      sr -= Ar[r][k] * xr[k] - Ai[r][k] * xi[k];
      si -= Ar[r][k] * xi[k] + Ai[r][k] * xr[k];
    }
    const dr = Ar[r][r];
    const di = Ai[r][r];
    const den = dr * dr + di * di;
    xr[r] = (sr * dr + si * di) / den;
    xi[r] = (si * dr - sr * di) / den;
  }
  return { re: xr, im: xi, cond: pmax / pmin };
}

/** Least-squares fit of Σ_{|m|≤M} a_m e^{jmφ} to samples at arbitrary φ (masked rings). */
export function lsqHarmonics(phis: number[], re: number[], im: number[], M: number) {
  const n = 2 * M + 1;
  const Ar = Array.from({ length: n }, () => new Array(n).fill(0));
  const Ai = Array.from({ length: n }, () => new Array(n).fill(0));
  const br = new Array(n).fill(0);
  const bi = new Array(n).fill(0);
  for (let s = 0; s < phis.length; s++) {
    for (let a = 0; a < n; a++) {
      const ma = a - M;
      const ca = Math.cos(ma * phis[s]);
      const sa = -Math.sin(ma * phis[s]);
      br[a] += re[s] * ca - im[s] * sa;
      bi[a] += re[s] * sa + im[s] * ca;
      for (let b = 0; b < n; b++) {
        const d = (b - M - ma) * phis[s];
        Ar[a][b] += Math.cos(d);
        Ai[a][b] += Math.sin(d);
      }
    }
  }
  return csolve(Ar, Ai, br, bi);
}

function emptySpec(): Record<Component, ComponentSpectrum> {
  const e = () => ({ m: [], re: new Float64Array(0), im: new Float64Array(0) });
  return { rho: e(), phi: e(), z: e() };
}

/** Evaluate Σ a_m e^{jmφ}. */
export function synth(spec: ComponentSpectrum, phi: number): C1 {
  let re = 0;
  let im = 0;
  for (let i = 0; i < spec.m.length; i++) {
    const c = Math.cos(spec.m[i] * phi);
    const s = Math.sin(spec.m[i] * phi);
    re += spec.re[i] * c - spec.im[i] * s;
    im += spec.re[i] * s + spec.im[i] * c;
  }
  return { re, im };
}

export type RingOptions = { N: number; halo: number; dipoles: Dipole[] | null; lsqMaxM?: number };

/**
 * Spectrum of E and B co-rotating components on one ring.
 * Full rings use the FFT over N uniform samples (N a power of two). Rings with masked samples
 * use least squares on the valid samples only, with M ≤ min(lsqMaxM, (valid − 1)/4). Masked
 * samples are never filled with zeros.
 */
export function ringSpectrum(sampler: Sampler, axes: Axes, radius: number, ring: RingSpec, opt: RingOptions): RingSpectrum {
  const N = opt.N;
  const phis: number[] = [];
  const vals: { E: Record<Component, C1>; B: Record<Component, C1> }[] = [];
  let masked = 0;
  for (let k = 0; k < N; k++) {
    const phi = (k / N) * TAU;
    const g = ringPoint(axes, ring, radius, phi);
    const s = opt.dipoles && nearestLive(g.p, opt.dipoles) < opt.halo ? null : sampler(g.p);
    if (!s) {
      masked++;
      continue;
    }
    phis.push(phi);
    vals.push({
      E: { rho: compOf(s.E, g.rho), phi: compOf(s.E, g.phiHat), z: compOf(s.E, g.z) },
      B: { rho: compOf(s.B, g.rho), phi: compOf(s.B, g.phiHat), z: compOf(s.B, g.z) },
    });
  }
  const none = (note: string): RingSpectrum => ({
    N,
    M: 0,
    method: "none",
    masked,
    E: emptySpec(),
    B: emptySpec(),
    onSample: { E: Number.NaN, B: Number.NaN },
    offSample: { E: Number.NaN, B: Number.NaN },
    edgeFraction: { E: Number.NaN, B: Number.NaN },
    note,
  });
  if (vals.length < 8) return none(`Ring not evaluated: ${masked} of ${N} samples masked by source exclusion.`);
  const out: { E: Record<Component, ComponentSpectrum>; B: Record<Component, ComponentSpectrum> } = { E: emptySpec(), B: emptySpec() };
  let M: number;
  let method: RingSpectrum["method"];
  const parseval = { E: { all: 0, dropped: 0 }, B: { all: 0, dropped: 0 } };
  if (masked === 0 && (N & (N - 1)) === 0) {
    method = "fft";
    M = Math.floor((N - 1) / 2);
    for (const field of ["E", "B"] as const) {
      for (const c of COMPONENTS) {
        const re = new Float64Array(N);
        const im = new Float64Array(N);
        for (let k = 0; k < N; k++) {
          re[k] = vals[k][field][c].re;
          im[k] = vals[k][field][c].im;
        }
        fft(re, im);
        for (let k = 0; k < N; k++) {
          const pk = re[k] * re[k] + im[k] * im[k];
          parseval[field].all += pk;
          const mk = k <= N / 2 ? k : k - N;
          if (Math.abs(mk) > M) parseval[field].dropped += pk;
        }
        const ms: number[] = [];
        const ar = new Float64Array(2 * M + 1);
        const ai = new Float64Array(2 * M + 1);
        for (let m = -M; m <= M; m++) {
          const idx = ((m % N) + N) % N;
          ms.push(m);
          ar[m + M] = re[idx] / N;
          ai[m + M] = im[idx] / N;
        }
        out[field][c] = { m: ms, re: ar, im: ai };
      }
    }
  } else {
    method = "lsq";
    M = Math.max(1, Math.min(opt.lsqMaxM ?? 48, Math.floor((vals.length - 1) / 4)));
    for (const field of ["E", "B"] as const) {
      for (const c of COMPONENTS) {
        const sol = lsqHarmonics(phis, vals.map((v) => v[field][c].re), vals.map((v) => v[field][c].im), M);
        if (!sol) return none("Least-squares harmonic fit was singular on the unmasked samples.");
        const ms: number[] = [];
        for (let m = -M; m <= M; m++) ms.push(m);
        out[field][c] = { m: ms, re: Float64Array.from(sol.re), im: Float64Array.from(sol.im) };
      }
    }
  }
  const resid = (field: "E" | "B", at: number[], getter: (i: number) => Record<Component, C1> | null) => {
    let num = 0;
    let den = 0;
    for (let i = 0; i < at.length; i++) {
      const v = getter(i);
      if (!v) continue;
      for (const c of COMPONENTS) {
        const r = synth(out[field][c], at[i]);
        num += (r.re - v[c].re) ** 2 + (r.im - v[c].im) ** 2;
        den += v[c].re ** 2 + v[c].im ** 2;
      }
    }
    return den > 0 ? Math.sqrt(num / den) : Number.NaN;
  };
  // FFT: on-sample residual by Parseval (power in bins outside |m| ≤ M, i.e. the Nyquist bin). LSQ: direct.
  const onSample =
    method === "fft"
      ? {
          E: parseval.E.all > 0 ? Math.sqrt(parseval.E.dropped / parseval.E.all) : Number.NaN,
          B: parseval.B.all > 0 ? Math.sqrt(parseval.B.dropped / parseval.B.all) : Number.NaN,
        }
      : { E: resid("E", phis, (i) => vals[i].E), B: resid("B", phis, (i) => vals[i].B) };
  const mids: number[] = [];
  const stride = Math.max(1, Math.floor(N / 32));
  for (let k = 0; k < N; k += stride) mids.push(((k + 0.5) / N) * TAU);
  const midVals = mids.map((phi) => {
    const g = ringPoint(axes, ring, radius, phi);
    const s = opt.dipoles && nearestLive(g.p, opt.dipoles) < opt.halo ? null : sampler(g.p);
    if (!s) return null;
    return {
      E: { rho: compOf(s.E, g.rho), phi: compOf(s.E, g.phiHat), z: compOf(s.E, g.z) },
      B: { rho: compOf(s.B, g.rho), phi: compOf(s.B, g.phiHat), z: compOf(s.B, g.z) },
    };
  });
  const offSample = { E: resid("E", mids, (i) => midVals[i]?.E ?? null), B: resid("B", mids, (i) => midVals[i]?.B ?? null) };
  const edge = (field: "E" | "B") => {
    let all = 0;
    let hi = 0;
    for (const c of COMPONENTS) {
      const s = out[field][c];
      for (let i = 0; i < s.m.length; i++) {
        const p = s.re[i] ** 2 + s.im[i] ** 2;
        all += p;
        if (Math.abs(s.m[i]) > 0.75 * M) hi += p;
      }
    }
    return all > 0 ? hi / all : Number.NaN;
  };
  return {
    N,
    M,
    method,
    masked,
    E: out.E,
    B: out.B,
    onSample,
    offSample,
    edgeFraction: { E: edge("E"), B: edge("B") },
    note: method === "fft" ? `FFT over ${N} samples, |m| ≤ ${M} (Nyquist).` : `Least squares on ${vals.length} unmasked of ${N} samples, |m| ≤ ${M}. Masked samples were not filled.`,
  };
}

export type PowerLine = { m: number; power: number; fraction: number; q: QClass; resolved: boolean };

export type ResolvedSpectrum = {
  coarse: RingSpectrum;
  fine: RingSpectrum;
  /** Sum over components of |a_m|², from the fine spectrum, per field. */
  E: PowerLine[];
  B: PowerLine[];
  /** Fraction of ring spectral power in each q class (from m mod 3), per field. */
  classPower: { E: Record<"0" | "1" | "-1", number>; B: Record<"0" | "1" | "-1", number> };
  /** Smallest M95 with 95 % of ring spectral power in |m| ≤ M95, per field. */
  m95: { E: number; B: number };
  converged: { E: boolean; B: boolean };
  note: string;
};

function powerLines(spec: Record<Component, ComponentSpectrum>, other: Record<Component, ComponentSpectrum> | null, tol: number): PowerLine[] {
  const ms = spec.rho.m;
  const lines: PowerLine[] = [];
  let total = 0;
  let maxAmp = 0;
  for (let i = 0; i < ms.length; i++) {
    let p = 0;
    for (const c of COMPONENTS) {
      p += spec[c].re[i] ** 2 + spec[c].im[i] ** 2;
      maxAmp = Math.max(maxAmp, Math.hypot(spec[c].re[i], spec[c].im[i]));
    }
    total += p;
    lines.push({ m: ms[i], power: p, fraction: 0, q: qOfM(ms[i]), resolved: false });
  }
  const M0 = ms.length ? -ms[0] : 0;
  const M1 = other && other.rho.m.length ? -other.rho.m[0] : -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    line.fraction = total > 0 ? line.power / total : 0;
    if (!other || Math.abs(line.m) > M1) continue;
    const j = line.m + M1;
    let diff = 0;
    for (const c of COMPONENTS) diff = Math.max(diff, Math.hypot(spec[c].re[line.m + M0] - other[c].re[j], spec[c].im[line.m + M0] - other[c].im[j]));
    line.resolved = diff <= tol * maxAmp;
  }
  return lines;
}

/**
 * Ring spectrum at N and 2N. A harmonic is reported as resolved only when its coefficients agree
 * between N and 2N to `tol` of the largest coefficient and |m| is within the coarse Nyquist band.
 */
export function resolvedRingSpectrum(sampler: Sampler, axes: Axes, radius: number, ring: RingSpec, N: number, halo: number, dipoles: Dipole[] | null, tol = 1e-6): ResolvedSpectrum {
  const coarse = ringSpectrum(sampler, axes, radius, ring, { N, halo, dipoles });
  const fine = ringSpectrum(sampler, axes, radius, ring, { N: 2 * N, halo, dipoles, lsqMaxM: 2 * (coarse.M || 1) });
  const E = powerLines(fine.E, coarse.method === "none" ? null : coarse.E, tol);
  const B = powerLines(fine.B, coarse.method === "none" ? null : coarse.B, tol);
  const classPower = (lines: PowerLine[]) => {
    const out = { "0": 0, "1": 0, "-1": 0 };
    for (const l of lines) out[String(l.q) as "0"] += l.fraction;
    return out;
  };
  const m95 = (lines: PowerLine[]) => {
    const byM = new Map<number, number>();
    for (const l of lines) byM.set(Math.abs(l.m), (byM.get(Math.abs(l.m)) ?? 0) + l.fraction);
    let acc = 0;
    const keys = [...byM.keys()].sort((a, b) => a - b);
    for (const k of keys) {
      acc += byM.get(k)!;
      if (acc >= 0.95) return k;
    }
    return Number.NaN;
  };
  const conv = (lines: PowerLine[]) => {
    const significant = lines.filter((l) => l.fraction > 1e-6 && Math.abs(l.m) <= coarse.M);
    const beyond = lines.filter((l) => Math.abs(l.m) > coarse.M).reduce((a, l) => a + l.fraction, 0);
    return significant.length > 0 && significant.every((l) => l.resolved) && beyond < 1e-9;
  };
  const converged = { E: conv(E), B: conv(B) };
  return {
    coarse,
    fine,
    E,
    B,
    classPower: { E: classPower(E), B: classPower(B) },
    m95: { E: m95(E), B: m95(B) },
    converged,
    note: `${fine.note} Compared against N = ${N}: ${converged.E && converged.B ? "converged" : "not converged; unresolved harmonics are not reported as measured"}.`,
  };
}

/**
 * Adaptive ring sample count: next power of two ≥ 2 (m_wave + m_geo) + 32, at least 64, capped.
 * m_wave = 2 k R (ρ/R + 1) covers the radiative angular bandwidth; m_geo = ln(1e8) / |ln(ρ/R)| covers
 * the near-field geometric tail (ρ/R)^|m| of point sources on the ring radius R.
 */
export function suggestN(freqHz: number, radius: number, rhoFrac: number, cap = 1 << 15) {
  const k = (TAU * freqHz) / 299792458;
  const lr = Math.abs(Math.log(Math.max(rhoFrac, 1e-6)));
  const mGeo = lr > 1e-3 ? Math.min(1024, Math.log(1e8) / lr) : 1024;
  const need = Math.max(64, 2 * (2 * k * radius * (rhoFrac + 1) + mGeo) + 32);
  let n = 64;
  while (n < need && n < cap) n <<= 1;
  return n;
}

/** Top resolved harmonics by power. Unresolved lines are excluded, not hidden in the list. */
export function dominantHarmonics(lines: PowerLine[], count = 5, floor = 1e-4) {
  return lines
    .filter((l) => l.resolved && l.fraction >= floor)
    .sort((a, b) => b.power - a.power)
    .slice(0, count);
}
