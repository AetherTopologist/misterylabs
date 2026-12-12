/**
 * CC-R2-C2 Node timings of the boundary solvers (median of repeated runs). The engine kernel is untouched.
 *   npx tsx research/triad/cc-r2-c2/scripts/perf.ts
 */
import { solveStack, energyLedger, boundaryResiduals } from "../../../../src/instruments/triad/sim/interface";
import { boundaryView, presetState, stackOf } from "../../../../src/instruments/triad/sim/boundaryView";
import { vedField, vedPower, vedSurfaceClosure } from "../../../../src/instruments/triad/sim/dipoleBoundary";
import { createEngine } from "../../../../src/instruments/triad/sim/engine";

function time(label: string, f: () => unknown, reps: number) {
  f();
  const t: number[] = [];
  for (let i = 0; i < reps; i++) { const a = performance.now(); f(); t.push(performance.now() - a); }
  t.sort((x, y) => x - y);
  console.log(`| ${label} | ${t[Math.floor(t.length / 2)].toFixed(3)} | ${t[0].toFixed(3)} | ${reps} |`);
}
console.log("# CC-R2-C2 performance (Node, median of repeated runs)\n");
console.log("| operation | median ms | min ms | runs |\n|---|---|---|---|");
const st = presetState("absorbing");
const inc = { freqHz: st.freqHz, thetaRad: (st.thetaDeg * Math.PI) / 180, pol: st.pol };
const sol = solveStack(stackOf(st), inc);
time("solveStack (1 layer)", () => solveStack(stackOf(st), inc), 2000);
const many = { ambient: { epsR: { re: 1, im: 0 }, muR: 1 }, layers: Array.from({ length: 50 }, (_, i) => ({ medium: { epsR: { re: i % 2 ? 2.25 : 4, im: -0.01 }, muR: 1 }, d: 0.3 })), substrate: { epsR: { re: 1, im: 0 }, muR: 1 } };
time("solveStack (50 layers)", () => solveStack(many as never, inc), 500);
time("energyLedger (1 layer, 16 panels × 12 nodes)", () => energyLedger(sol, 16, 12), 500);
time("boundaryResiduals (1 layer)", () => boundaryResiduals(sol), 2000);
time("boundaryView absorbing, n = 150", () => boundaryView(st, 150), 20);
time("boundaryView drude-dry, n = 150", () => boundaryView(presetState("drude-dry"), 150), 20);
const pr = { freqHz: 1e8, eps1: 1, eps2: { re: 4, im: -1 }, h: 0.5, p: 1e-8 };
if (!vedField(pr, 2, 1).ok) throw new Error("vedField refused");
time("vedField (reflected, 1 point, 16 nodes)", () => vedField(pr, 2, 1), 50);
time("vedPower", () => vedPower(pr), 50);
time("vedSurfaceClosure (Rs = 3 m, 24 × 24)", () => vedSurfaceClosure(pr, 3, 24, 24, 16), 3);
const eng = createEngine();
time("engine.step(1/60) (reference; unchanged module)", () => eng.step(1 / 60), 2000);
