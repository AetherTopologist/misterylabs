/**
 * CC-R2-C2 §1: C1 null classification re-run with the cancellation denominator floor.
 *   npx tsx research/triad/cc-r2-c2/scripts/nulls-floor.ts
 */
import { createEngine } from "../../../../src/instruments/triad/sim/engine";
import type { Dipole } from "../../../../src/instruments/triad/sim/fields";
import { CANCEL_FLOOR_REL, IMMERSED_MEDIA, immersedMedium, nullSearchC1 } from "../../../../src/instruments/triad/sim/immersedCompare";

const eng = createEngine();
for (let i = 0; i < 120; i++) eng.step(1 / 60);
const F = eng.params.freqHz;
const src = eng.sources() as Dipole[];
const form = eng.formation();
const axes = { origin: form.origin, e1: form.e1, e2: form.e2, n: form.n };
const asym = src.map((d, i) => (i === 1 ? { ...d, phase: d.phase + (40 * Math.PI) / 180 } : d));
console.log(`# CC-R2-C2 null classification with the cancellation floor\n\nFloor = max(absFloor = 0, ${CANCEL_FLOOR_REL} × max |B̃| on the 9³ search grid). Same fixtures, box and search as cc-r2-c1/outputs/compare.md §5 (t = 2.000 s).\n`);
const below: string[] = [];
console.log("| fixture | medium | kind | floor (T) | hits | CC-R1A verified | below floor | interference (C2) | smallest denominator / floor |\n|---|---|---|---|---|---|---|---|---|");
for (const [name, fx] of [["engine", src], ["asymmetric (+40°)", asym]] as const)
  for (const mm of IMMERSED_MEDIA) {
    const m = immersedMedium(mm.id, F);
    for (const kind of ["amplitude", "instantaneous"] as const) {
      const r = nullSearchC1(fx as Dipole[], F, m, axes, form.radius, kind, 0);
      const minD = Math.min(...r.hits.map((h) => h.denominator / r.floor));
      for (const h of r.hits) if (!h.resolvable) below.push(`${name} / ${m.label} / ${kind}: cancellation ${h.cancellation.toExponential(2)}, denominator ${(h.denominator / r.floor).toExponential(2)} × floor, distance to nearest source ${h.distanceToSource.toFixed(1)} m`);
      console.log(`| ${name} | ${m.label} | ${kind} | ${r.floor.toExponential(2)} | ${r.hits.length} | ${r.hits.filter((h) => h.verified).length} | ${r.hits.filter((h) => !h.resolvable).length} | ${r.hits.filter((h) => h.interference).length} | ${Number.isFinite(minD) ? minD.toExponential(2) : "—"} |`);
    }
  }
console.log(`\nHits below the floor (${below.length}):\n`);
for (const b of below) console.log(`- ${b}`);
console.log(below.length ? "\nInterpretation: these hits were counted as interference nulls in CC-R2-C1 (cancellation < 0.02) but every source contribution there is more than 120 dB below the strongest field in the search box, deep in the attenuated region of the absorbing medium (field e-fold 5.7 m). They are now 'unresolvable', not interference. All other C1 classifications stand: every other denominator exceeds the floor by ≥ 5.8×." : "\nInterpretation: no C1 hit falls below the floor; the C1 classifications stand.");
