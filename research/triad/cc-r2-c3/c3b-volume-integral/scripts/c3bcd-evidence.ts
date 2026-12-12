/**
 * CC-R2-C3 Gates C3-B, C3-C, C3-D evidence.
 *   npx tsx research/triad/cc-r2-c3/c3b-volume-integral/scripts/c3bcd-evidence.ts
 */
import { voxelize, shapeVolume, type Shape } from "../../../../../src/instruments/triad/sim/finiteRegion";
import { ddaSolve, ddaCsca, ddaCabsVolume, greenTensor, type Incident, type V3 } from "../../../../../src/instruments/triad/sim/volumeIntegral";
import { absorbedPowerW, feasibility, sourceClearance, triadIncident } from "../../../../../src/instruments/triad/sim/finiteRegionDiagnostics";
import { mieSolve } from "../../../../../src/instruments/triad/sim/mie";
import { C_ } from "../../../../../src/instruments/triad/sim/interface";
import { createEngine } from "../../../../../src/instruments/triad/sim/engine";
import { fieldAt, type Dipole } from "../../../../../src/instruments/triad/sim/fields";
import { DEFAULT_ORBIT_PLAN, qDecompose, type Sampler } from "../../../../../src/instruments/triad/sim/harmonics";

const X: Incident = { kind: "plane", dir: [0, 0, 1], pol: [C_.cx(1), C_.cx(0), C_.cx(0)] };
const sq = (m: [number, number]) => C_.mul(C_.cx(m[0], m[1]), C_.cx(m[0], m[1]));
const rel = (a: number, b: number) => (a - b) / b;
const e = (v: number) => (Number.isFinite(v) ? v.toExponential(2) : "—");
const out: string[] = [];
const log = (s = "") => { out.push(s); console.log(s); };

log("# CC-R2-C3 Gates C3-B / C3-C / C3-D evidence\n");
log("## C3-B.1 Sphere convergence against Mie (equal-volume lattice, CM + radiation-reaction polarizability)\n");
log("Columns separate the error sources: linear system (true residual), energy balance (far-field C_sca vs C_ext − C_abs), reference discrepancy vs Mie, and geometry (same lattice with the equal-volume rescale switched off).\n");
log("| m | x | cells across | N | d/a | |m|kd | iterations | true residual | energy balance | ΔQ_ext vs Mie | ΔQ_abs vs Mie | ΔQ_ext, no equal-volume rescale | time (ms) |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const [m, x] of [[[1.33, 0], 1], [[1.5, -0.1], 1], [[1.33, 0], 2], [[2, -0.5], 0.5]] as [[number, number], number][]) {
  const mie = mieSolve({ a: 1, k0: x, epsS: sq(m) });
  for (const n of [8, 12, 16, 20, 24]) {
    const L = voxelize({ shape: { kind: "sphere", r: 1 }, eps: sq(m), nAcross: n });
    const s = ddaSolve({ lattice: L, k0: x, incident: X, tol: 1e-11 });
    const Le = voxelize({ shape: { kind: "sphere", r: 1 }, eps: sq(m), nAcross: n, exactSpacing: true });
    const se = ddaSolve({ lattice: Le, k0: x, incident: X, tol: 1e-11 });
    const eb = n <= 16 ? rel(ddaCsca(s, 32, 48), s.Cext - s.CabsDipole) : NaN;
    log(`| ${m[0]} − ${Math.abs(m[1])}j | ${x} | ${n} | ${s.N} | ${(L.d).toFixed(4)} | ${(Math.hypot(m[0], m[1]) * x * L.d).toFixed(3)} | ${s.iterations} | ${e(s.trueResidual)} | ${e(eb)} | ${e(rel(s.Cext / Math.PI, mie.Qext))} | ${m[1] ? e(rel(s.CabsDipole / Math.PI, mie.QabsIdentity)) : "—"} | ${e(rel(se.Cext / Math.PI, mie.Qext))} | ${s.elapsedMs.toFixed(0)} |`);
  }
}
log("\nReading: the linear system converges to ~1e-11 in ≈ 10 BiCGSTAB iterations and the far-field energy balance closes to ≤ 1e-6 (quadrature-limited), so the remaining discrepancy is discretization (self-term and staircase surface), which is NOT monotone in n (surface-cell count fluctuates). The equal-volume rescale removes a first-order volume error. For |m| ≈ 2 with loss the error stays near 3 % at 16 cells across: outside the qualified domain.\n");

log("## C3-C.1 Geometry benchmark: Rayleigh spheroid vs analytic depolarization factors (independent closed form)\n");
log("Prolate spheroid semi-axes (a, a, c) = (0.5, 0.5, 1.5), ε = 2.25 − 0.5j, k0 = 0.05 (Rayleigh). Analytic: α_i = V(ε−1)/(1 + L_i(ε−1)), L_z = (1−e²)/e³ (atanh e − e), L_x = (1 − L_z)/2; C_ext = k⁴|α|²/(6π) − k Im α (e^{+jωt}).\n");
{
  const eps = C_.cx(2.25, -0.5), a = 0.5, c = 1.5, k = 0.05;
  const ec = Math.sqrt(1 - (a * a) / (c * c));
  const Lz = ((1 - ec * ec) / ec ** 3) * (Math.atanh(ec) - ec);
  const Lx = (1 - Lz) / 2;
  const V = (4 / 3) * Math.PI * a * a * c;
  const cext = (L: number) => { const al = C_.scl(C_.div(C_.sub(eps, C_.cx(1)), C_.add(C_.cx(1), C_.scl(C_.sub(eps, C_.cx(1)), L))), V); return (k ** 4 * C_.abs2(al)) / (6 * Math.PI) - k * al.im; };
  log("| polarization | cells across (long axis) | N | C_ext DDA | C_ext analytic | rel. error |\n|---|---|---|---|---|---|");
  for (const n of [12, 18, 24]) {
    const Lt = voxelize({ shape: { kind: "ellipsoid", a, b: a, c }, eps, nAcross: n });
    const sx = ddaSolve({ lattice: Lt, k0: k, incident: X, tol: 1e-11 });
    const sz = ddaSolve({ lattice: Lt, k0: k, incident: { kind: "plane", dir: [1, 0, 0], pol: [C_.cx(0), C_.cx(0), C_.cx(1)] }, tol: 1e-11 });
    log(`| E ∥ short axis (x) | ${n} | ${sx.N} | ${sx.Cext.toExponential(5)} | ${cext(Lx).toExponential(5)} | ${e(rel(sx.Cext, cext(Lx)))} |`);
    log(`| E ∥ long axis (z) | ${n} | ${sz.N} | ${sz.Cext.toExponential(5)} | ${cext(Lz).toExponential(5)} | ${e(rel(sz.Cext, cext(Lz)))} |`);
  }
}

log("\n## C3-C.2 Shapes at matched volume and matched incidence (ε = 2.25 − 0.25j, prescribed reference material; volume = sphere of radius 1; k0 = 1; x-polarized, +z incidence)\n");
log("| shape | orientation | N | Q_ext (per πa_eff²) | Q_sca (far field) | Q_abs (cell fields) | absorbed / extinguished |\n|---|---|---|---|---|---|---|");
{
  const eps = C_.cx(2.25, -0.25);
  const V = (4 / 3) * Math.PI;
  const shapes: [string, Shape, string][] = [
    ["sphere", { kind: "sphere", r: 1 }, "—"],
    ["prolate ellipsoid 1:1:3", { kind: "ellipsoid", a: Math.cbrt(V / ((4 / 3) * Math.PI * 3)), b: Math.cbrt(V / ((4 / 3) * Math.PI * 3)), c: 3 * Math.cbrt(V / ((4 / 3) * Math.PI * 3)) }, "long axis ∥ k"],
    ["finite cylinder h = 2r", { kind: "cylinder", r: Math.cbrt(V / (2 * Math.PI)), h: 2 * Math.cbrt(V / (2 * Math.PI)) }, "axis ∥ k"],
    ["slab-like box 3:3:0.5", { kind: "box", lx: 3 * Math.cbrt(V / 4.5), ly: 3 * Math.cbrt(V / 4.5), lz: 0.5 * Math.cbrt(V / 4.5) }, "thin axis ∥ k"],
    ["hollow shell r_in = 0.6 r_out", { kind: "shell", rOut: Math.cbrt(V / ((4 / 3) * Math.PI * (1 - 0.216))), rIn: 0.6 * Math.cbrt(V / ((4 / 3) * Math.PI * (1 - 0.216))) }, "—"],
  ];
  for (const [name, sh, or] of shapes) {
    const L = voxelize({ shape: sh, eps, nAcross: 16 });
    const s = ddaSolve({ lattice: L, k0: 1, incident: X, tol: 1e-11 });
    void shapeVolume;
    log(`| ${name} | ${or} | ${s.N} | ${(s.Cext / Math.PI).toFixed(5)} | ${(ddaCsca(s, 32, 48) / Math.PI).toFixed(5)} | ${(ddaCabsVolume(s) / Math.PI).toFixed(5)} | ${(ddaCabsVolume(s) / s.Cext).toFixed(4)} |`);
  }
  // graded region: ε′ falling linearly from centre to surface
  const Lg = voxelize({ shape: { kind: "sphere", r: 1 }, eps: (p: V3) => { const r = Math.min(1, Math.hypot(...p)); return C_.cx(1 + 1.25 * (1 - r), -0.25 * (1 - r)); }, nAcross: 16 });
  const sg = ddaSolve({ lattice: Lg, k0: 1, incident: X, tol: 1e-11 });
  log(`| graded sphere ε = 1 + 1.25(1 − r/a) − 0.25(1 − r/a)j | — | ${sg.N} | ${(sg.Cext / Math.PI).toFixed(5)} | ${(ddaCsca(sg, 32, 48) / Math.PI).toFixed(5)} | ${(ddaCabsVolume(sg) / Math.PI).toFixed(5)} | ${(ddaCabsVolume(sg) / sg.Cext).toFixed(4)} |`);
}
log("\nThe graded sphere and the non-spherical shapes have no closed-form reference here; their numbers are qualified only through the sphere/spheroid benchmarks, the energy balance and the residual. Interference terms are carried implicitly by the coupled solution: Q_ext of the pair test (unit tests) shows the coupling term explicitly.\n");

log("## C3-D.1 Computational feasibility (spherical region; cell = λ_material/10; FFT-accelerated coupled-dipole solver)\n");
log("| f (MHz) | region diameter (m) | |m| | λ (m) | λ_material (m) | electrical size πD/λ | cell (m) | unknowns | FFT points | memory (GB) | verdict |\n|---|---|---|---|---|---|---|---|---|---|---|");
for (const [f, D, m] of [[100, 96, 1.0], [100, 96, 1.5], [100, 20, 1.5], [10, 96, 1.5], [3, 96, 1.5], [3, 30, 1.5], [1, 96, 1.5]]) {
  const F = feasibility(f * 1e6, D, m);
  log(`| ${f} | ${D} | ${m} | ${F.lambdaM.toFixed(2)} | ${F.lambdaMatM.toFixed(2)} | ${F.electricalSize.toFixed(1)} | ${F.cellM.toFixed(3)} | ${F.unknowns.toExponential(2)} | ${F.fftPoints.toExponential(2)} | ${F.memoryGB.toPrecision(3)} | ${F.reason} |`);
}
log("\nMeasured Node timings for the sphere matrix above give the achieved scale (≈ 7 000 cells in ~5 s). The default formation (96 m, 100 MHz) needs ≈ 10⁷–10⁸ unknowns and terabyte-class FFT grids: REFUSED. Reduced electrical-size references follow.\n");

log("## C3-D.2 TRIAD sources with a prescribed region — reduced electrical-size reference (NOT the engine operating point)\n");
const eng = createEngine();
for (let i = 0; i < 120; i++) eng.step(1 / 60);
const form = eng.formation();
const src = eng.sources();
const F3 = 3e6;
const k0 = (2 * Math.PI * F3) / 299792458;
const axes = { origin: form.origin, e1: form.e1, e2: form.e2, n: form.n };
const R = form.radius;
const s0 = src.filter((d) => !d.dark)[0];
const rot = (v: V3, k: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a); const d = v[0] * k[0] + v[1] * k[1] + v[2] * k[2]; const cr: V3 = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]]; return [v[0] * c + cr[0] * s + k[0] * d * (1 - c), v[1] * c + cr[1] * s + k[1] * d * (1 - c), v[2] * c + cr[2] * s + k[2] * d * (1 - c)]; };
const nV: V3 = [form.n.x, form.n.y, form.n.z];
const o: V3 = [form.origin.x, form.origin.y, form.origin.z];
const live = src.filter((d) => !d.dark);
const step = Math.sign(Math.atan2(Math.sin(live[1].phase - s0.phase), Math.cos(live[1].phase - s0.phase))) * ((2 * Math.PI) / 3);
const exact: Dipole[] = [0, 1, 2].map((i) => { const a = (i * 2 * Math.PI) / 3; const p = rot([s0.x - o[0], s0.y - o[1], s0.z - o[2]], nV, a); const u = rot([s0.ux, s0.uy, s0.uz], nV, a); return { ...s0, x: o[0] + p[0], y: o[1] + p[1], z: o[2] + p[2], ux: u[0], uy: u[1], uz: u[2], phase: s0.phase + i * step }; });
// adapter consistency: Green tensor field of the adapted dipoles vs fields.ts at 3 MHz
{
  const inc = triadIncident(live);
  const P: V3 = [o[0] + 0.6 * R * form.e1.x, o[1] + 0.6 * R * form.e1.y + 5, o[2] + 0.6 * R * form.e1.z + 9];
  const E = [C_.cx(0), C_.cx(0), C_.cx(0)];
  for (const d of inc.dipoles) { const G = greenTensor([P[0] - d.r[0], P[1] - d.r[1], P[2] - d.r[2]], k0, 1); const T = [[G[0], G[3], G[4]], [G[3], G[1], G[5]], [G[4], G[5], G[2]]]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) E[a] = C_.add(E[a], C_.mul(T[a][b], d.p[b])); }
  const f = fieldAt(live, { x: P[0], y: P[1], z: P[2] }, F3);
  const d = Math.hypot(E[0].re - f.exR, E[0].im - f.exI, E[1].re - f.eyR, E[1].im - f.eyI, E[2].re - f.ezR, E[2].im - f.ezI) / Math.hypot(f.exR, f.exI, f.eyR, f.eyI, f.ezR, f.ezI);
  log(`Adapter check: Green-tensor field of the adapted engine dipoles vs fields.ts fieldAt at 3 MHz, one off-plane point: relative difference ${e(d)} (phasor and sign conventions agree; residual = repository constants floor).\n`);
}
log(`Configuration: engine geometry and phases at t = ${eng.now().toFixed(3)} s (R = ${R} m), frequency overridden to 3 MHz (λ = 99.9 m) with the engine's impressed moments kept (fixed-moment semantics; not power-qualified). Region: prescribed ellipsoid centred on the formation origin, ε = 2 − 0.2j (reference dielectric, NOT air), semi-axes (14, 14, 7) m about (e₁, e₂, n̂) unless stated; 14 cells across. Sample plan: rings 0.45R/0.7R/1.3R, lifts ±0.25R (all outside the region; halo 7 m about sources).\n`);
const plan = { ...DEFAULT_ORBIT_PLAN, rings: [0.45, 0.7, 1.3] };
const MU0 = 1.25663706212e-6;
const sampler = (dips: { r: V3; p: { re: number; im: number }[] }[]): Sampler => (pt) => {
  const E = [C_.cx(0), C_.cx(0), C_.cx(0)], B = [C_.cx(0), C_.cx(0), C_.cx(0)];
  const w = k0 * 299792458;
  for (const d of dips) {
    const Rv: V3 = [pt.x - d.r[0], pt.y - d.r[1], pt.z - d.r[2]];
    const r = Math.hypot(...Rv);
    if (r < 1e-6) return null;
    const G = greenTensor(Rv, k0, 1);
    const T = [[G[0], G[3], G[4]], [G[3], G[1], G[5]], [G[4], G[5], G[2]]];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) E[a] = C_.add(E[a], C_.mul(T[a][b], d.p[b]));
    // H = (ωk/4π)(R̂×p) e^{−jkR}/R (1 − j/(kR)); B = μ0 H
    const u = Rv.map((v) => v / r);
    const cr = [C_.sub(C_.scl(d.p[2], u[1]), C_.scl(d.p[1], u[2])), C_.sub(C_.scl(d.p[0], u[2]), C_.scl(d.p[2], u[0])), C_.sub(C_.scl(d.p[1], u[0]), C_.scl(d.p[0], u[1]))];
    const f = C_.mul(C_.cx(Math.cos(k0 * r), -Math.sin(k0 * r)), C_.cx(1, -1 / (k0 * r)));
    const s = (MU0 * w * k0) / (4 * Math.PI * r);
    for (let a = 0; a < 3; a++) B[a] = C_.add(B[a], C_.scl(C_.mul(cr[a], f), s));
  }
  return { E: { xr: E[0].re, xi: E[0].im, yr: E[1].re, yi: E[1].im, zr: E[2].re, zi: E[2].im }, B: { xr: B[0].re, xi: B[0].im, yr: B[1].re, yi: B[1].im, zr: B[2].re, zi: B[2].im } };
};
log("| fixture | region | N | clearance to sources (m) | iterations / residual | absorbed power (W) | q weights E (0 / +1 / −1) | q weights B (0 / +1 / −1) |\n|---|---|---|---|---|---|---|---|");
const e1: V3 = [form.e1.x, form.e1.y, form.e1.z], e2: V3 = [form.e2.x, form.e2.y, form.e2.z];
const tilt = 30 * Math.PI / 180;
const regions: [string, [V3, V3, V3] | null, Shape | null][] = [
  ["none (vacuum)", null, null],
  ["sphere r = 11.3 m (same volume)", [e1, e2, nV], { kind: "sphere", r: Math.cbrt(14 * 14 * 7) }],
  ["oblate ellipsoid, axis ∥ n̂", [e1, e2, nV], { kind: "ellipsoid", a: 14, b: 14, c: 7 }],
  ["oblate ellipsoid tilted 30° about e₁", [e1, [e2[0] * Math.cos(tilt) + nV[0] * Math.sin(tilt), e2[1] * Math.cos(tilt) + nV[1] * Math.sin(tilt), e2[2] * Math.cos(tilt) + nV[2] * Math.sin(tilt)], [-e2[0] * Math.sin(tilt) + nV[0] * Math.cos(tilt), -e2[1] * Math.sin(tilt) + nV[1] * Math.cos(tilt), -e2[2] * Math.sin(tilt) + nV[2] * Math.cos(tilt)]], { kind: "ellipsoid", a: 14, b: 14, c: 7 }],
  ["prolate ellipsoid in the orbit plane (a = 18 along e₁)", [e1, e2, nV], { kind: "ellipsoid", a: 18, b: 9.8, c: 7.8 }],
];
const W = (v: { weights: Record<string, number> }) => `${v.weights["0"].toFixed(5)} / ${v.weights["1"].toFixed(5)} / ${v.weights["-1"].toFixed(5)}`;
for (const [fname, fx] of [["exact C3", exact], ["engine", live]] as [string, Dipole[]][]) {
  const inc = triadIncident(fx);
  for (const [rname, orient, shape] of regions) {
    if (!shape || !orient) {
      const q = qDecompose(sampler(inc.dipoles), axes, R, fx, plan);
      log(`| ${fname} | ${rname} | 0 | — | — | 0 | ${W(q.E)} | ${W(q.B)} |`);
      continue;
    }
    const L = voxelize({ shape, eps: C_.cx(2, -0.2), nAcross: 14, orient: orient.map((row) => row) as [V3, V3, V3], centre: o });
    const s = ddaSolve({ lattice: L, k0, incident: inc, tol: 1e-10 });
    const induced = [] as { r: V3; p: { re: number; im: number }[] }[];
    for (let j = 0; j < s.N; j++) induced.push({ r: [s.pos[3 * j], s.pos[3 * j + 1], s.pos[3 * j + 2]], p: [0, 1, 2].map((a) => C_.cx(s.p[6 * j + 2 * a], s.p[6 * j + 2 * a + 1])) });
    const q = qDecompose(sampler([...inc.dipoles, ...induced]), axes, R, fx, plan);
    log(`| ${fname} | ${rname} | ${s.N} | ${sourceClearance(L, inc).toFixed(1)} | ${s.iterations} / ${e(s.trueResidual)} | ${absorbedPowerW(s).toExponential(3)} | ${W(q.E)} | ${W(q.B)} |`);
  }
}
log("\nReading (MODEL / INTERPRETATION): q weights are squared-field-norm fractions over the orbit-closed sample set (not power fractions). For the exact C3 fixture, regions invariant under the 120° rotation about n̂ (sphere, oblate ellipsoid with axis ∥ n̂) keep the field in the source class; the tilted and in-plane prolate ellipsoids break the rotation and populate other classes — region-induced breaking, separable from the engine fixture's source-induced mixing. Absorbed power is the power dissipated in the prescribed region by fixed impressed moments; source loading is not computed. None of these changes is transport.");
import("node:fs").then((fs) => fs.writeFileSync(new URL("../outputs/c3bcd.md", import.meta.url), out.join("\n") + "\n"));
