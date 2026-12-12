/**
 * CC-R2-C2 §1: spatial-resolution convergence of the Immersed Field display (amplitude, phase, Poynting flux).
 *   npx tsx research/triad/cc-r2-c2/scripts/convergence.ts
 * The kernel is evaluated exactly at every grid node; what converges is the DISPLAYED field between nodes. Each grid
 * is compared with the exact kernel at 4000 seeded random off-grid points, using the nearest-cell value (what the
 * canvas shows) and bilinear interpolation (what an eye or a smoother would infer). Engine fixture C at t = 2.000 s.
 */
import { createEngine } from "../../../../src/instruments/triad/sim/engine";
import { R_MIN, type Dipole, type Vec } from "../../../../src/instruments/triad/sim/fields";
import { fieldInMedium } from "../../../../src/instruments/triad/sim/immersed";
import { immersedMedium, immersedSlice, phaseQuality, pointMetrics } from "../../../../src/instruments/triad/sim/immersedCompare";

const eng = createEngine();
for (let i = 0; i < 120; i++) eng.step(1 / 60);
const form = eng.formation();
const F = form.freqHz;
const axes = { origin: form.origin, e1: form.e1, e2: form.e2, n: form.n };
const src = eng.sources() as Dipole[];
const span = Math.max(80, form.radius * 3.1);
const lam = 299792458 / F;
let seed = 12345;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const at = (u: number, v: number): Vec => ({ x: axes.origin.x + axes.e1.x * u + axes.e2.x * v, y: axes.origin.y + axes.e1.y * u + axes.e2.y * v, z: axes.origin.z + axes.e1.z * u + axes.e2.z * v });
const pts: { u: number; v: number }[] = [];
while (pts.length < 4000) {
  const u = (rnd() - 0.5) * span * 0.98;
  const v = (rnd() - 0.5) * span * 0.98;
  const p = at(u, v);
  if (src.some((d) => Math.hypot(p.x - d.x, p.y - d.y, p.z - d.z) < R_MIN + 2)) continue;
  pts.push({ u, v });
}
const q = (a: number[], f: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(f * s.length))]; };
const wrap = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

console.log(`# CC-R2-C2 display resolution convergence (Immersed Field)\n\nFixture C at engine t = 2.000 s (120 steps of 1/60 s), f = ${F.toExponential(3)} Hz, λ_vac = ${lam.toFixed(3)} m, slice ${span.toFixed(1)} m square in the orbit plane, 4000 seeded off-grid points more than ${R_MIN + 2} m from every source. Errors are relative to the exact kernel at each point: |Ẽ| and |⟨S⟩| as |display − exact|/exact; phase arg(Ẽ·n̂) and the in-plane ⟨S⟩ direction as absolute angles. Phase statistics use only points where the exact |Ẽ·n̂| exceeds 1e-3 of the local |Ẽ| (the phaseQuality low-amplitude criterion: where the phase is defined).\n`);
for (const id of ["vacuum", "drude-dry"] as const) {
  const m = immersedMedium(id, F);
  const exact = pts.map(({ u, v }) => {
    const f = fieldInMedium(src, at(u, v), F, m);
    const pm = pointMetrics(f, F, m, axes.n);
    const s1 = pm.S.x * axes.e1.x + pm.S.y * axes.e1.y + pm.S.z * axes.e1.z;
    const s2 = pm.S.x * axes.e2.x + pm.S.y * axes.e2.y + pm.S.z * axes.e2.z;
    const cr = f.E.xr * axes.n.x + f.E.yr * axes.n.y + f.E.zr * axes.n.z;
    const ci = f.E.xi * axes.n.x + f.E.yi * axes.n.y + f.E.zi * axes.n.z;
    return { e: pm.eAbs, ph: pm.phase, c: Math.hypot(cr, ci), cr, ci, s: Math.hypot(pm.S.x, pm.S.y, pm.S.z), dir: Math.atan2(s2, s1) };
  });
  console.log(`\n## ${m.label}\n`);
  console.log("| cells per side | cell (m) | cells per λ | phase cells flagged (low / unresolved) | |Ẽ| nearest p50 / p95 | |Ẽ| bilinear p50 / p95 | phase nearest p50 / p95 (°) | phase bilinear-complex p50 / p95 (°) | |⟨S⟩| bilinear p50 / p95 | ⟨S⟩ direction bilinear p50 / p95 (°) | ms |\n|---|---|---|---|---|---|---|---|---|---|---|");
  for (const n of [51, 76, 101, 151, 201, 251, 301, 401]) {
    const t0 = performance.now();
    const sl = immersedSlice(src, F, m, axes, span, n);
    const ms = performance.now() - t0;
    const pq = phaseQuality(sl);
    const low = pq.filter((x) => x === 1).length / pq.length;
    const unr = pq.filter((x) => x === 2).length / pq.length;
    const cell = span / (n - 1);
    // complex reference component from |c| and phase, for complex bilinear interpolation of Ẽ·n̂
    const cre = new Float64Array(n * n), cim = new Float64Array(n * n);
    for (let k = 0; k < n * n; k++) { cre[k] = sl.cAbs[k] * Math.cos(sl.phase[k]); cim[k] = sl.cAbs[k] * Math.sin(sl.phase[k]); }
    const eN: number[] = [], eB: number[] = [], pN: number[] = [], pB: number[] = [], sB: number[] = [], dB: number[] = [];
    pts.forEach(({ u, v }, idx) => {
      const x = (u / span + 0.5) * (n - 1), y = (v / span + 0.5) * (n - 1);
      const i0 = Math.min(n - 2, Math.floor(x)), j0 = Math.min(n - 2, Math.floor(y));
      const fx = x - i0, fy = y - j0;
      const ks = [j0 * n + i0, j0 * n + i0 + 1, (j0 + 1) * n + i0, (j0 + 1) * n + i0 + 1];
      if (ks.some((k) => sl.invalid[k])) return;
      const w = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
      const bl = (a: Float64Array) => ks.reduce((s, k, i) => s + w[i] * a[k], 0);
      const kn = Math.round(y) * n + Math.round(x);
      const ex = exact[idx];
      eN.push(Math.abs(sl.eAbs[kn] - ex.e) / ex.e);
      eB.push(Math.abs(bl(sl.eAbs) - ex.e) / ex.e);
      if (ex.c > 1e-3 * ex.e) {
        pN.push((wrap(sl.phase[kn] - ex.ph) * 180) / Math.PI);
        pB.push((wrap(Math.atan2(bl(cim), bl(cre)) - ex.ph) * 180) / Math.PI);
      }
      sB.push(Math.abs(bl(sl.sAbs) - ex.s) / ex.s);
      dB.push((wrap(Math.atan2(bl(sl.s2), bl(sl.s1)) - ex.dir) * 180) / Math.PI);
    });
    const f2 = (a: number[]) => `${q(a, 0.5).toExponential(1)} / ${q(a, 0.95).toExponential(1)}`;
    const f1 = (a: number[]) => `${q(a, 0.5).toFixed(1)} / ${q(a, 0.95).toFixed(1)}`;
    console.log(`| ${n} | ${cell.toFixed(3)} | ${(lam / cell).toFixed(1)} | ${(100 * low).toFixed(1)} % / ${(100 * unr).toFixed(1)} % | ${f2(eN)} | ${f2(eB)} | ${f1(pN)} | ${f1(pB)} | ${f2(sB)} | ${f1(dB)} | ${ms.toFixed(0)} |`);
  }
}
console.log("\nReading: the kernel itself is exact at every node (C1 benchmarks); these tables measure how well a finite grid represents the field BETWEEN nodes. Nearest-cell display error falls only as O(cell) and stays large for the phase until ≈ 10 cells per λ; bilinear reconstruction converges as O(cell²). The C1 default (≈ 3 cells per λ) satisfied Nyquist but not display convergence for phase. CC-R2-C2 raises the Bureau grid to ≥ 5 cells per λ (≤ 256 per side) and masks phase where it is undefined or locally unresolved.");
