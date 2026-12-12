/**
 * CC-R2-C2 Gate C2-C: dipole interaction with a planar boundary (dipoleBoundary.ts).
 * Exact references: PEC image boundary conditions and closed-form fixed-moment power; Sommerfeld identity against the
 * qualified C1 kernel; identical-medium limit; PEC limit convergence; boundary continuity of independently integrated
 * reflected and transmitted spectra; quasi-static image limit; closed-surface energy closure against source power.
 */
import assert from "node:assert/strict";
import { C, type Dipole } from "./fields";
import { analyticFlux, bOf, fieldInMedium, sphereFlux, type HomogeneousMedium } from "./immersed";
import {
  besselJ01,
  imageDipole,
  pecImage,
  pecPowerRatio,
  quasiStaticImage,
  staticField,
  vedDirect,
  vedDirectSpectral,
  vedField,
  vedPower,
  vedQualified,
  vedSurfaceClosure,
  withPecImages,
  type VedProblem,
} from "./dipoleBoundary";

const F = 1e8;
const K1 = (2 * Math.PI * F) / C;
const VAC: HomogeneousMedium = { id: "vac", label: "vacuum", epsR: { re: 1, im: 0 }, muR: 1, provenance: "exact" };
const rel = (a: { re: number; im: number }, b: { re: number; im: number }, scale?: number) => Math.hypot(a.re - b.re, a.im - b.im) / (scale ?? Math.max(Math.hypot(b.re, b.im), 1e-300));
const dip = (x: number, y: number, z: number, u: [number, number, number], phase = 0): Dipole => {
  const L = Math.hypot(...u);
  return { x, y, z, ux: u[0] / L, uy: u[1] / L, uz: u[2] / L, pAmp: 1e-8, phase, dark: false };
};

describe("CC-R2-C2 C2-C Bessel functions", () => {
  it("J0, J1 match tabulated values and are continuous across the series/asymptotic switch", () => {
    const ref: [number, number, number][] = [
      [1, 0.7651976865579666, 0.4400505857449335],
      [2.5, -0.0483837764681979, 0.4970941024642741],
      [10, -0.2459357644513483, 0.0434727461688614],
      [30, -0.0863679835810403, -0.1187510626166229],
      [100, 0.0199858503042231, -0.0771453520141123],
    ];
    for (const [x, j0, j1] of ref) {
      const [a, b] = besselJ01(x);
      assert.ok(Math.abs(a - j0) < 1e-14 && Math.abs(b - j1) < 1e-14, `x=${x}: ${a} ${b}`);
    }
    const [l0, l1] = besselJ01(25 - 1e-9);
    const [r0, r1] = besselJ01(25 + 1e-9);
    // across x = 25 the change must equal the derivative × 2e-9 (J0' = −J1, J1' = J0 − J1/x)
    assert.ok(Math.abs(r0 - l0 + l1 * 2e-9) < 1e-14 && Math.abs(r1 - l1 - (l0 - l1 / 25) * 2e-9) < 1e-14);
  });
});

describe("CC-R2-C2 C2-C exact PEC images", () => {
  it("image signs: perpendicular moment kept, parallel moment reversed, same phase", () => {
    const plane = { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 } };
    const v = pecImage(dip(1, 2, 3, [0, 0, 1], 0.3), plane);
    assert.deepEqual([v.x, v.y, v.z, v.uz, v.phase], [1, 2, -3, 1, 0.3]);
    const hz = pecImage(dip(1, 2, 3, [1, 0, 0]), plane);
    assert.equal(hz.ux, -1);
    assert.equal(hz.z, -3);
  });
  it("tangential Ẽ and normal B̃ vanish on an arbitrary PEC plane for arbitrarily oriented dipoles (to rounding)", () => {
    const n = { x: 0.3, y: -0.5, z: 0.81 };
    const L = Math.hypot(n.x, n.y, n.z);
    const nh = { x: n.x / L, y: n.y / L, z: n.z / L };
    const plane = { point: { x: 1, y: -2, z: 0.5 }, normal: nh };
    const src = [dip(3, -1, 4, [1, 2, -0.5], 0.4), dip(-2, 1, 3.5, [0.2, -1, 0.7], 2.1)];
    const all = withPecImages(src, plane);
    // two in-plane tangents
    const t1 = { x: -nh.y, y: nh.x, z: 0 };
    const l1 = Math.hypot(t1.x, t1.y);
    const T1 = { x: t1.x / l1, y: t1.y / l1, z: 0 };
    const T2 = { x: nh.y * T1.z - nh.z * T1.y, y: nh.z * T1.x - nh.x * T1.z, z: nh.x * T1.y - nh.y * T1.x };
    for (const [a, b] of [[0, 0], [1.3, -0.7], [-4, 2.2], [9, 5]]) {
      const p = { x: plane.point.x + T1.x * a + T2.x * b, y: plane.point.y + T1.y * a + T2.y * b, z: plane.point.z + T1.z * a + T2.z * b };
      const f = fieldInMedium(all, p, F, VAC, { exclusion: 1e-9 });
      const Ef = fieldInMedium(src, p, F, VAC, { exclusion: 1e-9 });
      const eScale = Math.sqrt(Ef.E.xr ** 2 + Ef.E.xi ** 2 + Ef.E.yr ** 2 + Ef.E.yi ** 2 + Ef.E.zr ** 2 + Ef.E.zi ** 2);
      const dot = (re: boolean, v: { x: number; y: number; z: number }) => (re ? f.E.xr * v.x + f.E.yr * v.y + f.E.zr * v.z : f.E.xi * v.x + f.E.yi * v.y + f.E.zi * v.z);
      for (const T of [T1, T2]) assert.ok(Math.hypot(dot(true, T), dot(false, T)) < 1e-13 * eScale);
      const B = bOf(f, VAC);
      const Bs = bOf(Ef, VAC);
      const bScale = Math.sqrt(Bs.xr ** 2 + Bs.xi ** 2 + Bs.yr ** 2 + Bs.yi ** 2 + Bs.zr ** 2 + Bs.zi ** 2);
      assert.ok(Math.hypot(B.xr * nh.x + B.yr * nh.y + B.zr * nh.z, B.xi * nh.x + B.yi * nh.y + B.zi * nh.z) < 1e-13 * bScale);
    }
  });
  it("fixed-moment power above a PEC: sphere flux of dipole + image equals the closed forms (vertical and horizontal)", () => {
    for (const orient of ["vertical", "horizontal"] as const) for (const h of [0.2, 0.75, 1.9, 4]) {
      const d = dip(0, 0, h, orient === "vertical" ? [0, 0, 1] : [1, 0, 0]);
      const sys = withPecImages([d], { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 } });
      const r = 12;
      const nT = Math.ceil(2 * K1 * r) + 48;
      const full = sphereFlux(sys, { center: { x: 0, y: 0, z: 0 } }, r, F, VAC, nT, 2 * nT, 1e-9).P;
      const P0 = analyticFlux(1e-8, F, VAC, r)!;
      const ratio = full / 2 / P0;
      assert.ok(Math.abs(ratio - pecPowerRatio(K1 * h, orient)) < 1e-9, `${orient} h=${h}: ${ratio} vs ${pecPowerRatio(K1 * h, orient)}`);
    }
    assert.ok(Math.abs(pecPowerRatio(1e-6, "vertical") - 2) < 1e-11 && pecPowerRatio(1e-6, "horizontal") < 1e-11);
  });
});

describe("CC-R2-C2 C2-C Sommerfeld vertical dipole", () => {
  const base: VedProblem = { freqHz: F, eps1: 1, eps2: { re: 4, im: -1 }, h: 0.5, p: 1e-8 };
  it("refuses Re ε2 ≤ 0 (surface-plasmon pole on the path), active media and h ≤ 0", () => {
    assert.equal(vedQualified({ ...base, eps2: { re: -3, im: -0.1 } }).ok, false);
    assert.equal(vedQualified({ ...base, eps2: { re: 2, im: 0.1 } }).ok, false);
    assert.equal(vedQualified({ ...base, h: 0 }).ok, false);
    assert.equal(vedField({ ...base, eps2: { re: -3, im: 0 } }, 1, 1).ok, false);
  });
  it("Sommerfeld identity: spectral free-space field equals the C1 closed-form dipole field", () => {
    for (const [r, z] of [[0.3, 1.2], [2, 0.1], [5, 3], [11, 0.9], [0.01, 2]]) {
      const a = vedDirect(base, r, z);
      const b = vedDirectSpectral(base, r, z);
      const s = Math.hypot(Math.hypot(a.Erho.re, a.Erho.im), Math.hypot(a.Ez.re, a.Ez.im));
      assert.ok(rel(b.Erho, a.Erho, s) < 1e-12 && rel(b.Ez, a.Ez, s) < 1e-12, `${r},${z}`);
      assert.ok(rel(b.Hphi, a.Hphi) < 1e-12);
    }
  });
  it("identical-medium limit: no reflected field, transmitted field equals the direct field", () => {
    const pr = { ...base, eps1: 2.25, eps2: { re: 2.25, im: 0 } };
    const r = vedField(pr, 1.3, 0.7);
    const dd = vedDirect(pr, 1.3, 0.7);
    // R = (ε2 k_z1 − ε1 k_z2)/(…) vanishes to rounding (k_z1 and k_z2 are evaluated by different formulas)
    assert.ok(Math.hypot(r.Ez.re, r.Ez.im, r.Erho.re, r.Erho.im) < 1e-12 * Math.hypot(dd.Ez.re, dd.Ez.im, dd.Erho.re, dd.Erho.im));
    for (const [rho, z] of [[0.4, -0.3], [3, -1.1]]) {
      const t = vedField(pr, rho, z);
      const d = vedDirect(pr, rho, z);
      assert.ok(rel(t.Ez, d.Ez) < 1e-12 && rel(t.Erho, d.Erho) < 1e-12 && rel(t.Hphi, d.Hphi) < 1e-12);
    }
  });
  it("PEC limit: fixed-moment power converges to the closed form as |ε2| → ∞ (error ∝ |ε2|^−½)", () => {
    for (const h of [0.1, 0.5, 2]) {
      const e8 = Math.abs(vedPower({ ...base, h, eps2: { re: 1, im: -1e8 } }).ratio - pecPowerRatio(K1 * h, "vertical"));
      const e12 = Math.abs(vedPower({ ...base, h, eps2: { re: 1, im: -1e12 } }).ratio - pecPowerRatio(K1 * h, "vertical"));
      assert.ok(e12 < 1e-4 && e12 < e8 / 30, `h=${h}: ${e8} → ${e12}`);
    }
  });
  it("boundary conditions at z = 0: independently integrated reflected and transmitted spectra give continuous E_ρ, H_φ and D_z", () => {
    for (const eps2 of [{ re: 4, im: -1 }, { re: 4, im: 0 }, { re: 1.000195, im: -0.0531 }, { re: 80, im: -300 }]) {
      const pr = { ...base, eps2 };
      for (const rho of [0.05, 0.6, 2.5, 7]) {
        const d = vedDirect(pr, rho, 0);
        const r = vedField(pr, rho, 0);
        const t = vedField(pr, rho, -1e-12);
        const up = { Erho: { re: d.Erho.re + r.Erho.re, im: d.Erho.im + r.Erho.im }, Ez: { re: d.Ez.re + r.Ez.re, im: d.Ez.im + r.Ez.im }, Hphi: { re: d.Hphi.re + r.Hphi.re, im: d.Hphi.im + r.Hphi.im } };
        const es = Math.hypot(up.Erho.re, up.Erho.im, up.Ez.re, up.Ez.im);
        assert.ok(rel(t.Erho, up.Erho, es) < 1e-10, `E_ρ ${eps2.re} ρ=${rho}`);
        assert.ok(rel(t.Hphi, up.Hphi) < 1e-10, `H_φ ${eps2.re} ρ=${rho}`);
        const D2 = { re: eps2.re * t.Ez.re - eps2.im * t.Ez.im, im: eps2.re * t.Ez.im + eps2.im * t.Ez.re };
        assert.ok(rel(D2, { re: up.Ez.re, im: up.Ez.im }, Math.max(es, Math.hypot(D2.re, D2.im))) < 1e-10, `D_z ${eps2.re} ρ=${rho}`);
      }
    }
  });
  it("quasi-static limit: the Sommerfeld reflected field approaches the K-image near field as k·h → 0 (and only then)", () => {
    const errs: number[] = [];
    for (const f of [1e7, 1e6, 1e5]) {
      const pr = { ...base, freqHz: f, eps2: { re: 4, im: -1 } };
      const d: Dipole = { x: 0, y: 0, z: pr.h, ux: 0, uy: 0, uz: 1, pAmp: pr.p, phase: 0, dark: false };
      const qs = quasiStaticImage(d, { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 } }, 1, pr.eps2, f, 1.5);
      const rho = 0.4;
      const z = 0.8;
      const ref = staticField([qs.image], { x: rho, y: 0, z }, { re: 1, im: 0 }).E;
      const s = vedField(pr, rho, z);
      const e = Math.hypot(s.Ez.re - ref.zr, s.Ez.im - ref.zi, s.Erho.re - ref.xr, s.Erho.im - ref.xi) / Math.hypot(ref.zr, ref.zi, ref.xr, ref.xi);
      errs.push(e);
      assert.equal(qs.valid, f <= 1e6);
    }
    assert.ok(errs[2] < 1e-5, `quasi-static agreement at 100 kHz: ${errs[2]}`);
    assert.ok(errs[0] / errs[1] > 50 && errs[1] / errs[2] > 50, `error falls ∝ (k h)²: ${errs}`);
  });
  it("quasi-static image satisfies the static interface conditions (tangential E, normal D) by construction", () => {
    const d = dip(0.2, -0.1, 0.6, [0.6, 0.3, 0.8]);
    const plane = { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 } };
    const eps2 = { re: 5, im: -2 };
    const qs = quasiStaticImage(d, plane, 1, eps2, 1e3, 2);
    for (const [x, y] of [[0.5, 0.2], [-1, 0.7], [2, -1.5]]) {
      const up = staticField([d, qs.image], { x, y, z: 0 }, { re: 1, im: 0 }).E;
      const dn = staticField([qs.transmitted], { x, y, z: 0 }, eps2).E;
      const sc = Math.hypot(up.xr, up.xi, up.yr, up.yi, up.zr, up.zi);
      assert.ok(Math.hypot(up.xr - dn.xr, up.xi - dn.xi, up.yr - dn.yr, up.yi - dn.yi) < 1e-12 * sc);
      const Dz2 = { re: eps2.re * dn.zr - eps2.im * dn.zi, im: eps2.re * dn.zi + eps2.im * dn.zr };
      assert.ok(Math.hypot(up.zr - Dz2.re, up.zi - Dz2.im) < 1e-12 * sc);
    }
    assert.ok(Math.abs(imageDipole(d, plane, { re: 1, im: 0 }).uz - d.uz) < 1e-15);
  });
  it("energy closure: Poynting flux through a closed surface in the source medium equals the fixed-moment power drawn at the source", () => {
    for (const eps2 of [{ re: 4, im: -1 }, { re: 4, im: 0 }, { re: 1.000195, im: -0.0531 }]) for (const Rs of [1.2, 3]) {
      const c = vedSurfaceClosure({ ...base, eps2 }, Rs, 40, 64);
      assert.ok(Math.abs(c.residual) < 1e-10, `${eps2.re}−${-eps2.im}j Rs=${Rs}: ${c.residual}`);
    }
  });
});
