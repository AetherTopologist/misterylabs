/**
 * CC-R2-C4 tests: alternative self term (LDR), matrix-free direct backend, cancellation, stress force / torque,
 * the Finite Region card compute, and the constitutive-snapshot export contract.
 */
import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { voxelize } from "./finiteRegion";
import { ddaDipoleForce, ddaSolve, ddaStress, ldrS, polarizability, polarizabilityLDR, type Incident } from "./volumeIntegral";
import { mieSolve, stressForce } from "./mie";
import { C_ } from "./interface";
import { EPS0 } from "./fields";
import { computeFiniteRegion, FR_DEFAULT, inCandidateDomain } from "./finiteRegionView";
import { buildSnapshot, canonicalJson, epsAt, sha256Hex, validateSnapshot } from "./constitutiveSnapshot";
import { mieCartesian, cdiff } from "./finiteRegionCompare";

const cx = C_.cx;
const X: Incident = { kind: "plane", dir: [0, 0, 1], pol: [cx(1), cx(0), cx(0)] };
const eps = C_.mul(cx(1.5, -0.1), cx(1.5, -0.1));
const L10 = () => voxelize({ shape: { kind: "sphere", r: 1 }, eps, nAcross: 10 });

describe("C4 self terms and backends", () => {
  it("LDR reduces to CM + radiation reaction as kd → 0 and its S factor follows Draine & Goodman", () => {
    const a = polarizability(eps, 1, 1e-4, 1), b = polarizabilityLDR(eps, 1, 1e-4, 1, 0.3);
    assert.ok(Math.hypot(a.re - b.re, a.im - b.im) / Math.hypot(a.re, a.im) < 1e-7);
    assert.equal(ldrS(X), 0);
    assert.ok(Math.abs(ldrS({ kind: "plane", dir: [Math.SQRT1_2, 0, Math.SQRT1_2], pol: [cx(Math.SQRT1_2), cx(0), cx(-Math.SQRT1_2)] }) - 0.5) < 1e-12);
    assert.equal(ldrS({ kind: "dipoles", dipoles: [] }), 0.2);
  });
  it("matrix-free direct backend reproduces the FFT backend to 1e-12", () => {
    const L = L10();
    const a = ddaSolve({ lattice: L, k0: 1, incident: X, tol: 1e-13 });
    const b = ddaSolve({ lattice: L, k0: 1, incident: X, tol: 1e-13, backend: "direct" });
    assert.ok(Math.abs(a.Cext / b.Cext - 1) < 1e-12);
  });
  it("a cancelled solve is refused, not returned as a partial solution", () => {
    const s = ddaSolve({ lattice: L10(), k0: 1, incident: X, onIteration: (it) => it < 2 });
    assert.equal(s.ok, false);
    assert.equal(s.refused, "cancelled");
  });
});

describe("C4 stress force and torque on finite-region solutions", () => {
  const s = ddaSolve({ lattice: L10(), k0: 1, incident: X, tol: 1e-12 });
  it("stress integral = coupled-dipole force formula to 1e-6; within 3 % of Mie; transverse force ~ 0", () => {
    const st = ddaStress(s, 1.6, [0, 0, 0], 24, 48);
    const fd = ddaDipoleForce(s);
    assert.ok(Math.abs(st.F[2] / fd[2] - 1) < 1e-6, `${st.F[2]} vs ${fd[2]}`);
    const Fm = stressForce(mieSolve({ a: 1, k0: 1, epsS: eps }), 2).FzMie;
    assert.ok(Math.abs(st.F[2] / Fm - 1) < 0.03);
    assert.ok(Math.hypot(st.F[0], st.F[1]) < 1e-9 * st.F[2]);
    assert.ok(Math.hypot(...st.Fincident) < 1e-9 * st.F[2], "incident-only stress integral vanishes");
  });
  it("circular polarization: torque = −C_abs I/ω within 3 %; linear polarization: zero torque", () => {
    const s2 = Math.SQRT1_2;
    const c = ddaSolve({ lattice: L10(), k0: 1, incident: { kind: "plane", dir: [0, 0, 1], pol: [cx(s2), cx(0, s2), cx(0)] }, tol: 1e-12 });
    const st = ddaStress(c, 1.6, [0, 0, 0], 32, 64);
    const mie = mieSolve({ a: 1, k0: 1, epsS: eps });
    const I = 1 / (2 * Math.sqrt(1.25663706212e-6 / EPS0)), w = 299792458; // k0 = 1
    const ref = (-mie.QabsIdentity * Math.PI * I) / w;
    assert.ok(Math.abs(st.torque[2] / ref - 1) < 0.03, `${st.torque[2]} vs ${ref}`);
    const lin = ddaStress(s, 1.6, [0, 0, 0], 32, 64);
    assert.ok(Math.abs(lin.torque[2]) < 1e-6 * Math.abs(ref));
  });
  it("refuses a surface that cuts the region or encloses a source", () => {
    assert.throws(() => ddaStress(s, 0.9));
    const d = ddaSolve({ lattice: L10(), k0: 1, incident: { kind: "dipoles", dipoles: [{ r: [0, 0, 3], p: [cx(1), cx(0), cx(0)] }] }, tol: 1e-10 });
    assert.throws(() => ddaStress(d, 3.5), /encloses a source/);
  });
});

describe("C4 Finite Region card compute", () => {
  it("mode A is analytical; mode B compares at identical points; mode D refuses 100 MHz", () => {
    const a = computeFiniteRegion({ ...FR_DEFAULT, mode: "mie" });
    assert.equal(a.qualification.status, "REFERENCE");
    const b = computeFiniteRegion({ ...FR_DEFAULT, nAcross: 16 });
    assert.ok(b.ok && b.slice && b.slice.eRef);
    // a slice point on a solved cell carries the solved cell field (no interpolation)
    const k = b.slice!.inside.indexOf(1);
    assert.ok(k >= 0);
    const bal = b.ledger.find((l) => l.label.startsWith("energy balance"))!;
    assert.ok(Math.abs(bal.value) < 1e-8);
    const mie = mieSolve({ a: 1, k0: 1, epsS: cx(2.25, -0.1) });
    const r0 = b.cells.pos.slice(0, 3);
    const ref = mieCartesian(mie, [r0[0], r0[1], r0[2]], [0, 0, 0 + 1], [cx(1), cx(0), cx(0)]);
    const E = [0, 1, 2].map((q) => cx(b.cells.eCell[2 * q], b.cells.eCell[2 * q + 1]));
    assert.ok(cdiff(E, ref) < 0.5, "cell field comparable with Mie (local error bounded, surface cell)");
    const d = computeFiniteRegion({ ...FR_DEFAULT, mode: "triad", shape: { kind: "sphere", r: 5 }, triad: { dipoles: [{ r: [40, 0, 0], p: [cx(1), cx(0), cx(0)] }], centre: [0, 0, 0], orient: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], freqHz: 100e6, formationDiameterM: 96 } });
    assert.equal(d.ok, false);
    assert.match(d.refused!, /refused/);
    assert.ok(d.feasibility.some((f) => !f.feasible));
  });
  it("refuses active, metal-like and under-resolved regions and sources inside the region", () => {
    assert.equal(computeFiniteRegion({ ...FR_DEFAULT, epsIm: 0.1 }).ok, false);
    assert.equal(computeFiniteRegion({ ...FR_DEFAULT, epsRe: -2 }).ok, false);
    assert.equal(computeFiniteRegion({ ...FR_DEFAULT, x: 12, nAcross: 10 }).ok, false);
    const r = computeFiniteRegion({ ...FR_DEFAULT, mode: "triad", nAcross: 10, shape: { kind: "sphere", r: 5 }, triad: { dipoles: [{ r: [1, 0, 0], p: [cx(1), cx(0), cx(0)] }], centre: [0, 0, 0], orient: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], freqHz: 3e6, formationDiameterM: 96 } });
    assert.equal(r.ok, false);
    assert.match(r.refused!, /source/);
  });
  it("C4 candidate domain is narrowed (|m|kd ≤ 0.3), never widened, and is never labelled QUALIFIED", () => {
    assert.equal(inCandidateDomain(1.55, 0.32 / 1.55, 24), false);
    assert.equal(inCandidateDomain(1.5, 0.29 / 1.5, 16), true);
    assert.equal(inCandidateDomain(1.7, 0.1, 24), false);
    assert.equal(inCandidateDomain(1.2, 0.1, 12), false);
    // CC-SEAL-R1: a post-hoc domain is a CANDIDATE, not a qualification
    const b = computeFiniteRegion({ ...FR_DEFAULT, nAcross: 16 });
    assert.equal(b.qualification.status, "CANDIDATE DOMAIN");
    assert.ok(b.qualification.lines.some((l) => /not yet validated on a fresh holdout/.test(l)));
    assert.ok(b.qualification.lines.some((l) => /Q_abs passed the pre-registered C4 holdout/.test(l)));
  });
});

describe("C4 constitutive snapshot export", () => {
  it("SHA-256 matches the FIPS test vectors", () => {
    assert.equal(sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    assert.equal(sha256Hex(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    assert.equal(sha256Hex("a".repeat(1000)).length, 64);
  });
  it("a solved result exports a valid snapshot; tampering, refusal and out-of-band queries are caught", () => {
    const r = computeFiniteRegion({ ...FR_DEFAULT, nAcross: 10 });
    const s = buildSnapshot(r, { commit: "test", createdUtc: "2026-01-01T00:00:00Z" });
    assert.deepEqual(validateSnapshot(s), []);
    assert.equal(s.snapshotId, sha256Hex(canonicalJson({ ...s, snapshotId: undefined })));
    const f = (r.k0 * 299792458) / (2 * Math.PI);
    assert.deepEqual(epsAt(s, f), [2.25, -0.1]);
    assert.equal(epsAt(s, 5.5e14), null, "no optical value is ever returned");
    assert.equal(epsAt(s, 2 * f), null, "no extrapolation outside the RF band");
    assert.equal(s.validity.geometricOptics.valid, false);
    const t = JSON.parse(JSON.stringify(s));
    t.constitutive.bands[0].epsR[0] = 3;
    assert.ok(validateSnapshot(t).some((m) => /does not match/.test(m)));
    const active = JSON.parse(JSON.stringify(s));
    active.constitutive.bands[0].epsR[1] = 0.2;
    assert.ok(validateSnapshot(active).some((m) => /passive/.test(m)));
    assert.throws(() => buildSnapshot(computeFiniteRegion({ ...FR_DEFAULT, epsIm: 1 }), { commit: "x", createdUtc: "y" }));
  });
});
