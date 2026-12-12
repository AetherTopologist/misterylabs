/**
 * CC-R2-C2 Gates C2-A and C2-B evidence: benchmark errors, boundary residuals, quadrature convergence of the
 * independent absorption integral, and stable-recursion versus naive transfer matrix at extreme thickness.
 *   npx tsx research/triad/cc-r2-c2/scripts/planar.ts
 */
import { C } from "../../../../src/instruments/triad/sim/fields";
import { boundaryResiduals, energyLedger, interfaceCoefficients, solveStack, C_, type PlanarMedium, type Pol, type Stack } from "../../../../src/instruments/triad/sim/interface";

const F = 1e8;
const K0 = (2 * Math.PI * F) / C;
const LAM = C / F;
const diel = (re: number, im = 0, label = ""): PlanarMedium => ({ epsR: { re, im }, muR: 1, label });
const VAC = diel(1, 0, "vacuum");
const deg = (d: number) => (d * Math.PI) / 180;
const e2 = (x: number) => (Number.isFinite(x) ? x.toExponential(2) : String(x));
const run = (st: Stack, th: number, pol: Pol) => solveStack(st, { freqHz: F, thetaRad: deg(th), pol });
const slab = (m: PlanarMedium, d: number, a = VAC, s = VAC): Stack => ({ ambient: a, layers: [{ medium: m as never, d }], substrate: s });

console.log(`# CC-R2-C2 planar interface and layered-continuum evidence\n\nf = 100 MHz (λ0 = ${LAM.toFixed(4)} m), μ_r = 1, exp(+jωt) peak phasors, passive branch Im k_z ≤ 0. All coefficients in the tangential-E basis unless stated.\n`);

// ---------------------------------------------------------------- C2-A matrix
console.log("## 1. Gate C2-A benchmark matrix (maximum error over the listed sweep)\n");
console.log("| benchmark | reference | sweep | max error |\n|---|---|---|---|");
let m = 0;
for (const pol of ["TE", "TM"] as const) for (const th of [0, 30, 75, 89.9]) m = Math.max(m, Math.hypot(run({ ambient: diel(2.25), layers: [], substrate: diel(2.25) }, th, pol).gamma.re, run({ ambient: diel(2.25), layers: [], substrate: diel(2.25) }, th, pol).gamma.im));
console.log(`| identical media | Γ = 0 | TE/TM, 0–89.9° | ${e2(m)} |`);
m = 0;
for (const pol of ["TE", "TM"] as const) m = Math.max(m, Math.abs(run({ ambient: VAC, layers: [], substrate: diel(2.25) }, 0, pol).gamma.re + 0.2));
console.log(`| normal incidence | (n1 − n2)/(n1 + n2) = −0.2 | TE/TM | ${e2(m)} |`);
m = 0;
for (const [n1, n2] of [[1, 1.5], [1.5, 1], [1, 3.2]]) for (const th of [5, 20, 33, 41]) {
  const ci = Math.cos(deg(th)), st = (n1 / n2) * Math.sin(deg(th)), ct = Math.sqrt(1 - st * st);
  if (!Number.isFinite(ct)) continue;
  const te = interfaceCoefficients(diel(n1 * n1), diel(n2 * n2), { freqHz: F, thetaRad: deg(th), pol: "TE" })!;
  const tm = interfaceCoefficients(diel(n1 * n1), diel(n2 * n2), { freqHz: F, thetaRad: deg(th), pol: "TM" })!;
  m = Math.max(m, Math.abs(te.rTE!.re - (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct)), Math.abs(tm.rE!.re - (n2 * ci - n1 * ct) / (n2 * ci + n1 * ct)), Math.abs(tm.tE!.re - (2 * n1 * ci) / (n2 * ci + n1 * ct)), Math.abs(te.tTE!.re - (2 * n1 * ci) / (n1 * ci + n2 * ct)));
}
console.log(`| oblique incidence | Hecht r_s, t_s, r_p, t_p (p in field-amplitude basis) | 3 index pairs × 4 angles | ${e2(m)} |`);
console.log(`| Brewster | R_TM(θ_B = ${((Math.atan(1.5) * 180) / Math.PI).toFixed(4)}°) = 0 | vacuum → n = 1.5 | ${e2(run({ ambient: VAC, layers: [], substrate: diel(2.25) }, (Math.atan(1.5) * 180) / Math.PI, "TM").R)} |`);
m = 0;
for (const th of [45, 60, 80]) {
  const kz1 = K0 * 1.5 * Math.cos(deg(th)), kap = K0 * Math.sqrt(2.25 * Math.sin(deg(th)) ** 2 - 1);
  const te = run({ ambient: diel(2.25), layers: [], substrate: VAC }, th, "TE");
  const tm = run({ ambient: diel(2.25), layers: [], substrate: VAC }, th, "TM");
  m = Math.max(m, Math.abs(te.R - 1), Math.abs(tm.R - 1), Math.abs(Math.atan2(te.gamma.im, te.gamma.re) - 2 * Math.atan(kap / kz1)), Math.abs(1 - Math.cos(Math.atan2(tm.gamma.im, tm.gamma.re) - Math.PI - 2 * Math.atan((kap * 2.25) / kz1))));
}
console.log(`| total internal reflection | |Γ| = 1, arg Γ_TE = 2 atan(κ/k_z1), arg Γ_TM = π + 2 atan(κ ε1/(k_z1 ε2)) | n 1.5 → 1, 45/60/80° | ${e2(m)} |`);
console.log(`| PEC | Γ = −1, K_f = 2E0/η0 (normal) | TE/TM | ${e2(Math.abs(boundaryResiduals(run({ ambient: VAC, layers: [], substrate: { kind: "pec" } }, 0, "TE"))[0].kAbs! * Math.sqrt((4e-7 * Math.PI) / 8.854187817e-12) / 2 - 1))} (constants floor 4.7e-10) |`);
console.log(`| good-conductor limit | ε = 1 − 1e14 j → Γ → −1 | TE 30° | ${e2(Math.hypot(run({ ambient: VAC, layers: [], substrate: diel(1, -1e14) }, 30, "TE").gamma.re + 1, run({ ambient: VAC, layers: [], substrate: diel(1, -1e14) }, 30, "TE").gamma.im))} |`);
console.log(`| negative ε = −3 | R = 1, T = 0 | TE/TM 0–70° | ${e2(Math.max(...[0, 30, 70].flatMap((th) => (["TE", "TM"] as const).map((p) => Math.abs(run({ ambient: VAC, layers: [], substrate: diel(-3) }, th, p).R - 1)))))} |`);

console.log("\n### Lossy half-space ledger (power entering at z = 0 vs absorbed within 20 intensity decay lengths by quadrature)\n");
console.log("| medium | pol | θ | R | T = flux entering | absorbed to depth (quadrature) | flux remaining at depth | residual |\n|---|---|---|---|---|---|---|---|");
for (const mm of [diel(2.25, -0.25, "absorbing 2.25 − 0.25j"), diel(1.000195, -0.0531, "provisional dry-air Drude (n_e = 1e15, PRESCRIBED)"), diel(4, -4, "strong 4 − 4j")]) for (const pol of ["TE", "TM"] as const) for (const th of [0, 40, 80]) {
  const s = run({ ambient: VAC, layers: [], substrate: mm }, th, pol);
  const L = energyLedger(s, 24, 16).substrate!;
  console.log(`| ${mm.label} | ${pol} | ${th}° | ${s.R.toFixed(6)} | ${L.entering.toExponential(6)} | ${L.absorbedToDepth.toExponential(6)} | ${e2(L.remainingFlux)} | ${e2(L.residual)} |`);
}

console.log("\n### Grazing conditioning (absorbing 2.25 − 0.25j)\n");
console.log("| pol | 90° − θ (rad) | R | T | BC residual |ΔE_t| / local |E| | ledger residual / T |\n|---|---|---|---|---|---|");
for (const pol of ["TE", "TM"] as const) for (const eps of [1e-3, 1e-6, 1e-9, 1e-12]) {
  const s = solveStack({ ambient: VAC, layers: [], substrate: diel(2.25, -0.25) }, { freqHz: F, thetaRad: Math.PI / 2 - eps, pol });
  const r = boundaryResiduals(s)[0];
  const L = energyLedger(s, 24, 16).substrate!;
  console.log(`| ${pol} | ${e2(eps)} | ${s.R.toPrecision(12)} | ${e2(s.T)} | ${e2(r.eT)} | ${e2(L.residual / L.entering)} |`);
}

// ---------------------------------------------------------------- C2-B
console.log("\n## 2. Gate C2-B slab and multilayer benchmarks\n");
console.log("| benchmark | reference | max error |\n|---|---|---|");
const ns = 1.5, nl = Math.sqrt(ns);
console.log(`| quarter-wave AR (normal) | R = 0 | ${e2(Math.max(run(slab(diel(nl * nl), LAM / (4 * nl), VAC, diel(2.25)), 0, "TE").R, run(slab(diel(nl * nl), LAM / (4 * nl), VAC, diel(2.25)), 0, "TM").R))} |`);
m = 0;
for (const pol of ["TE", "TM"] as const) for (const th of [0, 25, 55]) for (const dl of [0.1, 0.25, 0.5, 0.73, 1.0, 3.3]) {
  const n = 2, ci = Math.cos(deg(th)), st = Math.sin(deg(th)) / n, ct = Math.sqrt(1 - st * st);
  const r1 = pol === "TE" ? (ci - n * ct) / (ci + n * ct) : (n * ci - ct) / (n * ci + ct);
  const R1 = r1 * r1, Fc = (4 * R1) / (1 - R1) ** 2;
  m = Math.max(m, Math.abs(run(slab(diel(4), dl * LAM), th, pol).T - 1 / (1 + Fc * Math.sin(K0 * n * ct * dl * LAM) ** 2)));
}
console.log(`| Fabry–Pérot (n = 2 in vacuum) | Airy T = 1/(1 + F sin² k_z d) | ${e2(m)} |`);
m = 0;
for (const pol of ["TE", "TM"] as const) for (const d of [0.01, 0.1, 0.3, 1, 3]) {
  const kz1 = K0 * 1.5 * Math.cos(deg(60)), kap = K0 * Math.sqrt(2.25 * Math.sin(deg(60)) ** 2 - 1);
  const p = pol === "TE" ? kz1 : kz1 / 2.25, q = kap;
  const Tref = 1 / (1 + ((p * p + q * q) / (2 * p * q)) ** 2 * Math.sinh(kap * d) ** 2);
  m = Math.max(m, Math.abs(run(slab(VAC, d, diel(2.25), diel(2.25)), 60, pol).T - Tref) / Tref);
}
console.log(`| frustrated TIR (n 1.5 | gap | 1.5, 60°) | closed form, relative | ${e2(m)} |`);
m = 0;
for (const pol of ["TE", "TM"] as const) for (const d of [0.05, 0.3, 1.2]) {
  const kap = K0 * Math.sqrt(3), p = K0, q = pol === "TE" ? kap : kap / -3;
  const Tref = 1 / (1 + ((p * p + q * q) / (2 * p * q)) ** 2 * Math.sinh(kap * d) ** 2);
  m = Math.max(m, Math.abs(run(slab(diel(-3), d), 0, pol).T - Tref) / Tref);
}
console.log(`| lossless ε = −3 layer | tunnelling closed form, relative | ${e2(m)} |`);

console.log("\n### Independent energy closure (4-layer lossy stack incl. a lossy negative-ε layer; absorption by quadrature)\n");
const layers = [{ medium: diel(4, -1) as never, d: 0.35 }, { medium: diel(1.000195, -0.0531) as never, d: 2.2 }, { medium: diel(-3, -0.2) as never, d: 0.2 }, { medium: diel(2.25, -0.01) as never, d: 1.1 }];
console.log("Stack: vacuum | 4 − 1j, 0.35 m | dry-Drude 1.000195 − 0.0531j, 2.2 m | −3 − 0.2j, 0.2 m | 2.25 − 0.01j, 1.1 m | glass 2.25.\n");
console.log("| pol | θ | R | T | A1 | A2 | A3 | A4 | max |A_j − ΔS_j| | 1 − R − T − ΣA |\n|---|---|---|---|---|---|---|---|---|---|");
for (const pol of ["TE", "TM"] as const) for (const th of [0, 30, 65]) {
  const s = run({ ambient: VAC, layers, substrate: diel(2.25) }, th, pol);
  const L = energyLedger(s, 24, 16);
  console.log(`| ${pol} | ${th}° | ${s.R.toFixed(6)} | ${s.T.toExponential(4)} | ${L.layers.map((l) => l.A.toExponential(4)).join(" | ")} | ${e2(Math.max(...L.layers.map((l) => Math.abs(l.residual))))} | ${e2(L.closure)} |`);
}
console.log("\nTE closures sit at the repository-constants floor μ0 ε0 c² − 1 = 4.7e-10 (TE pairs μ0 in the flux with ε0 in the dissipation); TM closures reach rounding.\n");
console.log("### Quadrature convergence of the absorption integral (TM, 30°, same stack)\n");
console.log("| panels × nodes per layer | 1 − R − T − ΣA |\n|---|---|");
for (const [p, n] of [[1, 2], [1, 4], [2, 4], [4, 6], [8, 8], [16, 12], [24, 16]]) {
  const s = run({ ambient: VAC, layers, substrate: diel(2.25) }, 30, "TM");
  console.log(`| ${p} × ${n} | ${e2(energyLedger(s, p, n).closure)} |`);
}

console.log("\n### Boundary-condition residuals (σ_f = 0, K_f = 0 declared at dielectric interfaces; PEC reports induced σ_f, K_f)\n");
console.log("| stack | pol | θ | interface z (m) | |ΔE_t| | |ΔH_t| | |ΔD_n| | |ΔB_n| | PEC |σ_f| (C/m²) | PEC |K_f| (A/m) |\n|---|---|---|---|---|---|---|---|---|---|");
const cases: [string, Stack][] = [
  ["4-layer lossy (above)", { ambient: VAC, layers, substrate: diel(2.25) }],
  ["FTIR 1.5 | 0.5 m vacuum | 1.5", { ambient: diel(2.25), layers: [{ medium: VAC as never, d: 0.5 }], substrate: diel(2.25) }],
  ["vacuum | 2.25 − 0.1j, 0.6 m | PEC", { ambient: VAC, layers: [{ medium: diel(2.25, -0.1) as never, d: 0.6 }], substrate: { kind: "pec" } }],
];
for (const [name, st] of cases) for (const pol of ["TE", "TM"] as const) for (const th of [0, 70]) {
  const s = run(st, th, pol);
  for (const r of boundaryResiduals(s)) console.log(`| ${name} | ${pol} | ${th}° | ${r.z.toFixed(3)} | ${e2(r.eT)} | ${e2(r.hT)} | ${e2(r.dN)} | ${e2(r.bN)} | ${r.sigma !== undefined ? e2(r.sigma) : "—"} | ${r.kAbs !== undefined ? e2(r.kAbs) : "—"} |`);
}
console.log("\nResiduals are normalized by the larger field magnitude on the two sides (for ΔE_t: |E|; ΔH_t: |H|; ΔD_n: |εE|; ΔB_n: |μH|). At a PEC face only |E_t| (must vanish) and |B_n| (must vanish) are tested; σ_f and K_f are reported, not assumed.\n");

console.log("### Stable recursion versus naive transfer matrix (vacuum | 2.25 − 0.25j slab of thickness d | vacuum, TE 30°)\n");
console.log("| d (m) | 2 Im(k_z) d | stable T | stable log10 T | naive TMM T |\n|---|---|---|---|---|");
for (const d of [0.3, 3, 30, 300, 3000, 3e4, 3e5]) {
  const st = slab(diel(2.25, -0.25), d);
  const s = run(st, 30, "TE");
  const n0 = 1, kx = K0 * n0 * Math.sin(deg(30));
  const kz = C_.csqrt(C_.sub(C_.scl({ re: 2.25, im: -0.25 }, K0 * K0), C_.cx(kx * kx)));
  // naive Abelès matrix product
  const w = 2 * Math.PI * F, mu0 = 4e-7 * Math.PI;
  const y = C_.scl(kz, 1 / (w * mu0)), y0 = C_.cx((K0 * Math.cos(deg(30))) / (w * mu0));
  const ph = C_.scl(kz, d);
  const ep = { re: Math.exp(-ph.im) * Math.cos(ph.re), im: Math.exp(-ph.im) * Math.sin(ph.re) };
  const em = { re: Math.exp(ph.im) * Math.cos(ph.re), im: -Math.exp(ph.im) * Math.sin(ph.re) };
  const cs = C_.scl(C_.add(ep, em), 0.5), js = C_.scl(C_.sub(ep, em), 0.5);
  const B = C_.add(cs, C_.mul(C_.div(js, y), y0)), Cc = C_.add(C_.mul(js, y), C_.mul(cs, y0));
  const t = C_.div(C_.scl(y0, 2), C_.add(C_.mul(y0, B), Cc));
  const Tn = C_.abs2(t);
  console.log(`| ${e2(d)} | ${e2(-2 * kz.im * d)} | ${e2(s.T)} | ${s.log10T.toFixed(3)} | ${e2(Tn)} |`);
}
console.log("\nThe naive product of characteristic matrices overflows once |e^{±jk_z d}| exceeds the double range (NaN or a spurious 0 from Inf/Inf); the recursion only multiplies by factors of modulus ≤ 1 and carries log|a| separately, so log10 T stays exact.");
