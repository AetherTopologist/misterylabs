/**
 * CC-R2-C1 §6 energy accounting: P_out(r1) − P_out(r2) = ∫_shell p_abs dV, with quadrature convergence.
 *   npx tsx research/triad/cc-r2-c1/scripts/closure.ts
 */
import { createEngine } from "../../../../src/instruments/triad/sim/engine";
import { R_MIN, type Dipole } from "../../../../src/instruments/triad/sim/fields";
import {
  analyticFlux,
  analyticShellAbsorption,
  shellAbsorption,
  sphereFlux,
  CONSTANT_CONSISTENCY,
  type HomogeneousMedium,
} from "../../../../src/instruments/triad/sim/immersed";
import { immersedMedium } from "../../../../src/instruments/triad/sim/immersedCompare";

const e3 = (x: number | null, d = 3) => (x === null || !Number.isFinite(x) ? "—" : x.toExponential(d - 1));
const F = 1e8;
const one: Dipole[] = [{ x: 0, y: 0, z: 0, ux: 0, uy: 0, uz: 1, pAmp: 1e-8, phase: 0, dark: false }];
const O = { center: { x: 0, y: 0, z: 0 } };
const media: HomogeneousMedium[] = [immersedMedium("absorbing", F), immersedMedium("drude-dry", F), immersedMedium("drude-humid", F), { id: "strong", label: "Strongly absorbing ε_r = 4 − 4j", epsR: { re: 4, im: -4 }, muR: 1, provenance: "prescribed" }];

console.log("# CC-R2-C1 energy-flux and absorption closure\n");
console.log(`Repository constants: μ0 ε0 c² − 1 = ${e3(CONSTANT_CONSISTENCY)} (fields.ts). Exclusion radius of the point-dipole kernel: ${R_MIN} m (same as fields.ts). f = 100 MHz.\n`);

console.log("## 1. Single dipole (|p| = 1e-8 C·m), sphere flux: Gauss–Legendre cos θ × trapezoid φ vs closed form\n");
console.log("| medium | r (m) | closed-form P (W) | nθ×nφ = 4×8 | 8×8 | 16×16 | 24×32 |\n|---|---|---|---|---|---|---|");
for (const m of media) for (const r of [5, 25]) {
  const a = analyticFlux(1e-8, F, m, r)!;
  const cells = [[4, 8], [8, 8], [16, 16], [24, 32]].map(([t, p]) => e3(Math.abs(sphereFlux(one, O, r, F, m, t, p).P - a) / Math.abs(a)));
  console.log(`| ${m.label} | ${r} | ${e3(a, 6)} | ${cells.join(" | ")} |`);
}
console.log("\nEntries are |quadrature − closed form| / |closed form|. The single-dipole angular integrand is a degree-2 polynomial in cos θ, so 2-point GL is already exact up to rounding; the table shows the rounding floor.\n");

console.log("## 2. Single dipole shell r1 = 5 m → r2 = 25 m: flux difference vs absorbed power\n");
console.log("| medium | P(r1) − P(r2) closed form (W) | ∫p_abs, 1D closed-form angular, GL radial (W) | ∫p_abs, 3D quadrature 24 panels × 12 × 12 × 8 (W) | normalized residual 1D | normalized residual 3D | absolute residual 3D (W) |\n|---|---|---|---|---|---|---|");
for (const m of media) {
  const dP = analyticFlux(1e-8, F, m, 5)! - analyticFlux(1e-8, F, m, 25)!;
  const rad = analyticShellAbsorption(1e-8, F, m, 5, 25);
  const vol = shellAbsorption(one, O, 5, 25, F, m, 24, 12, 12, 8).P;
  console.log(`| ${m.label} | ${e3(dP, 9)} | ${e3(rad, 9)} | ${e3(vol, 9)} | ${e3(Math.abs(rad - dP) / dP)} | ${e3(Math.abs(vol - dP) / dP)} | ${e3(Math.abs(vol - dP))} |`);
}
console.log("\nVolume quadrature convergence (dry-air Drude, 3D, angular 12 × 8 fixed):\n");
console.log("| radial panels × nodes | ∫p_abs (W) | normalized residual vs flux difference |\n|---|---|---|");
{
  const m = media[1];
  const dP = analyticFlux(1e-8, F, m, 5)! - analyticFlux(1e-8, F, m, 25)!;
  for (const [np, nr] of [[1, 2], [1, 4], [2, 4], [4, 4], [8, 8], [24, 12]]) {
    const v = shellAbsorption(one, O, 5, 25, F, m, np, nr, 12, 8).P;
    console.log(`| ${np} × ${nr} | ${e3(v, 9)} | ${e3(Math.abs(v - dP) / dP)} |`);
  }
}

console.log("\n## 3. Near-source limitation: absorbed power between r1 and 25 m as r1 → 0 (dry-air Drude)\n");
console.log("| r1 (m) | ∫_{r1}^{25} p_abs dV (W) | × r1³ | P_out(r1) (W) |\n|---|---|---|---|");
{
  const m = media[1];
  for (const r1 of [4, 1, 0.3, 0.1, 0.03, 0.01]) {
    const a = analyticFlux(1e-8, F, m, r1)! - analyticFlux(1e-8, F, m, 25)!;
    console.log(`| ${r1} | ${e3(a)} | ${e3(a * r1 ** 3)} | ${e3(analyticFlux(1e-8, F, m, r1))} |`);
  }
}
console.log("\nThe absorbed power grows as 1/r1³ (column × r1³ tends to a constant): p_abs ∝ ε″/r⁶ near a point dipole, so the power a point source would deliver into a lossy medium is infinite. Only shells with a finite inner exclusion surface close. Source impedance and delivered power are NOT computed.\n");

console.log("## 4. Engine source geometry (three delivered vacuum moments, fixture C), 100 MHz, interference included\n");
const eng = createEngine();
for (let i = 0; i < 120; i++) eng.step(1 / 60);
const src = eng.sources().filter((d) => !d.dark && d.pAmp > 0);
const form = eng.formation();
const S = { center: form.origin, axis: form.n };
const R0 = form.radius;
console.log(`Sources: ${src.length} live, |p| = ${src.map((d) => d.pAmp.toExponential(3)).join(", ")} C·m, ring radius R = ${R0} m. Spheres centred on the formation origin, axis = orbit normal. r1 = R + 10 m (nearest source 10 m from the surface), r2 = R + 30 m.\n`);
for (const m of [media[0], media[1]]) {
  console.log(`### ${m.label}\n`);
  console.log("| nθ × nφ | P(r1) (W) | P(r2) (W) | P(r1) − P(r2) (W) |\n|---|---|---|---|");
  const rows: number[][] = [];
  for (const [t, p] of [[64, 128], [128, 256], [192, 384], [256, 512]]) {
    const P1 = sphereFlux(src, S, R0 + 10, F, m, t, p).P;
    const P2 = sphereFlux(src, S, R0 + 30, F, m, t, p).P;
    rows.push([P1, P2]);
    console.log(`| ${t} × ${p} | ${e3(P1, 9)} | ${e3(P2, 9)} | ${e3(P1 - P2, 9)} |`);
  }
  console.log("\n| shell quadrature (panels × nr × nθ × nφ) | ∫p_abs (W) | normalized residual vs finest flux difference |\n|---|---|---|");
  const [P1, P2] = rows[rows.length - 1];
  for (const [np, nr, t, p] of [[4, 6, 128, 256], [6, 8, 192, 384], [8, 8, 256, 512]]) {
    const A = shellAbsorption(src, S, R0 + 10, R0 + 30, F, m, np, nr, t, p).P;
    console.log(`| ${np} × ${nr} × ${t} × ${p} | ${e3(A, 9)} | ${e3(Math.abs(P1 - P2 - A) / A)} |`);
  }
  const single = src.map((d) => sphereFlux([d], S, R0 + 10, F, m, 256, 512).P);
  console.log(`\nSum of single-source outward powers through r1: ${e3(single.reduce((a, b) => a + b, 0), 6)} W vs total ${e3(P1, 6)} W (ratio ${(P1 / single.reduce((a, b) => a + b, 0)).toFixed(5)}). The difference is interference between sources. Each source's mutual loading (the change in its own delivered power caused by the others) is NOT computed.\n`);
}
