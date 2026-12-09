import { MU0, fieldAt, solveDipoleMoment, type Dipole, type Vec } from "./fields";
import { DEFAULT_PLAN, phaseWinding, residualStats, rotateVec, symmetryReport, type Axes } from "./symmetry";
import { scaleReadout, searchNulls, symmetryScore } from "./topology";

/**
 * CC-R1A fixtures. Ring radius R = 48 m, f = 100 MHz, E_ref = 100 V/m at 30 m (TRIAD defaults).
 * Source k sits at azimuth 120° k measured right-handed about +n̂ from e1 (plus an optional bend on k = 2).
 * Phases are emitter phases in the phasor convention F(x, φ) = Re(F̃ e^{+jφ}).
 */
const R = 48;
const FREQ = 1e8;
const P = solveDipoleMoment(100, FREQ, 30);
const T = (2 * Math.PI) / 3;

/** Right-handed: n = e1 × e2. */
const RH: Axes = { origin: { x: 0, y: 0, z: 0 }, e1: { x: 1, y: 0, z: 0 }, e2: { x: 0, y: 1, z: 0 }, n: { x: 0, y: 0, z: 1 } };
/** The legacy topology.test.ts axes: n = −(e1 × e2). */
const LH: Axes = { origin: { x: 0, y: 0, z: 0 }, e1: { x: 1, y: 0, z: 0 }, e2: { x: 0, y: 0, z: 1 }, n: { x: 0, y: 1, z: 0 } };

type Pol = "radial" | "normal" | "inplane";
type Opt = { bendDeg?: number; amp?: number[]; dark?: boolean[]; scale?: number };

function ring(axes: Axes, pol: Pol, phasesDeg: number[], opt: Opt = {}): Dipole[] {
  const n = axes.n;
  const e1 = axes.e1;
  const e2 = { x: n.y * e1.z - n.z * e1.y, y: n.z * e1.x - n.x * e1.z, z: n.x * e1.y - n.y * e1.x };
  return [0, 1, 2].map((k) => {
    const a = T * k + (k === 2 ? ((opt.bendDeg ?? 0) * Math.PI) / 180 : 0);
    const r: Vec = { x: e1.x * Math.cos(a) + e2.x * Math.sin(a), y: e1.y * Math.cos(a) + e2.y * Math.sin(a), z: e1.z * Math.cos(a) + e2.z * Math.sin(a) };
    const u = pol === "radial" ? r : pol === "normal" ? n : e1;
    return {
      x: R * r.x,
      y: R * r.y,
      z: R * r.z,
      ux: u.x,
      uy: u.y,
      uz: u.z,
      pAmp: P * (opt.amp?.[k] ?? 1) * (opt.scale ?? 1),
      phase: (phasesDeg[k] * Math.PI) / 180,
      dark: !!opt.dark?.[k],
    };
  });
}

const EQ = [0, 0, 0];
const TRI = [0, 120, 240];
const REV = [0, 240, 120];
const exact = "EXACT TO NUMERICAL PRECISION";

function q(report: ReturnType<typeof symmetryReport>, qc: 0 | 1 | -1) {
  return report.classes.find((c) => c.q === qc)!;
}

describe("CC-R1A symmetry qualification", () => {
  for (const [name, axes] of [["right-handed", RH], ["legacy left-handed", LH]] as const) {
    describe(`${name} axes`, () => {
      it("radial dipoles, equal phase: static C3 exact, combined broken, cycle average exact", () => {
        const r = symmetryReport(ring(axes, "radial", EQ), FREQ, 0.3, axes, R);
        expect(q(r, 0).b.verdict).toBe(exact);
        expect(q(r, 0).e.verdict).toBe(exact);
        expect(q(r, 1).b.verdict).toBe("BROKEN");
        expect(q(r, -1).b.verdict).toBe("BROKEN");
        expect(r.cycleAverage.verdict).toBe(exact);
        expect(r.staticVectorInstant.verdict).toBe(exact);
        expect(r.bestQ).toBe(0);
        expect(r.winding.w).toBe(0);
      });

      it("orbit-normal dipoles, equal phase: static C3 exact", () => {
        const r = symmetryReport(ring(axes, "normal", EQ), FREQ, 1.1, axes, R);
        expect(q(r, 0).b.verdict).toBe(exact);
        expect(q(r, 1).b.verdict).toBe("BROKEN");
        expect(q(r, -1).b.verdict).toBe("BROKEN");
      });

      it("orbit-normal dipoles, 0/120/240: static broken, combined q = +1 exact, q = −1 broken", () => {
        const r = symmetryReport(ring(axes, "normal", TRI), FREQ, 0.3, axes, R);
        expect(q(r, 0).b.verdict).toBe("BROKEN");
        expect(q(r, 1).b.verdict).toBe(exact);
        expect(q(r, 1).e.verdict).toBe(exact);
        expect(q(r, -1).b.verdict).toBe("BROKEN");
        expect(r.cycleAverage.verdict).toBe(exact);
        expect(r.combinedVectorInstant.plus.verdict).toBe(exact);
        expect(r.combinedVectorInstant.minus.verdict).toBe("BROKEN");
        expect(r.staticScalarInstant.verdict).toBe("BROKEN");
        expect(r.winding.w).toBe(1);
        expect(r.bestQ).toBe(r.winding.w);
      });

      it("reversed order 0/240/120 flips the combined relation to q = −1", () => {
        const r = symmetryReport(ring(axes, "normal", REV), FREQ, 0.3, axes, R);
        expect(q(r, -1).b.verdict).toBe(exact);
        expect(q(r, 1).b.verdict).toBe("BROKEN");
        expect(q(r, 0).b.verdict).toBe("BROKEN");
        expect(r.winding.w).toBe(-1);
        expect(r.bestQ).toBe(-1);
      });
    });
  }

  it("verifies the sign convention directly: B(Rp, φ) = R B(p, φ + 2π/3) for winding +1", () => {
    const dips = ring(RH, "normal", TRI);
    const p = { x: 13, y: 7, z: 4 };
    const rp = rotateVec(p, RH.n, T);
    const inst = (x: Vec, phi: number) => {
      const f = fieldAt(dips, x, FREQ);
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      return { x: MU0 * (f.hxR * c - f.hxI * s), y: MU0 * (f.hyR * c - f.hyI * s), z: MU0 * (f.hzR * c - f.hzI * s) };
    };
    for (const phi of [0, 0.4, 2]) {
      const lhs = inst(rp, phi);
      const plus = rotateVec(inst(p, phi + T), RH.n, T);
      const minus = rotateVec(inst(p, phi - T), RH.n, T);
      const L = Math.hypot(lhs.x, lhs.y, lhs.z);
      expect(Math.hypot(lhs.x - plus.x, lhs.y - plus.y, lhs.z - plus.z) / L).toBeLessThan(1e-10);
      expect(Math.hypot(lhs.x - minus.x, lhs.y - minus.y, lhs.z - minus.z) / L).toBeGreaterThan(0.1);
    }
  });

  it("does not call world-vertical in-plane polarization symmetric under any C3 relation", () => {
    for (const ph of [EQ, TRI]) {
      const r = symmetryReport(ring(RH, "inplane", ph), FREQ, 0.3, RH, R);
      for (const c of r.classes) expect(c.b.verdict).toBe("BROKEN");
      expect(r.cycleAverage.verdict).toBe("BROKEN");
    }
  });

  it("broken spacing gives a nonzero residual that grows with the bend, with no threshold", () => {
    const res = [0.1, 1, 10].map((bendDeg) => q(symmetryReport(ring(RH, "normal", TRI, { bendDeg }), FREQ, 0, RH, R), 1).b.globalRel);
    expect(res[0]).toBeGreaterThan(1e-3);
    expect(res[1]).toBeGreaterThan(res[0]);
    expect(res[2]).toBeGreaterThan(res[1]);
  });

  it("unequal amplitude and one inactive source break every C3 relation", () => {
    const a = [1.1, 1.5].map((m) => q(symmetryReport(ring(RH, "normal", TRI, { amp: [1, m, 1] }), FREQ, 0, RH, R), 1).b.globalRel);
    expect(a[0]).toBeGreaterThan(0.03);
    expect(a[1]).toBeGreaterThan(a[0]);
    const dark = symmetryReport(ring(RH, "normal", TRI, { dark: [false, false, true] }), FREQ, 0, RH, R);
    expect(dark.liveSources).toBe(2);
    for (const c of dark.classes) expect(c.b.verdict).toBe("BROKEN");
  });

  it("handles zero and near-zero fields without NaN verdicts or false symmetry", () => {
    const zero = symmetryReport(ring(RH, "normal", TRI, { dark: [true, true, true] }), FREQ, 0, RH, R);
    expect(zero.evaluated).toBe(false);
    for (const c of zero.classes) expect(c.b.verdict).toBe("NOT EVALUATED");
    expect(zero.text).toMatch(/not evaluated/i);
    expect(zero.text).not.toMatch(/NaN/);
    const legacy = symmetryScore(ring(RH, "normal", TRI, { dark: [true, true, true] }), FREQ, 0, RH, R);
    expect(legacy.text).toMatch(/not evaluated/i);
    expect(legacy.text).not.toMatch(/NaN/);
    const underflow = symmetryReport(ring(RH, "normal", TRI, { scale: 1e-300 }), FREQ, 0, RH, R);
    expect(underflow.evaluated).toBe(false);
    const small = symmetryReport(ring(RH, "normal", TRI, { scale: 1e-150 }), FREQ, 0, RH, R);
    const nominal = symmetryReport(ring(RH, "normal", TRI), FREQ, 0, RH, R);
    expect(q(small, 1).b.verdict).toBe(exact);
    expect(q(small, 0).b.globalRel).toBeCloseTo(q(nominal, 0).b.globalRel, 6);
    const empty = residualStats([]);
    expect(empty.verdict).toBe("NOT EVALUATED");
  });

  it("F3: exact zeros on mirror lines are counted near-zero, not reported as asymmetry", () => {
    const radial = ring(RH, "radial", EQ);
    const legacy = symmetryScore(radial, FREQ, 0, RH, R);
    expect(legacy.residual).toBeLessThan(1e-9);
    const onAxis = symmetryReport(radial, FREQ, 0, RH, R, { ...DEFAULT_PLAN, angle0: 0 });
    expect(onAxis.classes[0].b.nearZero).toBeGreaterThan(0);
    expect(onAxis.classes[0].b.nearZeroMaxOverScale).toBeLessThan(1e-9);
    const offAxis = symmetryReport(radial, FREQ, 0, RH, R, { ...DEFAULT_PLAN, angle0: 0.13 });
    expect(offAxis.classes[0].b.nearZero).toBe(0);
    expect(offAxis.classes[0].b.verdict).toBe(exact);
  });

  it("near-zero masking does not hide an asymmetry where only one side is small", () => {
    const s = residualStats([
      { a: 1, b: 1, d: 0 },
      { a: 1, b: 1, d: 0 },
      { a: 1e-12, b: 0.5, d: 0.5 },
    ]);
    expect(s.nearZero).toBe(0);
    expect(s.pointMax).toBeCloseTo(1, 6);
    expect(s.verdict).toBe("BROKEN");
  });

  it("is sensitive to sample resolution for broken fixtures and stable for exact ones", () => {
    const bent = ring(RH, "normal", TRI, { bendDeg: 1 });
    const rel = [6, 12, 24, 48].map((angles) => q(symmetryReport(bent, FREQ, 0, RH, R, { ...DEFAULT_PLAN, angles }), 1).b.globalRel);
    expect(Math.abs(rel[0] - rel[3]) / rel[3]).toBeGreaterThan(0.2);
    expect(Math.abs(rel[2] - rel[3]) / rel[3]).toBeLessThan(0.05);
    for (const angles of [6, 12, 24]) {
      expect(q(symmetryReport(ring(RH, "normal", TRI), FREQ, 0, RH, R, { ...DEFAULT_PLAN, angles }), 1).b.verdict).toBe(exact);
    }
  });

  it("does not mutate the dipoles it reads", () => {
    const dips = ring(RH, "normal", TRI);
    const copy = structuredClone(dips);
    symmetryReport(dips, FREQ, 0.3, RH, R);
    symmetryScore(dips, FREQ, 0.3, RH, R);
    expect(dips).toEqual(copy);
  });

  it("phase winding is undefined for one source and ambiguous for a 180° pair", () => {
    expect(Number.isNaN(phaseWinding(ring(RH, "normal", TRI, { dark: [false, true, true] }), RH).w)).toBe(true);
    const pair = ring(RH, "normal", [0, 180, 0], { dark: [false, false, true] });
    expect(phaseWinding(pair, RH).ambiguous).toBe(true);
  });
});

describe("CC-R1A scale and null terminology", () => {
  it("reproduces λ ≈ 3 m, side ≈ 27.7 λ, diameter ≈ 32 λ, kR ≈ 100.6 at the defaults", () => {
    const s = scaleReadout(ring(RH, "normal", EQ), FREQ, RH.origin, R, 1.2);
    expect(s.lambdaM).toBeCloseTo(2.9979, 3);
    expect(s.sideOverLambda).toBeCloseTo(27.73, 2);
    expect(s.diameterOverLambda).toBeCloseTo(32.02, 2);
    expect(s.kR).toBeCloseTo(100.6, 1);
    expect(s.arrayZone).toMatch(/electrically large/);
    expect(s.rotations).toMatch(/not material rotation/);
    const small = scaleReadout(ring(RH, "normal", EQ), 1e5, RH.origin, R, 1.2);
    expect(small.arrayZone).toMatch(/electrically small/);
    expect(small.sourceZone).toMatch(/reactive near zone/);
  });

  it("separates instantaneous nulls from cycle-persistent amplitude nulls", () => {
    const eq = searchNulls(ring(RH, "normal", EQ), FREQ, 0.3, RH, R, "light");
    const centre = eq.nulls.find((n) => Math.hypot(n.p.x, n.p.y, n.p.z) < 3);
    expect(centre?.kind).toBe("instantaneous");
    expect(centre?.persistent).toBe(true);
    const tri = searchNulls(ring(RH, "normal", TRI), FREQ, 0.3, RH, R, "light");
    for (const n of tri.nulls) {
      expect(n.kind).toBe("instantaneous");
      expect(n.phaseRad).toBeCloseTo(0.3, 9);
    }
    expect(tri.nulls.some((n) => !n.persistent)).toBe(true);
    const amp = searchNulls(ring(RH, "normal", TRI), FREQ, 0.3, RH, R, "light", "amplitude");
    for (const n of amp.nulls) {
      expect(n.kind).toBe("amplitude");
      expect(Number.isNaN(n.phaseRad)).toBe(true);
    }
    for (const note of [eq.note, tri.note, amp.note]) expect(note.toLowerCase()).not.toMatch(/reconnect/);
  });
});
