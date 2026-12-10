// CC-R2-A Node timing: Medium Gate + ledger per call. npx tsx research/triad/cc-r2-a/scripts/cost-r2a.ts
import { engineSourceState } from "/home/user/misterylabs/src/instruments/triad/sim/bureau";
import { createEngine } from "/home/user/misterylabs/src/instruments/triad/sim/engine";
import { buildLedger } from "/home/user/misterylabs/src/instruments/triad/sim/ledger";
import { MEDIUM_PRESETS, evaluateMedium, mediumSamplePoint } from "/home/user/misterylabs/src/instruments/triad/sim/medium";
const e = createEngine(); for (let i = 0; i < 120; i++) e.step(1 / 60);
const d = e.sources(); const src = engineSourceState(d, e); const f = e.formation();
for (const p of MEDIUM_PRESETS) {
  const s = mediumSamplePoint("ring", f, f.radius, d);
  for (let i = 0; i < 200; i++) buildLedger(src, evaluateMedium(p, src, s));
  const n = 2000; const t = performance.now();
  for (let i = 0; i < n; i++) buildLedger(src, evaluateMedium(p, src, s));
  console.log(`${p.id}: ${(((performance.now() - t) / n) * 1000).toFixed(1)} µs per evaluate+ledger`);
}
