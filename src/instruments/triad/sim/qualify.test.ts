import { radiatedPower, type Dipole, type Vec } from "./fields";
import { frameOf, kernelSampler, qDecompose, type Axes } from "./harmonics";
import {
  compareOrigins,
  mirrorDipoles,
  momentFor,
  motionDiagnostics,
  reflectedSampler,
  reflectionTest,
  ringDipoles,
  sourceMirrors,
  sweepRow,
  threeClocks,
} from "./qualify";
import { NULL_RATIO_CANDIDATE, NULL_RATIO_VERIFIED, searchNulls } from "./topology";

const R = 48;
const RH: Axes = { origin: { x: 0, y: 0, z: 0 }, e1: { x: 1, y: 0, z: 0 }, e2: { x: 0, y: 1, z: 0 }, n: { x: 0, y: 0, z: 1 } };
const PTS: Vec[] = Array.from({ length: 40 }, (_, i) => {
  const a = i * 0.61;
  const r = 12 + i * 0.9;
  return { x: r * Math.cos(a), y: r * Math.sin(a), z: -10 + i * 0.5 };
});
const TRI = { pol: "normal" as const, phasesDeg: [0, 120, 240] };
const EQ = { pol: "normal" as const, phasesDeg: [0, 0, 0] };

/** Largest of the E and B relative residuals; E and B are normalized separately (SI units differ by c). */
function fieldDiff(a: ReturnType<typeof kernelSampler>, b: ReturnType<typeof kernelSampler>) {
  let worst = 0;
  for (const k of ["E", "B"] as const) {
    let n = 0;
    let d = 0;
    for (const p of PTS) {
      const x = a(p);
      const y = b(p);
      if (!x || !y) continue;
      for (const c of ["xr", "xi", "yr", "yi", "zr", "zi"] as const) {
        n += x[k][c] ** 2;
        d += (x[k][c] - y[k][c]) ** 2;
      }
    }
    worst = Math.max(worst, Math.sqrt(d / n));
  }
  return worst;
}

describe("reflection with explicit planes (CC-R1B)", () => {
  it("analytic single dipole: E is polar and B is axial under a mirror containing the moment", () => {
    const single: Dipole[] = [{ x: 0, y: 0, z: 0, ux: 0, uy: 0, uz: 1, pAmp: 1e-6, phase: 0.3, dark: false }];
    const r = reflectionTest(kernelSampler(single, 1e8), { o: { x: 0, y: 0, z: 0 }, s: { x: 1, y: 0, z: 0 } }, PTS, "σ ⟂ x̂");
    expect(r.E).toBeLessThan(1e-12);
    expect(r.Baxial).toBeLessThan(1e-12);
    expect(r.Bpolar).toBeCloseTo(2, 9);
    expect(r.verdict).toMatch(/^mirror-symmetric/);
    const across = reflectionTest(kernelSampler(single, 1e8), { o: { x: 0, y: 0, z: 0 }, s: { x: 0, y: 0, z: 1 } }, PTS, "σ ⟂ ẑ");
    expect(across.verdict).toMatch(/^not mirror-symmetric/);
  });

  it("the reflected field equals the field of the mirrored sources only with B' = det(M) M B", () => {
    const sx: Dipole[] = [{ x: 3, y: -1, z: 2, ux: 0.6, uy: 0, uz: 0.8, pAmp: 1e-6, phase: 1.1, dark: false }];
    const m = { o: { x: 0.5, y: 0, z: 0 }, s: { x: 1, y: 0, z: 0 } };
    const mirrored = kernelSampler(mirrorDipoles(sx, m), 1e8);
    expect(fieldDiff(reflectedSampler(kernelSampler(sx, 1e8), m, true), mirrored)).toBeLessThan(1e-12);
    expect(fieldDiff(reflectedSampler(kernelSampler(sx, 1e8), m, false), mirrored)).toBeGreaterThan(0.1);
  });

  it("equal-phase ring is σ_v symmetric; the winding ring is not, and its mirror image swaps q = ±1", () => {
    const eq = ringDipoles(RH, R, EQ, momentFor(1e8, "reference-field"));
    for (const { mirror, label } of sourceMirrors(eq, RH)) {
      const r = reflectionTest(kernelSampler(eq, 1e8), mirror, PTS, label);
      expect(r.E).toBeLessThan(1e-12);
      expect(r.Baxial).toBeLessThan(1e-12);
      expect(r.Bpolar).toBeGreaterThan(1);
    }
    const tri = ringDipoles(RH, R, TRI, momentFor(1e8, "reference-field"));
    const mir = sourceMirrors(tri, RH)[0].mirror;
    expect(reflectionTest(kernelSampler(tri, 1e8), mir, PTS, "σ").verdict).toMatch(/^not mirror-symmetric/);
    const md = mirrorDipoles(tri, mir);
    expect(fieldDiff(reflectedSampler(kernelSampler(tri, 1e8), mir), kernelSampler(md, 1e8))).toBeLessThan(1e-12);
    const q0 = qDecompose(kernelSampler(tri, 1e8), RH, R, tri);
    const q1 = qDecompose(kernelSampler(md, 1e8), RH, R, md);
    expect(q0.B.weights["1"]).toBeGreaterThan(1 - 1e-9);
    expect(q1.B.weights["-1"]).toBeGreaterThan(1 - 1e-9);
  });
});

describe("electrical-size sweep (CC-R1B)", () => {
  it("normalized spectra are unchanged by amplitude normalization", () => {
    const fx = { pol: "inplane" as const, phasesDeg: [0, 120, 240] };
    const rows = (["moment", "reference-field", "power"] as const).map((m) => sweepRow(RH, R, fx, 1e7, m));
    for (const r of rows.slice(1)) {
      for (const k of ["0", "1", "-1"] as const) expect(r.q.B.weights[k]).toBeCloseTo(rows[0].q.B.weights[k], 12);
      expect(r.dominantB.map((l) => l.m)).toEqual(rows[0].dominantB.map((l) => l.m));
      r.dominantB.forEach((l, i) => expect(l.fraction).toBeCloseTo(rows[0].dominantB[i].fraction, 10));
    }
    expect(rows[1].pAmp).not.toBeCloseTo(rows[0].pAmp, 12);
  });

  it("fixed-power normalization radiates the reference power at every frequency", () => {
    const P0 = radiatedPower(momentFor(1e8, "moment"), 2 * Math.PI * 1e8);
    for (const f of [1e4, 1e6, 1e9]) expect(radiatedPower(momentFor(f, "power"), 2 * Math.PI * f) / P0).toBeCloseTo(1, 10);
  });

  it("q class is invariant with kR for the symmetric ring while the resolved harmonic content broadens", () => {
    const rows = [1e4, 1e6, 1e7, 1e8].map((f) => sweepRow(RH, R, TRI, f, "reference-field"));
    for (const r of rows) {
      expect(r.converged).toBe(true);
      expect(r.q.B.weights["1"]).toBeGreaterThan(1 - 1e-9);
      expect(r.q.E.weights["1"]).toBeGreaterThan(1 - 1e-9);
      expect(r.symmetryBest).toBeLessThan(1e-9);
      expect(r.classPowerB["1"]).toBeGreaterThan(1 - 1e-12);
    }
    expect(rows[0].kR).toBeCloseTo((2 * Math.PI * 1e4 * R) / 299792458, 12);
    expect(rows[3].m95B).toBeGreaterThan(5 * rows[1].m95B);
    expect(rows[0].fraunhoferNote).toMatch(/does not apply/);
    expect(rows[3].fraunhoferNote).toMatch(/far-field onset/);
  });

  it("symmetry breaking by a 1° bend grows with electrical size", () => {
    const bent = { ...TRI, bendDeg: 1 };
    const lo = sweepRow(RH, R, bent, 1e6, "reference-field");
    const hi = sweepRow(RH, R, bent, 1e8, "reference-field");
    expect(lo.q.B.weights["1"]).toBeGreaterThan(0.99);
    expect(hi.q.B.weights["1"]).toBeLessThan(lo.q.B.weights["1"] - 0.05);
    expect(hi.symmetryBest).toBeGreaterThan(lo.symmetryBest);
  });
});

describe("origin, motion and clock diagnostics (CC-R1B)", () => {
  it("reports the centroid displacement and both origins without recentering", () => {
    const d = ringDipoles(RH, R, TRI, momentFor(1e8, "reference-field")).map((x) => ({ ...x, z: x.z + 0.5 }));
    const c = compareOrigins(d, 1e8, RH, R);
    expect(c.displacementM).toBeCloseTo(0.5, 12);
    expect(c.alongAxisM).toBeCloseTo(0.5, 12);
    expect(c.inPlaneM).toBeLessThan(1e-12);
    expect(c.centroid).not.toBeNull();
    expect(c.text).toMatch(/aircraft origin is not replaced/);
    const off = ringDipoles(RH, R, TRI, momentFor(1e8, "reference-field")).map((x) => ({ ...x, x: x.x + 2 }));
    const c2 = compareOrigins(off, 1e8, RH, R);
    expect(c2.inPlaneM).toBeCloseTo(2, 12);
    expect(c2.centroid!.combined).toBeLessThan(1e-9);
    expect(c2.aircraft.combined).toBeGreaterThan(1e-3);
  });

  it("frozen-position indicators are heuristic numbers, labelled as such", () => {
    const m = motionDiagnostics(1.2, 48, 80, 1e8, 6148);
    expect(m.betaMax).toBeCloseTo((1.2 * 48 + 80) / 299792458, 15);
    expect(m.omegaRatio).toBeCloseTo(1.2 / (2 * Math.PI * 1e8), 18);
    expect(m.phaseApertureRad).toBeLessThan(1e-3);
    expect(m.text).toMatch(/Heuristic only/);
    expect(m.text).toMatch(/not proven error bounds/);
  });

  it("three clocks: q follows emitter winding only; mechanical rotation obeys a_m(α) = a_m(0) e^{−jmα}", () => {
    const res = threeClocks(RH, R, 1e8, 1.2, 0.5, [
      { label: "stationary w+", orbitSense: 0, winding: 1 },
      { label: "Ω+ w+", orbitSense: 1, winding: 1 },
      { label: "Ω− w+", orbitSense: -1, winding: 1 },
      { label: "Ω+ w−", orbitSense: 1, winding: -1 },
      { label: "Ω− w−", orbitSense: -1, winding: -1 },
    ]);
    for (const r of res) {
      expect(r.rotationLaw).toBeLessThan(1e-10);
      const w = r.label.endsWith("w+") ? 1 : -1;
      expect(r.bestQ).toBe(w);
      expect(Math.sign(r.dominantM!)).toBe(w);
      expect(Math.abs(r.patternRate!)).toBeGreaterThan(1e6 * Math.abs(r.mechanicalRate) + 1);
    }
    expect(res[1].dominantM).toBe(res[2].dominantM);
    expect(res[3].dominantM).toBe(-res[1].dominantM!);
  });
});

describe("null verifier selector (CC-R1B)", () => {
  const eq = ringDipoles(RH, R, EQ, momentFor(1e8, "reference-field"));

  it("keeps the R1A thresholds and leaves the legacy verifier as the default", () => {
    expect(NULL_RATIO_VERIFIED).toBe(0.02);
    expect(NULL_RATIO_CANDIDATE).toBe(0.2);
    const a = searchNulls(eq, 1e8, 0, RH, R, "light", "amplitude");
    const b = searchNulls(eq, 1e8, 0, RH, R, "light", "amplitude", "legacy");
    expect(a).toEqual(b);
    expect(a.nulls.every((h) => h.verifier === "legacy")).toBe(true);
  });

  it("revisits the equal-phase centre amplitude null: legacy under-resolved, scaled verified at the same depth", () => {
    const legacy = searchNulls(eq, 1e8, 0, RH, R, "light", "amplitude", "legacy").nulls[0];
    const scaled = searchNulls(eq, 1e8, 0, RH, R, "light", "amplitude", "scaled").nulls[0];
    expect(legacy.klass).toBe("under-resolved");
    expect(scaled.klass).toBe("verified");
    expect(scaled.verifier).toBe("scaled");
    expect(scaled.nudgeM).toBeLessThan(legacy.nudgeM);
    expect(scaled.ratio).toBeLessThan(1e-12);
    expect(Math.hypot(scaled.p.x, scaled.p.y, scaled.p.z)).toBeLessThan(1e-3);
    expect(scaled.note).toMatch(/not a mathematical proof/);
  });
});

describe("frame helper", () => {
  it("rebuilds a right-handed frame from left-handed caller axes", () => {
    const f = frameOf({ origin: { x: 0, y: 0, z: 0 }, e1: { x: 1, y: 0, z: 0 }, e2: { x: 0, y: 0, z: 1 }, n: { x: 0, y: 1, z: 0 } });
    const c = { x: f.u1.y * f.u2.z - f.u1.z * f.u2.y, y: f.u1.z * f.u2.x - f.u1.x * f.u2.z, z: f.u1.x * f.u2.y - f.u1.y * f.u2.x };
    expect(c.x * f.n.x + c.y * f.n.y + c.z * f.n.z).toBeCloseTo(1, 14);
  });
});

describe("Field Bureau spectroscopy wiring (CC-R1B)", () => {
  it("is off by default, keeps the legacy verifier by default, and reports when switched on", async () => {
    const { useBureau, DEFAULT_BUREAU } = await import("./bureau");
    expect(DEFAULT_BUREAU.spectro).toBe(false);
    expect(DEFAULT_BUREAU.spectroOrigin).toBe("aircraft");
    expect(DEFAULT_BUREAU.nullVerifier).toBe("legacy");
    useBureau.getState().recompute();
    expect(useBureau.getState().spectro).toBeNull();
    useBureau.getState().setSettings({ spectro: true });
    useBureau.getState().recompute();
    const v = useBureau.getState().spectro!;
    expect(v.origin).toBe("aircraft");
    expect(v.originText).toMatch(/Centroid is/);
    expect(v.validity).toMatch(/not OAM/);
    expect(v.lines.length).toBeGreaterThan(0);
    useBureau.getState().setSettings({ spectroOrigin: "centroid" });
    useBureau.getState().recompute();
    expect(useBureau.getState().spectro!.origin).toBe("centroid");
    const { spectroscopy } = await import("./qualify");
    const eqv = spectroscopy(ringDipoles(RH, R, EQ, momentFor(1e6, "reference-field")), 1e6, RH, R, "aircraft");
    expect(eqv.symmetryText).toMatch(/class q 0 holds/);
    const triv = spectroscopy(ringDipoles(RH, R, TRI, momentFor(1e6, "reference-field")), 1e6, RH, R, "aircraft");
    expect(triv.symmetryText).toMatch(/class q 1 holds/);
    const brk = spectroscopy(ringDipoles(RH, R, { pol: "inplane", phasesDeg: [0, 120, 240] }, momentFor(1e6, "reference-field")), 1e6, RH, R, "aircraft");
    expect(brk.symmetryText).toMatch(/no C3 class holds/);
    useBureau.getState().setSettings({ ...DEFAULT_BUREAU });
  });
});
