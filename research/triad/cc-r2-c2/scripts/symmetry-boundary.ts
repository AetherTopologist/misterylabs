/**
 * CC-R2-C2 §7: how a PEC boundary changes the R1A/R1B rotation–phase symmetry classes and ring harmonics.
 * Sources-plus-images in vacuum (exact for a PEC plane, Gate C2-C). Source-induced and boundary-induced breaking are
 * separated by running an exact C3 fixture and the engine fixture against the same planes.
 *   npx tsx research/triad/cc-r2-c2/scripts/symmetry-boundary.ts
 */
import { createEngine } from "../../../../src/instruments/triad/sim/engine";
import type { Dipole, Vec } from "../../../../src/instruments/triad/sim/fields";
import { DEFAULT_ORBIT_PLAN, dominantHarmonics, kernelSampler, qDecompose, resolvedRingSpectrum, rotP, rotV, suggestN } from "../../../../src/instruments/triad/sim/harmonics";
import { pecImage, type Plane } from "../../../../src/instruments/triad/sim/dipoleBoundary";

const eng = createEngine();
for (let i = 0; i < 120; i++) eng.step(1 / 60);
const F = eng.params.freqHz;
const src = eng.sources().filter((d) => !d.dark);
const form = eng.formation();
const axes = { origin: form.origin, e1: form.e1, e2: form.e2, n: form.n };
const R = form.radius;
const add = (a: Vec, b: Vec, s = 1): Vec => ({ x: a.x + s * b.x, y: a.y + s * b.y, z: a.z + s * b.z });

// Exact C3 fixture: source 0 rotated by 120° and 240° about n through the origin, phase stepped by the engine's
// winding sign × 120°. Equal moments.
const s0 = src[0];
const step = Math.sign(Math.atan2(Math.sin(src[1].phase - s0.phase), Math.cos(src[1].phase - s0.phase))) * ((2 * Math.PI) / 3);
const exact: Dipole[] = [0, 1, 2].map((i) => {
  const ang = (i * 2 * Math.PI) / 3;
  const p = rotP({ x: s0.x, y: s0.y, z: s0.z }, form.origin, form.n, ang);
  const u = rotV({ x: s0.ux, y: s0.uy, z: s0.uz }, form.n, ang);
  return { ...s0, x: p.x, y: p.y, z: p.z, ux: u.x, uy: u.y, uz: u.z, phase: s0.phase + i * step };
});

// The sample set spans rings 0.35R…1.3R and lifts ±0.25R (DEFAULT_ORBIT_PLAN). Every plane keeps all samples and all
// sources on the vacuum side: the source-to-plane distance is D = 1.6R in every case.
const D = 1.6 * R;
const tilt = (deg: number): Vec => { const a = (deg * Math.PI) / 180; return { x: -form.n.x * Math.cos(a) - form.e1.x * Math.sin(a), y: -form.n.y * Math.cos(a) - form.e1.y * Math.sin(a), z: -form.n.z * Math.cos(a) - form.e1.z * Math.sin(a) }; };
const plane = (normalAway: Vec, dist: number): Plane => ({ point: add(form.origin, normalAway, dist), normal: normalAway });
const cases: { name: string; pl: Plane | null; preserves: string }[] = [
  { name: "no boundary (vacuum)", pl: null, preserves: "—" },
  { name: "PEC plane parallel to the orbit plane, 1.6R below", pl: plane(tilt(0), D), preserves: "rotation about n through the origin maps the plane to itself" },
  { name: "PEC plane tilted 30°, 1.6R away", pl: plane(tilt(30), D), preserves: "no rotation about n preserves it" },
  { name: "PEC plane perpendicular to the orbit plane (normal e1), 1.6R from the origin", pl: plane(tilt(90), D), preserves: "no rotation about n preserves it" },
  { name: "PEC plane perpendicular, 4R from the origin", pl: plane(tilt(90), 4 * R), preserves: "no rotation about n preserves it (far)" },
  { name: "PEC plane perpendicular, 10R from the origin", pl: plane(tilt(90), 10 * R), preserves: "no rotation about n preserves it (farther)" },
];

const N = suggestN(F, R, 0.7, 1 << 13);
const f4 = (x: number) => (Number.isFinite(x) ? x.toFixed(6) : "—");
const e2 = (x: number) => (Number.isFinite(x) ? x.toExponential(2) : "—");
console.log("# CC-R2-C2 symmetry under a PEC boundary (sources + exact images, vacuum)\n");
console.log(`Engine fixture at t = ${eng.now().toFixed(3)} s: f = ${F.toExponential(3)} Hz, R = ${R} m, ${src.length} live sources, phases ${src.map((d) => ((d.phase * 180) / Math.PI).toFixed(2)).join("°, ")}°, |p| ${src.map((d) => d.pAmp.toExponential(4)).join(", ")} C·m.`);
console.log(`Exact C3 fixture: source 0 of the engine fixture rotated by 0/120/240° about n through the origin, phase step ${((step * 180) / Math.PI).toFixed(0)}°, equal moments.`);
console.log(`q classes: orbit-closed sample set (DEFAULT_ORBIT_PLAN, rings ${DEFAULT_ORBIT_PLAN.rings.join("/")}R, lifts ${DEFAULT_ORBIT_PLAN.lifts.join("/")}R). Ring harmonics: ρ = 0.7R in the orbit plane, N = ${N} (doubled for the resolution check).\n`);
console.log("Every source and sample point lies on the vacuum side of each plane. Images are exact for a perfect conductor (Gate C2-C: tangential E and normal B vanish on the plane to < 1e-13).\n");

for (const [fname, fx] of [["exact C3 fixture", exact], ["engine fixture", src]] as const) {
  console.log(`## ${fname}\n`);
  console.log("| boundary | what it preserves | q weights B (0 / +1 / −1) | dominant | pure | ring class power B (0 / +1 / −1) | off-class ring power B | top resolved B harmonics m (fraction) |\n|---|---|---|---|---|---|---|---|");
  let dom: string | null = null;
  for (const c of cases) {
    const all = c.pl ? [...fx, ...fx.map((d) => pecImage(d, c.pl!))] : fx;
    const smp = kernelSampler(all, F);
    const q = qDecompose(smp, axes, R, fx, DEFAULT_ORBIT_PLAN);
    const ring = resolvedRingSpectrum(smp, axes, R, { rho: 0.7, z: 0 }, N, DEFAULT_ORBIT_PLAN.halo, fx);
    const w = q.B.weights;
    const cp = ring.classPower.B;
    if (!c.pl) dom = String(q.B.dominant);
    const off = dom === null ? NaN : 1 - (cp as Record<string, number>)[dom];
    console.log(`| ${c.name} | ${c.preserves} | ${f4(w["0"])} / ${f4(w["1"])} / ${f4(w["-1"])} | ${q.B.dominant} | ${q.B.pure} | ${f4(cp["0"])} / ${f4(cp["1"])} / ${f4(cp["-1"])} | ${e2(off)} | ${dominantHarmonics(ring.B, 5).map((l) => `${l.m} (${l.fraction.toFixed(4)})`).join(", ")} |`);
  }
  console.log("");
}

console.log("## Reading\n");
console.log("OBSERVATION: the table above. 'Off-class ring power' is the fraction of ring spectral power outside the vacuum dominant class.\n");
console.log("MODEL: a boundary that is invariant under the rotation R(120°) about n through the origin (the parallel plane) commutes with the combined rotation–phase operation, so the image system inherits the source system's class; any off-class content then comes from the sources. A boundary that is not invariant (tilted, perpendicular) can populate other classes even for an exact C3 source system; that content is boundary-induced and decreases as the plane recedes (image fields fall with distance).\n");
console.log("INTERPRETATION limits: harmonic redistribution on a ring is not orbital angular momentum; no angular-momentum flux is computed here. Imposed source phases are not a time crystal.\n");
