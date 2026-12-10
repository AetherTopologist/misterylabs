// CC-R2-B Node timing (same method as cc-r2-a/scripts/cost-r2a.ts) plus one eedfAverages call. npx tsx research/triad/cc-r2-b/scripts/cost-r2b.ts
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
import { constantSigmaTable, eedfAverages } from "/home/user/misterylabs/src/instruments/triad/sim/collisions";
{
  const m = { components: [{ x: 1, table: constantSigmaTable(2.98e-20) }] };
  const n = 200; const t = performance.now();
  for (let i = 0; i < n; i++) eedfAverages(m, 2.5e25, { cls: "thermal-maxwellian", TeK: 294 }, 6.28e8);
  console.log(`eedfAverages (4000-point grid, research scripts only; not called per frame): ${(((performance.now() - t) / n) * 1000).toFixed(1)} µs`);
}
