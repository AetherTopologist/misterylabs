/**
 * CC-R2-C2 Gate C2-A: planar-interface benchmark matrix (interface.ts).
 * Independent references: textbook Fresnel formulas in refractive-index/angle form (Hecht, Born & Wolf), closed-form
 * total-internal-reflection phases, PEC surface current, Snell reciprocity, vector-field boundary residuals and a
 * finite-difference Maxwell check. Plane-wave incidence from a LOSSLESS medium only.
 */
import assert from "node:assert/strict";
import { C, EPS0, MU0 } from "./fields";
import {
  boundaryResiduals,
  energyLedger,
  fluxInside,
  interfaceCoefficients,
  planarField,
  planarFieldVector,
  poynting,
  solveStack,
  C_,
  type Cx,
  type PlanarMedium,
  type Pol,
} from "./interface";

const F = 1e8;
const W = 2 * Math.PI * F;
const K0 = W / C;
const ETA0 = Math.sqrt(MU0 / EPS0);
const diel = (re: number, im = 0, label = ""): PlanarMedium => ({ epsR: { re, im }, muR: 1, label });
const VAC = diel(1);
const GLASS = diel(2.25);
const LOSSY = diel(2.25, -0.25);
const DRUDE = diel(1.000195, -0.0531, "provisional dry-air Drude (C1 value)");
const NEG = diel(-3);
const deg = (d: number) => (d * Math.PI) / 180;
const close = (a: number, b: number, tol: number, msg = "") => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg}: ${a} vs ${b}`);
const cclose = (a: Cx, b: Cx, tol: number, msg = "") => assert.ok(Math.hypot(a.re - b.re, a.im - b.im) <= tol * Math.max(1, Math.hypot(b.re, b.im)), `${msg}: ${a.re}+${a.im}j vs ${b.re}+${b.im}j`);
const half = (m1: PlanarMedium, m2: PlanarMedium, thetaDeg: number, pol: Pol) => solveStack({ ambient: m1, layers: [], substrate: m2 }, { freqHz: F, thetaRad: deg(thetaDeg), pol });

// textbook Fresnel (Hecht §4.6), real n, μ = 1, below the critical angle
function hecht(n1: number, n2: number, th: number) {
  const ci = Math.cos(th);
  const st = (n1 / n2) * Math.sin(th);
  const ct = Math.sqrt(1 - st * st);
  return {
    rs: (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct),
    ts: (2 * n1 * ci) / (n1 * ci + n2 * ct),
    rp: (n2 * ci - n1 * ct) / (n2 * ci + n1 * ct),
    tp: (2 * n1 * ci) / (n2 * ci + n1 * ct),
    Ts: ((n2 * ct) / (n1 * ci)) * ((2 * n1 * ci) / (n1 * ci + n2 * ct)) ** 2,
  };
}

describe("CC-R2-C2 C2-A conventions and refusals", () => {
  it("passive branch: Im k_z ≤ 0 for lossy, evanescent and negative-ε media", () => {
    for (const [m, th] of [[LOSSY, 30], [VAC, 0], [NEG, 10], [DRUDE, 80]] as const) {
      const s = half(GLASS, m, th, "TE");
      assert.ok(s.media[1].kz.im <= 0 && (s.media[1].kz.im < 0 || s.media[1].kz.re >= 0));
    }
    const tir = half(GLASS, VAC, 60, "TE");
    assert.ok(tir.media[1].kz.re === 0 && tir.media[1].kz.im < 0, "lossless evanescent k_z = −jκ");
  });
  it("refuses a lossy or non-positive incidence medium, active media and θ ≥ 90°", () => {
    assert.equal(half(LOSSY, VAC, 10, "TE").ok, false);
    assert.equal(half(NEG, VAC, 10, "TE").ok, false);
    assert.equal(half(VAC, diel(2, +0.1), 10, "TE").ok, false);
    assert.equal(solveStack({ ambient: VAC, layers: [], substrate: GLASS }, { freqHz: F, thetaRad: Math.PI / 2, pol: "TE" }).ok, false);
  });
  it("amplitude bases: t = 1 + r in tangential bases; TM field-amplitude t_E = (η2/η1)(1 + r_E) ≠ 1 + r_E", () => {
    for (const m2 of [GLASS, LOSSY, DRUDE]) {
      const te = interfaceCoefficients(VAC, m2, { freqHz: F, thetaRad: deg(35), pol: "TE" })!;
      cclose(te.tau, C_.add(C_.cx(1), te.gamma), 1e-15);
      cclose(te.tTE!, C_.add(C_.cx(1), te.rTE!), 1e-15);
      const tm = interfaceCoefficients(VAC, m2, { freqHz: F, thetaRad: deg(35), pol: "TM" })!;
      cclose(tm.tH!, C_.add(C_.cx(1), tm.rH!), 1e-14, "t_H = 1 + r_H");
      cclose(tm.tE!, C_.mul(C_.div(tm.eta2, tm.eta1), C_.add(C_.cx(1), tm.rE!)), 1e-14);
      const gap = Math.hypot(tm.tE!.re - 1 - tm.rE!.re, tm.tE!.im - tm.rE!.im);
      assert.ok(gap > 1e-3 || m2 === DRUDE, "t_E differs from 1 + r_E for a real index contrast");
    }
  });
});

describe("CC-R2-C2 C2-A analytical benchmark matrix", () => {
  it("identical media: Γ = 0, τ = 1, T = 1 (lossless) at every angle and polarization", () => {
    for (const pol of ["TE", "TM"] as const) for (const th of [0, 30, 75, 89.9]) {
      const s = half(GLASS, GLASS, th, pol);
      assert.ok(Math.hypot(s.gamma.re, s.gamma.im) < 1e-15);
      close(s.T, 1, 1e-13);
    }
  });
  it("normal incidence: Γ = (n1 − n2)/(n1 + n2) in the tangential-E basis for both polarizations", () => {
    for (const pol of ["TE", "TM"] as const) {
      const s = half(VAC, GLASS, 0, pol);
      close(s.gamma.re, (1 - 1.5) / 2.5, 1e-14);
      close(s.R + s.T, 1, 1e-14);
    }
  });
  it("oblique incidence matches Hecht's Fresnel formulas (s and p, incl. the p field-amplitude basis)", () => {
    for (const [n1, n2] of [[1, 1.5], [1.5, 1], [1, 3.2]]) for (const th of [5, 20, 33, 41]) {
      const h = hecht(n1, n2, deg(th));
      if (!Number.isFinite(h.rs)) continue;
      const te = interfaceCoefficients(diel(n1 * n1), diel(n2 * n2), { freqHz: F, thetaRad: deg(th), pol: "TE" })!;
      const tm = interfaceCoefficients(diel(n1 * n1), diel(n2 * n2), { freqHz: F, thetaRad: deg(th), pol: "TM" })!;
      close(te.rTE!.re, h.rs, 1e-13, "r_s");
      close(te.tTE!.re, h.ts, 1e-13, "t_s");
      close(tm.rE!.re, h.rp, 1e-13, "r_p");
      close(tm.tE!.re, h.tp, 1e-13, "t_p");
      close(half(diel(n1 * n1), diel(n2 * n2), th, "TE").T, h.Ts, 1e-13, "T_s");
    }
  });
  it("Brewster angle: R_TM = 0 at tan θ_B = n2/n1, R_TE > 0", () => {
    const thB = (Math.atan(1.5) * 180) / Math.PI;
    assert.ok(half(VAC, GLASS, thB, "TM").R < 1e-28);
    assert.ok(half(VAC, GLASS, thB, "TE").R > 0.1);
  });
  it("total internal reflection: |Γ| = 1, closed-form phases, zero transmitted flux", () => {
    const n1 = 1.5;
    for (const th of [45, 60, 80]) {
      const kz1 = K0 * n1 * Math.cos(deg(th));
      const kap = K0 * Math.sqrt(n1 * n1 * Math.sin(deg(th)) ** 2 - 1);
      const te = half(GLASS, VAC, th, "TE");
      const tm = half(GLASS, VAC, th, "TM");
      close(te.R, 1, 1e-14);
      close(tm.R, 1, 1e-14);
      close(Math.atan2(te.gamma.im, te.gamma.re), 2 * Math.atan(kap / kz1), 1e-12, "TE phase");
      const phTM = Math.PI + 2 * Math.atan((kap * 2.25) / kz1);
      close(Math.cos(Math.atan2(tm.gamma.im, tm.gamma.re) - phTM), 1, 1e-12, "TM phase");
      assert.ok(Math.abs(te.T) < 1e-15 && Math.abs(tm.T) < 1e-15);
      assert.ok(Math.abs(fluxInside(te, 1, 0)) < 1e-15);
    }
  });
  it("evanescent penetration: |Ẽ(z)| ∝ e^{−κz} with κ = k0 √(n1² sin²θ − n2²)", () => {
    const th = 60;
    const kap = K0 * Math.sqrt(2.25 * Math.sin(deg(th)) ** 2 - 1);
    for (const pol of ["TE", "TM"] as const) {
      const s = half(GLASS, VAC, th, pol);
      const e = (z: number) => Math.sqrt(C_.abs2(planarField(s, 0, z).E.x) + C_.abs2(planarField(s, 0, z).E.y) + C_.abs2(planarField(s, 0, z).E.z));
      for (const z of [0.1, 0.5, 2]) close(e(z) / e(0), Math.exp(-kap * z), 1e-12, `${pol} decay at ${z}`);
    }
  });
  it("lossy transmission: power entering = 1 − R, then absorbed with depth (independent quadrature)", () => {
    for (const m of [LOSSY, DRUDE, diel(4, -4)]) for (const pol of ["TE", "TM"] as const) {
      const s = half(VAC, m, 40, pol);
      const L = energyLedger(s, 24, 16);
      close(L.substrate!.entering, 1 - s.R, 1e-12, "entering");
      close(s.T, L.substrate!.entering, 1e-12, "T = flux entering");
      // TE pairs μ0 (flux) with ε0 (dissipation): the repository constants floor μ0ε0c² − 1 = 4.7e-10 applies (C1)
      assert.ok(Math.abs(L.substrate!.residual) < (pol === "TE" ? 1e-9 : 1e-13), `absorbed + remaining = entering (${L.substrate!.residual})`);
      assert.ok(L.substrate!.remainingFlux < 1e-8 * Math.max(L.substrate!.entering, 1e-300));
    }
  });
  it("PEC: Γ = −1, R = 1, tangential Ẽ = 0; induced K_f = 2E0/η1 at normal incidence; lossy limit ε″ → ∞ approaches PEC", () => {
    const pec: PlanarMedium = { kind: "pec" };
    for (const pol of ["TE", "TM"] as const) {
      const s = half(VAC, pec, 0, pol);
      cclose(s.gamma, C_.cx(-1), 0);
      const r = boundaryResiduals(s)[0];
      assert.ok(r.eT < 1e-15);
      close(r.kAbs!, 2 / ETA0, 1e-9, "surface current (constants floor 4.7e-10)");
    }
    const sOb = half(VAC, pec, 50, "TM");
    const r = boundaryResiduals(sOb)[0];
    close(r.sigma!, 2 * EPS0 * Math.sin(deg(50)), 1e-12, "σ_f = 2ε0E0 sin θ (TM)");
    for (const pol of ["TE", "TM"] as const) {
      const g = half(VAC, diel(1, -1e14), 30, pol).gamma;
      cclose(g, C_.cx(-1), 1e-6, "good-conductor limit");
    }
  });
  it("negative-permittivity reference (lossless ε = −3): total reflection, zero transmission", () => {
    for (const pol of ["TE", "TM"] as const) for (const th of [0, 30, 70]) {
      const s = half(VAC, NEG, th, pol);
      close(s.R, 1, 1e-14);
      assert.ok(Math.abs(s.T) < 1e-15);
      assert.ok(boundaryResiduals(s)[0].eT < 1e-13);
    }
  });
  it("grazing incidence (θ → 90°) stays finite and well-conditioned, |Γ| → 1", () => {
    for (const pol of ["TE", "TM"] as const) for (const eps of [1e-3, 1e-6, 1e-9]) {
      const s = solveStack({ ambient: VAC, layers: [], substrate: LOSSY }, { freqHz: F, thetaRad: Math.PI / 2 - eps, pol });
      assert.ok(Number.isFinite(s.R) && Number.isFinite(s.T));
      assert.ok(s.R > 1 - 10 * eps && s.R <= 1 + 1e-12);
      const L = energyLedger(s, 24, 16);
      assert.ok(Math.abs(L.substrate!.residual) < 1e-9 * L.substrate!.entering + 1e-15);
      // conditioning: the tangential field at the surface vanishes like ε (TE) while the incident field is O(1), so
      // the residual RELATIVE TO THE LOCAL FIELD grows like rounding/ε; relative to the incident field it stays at rounding
      const r = boundaryResiduals(s)[0];
      assert.ok(r.eT < 1e-15 / eps && r.hT < 1e-15 / eps, `${pol} ${eps}: ${r.eT} ${r.hT}`);
    }
  });
  it("reciprocity (lossless): R and T from 1→2 at θ1 equal those from 2→1 at the Snell angle θ2", () => {
    for (const pol of ["TE", "TM"] as const) for (const th1 of [10, 25, 40]) {
      const th2 = (Math.asin(Math.sin(deg(th1)) / 1.5) * 180) / Math.PI;
      const a = half(VAC, GLASS, th1, pol);
      const b = half(GLASS, VAC, th2, pol);
      close(a.R, b.R, 1e-13);
      close(a.T, b.T, 1e-13);
    }
  });
});

describe("CC-R2-C2 C2-A boundary conditions and Maxwell consistency", () => {
  it("tangential Ẽ, H̃ and normal D̃, B̃ are continuous (σ_f = 0, K_f = 0 declared) to rounding", () => {
    for (const m of [GLASS, LOSSY, DRUDE, NEG, diel(4, -4)]) for (const pol of ["TE", "TM"] as const) for (const th of [0, 35, 70]) {
      for (const amb of [VAC, GLASS]) {
        const s = half(amb, m, th, pol);
        const r = boundaryResiduals(s)[0];
        for (const v of [r.eT, r.hT, r.dN, r.bN]) assert.ok(v < 1e-13, `${m.label} ${pol} ${th}: ${JSON.stringify(r)}`);
      }
    }
  });
  it("scalar (V/I) and vector (k × field) assemblies agree; finite-difference curls satisfy Maxwell", () => {
    for (const m of [LOSSY, DRUDE]) for (const pol of ["TE", "TM"] as const) {
      const s = half(VAC, m, 35, pol);
      for (const z of [-0.7, 0.3, 1.9]) {
        const a = planarField(s, 0.2, z);
        const b = planarFieldVector(s, 0.2, z);
        for (const c of ["x", "y", "z"] as const) {
          cclose(a.E[c], b.E[c], 1e-13);
          cclose(a.H[c], b.H[c], 1e-13);
        }
        // ∇ × Ẽ = −jωμ H̃ (y-uniform): (−∂z E_y, ∂z E_x − ∂x E_z, ∂x E_y)
        const h = 1e-5;
        const E = (x: number, zz: number) => planarField(s, x, zz).E;
        const dz = (c: "x" | "y" | "z") => C_.scl(C_.sub(E(0.2, z + h)[c], E(0.2, z - h)[c]), 1 / (2 * h));
        const dx = (c: "x" | "y" | "z") => C_.scl(C_.sub(E(0.2 + h, z)[c], E(0.2 - h, z)[c]), 1 / (2 * h));
        const curl = { x: C_.scl(dz("y"), -1), y: C_.sub(dz("x"), dx("z")), z: dx("y") };
        const mjwm = C_.cx(0, -W * MU0);
        const Hs = Math.sqrt(C_.abs2(a.H.x) + C_.abs2(a.H.y) + C_.abs2(a.H.z));
        for (const c of ["x", "y", "z"] as const) {
          const res = C_.sub(curl[c], C_.mul(mjwm, a.H[c]));
          assert.ok(Math.sqrt(C_.abs2(res)) < 1e-6 * W * MU0 * Hs, `${pol} curl ${c}`);
        }
      }
    }
  });
  it("normal Poynting flux is continuous across the interface and equals 1 − R in the ambient", () => {
    for (const m of [GLASS, LOSSY, DRUDE]) for (const pol of ["TE", "TM"] as const) {
      const s = half(VAC, m, 50, pol);
      const above = poynting(planarField(s, 0, -1e-12)).z / s.sInc;
      close(above, 1 - s.R, 1e-12);
      close(fluxInside(s, 1, 0), above, 1e-12);
    }
  });
});
