/**
 * CC-R2-C2 §1 reconciliation tests for the C1 diagnostics: cancellation denominator floor and phase reliability.
 */
import assert from "node:assert/strict";
import { createEngine } from "./engine";
import type { Dipole } from "./fields";
import { CANCEL_FLOOR_REL, immersedMedium, immersedSlice, nullSearchC1, phaseQuality, PHASE_FLOOR_REL, type SliceSet } from "./immersedCompare";

function synthetic(n: number, f: (x: number, y: number) => [number, number], eTotal?: number): SliceSet {
  const s: SliceSet = { n, span: 1, eAbs: new Float64Array(n * n), hAbs: new Float64Array(n * n), phase: new Float64Array(n * n), cAbs: new Float64Array(n * n), s1: new Float64Array(n * n), s2: new Float64Array(n * n), sAbs: new Float64Array(n * n), pAbs: new Float64Array(n * n), invalid: new Uint8Array(n * n) };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const [re, im] = f(i / (n - 1) - 0.5, j / (n - 1) - 0.5);
    const k = j * n + i;
    s.cAbs[k] = Math.hypot(re, im);
    s.eAbs[k] = eTotal ?? s.cAbs[k];
    s.phase[k] = Math.atan2(im, re);
  }
  return s;
}

describe("CC-R2-C2 cancellation-ratio floor", () => {
  it("a small cancellation ratio forces at least two comparable contributions (lemma)", () => {
    // |ΣB| ≥ |B_max| − Σ_others  ⇒  ratio < ε  ⇒  Σ_others ≥ (1−ε)/(1+ε) |B_max|
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let trial = 0; trial < 2000; trial++) {
      const n = 2 + (trial % 4);
      const v = Array.from({ length: n }, () => [rnd(), rnd(), rnd()].map((x, i) => x * (i === 0 && trial % 3 === 0 ? 1e-9 : 1)));
      const sum = [0, 1, 2].map((c) => v.reduce((s, b) => s + b[c], 0));
      const mags = v.map((b) => Math.hypot(...b));
      const ratio = Math.hypot(...sum) / mags.reduce((a, b) => a + b, 0);
      const mx = Math.max(...mags);
      const others = mags.reduce((a, b) => a + b, 0) - mx;
      assert.ok(others >= ((1 - ratio) / (1 + ratio)) * mx - 1e-12);
    }
  });

  it("hits whose contributions fall below the declared floor are never interference nulls", () => {
    const eng = createEngine();
    for (let i = 0; i < 120; i++) eng.step(1 / 60);
    const src = eng.sources() as Dipole[];
    const form = eng.formation();
    const axes = { origin: form.origin, e1: form.e1, e2: form.e2, n: form.n };
    const vac = immersedMedium("vacuum", form.freqHz);
    const base = nullSearchC1(src, form.freqHz, vac, axes, form.radius, "amplitude", 0, 9);
    assert.ok(base.floor > 0);
    for (const h of base.hits) {
      assert.equal(h.resolvable, h.denominator >= base.floor);
      if (h.interference) assert.ok(h.resolvable && h.cancellation < 0.02);
    }
    assert.ok(base.hits.some((h) => h.interference), "vacuum fixture keeps its interference null");
    // an absolute floor above every contribution disables classification
    const hi = nullSearchC1(src, form.freqHz, vac, axes, form.radius, "amplitude", 0, 9, undefined, 1);
    assert.ok(hi.hits.length > 0 && hi.hits.every((h) => !h.resolvable && !h.interference));
    assert.equal(CANCEL_FLOOR_REL, 1e-6);
  });
});

describe("CC-R2-C2 phase reliability", () => {
  it("masks the core of a phase vortex as low amplitude and flags the unresolved ring around it", () => {
    const s = synthetic(41, (x, y) => [x ** 3 - 3 * x * y * y, 3 * x * x * y - y ** 3]); // charge-3 vortex: E·n̂ ∝ (x + jy)³
    const q = phaseQuality(s);
    const c = 20 * 41 + 20;
    assert.equal(q[c], 1, "zero at the vortex core is low amplitude");
    assert.ok(q[c + 1] === 2 || q[c + 1] === 1, "neighbour of the core: phase winds faster than the grid resolves");
    assert.equal(q[0], 0, "far from the core the phase is resolved");
  });

  it("leaves a resolved plane wave unmasked and masks a deep amplitude hole", () => {
    const pw = phaseQuality(synthetic(33, (x) => [Math.cos(2 * Math.PI * 4 * x), Math.sin(2 * Math.PI * 4 * x)]));
    assert.ok(pw.every((v) => v === 0));
    // the shown component vanishes locally while the total field stays finite (|Ẽ| = 1 everywhere)
    const hole = synthetic(33, (x, y) => {
      const a = Math.hypot(x, y) < 0.05 ? PHASE_FLOOR_REL * 0.1 : 1;
      return [a, 0];
    }, 1);
    const qh = phaseQuality(hole);
    assert.equal(qh[16 * 33 + 16], 1);
  });

  it("does not mask attenuated but well-defined phase (uniform exponential decay over 30 decades)", () => {
    const k0 = 2 * Math.PI * 4;
    const q = phaseQuality(synthetic(33, (x) => [Math.exp(-69 * (x + 0.5)) * Math.cos(k0 * x), Math.exp(-69 * (x + 0.5)) * Math.sin(k0 * x)]));
    assert.ok(q.every((v) => v === 0));
  });

  it("Nyquist compliance does not imply resolved phase (engine fixture: λ/3 cells mostly flagged, λ/5 mostly resolved)", () => {
    const eng = createEngine();
    for (let i = 0; i < 120; i++) eng.step(1 / 60);
    const form = eng.formation();
    const axes = { origin: form.origin, e1: form.e1, e2: form.e2, n: form.n };
    const frac = (n: number) => {
      const q = phaseQuality(immersedSlice(eng.sources() as Dipole[], form.freqHz, immersedMedium("vacuum", form.freqHz), axes, 150, n));
      return q.filter((v) => v === 1 || v === 2).length / q.length;
    };
    assert.ok(frac(151) > 0.5, "cell 1 m < λ/2 = 1.5 m (Nyquist) yet most cells have > 90° neighbour jumps");
    const fine = frac(251);
    assert.ok(fine > 0 && fine < 0.2, `cell 0.6 m = λ/5: only interference-structure cells flagged (${fine})`);
  });
});
