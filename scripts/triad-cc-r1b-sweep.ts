/**
 * TRIAD CC-R1B electrical-size sweep. Diagnostics only; reproducible and deterministic.
 *
 *   npx tsx scripts/triad-cc-r1b-sweep.ts            (markdown tables on stdout)
 *   npx tsx scripts/triad-cc-r1b-sweep.ts --json     (machine-readable rows)
 *
 * Geometry held fixed: 48 m ring, three sources at 120° about +n̂ (right-handed frame), observation ring
 * ρ = 0.7 R in the orbit plane, R1A sample plan. Only frequency changes, and the dipole moment where the
 * chosen normalization requires it. No kernel, default or controller is touched.
 */
import { SWEEP_FREQS, sweepRow, threeClocks, motionDiagnostics, type Normalization, type RingFixture, type SweepRow } from "../src/instruments/triad/sim/qualify";
import type { Axes } from "../src/instruments/triad/sim/harmonics";

const R = 48;
const AXES: Axes = { origin: { x: 0, y: 0, z: 0 }, e1: { x: 1, y: 0, z: 0 }, e2: { x: 0, y: 1, z: 0 }, n: { x: 0, y: 0, z: 1 } };
const FIXTURES: { name: string; fx: RingFixture }[] = [
  { name: "normal-polarized, phases 0/120/240", fx: { pol: "normal", phasesDeg: [0, 120, 240] } },
  { name: "in-plane (u1) polarized, phases 0/120/240", fx: { pol: "inplane", phasesDeg: [0, 120, 240] } },
  { name: "normal-polarized, 0/120/240, node 3 bent 1°", fx: { pol: "normal", phasesDeg: [0, 120, 240], bendDeg: 1 } },
];
const json = process.argv.includes("--json");
const e = (x: number, d = 2) => (Number.isFinite(x) ? x.toExponential(d) : "—");
const w = (r: Record<"0" | "1" | "-1", number>) => `${r["0"].toFixed(4)} / ${r["1"].toFixed(4)} / ${r["-1"].toFixed(4)}`;

const out: { fixture: string; mode: Normalization; rows: SweepRow[]; ms: number }[] = [];
for (const { name, fx } of FIXTURES) {
  const t0 = performance.now();
  const rows = SWEEP_FREQS.map((f) => sweepRow(AXES, R, fx, f, "reference-field"));
  out.push({ fixture: name, mode: "reference-field", rows, ms: performance.now() - t0 });
}
const norm = (["moment", "reference-field", "power"] as const).map((mode) => ({ mode, row: sweepRow(AXES, R, FIXTURES[1].fx, 1e7, mode) }));
const clocks = threeClocks(AXES, R, 1e8, 1.2, 0.5, [
  { label: "stationary, w+", orbitSense: 0, winding: 1 },
  { label: "stationary, w−", orbitSense: 0, winding: -1 },
  { label: "Ω+, w+", orbitSense: 1, winding: 1 },
  { label: "Ω−, w+", orbitSense: -1, winding: 1 },
  { label: "Ω+, w−", orbitSense: 1, winding: -1 },
  { label: "Ω−, w−", orbitSense: -1, winding: -1 },
]);
const motion = motionDiagnostics(1.2, R, 80, 1e8, 6148);

if (json) {
  console.log(JSON.stringify({ sweeps: out, normalization: norm, clocks, motion }, null, 1));
} else {
  console.log("# TRIAD CC-R1B electrical-size sweep\n");
  console.log("Weights are sampled q-class weights (q = 0 / +1 / −1) over the R1A orbit set, not energies. Ring spectra: ρ = 0.7R, z = 0, co-rotating (ρ̂, φ̂, ẑ), a_m with e^{+jmφ} synthesis.\n");
  const r0 = out[0].rows;
  console.log("## Electrical size\n");
  console.log("| f | λ (m) | kR | separation/λ | diameter/λ | ring-to-source/λ | ring ρ / aperture | 2D²/λ (m) | note |");
  console.log("|---|---|---|---|---|---|---|---|---|");
  for (const r of r0) console.log(`| ${e(r.freqHz, 0)} | ${e(r.lambdaM)} | ${r.kR.toFixed(3)} | ${e(r.separationOverLambda)} | ${e(r.diameterOverLambda)} | ${e(r.ringSourceDistanceOverLambda)} | ${r.ringOverAperture.toFixed(2)} | ${e(r.fraunhoferM)} | ${r.fraunhoferNote} |`);
  for (const s of out) {
    console.log(`\n## ${s.fixture} (normalization: ${s.mode}; ${s.ms.toFixed(0)} ms)\n`);
    console.log("| f | q weights B | q weights E | E/B | ring N | converged | m95 B / E | dominant resolved B harmonics m:fraction | ring class power B | off-sample residual B | edge fraction B | best-q residual |");
    console.log("|---|---|---|---|---|---|---|---|---|---|---|---|");
    for (const r of s.rows)
      console.log(
        `| ${e(r.freqHz, 0)} | ${w(r.q.B.weights)} | ${w(r.q.E.weights)} | ${r.q.disagreement ? "disagree" : "agree"} | ${r.ringN} | ${r.converged} | ${r.m95B} / ${r.m95E} | ${r.dominantB.map((l) => `${l.m}:${l.fraction.toFixed(3)}`).join(" ")} | ${w(r.classPowerB)} | ${e(r.offSampleB, 1)} | ${e(r.edgeB, 1)} | ${e(r.symmetryBest, 1)} (q ${r.bestQ ?? "—"}) |`,
      );
  }
  console.log("\n## Normalization invariance (in-plane fixture, 10 MHz)\n");
  console.log("| normalization | p (C·m) | peak B line power | q weights B | dominant B harmonics |");
  console.log("|---|---|---|---|---|");
  for (const { mode, row } of norm) console.log(`| ${mode} | ${e(row.pAmp, 3)} | ${e(row.peakB, 3)} | ${w(row.q.B.weights)} | ${row.dominantB.map((l) => `${l.m}:${l.fraction.toFixed(6)}`).join(" ")} |`);
  console.log("\n## Three Clocks (100 MHz, Ω = 1.2 rad/s, t = 0.5 s)\n");
  for (const c of clocks) console.log(`- ${c.text}`);
  console.log(`\n## Frozen-position heuristics\n\n${motion.text}`);
}
