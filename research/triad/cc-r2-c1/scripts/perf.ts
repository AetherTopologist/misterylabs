/**
 * CC-R2-C1 Node timing of the separate homogeneous-medium kernel and its diagnostics.
 *   npx tsx research/triad/cc-r2-c1/scripts/perf.ts
 */
import { createEngine } from "../../../../src/instruments/triad/sim/engine";
import { fieldAt } from "../../../../src/instruments/triad/sim/fields";
import { fieldInMedium, shellAbsorption, sphereFlux } from "../../../../src/instruments/triad/sim/immersed";
import { immersedMedium, immersedSlice, nullSearchC1, symmetryAndHarmonics } from "../../../../src/instruments/triad/sim/immersedCompare";
import { DEFAULT_BUREAU, immersedView } from "../../../../src/instruments/triad/sim/bureau";

const eng = createEngine();
for (let i = 0; i < 120; i++) eng.step(1 / 60);
const F = eng.params.freqHz;
const src = eng.sources();
const form = eng.formation();
const axes = { origin: form.origin, e1: form.e1, e2: form.e2, n: form.n };
const R = form.radius;
const m = immersedMedium("drude-dry", F);

function time(label: string, reps: number, fn: () => unknown) {
  fn();
  const t0 = performance.now();
  for (let i = 0; i < reps; i++) fn();
  const ms = (performance.now() - t0) / reps;
  console.log(`| ${label} | ${reps} | ${ms < 0.01 ? (ms * 1000).toFixed(3) + " µs" : ms.toFixed(3) + " ms"} |`);
}

console.log(`# CC-R2-C1 Node performance (Node ${process.version}, engine fixture C, f = ${F.toExponential(3)} Hz, dry Drude)\n`);
console.log("| operation | reps | mean |\n|---|---|---|");
const p = { x: form.origin.x + 0.7 * R * form.e1.x, y: form.origin.y + 0.7 * R * form.e1.y, z: form.origin.z + 0.7 * R * form.e1.z };
time("fieldAt (vacuum, fields.ts), 1 point, 3 sources", 200000, () => fieldAt(src, p, F));
time("fieldInMedium, 1 point, 3 sources", 200000, () => fieldInMedium(src, p, F, m));
time("immersedSlice 150², medium", 20, () => immersedSlice(src, F, m, axes, 3.1 * R, 150));
time("sphereFlux 192×384", 10, () => sphereFlux(src, { center: form.origin, axis: form.n }, R + 10, F, m, 192, 384));
time("shellAbsorption 4×8 panels × 96×192", 3, () => shellAbsorption(src, { center: form.origin, axis: form.n }, R + 10, R + 20, F, m, 4, 8, 96, 192));
time("nullSearchC1 (B, phase 0)", 5, () => nullSearchC1(src, F, m, axes, R, "B", 0));
time("symmetryAndHarmonics", 5, () => symmetryAndHarmonics(src, F, m, axes, R));
const s = { ...DEFAULT_BUREAU, immersed: true };
time("bureau immersedView (vacuum + medium slices, adaptive grid)", 10, () => immersedView(s, src));
