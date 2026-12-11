/**
 * CC-R2-B qualification: collision averaging, energy-loss bounds, LXCat parsing, validity completeness.
 * Analytic cross sections only (no LXCat data are bundled). Tolerances are stated per check.
 */
import assert from "node:assert/strict";
import {
  AMU,
  MOLAR_MASS,
  constantNuTable,
  constantSigmaTable,
  deltaElasticMin,
  eedfAverages,
  gasHeatingTimePerK,
  heatingUpper,
  impliedConstantSigma,
  interp,
  meanSpeed,
  parseLxcat,
  tauEnergyUpper,
  validateMixture,
  w5Status,
  BOUND_LABEL,
  heatingUpperOmegaFree,
  type CrossSectionTable,
  type Mixture,
} from "./collisions";
import { INSUFFICIENT, KB, ME, N_MU_DRY_AIR, QE, REQUIRES, drude, evaluateMedium, mediumPreset, nuFromMobility, withElectronDensity, type MediumSpec, type SourceState } from "./medium";
import type { Dipole } from "./fields";

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);
const close = (a: number, b: number, tol: number, msg = "") => assert.ok(rel(a, b) <= tol, `${msg} ${a} vs ${b} (rel ${rel(a, b)})`);
const N0 = 101325 / (KB * 288.15);
const W100 = 2 * Math.PI * 1e8;

function fixture(freqHz: number, r: number): { src: SourceState; sample: { label: string; p: { x: number; y: number; z: number }; origin: { x: number; y: number; z: number } } } {
  const d: Dipole = { x: 0, y: 0, z: 0, ux: 0, uy: 1, uz: 0, pAmp: 1e-8, phase: 0, dark: false };
  return {
    src: { kind: "commanded-fixture", freqHz, eRef: 100, rRef: 30, orbitRadius: 48, dipoles: [d], tasMs: 0, energy: null },
    sample: { label: `equator ${r} m`, p: { x: r, y: 0, z: 0 }, origin: { x: 0, y: 0, z: 0 } },
  };
}

describe("CC-R2-B collision averaging", () => {
  it("constant ν: rate, DC and AC averages all equal Drude for any declared T_e", () => {
    const nu0 = 9.53e10;
    const m: Mixture = { components: [{ x: 1, table: constantNuTable(nu0, N0) }] };
    for (const Te of [294, 3000, 30000]) {
      const a = eedfAverages(m, N0, { cls: "prescribed-Te-maxwellian", TeK: Te }, W100);
      close(a.nuRate!, nu0, 1e-5, "rate");
      close(a.nuDC!, nu0, 1e-5, "DC");
      const k = { re: nu0 / (nu0 ** 2 + W100 ** 2), im: -W100 / (nu0 ** 2 + W100 ** 2) };
      close(a.kAC!.re, k.re, 1e-5, "AC re");
      close(a.kAC!.im, k.im, 1e-5, "AC im");
      close(a.mean!, (1.5 * KB * Te) / QE, 1e-6, "mean energy 3/2 kT");
      assert.ok(a.outside < 1e-3);
      assert.ok(a.notes.some((n) => /not a solved/.test(n)));
    }
  });

  it("constant σ (hard sphere): ν_DC/⟨ν⟩ = 3π/8 and ⟨ν⟩ = Nσ⟨v⟩", () => {
    const sigma = 3e-20;
    const a = eedfAverages({ components: [{ x: 1, table: constantSigmaTable(sigma) }] }, N0, { cls: "thermal-maxwellian", TeK: 294 });
    close(a.nuRate!, N0 * sigma * meanSpeed(294), 1e-9);
    close(a.nuDC! / a.nuRate!, (3 * Math.PI) / 8, 1e-9);
  });

  it("mobility inversion round-trips: implied constant σ reproduces ν = eN/(m Nμ)", () => {
    const s = impliedConstantSigma(N_MU_DRY_AIR, 294);
    const a = eedfAverages({ components: [{ x: 1, table: constantSigmaTable(s) }] }, N0, { cls: "thermal-maxwellian", TeK: 294 });
    close(a.nuDC!, nuFromMobility(N0), 1e-9);
    close(s, 2.98e-20, 2e-3, "implied σ (model-dependent)");
  });

  it("mixtures are validated: elastic + effective is refused (double counting), fractions must sum to 1", () => {
    const el = { ...constantSigmaTable(1e-20), kind: "elastic" as const };
    const ef = constantSigmaTable(1e-20);
    assert.ok(validateMixture({ components: [{ x: 0.5, table: el }, { x: 0.5, table: ef }] }).some((e) => /double-count/.test(e)));
    assert.ok(validateMixture({ components: [{ x: 0.7, table: ef }] }).some((e) => /sum/.test(e)));
    const vib = { ...ef, kind: "vibrational" as const };
    assert.ok(validateMixture({ components: [{ x: 1, table: vib }] }).length > 0);
    const r = eedfAverages({ components: [{ x: 0.5, table: el }, { x: 0.5, table: ef }] }, N0, { cls: "thermal-maxwellian", TeK: 294 });
    assert.equal(r.nuRate, null);
  });

  it("no extrapolation: electrons outside the table range withhold the averages", () => {
    const short = { ...constantSigmaTable(1e-20, 0.1, 50) }; // starts above thermal energies
    const a = eedfAverages({ components: [{ x: 1, table: short }] }, N0, { cls: "thermal-maxwellian", TeK: 294 });
    assert.equal(a.nuRate, null);
    assert.ok(a.outside > 0.5);
    assert.equal(interp(short, 0.05), null);
  });

  it("unsolved non-equilibrium EEDF returns no average", () => {
    const a = eedfAverages({ components: [{ x: 1, table: constantSigmaTable(1e-20) }] }, N0, { cls: "unsolved-nonequilibrium", reason: "TRIAD does not solve the Boltzmann equation." });
    assert.equal(a.nuRate, null);
    assert.equal(a.nuDC, null);
  });

  it("external EEDF: a tabulated Maxwellian reproduces the analytic average", () => {
    const kT = (KB * 294) / QE;
    const e: number[] = [];
    const f: number[] = [];
    for (let i = 0; i <= 3000; i++) {
      const x = (i / 3000) * 40 * kT;
      e.push(x);
      f.push((2 / Math.sqrt(Math.PI)) * Math.pow(kT, -1.5) * Math.exp(-x / kT));
    }
    const m: Mixture = { components: [{ x: 1, table: constantSigmaTable(3e-20) }] };
    const ext = eedfAverages(m, N0, { cls: "external", e, f, source: "synthetic tabulated Maxwellian (test)" });
    const ana = eedfAverages(m, N0, { cls: "thermal-maxwellian", TeK: 294 });
    close(ext.nuRate!, ana.nuRate!, 1e-3);
    close(ext.nuDC!, ana.nuDC!, 1e-2);
  });
});

describe("CC-R2-B energy-loss and relaxation bounds", () => {
  it("elastic recoil lower bound on δ uses the heaviest constituent", () => {
    const d = deltaElasticMin(["N2", "O2", "Ar", "CO2"]);
    assert.equal(d.species, "CO2");
    close(d.delta, (2 * ME) / (MOLAR_MASS.CO2 * AMU), 1e-12);
    close((2 * ME) / (MOLAR_MASS.N2 * AMU), 3.92e-5, 2e-3);
  });

  it("τ_ε upper bound, W5 and heating bound are monotone and dimensionally right", () => {
    const nu = nuFromMobility(N0);
    const d = deltaElasticMin(["N2", "O2", "Ar", "CO2"]).delta;
    const tau = tauEnergyUpper(nu, d)!;
    close(tau, 1 / (d * nu), 1e-12);
    assert.equal(w5Status(W100, tau).status, "undetermined (bound insufficient)");
    assert.equal(w5Status(2 * Math.PI * 1e3, tau).status, "instantaneous (quasi-static heating)");
    const h1 = heatingUpper(60, nu, W100, d)!;
    const h2 = heatingUpper(120, nu, W100, d)!;
    close(h2 / h1, 4, 1e-12, "∝ E²");
    // closed form: e²E²/(m δ (ω²+ν²)) / (1.5 k)
    close(h1, (QE * QE * 3600) / (ME * d * (W100 ** 2 + nu ** 2)) / (1.5 * KB), 1e-12);
    assert.equal(heatingUpper(60, 0, W100, d), null);
    close(gasHeatingTimePerK(N0, 1)!, 3.5 * KB * N0, 1e-12);
    assert.equal(gasHeatingTimePerK(N0, 0), null);
  });

  it("Medium Gate shows the bounds; attachment, recombination, ionization stay UNAVAILABLE", () => {
    const { src, sample } = fixture(1e8, 30);
    const r = evaluateMedium(mediumPreset("ionized-air-sl"), src, sample);
    const dTe = r.response.find((x) => x.key === "dTe")!;
    assert.ok(dTe.value !== null && dTe.value > 0);
    const teps = r.times.find((x) => x.key === "teps")!;
    assert.ok(teps.value !== null);
    assert.match(teps.meaning, /UPPER bound/);
    for (const k of ["ta", "trec", "tion"]) {
      const t = r.times.find((x) => x.key === k)!;
      assert.equal(t.value, null);
      assert.equal(t.provenance, "UNAVAILABLE");
    }
    assert.ok(r.times.find((x) => x.key === "tm")!.value! < teps.value!, "τ_m and τ_ε are distinct and ordered");
    assert.ok(r.validity.constitutiveNotes.some((n) => /^W4/.test(n)));
    assert.ok(r.validity.constitutiveNotes.some((n) => /^W5/.test(n)));
  });
});

describe("CC-R2-B mobility provenance", () => {
  it("mobility-derived ν is PROVISIONAL, cites the primary source, and flags temperature extrapolation", () => {
    const { src, sample } = fixture(1e8, 30);
    const sl = evaluateMedium(mediumPreset("ionized-air-sl"), src, sample);
    const nu = sl.medium.find((x) => x.key === "nu")!;
    assert.equal(nu.status, "PROVISIONAL");
    assert.match(nu.source!, /Milloy, Reid & Crompton.*10\.1071\/PH750231/);
    assert.match(nu.source!, /5\.6× lower|lowers μ 5\.6×/);
    assert.doesNotMatch(nu.source!, /humidity raises/);
    assert.ok(!sl.warnings.some((w) => /extrapolation/.test(w)), "288 K is within 10 K of 294 K");
    const fl = mediumPreset("dry-air-fl350");
    const flB: MediumSpec = { ...fl, ionization: "B", electrons: { ne: 1e12, neProvenance: "USER_PRESCRIBED", collision: "mobility-thermal" } };
    const r = evaluateMedium(flB, src, sample);
    assert.ok(r.warnings.some((w) => /extrapolation uncertainty is not quantified/.test(w)));
  });
});

describe("CC-R2-B validity completeness", () => {
  it("vacuum and declared air are COMPLETE; not-applicable factors do not count as missing", () => {
    const { src, sample } = fixture(1e8, 30);
    const v = evaluateMedium(mediumPreset("vacuum"), src, sample);
    assert.equal(v.validity.completeness, "COMPLETE");
    assert.equal(v.validity.field, "ADEQUATE");
    assert.equal(v.validity.factors.find((f) => f.key === "mag")!.level, "not applicable");
    const a = evaluateMedium(mediumPreset("dry-air-sl"), src, sample);
    assert.equal(a.validity.completeness, "COMPLETE");
    assert.equal(a.validity.mediumFieldNeed, "NOT INDICATED");
    assert.deepEqual(a.validity.scopeOmissions, ["Boundary / material (L-B)", "Field back-reaction"]);
  });

  it("an unevaluated factor yields INSUFFICIENT INFORMATION, never ADEQUATE", () => {
    const { src, sample } = fixture(1e8, 30);
    const lab = evaluateMedium(mediumPreset("collisionless-lab"), src, sample); // no B₀, no region declared
    assert.equal(lab.validity.completeness, INSUFFICIENT);
    assert.equal(lab.validity.field, INSUFFICIENT);
    assert.equal(lab.validity.mediumFieldNeed, "UNDETERMINED");
    assert.ok(lab.validity.missing.length >= 2);
    assert.match(lab.validity.statement, /INSUFFICIENT INFORMATION/);
    // a weak electron population with no region declared: evaluated factors adequate, yet not ADEQUATE overall
    const weak: MediumSpec = { ...mediumPreset("vacuum"), ionization: "B", electrons: { ne: 1e6, neProvenance: "USER_PRESCRIBED", Te: 300, collision: "prescribed", nu: 1e9 } };
    const w = evaluateMedium(weak, src, sample);
    assert.equal(w.validity.adequacy, "ADEQUATE");
    assert.equal(w.validity.field, INSUFFICIENT);
  });

  it("REQUIRES is reported even when the assessment is incomplete (a failure is already established)", () => {
    const { src, sample } = fixture(1e8, 96);
    const strong: MediumSpec = { ...mediumPreset("vacuum"), ionization: "B", electrons: { ne: 1e17, neProvenance: "USER_PRESCRIBED", Te: 300, collision: "prescribed", nu: 1e12 } };
    const r = evaluateMedium(strong, src, sample);
    assert.equal(r.validity.completeness, INSUFFICIENT);
    assert.equal(r.validity.field, REQUIRES);
    assert.equal(r.validity.mediumFieldNeed, "INDICATED");
    assert.notEqual(r.validity.constitutive, "OUTSIDE MODEL DOMAIN");
    assert.ok(drude(1e17, 1e12, W100).eps!.im < 0);
  });

  it("a declared region smaller than the path is marginal", () => {
    const { src, sample } = fixture(1e8, 96);
    const r = evaluateMedium({ ...withElectronDensity(mediumPreset("ionized-air-sl"), 1e10), regionM: 20 }, src, sample);
    assert.equal(r.validity.factors.find((f) => f.key === "inhom")!.level, "marginal");
  });
});

describe("CC-R2-B LXCat text parser (synthetic file, not LXCat data)", () => {
  it("parses blocks, kinds and rows; classifies rotational/vibrational excitation", () => {
    const text = [
      "SYNTHETIC TEST FILE — numbers are placeholders, not physical data",
      "EFFECTIVE",
      "X2",
      " 1.0e-5",
      "SPECIES: e / X2",
      "PROCESS: E + X2 -> E + X2, Effective",
      "COLUMNS: Energy (eV) | Cross section (m2)",
      "-----------------------------",
      " 0.0 1.0e-20",
      " 1.0 2.0e-20",
      "-----------------------------",
      "",
      "EXCITATION",
      "X2 -> X2(rot)",
      " 0.02",
      "PROCESS: E + X2 -> E + X2(rot), Excitation",
      "-----------------------------",
      " 0.02 0.0",
      " 1.0 1.0e-21",
      "-----------------------------",
    ].join("\n");
    const t = parseLxcat(text);
    assert.equal(t.length, 2);
    assert.equal(t[0].kind, "effective");
    assert.equal(t[0].species, "X2");
    assert.deepEqual(t[0].e, [0, 1]);
    assert.deepEqual(t[0].s, [1e-20, 2e-20]);
    assert.equal(t[1].kind, "rotational");
    assert.match(t[0].source, /Effective/);
  });
});

describe("CC-R2-C1 reconciliation: energy-relaxation average and conditional bounds", () => {
  const one = (t: CrossSectionTable): Mixture => ({ components: [{ x: 1, table: t }] });
  const mw = (TeK: number) => ({ cls: "prescribed-Te-maxwellian" as const, TeK });
  it("constant ν: ν_ε = ν_DC = ν (1e-5)", () => {
    const nu = nuFromMobility(N0);
    const a = eedfAverages(one(constantNuTable(nu, N0)), N0, mw(3000));
    close(a.nuEps!, nu, 1e-5);
    close(a.nuDC!, nu, 1e-5);
  });
  it("constant σ, Maxwellian: ν_ε/ν_DC = 32/(9π) exactly (closed form, 1e-6)", () => {
    const a = eedfAverages(one(constantSigmaTable(3e-20)), N0, mw(3000));
    close(a.nuEps! / a.nuDC!, 32 / (9 * Math.PI), 1e-6);
  });
  it("Maxwellian: ν_ε ≥ ν_DC for non-monotone σ_m(ε) (AM ≥ HM under the common weight ε^{3/2} f)", () => {
    const e: number[] = [];
    const sg: number[] = [];
    for (let i = 0; i <= 3000; i++) {
      const x = (i / 3000) * 40;
      e.push(x);
      sg.push(1e-20 * (0.2 + 3 * Math.exp(-(((x - 1.5) / 0.4) ** 2)) + 0.3 * Math.exp(-x / 0.05) + 0.02 * x)); // dip, resonance, rise: synthetic
    }
    for (const T of [294, 3000, 11604, 30000]) {
      const a = eedfAverages(one({ species: "synthetic", kind: "effective", e, s: sg, source: "synthetic test shape, not data" }), N0, mw(T));
      assert.ok(a.nuEps! >= a.nuDC! * (1 - 1e-9), `T=${T}: ν_ε ${a.nuEps} < ν_DC ${a.nuDC}`);
    }
  });
  it("non-Maxwellian EEDF breaks it: Druyvesteyn + constant σ gives ν_ε/ν_DC = 2√2/3 < 1 (closed form, 1e-4)", () => {
    const u = 0.5;
    const ee: number[] = [];
    const ff: number[] = [];
    for (let i = 0; i <= 20000; i++) {
      const x = (i / 20000) * 6;
      ee.push(x);
      ff.push(Math.exp(-((x / u) ** 2)));
    }
    let norm = 0;
    for (let i = 1; i < ee.length; i++) norm += 0.5 * (ff[i] * Math.sqrt(ee[i]) + ff[i - 1] * Math.sqrt(ee[i - 1])) * (ee[i] - ee[i - 1]);
    const a = eedfAverages(one(constantSigmaTable(3e-20)), N0, { cls: "external", e: ee, f: ff.map((v) => v / norm), source: "analytic Druyvesteyn test EEDF" });
    close(a.nuEps! / a.nuDC!, (2 * Math.SQRT2) / 3, 1e-4);
  });
  it("ω-free bound ≥ constant-ν bound; Medium Gate labels both as conditional", () => {
    const nu = nuFromMobility(N0);
    const d = deltaElasticMin(["N2", "O2", "Ar", "CO2"]).delta;
    assert.ok(heatingUpperOmegaFree(60, nu, d)! >= heatingUpper(60, nu, W100, d)!);
    const { src, sample } = fixture(1e8, 30);
    const r = evaluateMedium(mediumPreset("ionized-air-sl"), src, sample);
    assert.match(r.response.find((x) => x.key === "dTe")!.meaning, new RegExp(BOUND_LABEL));
    assert.match(r.times.find((x) => x.key === "teps")!.meaning, new RegExp(BOUND_LABEL));
    assert.ok(r.validity.constitutiveNotes.concat(r.warnings).some((n) => /^W4.*conditional|^W4 field heating not excluded: conditional/.test(n)));
    assert.ok(r.validity.constitutiveNotes.some((n) => /^W5 energy relaxation \(conditional/.test(n)));
  });
});
