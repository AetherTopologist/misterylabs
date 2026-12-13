/**
 * CC-R3-A The Living Continuum, stage A: thermal qualification, then (only if it passes) one-way EM → thermal coupling.
 *   npx tsx research/triad/cc-r3-a/scripts/r3a-evidence.ts
 */
import { writeFileSync } from "node:fs";
import { boxGrid, importAbsorption, runThermal, steadyThermal, THERMAL_FIXTURES, type ThermalGrid } from "../../../../src/instruments/triad/sim/thermal";
import { computeFiniteRegion, FR_DEFAULT } from "../../../../src/instruments/triad/sim/finiteRegionView";

const out: string[] = [];
const L = (s = "") => { out.push(s); console.log(s); };
const e = (v: number) => v.toExponential(3);
const U = THERMAL_FIXTURES.unit, alpha = U.k / (U.rho * U.cp);
const ord = (a: number, b: number) => Math.log(a / b) / Math.log(2);
let pass = true;
const judge = (ok: boolean, what: string) => { if (!ok) pass = false; return ok ? "PASS" : `FAIL (${what})`; };
const slab = (n: number, Lx: number, bc: ThermalGrid["bc"]) => { const g = boxGrid([n, 1, 1], Lx / n, U, { kind: "insulated" }); g.bc = (c, a, s) => (a === 0 ? (typeof bc === "function" ? bc(c, a, s) : bc) : { kind: "insulated" }); return g; };

L("# CC-R3-A The Living Continuum, stage A — evidence\n");
L("Model: ρc ∂T/∂t = ∇·(k∇T) + q in a stationary material (finite volume on cubic voxels, θ-scheme, Jacobi-PCG). Benchmarks use the declared synthetic fixture ρ = 1000 kg/m³, c = 1000 J/(kg·K), k = 1 W/(m·K) (α = 1e-6 m²/s). Acceptance criteria were declared in thermal.test.ts before the solver was run; they are repeated in each section.\n");

L("## 1. Uniform heating of an insulated body (exact: T = T0 + q t/(ρc))\n");
{
  const g = boxGrid([5, 4, 3], 0.1, U, { kind: "insulated" });
  for (const th of [1, 0.5]) {
    const r = runThermal({ grid: g, T0: 300, q: new Float64Array(60).fill(2e3), dt: 50, steps: 40, theta: th });
    const ex = 300 + (2e3 * 2000) / (U.rho * U.cp);
    const err = Math.max(...Array.from(r.T, (T) => Math.abs(T - ex) / ex));
    L(`- θ = ${th}: max relative error ${e(err)}; deposited ${e(r.ledger.deposited)} J, ΔU ${e(r.ledger.thermalChange)} J, boundary ${e(r.ledger.boundaryOut)} J, closure ${e(r.ledger.closure)} J → ${judge(err < 1e-10, "≤ 1e-10")}`);
  }
}

L("\n## 2. One-dimensional sinusoidal decay (exact: T = e^{−απ²t/L²} sin(πx/L), Dirichlet 0 at both faces), t = one e-folding\n");
const sinErr = (n: number, steps: number, th: number) => {
  const Lx = 1, tEnd = 1 / (alpha * Math.PI ** 2);
  const x = (i: number) => (i + 0.5) / n;
  const r = runThermal({ grid: slab(n, Lx, { kind: "dirichlet", T: 0 }), T0: Float64Array.from({ length: n }, (_, i) => Math.sin(Math.PI * x(i))), dt: tEnd / steps, steps, theta: th });
  return Math.max(...Array.from(r.T, (T, i) => Math.abs(T - Math.exp(-1) * Math.sin(Math.PI * x(i)))));
};
L("| spatial (CN, 4000 steps) cells | L∞ error | observed order |\n|---|---|---|");
const es = [10, 20, 40, 80].map((n) => sinErr(n, 4000, 0.5));
es.forEach((v, i) => L(`| ${[10, 20, 40, 80][i]} | ${e(v)} | ${i ? ord(es[i - 1], v).toFixed(2) : "—"} |`));
L(`\nSpatial order ≥ 1.8: ${judge(ord(es[1], es[2]) >= 1.8, "order")}\n`);
L("| temporal steps (200 cells) | BE L∞ error | BE order | CN L∞ error | CN order |\n|---|---|---|---|---|");
const st = [10, 20, 40, 80];
const be = st.map((s) => sinErr(200, s, 1)), cn = st.map((s) => sinErr(200, s, 0.5));
st.forEach((s, i) => L(`| ${s} | ${e(be[i])} | ${i ? ord(be[i - 1], be[i]).toFixed(2) : "—"} | ${e(cn[i])} | ${i ? ord(cn[i - 1], cn[i]).toFixed(2) : "—"} |`));
L(`\nBE order ≥ 0.9: ${judge(ord(be[1], be[2]) >= 0.9, "BE")}; CN order ≥ 1.8: ${judge(ord(cn[0], cn[1]) >= 1.8, "CN")} (CN at many steps reaches the spatial-error floor of 200 cells, so the order is read at the coarse end).\n`);

L("## 3. Gaussian heat diffusion in 3D (free-space solution, insulated box ≥ 3.7 σ0 from the centre)\n");
L("| σ0 / h | cells | L∞ error / initial peak | energy drift ΔU / U0 |\n|---|---|---|---|");
for (const [sh, n] of [[2, 17], [3, 23], [4, 31]] as [number, number][]) {
  const h = 0.01, s0 = sh * h;
  const g = boxGrid([n, n, n], h, U, { kind: "insulated" });
  const c = (n - 1) / 2, N = n ** 3;
  const r2 = (i: number) => ((g.idx[3 * i] - c) ** 2 + (g.idx[3 * i + 1] - c) ** 2 + (g.idx[3 * i + 2] - c) ** 2) * h * h;
  const T0 = Float64Array.from({ length: N }, (_, i) => Math.exp(-r2(i) / (2 * s0 * s0)));
  const tEnd = (0.44 * s0 * s0) / (2 * alpha);
  const r = runThermal({ grid: g, T0, dt: tEnd / 20, steps: 20, theta: 0.5 });
  const s2 = s0 * s0 + 2 * alpha * tEnd;
  const err = Math.max(...Array.from(r.T, (T, i) => Math.abs(T - (s0 * s0 / s2) ** 1.5 * Math.exp(-r2(i) / (2 * s2)))));
  const U0 = U.rho * U.cp * h ** 3 * T0.reduce((a, b) => a + b, 0);
  L(`| ${sh} | ${N} | ${e(err)} | ${e(r.ledger.thermalChange / U0)} |`);
  if (sh === 4) L(`\nσ0 = 4h within 2 %: ${judge(err < 0.02, "Gaussian")}; the error falls roughly as h² with σ0/h.\n`);
}

L("## 4. Steady conduction through a slab\n");
{
  const n = 16, Lx = 0.5;
  const T = steadyThermal(slab(n, Lx, (_c, _a, s) => ({ kind: "dirichlet", T: s < 0 ? 0 : 100 })));
  const lin = Math.max(...Array.from(T, (v, i) => Math.abs(v - (100 * (i + 0.5)) / n)));
  const A = (Lx / n) ** 2, q = (U.k * 2 * (100 - T[n - 1]) / (Lx / n)) * A, qx = (U.k * 100 * A) / Lx;
  L(`- Linear profile (T = 0 and 100 K faces): max deviation ${e(lin)} K → ${judge(lin < 1e-9, "linear")}; face heat flow ${e(q)} W vs k ΔT A / L = ${e(qx)} W (rel ${e(q / qx - 1)}) → ${judge(Math.abs(q / qx - 1) < 1e-9, "flux")}`);
  L("\n| uniform source, cold faces: cells | L∞ error vs q x (L − x)/(2k) | order |\n|---|---|---|");
  const ep = [8, 16, 32, 64].map((m) => { const Ts = steadyThermal(slab(m, 1, { kind: "dirichlet", T: 0 }), new Float64Array(m).fill(1e3)); return Math.max(...Array.from(Ts, (v, i) => { const x = (i + 0.5) / m; return Math.abs(v - (1e3 * x * (1 - x)) / 2); })); });
  ep.forEach((v, i) => L(`| ${[8, 16, 32, 64][i]} | ${e(v)} | ${i ? ord(ep[i - 1], v).toFixed(2) : "—"} |`));
  L(`\nParabola order ≥ 1.8: ${judge(ord(ep[1], ep[2]) >= 1.8, "parabola")}\n`);
}

L("## 5. Energy conservation (mixed Dirichlet / convective / insulated faces, time-dependent heating)\n");
{
  const g = boxGrid([6, 5, 4], 0.05, THERMAL_FIXTURES.syntheticDielectric, (_c, axis, side) => (axis === 2 && side < 0 ? { kind: "dirichlet", T: 290 } : axis === 0 ? { kind: "convective", h: 15, Tinf: 280 } : { kind: "insulated" }));
  const q = (t: number) => Float64Array.from({ length: 120 }, (_, i) => 5e4 * (1 + Math.sin(1e-3 * t + i)));
  for (const th of [1, 0.5]) {
    const r = runThermal({ grid: g, T0: 300, q, dt: 120, steps: 50, theta: th });
    const sc = Math.max(Math.abs(r.ledger.deposited), Math.abs(r.ledger.thermalChange), Math.abs(r.ledger.boundaryOut));
    L(`- θ = ${th}: deposited ${e(r.ledger.deposited)} J, ΔU ${e(r.ledger.thermalChange)} J, boundary out ${e(r.ledger.boundaryOut)} J, closure ${e(r.ledger.closure)} J (relative ${e(r.ledger.closure / sc)}) → ${judge(Math.abs(r.ledger.closure) <= 1e-9 * sc, "closure")}`);
  }
}

L(`\n## Thermal qualification: ${pass ? "PASS (all criteria)" : "FAIL"}\n`);

L("## 6. One-way electromagnetic → thermal coupling (permitted only after §1–5 pass)\n");
if (!pass) L("NOT RUN: thermal qualification failed.");
else {
  const r = computeFiniteRegion({ ...FR_DEFAULT, nAcross: 16 });
  L(`EM snapshot: mode B sphere a = 1 m, x = 1 (f = ${((r.k0 * 299792458) / (2 * Math.PI) / 1e6).toFixed(1)} MHz), ε = 2.25 − 0.1j (prescribed), 16 cells across, N = ${r.N}; qualification **${r.qualification.status}**.`);
  if (r.qualification.status !== "QUALIFIED") L("NOT RUN: the snapshot is not QUALIFIED.");
  else {
    const N = r.N, idx = new Int32Array(3 * N);
    for (let j = 0; j < N; j++) for (let a = 0; a < 3; a++) idx[3 * j + a] = Math.round((r.cells.pos[3 * j + a] - r.cells.pos[a]) / r.d);
    const E0 = 1000;
    const imp = importAbsorption({ status: r.qualification.status, d: r.d, idx, absDensity: r.cells.absDensity }, E0);
    const cabsV = r.ledger.find((l) => l.label.startsWith("C_abs (cell-field"))!.value;
    const Pem = (cabsV * E0 * E0) / (2 * Math.sqrt(1.25663706212e-6 / 8.854187817e-12));
    L(`Declared field scale E0 = ${E0} V/m (|E0| scales q as E0²; the EM solution is linear). Imported power E0² Σ q d³ = ${e(imp.powerW)} W; EM ledger E0² C_abs(cell-field) I = ${e(Pem)} W (rel ${e(imp.powerW / Pem - 1)}).`);
    L("Thermal fixture (declared, synthetic): ρ = 1000 kg/m³, c = 1000 J/(kg·K), k = 0.5 W/(m·K); exposed faces convect to 300 K with h = 10 W/(m²·K). Initial T = 300 K. No feedback of T into ε.\n");
    const fx = THERMAL_FIXTURES.syntheticDielectric;
    const grid: ThermalGrid = { h: r.d, idx, rho: new Float64Array(N).fill(fx.rho), cp: new Float64Array(N).fill(fx.cp), k: new Float64Array(N).fill(fx.k), bc: { kind: "convective", h: 10, Tinf: 300 } };
    L("| time | steps | max ΔT (K) | mean ΔT (K) | deposited EM energy (J) | thermal energy change (J) | boundary heat out (J) | closure (J) |\n|---|---|---|---|---|---|---|---|");
    for (const [hours, steps] of [[1, 12], [24, 48], [24, 96], [24 * 30, 120]] as [number, number][]) {
      const t = runThermal({ grid, T0: 300, q: imp.q, dt: (hours * 3600) / steps, steps, theta: 0.5 });
      const dT = Array.from(t.T, (T) => T - 300);
      L(`| ${hours} h | ${steps} | ${e(Math.max(...dT))} | ${e(dT.reduce((a, b) => a + b, 0) / N)} | ${e(t.ledger.deposited)} | ${e(t.ledger.thermalChange)} | ${e(t.ledger.boundaryOut)} | ${e(t.ledger.closure)} |`);
    }
    L("\nReading (MODEL): the deposited electromagnetic energy, the stored thermal energy and the boundary heat flow are computed separately; their difference is the numerical closure. The 24 h row at 48 vs 96 steps measures time-step sensitivity. Temperatures are those of the declared synthetic fixture under a declared E0; they are not predictions for air, for the TRIAD operating point or for any real material. Nothing moves; nothing ionizes; ε is unchanged.");
  }
}
writeFileSync(new URL("../outputs/r3a.md", import.meta.url), out.join("\n") + "\n");
