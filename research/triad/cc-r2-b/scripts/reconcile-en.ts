/**
 * CC-R2-B §5: reconcile D0 reduced fields (≈0.5 Td sea level, ≈1.6 Td FL350) with R2-A defaults
 * (≈0.0036 Td, ≈0.012 Td). Changes one factor at a time. Historical results are not modified.
 *   npx tsx research/triad/cc-r2-b/scripts/reconcile-en.ts
 */
import { createEngine } from "../../../../src/instruments/triad/sim/engine";
import { fieldAt, solveDipoleMoment, type Dipole, type Vec } from "../../../../src/instruments/triad/sim/fields";
import { ringDipoles } from "../../../../src/instruments/triad/sim/qualify";
import { KB, isaTroposphere, nuFromMobility, TD } from "../../../../src/instruments/triad/sim/medium";

const N_SL = 101325 / (KB * 288.15);
const fl = isaTroposphere(10668);
const N_FL = fl.p / (KB * fl.T);
const R = 48;
const AXES = { origin: { x: 0, y: 0, z: 0 }, e1: { x: 1, y: 0, z: 0 }, e2: { x: 0, y: 1, z: 0 }, n: { x: 0, y: 0, z: 1 } };

function eAbs(d: Dipole[], p: Vec, f: number) {
  const a = fieldAt(d, p, f);
  return Math.sqrt(a.exR ** 2 + a.exI ** 2 + a.eyR ** 2 + a.eyI ** 2 + a.ezR ** 2 + a.ezI ** 2);
}
const add = (a: Vec, b: Vec, s: number): Vec => ({ x: a.x + b.x * s, y: a.y + b.y * s, z: a.z + b.z * s });
function engineAt(freqHz: number) {
  const e = createEngine();
  e.setParams({ ...e.params, freqHz });
  for (let i = 0; i < 120; i++) e.step(1 / 60);
  return e;
}

type Row = { step: string; changed: string; f: number; src: string; point: string; peak: number; ratio?: number };
const rows: Row[] = [];
for (const f of [1e6, 1e8]) {
  const p = solveDipoleMoment(100, f, 30);
  const d = ringDipoles(AXES, R, { pol: "normal", phasesDeg: [0, 120, 240] }, p);
  const s1 = { x: d[0].x, y: d[0].y, z: d[0].z };
  rows.push({ step: f === 1e6 ? "A" : "C", changed: f === 1e6 ? "D0 point reproduced" : "frequency 1 MHz → 100 MHz", f, src: "R1B ring fixture, commanded", point: "7 m above source 1 (on dipole axis)", peak: eAbs(d, add(s1, AXES.n, 7), f) });
  rows.push({ step: f === 1e6 ? "B" : "D", changed: "sample: on-axis → in-plane radial outward (equatorial), 7.01 m", f, src: "R1B ring fixture, commanded", point: "7.01 m radially outward of source 1", peak: eAbs(d, add(s1, { x: 1, y: 0, z: 0 }, 7.01), f) });
}
for (const f of [1e6, 1e8]) {
  const e = engineAt(f);
  const dips = e.sources();
  const form = e.formation();
  const cmd = solveDipoleMoment(e.params.eRef, f, e.params.rRef);
  const ratio = dips[0].pAmp / cmd;
  const s1 = { x: dips[0].x, y: dips[0].y, z: dips[0].z };
  const rad = (() => {
    const r = { x: s1.x - form.origin.x, y: s1.y - form.origin.y, z: s1.z - form.origin.z };
    const l = Math.hypot(r.x, r.y, r.z);
    return { x: r.x / l, y: r.y / l, z: r.z / l };
  })();
  const axis = { x: dips[0].ux, y: dips[0].uy, z: dips[0].uz };
  const cmdDips = dips.map((d) => ({ ...d, pAmp: cmd }));
  rows.push({ step: f === 1e6 ? "E1" : "E", changed: "geometry: fixture → engine formation (vertical dipoles, bore frame), commanded", f, src: "engine geometry, commanded moment", point: "7.01 m radially outward of source 1", peak: eAbs(cmdDips, add(s1, rad, 7.01), f), ratio: 1 });
  rows.push({ step: f === 1e6 ? "F1" : "F", changed: "moment: commanded → delivered (energy budget)", f, src: "engine.sources(), delivered", point: "7.01 m radially outward of source 1 (R2-A halo sample)", peak: eAbs(dips, add(s1, rad, 7.01), f), ratio });
  rows.push({ step: f === 1e6 ? "G1" : "G", changed: "engine delivered, on-axis point", f, src: "engine.sources(), delivered", point: "7 m along the dipole axis from source 1", peak: eAbs(dips, add(s1, axis, 7), f), ratio });
}

const td = (peak: number, N: number) => peak / Math.SQRT2 / N / TD;
console.log("# CC-R2-B reduced-field reconciliation (D0 ↔ R2-A)\n");
console.log(`N: sea level ${N_SL.toExponential(4)} m⁻³; FL350 ${N_FL.toExponential(4)} m⁻³ (ISA, ideal gas; identical in D0 and R2-A).`);
console.log("Both phases use E_rms = |Ẽ|/√2 (peak phasor → RMS) and the ordinary reduced field E_rms/N.\n");
console.log("| step | change from previous | f | source | point | |Ẽ| peak (V/m) | delivered ratio | E_rms/N SL (Td) | E_rms/N FL350 (Td) |\n|---|---|---|---|---|---|---|---|---|");
for (const r of rows) console.log(`| ${r.step} | ${r.changed} | ${r.f.toExponential(0)} | ${r.src} | ${r.point} | ${r.peak.toPrecision(4)} | ${r.ratio === undefined ? "1 (fixture)" : r.ratio.toFixed(4)} | ${td(r.peak, N_SL).toExponential(3)} | ${td(r.peak, N_FL).toExponential(3)} |`);
const nu = nuFromMobility(N_SL);
console.log("\nEffective vs ordinary reduced field, E_eff/E_rms = ν/√(ν² + ω²), thermal ν (mobility, sea level) = " + nu.toExponential(3) + " s⁻¹:");
for (const f of [1e6, 1e8, 1e9]) {
  const w = 2 * Math.PI * f;
  console.log(`- f = ${f.toExponential(0)} Hz: ${(nu / Math.hypot(nu, w)).toFixed(6)}`);
}
console.log("\nHalo: D0 used 7.00 m (on the 7 m boundary); R2-A uses 7.01 m. Near-field factor (7.01/7)³ = " + ((7.01 / 7) ** 3).toFixed(5) + ".");
