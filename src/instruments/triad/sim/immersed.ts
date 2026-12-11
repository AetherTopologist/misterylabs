/**
 * TRIAD CC-R2-C1 — The Immersed Field: oscillating electric dipoles in an INFINITE, HOMOGENEOUS, ISOTROPIC,
 * LINEAR medium. A separate kernel; the default engine field kernel (fields.ts) is not modified or replaced.
 *
 * Conventions (same as fields.ts / medium.ts): F(x, t) = Re(F̃(x) e^{+jωt}), F̃ is a PEAK phasor.
 *
 * Medium:  ε = ε0 ε_r with complex ε_r = ε′ − jε″ (ε″ ≥ 0 passive; conduction included, ε_r = ε_bg + σ/(jωε0)).
 *          μ = μ0 μ_r with μ_r REAL and > 0 (explicit non-magnetic-loss assumption; every TRIAD medium uses μ_r = 1).
 *          k = ω √(μ ε) = k0 √(μ_r) √ε_r on the passive branch Im k ≤ 0, k = β − jα.
 *          η = ωμ/k (wave impedance, chosen consistently with the k branch).
 *
 * Source:  an impressed point dipole p̃ = |p| e^{jφ} û, i.e. impressed current density J_i = jω p̃ δ(x).
 *          p̃ is the moment of the impressed source only; the medium's polarization and conduction currents
 *          are carried by ε. (Source model A: fixed p̃. Model C: the engine's delivered vacuum moments reused
 *          as a prescribed fixture. Model B, fixed outward power, is not implemented: see powerNormalization.)
 *
 * Derivation (Lorenz gauge, homogeneous medium, away from the source):
 *   (∇² + k²) Ã = −μ J_i  ⇒  Ã = μ jω p̃ e^{−jkr}/(4πr),   H̃ = (1/μ) ∇ × Ã,   Ẽ = (1/(jωε)) ∇ × H̃.
 *   With n̂ = r/r:
 *   H̃ = (ω/4π) e^{−jkr} (k/r − j/r²) (n̂ × p̃)
 *   Ẽ = (e^{−jkr}/(4πε)) { k² [p̃ − n̂(n̂·p̃)]/r + [3n̂(n̂·p̃) − p̃] (1/r³ + jk/r²) }
 *   Contributions (each keeps the full complex retardation e^{−jkr} = e^{−αr} e^{−jβr}):
 *     radiation (1/r):  Ẽ_rad = k² p̃_⊥ e^{−jkr}/(4πεr),       H̃_rad = ωk (n̂×p̃) e^{−jkr}/(4πr)
 *     induction (1/r²): Ẽ_ind = jk [3n̂(n̂·p̃) − p̃] e^{−jkr}/(4πεr²), H̃_ind = −jω (n̂×p̃) e^{−jkr}/(4πr²)
 *     near (1/r³):      Ẽ_near = [3n̂(n̂·p̃) − p̃] e^{−jkr}/(4πεr³)  (quasi-static dipole field screened by ε_r)
 *   Limits: ε_r = 1 reproduces fields.ts exactly; kr → 0 gives the electrostatic dipole in ε and the
 *   Biot–Savart field of the current jωp̃; kr → ∞ gives Ẽ = η H̃ × n̂ with H̃ ⊥ n̂.
 *   This is NOT the vacuum field times e^{−αr}: k enters every term, ε screens the near field and η is complex.
 *
 * Energy (time averages, no source term outside the exclusion surface):
 *   ⟨S⟩ = ½ Re(Ẽ × H̃*),   p_abs = ½ ω ε0 ε″ |Ẽ|²   (μ_r real: no magnetic loss),
 *   Poynting's theorem: ∮ ⟨S⟩·dA (r1) − ∮ ⟨S⟩·dA (r2) = ∫_shell p_abs dV.
 *
 * Validity: point dipoles; the field is withheld inside the exclusion radius (default R_MIN, as fields.ts).
 * p_abs ∝ ε″/r⁶ near a dipole, so the absorbed power inside any sphere around a point source diverges: only
 * shells with r1 > 0 are closed. No mutual loading or source impedance is computed.
 */
import { C, EPS0, MU0, R_MIN, type Dipole, type Vec } from "./fields.ts";
import { cdiv, sqrtPassive, type Cx } from "./medium.ts";

export type CV = { xr: number; xi: number; yr: number; yi: number; zr: number; zi: number };
export type FieldPair = { E: CV; B: CV };

/**
 * fields.ts carries MU0 (CODATA 2018) with EPS0 = 8.854187817e-12 (pre-2019 exact value), so μ0 ε0 c² − 1 ≈ 4.7e-10.
 * This kernel writes Ẽ with 1/ε0 and the vacuum kernel with Z0 = √(μ0/ε0); they therefore agree to ~2.4e-10, not
 * to rounding. The constants are not changed here (that would alter the default kernel's numbers).
 */
export const CONSTANT_CONSISTENCY = MU0 * EPS0 * C * C - 1;

export const IMMERSED_BANNER = ["INFINITE HOMOGENEOUS MEDIUM.", "NO FINITE BUBBLE OR INTERFACE.", "NO MATERIAL MOTION COMPUTED."] as const;

export type HomogeneousMedium = {
  id: string;
  label: string;
  /** Relative complex permittivity ε′ − jε″ (exp(+jωt)); conduction included. */
  epsR: Cx;
  /** Relative permeability: real and > 0 (assumption stated in the module header). */
  muR: number;
  provenance: string;
};

export type Wave = {
  ok: boolean;
  refused: string | null;
  k: Cx;
  n: Cx;
  eta: Cx;
  alpha: number;
  beta: number;
  kind: "lossless propagating" | "absorbing" | "evanescent (lossless, reactive)" | "absorbing + reactive";
};

const TAU = 2 * Math.PI;

export function wave(freqHz: number, m: HomogeneousMedium): Wave {
  const bad = (why: string): Wave => ({ ok: false, refused: why, k: { re: 0, im: 0 }, n: { re: 0, im: 0 }, eta: { re: 0, im: 0 }, alpha: 0, beta: 0, kind: "absorbing" });
  if (!(freqHz > 0)) return bad("ω must be > 0.");
  if (!(m.muR > 0) || !Number.isFinite(m.muR)) return bad("μ_r must be real and > 0 in this kernel (no magnetic media qualified).");
  if (!Number.isFinite(m.epsR.re) || !Number.isFinite(m.epsR.im)) return bad("ε_r is not finite.");
  if (m.epsR.im > 0) return bad("Im ε_r > 0 is an ACTIVE (gain) medium under exp(+jωt): refused, passivity required.");
  if (m.epsR.re === 0 && m.epsR.im === 0) return bad("ε_r = 0 (epsilon-near-zero) is singular for this kernel.");
  const omega = TAU * freqHz;
  const k0 = omega / C;
  const sq = sqrtPassive(m.epsR);
  const n = { re: Math.sqrt(m.muR) * sq.re, im: Math.sqrt(m.muR) * sq.im };
  const k = { re: k0 * n.re, im: k0 * n.im };
  const eta = cdiv({ re: omega * MU0 * m.muR, im: 0 }, k);
  const alpha = Math.max(0, -k.im);
  const lossy = m.epsR.im < 0;
  const kind: Wave["kind"] = !lossy ? (m.epsR.re > 0 ? "lossless propagating" : "evanescent (lossless, reactive)") : m.epsR.re < 0 ? "absorbing + reactive" : "absorbing";
  return { ok: true, refused: null, k: { re: k.re + 0, im: k.im + 0 }, n: { re: n.re + 0, im: n.im + 0 }, eta: { re: eta.re + 0, im: eta.im + 0 }, alpha, beta: k.re + 0, kind };
}

export type Term = "near" | "induction" | "radiation";
export const ALL_TERMS: readonly Term[] = ["near", "induction", "radiation"];

export type ImmersedField = { E: CV; H: CV; invalid: boolean };

const ZERO: CV = { xr: 0, xi: 0, yr: 0, yi: 0, zr: 0, zi: 0 };

/** Adds one dipole's Ẽ, H̃ at point (px, py, pz). Returns false inside the exclusion radius. */
function addDipole(E: number[], H: number[], d: Dipole, px: number, py: number, pz: number, omega: number, w: Wave, epsR: Cx, terms: readonly Term[], excl: number): boolean {
  if (d.dark || d.pAmp <= 0) return true;
  const rx = px - d.x;
  const ry = py - d.y;
  const rz = pz - d.z;
  const r = Math.hypot(rx, ry, rz);
  if (r < excl) return false;
  const nx = rx / r;
  const ny = ry / r;
  const nz = rz / r;
  const cphi = Math.cos(d.phase);
  const sphi = Math.sin(d.phase);
  // p̃ = |p| e^{jφ} û
  const pr = [d.pAmp * cphi * d.ux, d.pAmp * cphi * d.uy, d.pAmp * cphi * d.uz];
  const pi = [d.pAmp * sphi * d.ux, d.pAmp * sphi * d.uy, d.pAmp * sphi * d.uz];
  const nv = [nx, ny, nz];
  const ndr = nx * pr[0] + ny * pr[1] + nz * pr[2];
  const ndi = nx * pi[0] + ny * pi[1] + nz * pi[2];
  // G = e^{−jkr} = e^{−αr} (cos βr − j sin βr), with k = β + j k.im (k.im = −α)
  const mag = Math.exp(k_im(w) * r);
  const Gr = mag * Math.cos(w.k.re * r);
  const Gi = -mag * Math.sin(w.k.re * r);
  // 1/(4π ε0 ε_r)
  const invEps = cdiv({ re: 1, im: 0 }, { re: 4 * Math.PI * EPS0 * epsR.re, im: 4 * Math.PI * EPS0 * epsR.im });
  const kr = w.k.re;
  const ki = w.k.im;
  const has = (t: Term) => terms.includes(t);
  // E coefficients: a (on p_⊥) = k²/r ; b (on 3n(n·p) − p) = 1/r³ + jk/r²
  let ar = 0;
  let ai = 0;
  if (has("radiation")) {
    ar = (kr * kr - ki * ki) / r;
    ai = (2 * kr * ki) / r;
  }
  let br = 0;
  let bi = 0;
  if (has("near")) br += 1 / (r * r * r);
  if (has("induction")) {
    // jk/r² = (j kr − ki)/r²
    br += -ki / (r * r);
    bi += kr / (r * r);
  }
  // H coefficient: (ω/4π)(k/r − j/r²)
  let hr = 0;
  let hi = 0;
  if (has("radiation")) {
    hr += kr / r;
    hi += ki / r;
  }
  if (has("induction")) hi += -1 / (r * r);
  hr *= omega / (4 * Math.PI);
  hi *= omega / (4 * Math.PI);
  // multiply E coefficients by G·invEps, H coefficient by G
  const gEr = Gr * invEps.re - Gi * invEps.im;
  const gEi = Gr * invEps.im + Gi * invEps.re;
  const Ar = ar * gEr - ai * gEi;
  const Ai = ar * gEi + ai * gEr;
  const Br = br * gEr - bi * gEi;
  const Bi = br * gEi + bi * gEr;
  const Hr = hr * Gr - hi * Gi;
  const Hi = hr * Gi + hi * Gr;
  // n × p̃
  const cxr = [ny * pr[2] - nz * pr[1], nz * pr[0] - nx * pr[2], nx * pr[1] - ny * pr[0]];
  const cxi = [ny * pi[2] - nz * pi[1], nz * pi[0] - nx * pi[2], nx * pi[1] - ny * pi[0]];
  for (let c = 0; c < 3; c++) {
    const perpR = pr[c] - nv[c] * ndr;
    const perpI = pi[c] - nv[c] * ndi;
    const quadR = 3 * nv[c] * ndr - pr[c];
    const quadI = 3 * nv[c] * ndi - pi[c];
    E[2 * c] += Ar * perpR - Ai * perpI + Br * quadR - Bi * quadI;
    E[2 * c + 1] += Ar * perpI + Ai * perpR + Br * quadI + Bi * quadR;
    H[2 * c] += Hr * cxr[c] - Hi * cxi[c];
    H[2 * c + 1] += Hr * cxi[c] + Hi * cxr[c];
  }
  return true;
}

function k_im(w: Wave) {
  return w.k.im;
}

const toCV = (a: number[]): CV => ({ xr: a[0], xi: a[1], yr: a[2], yi: a[3], zr: a[4], zi: a[5] });

/** Superposed Ẽ, H̃ of all live dipoles in the medium. invalid inside any exclusion radius (fields withheld). */
export function fieldInMedium(dipoles: Dipole[], p: Vec, freqHz: number, m: HomogeneousMedium, opts: { terms?: readonly Term[]; exclusion?: number; wave?: Wave } = {}): ImmersedField {
  const w = opts.wave ?? wave(freqHz, m);
  if (!w.ok) return { E: ZERO, H: ZERO, invalid: true };
  const E = [0, 0, 0, 0, 0, 0];
  const H = [0, 0, 0, 0, 0, 0];
  const omega = TAU * freqHz;
  const terms = opts.terms ?? ALL_TERMS;
  const excl = opts.exclusion ?? R_MIN;
  for (const d of dipoles) if (!addDipole(E, H, d, p.x, p.y, p.z, omega, w, m.epsR, terms, excl)) return { E: ZERO, H: ZERO, invalid: true };
  return { E: toCV(E), H: toCV(H), invalid: false };
}

export const norm2 = (v: CV) => v.xr * v.xr + v.xi * v.xi + v.yr * v.yr + v.yi * v.yi + v.zr * v.zr + v.zi * v.zi;

/** ⟨S⟩ = ½ Re(Ẽ × H̃*), W/m². */
export function poyntingAvg(f: ImmersedField): Vec {
  if (f.invalid) return { x: 0, y: 0, z: 0 };
  const { E, H } = f;
  // Re(a × b*) component = Re(a_y b_z* − a_z b_y*) etc.; Re(u v*) = ur vr + ui vi
  const re = (ur: number, ui: number, vr: number, vi: number) => ur * vr + ui * vi;
  return {
    x: 0.5 * (re(E.yr, E.yi, H.zr, H.zi) - re(E.zr, E.zi, H.yr, H.yi)),
    y: 0.5 * (re(E.zr, E.zi, H.xr, H.xi) - re(E.xr, E.xi, H.zr, H.zi)),
    z: 0.5 * (re(E.xr, E.xi, H.yr, H.yi) - re(E.yr, E.yi, H.xr, H.xi)),
  };
}

/** Local cycle-averaged dissipation ½ ω ε0 ε″ |Ẽ|² (W/m³). Zero for a lossless medium. */
export function absorbedDensity(f: ImmersedField, freqHz: number, m: HomogeneousMedium): number {
  if (f.invalid) return 0;
  return 0.5 * TAU * freqHz * EPS0 * Math.max(0, -m.epsR.im) * norm2(f.E);
}

/** B̃ = μ0 μ_r H̃. */
export function bOf(f: ImmersedField, m: HomogeneousMedium): CV {
  const s = MU0 * m.muR;
  const H = f.H;
  return { xr: s * H.xr, xi: s * H.xi, yr: s * H.yr, yi: s * H.yi, zr: s * H.zr, zi: s * H.zi };
}

/** Sampler compatible with harmonics.ts (E, B phasors; null where withheld). */
export function immersedSampler(dipoles: Dipole[], freqHz: number, m: HomogeneousMedium, exclusion = R_MIN): (p: Vec) => FieldPair | null {
  const w = wave(freqHz, m);
  return (p) => {
    const f = fieldInMedium(dipoles, p, freqHz, m, { exclusion, wave: w });
    return f.invalid ? null : { E: f.E, B: bOf(f, m) };
  };
}

// ---------------------------------------------------------------- closed forms for one dipole at the origin
/**
 * Outward time-averaged power through a sphere of radius r centred on ONE dipole of moment |p| (any axis):
 *   P(r) = (|p|² ω / 12π) e^{−2αr} Re{ (1/ε) r² (k²/r − jk/r² − 1/r³)(conj(k)/r + j/r²) },  ε = ε0 ε_r.
 * Vacuum: P = μ0 |p|² ω⁴/(12πc) (fields.ts radiatedPower). Lossless ε_r < 0: P ≡ 0 (reactive field).
 */
export function analyticFlux(pAmp: number, freqHz: number, m: HomogeneousMedium, r: number): number | null {
  const w = wave(freqHz, m);
  if (!w.ok || !(r > 0)) return null;
  const omega = TAU * freqHz;
  const k = w.k;
  const kk = { re: k.re * k.re - k.im * k.im, im: 2 * k.re * k.im };
  // A = k²/r − jk/r² − 1/r³ ; B = k*/r + j/r²
  const A = { re: kk.re / r + k.im / (r * r) - 1 / (r * r * r), im: kk.im / r - k.re / (r * r) };
  const B = { re: k.re / r, im: -k.im / r + 1 / (r * r) };
  const AB = { re: A.re * B.re - A.im * B.im, im: A.re * B.im + A.im * B.re };
  const q = cdiv({ re: AB.re * r * r, im: AB.im * r * r }, { re: EPS0 * m.epsR.re, im: EPS0 * m.epsR.im });
  return ((pAmp * pAmp * omega) / (12 * Math.PI)) * Math.exp(-2 * w.alpha * r) * q.re;
}

/**
 * Angular integral of p_abs for one dipole, closed form: ∮ |Ẽ|² dΩ = (8π/3)|Ẽ_θ/sinθ|² + (4π/3)|Ẽ_r/cosθ|².
 * Returns r² ∮ p_abs dΩ (W/m), the radial integrand of the shell absorption. Independent of analyticFlux.
 */
export function analyticAbsorbedPerRadius(pAmp: number, freqHz: number, m: HomogeneousMedium, r: number): number {
  const w = wave(freqHz, m);
  const omega = TAU * freqHz;
  const k = w.k;
  const kk = { re: k.re * k.re - k.im * k.im, im: 2 * k.re * k.im };
  const pref = pAmp * Math.exp(-w.alpha * r) / (4 * Math.PI * EPS0 * Math.hypot(m.epsR.re, m.epsR.im));
  // |E_θ/sinθ| = pref |k²/r − jk/r² − 1/r³| ; |E_r/cosθ| = pref · 2 |1/r³ + jk/r²|
  const t = Math.hypot(kk.re / r + k.im / (r * r) - 1 / r ** 3, kk.im / r - k.re / (r * r));
  const rr = 2 * Math.hypot(1 / r ** 3 - k.im / (r * r), k.re / (r * r));
  const e2 = (8 * Math.PI / 3) * (pref * t) ** 2 + (4 * Math.PI / 3) * (pref * rr) ** 2;
  return 0.5 * omega * EPS0 * Math.max(0, -m.epsR.im) * e2 * r * r;
}

// ---------------------------------------------------------------- quadrature
const GL_CACHE = new Map<number, { x: Float64Array; w: Float64Array }>();
/** Gauss–Legendre nodes and weights on [−1, 1] (Newton on P_n). */
export function gaussLegendre(n: number): { x: Float64Array; w: Float64Array } {
  const hit = GL_CACHE.get(n);
  if (hit) return hit;
  const x = new Float64Array(n);
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let z = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let dp = 0;
    for (let it = 0; it < 100; it++) {
      let p0 = 1;
      let p1 = z;
      for (let j = 2; j <= n; j++) {
        const p2 = ((2 * j - 1) * z * p1 - (j - 1) * p0) / j;
        p0 = p1;
        p1 = p2;
      }
      const pn = n === 1 ? z : p1;
      const pm = n === 1 ? 1 : p0;
      dp = (n * (z * pn - pm)) / (z * z - 1);
      const dz = pn / dp;
      z -= dz;
      if (Math.abs(dz) < 1e-15) break;
    }
    x[i] = z;
    w[i] = 2 / ((1 - z * z) * dp * dp);
  }
  const out = { x, w };
  GL_CACHE.set(n, out);
  return out;
}

export type SphereFrame = { center: Vec; axis?: Vec };

function frame(axis: Vec | undefined) {
  const z = axis ? normalize(axis) : { x: 0, y: 0, z: 1 };
  const t = Math.abs(z.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const xh = normalize(crossV(t, z));
  const yh = crossV(z, xh);
  return { xh, yh, zh: z };
}
function normalize(v: Vec): Vec {
  const L = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / L, y: v.y / L, z: v.z / L };
}
function crossV(a: Vec, b: Vec): Vec {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

/** ∮ ⟨S⟩·n̂ dA over a sphere: Gauss–Legendre in cos θ (nTheta), trapezoid in φ (nPhi, spectrally exact). */
export function sphereFlux(dipoles: Dipole[], s: SphereFrame, r: number, freqHz: number, m: HomogeneousMedium, nTheta: number, nPhi: number, exclusion = R_MIN): { P: number; withheld: number } {
  const w = wave(freqHz, m);
  const g = gaussLegendre(nTheta);
  const { xh, yh, zh } = frame(s.axis);
  let P = 0;
  let withheld = 0;
  for (let i = 0; i < nTheta; i++) {
    const ct = g.x[i];
    const st = Math.sqrt(Math.max(0, 1 - ct * ct));
    for (let j = 0; j < nPhi; j++) {
      const ph = (TAU * j) / nPhi;
      const c = Math.cos(ph) * st;
      const sn = Math.sin(ph) * st;
      const nrm = { x: c * xh.x + sn * yh.x + ct * zh.x, y: c * xh.y + sn * yh.y + ct * zh.y, z: c * xh.z + sn * yh.z + ct * zh.z };
      const p = { x: s.center.x + r * nrm.x, y: s.center.y + r * nrm.y, z: s.center.z + r * nrm.z };
      const f = fieldInMedium(dipoles, p, freqHz, m, { exclusion, wave: w });
      if (f.invalid) {
        withheld++;
        continue;
      }
      const S = poyntingAvg(f);
      P += (S.x * nrm.x + S.y * nrm.y + S.z * nrm.z) * g.w[i] * (TAU / nPhi);
    }
  }
  return { P: P * r * r, withheld };
}

/**
 * ∫ p_abs dV over the shell r1 < |x − c| < r2: composite Gauss–Legendre in r on geometric panels (nPanels × nr),
 * Gauss–Legendre in cos θ and trapezoid in φ.
 */
export function shellAbsorption(dipoles: Dipole[], s: SphereFrame, r1: number, r2: number, freqHz: number, m: HomogeneousMedium, nPanels: number, nr: number, nTheta: number, nPhi: number, exclusion = R_MIN): { P: number; withheld: number } {
  const w = wave(freqHz, m);
  if (!(m.epsR.im < 0)) return { P: 0, withheld: 0 };
  const gr = gaussLegendre(nr);
  const gt = gaussLegendre(nTheta);
  const { xh, yh, zh } = frame(s.axis);
  const q = Math.pow(r2 / r1, 1 / nPanels);
  let P = 0;
  let withheld = 0;
  for (let k = 0; k < nPanels; k++) {
    const a = r1 * Math.pow(q, k);
    const b = k === nPanels - 1 ? r2 : r1 * Math.pow(q, k + 1);
    for (let ir = 0; ir < nr; ir++) {
      const r = 0.5 * (a + b) + 0.5 * (b - a) * gr.x[ir];
      const wr = 0.5 * (b - a) * gr.w[ir] * r * r;
      for (let i = 0; i < nTheta; i++) {
        const ct = gt.x[i];
        const st = Math.sqrt(Math.max(0, 1 - ct * ct));
        for (let j = 0; j < nPhi; j++) {
          const ph = (TAU * j) / nPhi;
          const c = Math.cos(ph) * st;
          const sn = Math.sin(ph) * st;
          const p = {
            x: s.center.x + r * (c * xh.x + sn * yh.x + ct * zh.x),
            y: s.center.y + r * (c * xh.y + sn * yh.y + ct * zh.y),
            z: s.center.z + r * (c * xh.z + sn * yh.z + ct * zh.z),
          };
          const f = fieldInMedium(dipoles, p, freqHz, m, { exclusion, wave: w });
          if (f.invalid) {
            withheld++;
            continue;
          }
          P += absorbedDensity(f, freqHz, m) * wr * gt.w[i] * (TAU / nPhi);
        }
      }
    }
  }
  return { P, withheld };
}

/** One-dimensional radial integral of analyticAbsorbedPerRadius (composite Gauss–Legendre). */
export function analyticShellAbsorption(pAmp: number, freqHz: number, m: HomogeneousMedium, r1: number, r2: number, nPanels = 64, nr = 16): number {
  const g = gaussLegendre(nr);
  const q = Math.pow(r2 / r1, 1 / nPanels);
  let P = 0;
  for (let k = 0; k < nPanels; k++) {
    const a = r1 * Math.pow(q, k);
    const b = k === nPanels - 1 ? r2 : r1 * Math.pow(q, k + 1);
    for (let i = 0; i < nr; i++) {
      const r = 0.5 * (a + b) + 0.5 * (b - a) * g.x[i];
      P += 0.5 * (b - a) * g.w[i] * analyticAbsorbedPerRadius(pAmp, freqHz, m, r);
    }
  }
  return P;
}

// ---------------------------------------------------------------- source normalization contract
export type SourceModel = "A-fixed-moment" | "C-engine-vacuum-fixture";
export const SOURCE_MODEL_TEXT: Record<SourceModel | "B-fixed-power", string> = {
  "A-fixed-moment": "A · Fixed impressed dipole moment p̃ (prescribed). The medium changes the field and the power drawn; p̃ does not change.",
  "C-engine-vacuum-fixture":
    "C · Engine-delivered VACUUM moments (engine.sources() after the vacuum energy budget) reused unchanged as a prescribed fixture. NOT a power-qualified operating point in the medium: the budget was computed for vacuum radiation, and source impedance, mutual loading and the power the sources would actually deliver into the medium are NOT COMPUTED.",
  "B-fixed-power":
    "B · Fixed outward power through a declared reference sphere. NOT IMPLEMENTED in CC-R2-C1 (investigated only): the required |p| depends on the chosen radius in a lossy medium, diverges as r_ref → 0, and is undefined in a lossless negative-ε medium where the outward power is identically zero.",
};

/**
 * Model B investigation (not a source model in the UI): |p| that would put P_ref through a sphere of radius rRef
 * around ONE dipole. null where the outward power per unit |p|² is ≤ 0 (no real power to normalize).
 */
export function powerNormalization(Pref: number, freqHz: number, m: HomogeneousMedium, rRef: number): number | null {
  const unit = analyticFlux(1, freqHz, m, rRef);
  if (unit === null || !(unit > 0)) return null;
  return Math.sqrt(Pref / unit);
}
