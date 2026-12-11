/**
 * CC-R2-C1 §4 source normalization: model A (fixed moment), model C (engine vacuum fixture), model B (investigated only).
 *   npx tsx research/triad/cc-r2-c1/scripts/source-models.ts
 */
import { createEngine } from "../../../../src/instruments/triad/sim/engine";
import { radiatedPower, solveDipoleMoment } from "../../../../src/instruments/triad/sim/fields";
import { analyticFlux, powerNormalization, SOURCE_MODEL_TEXT, wave } from "../../../../src/instruments/triad/sim/immersed";
import { immersedMedium, IMMERSED_MEDIA } from "../../../../src/instruments/triad/sim/immersedCompare";

const e3 = (x: number | null | undefined, d = 3) => (x === null || x === undefined || !Number.isFinite(x) ? "—" : x.toExponential(d - 1));
const eng = createEngine();
for (let i = 0; i < 120; i++) eng.step(1 / 60);
const F = eng.params.freqHz;
const W = 2 * Math.PI * F;
const snap = eng.snapshot();
const pDel = eng.sources()[0].pAmp;
const pCmd = solveDipoleMoment(eng.params.eRef, F, eng.params.rRef);

console.log("# CC-R2-C1 source normalization contract\n");
for (const k of ["A-fixed-moment", "C-engine-vacuum-fixture", "B-fixed-power"] as const) console.log(`- ${SOURCE_MODEL_TEXT[k]}`);
console.log(`\nEngine at defaults: commanded |p| = ${e3(pCmd, 4)} C·m (E_ref ${eng.params.eRef} V/m at ${eng.params.rRef} m, vacuum), delivered |p| = ${e3(pDel, 4)} C·m (ratio ${(pDel / pCmd).toFixed(6)}), vacuum P_rad per source ${e3(radiatedPower(pDel, W), 4)} W; engine snapshot pRad ${e3(snap.pRad, 4)} W, pBudget ${e3(snap.pBudget, 4)} W, scale ${snap.scale.toFixed(6)}.\n`);

console.log("## Model A/C: outward power through a sphere around ONE delivered moment, by medium\n");
console.log("| medium | P(1 m) (W) | P(4 m = exclusion) (W) | P(10 m) (W) | P(30 m) (W) | P(4 m)/P_vac |\n|---|---|---|---|---|---|");
for (const m of IMMERSED_MEDIA.map((x) => immersedMedium(x.id, F))) {
  const P = (r: number) => analyticFlux(pDel, F, m, r)!;
  console.log(`| ${m.label} | ${e3(P(1))} | ${e3(P(4))} | ${e3(P(10))} | ${e3(P(30))} | ${(P(4) / radiatedPower(pDel, W)).toPrecision(4)} |`);
}
console.log("\nWith the moment fixed, the power that crosses a given sphere depends on the medium and, in a lossy medium, on the sphere radius. None of these is the power the physical source would deliver: that needs the source's internal impedance and the near-field loading inside the exclusion radius, which are NOT COMPUTED.\n");

console.log("## Model B (investigation only): |p| that would put the engine's per-source vacuum power through a sphere of radius r_ref\n");
const Pref = radiatedPower(pDel, W);
console.log(`Target P_ref = ${e3(Pref, 4)} W (vacuum per-source radiated power at the delivered moment).\n`);
console.log("| medium | r_ref = 0.1 m | 1 m | 4 m | 10 m | 30 m | 100 m |\n|---|---|---|---|---|---|---|");
const neg = { id: "neg", label: "Collisionless reference ε_r = −3 (lossless)", epsR: { re: -3, im: 0 }, muR: 1, provenance: "prescribed" };
for (const m of [...IMMERSED_MEDIA.map((x) => immersedMedium(x.id, F)), neg]) {
  const row = [0.1, 1, 4, 10, 30, 100].map((r) => { const p = powerNormalization(Pref, F, m, r); return p === null ? "undefined (P ≤ 0)" : (p / pDel).toPrecision(4); });
  console.log(`| ${m.label} | ${row.join(" | ")} |`);
}
console.log("\nEntries are |p_B| / |p_delivered|. Findings: (1) in vacuum and lossless dielectrics the ratio is radius-independent (flux is conserved); (2) in a lossy medium it depends on the declared radius, growing as e^{αr} far out and shrinking toward 0 as r_ref → 0 because near-field absorption diverges; (3) in a lossless negative-ε medium the outward power is identically zero, so no moment satisfies the condition. Model B therefore needs a declared reference surface AND a source model with finite size before it can be implemented; it is not implemented in CC-R2-C1.\n");
for (const m of IMMERSED_MEDIA.map((x) => immersedMedium(x.id, F))) { const w = wave(F, m); void w; }
