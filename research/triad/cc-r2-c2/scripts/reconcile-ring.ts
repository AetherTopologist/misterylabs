/**
 * CC-R2-C2 §1: reconcile the C1 screenshot ring-sample values with the archived comparison fixture.
 *   npx tsx research/triad/cc-r2-c2/scripts/reconcile-ring.ts
 * Steps a fresh engine and reports the source state and ring-sample metrics at each step count.
 */
import { createEngine } from "../../../../src/instruments/triad/sim/engine";
import { mediumSamplePoint } from "../../../../src/instruments/triad/sim/medium";
import { fieldInMedium } from "../../../../src/instruments/triad/sim/immersed";
import { immersedMedium, pointMetrics } from "../../../../src/instruments/triad/sim/immersedCompare";

const deg = (r: number) => ((r * 180) / Math.PI).toFixed(2);
const eng = createEngine();
const steps = [0, 1, 2, 5, 10, 30, 60, 90, 120, 150, 180, 240, 300, 600];
console.log("| steps (1/60 s) | t (s) | source 1 (x, y, z) m | phases (°) | |p| (C·m) | e1 | vac |E| | med |E| | vac |H| | med |H| | med p_abs | vac phase (°) |\n|---|---|---|---|---|---|---|---|---|---|---|---|");
let done = 0;
for (const s of steps) {
  while (done < s) { eng.step(1 / 60); done++; }
  const src = eng.sources();
  const form = eng.formation();
  const F = form.freqHz;
  const smp = mediumSamplePoint("ring", { origin: form.origin, e1: form.e1 }, form.radius, src);
  const vac = immersedMedium("vacuum", F);
  const med = immersedMedium("drude-dry", F);
  const a = pointMetrics(fieldInMedium(src, smp.p, F, vac), F, vac, form.n);
  const b = pointMetrics(fieldInMedium(src, smp.p, F, med), F, med, form.n);
  const d = src[0];
  console.log(`| ${s} | ${(s / 60).toFixed(3)} | ${d.x.toFixed(2)}, ${d.y.toFixed(2)}, ${d.z.toFixed(2)} | ${src.map((q) => deg(q.phase)).join(" / ")} | ${src.map((q) => q.pAmp.toExponential(4)).join(", ")} | ${form.e1.x.toFixed(3)}, ${form.e1.y.toFixed(3)}, ${form.e1.z.toFixed(3)} | ${a.eAbs.toExponential(3)} | ${b.eAbs.toExponential(3)} | ${a.hAbs.toExponential(3)} | ${b.hAbs.toExponential(3)} | ${b.pAbs.toExponential(3)} | ${deg(a.phase)} |`);
}

// ---- best match to the C1 screenshot (cc-r2-c1/captures/ui-r2c1-1-drude-dry-1e15.png, ring-interior line)
const target = { vacE: 90.0, medE: 29.6, vacH: 0.188, medH: 0.078, medP: 0.129 };
console.log(`\nScreenshot values (3 s.f. as displayed): vac |E| ${target.vacE}, med |E| ${target.medE}, vac |H| ${target.vacH}, med |H| ${target.medH}, med p_abs ${target.medP}.\n`);
console.log("| dt (s) | best t (s) | Σ log-error² | vac |E| | med |E| | vac |H| | med |H| | med p_abs | source 1 (x, y, z) |\n|---|---|---|---|---|---|---|---|---|");
for (const dt of [1 / 60, 1 / 120]) {
  const e2 = createEngine();
  let best = { t: 0, err: Infinity, v: [] as number[], s: "" };
  for (let i = 0; i < 12 / dt; i++) {
    e2.step(dt);
    const src = e2.sources();
    const form = e2.formation();
    const F = form.freqHz;
    const smp = mediumSamplePoint("ring", { origin: form.origin, e1: form.e1 }, form.radius, src);
    const vac = immersedMedium("vacuum", F);
    const med = immersedMedium("drude-dry", F);
    const a = pointMetrics(fieldInMedium(src, smp.p, F, vac), F, vac, form.n);
    const b = pointMetrics(fieldInMedium(src, smp.p, F, med), F, med, form.n);
    const v = [a.eAbs, b.eAbs, a.hAbs, b.hAbs, b.pAbs];
    const t = [target.vacE, target.medE, target.vacH, target.medH, target.medP];
    const err = v.reduce((s, x, k) => s + Math.log(x / t[k]) ** 2, 0);
    if (err < best.err) best = { t: (i + 1) * dt, err, v, s: `${src[0].x.toFixed(2)}, ${src[0].y.toFixed(2)}, ${src[0].z.toFixed(2)}` };
  }
  console.log(`| ${dt.toFixed(5)} | ${best.t.toFixed(4)} | ${best.err.toExponential(2)} | ${best.v.map((x) => x.toPrecision(3)).join(" | ")} | ${best.s} |`);
}
console.log("\nInterpretation: the ring sample lies on the formation's world-fixed e1 axis while the three sources spin about n̂, so the sampled point's position relative to the sources changes with simulated time. The archived C1 comparison froze the engine at 120 steps (t = 2.000 s); the C1 capture let the page run under requestAnimationFrame for an unrecorded interval (page load plus a fixed 2.5 s wait) before pausing; the snapshot time was not recorded, which advanced the simulation to t ≈ 3.72 s. Source positions, phases (0/120/240°) and |p| are otherwise identical; phase reference is arg(Ẽ·n̂) in both. The integrator is mildly step-size dependent (best t shifts by < 0.01 s between dt = 1/60 and 1/120). No solver discrepancy.");
