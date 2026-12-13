/** CC-R2-C4: the C3 "30 % worst surface cell" (electrostatic sphere ε = 4) vs resolution and self term.
 *   npx tsx research/triad/cc-r2-c4/holdout/scripts/surface.ts */
import { readFileSync, writeFileSync } from "node:fs";
import { voxelize } from "../../../../../src/instruments/triad/sim/finiteRegion";
import { ddaSolve, ddaCellField, type Polarizability } from "../../../../../src/instruments/triad/sim/volumeIntegral";
import { C_ } from "../../../../../src/instruments/triad/sim/interface";
const out: string[] = [];
const L = (s = "") => { out.push(s); console.log(s); };
L("# CC-R2-C4 surface-cell study\n");
L("## 1. Electrostatic sphere ε = 4 (the C3 case): exact interior field 3/(ε+2) = 0.5 E0, uniform\n");
L("k0 = 1e-3 (quasi-static). Per-cell error |E_cell − 0.5 x̂|/0.5. Surface cell = any face neighbour missing. Corner class = number of missing face neighbours.\n");
L("| cells across | self term | N | mean field / exact − 1 | bulk RMS | surface RMS | worst cell | worst cell's missing faces | cells with ≥ 3 missing faces |");
L("|---|---|---|---|---|---|---|---|---|");
for (const n of [8, 12, 16, 24, 32]) for (const pol of ["cm-rr", "ldr"] as Polarizability[]) {
  const Lt = voxelize({ shape: { kind: "sphere", r: 1 }, eps: C_.cx(4), nAcross: n });
  const s = ddaSolve({ lattice: Lt, k0: 1e-3, incident: { kind: "plane", dir: [0, 0, 1], pol: [C_.cx(1), C_.cx(0), C_.cx(0)] }, polarizability: pol, tol: 1e-11 });
  const occ = new Set<string>();
  const k = (a: number, b: number, c: number) => `${a},${b},${c}`;
  for (let j = 0; j < s.N; j++) occ.add(k(Lt.idx[3 * j], Lt.idx[3 * j + 1], Lt.idx[3 * j + 2]));
  let mean = 0, sb = 0, nb = 0, ss = 0, ns = 0, worst = 0, wm = 0, c3 = 0;
  for (let j = 0; j < s.N; j++) {
    const E = ddaCellField(s, j);
    mean += E[0].re / s.N;
    const err = Math.hypot(E[0].re - 0.5, E[0].im, E[1].re, E[1].im, E[2].re, E[2].im) / 0.5;
    const miss = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].filter(([a, b, c]) => !occ.has(k(Lt.idx[3 * j] + a, Lt.idx[3 * j + 1] + b, Lt.idx[3 * j + 2] + c))).length;
    if (miss >= 3) c3++;
    if (miss) { ss += err * err; ns++; } else { sb += err * err; nb++; }
    if (err > worst) { worst = err; wm = miss; }
  }
  L(`| ${n} | ${pol} | ${s.N} | ${(mean / 0.5 - 1).toExponential(2)} | ${(100 * Math.sqrt(sb / nb)).toFixed(2)} % | ${(100 * Math.sqrt(ss / ns)).toFixed(2)} % | ${(100 * worst).toFixed(1)} % | ${wm} | ${c3} |`);
}
L("\n## 2. Holdout spheres: worst cell, CM-RR vs LDR (same lattices)\n");
const { rows } = JSON.parse(readFileSync(new URL("../outputs/holdout.json", import.meta.url), "utf8"));
const sph = rows.filter((r: any) => r.kind === "sphere");
let better = 0, tot = 0;
for (const a of sph.filter((r: any) => r.polarizability === "cm-rr")) {
  const b = sph.find((r: any) => r.polarizability === "ldr" && r.id === a.id && r.n === a.n && r.variant === a.variant);
  tot++; if (b.worstCell < a.worstCell) better++;
}
L(`LDR lowers the worst-cell error in ${better}/${tot} sphere variants.`);
L("\n## Reading\n");
L("The worst cell is always a surface cell, usually one at a staircase corner (several missing faces). Its error does NOT fall with resolution: refining the lattice makes the staircase finer but every refinement still has corner cells whose cubic self term sees a local geometry unlike the smooth surface. The bulk error falls with resolution; the surface RMS stays roughly constant; the worst cell stays at tens of per cent. This is a property of the point-collocated cubic-cell discretization (not of the linear solver and not a bug), and it is why the C4 local-field claim is an RMS claim over the interior, with surface cells reported separately and never qualified pointwise. In section 1 the LDR and CM-RR rows are identical by construction: at k0 = 1e-3 the LDR correction terms scale as (kd)² ≈ 1e-8, so a self-term correction of the LDR kind cannot address a static staircase error.");
writeFileSync(new URL("../outputs/surface.md", import.meta.url), out.join("\n") + "\n");
