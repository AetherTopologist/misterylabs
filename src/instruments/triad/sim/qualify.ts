/**
 * CC-R1B qualification helpers. Diagnostics only: reflection covariance, origin comparison,
 * frozen-position indicators, electrical-size sweep, and the Three Clocks experiment.
 * Nothing here writes into dipoles, Maxwell, QED, the controller, or the integrator.
 */

import { C, MU0, radiatedPower, solveDipoleMoment, type Dipole, type Vec } from "./fields.ts";
import {
  COMPONENTS,
  DELTA,
  dominantHarmonics,
  frameOf,
  kernelSampler,
  qDecompose,
  resolvedRingSpectrum,
  suggestN,
  type Axes,
  type CV,
  type QDecomposition,
  type Sampler,
} from "./harmonics.ts";
import { symmetryReport } from "./symmetry.ts";

const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ reflection */

/** Mirror through the plane with unit normal s passing through o. M = I − 2 s sᵀ, det M = −1. */
export type Mirror = { o: Vec; s: Vec };

export function mirrorPoint(p: Vec, m: Mirror): Vec {
  const d = (p.x - m.o.x) * m.s.x + (p.y - m.o.y) * m.s.y + (p.z - m.o.z) * m.s.z;
  return { x: p.x - 2 * d * m.s.x, y: p.y - 2 * d * m.s.y, z: p.z - 2 * d * m.s.z };
}

export function mirrorVec(v: Vec, s: Vec): Vec {
  const d = v.x * s.x + v.y * s.y + v.z * s.z;
  return { x: v.x - 2 * d * s.x, y: v.y - 2 * d * s.y, z: v.z - 2 * d * s.z };
}

function mirrorCV(v: CV, s: Vec, sign: number): CV {
  const re = mirrorVec({ x: v.xr, y: v.yr, z: v.zr }, s);
  const im = mirrorVec({ x: v.xi, y: v.yi, z: v.zi }, s);
  return { xr: sign * re.x, xi: sign * im.x, yr: sign * re.y, yi: sign * im.y, zr: sign * re.z, zi: sign * im.z };
}

/**
 * Transformed sampler for the reflected configuration, as a field: E'(p) = M E(Mp), B'(p) = det(M) M B(Mp).
 * Set axialB = false to apply the wrong (polar) rule to B, which the tests use to show discrimination.
 */
export function reflectedSampler(sampler: Sampler, m: Mirror, axialB = true): Sampler {
  return (p) => {
    const s = sampler(mirrorPoint(p, m));
    if (!s) return null;
    return { E: mirrorCV(s.E, m.s, 1), B: mirrorCV(s.B, m.s, axialB ? -1 : 1) };
  };
}

/** Mirror a dipole configuration. Electric dipole moments are polar: u' = M u. Phases are unchanged. */
export function mirrorDipoles(dipoles: Dipole[], m: Mirror): Dipole[] {
  return dipoles.map((d) => {
    const p = mirrorPoint({ x: d.x, y: d.y, z: d.z }, m);
    const u = mirrorVec({ x: d.ux, y: d.uy, z: d.uz }, m.s);
    return { ...d, x: p.x, y: p.y, z: p.z, ux: u.x, uy: u.y, uz: u.z };
  });
}

export type ReflectionResult = { plane: string; E: number; Baxial: number; Bpolar: number; verdict: string };

/**
 * Relative residuals |F_config(p) − F'_config(p)| over sample points, where F' is the reflected-sampler
 * field. Small E and Baxial residuals with a large Bpolar residual mean the configuration is mirror-symmetric
 * and the polar/axial rules are being applied correctly.
 */
export function reflectionTest(sampler: Sampler, m: Mirror, points: Vec[], label: string): ReflectionResult {
  const ref = reflectedSampler(sampler, m, true);
  const wrong = reflectedSampler(sampler, m, false);
  let nE = 0;
  let dE = 0;
  let nB = 0;
  let dBa = 0;
  let dBp = 0;
  for (const p of points) {
    const a = sampler(p);
    const r = ref(p);
    const w = wrong(p);
    if (!a || !r || !w) continue;
    const sq = (v: CV) => v.xr * v.xr + v.xi * v.xi + v.yr * v.yr + v.yi * v.yi + v.zr * v.zr + v.zi * v.zi;
    const df = (x: CV, y: CV) => sq({ xr: x.xr - y.xr, xi: x.xi - y.xi, yr: x.yr - y.yr, yi: x.yi - y.yi, zr: x.zr - y.zr, zi: x.zi - y.zi });
    nE += sq(a.E);
    dE += df(a.E, r.E);
    nB += sq(a.B);
    dBa += df(a.B, r.B);
    dBp += df(a.B, w.B);
  }
  const E = nE > 0 ? Math.sqrt(dE / nE) : Number.NaN;
  const Baxial = nB > 0 ? Math.sqrt(dBa / nB) : Number.NaN;
  const Bpolar = nB > 0 ? Math.sqrt(dBp / nB) : Number.NaN;
  const ok = E < 1e-9 && Baxial < 1e-9;
  return {
    plane: label,
    E,
    Baxial,
    Bpolar,
    verdict: !Number.isFinite(E)
      ? "not evaluated"
      : ok
        ? `mirror-symmetric (E polar ${E.toExponential(1)}, B axial ${Baxial.toExponential(1)}; B treated as polar would give ${Bpolar.toExponential(1)})`
        : `not mirror-symmetric (E ${E.toExponential(1)}, B axial ${Baxial.toExponential(1)})`,
  };
}

/** Vertical mirror planes through the axis and each live source direction (σ_v of a C3v ring). */
export function sourceMirrors(dipoles: Dipole[], axes: Axes): { label: string; mirror: Mirror }[] {
  const f = frameOf(axes);
  return dipoles
    .map((d, i) => ({ d, i }))
    .filter(({ d }) => !d.dark && d.pAmp > 0)
    .map(({ d, i }) => {
      const r = { x: d.x - f.o.x, y: d.y - f.o.y, z: d.z - f.o.z };
      const dn = r.x * f.n.x + r.y * f.n.y + r.z * f.n.z;
      const h = { x: r.x - dn * f.n.x, y: r.y - dn * f.n.y, z: r.z - dn * f.n.z };
      const L = Math.hypot(h.x, h.y, h.z) || 1;
      const hu = { x: h.x / L, y: h.y / L, z: h.z / L };
      const s = { x: f.n.y * hu.z - f.n.z * hu.y, y: f.n.z * hu.x - f.n.x * hu.z, z: f.n.x * hu.y - f.n.y * hu.x };
      return { label: `σ through n̂ and source ${i + 1}`, mirror: { o: f.o, s } };
    });
}

/* ------------------------------------------------------------------ origins */

export function activeCentroid(dipoles: Dipole[]): Vec | null {
  const live = dipoles.filter((d) => !d.dark && d.pAmp > 0);
  if (!live.length) return null;
  const s = live.reduce((a, d) => ({ x: a.x + d.x, y: a.y + d.y, z: a.z + d.z }), { x: 0, y: 0, z: 0 });
  return { x: s.x / live.length, y: s.y / live.length, z: s.z / live.length };
}

export type OriginComparison = {
  displacementM: number;
  inPlaneM: number;
  alongAxisM: number;
  aircraft: { q: QDecomposition; combined: number; staticRel: number };
  centroid: { q: QDecomposition; combined: number; staticRel: number } | null;
  text: string;
};

/** Diagnostics about the aircraft origin and about the active-node centroid. Neither is substituted silently. */
export function compareOrigins(dipoles: Dipole[], freqHz: number, axes: Axes, radius: number): OriginComparison {
  const sampler = kernelSampler(dipoles, freqHz);
  const one = (o: Vec) => {
    const ax = { ...axes, origin: o };
    const q = qDecompose(sampler, ax, radius, dipoles);
    const rep = symmetryReport(dipoles, freqHz, 0, ax, radius);
    const best = Math.min(rep.combinedPlus.globalRel, rep.combinedMinus.globalRel);
    return { q, combined: best, staticRel: rep.staticPhasor.globalRel };
  };
  const c = activeCentroid(dipoles);
  const f = frameOf(axes);
  const d = c ? { x: c.x - f.o.x, y: c.y - f.o.y, z: c.z - f.o.z } : { x: 0, y: 0, z: 0 };
  const along = d.x * f.n.x + d.y * f.n.y + d.z * f.n.z;
  const disp = Math.hypot(d.x, d.y, d.z);
  const inPlane = Math.sqrt(Math.max(0, disp * disp - along * along));
  const aircraft = one(f.o);
  const centroid = c ? one(c) : null;
  const text = c
    ? `Active-node centroid is ${disp.toFixed(3)} m from the aircraft origin (${inPlane.toFixed(3)} m in plane, ${along.toFixed(3)} m along n̂). Best combined residual about the aircraft ${aircraft.combined.toExponential(2)}, about the centroid ${centroid!.combined.toExponential(2)}. Both are reported; the aircraft origin is not replaced.`
    : "No live source; origins not compared.";
  return { displacementM: disp, inPlaneM: inPlane, alongAxisM: along, aircraft, centroid, text };
}

/* ------------------------------------------------------------------ frozen position */

export type MotionDiagnostics = {
  betaNode: number;
  betaCraft: number;
  betaMax: number;
  omegaRatio: number;
  /** Light time across the aperture D = 2R and to an observation distance r. */
  tauApertureS: number;
  tauObsS: number;
  /** Source displacement during those intervals at the largest source speed. */
  shiftApertureM: number;
  shiftObsM: number;
  /** Heuristic phase sensitivity k × shift, radians. Not a proven bound. */
  phaseApertureRad: number;
  phaseObsRad: number;
  /** Fractional Doppler scale β. */
  dopplerFraction: number;
  text: string;
};

/**
 * Heuristic indicators for the frozen-position phasor kernel (sources retarded from their current
 * positions). These are order-of-magnitude indicators, not error bounds: a bound would need the
 * Liénard–Wiechert solution, which this checkpoint does not implement.
 */
export function motionDiagnostics(orbitRate: number, radius: number, craftSpeed: number, freqHz: number, obsDistanceM: number): MotionDiagnostics {
  const vNode = Math.abs(orbitRate) * radius;
  const vMax = vNode + Math.abs(craftSpeed);
  const omega = TAU * freqHz;
  const k = omega / C;
  const tauA = (2 * radius) / C;
  const tauO = obsDistanceM / C;
  const shiftA = vMax * tauA;
  const shiftO = vMax * tauO;
  const out = {
    betaNode: vNode / C,
    betaCraft: Math.abs(craftSpeed) / C,
    betaMax: vMax / C,
    omegaRatio: Math.abs(orbitRate) / omega,
    tauApertureS: tauA,
    tauObsS: tauO,
    shiftApertureM: shiftA,
    shiftObsM: shiftO,
    phaseApertureRad: k * shiftA,
    phaseObsRad: k * shiftO,
    dopplerFraction: vMax / C,
    text: "",
  };
  out.text = `Heuristic only. Largest source speed ${vMax.toFixed(1)} m/s (β ${out.betaMax.toExponential(2)}), Ω/ω ${out.omegaRatio.toExponential(2)}. During the light time across the aperture a source moves ${shiftA.toExponential(2)} m (k·shift ${out.phaseApertureRad.toExponential(2)} rad); to ${obsDistanceM.toFixed(0)} m it moves ${shiftO.toExponential(2)} m (k·shift ${out.phaseObsRad.toExponential(2)} rad). These indicate the size of the frozen-position approximation. They are not proven error bounds.`;
  return out;
}

/* ------------------------------------------------------------------ electrical size */

export type Normalization = "moment" | "reference-field" | "power";

export const SWEEP_FREQS = [1e4, 1e5, 1e6, 1e7, 1e8, 1e9];

export type RingFixture = { pol: "normal" | "inplane" | "radial"; phasesDeg: number[]; bendDeg?: number };

/** Equilateral ring in the right-handed frame of axes. Only pAmp depends on the normalization. */
export function ringDipoles(axes: Axes, radius: number, fx: RingFixture, pAmp: number): Dipole[] {
  const f = frameOf(axes);
  return [0, 1, 2].map((k) => {
    const a = DELTA * k + (k === 2 ? ((fx.bendDeg ?? 0) * Math.PI) / 180 : 0);
    const r = { x: Math.cos(a) * f.u1.x + Math.sin(a) * f.u2.x, y: Math.cos(a) * f.u1.y + Math.sin(a) * f.u2.y, z: Math.cos(a) * f.u1.z + Math.sin(a) * f.u2.z };
    const u = fx.pol === "normal" ? f.n : fx.pol === "radial" ? r : f.u1;
    return { x: f.o.x + radius * r.x, y: f.o.y + radius * r.y, z: f.o.z + radius * r.z, ux: u.x, uy: u.y, uz: u.z, pAmp, phase: (fx.phasesDeg[k] * Math.PI) / 180, dark: false };
  });
}

/** Dipole moment for one frequency under one normalization. Reference values are taken at 100 MHz, 100 V/m at 30 m. */
export function momentFor(freqHz: number, mode: Normalization) {
  const p0 = solveDipoleMoment(100, 1e8, 30);
  if (mode === "moment") return p0;
  if (mode === "reference-field") return solveDipoleMoment(100, freqHz, 30);
  const P0 = radiatedPower(p0, TAU * 1e8);
  const omega = TAU * freqHz;
  return Math.sqrt((12 * Math.PI * C * P0) / (MU0 * omega ** 4));
}

export type SweepRow = {
  freqHz: number;
  lambdaM: number;
  kR: number;
  separationOverLambda: number;
  diameterOverLambda: number;
  ringSourceDistanceOverLambda: number;
  ringOverAperture: number;
  fraunhoferM: number;
  fraunhoferNote: string;
  pAmp: number;
  q: QDecomposition;
  ringN: number;
  dominantB: { m: number; fraction: number; q: number }[];
  m95B: number;
  m95E: number;
  classPowerB: Record<"0" | "1" | "-1", number>;
  offSampleB: number;
  edgeB: number;
  converged: boolean;
  symmetryBest: number;
  bestQ: number | null;
  peakB: number;
};

/**
 * One controlled sweep row. The only variable is frequency (and pAmp as a declared consequence of the
 * chosen normalization). Geometry, polarization, phases, ring, sample plan and origin are held fixed.
 */
export function sweepRow(axes: Axes, radius: number, fx: RingFixture, freqHz: number, mode: Normalization, ring = { rho: 0.7, z: 0 }): SweepRow {
  const pAmp = momentFor(freqHz, mode);
  const dips = ringDipoles(axes, radius, fx, pAmp);
  const sampler = kernelSampler(dips, freqHz);
  const lambdaM = C / freqHz;
  const D = 2 * radius;
  const q = qDecompose(sampler, axes, radius, dips);
  const N = suggestN(freqHz, radius, ring.rho, 1 << 14);
  const spec = resolvedRingSpectrum(sampler, axes, radius, ring, N, 7, dips);
  const rep = symmetryReport(dips, freqHz, 0, axes, radius);
  const rel = rep.bestQ == null ? Number.NaN : rep.classes.find((c) => c.q === rep.bestQ)!.b.globalRel;
  let peakB = 0;
  for (const l of spec.B) peakB = Math.max(peakB, l.power);
  return {
    freqHz,
    lambdaM,
    kR: (TAU / lambdaM) * radius,
    separationOverLambda: (Math.sqrt(3) * radius) / lambdaM,
    diameterOverLambda: D / lambdaM,
    ringSourceDistanceOverLambda: (Math.abs(1 - ring.rho) * radius) / lambdaM,
    ringOverAperture: (ring.rho * radius) / D,
    fraunhoferM: (2 * D * D) / lambdaM,
    fraunhoferNote: D / lambdaM < 1 ? "2D²/λ is below the aperture; the Fraunhofer estimate does not apply to an electrically small array (use r ≫ λ and r ≫ D instead)." : "Order-of-magnitude far-field onset for D > λ.",
    pAmp,
    q,
    ringN: N,
    dominantB: dominantHarmonics(spec.B, 5).map((l) => ({ m: l.m, fraction: l.fraction, q: l.q })),
    m95B: spec.m95.B,
    m95E: spec.m95.E,
    classPowerB: spec.classPower.B,
    offSampleB: spec.fine.offSample.B,
    edgeB: spec.fine.edgeFraction.B,
    converged: spec.converged.B && spec.converged.E,
    symmetryBest: rel,
    bestQ: rep.bestQ,
    peakB,
  };
}

/* ------------------------------------------------------------------ Three Clocks */

export type ClockCase = { label: string; orbitSense: 1 | -1 | 0; winding: 1 | -1 };

export type ClockResult = {
  label: string;
  /** Mechanical rotation applied to the geometry at the comparison instant, radians. */
  alpha: number;
  bestQ: number | null;
  dominantM: number | null;
  /** Max |a_m(α) − a_m(0) e^{−jmα}| / max|a| over resolved B_z harmonics: rigid-rotation phase law. */
  rotationLaw: number;
  /** Pattern angular velocity of the dominant harmonic about +n̂, rad/s: Ω − ω/m (e^{+jωt}). */
  patternRate: number | null;
  mechanicalRate: number;
  text: string;
};

/**
 * Separates three clocks: mechanical orbit Ω (geometry rotates by α = Ωt), carrier ω, and emitter
 * phase winding w. Snapshot comparisons use identical geometry; evolving comparisons rotate the
 * geometry rigidly by α. Angular field patterns are not torque and not material rotation.
 */
export function threeClocks(axes: Axes, radius: number, freqHz: number, omegaMech: number, t: number, cases: ClockCase[]): ClockResult[] {
  const f = frameOf(axes);
  const N = suggestN(freqHz, radius, 0.7, 1 << 13);
  const base = (w: 1 | -1) => ringDipoles(axes, radius, { pol: "normal", phasesDeg: w === 1 ? [0, 120, 240] : [0, 240, 120] }, solveDipoleMoment(100, freqHz, 30));
  const rotate = (dips: Dipole[], alpha: number): Dipole[] =>
    dips.map((d) => {
      const r = { x: d.x - f.o.x, y: d.y - f.o.y, z: d.z - f.o.z };
      const c = Math.cos(alpha);
      const s = Math.sin(alpha);
      const kd = r.x * f.n.x + r.y * f.n.y + r.z * f.n.z;
      const kx = { x: f.n.y * r.z - f.n.z * r.y, y: f.n.z * r.x - f.n.x * r.z, z: f.n.x * r.y - f.n.y * r.x };
      const p = { x: r.x * c + kx.x * s + f.n.x * kd * (1 - c), y: r.y * c + kx.y * s + f.n.y * kd * (1 - c), z: r.z * c + kx.z * s + f.n.z * kd * (1 - c) };
      return { ...d, x: f.o.x + p.x, y: f.o.y + p.y, z: f.o.z + p.z };
    });
  const omega = TAU * freqHz;
  return cases.map((cs) => {
    const alpha = cs.orbitSense * omegaMech * t;
    const d0 = base(cs.winding);
    const dA = rotate(d0, alpha);
    const s0 = resolvedRingSpectrum(kernelSampler(d0, freqHz), axes, radius, { rho: 0.7, z: 0 }, N, 7, d0);
    const sA = resolvedRingSpectrum(kernelSampler(dA, freqHz), axes, radius, { rho: 0.7, z: 0 }, N, 7, dA);
    // Co-rotating cylindrical components are scalars under rotation about n̂, so each obeys
    // a_m(α) = a_m(0)·e^{−jmα}. Check all three B components (B_z can vanish on the ring).
    let maxA = 0;
    let law = 0;
    for (const c of COMPONENTS) {
      const c0 = s0.fine.B[c];
      const cA = sA.fine.B[c];
      for (let i = 0; i < c0.m.length; i++) {
        maxA = Math.max(maxA, Math.hypot(c0.re[i], c0.im[i]));
        const m = c0.m[i];
        const er = c0.re[i] * Math.cos(-m * alpha) - c0.im[i] * Math.sin(-m * alpha);
        const ei = c0.re[i] * Math.sin(-m * alpha) + c0.im[i] * Math.cos(-m * alpha);
        law = Math.max(law, Math.hypot(cA.re[i] - er, cA.im[i] - ei));
      }
    }
    const rep = symmetryReport(dA, freqHz, 0, axes, radius);
    const dom = dominantHarmonics(sA.B, 1)[0];
    const mDom = dom ? dom.m : null;
    const patternRate = mDom ? cs.orbitSense * omegaMech - omega / mDom : null;
    return {
      label: cs.label,
      alpha,
      bestQ: rep.bestQ,
      dominantM: mDom,
      rotationLaw: maxA > 0 ? law / maxA : Number.NaN,
      patternRate,
      mechanicalRate: cs.orbitSense * omegaMech,
      text: `${cs.label}: geometry rotated by α = ${alpha.toExponential(2)} rad; q = ${rep.bestQ}; dominant B harmonic m = ${mDom}; rigid-rotation law residual ${(maxA > 0 ? law / maxA : Number.NaN).toExponential(1)}; pattern rate of m = ${mDom}: Ω − ω/m = ${patternRate?.toExponential(3)} rad/s, of which Ω = ${(cs.orbitSense * omegaMech).toFixed(2)} rad/s.`,
    };
  });
}

/* ------------------------------------------------------------------ Field Bureau view */

export type SpectroOrigin = "aircraft" | "centroid";

export type SpectroView = {
  origin: SpectroOrigin;
  originText: string;
  sizeText: string;
  symmetryText: string;
  q: QDecomposition;
  ring: { N: number; M: number; method: string; converged: boolean; capped: boolean; offSample: number; m95: number; masked: number };
  /** Resolved B lines only, strongest first. */
  lines: { m: number; q: number; fraction: number }[];
  classPowerB: Record<"0" | "1" | "-1", number>;
  validity: string;
  elapsedMs: number;
};

const UI_RING_CAP = 1 << 12;

/**
 * Compact spectroscopy for the Field Bureau. Reads the dipoles only. The origin is chosen explicitly;
 * the aircraft origin is never replaced silently, and the displacement is always shown.
 */
export function spectroscopy(dipoles: Dipole[], freqHz: number, axes: Axes, radius: number, origin: SpectroOrigin): SpectroView {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const c = activeCentroid(dipoles);
  const f = frameOf(axes);
  const disp = c ? Math.hypot(c.x - f.o.x, c.y - f.o.y, c.z - f.o.z) : 0;
  const used = origin === "centroid" && c ? c : f.o;
  const ax: Axes = { ...axes, origin: used };
  const sampler = kernelSampler(dipoles, freqHz);
  const q = qDecompose(sampler, ax, radius, dipoles);
  const rep = symmetryReport(dipoles, freqHz, 0, ax, radius);
  const want = suggestN(freqHz, radius, 0.7, 1 << 15);
  const N = Math.min(want, UI_RING_CAP);
  const spec = resolvedRingSpectrum(sampler, ax, radius, { rho: 0.7, z: 0 }, N, 7, dipoles);
  const lambda = C / freqHz;
  const kR = (TAU / lambda) * radius;
  const conv = spec.converged.B && spec.converged.E;
  const best = Math.min(rep.combinedPlus.globalRel, rep.combinedMinus.globalRel);
  // Holds-test over all three classes (q = 0 is the static relation), not only the combined ones.
  const bestRel = rep.bestQ == null ? Number.NaN : rep.classes.find((c) => c.q === rep.bestQ)!.b.globalRel;
  const fmt = (x: number) => (Number.isFinite(x) ? x.toExponential(1) : "not evaluated");
  const elapsedMs = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
  return {
    origin,
    originText: c
      ? `Origin: ${origin === "centroid" ? "active-node centroid" : "aircraft"}. Centroid is ${disp.toFixed(2)} m from the aircraft origin.`
      : "Origin: aircraft. No live source, so no centroid.",
    sizeText: `λ ${lambda < 10 ? lambda.toFixed(2) : lambda.toFixed(0)} m · kR ${kR < 10 ? kR.toFixed(2) : kR.toFixed(0)} · diameter/λ ${((2 * radius) / lambda).toPrecision(2)} · ring ρ = 0.7R`,
    symmetryText: `C3 residual (B phasor): static ${fmt(rep.staticPhasor.globalRel)} · combined best ${fmt(best)} · ${bestRel < 0.03 ? `class q ${rep.bestQ} holds (${fmt(bestRel)})` : `no C3 class holds (smallest residual ${fmt(bestRel)} at q ${rep.bestQ ?? "—"})`} · source winding w ${Number.isFinite(rep.winding.w) ? rep.winding.w : "—"}.`,
    q,
    ring: { N: spec.fine.N, M: spec.fine.M, method: spec.fine.method, converged: conv, capped: want > N, offSample: spec.fine.offSample.B, m95: spec.m95.B, masked: spec.fine.masked },
    lines: dominantHarmonics(spec.B, 8).map((l) => ({ m: l.m, q: l.q, fraction: l.fraction })),
    classPowerB: spec.classPower.B,
    validity: !q.evaluated
      ? "Not evaluated: no live field on the sample set."
      : conv
        ? `Spectrum converged (N and 2N agree; off-sample residual ${fmt(spec.fine.offSample.B)}). Angular field harmonics on one ring, not OAM and not energy.`
        : `Spectrum NOT converged at N = ${spec.fine.N}${want > N ? ` (capped; needs about ${want})` : ""}. Lines shown are only those resolved at N and 2N.`,
    elapsedMs,
  };
}
