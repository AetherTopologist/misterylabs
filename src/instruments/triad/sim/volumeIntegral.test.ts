/**
 * CC-R2-C3 Gate C3-B — volume-integral (coupled-dipole) solver qualification.
 * Acceptance (declared after a 4-case smoke run, BEFORE the archived matrix; see the report):
 *   linear system: true relative residual < 1e-9;
 *   energy balance: far-field C_sca vs C_ext − C_abs within 1e-6 (independent quadrature);
 *   reference model: |Q − Q_Mie|/Q_Mie ≤ 2 % for the cases below (CM + radiation-reaction self term). [CC-R2-C4 note: this
 *   header previously said "|m| ≤ 2, x ≤ 2", which did not match the C3 report (|m| ≤ 1.6, |m|kd ≤ 0.5); the C4 holdout
 *   then failed inside that domain and the label is now |m|kd ≤ 0.3: see finiteRegionView.CANDIDATE_DOMAIN.]
 */
import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { voxelize } from "./finiteRegion";
import { ddaCabsVolume, ddaCsca, ddaScattered, ddaSolve, greenTensor, type Incident, type V3 } from "./volumeIntegral";
import { mieSolve, mieField } from "./mie";
import { C_ } from "./interface";
import { EPS0 } from "./fields";

const X: Incident = { kind: "plane", dir: [0, 0, 1], pol: [C_.cx(1), C_.cx(0), C_.cx(0)] };
const sq = (m: [number, number]) => C_.mul(C_.cx(m[0], m[1]), C_.cx(m[0], m[1]));
const sphere = (m: [number, number], n: number) => voxelize({ shape: { kind: "sphere", r: 1 }, eps: sq(m), nAcross: n });
const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

describe("C3-B Green tensor", () => {
  it("matches the closed-form field of a z-dipole in the e^{+jωt} convention (E_θ far field ∝ −k² e^{−jkr} sinθ /(4πε0 r))", () => {
    const k = 2, r = 50, th = 1.1;
    const R: V3 = [r * Math.sin(th), 0, r * Math.cos(th)];
    const G = greenTensor(R, k, 1);
    // field of p = ẑ: (G_xz, G_yz, G_zz); θ̂ = (cosθ, 0, −sinθ)
    const Et = C_.add(C_.scl(G[4], Math.cos(th)), C_.scl(G[2], -Math.sin(th)));
    const ref = C_.scl(C_.cx(Math.cos(k * r), -Math.sin(k * r)), (-k * k * Math.sin(th)) / (4 * Math.PI * EPS0 * r));
    // full expression also has 1/r², 1/r³ parts: compare at large kr to 1/(kr)
    assert.ok(Math.hypot(Et.re - ref.re, Et.im - ref.im) < (2 / (k * r)) * Math.hypot(ref.re, ref.im));
  });
});

describe("C3-B benchmarks", () => {
  it("zero contrast: ε_s = ε_b gives p = 0 and C_ext = 0 exactly", () => {
    const s = ddaSolve({ lattice: sphere([1, 0], 8), k0: 1, incident: X });
    assert.equal(s.Cext, 0);
    assert.ok(s.p.every((v) => v === 0));
  });

  it("electrostatic sphere: interior field ≈ uniform 3/(ε+2) E0 at x = 0.01", () => {
    const eps = C_.cx(4, 0);
    const s = ddaSolve({ lattice: voxelize({ shape: { kind: "sphere", r: 1 }, eps, nAcross: 12 }), k0: 0.01, incident: X });
    const want = 3 / (4 + 2);
    let worst = 0, mean = 0;
    for (let j = 0; j < s.N; j++) {
      const Ex = Math.hypot(s.p[6 * j], s.p[6 * j + 1]) / (EPS0 * 3 * s.problem.lattice.d ** 3);
      worst = Math.max(worst, Math.abs(Ex / want - 1));
      mean += Ex / s.N;
    }
    assert.ok(Math.abs(mean / want - 1) < 0.02, `mean interior field ${mean} vs ${want}`);
    // surface cells of the staircase deviate strongly (measured 30 %); recorded, not hidden
    assert.ok(worst < 0.35, `worst cell ${worst} (surface staircase)`);
  });

  it("Rayleigh and Mie spheres (C3 reference cases |m| ≤ 1.6, x ≤ 2, 16 across; NOT a qualified domain, see header): Q_ext, Q_abs within 2 %; residual < 1e-9", () => {
    for (const [m, x] of [[[1.5, 0], 0.1], [[1.5, -0.1], 1], [[1.33, 0], 1], [[1.33, 0], 2]] as [[number, number], number][]) {
      const s = ddaSolve({ lattice: sphere(m, 16), k0: x, incident: X, tol: 1e-11 });
      const mie = mieSolve({ a: 1, k0: x, epsS: sq(m) });
      assert.ok(s.trueResidual < 1e-9, `residual ${s.trueResidual}`);
      assert.ok(rel(s.Cext / Math.PI, mie.Qext) < 0.02, `Qext m=${m} x=${x}: ${s.Cext / Math.PI} vs ${mie.Qext}`);
      if (m[1] !== 0) assert.ok(rel(s.CabsDipole / Math.PI, mie.QabsIdentity) < 0.02, "Qabs");
    }
  });

  it("OUTSIDE the qualified domain: m = 2 − 0.5j, x = 0.5, 16 across misses 2 % (measured 2.9 %); error falls with resolution", () => {
    const mie = mieSolve({ a: 1, k0: 0.5, epsS: sq([2, -0.5]) });
    const e = [8, 16].map((n) => rel(ddaSolve({ lattice: sphere([2, -0.5], n), k0: 0.5, incident: X, tol: 1e-11 }).Cext / Math.PI, mie.Qext));
    assert.ok(e[1] > 0.02 && e[1] < 0.04, `measured ${e[1]}`);
    assert.ok(e[1] < e[0], `resolution trend ${e}`);
  });

  it("energy balance: independent far-field C_sca equals C_ext − C_abs (lossless and absorbing)", () => {
    for (const m of [[1.5, 0], [1.5, -0.2]] as [number, number][]) {
      const s = ddaSolve({ lattice: sphere(m, 10), k0: 1.2, incident: X, tol: 1e-12 });
      assert.ok(rel(ddaCsca(s, 40, 64), s.Cext - s.CabsDipole) < 1e-6);
      if (m[1] !== 0) assert.ok(rel(ddaCabsVolume(s), s.CabsDipole) < 1e-6, "volume vs dipole absorption");
    }
  });

  it("scattered near field outside the sphere agrees with Mie within 3 % (x = 1, m = 1.5)", () => {
    const s = ddaSolve({ lattice: sphere([1.5, 0], 16), k0: 1, incident: X, tol: 1e-11 });
    const mie = mieSolve({ a: 1, k0: 1, epsS: sq([1.5, 0]) });
    for (const [r, th, ph] of [[2.5, 0.5, 0.3], [3, 2.0, 1.0], [4, 1.4, 2.5]]) {
      const f = mieField(mie, r, th, ph, "scattered");
      const st = Math.sin(th), ct = Math.cos(th), sp = Math.sin(ph), cp = Math.cos(ph);
      const Ed = ddaScattered(s, [r * st * cp, r * st * sp, r * ct]);
      const Ex = C_.add(C_.add(C_.scl(f.E.r, st * cp), C_.scl(f.E.t, ct * cp)), C_.scl(f.E.p, -sp));
      const Ey = C_.add(C_.add(C_.scl(f.E.r, st * sp), C_.scl(f.E.t, ct * sp)), C_.scl(f.E.p, cp));
      const Ez = C_.sub(C_.scl(f.E.r, ct), C_.scl(f.E.t, st));
      const num = Math.hypot(Ed[0].re - Ex.re, Ed[0].im - Ex.im, Ed[1].re - Ey.re, Ed[1].im - Ey.im, Ed[2].re - Ez.re, Ed[2].im - Ez.im);
      const den = Math.hypot(Ex.re, Ex.im, Ey.re, Ey.im, Ez.re, Ez.im);
      assert.ok(num / den < 0.03, `near field (${r}, ${th}, ${ph}): ${num / den}`);
    }
  });

  it("rotated incidence: cubic-symmetric lattice gives identical Q for z/x incidence; diagonal incidence within 1 %", () => {
    const L = sphere([1.5, -0.1], 12);
    const a = ddaSolve({ lattice: L, k0: 1, incident: X, tol: 1e-12 });
    const b = ddaSolve({ lattice: L, k0: 1, incident: { kind: "plane", dir: [1, 0, 0], pol: [C_.cx(0), C_.cx(1), C_.cx(0)] }, tol: 1e-12 });
    assert.ok(rel(b.Cext, a.Cext) < 1e-9);
    const u = 1 / Math.sqrt(3), v = 1 / Math.sqrt(2);
    const c = ddaSolve({ lattice: L, k0: 1, incident: { kind: "plane", dir: [u, u, u], pol: [C_.cx(v), C_.cx(-v), C_.cx(0)] }, tol: 1e-12 });
    assert.ok(rel(c.Cext, a.Cext) < 0.01, `lattice anisotropy ${rel(c.Cext, a.Cext)}`);
  });

  it("two interacting spheres: the coupling term C_ext(pair) − 2 C_ext(one) decays with separation", () => {
    const one = ddaSolve({ lattice: sphere([1.5, 0], 8), k0: 1, incident: X, tol: 1e-12 }).Cext;
    const pair = (sep: number) => {
      const A = voxelize({ shape: { kind: "sphere", r: 1 }, eps: sq([1.5, 0]), nAcross: 8 });
      const shift = Math.round(sep / A.d);
      const N = A.eps.length;
      const idx = new Int32Array(6 * N);
      for (let j = 0; j < N; j++) for (let q = 0; q < 3; q++) { idx[3 * j + q] = A.idx[3 * j + q]; idx[3 * (N + j) + q] = A.idx[3 * j + q] + (q === 0 ? shift : 0); }
      const L = { ...A, idx, eps: [...A.eps, ...A.eps], n: [A.n[0] + shift, A.n[1], A.n[2]] as [number, number, number] };
      return ddaSolve({ lattice: L, k0: 1, incident: X, tol: 1e-12 }).Cext - 2 * one;
    };
    const c3 = Math.abs(pair(3)), c12 = Math.abs(pair(12));
    assert.ok(c3 > 1e-3 * one, "coupling present at contact-scale separation");
    assert.ok(c12 < c3, `coupling decays: ${c3} → ${c12}`);
  });

  it("refusals: active cell, lossy background", () => {
    assert.equal(ddaSolve({ lattice: sphere([1.5, 0.1], 6), k0: 1, incident: X }).ok, false);
    assert.equal(ddaSolve({ lattice: sphere([1.5, 0], 6), k0: 1, epsB: 0, incident: X }).ok, false);
  });
});
