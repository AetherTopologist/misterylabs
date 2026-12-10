/**
 * CC-R2-A Medium Gate qualification: benchmarks B1–B15 (CC-R2-D0 §6) plus the R2-A coverage list.
 * Tolerances: analytic identities 1e-12 relative unless stated; literature constants are not pass/fail.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { engineSourceState } from "./bureau";
import { DOMAINS, HYPOTHESIS_SOURCE_TERMS, RIDE_DOMAINS } from "./domains";
import { createEngine } from "./engine";
import { C, EPS0, R_MIN, radiatedPower, solveDipoleMoment, type Dipole } from "./fields";
import { buildLedger } from "./ledger";
import {
  K_PER_EV,
  KB,
  MEDIUM_HALO,
  MEDIUM_PRESETS,
  PA_PER_TORR,
  REQUIRES,
  TD,
  alphaWeak,
  cabs,
  criticalDensity,
  csqrtPrincipal,
  drude,
  evaluateMedium,
  isaTroposphere,
  ituDryRefractivity,
  magnetizedRLP,
  mediumPreset,
  mediumSamplePoint,
  nuFromMobility,
  nuPatentProvisional,
  plasmaOmega,
  propagation,
  resolveGas,
  skinDepth,
  sqrtPassive,
  tensorProjection,
  withElectronDensity,
  type Cx,
  type MediumSpec,
  type SourceState,
} from "./medium";
import { EXCLUSION_HALO } from "./topology";
import { DEFAULT_PARAMS } from "./types";

const W100 = 2 * Math.PI * 1e8;
const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-300);
const close = (a: number, b: number, tol: number, msg = "") => assert.ok(rel(a, b) <= tol, `${msg} ${a} vs ${b} (rel ${rel(a, b)})`);

function warmEngine() {
  const e = createEngine();
  for (let i = 0; i < 120; i++) e.step(1 / 60);
  return e;
}

/** A single unit-orientation dipole at the origin and a sample on its equator at distance r. */
function fixture(freqHz: number, r: number, pAmp = 1e-8): { src: SourceState; sample: { label: string; p: { x: number; y: number; z: number }; origin: { x: number; y: number; z: number } } } {
  const d: Dipole = { x: 0, y: 0, z: 0, ux: 0, uy: 1, uz: 0, pAmp, phase: 0, dark: false };
  return {
    src: { kind: "commanded-fixture", freqHz, eRef: 100, rRef: 30, orbitRadius: 48, dipoles: [d], tasMs: 0, energy: null },
    sample: { label: `equator ${r} m`, p: { x: r, y: 0, z: 0 }, origin: { x: 0, y: 0, z: 0 } },
  };
}

function spec(over: Partial<MediumSpec>): MediumSpec {
  return { ...mediumPreset("vacuum"), id: "test", label: "test", ...over };
}

function plasma(ne: number, nu: number, over: Partial<MediumSpec> = {}): MediumSpec {
  return spec({ ionization: "B", electrons: { ne, neProvenance: "USER_PRESCRIBED", Te: 300, collision: "prescribed", nu }, ...over });
}

describe("CC-R2-A Medium Gate benchmarks", () => {
  it("B1 vacuum: ε = 1 exactly, α = 0, p_abs = 0, no NaN", () => {
    const { src, sample } = fixture(1e8, 30);
    const r = evaluateMedium(mediumPreset("vacuum"), src, sample);
    assert.equal(r.refused, null);
    assert.deepEqual(r.raw.eps, { re: 1, im: 0 });
    assert.equal(r.raw.alpha, 0);
    assert.equal(r.raw.pAbs, 0);
    for (const x of [...r.field, ...r.medium, ...r.response, ...r.lengths, ...r.times]) assert.ok(x.value === null || Number.isFinite(x.value), x.key);
    assert.equal(r.validity.field, "ADEQUATE");
  });

  it("B2 dry air at sea level: N, ε_bg − 1, α = 0, response nonzero", () => {
    const { src, sample } = fixture(1e8, 30);
    const r = evaluateMedium(mediumPreset("dry-air-sl"), src, sample);
    close(r.raw.N!, 2.547e25, 1e-3, "N");
    const epsBg = r.medium.find((x) => x.key === "epsBg")!;
    close(epsBg.value! - 1, 5.457e-4, 1e-3, "ε_bg − 1");
    assert.equal(epsBg.provenance, "LITERATURE");
    assert.equal(r.raw.alpha, 0);
    assert.ok(r.raw.eps!.re > 1, "neutral response is not zero");
    assert.equal(r.raw.ne, 0);
    assert.match(r.response.find((x) => x.key === "pAbs")!.note!, /Neutral absorption not modelled/);
  });

  it("B3 collisionless below critical density", () => {
    const d = drude(1e12, 0, W100);
    close(d.eps!.re, 0.99194, 1e-5);
    assert.ok(d.eps!.im <= 0);
    assert.equal(propagation(d.eps!, W100, d.sigma!.re).alpha, 0);
    close(d.omegaP / W100, 0.0898, 1e-3);
    close(criticalDensity(W100), 1.24e14, 2e-3);
  });

  it("B4 collisionless above critical density is evanescent, not absorbing", () => {
    const { src, sample } = fixture(1e8, 30);
    const r = evaluateMedium(plasma(1e15, 0), src, sample);
    close(r.raw.eps!.re, -7.0616, 1e-4);
    assert.equal(r.raw.sigma!.re, 0);
    close(r.raw.alpha!, 5.569, 1e-3);
    assert.equal(r.raw.pAbs, 0);
    assert.match(r.response.find((x) => x.key === "alpha")!.note!, /evanescent/);
    // exact evanescent formula
    close(r.raw.alpha!, (W100 / C) * Math.sqrt(-r.raw.eps!.re), 1e-12);
  });

  it("B5 collisional n_e = 1e15, ν = 1e12 at 100 MHz still transmits (n_c is not an opacity threshold)", () => {
    const d = drude(1e15, 1e12, W100);
    close(d.eps!.re, 0.9999968174, 1e-9);
    close(d.eps!.im, -5.065275e-3, 1e-6);
    const p = propagation(d.eps!, W100, d.sigma!.re);
    close(p.LE!, 188.4, 1e-3);
    assert.ok(1e15 / criticalDensity(W100) > 8);
  });

  it("B6 n_e = 1e17: exact 1/α = 1.940 m and the good-conductor δ is refused", () => {
    const d = drude(1e17, 1e12, W100);
    close(propagation(d.eps!, W100, d.sigma!.re).LE!, 1.940, 1e-3);
    const s = skinDepth(d, 1e12, W100);
    assert.equal(s.valid, false);
    assert.equal(s.value, null);
  });

  it("B7 n_e = 1e19: δ valid at 100 MHz and 10 kHz", () => {
    const d = drude(1e19, 1e12, W100);
    close(propagation(d.eps!, W100, d.sigma!.re).LE!, 0.0957, 1e-3);
    close(skinDepth(d, 1e12, W100).value!, 0.0948, 1e-3);
    const w = 2 * Math.PI * 1e4;
    const d2 = drude(1e19, 1e12, w);
    const le = propagation(d2.eps!, w, d2.sigma!.re).LE!;
    close(le, 9.481, 1e-3);
    close(le, skinDepth(d2, 1e12, w).value!, 1e-5);
  });

  it("B8 passivity (fuzzed) and p_abs for B5 at 100 V/m", () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 4000; i++) {
      const ne = Math.pow(10, rnd() * 26) * (rnd() < 0.05 ? 0 : 1);
      const nu = rnd() < 0.1 ? 0 : Math.pow(10, rnd() * 16);
      const w = Math.pow(10, 1 + rnd() * 11);
      const epsBg = 1 + rnd() * 1e-3;
      const d = drude(ne, nu, w, epsBg);
      assert.ok(d.eps!.im <= 0 && d.sigma!.re >= 0, `passive ${ne} ${nu} ${w}`);
      assert.ok(Number.isFinite(d.eps!.re) && Number.isFinite(d.eps!.im));
      const p = propagation(d.eps!, w, d.sigma!.re);
      assert.ok(p.alpha >= 0 && p.k.im <= 0 && p.beta >= 0);
    }
    const d = drude(1e15, 1e12, W100);
    close(0.5 * d.sigma!.re * 100 * 100, 0.1409, 1e-3);
  });

  it("B9 magnetization: R/L from closed form equal the independent 3×3 solve; e_R is electron-resonant", () => {
    const w = 2 * Math.PI * 1e6;
    const r = magnetizedRLP(1e10, 1e3, w, 50e-6);
    close(r.R.re, 3.017, 1e-3);
    close(r.L.re, 0.664, 1e-3);
    close(r.omegaCe / (2 * Math.PI), 1.3996e6, 1e-4);
    const s = Math.SQRT1_2;
    const eR: [Cx, Cx, Cx] = [{ re: s, im: 0 }, { re: 0, im: -s }, { re: 0, im: 0 }];
    const eL: [Cx, Cx, Cx] = [{ re: s, im: 0 }, { re: 0, im: s }, { re: 0, im: 0 }];
    const ez: [Cx, Cx, Cx] = [{ re: 0, im: 0 }, { re: 0, im: 0 }, { re: 1, im: 0 }];
    const B = { x: 0, y: 0, z: 50e-6 };
    const tR = tensorProjection(1e10, 1e3, w, B, eR);
    const tL = tensorProjection(1e10, 1e3, w, B, eL);
    const tP = tensorProjection(1e10, 1e3, w, B, ez);
    close(tR.re, r.R.re, 1e-12);
    close(tR.im, r.R.im, 1e-9);
    close(tL.re, r.L.re, 1e-12);
    close(tP.re, r.P.re, 1e-12);
    // At ω = |Ω_ce| the e_R projection is resonant; e_L is not.
    const atRes = tensorProjection(1e10, 1e3, r.omegaCe, B, eR);
    const lAtRes = tensorProjection(1e10, 1e3, r.omegaCe, B, eL);
    assert.ok(Math.abs(atRes.im) > 1e3 && Math.abs(lAtRes.im) < 1);
    // e_R = (x̂ − jŷ)/√2 under e^{+jωt}: Re(e_R e^{jωt}) = (cos ωt, sin ωt)/√2 → +φ about ẑ = electron gyration sense (Ω_e = −eB/m, v̇ = −e v×B/m rotates +φ for B ∥ +ẑ).
    const t = 0.1;
    const ang = Math.atan2(Math.sin(t), Math.cos(t));
    assert.ok(ang > 0);
    // ionosphere-like at 1 MHz: scalar model outside its domain; at sea level ν: no warning
    const { src, sample } = fixture(1e6, 30);
    const iono = evaluateMedium(mediumPreset("ionosphere-like"), src, sample);
    assert.equal(iono.validity.constitutive, "OUTSIDE MODEL DOMAIN");
    const air = evaluateMedium(withElectronDensity(mediumPreset("ionized-air-sl"), 1e12), src, sample);
    const mag = air.descriptors.find((x) => x.key === "mag")!.value!;
    assert.ok(mag < 1e-3, `sea-level magnetization ${mag}`);
    assert.ok(!air.validity.constitutiveNotes.some((n) => /magnetized/i.test(n)));
  });

  it("B10 edge cases: n = 0 → ε_bg exactly; ω = 0 → ε not defined with σ_DC; ν = 0 has no division by zero", () => {
    assert.deepEqual(drude(0, 1e12, W100, 1.0005).eps, { re: 1.0005, im: 0 });
    const z = drude(1e15, 1e12, 0);
    assert.equal(z.eps, null);
    close(z.sigmaDC!, (1e15 * 1.602176634e-19 ** 2) / (9.1093837015e-31 * 1e12), 1e-12);
    const c = drude(1e15, 0, W100);
    assert.ok(Number.isFinite(c.eps!.re) && c.sigmaDC === null);
    const { src, sample } = fixture(0, 30);
    const r = evaluateMedium(plasma(1e15, 1e12), { ...src, dipoles: [] }, sample);
    assert.equal(r.raw.eps, null);
    assert.equal(r.validity.constitutive, "OUTSIDE MODEL DOMAIN");
    assert.match(r.response.find((x) => x.key === "epsRe")!.note!, /not defined/);
  });

  it("B11 units: f vs ω, ωp, Torr, eV, Td", () => {
    const a = drude(1e15, 1e6, 2 * Math.PI * 1e8).eps!;
    const b = drude(1e15, 1e6, 1e8).eps!;
    assert.ok(rel(b.re - 1, a.re - 1) > 1 && rel(b.im, a.im) > 1, "passing f where ω is meant changes the result");
    close(plasmaOmega(1e18), 56.41 * 1e9, 1e-4);
    close(plasmaOmega(1e18) / (2 * Math.PI), 8.979e9, 1e-4);
    close(PA_PER_TORR, 133.322, 1e-5);
    close(K_PER_EV, 11604.518, 1e-7);
    assert.equal(TD, 1e-21);
    // [ωp²] = s⁻²: n[m⁻³] e²[C²] / (ε0[C² s² kg⁻¹ m⁻³] m[kg]) → s⁻²; checked by scaling n by 4 → ωp × 2
    close(plasmaOmega(4e16) / plasmaOmega(1e16), 2, 1e-12);
  });

  it("B12 gas consistency and ISA", () => {
    const bad = resolveGas({ T: 288.15, p: 101325, N: 1.05 * (101325 / (KB * 288.15)) });
    assert.ok(!("refused" in bad) && bad.warnings.length === 1);
    const ok = resolveGas({ T: 288.15, p: 101325 });
    assert.ok(!("refused" in ok));
    if (!("refused" in ok)) {
      close(ok.N, 101325 / (KB * 288.15), 1e-15);
      const back = resolveGas({ N: ok.N, p: 101325 });
      assert.ok(!("refused" in back) && Math.abs(back.T - 288.15) < 1e-9);
    }
    const isa = isaTroposphere(10668);
    close(isa.T, 218.81, 1e-4);
    close(isa.p, 23842, 1e-4);
    const g = resolveGas(isa);
    assert.ok(!("refused" in g));
    if (!("refused" in g)) close(g.N, 7.892e24, 1e-3);
    assert.ok("refused" in resolveGas({ T: -1, p: 1 }));
    assert.ok("refused" in resolveGas({ T: 300 }));
  });

  it("B13 independent attenuation checks", () => {
    const d5 = drude(1e15, 1e12, W100);
    close(propagation(d5.eps!, W100, d5.sigma!.re).alpha, alphaWeak(1e15, 1e12, W100), 1e-3);
  });

  it("B14 TRIAD operating point: delivered ratio equals the analytic budget scale", () => {
    const e = warmEngine();
    const p = e.params;
    const cmd = solveDipoleMoment(p.eRef, p.freqHz, p.rRef);
    const budget = (p.massKg * p.specificWh * 3600) / p.durationS;
    const draw = (3 * radiatedPower(cmd, 2 * Math.PI * p.freqHz)) / p.efficiency;
    const expect = Math.sqrt(budget / draw);
    const src = engineSourceState(e.sources(), e);
    const form = e.formation();
    const r = evaluateMedium(mediumPreset("vacuum"), src, mediumSamplePoint("ring", form, form.radius, src.dipoles));
    close(r.raw.ratio!, expect, 1e-9, "ratio");
    close(r.raw.ratio!, 0.5147, 1e-3, "ratio ≈ 0.515");
    close(r.raw.deliveredMoment, e.snapshot().pAmp, 1e-12);
    assert.equal(r.sourceKind, "engine-delivered");
    assert.equal(r.field.find((x) => x.key === "pDel")!.provenance, "ENGINE");
  });

  it("B15 no write-back and no forbidden imports", () => {
    const e = warmEngine();
    const before = { snap: JSON.stringify(e.snapshot()), params: JSON.stringify(e.params), src: JSON.stringify(e.sources()) };
    const dips = e.sources();
    const src = engineSourceState(dips, e);
    const frozen = JSON.stringify(src);
    const form = e.formation();
    for (const preset of MEDIUM_PRESETS) {
      for (const s of ["ring", "halo", "outside"] as const) {
        const rep = evaluateMedium(preset, src, mediumSamplePoint(s, form, form.radius, dips));
        buildLedger(src, rep);
      }
    }
    assert.equal(JSON.stringify(src), frozen, "source state not mutated");
    assert.equal(JSON.stringify(e.snapshot()), before.snap);
    assert.equal(JSON.stringify(e.params), before.params);
    assert.equal(JSON.stringify(e.sources()), before.src);
    // CC-R2-B: collisions.ts and phys.ts are pure (no engine/store); they join the allowed set.
    for (const f of ["medium.ts", "ledger.ts", "domains.ts", "collisions.ts", "phys.ts"]) {
      const text = readFileSync(resolve(process.cwd(), "src/instruments/triad/sim", f), "utf8");
      const imports = [...text.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]);
      for (const i of imports) assert.ok(["./fields.ts", "./medium.ts", "./collisions.ts", "./phys.ts"].includes(i), `${f} imports ${i}`);
    }
  });
});

describe("CC-R2-A coverage", () => {
  it("commanded vs delivered amplitude: the engine state is distinguished from the R1B commanded fixture", () => {
    const e = warmEngine();
    const src = engineSourceState(e.sources(), e);
    const form = e.formation();
    const s = mediumSamplePoint("outside", form, form.radius, src.dipoles);
    const del = evaluateMedium(mediumPreset("vacuum"), src, s);
    const cmd = solveDipoleMoment(e.params.eRef, e.params.freqHz, e.params.rRef);
    const fixture = { ...src, kind: "commanded-fixture" as const, energy: null, dipoles: src.dipoles.map((d) => ({ ...d, pAmp: cmd })) };
    const fx = evaluateMedium(mediumPreset("vacuum"), fixture, s);
    close(fx.raw.ratio!, 1, 1e-12);
    close(Math.sqrt(del.raw.eSq!) / Math.sqrt(fx.raw.eSq!), del.raw.ratio!, 1e-9, "field scales with the delivered ratio");
    assert.match(fx.field.find((x) => x.key === "pDel")!.source!, /NOT an engine operating point/);
    assert.equal(buildLedger(fixture, fx).terms.find((t) => t.key === "eChem")!.status, "NOT_EVALUABLE");
  });

  it("peak vs RMS and amplitude vs intensity attenuation", () => {
    const { src, sample } = fixture(1e8, 30);
    const r = evaluateMedium(plasma(1e15, 1e12), src, sample);
    close(r.raw.eRms!, Math.sqrt(r.raw.eSq!) / Math.SQRT2, 1e-12);
    close(r.raw.pAbs!, r.raw.sigma!.re * r.raw.eRms! ** 2, 1e-12, "½ Re σ |Ẽ|² = Re σ E_rms²");
    const LE = r.lengths.find((x) => x.key === "LE")!.value!;
    const LI = r.lengths.find((x) => x.key === "LI")!.value!;
    close(LI, LE / 2, 1e-12);
  });

  it("complex square-root branch: Im k ≤ 0 everywhere, precise for tiny loss", () => {
    for (const z of [
      { re: 2, im: -1 },
      { re: -2, im: -1 },
      { re: -7, im: 0 },
      { re: -7, im: -0 },
      { re: 1, im: -1e-20 },
      { re: -1e-30, im: -1e-30 },
      { re: 0, im: 0 },
    ]) {
      const s = sqrtPassive(z);
      assert.ok(s.im <= 0, `branch ${JSON.stringify(z)}`);
      const sq = { re: s.re * s.re - s.im * s.im, im: 2 * s.re * s.im };
      assert.ok(cabs({ re: sq.re - z.re, im: sq.im - z.im }) <= 1e-14 * Math.max(1, cabs(z)));
    }
    close(sqrtPassive({ re: -7, im: 0 }).im, -Math.sqrt(7), 1e-15);
    close(-sqrtPassive({ re: 1, im: -2e-20 }).im, 1e-20, 1e-12);
    assert.ok(csqrtPrincipal({ re: -4, im: 0 }).im === 2);
  });

  it("weakly ionized collisional air is described by coexisting descriptors, not one switch", () => {
    const { src, sample } = fixture(1e8, 30);
    const r = evaluateMedium(mediumPreset("ionized-air-sl"), src, sample);
    assert.match(r.description, /weakly ionized/);
    assert.match(r.description, /resistive/);
    assert.match(r.description, /plasma oscillations survive collisions: no/);
    assert.match(r.description, /λ_D ≪ L: yes/);
    assert.doesNotMatch(r.description, /\bis a plasma\b|\bopaque\b|\bbreakdown\b/i);
    // the collisionless reference passes the damping criterion with the same machinery
    const lab = evaluateMedium(mediumPreset("collisionless-lab"), src, sample);
    assert.match(lab.description, /plasma oscillations survive collisions: yes/);
  });

  it("mobility-derived ν is the default; the patent scaling is provisional and labelled", () => {
    const N = 101325 / (KB * 288.15);
    close(nuFromMobility(N), 9.53e10, 2e-3);
    close(nuPatentProvisional(101325), 3.8e12, 1e-9);
    const { src, sample } = fixture(1e8, 30);
    const r = evaluateMedium(mediumPreset("ionized-air-sl"), src, sample);
    assert.equal(r.medium.find((x) => x.key === "nu")!.provenance, "LITERATURE");
    close(r.lengths.find((x) => x.key === "LE")!.value!, 17.96, 1e-3, "D0 correction: 1/α at 1e15 with thermal ν");
    const pat = mediumPreset("ionized-air-sl");
    const rp = evaluateMedium({ ...pat, electrons: { ...pat.electrons!, collision: "patent-provisional" } }, src, sample);
    assert.equal(rp.medium.find((x) => x.key === "nu")!.provenance, "ILLUSTRATIVE");
    assert.ok(rp.warnings.some((w) => /provisional/.test(w)));
  });

  it("an invalid prescribed-field case is labelled REQUIRES SELF-CONSISTENT FIELD SOLUTION", () => {
    const { src, sample } = fixture(1e8, 96);
    const r = evaluateMedium(withElectronDensity(mediumPreset("ionized-air-sl"), 1e17), src, sample);
    assert.equal(r.validity.field, REQUIRES);
    assert.match(r.validity.statement, /NOT a valid prescribed input/);
    assert.notEqual(r.validity.constitutive, "OUTSIDE MODEL DOMAIN", "constitutive calculation itself is evaluable");
  });

  it("neutral-air phase accumulation over 96 m: adequate at 100 MHz, marginal at 1 GHz", () => {
    const a = fixture(1e8, 96);
    const r1 = evaluateMedium(mediumPreset("dry-air-sl"), a.src, a.sample);
    const ph1 = r1.validity.factors.find((f) => f.key === "phase")!;
    const nm1 = ituDryRefractivity(101325, 288.15).nMinus1;
    close(ph1.value!, nm1 * (W100 / C) * 96, 1e-9);
    close(ph1.value!, 0.0549, 2e-3);
    assert.equal(ph1.level, "adequate");
    const b = fixture(1e9, 96);
    const r2 = evaluateMedium(mediumPreset("dry-air-sl"), b.src, b.sample);
    assert.equal(r2.validity.factors.find((f) => f.key === "phase")!.level, "marginal");
    assert.equal(r2.validity.field, "MARGINAL");
  });

  it("zero density with a background differs from vacuum", () => {
    const { src, sample } = fixture(1e8, 30);
    const r = evaluateMedium(withElectronDensity(mediumPreset("ionized-air-sl"), 0), src, sample);
    assert.equal(r.raw.eps!.re, ituDryRefractivity(101325, 288.15).epsBg);
    assert.equal(r.raw.eps!.im, 0);
    assert.equal(r.response.find((x) => x.key === "EeffN")!.value, null);
  });

  it("missing ledger terms are null with a status, never zero; no closure is claimed", () => {
    const e = warmEngine();
    const src = engineSourceState(e.sources(), e);
    const form = e.formation();
    const rep = evaluateMedium(mediumPreset("ionized-air-sl"), src, mediumSamplePoint("outside", form, form.radius, src.dipoles));
    const L = buildLedger(src, rep);
    assert.equal(L.closure, "NOT CLAIMED");
    for (const t of [...L.terms, ...L.residuals]) {
      if (t.status === "COMPUTED" || t.status === "ESTIMATED") assert.ok(t.value !== null);
      else assert.equal(t.value, null, t.key);
    }
    for (const r of L.residuals) assert.equal(r.status, "NOT_EVALUABLE");
    assert.equal(L.terms.find((t) => t.key === "ionE")!.status, "UNIMPLEMENTED");
    assert.equal(L.terms.find((t) => t.key === "pAbsLocal")!.status, "ESTIMATED");
    close(L.terms.find((t) => t.key === "pRad")!.value!, L.terms.find((t) => t.key === "pRadKernel")!.value!, 1e-9, "engine P_rad = Σ kernel P_rad");
    close(L.terms.find((t) => t.key === "pc")!.value!, e.snapshot().pRad / C, 1e-12);
  });

  it("independent of the optical-hypothesis namespace", () => {
    assert.equal(DEFAULT_PARAMS.constitutive, "vacuum");
    const e = warmEngine();
    const form = e.formation();
    const run = () => {
      const src = engineSourceState(e.sources(), e);
      return JSON.stringify(evaluateMedium(mediumPreset("ionized-air-sl"), src, mediumSamplePoint("ring", form, form.radius, src.dipoles)));
    };
    const a = run();
    e.setParams({ ...e.params, constitutive: "e2", dnAlpha: 0.3, rayMode: !e.params.rayMode, plasmaCosmetic: !e.params.plasmaCosmetic });
    const b = run();
    e.setParams({ ...e.params, constitutive: "energy" });
    const c = run();
    assert.equal(b, a);
    assert.equal(c, a);
  });

  it("refuses classes C/D and inadmissible inputs; excluded samples evaluate no local quantity", () => {
    const { src, sample } = fixture(1e8, 30);
    assert.match(evaluateMedium(spec({ ionization: "C" }), src, sample).refused!, /NOT IMPLEMENTED/);
    assert.match(evaluateMedium(spec({ ionization: "D" }), src, sample).refused!, /NOT IMPLEMENTED/);
    assert.ok(evaluateMedium(plasma(-1, 1e9), src, sample).refused);
    assert.ok(evaluateMedium(spec({ electrons: { ne: 1e15, neProvenance: "USER_PRESCRIBED", collision: "prescribed", nu: 1e9 } }), src, sample).refused, "class A with n_e");
    const near = fixture(1e8, 5);
    const r = evaluateMedium(mediumPreset("ionized-air-sl"), near.src, near.sample);
    assert.equal(r.raw.excluded, true);
    assert.equal(r.raw.pAbs, null);
    assert.ok(r.warnings.some((w) => /halo/.test(w)));
    assert.equal(MEDIUM_HALO, EXCLUSION_HALO);
    assert.ok(MEDIUM_HALO > R_MIN);
  });

  it("prescribed n_e is never presented as a TRIAD output", () => {
    const { src, sample } = fixture(1e8, 30);
    const r = evaluateMedium(withElectronDensity(mediumPreset("ionized-air-sl"), 3e14), src, sample);
    const ne = r.medium.find((x) => x.key === "ne")!;
    assert.equal(ne.provenance, "USER_PRESCRIBED");
    assert.match(ne.meaning, /Never an output of the TRIAD field/);
    assert.notEqual(ne.provenance, "ENGINE");
    assert.notEqual(ne.provenance, "ANALYTIC_DERIVED");
  });

  it("ε_bg from ITU-R dry term and neutral contribution matches ε − 1 at zero density", () => {
    const x = ituDryRefractivity(101325, 288.15);
    close(x.nMinus1, 2.7287e-4, 1e-4);
    close(x.epsBg, (1 + x.nMinus1) ** 2, 1e-15);
    assert.ok(EPS0 > 0);
  });

  it("domain architecture: seven domains plus X and H; L-S and L-T are conceptual with no modules", () => {
    assert.deepEqual(
      DOMAINS.map((d) => d.id),
      ["L-G", "L-Φ", "L-F", "L-M", "L-B", "L-S", "L-T", "X", "H"],
    );
    for (const id of ["L-S", "L-T"]) {
      const d = DOMAINS.find((x) => x.id === id)!;
      assert.equal(d.status, "conceptual");
      assert.equal(d.modules.length, 0);
    }
    assert.ok(HYPOTHESIS_SOURCE_TERMS.every((h) => h.status === "NOT IMPLEMENTED"));
    for (const r of RIDE_DOMAINS.filter((x) => x.reads.includes("L-S") || x.reads.includes("L-T"))) {
      assert.ok(!r.reads.includes("L-F") && !r.reads.includes("L-M"), `${r.id} must not share L-F/L-M`);
    }
  });
});
