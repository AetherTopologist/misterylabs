/**
 * Threefold symmetry qualification (TRIAD CC-R1A).
 *
 * Reads the existing Hertzian kernel through fieldAt. Writes nothing back into dipoles,
 * Maxwell, QED, the controller, or the integrator.
 *
 * Conventions (same as fields.ts / topology.ts):
 *   phasor F̃(x), instantaneous F(x, φ) = Re(F̃(x) e^{+jφ}), φ = observation phase ωt.
 *   R = proper rotation by +120° about the unit orbit normal n̂, right-handed (Rodrigues),
 *       about the formation origin. B is axial and E is polar; under a proper rotation both
 *       transform as R F.
 *
 * Three relations are tested on the same sample pairs (p, Rp):
 *
 *   q-class relation   F̃(Rp) = e^{j q 2π/3} R F̃(p),   q ∈ {0, +1, −1}
 *
 *   q = 0  is static C3: R F(p, φ) = F(Rp, φ) at every φ.
 *   q = ±1 is combined rotation + phase shift: F(Rp, φ) = R F(p, φ + q·2π/3).
 *   Because R³ = 1, these three are the only consistent C3 relations. A field can satisfy at
 *   most one of them unless it vanishes. A q class is the angular harmonic index modulo 3.
 *   It is not a pure OAM ℓ: ℓ = 1, −2, 4 … all sit in q = +1.
 *
 *   Cycle-averaged scalar: ⟨|F|²⟩(Rp) = ⟨|F|²⟩(p), with ⟨|F|²⟩ = ½|F̃|². Holds whenever any q
 *   relation holds, so it cannot tell q apart. It is what a slow, phase-blind detector sees.
 *
 * An instantaneous check at the chosen φ is also reported, in scalar (|F|) and vector (R F) form.
 *
 * Residual statistics for a list of pairs (a_i, b_i) with |Δ_i| = |a_i − b_i| (complex-vector
 * norm where relevant):
 *   scale S          median over non-excluded pairs of max(|a_i|, |b_i|)
 *   near-zero pair   max(|a_i|, |b_i|) < NEAR_ZERO_REL · S. Kept in the global residual.
 *                    Reported separately with |Δ_i| / S, so masking can hide at most
 *                    2 · NEAR_ZERO_REL of the median field.
 *   pointwise r_i    |Δ_i| / max(|a_i|, |b_i|) on valid (not near-zero) pairs
 *   global rel       √(Σ|Δ_i|²) / √(Σ (|a_i|² + |b_i|²) / 2) over all non-excluded pairs
 *   absolute         max |Δ_i| and rms |Δ_i|, in the field's SI units
 * S = 0, or no usable pair, gives NOT EVALUATED. It is never read as symmetric.
 */

import { MU0, fieldAt, type Dipole, type Vec } from "./fields.ts";

export const NEAR_ZERO_REL = 1e-6;
/** Global rel below this: equal to floating-point precision of the kernel. */
export const EXACT_REL = 1e-9;
/** Global rel below this: approximately symmetric. Same 3 % as the legacy SYMMETRY_QUIET. */
export const APPROX_REL = 0.03;

export type Axes = { origin: Vec; e1: Vec; e2: Vec; n: Vec };

export type SymmetryVerdict = "EXACT TO NUMERICAL PRECISION" | "APPROXIMATE" | "BROKEN" | "NOT EVALUATED";

export type ResidualStats = {
  pairs: number;
  valid: number;
  nearZero: number;
  excluded: number;
  scale: number;
  absMax: number;
  absRms: number;
  globalRel: number;
  pointMax: number;
  pointMean: number;
  nearZeroMaxOverScale: number;
  verdict: SymmetryVerdict;
};

export type SamplePlan = {
  /** Fractions of the formation radius for in-plane rings. */
  rings: number[];
  /** Out-of-plane offsets, as fractions of the radius, applied to the middle ring. */
  lifts: number[];
  /** Azimuths per ring. */
  angles: number;
  /** Azimuth offset in radians. 0 puts samples on the e1 axis, which can be a mirror line. */
  angle0: number;
  /** Exclusion distance from any live source, metres. Pairs with either end inside are excluded. */
  halo: number;
};

export const DEFAULT_PLAN: SamplePlan = { rings: [0.35, 0.7, 1.3], lifts: [-0.25, 0.25], angles: 12, angle0: 0, halo: 7 };

export type QRow = { q: 0 | 1 | -1; b: ResidualStats; e: ResidualStats };

export type SymmetryReport = {
  evaluated: boolean;
  liveSources: number;
  handedness: number;
  /** Phasor q-class tests, valid for every observation phase. */
  classes: QRow[];
  /** q with the smallest global B residual, or null when nothing is evaluated. */
  bestQ: 0 | 1 | -1 | null;
  staticPhasor: ResidualStats;
  combinedPlus: ResidualStats;
  combinedMinus: ResidualStats;
  cycleAverage: ResidualStats;
  /** Instantaneous checks at obsPhase. */
  staticScalarInstant: ResidualStats;
  staticVectorInstant: ResidualStats;
  combinedVectorInstant: { plus: ResidualStats; minus: ResidualStats };
  /** Discrete source phase winding about +n̂ (see phaseWinding). Not an OAM purity claim. */
  winding: PhaseWinding;
  plan: SamplePlan;
  text: string;
};

type CV = { xr: number; xi: number; yr: number; yi: number; zr: number; zi: number };

const TAU = Math.PI * 2;
const THIRD = TAU / 3;

function unit(v: Vec): Vec {
  const L = Math.hypot(v.x, v.y, v.z);
  return L > 0 ? { x: v.x / L, y: v.y / L, z: v.z / L } : { x: 0, y: 0, z: 1 };
}

function cross(a: Vec, b: Vec): Vec {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

function dot(a: Vec, b: Vec) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/** Right-handed rotation of a free vector about unit axis k. */
export function rotateVec(v: Vec, k: Vec, ang: number): Vec {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const kd = dot(k, v);
  const kx = cross(k, v);
  return {
    x: v.x * c + kx.x * s + k.x * kd * (1 - c),
    y: v.y * c + kx.y * s + k.y * kd * (1 - c),
    z: v.z * c + kx.z * s + k.z * kd * (1 - c),
  };
}

function rotatePoint(p: Vec, origin: Vec, k: Vec, ang: number): Vec {
  const r = rotateVec({ x: p.x - origin.x, y: p.y - origin.y, z: p.z - origin.z }, k, ang);
  return { x: origin.x + r.x, y: origin.y + r.y, z: origin.z + r.z };
}

function rotateCV(v: CV, k: Vec, ang: number): CV {
  const re = rotateVec({ x: v.xr, y: v.yr, z: v.zr }, k, ang);
  const im = rotateVec({ x: v.xi, y: v.yi, z: v.zi }, k, ang);
  return { xr: re.x, xi: im.x, yr: re.y, yi: im.y, zr: re.z, zi: im.z };
}

function phaseCV(v: CV, ang: number): CV {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const m = (r: number, i: number) => [r * c - i * s, r * s + i * c];
  const [xr, xi] = m(v.xr, v.xi);
  const [yr, yi] = m(v.yr, v.yi);
  const [zr, zi] = m(v.zr, v.zi);
  return { xr, xi, yr, yi, zr, zi };
}

function normCV(v: CV) {
  return Math.sqrt(v.xr * v.xr + v.xi * v.xi + v.yr * v.yr + v.yi * v.yi + v.zr * v.zr + v.zi * v.zi);
}

function diffCV(a: CV, b: CV) {
  return normCV({ xr: a.xr - b.xr, xi: a.xi - b.xi, yr: a.yr - b.yr, yi: a.yi - b.yi, zr: a.zr - b.zr, zi: a.zi - b.zi });
}

function instantCV(v: CV, phase: number): Vec {
  const c = Math.cos(phase);
  const s = Math.sin(phase);
  return { x: v.xr * c - v.xi * s, y: v.yr * c - v.yi * s, z: v.zr * c - v.zi * s };
}

function phasors(dipoles: Dipole[], p: Vec, freqHz: number): { E: CV; B: CV } | null {
  const f = fieldAt(dipoles, p, freqHz);
  if (f.invalid) return null;
  return {
    E: { xr: f.exR, xi: f.exI, yr: f.eyR, yi: f.eyI, zr: f.ezR, zi: f.ezI },
    B: { xr: MU0 * f.hxR, xi: MU0 * f.hxI, yr: MU0 * f.hyR, yi: MU0 * f.hyI, zr: MU0 * f.hzR, zi: MU0 * f.hzI },
  };
}

function live(dipoles: Dipole[]) {
  return dipoles.filter((d) => !d.dark && d.pAmp > 0);
}

function nearest(p: Vec, dipoles: Dipole[]) {
  let best = Infinity;
  for (const d of live(dipoles)) best = Math.min(best, Math.hypot(p.x - d.x, p.y - d.y, p.z - d.z));
  return best;
}

type Pair = { a: number; b: number; d: number } | null;

export function residualStats(pairs: Pair[]): ResidualStats {
  const used = pairs.filter((p): p is NonNullable<Pair> => p != null && Number.isFinite(p.a) && Number.isFinite(p.b) && Number.isFinite(p.d));
  const excluded = pairs.length - used.length;
  const mags = used.map((p) => Math.max(p.a, p.b)).sort((x, y) => x - y);
  const m = mags.length >> 1;
  const scale = mags.length === 0 ? 0 : mags.length % 2 ? mags[m] : 0.5 * (mags[m - 1] + mags[m]);
  const empty: ResidualStats = {
    pairs: pairs.length,
    valid: 0,
    nearZero: 0,
    excluded,
    scale,
    absMax: 0,
    absRms: 0,
    globalRel: Number.NaN,
    pointMax: Number.NaN,
    pointMean: Number.NaN,
    nearZeroMaxOverScale: Number.NaN,
    verdict: "NOT EVALUATED",
  };
  if (!(scale > 0) || !Number.isFinite(scale)) return { ...empty, nearZero: used.length };
  let num = 0;
  let den = 0;
  let absMax = 0;
  let pointMax = 0;
  let pointSum = 0;
  let valid = 0;
  let nearZero = 0;
  let nzMax = 0;
  for (const p of used) {
    num += p.d * p.d;
    den += 0.5 * (p.a * p.a + p.b * p.b);
    absMax = Math.max(absMax, p.d);
    const mag = Math.max(p.a, p.b);
    if (mag < NEAR_ZERO_REL * scale) {
      nearZero++;
      nzMax = Math.max(nzMax, p.d / scale);
      continue;
    }
    const r = p.d / mag;
    pointMax = Math.max(pointMax, r);
    pointSum += r;
    valid++;
  }
  const globalRel = den > 0 ? Math.sqrt(num) / Math.sqrt(den) : Number.NaN;
  const absRms = used.length ? Math.sqrt(num / used.length) : 0;
  let verdict: SymmetryVerdict = "NOT EVALUATED";
  if (valid > 0 && Number.isFinite(globalRel)) {
    verdict = globalRel < EXACT_REL && pointMax < 1e-6 ? "EXACT TO NUMERICAL PRECISION" : globalRel < APPROX_REL ? "APPROXIMATE" : "BROKEN";
  }
  return {
    pairs: pairs.length,
    valid,
    nearZero,
    excluded,
    scale,
    absMax,
    absRms,
    globalRel,
    pointMax: valid ? pointMax : Number.NaN,
    pointMean: valid ? pointSum / valid : Number.NaN,
    nearZeroMaxOverScale: nearZero ? nzMax : 0,
    verdict,
  };
}

export function samplePoints(axes: Axes, radius: number, plan: SamplePlan): Vec[] {
  const e1 = unit(axes.e1);
  const e2 = unit(axes.e2);
  const n = unit(axes.n);
  const pts: Vec[] = [];
  const mid = plan.rings[Math.floor(plan.rings.length / 2)] ?? 0.7;
  const rows: { rho: number; w: number }[] = plan.rings.map((rho) => ({ rho, w: 0 }));
  for (const lift of plan.lifts) rows.push({ rho: mid, w: lift });
  for (const row of rows) {
    for (let i = 0; i < plan.angles; i++) {
      const a = plan.angle0 + (i / plan.angles) * TAU;
      const u = Math.cos(a) * row.rho * radius;
      const v = Math.sin(a) * row.rho * radius;
      const w = row.w * radius;
      pts.push({
        x: axes.origin.x + e1.x * u + e2.x * v + n.x * w,
        y: axes.origin.y + e1.y * u + e2.y * v + n.y * w,
        z: axes.origin.z + e1.z * u + e2.z * v + n.z * w,
      });
    }
  }
  return pts;
}

export type PhaseWinding = {
  /** Integer winding of emitter phase over live sources ordered by azimuth about +n̂. NaN if undefined. */
  w: number;
  /** Ordered steps φ_{k+1} − φ_k wrapped to (−π, π]. */
  steps: number[];
  ambiguous: boolean;
  text: string;
};

/** Discrete phase winding of live sources ordered by right-handed azimuth about +n̂. */
export function phaseWinding(dipoles: Dipole[], axes: Axes): PhaseWinding {
  const n = unit(axes.n);
  const e1raw = axes.e1;
  const e1 = unit({ x: e1raw.x - n.x * dot(e1raw, n), y: e1raw.y - n.y * dot(e1raw, n), z: e1raw.z - n.z * dot(e1raw, n) });
  const e2 = cross(n, e1);
  const src = live(dipoles).map((d) => {
    const r = { x: d.x - axes.origin.x, y: d.y - axes.origin.y, z: d.z - axes.origin.z };
    return { ang: Math.atan2(dot(r, e2), dot(r, e1)), phase: d.phase };
  });
  if (src.length < 2) return { w: Number.NaN, steps: [], ambiguous: true, text: "Phase winding is undefined with fewer than two live sources." };
  src.sort((a, b) => a.ang - b.ang);
  const steps: number[] = [];
  let ambiguous = false;
  for (let i = 0; i < src.length; i++) {
    const raw = src[(i + 1) % src.length].phase - src[i].phase;
    let s = Math.atan2(Math.sin(raw), Math.cos(raw));
    if (Math.abs(Math.abs(s) - Math.PI) < 1e-9) {
      ambiguous = true;
      s = Math.PI;
    }
    steps.push(s);
  }
  const w = Math.round(steps.reduce((a, b) => a + b, 0) / TAU);
  const deg = steps.map((s) => `${((s * 180) / Math.PI).toFixed(0)}°`).join(", ");
  return {
    w,
    steps,
    ambiguous,
    text: `Emitter phase winding about +n̂ is ${w} (ordered steps ${deg}${ambiguous ? "; a 180° step makes the sign ambiguous" : ""}). This is source phase ordering. It is not orbital motion, not material rotation, and not a pure OAM mode.`,
  };
}

function fmt(s: ResidualStats) {
  if (s.verdict === "NOT EVALUATED") return "not evaluated";
  return `${s.verdict.toLowerCase()} (global ${s.globalRel.toExponential(1)}, pointwise max ${s.pointMax.toExponential(1)}, ${s.valid} valid / ${s.nearZero} near-zero / ${s.excluded} excluded)`;
}

export function symmetryReport(
  dipoles: Dipole[],
  freqHz: number,
  obsPhase: number,
  axes: Axes,
  radius: number,
  plan: SamplePlan = DEFAULT_PLAN,
): SymmetryReport {
  const k = unit(axes.n);
  const handedness = Math.sign(dot(cross(unit(axes.e1), unit(axes.e2)), k)) || 0;
  const pts = samplePoints(axes, radius, plan);
  const winding = phaseWinding(dipoles, axes);
  const nLive = live(dipoles).length;
  type Sample = { a: { E: CV; B: CV }; b: { E: CV; B: CV } } | null;
  const samples: Sample[] = pts.map((p) => {
    const q = rotatePoint(p, axes.origin, k, THIRD);
    if (nLive === 0 || nearest(p, dipoles) < plan.halo || nearest(q, dipoles) < plan.halo) return null;
    const a = phasors(dipoles, p, freqHz);
    const b = phasors(dipoles, q, freqHz);
    if (!a || !b) return null;
    return { a, b };
  });

  const qRel = (which: "E" | "B", qc: number): Pair[] =>
    samples.map((s) => {
      if (!s) return null;
      const ra = phaseCV(rotateCV(s.a[which], k, THIRD), qc * THIRD);
      const fb = s.b[which];
      return { a: normCV(ra), b: normCV(fb), d: diffCV(fb, ra) };
    });
  const classes: QRow[] = ([0, 1, -1] as const).map((qc) => ({ q: qc, b: residualStats(qRel("B", qc)), e: residualStats(qRel("E", qc)) }));

  const cyc = residualStats(
    samples.map((s) => {
      if (!s) return null;
      const a = 0.5 * normCV(s.a.B) ** 2;
      const b = 0.5 * normCV(s.b.B) ** 2;
      return { a, b, d: Math.abs(a - b) };
    }),
  );

  const instScalar = residualStats(
    samples.map((s) => {
      if (!s) return null;
      const a = Math.hypot(...Object.values(instantCV(s.a.B, obsPhase)));
      const b = Math.hypot(...Object.values(instantCV(s.b.B, obsPhase)));
      return { a, b, d: Math.abs(a - b) };
    }),
  );
  const instVector = (shift: number) =>
    residualStats(
      samples.map((s) => {
        if (!s) return null;
        const ra = rotateVec(instantCV(s.a.B, obsPhase + shift), k, THIRD);
        const fb = instantCV(s.b.B, obsPhase);
        return { a: Math.hypot(ra.x, ra.y, ra.z), b: Math.hypot(fb.x, fb.y, fb.z), d: Math.hypot(fb.x - ra.x, fb.y - ra.y, fb.z - ra.z) };
      }),
    );

  const evaluated = classes.some((c) => c.b.verdict !== "NOT EVALUATED");
  let bestQ: SymmetryReport["bestQ"] = null;
  if (evaluated) {
    const sorted = [...classes].filter((c) => Number.isFinite(c.b.globalRel)).sort((x, y) => x.b.globalRel - y.b.globalRel);
    bestQ = sorted[0]?.q ?? null;
  }
  const c0 = classes[0].b;
  const cp = classes[1].b;
  const cm = classes[2].b;
  const text = !evaluated
    ? `C3 qualification not evaluated: ${nLive === 0 ? "no live source (zero field)" : "no usable sample pair outside the exclusion halo or above the zero floor"}. Not evaluated is not symmetric.`
    : [
        `Static C3 (rotate 120°, same phase): ${fmt(c0)}.`,
        `Combined C3, q = +1 (rotate 120°, phase +120°): ${fmt(cp)}.`,
        `Combined C3, q = −1 (rotate 120°, phase −120°): ${fmt(cm)}.`,
        `Cycle-averaged |B̃|²/2: ${fmt(cyc)}. It holds for any one q and cannot tell them apart.`,
        winding.text,
        "A q class is the angular harmonic index modulo 3, not a pure OAM ℓ. None of these relations is confinement or transport.",
      ].join(" ");
  return {
    evaluated,
    liveSources: nLive,
    handedness,
    classes,
    bestQ,
    staticPhasor: c0,
    combinedPlus: cp,
    combinedMinus: cm,
    cycleAverage: cyc,
    staticScalarInstant: instScalar,
    staticVectorInstant: instVector(0),
    combinedVectorInstant: { plus: instVector(THIRD), minus: instVector(-THIRD) },
    winding,
    plan,
    text,
  };
}
