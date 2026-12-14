/**
 * CC-R3-A thermal qualification. Acceptance criteria declared here BEFORE tuning (none of the solver was tuned):
 *   insulated uniform heating: relative error ≤ 1e-10 (exact in the discrete scheme);
 *   energy ledger closure |ΔU − (E_dep − Q_out)| ≤ 1e-9 · max(|E_dep|, |ΔU|, |Q_out|);
 *   sinusoid decay: observed spatial order ≥ 1.8 (CN, small dt); temporal order ≥ 0.9 (BE) and ≥ 1.8 (CN);
 *   Gaussian (3D): L∞ error ≤ 2 % of the initial peak at σ0 = 4h;
 *   steady slab: linear profile to 1e-9; heat flow k ΔT A / L to 1e-9; uniform-source parabola order ≥ 1.8.
 */
import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { boxGrid, importAbsorption, runThermal, steadyThermal, THERMAL_FIXTURES, type ThermalGrid } from "./thermal";

const U = THERMAL_FIXTURES.unit; // α = k/(ρc) = 1e-6 m²/s
const alpha = U.k / (U.rho * U.cp);
const order = (e1: number, e2: number, r = 2) => Math.log(e1 / e2) / Math.log(r);

function slab1D(n: number, L: number, bcX: ThermalGrid["bc"]): ThermalGrid {
  const g = boxGrid([n, 1, 1], L / n, U, { kind: "insulated" });
  g.bc = (_c, axis, side) => (axis === 0 ? (typeof bcX === "function" ? bcX(_c, axis, side) : bcX) : { kind: "insulated" });
  return g;
}

describe("R3-A uniform heating of an insulated body", () => {
  it("T(t) = T0 + q t /(ρ c) exactly; ledger closes", () => {
    const g = boxGrid([5, 4, 3], 0.1, U, { kind: "insulated" });
    const N = 60, q = new Float64Array(N).fill(2e3);
    for (const theta of [1, 0.5]) {
      const r = runThermal({ grid: g, T0: 300, q, dt: 50, steps: 40, theta });
      const exact = 300 + (2e3 * 2000) / (U.rho * U.cp);
      for (const T of r.T) assert.ok(Math.abs(T - exact) / exact < 1e-10, `θ=${theta}: ${T} vs ${exact}`);
      assert.ok(Math.abs(r.ledger.closure) <= 1e-9 * r.ledger.deposited);
      assert.ok(Math.abs(r.ledger.boundaryOut) < 1e-12 * r.ledger.deposited);
    }
  });
});

describe("R3-A one-dimensional sinusoidal decay", () => {
  const L = 1, tEnd = L * L / (alpha * Math.PI ** 2); // one e-folding
  const err = (n: number, steps: number, theta: number) => {
    const g = slab1D(n, L, { kind: "dirichlet", T: 0 });
    const x = (i: number) => (i + 0.5) * (L / n);
    const T0 = Float64Array.from({ length: n }, (_, i) => Math.sin((Math.PI * x(i)) / L));
    const r = runThermal({ grid: g, T0, dt: tEnd / steps, steps, theta });
    let e = 0;
    for (let i = 0; i < n; i++) e = Math.max(e, Math.abs(r.T[i] - Math.exp(-1) * Math.sin((Math.PI * x(i)) / L)));
    return e;
  };
  it("spatial convergence (CN, fine time step): order ≥ 1.8", () => {
    const e = [10, 20, 40].map((n) => err(n, 4000, 0.5));
    assert.ok(order(e[0], e[1]) >= 1.8 && order(e[1], e[2]) >= 1.8, `errors ${e}`);
  });
  it("temporal convergence: backward Euler order ≥ 0.9, Crank–Nicolson ≥ 1.8", () => {
    const n = 200;
    const be = [10, 20, 40].map((s) => err(n, s, 1));
    const cn = [10, 20, 40].map((s) => err(n, s, 0.5));
    assert.ok(order(be[1], be[2]) >= 0.9, `BE ${be}`);
    assert.ok(order(cn[0], cn[1]) >= 1.8, `CN ${cn}`);
  });
});

describe("R3-A Gaussian heat diffusion (3D)", () => {
  it("matches the free-space Gaussian within 2 % of the initial peak; insulated box conserves energy", () => {
    const n = 31, h = 0.01, s0 = 4 * h;
    const g = boxGrid([n, n, n], h, U, { kind: "insulated" });
    const c = (n - 1) / 2;
    const N = n ** 3;
    const r2 = (i: number) => ((g.idx[3 * i] - c) ** 2 + (g.idx[3 * i + 1] - c) ** 2 + (g.idx[3 * i + 2] - c) ** 2) * h * h;
    const T0 = Float64Array.from({ length: N }, (_, i) => Math.exp(-r2(i) / (2 * s0 * s0)));
    const tEnd = (0.44 * s0 * s0) / (2 * alpha); // σ² grows by 44 %
    const r = runThermal({ grid: g, T0, dt: tEnd / 20, steps: 20, theta: 0.5 });
    const s2 = s0 * s0 + 2 * alpha * tEnd;
    let e = 0;
    for (let i = 0; i < N; i++) e = Math.max(e, Math.abs(r.T[i] - (s0 * s0 / s2) ** 1.5 * Math.exp(-r2(i) / (2 * s2))));
    assert.ok(e < 0.02, `L∞ error ${e}`);
    assert.ok(Math.abs(r.ledger.thermalChange) < 1e-9 * U.rho * U.cp * h ** 3 * T0.reduce((a, b) => a + b, 0));
  });
});

describe("R3-A steady conduction through a slab", () => {
  it("linear profile and heat flow k ΔT A / L to 1e-9", () => {
    const n = 16, L = 0.5;
    const g = slab1D(n, L, (_c, _a, side) => ({ kind: "dirichlet", T: side < 0 ? 0 : 100 }));
    const T = steadyThermal(g);
    for (let i = 0; i < n; i++) assert.ok(Math.abs(T[i] - (100 * (i + 0.5)) / n) < 1e-9, `${i}: ${T[i]}`);
    // heat flow through the hot face over 1 s of a transient started at the steady state
    const r = runThermal({ grid: g, T0: T, dt: 1, steps: 1, theta: 1 });
    const A = (L / n) ** 2;
    assert.ok(Math.abs(r.ledger.boundaryOut) < 1e-9 * (U.k * 100 * A) / L, "net boundary flow of a steady slab is zero");
    const qFace = U.k * 2 * (100 - T[n - 1]) / (L / n) * A; // flux into the hot face
    assert.ok(Math.abs(qFace - (U.k * 100 * A) / L) < 1e-9 * qFace);
  });
  it("uniform source between two cold faces: parabola q x (L − x)/(2k), order ≥ 1.8", () => {
    const L = 1, qv = 1e3;
    const e = [8, 16, 32].map((n) => {
      const T = steadyThermal(slab1D(n, L, { kind: "dirichlet", T: 0 }), new Float64Array(n).fill(qv));
      let m = 0;
      for (let i = 0; i < n; i++) { const x = (i + 0.5) * (L / n); m = Math.max(m, Math.abs(T[i] - (qv * x * (L - x)) / (2 * U.k))); }
      return m;
    });
    assert.ok(order(e[0], e[1]) >= 1.8 && order(e[1], e[2]) >= 1.8, `errors ${e}`);
  });
});

describe("R3-A energy conservation with mixed boundaries and time-dependent heating", () => {
  it("ΔU = E_dep − Q_out to 1e-9 (relative), each term computed separately", () => {
    const g = boxGrid([6, 5, 4], 0.05, THERMAL_FIXTURES.syntheticDielectric, (c, axis, side) =>
      axis === 2 && side < 0 ? { kind: "dirichlet", T: 290 } : axis === 0 ? { kind: "convective", h: 15, Tinf: 280 } : { kind: "insulated" });
    const q = (t: number) => Float64Array.from({ length: 120 }, (_, i) => 5e4 * (1 + Math.sin(1e-3 * t + i)));
    for (const theta of [1, 0.5]) {
      const r = runThermal({ grid: g, T0: 300, q, dt: 120, steps: 50, theta });
      const s = Math.max(Math.abs(r.ledger.deposited), Math.abs(r.ledger.thermalChange), Math.abs(r.ledger.boundaryOut));
      assert.ok(Math.abs(r.ledger.closure) <= 1e-9 * s, `θ=${theta} closure ${r.ledger.closure} of ${s}`);
      assert.ok(r.ledger.boundaryOut !== 0 && r.ledger.deposited > 0);
    }
  });
});

describe("R3-A refusals and the one-way EM import", () => {
  it("refuses undeclared material, θ outside [½,1], refused snapshots and E0 ≤ 0", () => {
    const g = boxGrid([2, 2, 2], 0.1, U, { kind: "insulated" });
    g.k[3] = 0;
    assert.throws(() => runThermal({ grid: g, T0: 0, dt: 1, steps: 1 }));
    assert.throws(() => runThermal({ grid: boxGrid([2, 2, 2], 0.1, U, { kind: "insulated" }), T0: 0, dt: 1, steps: 1, theta: 0.3 }));
    const snap = { status: "REFUSED", d: 0.1, idx: new Int32Array(3), absDensity: new Float64Array(1) };
    assert.throws(() => importAbsorption(snap, 1));
    assert.throws(() => importAbsorption({ ...snap, status: "CANDIDATE DOMAIN" }, 0));
  });
  it("imported power = E0² Σ density · d³", () => {
    const r = importAbsorption({ status: "CANDIDATE DOMAIN", d: 0.2, idx: new Int32Array(6), absDensity: Float64Array.from([1, 3]) }, 10);
    assert.ok(Math.abs(r.powerW - 100 * 4 * 0.008) < 1e-12);
  });
});
