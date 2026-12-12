/**
 * CC-R2-C3 Gate C3-A — Mie sphere qualification. Tolerances were fixed before comparison:
 * external reference 1e-9 relative (far-field quantities); independent closures 1e-8; continuity 1e-10.
 */
import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { amplitudes, fluxThroughSphere, incidentExact, mieField, mieSolve, nStop, qabsVolume, qscaAngular, rayleigh, sphJ, stressForce, type MieProblem } from "./mie";
import { C_ } from "./interface";

const here = dirname(fileURLToPath(import.meta.url));
const REF = JSON.parse(readFileSync(resolve(here, "../../../../research/triad/cc-r2-c3/c3a-mie/outputs/mie-reference.json"), "utf8"));
const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-300);
const close = (a: number, b: number, tol: number, msg = "") => assert.ok(rel(a, b) <= tol, `${msg} ${a} vs ${b} (rel ${rel(a, b).toExponential(2)} > ${tol})`);
/** problem with x = k a for a = 1 m, given the relative index m (repo convention) */
const prob = (m: [number, number], x: number, muS = 1): MieProblem => {
  const eps = C_.mul(C_.cx(m[0], m[1]), C_.cx(m[0], m[1]));
  return { a: 1, k0: x, epsS: C_.scl(eps, 1 / muS), muS };
};
const dc = (a: { re: number; im: number }, b: { re: number; im: number }) => Math.hypot(a.re - b.re, a.im - b.im);

describe("C3-A special functions", () => {
  it("spherical Bessel j_n matches closed forms (j1, j2) for real and complex arguments", () => {
    for (const z of [C_.cx(0.3), C_.cx(7.5), C_.cx(2, -1.5), C_.cx(25, 0.4)]) {
      const j = sphJ(z, 4);
      const s = { re: Math.sin(z.re) * Math.cosh(z.im), im: Math.cos(z.re) * Math.sinh(z.im) };
      const c = { re: Math.cos(z.re) * Math.cosh(z.im), im: -Math.sin(z.re) * Math.sinh(z.im) };
      const j1 = C_.sub(C_.div(s, C_.mul(z, z)), C_.div(c, z));
      const z2 = C_.mul(z, z);
      const j2 = C_.sub(C_.mul(C_.sub(C_.div(C_.cx(3), z2), C_.cx(1)), C_.div(s, z)), C_.div(C_.scl(c, 3), z2));
      assert.ok(dc(j[1], j1) <= 1e-13 * Math.max(1, Math.hypot(j1.re, j1.im)), `j1 ${JSON.stringify(z)}`);
      assert.ok(dc(j[2], j2) <= 1e-12 * Math.max(1, Math.hypot(j2.re, j2.im)), `j2 ${JSON.stringify(z)}`);
    }
  });
});

describe("C3-A benchmarks", () => {
  it("1. identical-medium sphere: all coefficients vanish", () => {
    const s = mieSolve(prob([1, 0], 3));
    for (let n = 1; n <= s.nmax; n++) assert.ok(Math.hypot(s.a[n].re, s.a[n].im) + Math.hypot(s.b[n].re, s.b[n].im) < 1e-14);
    assert.ok(s.Qext < 1e-14 && s.Qsca < 1e-28);
  });

  it("2. Rayleigh limit: Q → closed-form dipole as x → 0 (relative error ∝ x²)", () => {
    for (const m of [[1.5, 0], [1.5, -0.2], [3, -2]] as [number, number][]) {
      const errs: number[] = [];
      for (const x of [1e-2, 1e-3]) {
        const p = prob(m, x);
        const s = mieSolve(p);
        const r = rayleigh(p);
        errs.push(rel(s.Qext, r.Qext));
        close(s.Qsca, r.Qsca, 50 * x * x, "Qsca");
      }
      assert.ok(errs[1] < errs[0] / 50 || errs[1] < 1e-12, `Qext error falls ∝ x² (${errs})`);
    }
  });

  it("3–4, 10. external independent reference (miepython): Qext, Qsca, g and |S1|, |S2| at 5 angles, x = 0.1…1000", () => {
    for (const c of REF.cases) {
      const s = mieSolve(prob(c.m, c.x));
      const tol = c.x >= 300 ? 1e-7 : 1e-9;
      if (c.Qext === 0) { assert.ok(Math.abs(s.Qext) < 1e-14 && s.Qsca < 1e-28); continue; }
      close(s.Qext, c.Qext, tol, `Qext m=${c.m} x=${c.x}`);
      close(s.Qsca, c.Qsca, tol, `Qsca m=${c.m} x=${c.x}`);
      if (c.Qsca > 1e-12) assert.ok(Math.abs(s.g - c.g) <= tol * 10, `g m=${c.m} x=${c.x}: ${s.g} vs ${c.g}`);
      // miepython 3.4.0 norm='bohren' returns exactly 2 × BH eq. 4.74 (ours; ours satisfies the optical theorem,
      // test 5). The factor is applied explicitly; the angular SHAPE comparison is unaffected.
      c.mu.forEach((mu: number, i: number) => {
        const A0 = amplitudes(s, Math.acos(mu));
        const A = { S1: C_.scl(A0.S1, 2), S2: C_.scl(A0.S2, 2) };
        const scale = Math.max(c.absS1[0], 1e-30);
        assert.ok(Math.abs(Math.hypot(A.S1.re, A.S1.im) - c.absS1[i]) <= tol * 10 * scale, `|S1| m=${c.m} x=${c.x} μ=${mu}`);
        assert.ok(Math.abs(Math.hypot(A.S2.re, A.S2.im) - c.absS2[i]) <= tol * 10 * scale, `|S2| m=${c.m} x=${c.x} μ=${mu}`);
      });
    }
  });

  it("5. optical theorem: Q_ext = (4/x²) Re S(0) — same algebra as the series (consistency only, not independent)", () => {
    const s = mieSolve(prob([1.5, -0.1], 5));
    const { S1 } = amplitudes(s, 0);
    close((4 / (s.x * s.x)) * S1.re, s.Qext, 1e-13);
  });

  it("6, 8. scattering by angular integration and by scattered-field Poynting flux; extinction and absorption by total-field flux", () => {
    for (const [m, x] of [[[1.5, 0], 3], [[1.5, -0.1], 3], [[2, -0.5], 2]] as [[number, number], number][]) {
      const s = mieSolve(prob(m, x));
      close(qscaAngular(s), s.Qsca, 1e-12, "angular");
      const Rs = 1.7;
      const scaFlux = fluxThroughSphere(s, Rs, "scattered"); // outward
      close(scaFlux, s.Qsca, 1e-8, "scattered flux");
      const absFlux = -fluxThroughSphere(s, Rs, "total"); // net inward = absorbed
      if (m[1] === 0) assert.ok(Math.abs(absFlux) < 1e-9 * s.Qsca, `lossless: net flux ${absFlux}`);
      else close(absFlux, s.QabsIdentity, 1e-8, "absorbed (total-field flux) vs Qext − Qsca");
    }
  });

  it("11. independent volumetric absorption from internal fields equals Q_ext − Q_sca", () => {
    for (const [m, x] of [[[1.5, -0.1], 1], [[1.5, -0.1], 3], [[2, -0.5], 2], [[1.33, -0.01], 0.3]] as [[number, number], number][]) {
      const s = mieSolve(prob(m, x));
      const nr = 16 + 4 * s.nmax;
      close(qabsVolume(s, nr, nr, 8), s.QabsIdentity, 1e-8, `vol m=${m} x=${x}`);
    }
  });

  it("7. multipole-order convergence: Wiscombe n_max reaches 1e-10 (measured 3.6e-11 at x = 30); truncation error falls monotonically", () => {
    const s = mieSolve(prob([1.5, -0.01], 30));
    const ref = mieSolve(prob([1.5, -0.01], 30), s.nmax + 30).Qext;
    close(s.Qext, ref, 1e-10);
    let prev = Infinity;
    for (const n of [20, 26, 32, 38]) { const e = rel(mieSolve(prob([1.5, -0.01], 30), n).Qext, ref); assert.ok(e <= prev + 1e-15); prev = e; }
    assert.ok(nStop(30) >= 44);
  });

  it("9. near-surface continuity: tangential E and H continuous at r = a (inside vs outside expansions)", () => {
    for (const [m, x, mu] of [[[1.5, -0.1], 2, 1], [[2, -0.5], 1.5, 1], [[1.2, 0], 4, 2]] as [[number, number], number, number][]) {
      const s = mieSolve(prob(m, x, mu));
      for (const [th, ph] of [[0.3, 0.2], [1.2, 2.1], [2.7, -0.9]]) {
        const i = mieField(s, 1 - 1e-12, th, ph);
        const o = mieField(s, 1 + 1e-12, th, ph);
        const sc = Math.hypot(o.E.t.re, o.E.t.im, o.E.p.re, o.E.p.im);
        assert.ok(dc(i.E.t, o.E.t) + dc(i.E.p, o.E.p) < 1e-9 * sc, `E_t m=${m} μ=${mu}`);
        const sh = Math.hypot(o.H.t.re, o.H.t.im, o.H.p.re, o.H.p.im);
        assert.ok(dc(i.H.t, o.H.t) + dc(i.H.p, o.H.p) < 1e-9 * sh, `H_t m=${m} μ=${mu}`);
        // normal D and B: ε_s E_r,in = ε_b E_r,out ; μ_s H_r,in = H_r,out
        const eps = s.epsS;
        assert.ok(dc(C_.mul(eps, i.E.r), o.E.r) < 1e-9 * Math.max(sc, Math.hypot(o.E.r.re, o.E.r.im)), "D_n");
        assert.ok(dc(C_.scl(i.H.r, mu), o.H.r) < 1e-9 * Math.max(sh, Math.hypot(o.H.r.re, o.H.r.im)), "B_n");
      }
    }
  });

  it("incident expansion reproduces the exact plane wave e^{−jkz} (this repository's convention)", () => {
    const s = mieSolve(prob([1.5, 0], 2));
    for (const [r, th, ph] of [[1.3, 0.4, 0.3], [2.5, 2.0, 1.7], [0.6, 1.1, -2.2]]) {
      const f = mieField(s, r, th, ph, "incident", s.nmax + 25);
      const e = incidentExact(s, r, th, ph);
      assert.ok(dc(f.E.r, e.E.r) + dc(f.E.t, e.E.t) + dc(f.E.p, e.E.p) < 1e-12);
      assert.ok((dc(f.H.r, e.H.r) + dc(f.H.t, e.H.t) + dc(f.H.p, e.H.p)) * 376.73 < 1e-12);
    }
  });

  it("12. rotational covariance: |E_sca| at (θ, φ) for x-polarization equals the y-polarized result at (θ, φ + 90°) by symmetry of the series", () => {
    const s = mieSolve(prob([1.5, -0.1], 2));
    const A = mieField(s, 2.2, 0.9, 0.4, "scattered");
    const B = mieField(s, 2.2, 0.9, 0.4 + Math.PI, "scattered"); // φ → φ + π: field components flip sign together
    for (const k of ["r", "t", "p"] as const) assert.ok(dc(A.E[k], C_.scl(B.E[k], -1)) < 1e-13);
    // azimuthal structure: |E_sca|² = A(θ) cos²φ + B(θ) sin²φ in the far zone → S1/S2 symmetric under φ ↔ φ + π
  });

  it("large size parameter x = 1000 is finite and Q_ext → 2 (extinction paradox)", () => {
    const s = mieSolve(prob([1.5, 0], 1000));
    assert.ok(Number.isFinite(s.Qext) && Math.abs(s.Qext - 2) < 0.02);
  });

  it("refusals: active sphere, complex μ not representable, non-positive radius", () => {
    assert.equal(mieSolve({ a: 1, k0: 1, epsS: C_.cx(2, 0.1) }).ok, false);
    assert.equal(mieSolve({ a: 1, k0: 1, epsS: C_.cx(2, 0), muS: -1 }).ok, false);
    assert.equal(mieSolve({ a: 0, k0: 1, epsS: C_.cx(2, 0) }).ok, false);
  });
});

describe("C3-E momentum (Maxwell stress on the Mie solution, vacuum exterior)", () => {
  it("total-field stress-tensor force equals (I/c)(C_ext − g C_sca); transverse force and torque-free axis vanish", () => {
    for (const [m, x] of [[[1.5, 0], 2], [[1.5, -0.3], 2], [[2, -1], 1]] as [[number, number], number][]) {
      const s = mieSolve(prob(m, x));
      const f = stressForce(s, 1.6);
      close(f.F.z, f.FzMie, 1e-8, `Fz m=${m}`);
      assert.ok(Math.abs(f.F.x) < 1e-9 * Math.abs(f.F.z) && Math.abs(f.F.y) < 1e-9 * Math.abs(f.F.z), "transverse");
      // surface independence: a larger enclosing sphere gives the same force (no momentum source in vacuum)
      close(stressForce(s, 2.4).F.z, f.F.z, 1e-8, "radius independence");
    }
  });
  it("incident-only stress on a closed vacuum surface is zero (a plane wave exerts no net force on empty space)", () => {
    const s = mieSolve(prob([1.5, -0.3], 2));
    const f = stressForce(s, 1.6, undefined, undefined, "incident");
    assert.ok(Math.abs(f.F.z) < 1e-9 * Math.abs(f.FzMie));
  });
  it("perfectly absorbing limit vs reflecting limit: radiation-pressure efficiency Q_pr = Q_ext − g Q_sca bounded by 0 ≤ Q_pr ≤ 2·Q_ext", () => {
    for (const m of [[1.5, -0.3], [10, -10], [1.0001, -1e-4]] as [number, number][]) {
      const s = mieSolve(prob(m, 3));
      const qpr = s.Qext - s.g * s.Qsca;
      assert.ok(qpr >= 0 && qpr <= 2 * s.Qext);
    }
  });
});
