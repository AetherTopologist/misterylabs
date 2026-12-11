/**
 * CC-R2-C1 analytical benchmark matrix for the homogeneous-medium dipole kernel (immersed.ts).
 * Independent references: (i) the unmodified vacuum kernel fields.ts, (ii) an independently coded vector
 * potential differentiated numerically, (iii) closed-form flux and absorption, (iv) Maxwell curl residuals.
 * No benchmark implies that any real atmospheric plasma is generated.
 */
import assert from "node:assert/strict";
import { createEngine } from "./engine";
import { C, EPS0, MU0, fieldAt, radiatedPower, type Dipole, type Vec } from "./fields";
import { drude, ituDryRefractivity, nuFromMobility, N_MU_HUMID_1P5, KB } from "./medium";
import { qDecompose, frameOf, rotP, DELTA, type Axes } from "./harmonics";
import {
  ALL_TERMS,
  IMMERSED_BANNER,
  analyticFlux,
  analyticShellAbsorption,
  fieldInMedium,
  immersedSampler,
  poyntingAvg,
  powerNormalization,
  shellAbsorption,
  sphereFlux,
  wave,
  type CV,
  type HomogeneousMedium,
} from "./immersed";

const F = 1e8;
const W = 2 * Math.PI * F;
const med = (id: string, re: number, im: number): HomogeneousMedium => ({ id, label: id, epsR: { re, im }, muR: 1, provenance: "test" });
const VAC = med("vacuum", 1, 0);
const LOSSLESS = med("lossless ε=4", 4, 0);
const WEAK = med("weak 2.25−0.01j", 2.25, -0.01);
const STRONG = med("strong 4−4j", 4, -4);
const NEG = med("collisionless ε=−3", -3, 0);
const N0 = 101325 / (KB * 288.15);
const dry = drude(1e15, nuFromMobility(N0), W, ituDryRefractivity(101325, 288.15).epsBg).eps!;
const DRUDE = med("provisional dry-air Drude n_e=1e15", dry.re, dry.im);
const hum = drude(1e15, nuFromMobility(N0, N_MU_HUMID_1P5), W, 1).eps!;
const HUMID = med("provisional humid-air Drude n_e=1e15", hum.re, hum.im);
const ALL = [VAC, LOSSLESS, WEAK, STRONG, NEG, DRUDE, HUMID];

const dip = (x: number, y: number, z: number, ux: number, uy: number, uz: number, pAmp = 1e-8, phase = 0): Dipole => {
  const L = Math.hypot(ux, uy, uz);
  return { x, y, z, ux: ux / L, uy: uy / L, uz: uz / L, pAmp, phase, dark: false };
};
const D1 = dip(0.3, -0.2, 0.1, 0.2, 0.9, -0.3, 2e-8, 0.7);
const D2 = dip(-5, 3, 1, 1, 0, 0.4, 1e-8, -1.9);
const PTS: Vec[] = [
  { x: 6, y: 1, z: -2 },
  { x: -3, y: 9, z: 4 },
  { x: 12, y: -7, z: 3 },
  { x: 2, y: 2, z: 30 },
];
const n2 = (v: CV) => v.xr ** 2 + v.xi ** 2 + v.yr ** 2 + v.yi ** 2 + v.zr ** 2 + v.zi ** 2;
const sub = (a: CV, b: CV): CV => ({ xr: a.xr - b.xr, xi: a.xi - b.xi, yr: a.yr - b.yr, yi: a.yi - b.yi, zr: a.zr - b.zr, zi: a.zi - b.zi });
const scl = (a: CV, s: number): CV => ({ xr: a.xr * s, xi: a.xi * s, yr: a.yr * s, yi: a.yi * s, zr: a.zr * s, zi: a.zi * s });
const relErr = (a: CV, b: CV) => Math.sqrt(n2(sub(a, b)) / Math.max(n2(b), 1e-300));
const fromAcc = (f: ReturnType<typeof fieldAt>) => ({
  E: { xr: f.exR, xi: f.exI, yr: f.eyR, yi: f.eyI, zr: f.ezR, zi: f.ezI },
  H: { xr: f.hxR, xi: f.hxI, yr: f.hyR, yi: f.hyI, zr: f.hzR, zi: f.hzI },
});

// ---- independent reference: Ã = μ0 jω p̃ e^{−jkr}/(4πr) coded from scratch, curls by 4th-order central differences
type C1 = { re: number; im: number };
const cm = (a: C1, b: C1): C1 => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const cd = (a: C1, b: C1): C1 => {
  const d = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};
function potentialA(d: Dipole, k: C1, p: Vec): [C1, C1, C1] {
  const r = Math.hypot(p.x - d.x, p.y - d.y, p.z - d.z);
  const e = { re: Math.exp(k.im * r) * Math.cos(k.re * r), im: -Math.exp(k.im * r) * Math.sin(k.re * r) };
  const s = cm({ re: 0, im: (MU0 * W * d.pAmp) / (4 * Math.PI * r) }, cm(e, { re: Math.cos(d.phase), im: Math.sin(d.phase) }));
  return [cm(s, { re: d.ux, im: 0 }), cm(s, { re: d.uy, im: 0 }), cm(s, { re: d.uz, im: 0 })];
}
function curl(fn: (p: Vec) => [C1, C1, C1], p: Vec, h: number): [C1, C1, C1] {
  const der = (comp: number, axis: "x" | "y" | "z"): C1 => {
    const at = (s: number) => fn({ ...p, [axis]: p[axis] + s * h })[comp];
    const a = at(-2), b = at(-1), c = at(1), e = at(2);
    return { re: (a.re - 8 * b.re + 8 * c.re - e.re) / (12 * h), im: (a.im - 8 * b.im + 8 * c.im - e.im) / (12 * h) };
  };
  const s = (u: C1, v: C1): C1 => ({ re: u.re - v.re, im: u.im - v.im });
  return [s(der(2, "y"), der(1, "z")), s(der(0, "z"), der(2, "x")), s(der(1, "x"), der(0, "y"))];
}
const cvOf = (v: [C1, C1, C1]): CV => ({ xr: v[0].re, xi: v[0].im, yr: v[1].re, yi: v[1].im, zr: v[2].re, zi: v[2].im });

describe("CC-R2-C1 propagation constants, branch and passivity", () => {
  it("Im k ≤ 0, Re k ≥ 0, Re η ≥ 0 on passive media; η = ωμ/k; active and magnetic media refused", () => {
    for (const m of ALL) {
      const w = wave(F, m);
      assert.ok(w.ok, m.id);
      assert.ok(w.k.im <= 0 && w.k.re >= 0, `${m.id} k=${JSON.stringify(w.k)}`);
      assert.ok(w.eta.re >= -1e-12, `${m.id} η=${JSON.stringify(w.eta)}`);
      const kEta = cm(w.k, w.eta);
      assert.ok(Math.abs(kEta.re - W * MU0) / (W * MU0) < 1e-12 && Math.abs(kEta.im) / (W * MU0) < 1e-12);
      // k² = ω² μ ε
      const k2 = cm(w.k, w.k);
      const ref = { re: (W / C) ** 2 * m.epsR.re, im: (W / C) ** 2 * m.epsR.im };
      assert.ok(Math.hypot(k2.re - ref.re, k2.im - ref.im) / Math.hypot(ref.re, ref.im) < 1e-12);
    }
    const n = wave(F, NEG);
    assert.equal(n.k.re, 0, "lossless ε<0: purely evanescent");
    assert.equal(n.eta.re, 0, "lossless ε<0: purely reactive impedance");
    assert.equal(wave(F, med("gain", 2, 0.1)).ok, false);
    assert.equal(wave(F, { ...VAC, muR: -1 }).ok, false);
  });
});

describe("CC-R2-C1 field benchmarks", () => {
  it("vacuum identity: ε_r = 1 reproduces fields.ts to 1e-9 (floor set by μ0ε0c² − 1 ≈ 4.7e-10 in the repo constants)", () => {
    for (const p of PTS) {
      const a = fieldInMedium([D1, D2], p, F, VAC);
      const b = fromAcc(fieldAt([D1, D2], p, F));
      assert.ok(relErr(a.E, b.E) < 1e-9 && relErr(a.H, b.H) < 1e-12, `${relErr(a.E, b.E)} ${relErr(a.H, b.H)}`);
    }
  });

  it("lossless dielectric: E(ε_r; f) = E_vac(n f)/ε_r and H(ε_r; f) = H_vac(n f)/n (exact scaling via fields.ts; 1e-9 constants floor)", () => {
    for (const er of [4, 1.000544, 81]) {
      const m = med("l", er, 0);
      const n = Math.sqrt(er);
      for (const p of PTS) {
        const a = fieldInMedium([D1, D2], p, F, m);
        const b = fromAcc(fieldAt([D1, D2], p, n * F));
        assert.ok(relErr(a.E, scl(b.E, 1 / er)) < 1e-9, `E ε=${er} ${relErr(a.E, scl(b.E, 1 / er))}`);
        assert.ok(relErr(a.H, scl(b.H, 1 / n)) < 1e-11, `H ε=${er}`);
      }
    }
  });

  it("independent vector-potential reference (H = ∇×A/μ, E = ∇×H/(jωε)) in every medium (≤ 1e-6)", () => {
    for (const m of ALL) {
      const w = wave(F, m);
      for (const p of PTS.slice(0, 3)) {
        const h = 2e-3;
        const Href = (q: Vec) => curl((x) => potentialA(D1, w.k, x), q, h).map((c) => ({ re: c.re / MU0, im: c.im / MU0 })) as [C1, C1, C1];
        const H = cvOf(Href(p));
        const jwe = { re: 0, im: W * EPS0 } as C1;
        const epsC = cm(jwe, { re: m.epsR.re, im: m.epsR.im });
        const E = cvOf(curl(Href, p, 0.02).map((c) => cd(c, epsC)) as [C1, C1, C1]);
        const got = fieldInMedium([D1], p, F, m);
        // skip points where the field has decayed below double-precision usefulness
        if (Math.sqrt(n2(got.E)) < 1e-200) continue;
        assert.ok(relErr(got.H, H) < 1e-6, `${m.id} H ${relErr(got.H, H)}`);
        assert.ok(relErr(got.E, E) < 1e-5, `${m.id} E ${relErr(got.E, E)}`);
      }
    }
  });

  it("Maxwell curl consistency: ∇×Ẽ = −jωμH̃ and ∇×H̃ = jωεẼ outside the source (≤ 1e-6)", () => {
    for (const m of ALL) {
      const as3 = (v: CV): [C1, C1, C1] => [{ re: v.xr, im: v.xi }, { re: v.yr, im: v.yi }, { re: v.zr, im: v.zi }];
      for (const p of PTS.slice(0, 2)) {
        const f = fieldInMedium([D1, D2], p, F, m);
        const cE = cvOf(curl((q) => as3(fieldInMedium([D1, D2], q, F, m).E), p, 0.01));
        const cH = cvOf(curl((q) => as3(fieldInMedium([D1, D2], q, F, m).H), p, 0.01));
        const mjwmuH = { xr: W * MU0 * f.H.xi, xi: -W * MU0 * f.H.xr, yr: W * MU0 * f.H.yi, yi: -W * MU0 * f.H.yr, zr: W * MU0 * f.H.zi, zi: -W * MU0 * f.H.zr };
        const jwe = cm({ re: 0, im: W * EPS0 }, m.epsR);
        const e3 = as3(f.E).map((c) => cm(jwe, c)) as [C1, C1, C1];
        assert.ok(relErr(cE, mjwmuH) < 1e-6, `${m.id} Faraday ${relErr(cE, mjwmuH)}`);
        assert.ok(relErr(cH, cvOf(e3)) < 1e-6, `${m.id} Ampère ${relErr(cH, cvOf(e3))}`);
      }
    }
  });

  it("near-, induction- and radiation-field terms sum to the total", () => {
    for (const m of [WEAK, DRUDE]) {
      const p = PTS[0];
      const tot = fieldInMedium([D1], p, F, m);
      let E = scl(tot.E, 0);
      let H = scl(tot.H, 0);
      for (const t of ALL_TERMS) {
        const part = fieldInMedium([D1], p, F, m, { terms: [t] });
        E = sub(E, scl(part.E, -1));
        H = sub(H, scl(part.H, -1));
      }
      assert.ok(relErr(E, tot.E) < 1e-13 && relErr(H, tot.H) < 1e-13);
    }
  });

  it("near-field limit |k|r ≪ 1: electrostatic dipole screened by ε, Biot–Savart H (rel ≤ 3|k|r)", () => {
    const d = dip(0, 0, 0, 0, 0, 1, 1e-8, 0);
    for (const m of [VAC, LOSSLESS, STRONG, NEG, DRUDE]) {
      const k = Math.hypot(wave(F, m).k.re, wave(F, m).k.im);
      const r = 1e-4 / k;
      const p = { x: r * 0.6, y: 0, z: r * 0.8 };
      const f = fieldInMedium([d], p, F, m, { exclusion: 0 });
      const ct = 0.8;
      const eps = { re: 4 * Math.PI * EPS0 * m.epsR.re * r ** 3, im: 4 * Math.PI * EPS0 * m.epsR.im * r ** 3 };
      // (3n(n·p) − p): n = (0.6, 0, 0.8), p = ẑ·1e-8
      const v = [3 * 0.6 * ct * 1e-8, 0, (3 * ct * ct - 1) * 1e-8];
      const Es: CV = { xr: cd({ re: v[0], im: 0 }, eps).re, xi: cd({ re: v[0], im: 0 }, eps).im, yr: 0, yi: 0, zr: cd({ re: v[2], im: 0 }, eps).re, zi: cd({ re: v[2], im: 0 }, eps).im };
      // H = jω (p × n)/(4π r²): p × n = ẑ × (0.6,0,0.8) = (0, 0.6, 0)
      const Hs: CV = { xr: 0, xi: 0, yr: 0, yi: (W * 1e-8 * 0.6) / (4 * Math.PI * r * r), zr: 0, zi: 0 };
      assert.ok(relErr(f.E, Es) < 3e-4, `${m.id} E ${relErr(f.E, Es)}`);
      assert.ok(relErr(f.H, Hs) < 3e-4, `${m.id} H ${relErr(f.H, Hs)}`);
    }
  });

  it("far-field limit (lossless, kr ≫ 1): Ẽ = η H̃ × n̂ up to the O(2 cot θ/kr) radial term", () => {
    const d = dip(0, 0, 0, 0, 0.6, 0.8, 1e-8, 0.3);
    for (const m of [VAC, LOSSLESS, WEAK]) {
      const w = wave(F, m);
      const r = 2e3 / w.k.re;
      const n = { x: 0.48, y: 0.6, z: 0.64 };
      const f = fieldInMedium([d], { x: r * n.x, y: r * n.y, z: r * n.z }, F, m);
      const H = f.H;
      const hxn: [C1, C1, C1] = [
        { re: H.yr * n.z - H.zr * n.y, im: H.yi * n.z - H.zi * n.y },
        { re: H.zr * n.x - H.xr * n.z, im: H.zi * n.x - H.xi * n.z },
        { re: H.xr * n.y - H.yr * n.x, im: H.xi * n.y - H.yi * n.x },
      ];
      const ref = cvOf(hxn.map((c) => cm(w.eta, c)) as [C1, C1, C1]);
      const ct = Math.abs(n.y * 0.6 + n.z * 0.8);
      const bound = (2 * ct) / Math.sqrt(1 - ct * ct) / (w.k.re * r);
      assert.ok(relErr(f.E, ref) < 1.01 * bound + 1e-9, `${m.id} ${relErr(f.E, ref)} vs ${bound}`);
    }
  });

  it("rotational covariance: R applied to sources and point gives R Ẽ, R H̃ (1e-12)", () => {
    const ax = { x: 0.3, y: -0.5, z: 0.81 };
    const L = Math.hypot(ax.x, ax.y, ax.z);
    const k = { x: ax.x / L, y: ax.y / L, z: ax.z / L };
    const ang = 1.234;
    const o = { x: 0, y: 0, z: 0 };
    const R = (v: Vec) => rotP(v, o, k, ang);
    const RD = (d: Dipole): Dipole => {
      const pos = R(d);
      const u = R({ x: d.ux, y: d.uy, z: d.uz });
      return { ...d, x: pos.x, y: pos.y, z: pos.z, ux: u.x, uy: u.y, uz: u.z };
    };
    const RC = (v: CV): CV => {
      const a = R({ x: v.xr, y: v.yr, z: v.zr });
      const b = R({ x: v.xi, y: v.yi, z: v.zi });
      return { xr: a.x, xi: b.x, yr: a.y, yi: b.y, zr: a.z, zi: b.z };
    };
    for (const m of [WEAK, NEG, DRUDE]) {
      for (const p of PTS) {
        const a = fieldInMedium([D1, D2], p, F, m);
        const b = fieldInMedium([RD(D1), RD(D2)], R(p), F, m);
        assert.ok(relErr(b.E, RC(a.E)) < 1e-12 && relErr(b.H, RC(a.H)) < 1e-12);
      }
    }
  });

  it("linear superposition and homogeneity in p̃ (1e-13)", () => {
    for (const m of [STRONG, HUMID]) {
      const p = PTS[1];
      const ab = fieldInMedium([D1, D2], p, F, m);
      const a = fieldInMedium([D1], p, F, m);
      const b = fieldInMedium([D2], p, F, m);
      assert.ok(relErr(ab.E, sub(a.E, scl(b.E, -1))) < 1e-13);
      const a3 = fieldInMedium([{ ...D1, pAmp: 3 * D1.pAmp }], p, F, m);
      assert.ok(relErr(a3.E, scl(a.E, 3)) < 1e-13);
    }
  });
});

describe("CC-R2-C1 energy accounting", () => {
  const d = dip(0, 0, 0, 0, 0, 1, 1e-8, 0);
  const S = { center: { x: 0, y: 0, z: 0 } };
  it("closed-form flux: vacuum equals radiatedPower at every r; lossless media conserve flux; ε<0 lossless carries none", () => {
    for (const r of [0.05, 1, 10, 300]) assert.ok(Math.abs(analyticFlux(1e-8, F, VAC, r)! / radiatedPower(1e-8, W) - 1) < 2e-9);
    for (const r of [0.05, 3, 40]) assert.ok(Math.abs(analyticFlux(1e-8, F, LOSSLESS, r)! / analyticFlux(1e-8, F, LOSSLESS, 1)! - 1) < 1e-10);
    for (const r of [0.05, 3, 40]) assert.ok(Math.abs(analyticFlux(1e-8, F, NEG, r)!) < 1e-30);
    // lossless dielectric: P = n · P_vac(ω) for fixed impressed p̃ (radiation resistance scales with n)
    assert.ok(Math.abs(analyticFlux(1e-8, F, LOSSLESS, 5)! / (2 * radiatedPower(1e-8, W)) - 1) < 2e-9);
  });

  it("sphere quadrature reproduces the closed-form flux (single dipole, GL 24 × 32: 1e-12)", () => {
    for (const m of [VAC, WEAK, STRONG, DRUDE]) {
      for (const r of [5, 20]) {
        const q = sphereFlux([d], S, r, F, m, 24, 32).P;
        const a = analyticFlux(1e-8, F, m, r)!;
        assert.ok(Math.abs(q - a) <= 1e-12 * Math.abs(a) + 1e-300, `${m.id} r=${r} ${q} vs ${a}`);
      }
    }
  });

  it("Poynting closure P(r1) − P(r2) = ∫ p_abs dV: 3D shell quadrature, 1D closed-form radial integral and flux agree", () => {
    for (const m of [WEAK, STRONG, DRUDE, HUMID]) {
      const r1 = 5;
      const r2 = 25;
      const dP = analyticFlux(1e-8, F, m, r1)! - analyticFlux(1e-8, F, m, r2)!;
      const radial = analyticShellAbsorption(1e-8, F, m, r1, r2);
      const vol = shellAbsorption([d], S, r1, r2, F, m, 24, 12, 12, 8).P;
      assert.ok(Math.abs(radial - dP) / Math.abs(dP) < 1e-9, `${m.id} radial ${radial} vs ${dP}`);
      assert.ok(Math.abs(vol - dP) / Math.abs(dP) < 1e-6, `${m.id} 3D ${vol} vs ${dP}`);
    }
  });

  it("multi-source closure (engine geometry at 10 MHz, interference included): shell enclosing all sources closes; single-source powers do not add", () => {
    const e = createEngine();
    for (let i = 0; i < 120; i++) e.step(1 / 60);
    const src = e.sources().filter((x) => !x.dark && x.pAmp > 0);
    const R0 = e.formation().radius;
    const c = e.formation().origin;
    const S2 = { center: c };
    const m = med("absorbing test", 1.0, -0.02);
    const r1 = R0 + 10;
    const r2 = R0 + 30;
    const f = 1e7; // λ = 30 m keeps the angular structure resolvable in a unit test; 100 MHz convergence is in the archive
    const P1 = sphereFlux(src, S2, r1, f, m, 96, 144).P;
    const P2 = sphereFlux(src, S2, r2, f, m, 96, 144).P;
    const A = shellAbsorption(src, S2, r1, r2, f, m, 4, 8, 96, 144).P;
    assert.ok(Math.abs(P1 - P2 - A) / Math.abs(A) < 1e-7, `${P1 - P2} vs ${A}`);
    const sumSingle = src.reduce((s, x) => s + sphereFlux([x], S2, r1, f, m, 96, 144).P, 0);
    assert.ok(Math.abs(sumSingle - P1) / Math.abs(P1) > 1e-3, "interference: single-source powers are not additive");
  });

  it("source model B investigation: |p| for fixed outward power depends on r_ref in a lossy medium and is undefined for lossless ε<0", () => {
    const a = powerNormalization(1, F, STRONG, 5)!;
    const b = powerNormalization(1, F, STRONG, 10)!;
    assert.ok(b / a > 1.5);
    assert.equal(powerNormalization(1, F, NEG, 5), null);
    const v = powerNormalization(1, F, VAC, 5)!;
    assert.ok(Math.abs(v - powerNormalization(1, F, VAC, 50)!) / v < 1e-10, "vacuum: radius-independent");
  });
});

describe("CC-R2-C1 TRIAD source geometry", () => {
  it("engine delivered moments: the immersed kernel reproduces fields.ts in vacuum on the live fixture", () => {
    const e = createEngine();
    for (let i = 0; i < 120; i++) e.step(1 / 60);
    const src = e.sources();
    const form = e.formation();
    const p = { x: form.origin.x + form.e1.x * form.radius * 0.7, y: form.origin.y + form.e1.y * form.radius * 0.7 + 0.3, z: form.origin.z + form.e1.z * form.radius * 0.7 + 0.2 };
    const a = fieldInMedium(src, p, e.params.freqHz, VAC);
    const b = fromAcc(fieldAt(src, p, e.params.freqHz));
    assert.ok(relErr(a.E, b.E) < 1e-9 && relErr(a.H, b.H) < 1e-12);
  });

  it("isotropic homogeneous media commute with rotations: an exactly C3-covariant fixture keeps a pure q class in every medium", () => {
    const axes: Axes = { origin: { x: 0, y: 0, z: 0 }, e1: { x: 1, y: 0, z: 0 }, e2: { x: 0, y: 1, z: 0 }, n: { x: 0, y: 0, z: 1 } };
    const R0 = 48;
    for (const [phases, q] of [[[0, 120, 240], 1], [[0, 240, 120], -1], [[0, 0, 0], 0]] as const) {
      // normal polarization (û = n̂) is C3-covariant; source k sits at angle 120°·k with phase φ_k
      const ring = [0, 1, 2].map((k) => dip(R0 * Math.cos((2 * Math.PI * k) / 3), R0 * Math.sin((2 * Math.PI * k) / 3), 0, 0, 0, 1, 1e-8, (phases[k] * Math.PI) / 180));
      for (const m of ALL) {
        const d = qDecompose(immersedSampler(ring, F, m), axes, R0, ring);
        if (!d.B.evaluated) continue; // e.g. field decayed below the zero floor
        assert.equal(d.B.dominant, q, `${m.id} phases ${phases}`);
        assert.ok(d.B.weights[String(q) as "0"] > 1 - 1e-9, `${m.id} weight ${d.B.weights[String(q) as "0"]}`);
      }
    }
    void frameOf;
    void DELTA;
    void poyntingAvg;
  });
});

describe("CC-R2-C1 architecture and isolation", () => {
  it("rides: flagship preserved; The Immersed Field is a supporting experiment; The Molecular Choir is future conceptual and data-dependent", async () => {
    const { RIDE_DOMAINS } = await import("./domains");
    const ids = RIDE_DOMAINS.map((r) => r.id);
    for (const id of ["parting-the-continuum", "three-clocks", "broken-triangle", "harmonic-cathedral", "silent-null", "schwinger-threshold", "destination", "parting-the-waters", "temporal-crystal"]) assert.ok(ids.includes(id as never), id);
    assert.equal(RIDE_DOMAINS.find((r) => r.id === "parting-the-continuum")!.role, "flagship");
    const imm = RIDE_DOMAINS.find((r) => r.id === "immersed-field")!;
    assert.equal(imm.role, "supporting experiment");
    assert.ok(!imm.reads.includes("L-S") && !imm.reads.includes("L-T"));
    assert.match(imm.mustLabel, /INFINITE HOMOGENEOUS MEDIUM/);
    const choir = RIDE_DOMAINS.find((r) => r.id === "molecular-choir")!;
    assert.equal(choir.role, "future conceptual");
    assert.match(choir.dependsOn!, /cross-section/);
  });

  it("isolation: immersed.ts imports only fields.ts and medium.ts; the engine and the default kernel do not import it", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const dir = resolve(process.cwd(), "src/instruments/triad/sim");
    const imports = (f: string) => [...readFileSync(resolve(dir, f), "utf8").matchAll(/from "([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(imports("immersed.ts").sort(), ["./fields.ts", "./medium.ts"]);
    for (const f of imports("immersedCompare.ts")) assert.ok(["./fields.ts", "./harmonics.ts", "./medium.ts", "./immersed.ts"].includes(f), f);
    for (const f of ["engine.ts", "fields.ts", "topology.ts", "symmetry.ts", "harmonics.ts", "medium.ts"]) assert.ok(!/immersed/.test(readFileSync(resolve(dir, f), "utf8")), `${f} must not reference the immersed kernel`);
  });

  it("banner text is exported verbatim", () => {
    assert.deepEqual([...IMMERSED_BANNER], ["INFINITE HOMOGENEOUS MEDIUM.", "NO FINITE BUBBLE OR INTERFACE.", "NO MATERIAL MOTION COMPUTED."]);
  });
});
