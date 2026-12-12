/**
 * CC-R2-C2 Gate C2-C evidence: dipole near a planar boundary.
 *   npx tsx research/triad/cc-r2-c2/scripts/dipole.ts
 */
import { C, type Dipole } from "../../../../src/instruments/triad/sim/fields";
import { analyticFlux, sphereFlux, type HomogeneousMedium } from "../../../../src/instruments/triad/sim/immersed";
import { pecPowerRatio, quasiStaticImage, staticField, vedDirect, vedDirectSpectral, vedField, vedPower, vedSurfaceClosure, withPecImages, type VedProblem } from "../../../../src/instruments/triad/sim/dipoleBoundary";

const F = 1e8;
const K1 = (2 * Math.PI * F) / C;
const LAM = C / F;
const VAC: HomogeneousMedium = { id: "vac", label: "vacuum", epsR: { re: 1, im: 0 }, muR: 1, provenance: "exact" };
const e2 = (x: number) => (Number.isFinite(x) ? x.toExponential(2) : String(x));
const relc = (a: { re: number; im: number }, b: { re: number; im: number }, s?: number) => Math.hypot(a.re - b.re, a.im - b.im) / (s ?? Math.hypot(b.re, b.im));

console.log(`# CC-R2-C2 dipole interaction with a planar boundary\n\nf = 100 MHz, λ = ${LAM.toFixed(4)} m, |p| = 1e-8 C·m (prescribed, fixed moment). Interface z = 0, source medium (vacuum unless stated) above, ground below. Every power below is the power DRAWN BY A FIXED-MOMENT POINT DIPOLE, computed explicitly; no source impedance or finite source size is modelled.\n`);

console.log("## 1. PEC (exact images)\n");
console.log("| orientation | h (m) | h/λ | closed-form P/P0 | sphere flux of dipole + image / 2P0 | difference |\n|---|---|---|---|---|---|");
for (const orient of ["vertical", "horizontal"] as const) for (const h of [0.05, 0.2, 0.75, 1.9, 4, 10]) {
  const d: Dipole = { x: 0, y: 0, z: h, ux: orient === "horizontal" ? 1 : 0, uy: 0, uz: orient === "vertical" ? 1 : 0, pAmp: 1e-8, phase: 0, dark: false };
  const sys = withPecImages([d], { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 } });
  const r = 2 * h + 12;
  const nT = Math.ceil(2 * K1 * r) + 48;
  const ratio = sphereFlux(sys, { center: { x: 0, y: 0, z: 0 } }, r, F, VAC, nT, 2 * nT, 1e-9).P / 2 / analyticFlux(1e-8, F, VAC, r)!;
  const cf = pecPowerRatio(K1 * h, orient);
  console.log(`| ${orient} | ${h} | ${(h / LAM).toFixed(3)} | ${cf.toFixed(10)} | ${ratio.toFixed(10)} | ${e2(ratio - cf)} |`);
}
console.log("\nImage rule p_img = 2(p·n̂)n̂ − p (perpendicular kept, parallel reversed). Tangential Ẽ and normal B̃ on the plane vanish to < 1e-13 of the incident field (unit test, arbitrary plane and orientations).\n");

const base: VedProblem = { freqHz: F, eps1: 1, eps2: { re: 4, im: -1 }, h: 0.5, p: 1e-8 };
const grounds = [
  { label: "lossless dielectric ε2 = 4", eps2: { re: 4, im: 0 } },
  { label: "absorbing ε2 = 4 − 1j", eps2: { re: 4, im: -1 } },
  { label: "provisional dry-air Drude 1.000195 − 0.0531j (n_e PRESCRIBED)", eps2: { re: 1.000195, im: -0.0531 } },
  { label: "wet-ground-like reference 80 − 300j (illustrative, not measured)", eps2: { re: 80, im: -300 } },
];

console.log("## 2. Sommerfeld vertical electric dipole — quadrature qualification\n");
console.log("Sommerfeld identity (R = 1) against the C1 closed-form dipole, relative error:\n");
console.log("| ρ (m) | z (m) | E_ρ | E_z | H_φ |\n|---|---|---|---|---|");
for (const [r, z] of [[0.3, 1.2], [2, 0.1], [5, 3], [11, 0.9], [30, 2]]) {
  const a = vedDirect(base, r, z), b = vedDirectSpectral(base, r, z);
  const s = Math.hypot(a.Erho.re, a.Erho.im, a.Ez.re, a.Ez.im);
  console.log(`| ${r} | ${z} | ${e2(relc(b.Erho, a.Erho, s))} | ${e2(relc(b.Ez, a.Ez, s))} | ${e2(relc(b.Hphi, a.Hphi))} |`);
}
console.log("\nGauss–Legendre nodes per panel (absorbing ground, reflected E_z at ρ = 3 m, z = 1 m; reference 32 nodes):\n");
console.log("| nodes | relative change |\n|---|---|");
const refN = vedField(base, 3, 1, 32);
for (const n of [4, 6, 8, 12, 16, 24]) console.log(`| ${n} | ${e2(relc(vedField(base, 3, 1, n).Ez, refN.Ez))} |`);

console.log("\n## 3. PEC limit and identical-medium limit\n");
console.log("| h (m) | P/P0, ε2 = 1 − 1e8 j | P/P0, ε2 = 1 − 1e12 j | closed-form PEC | |error| (1e12) |\n|---|---|---|---|---|");
for (const h of [0.1, 0.5, 2]) {
  const a = vedPower({ ...base, h, eps2: { re: 1, im: -1e8 } }).ratio, b = vedPower({ ...base, h, eps2: { re: 1, im: -1e12 } }).ratio, c = pecPowerRatio(K1 * h, "vertical");
  console.log(`| ${h} | ${a.toFixed(8)} | ${b.toFixed(8)} | ${c.toFixed(8)} | ${e2(Math.abs(b - c))} |`);
}
console.log("\nThe residual falls as |ε2|^−½ (the surface impedance of a good conductor), as expected; R(k_ρ) = 0 identically when ε2 = ε1 (reflected field below 1e-12 of the direct field; transmitted field equals the direct field to < 1e-12).\n");

console.log("## 4. Boundary conditions at z = 0 from independently integrated reflected and transmitted spectra\n");
console.log("| ground | ρ (m) | |ΔE_ρ| / |E| | |ΔH_φ| / |H| | |ΔD_z| / |D| |\n|---|---|---|---|---|");
for (const g of grounds) for (const rho of [0.05, 0.6, 2.5, 7]) {
  const pr = { ...base, eps2: g.eps2 };
  const d = vedDirect(pr, rho, 0), r = vedField(pr, rho, 0), t = vedField(pr, rho, -1e-12);
  const up = { Erho: { re: d.Erho.re + r.Erho.re, im: d.Erho.im + r.Erho.im }, Ez: { re: d.Ez.re + r.Ez.re, im: d.Ez.im + r.Ez.im }, Hphi: { re: d.Hphi.re + r.Hphi.re, im: d.Hphi.im + r.Hphi.im } };
  const es = Math.hypot(up.Erho.re, up.Erho.im, up.Ez.re, up.Ez.im);
  const D2 = { re: g.eps2.re * t.Ez.re - g.eps2.im * t.Ez.im, im: g.eps2.re * t.Ez.im + g.eps2.im * t.Ez.re };
  console.log(`| ${g.label} | ${rho} | ${e2(relc(t.Erho, up.Erho, es))} | ${e2(relc(t.Hphi, up.Hphi))} | ${e2(relc(D2, up.Ez, Math.max(es, Math.hypot(D2.re, D2.im))))} |`);
}

console.log("\n## 5. Quasi-static image limit (absorbing ground 4 − 1j, h = 0.5 m, observation ρ = 0.4 m, z = 0.8 m)\n");
console.log("| f (Hz) | k1·2h | flagged valid | |E_Sommerfeld − E_image| / |E_image| |\n|---|---|---|---|");
for (const f of [1e8, 1e7, 1e6, 1e5, 1e4]) {
  const pr = { ...base, freqHz: f };
  const d: Dipole = { x: 0, y: 0, z: pr.h, ux: 0, uy: 0, uz: 1, pAmp: pr.p, phase: 0, dark: false };
  const qs = quasiStaticImage(d, { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 } }, 1, pr.eps2, f, 1.5);
  const ref = staticField([qs.image], { x: 0.4, y: 0, z: 0.8 }, { re: 1, im: 0 }).E;
  const s = vedField(pr, 0.4, 0.8);
  const err = Math.hypot(s.Ez.re - ref.zr, s.Ez.im - ref.zi, s.Erho.re - ref.xr, s.Erho.im - ref.xi) / Math.hypot(ref.zr, ref.zi, ref.xr, ref.xi);
  console.log(`| ${e2(f)} | ${e2(((2 * Math.PI * f) / C) * 2 * pr.h)} | ${qs.valid} | ${e2(err)} |`);
}
console.log("\nThe image is a solution only in the electrostatic limit; at 100 MHz (k·2h ≈ 2) it is wrong by O(1) and is flagged invalid. It is NEVER used as a substitute for the full solution.\n");

console.log("## 6. Energy closure: closed-surface Poynting flux vs fixed-moment power drawn at the source\n");
console.log("| ground | h (m) | R_s (m) | P drawn at source (W) | hemisphere flux (W) | disk flux into ground (W) | residual |\n|---|---|---|---|---|---|---|");
for (const g of grounds.slice(0, 3)) for (const Rs of [1.2, 3]) {
  const c = vedSurfaceClosure({ ...base, eps2: g.eps2 }, Rs, 48, 80);
  console.log(`| ${g.label} | ${base.h} | ${Rs} | ${c.source.toPrecision(10)} | ${c.hemisphere.toPrecision(8)} | ${c.disk.toPrecision(8)} | ${e2(c.residual)} |`);
}
console.log("\nThe source power comes from the reaction field at the source point (one spectral integral at ρ = 0); the surface flux from fields on ~130 surface points. Their agreement is an independent closure of the reflected spectrum. It is single-source closure for a fixed point moment; it is not a source-power (impedance) qualification.\n");

console.log("## 7. Source–interface separation: fixed-moment power and evanescent share\n");
console.log("| ground | h (m) | h/λ | P/P0 | |E_z,refl| propagating part (V/m) | |E_z,refl| evanescent part (V/m) | evanescent fraction |E_ev|/(|E_prop| + |E_ev|) | cancellation (|E_prop| + |E_ev|)/|E_total| |\n|---|---|---|---|---|---|---|---|");
for (const g of grounds) for (const h of [0.02, 0.1, 0.5, 2, 6]) {
  const pr = { ...base, h, eps2: g.eps2 };
  const v = vedPower(pr);
  const pp = vedField(pr, 0, h, 16, "propagating").Ez, ev = vedField(pr, 0, h, 16, "evanescent").Ez, tt = vedField(pr, 0, h, 16, "all").Ez;
  const a = Math.hypot(pp.re, pp.im), b = Math.hypot(ev.re, ev.im), t = Math.hypot(tt.re, tt.im);
  console.log(`| ${g.label} | ${h} | ${(h / LAM).toFixed(4)} | ${v.ratio.toFixed(6)} | ${e2(a)} | ${e2(b)} | ${(b / (a + b)).toFixed(4)} | ${((a + b) / t).toFixed(2)} |`);
}
console.log("\nBranch points: k_ρ = k1 (k_z1 = 0, removed by the sin/cosh maps) and k_ρ = k2 (k_z2 = 0; off-axis for a lossy ground, on-axis for a lossless one, handled with geometrically graded panels). Surface-wave poles: for Re ε2 > 0 the TM pole lies off the proper sheet's real axis, so the real-axis path is valid; Re ε2 ≤ 0 (plasmonic ground, e.g. a dense collisionless plasma) is refused. The split at k_ρ = k1 is a property of the integration path, not a physical decomposition: each part carries an endpoint (branch-point) contribution that the other cancels. It is meaningful only where the cancellation column is ≈ 1. Where it is ≫ 1 (h ≳ λ/4 here) the two parts are each much larger than the total and the 'evanescent fraction' near 0.5 carries no physical meaning. As h → 0 the cancellation column → 1 and the evanescent (k_ρ > k1) part genuinely dominates the reaction field; over a lossy ground the fixed-moment power then grows without bound (near-field dissipation ∝ ε″/h³, the planar analogue of the C1 near-source divergence) and the cut-off k_max ≈ 46/(2h) and the work grow ∝ 1/h; the point dipole itself is singular at h = 0.");
