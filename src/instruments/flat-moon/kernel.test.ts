import { gradIndex, indexAt, trace, tracePath, windowAt, type Cfg } from "./kernel";
import { PRESETS, filmCfg } from "./presets";
import { analytic, judge } from "./transfer";

const straight: Cfg = {
  distance: 4, curvature: 0, profile: "none", A: 0, radius: 1, cx: 0, cy: 0, cz: 0, step: 0.04, maxPath: 32,
};

describe("flat moon kernel", () => {
  it("matches the tangent geometry on a straight ray", () => {
    const geo = analytic(4);
    expect(geo.cap).toBeCloseTo(0.375, 8);
    expect(geo.thetaDeg).toBeCloseTo(75.522487, 3);
    expect(geo.limbDeg).toBeCloseTo(28.955024, 3);
    expect(trace(straight, 0, 0).kind).toBe("sphere");
    expect(trace(straight, 0, 0).theta).toBeLessThan(0.02);
    expect(trace(straight, geo.beta * 0.98, 0).kind).toBe("sphere");
    expect(trace(straight, geo.beta * 1.05, 0).kind).toBe("miss");
    expect(trace(straight, 0.02, Math.PI / 2).kind).not.toBe("flag");
    const nose = trace(straight, 0, 0);
    expect(Math.hypot(nose.x, nose.y, nose.z)).toBeCloseTo(1, 6);
    expect(nose.x).toBeLessThan(0);
  });
  it("draws the same hit the solver returns, starting at the observer", () => {
    const drawn = tracePath(straight, 0.12, 0);
    const hit = trace(straight, 0.12, 0);
    expect(drawn.hit).toEqual(hit);
    expect(drawn.pts[0].x).toBeCloseTo(-straight.distance, 8);
    expect(drawn.pts.length).toBeGreaterThanOrEqual(2);
    const reach = filmCfg(PRESETS.reach, 4, 22, 0.04);
    const curved = trace(reach, 0.15, Math.PI / 2);
    const path = tracePath(reach, 0.15, Math.PI / 2);
    expect(path.hit.kind).toBe(curved.kind);
    expect(path.hit.path).toBeCloseTo(curved.path, 8);
    expect(path.hit.x).toBeCloseTo(curved.x, 8);
    expect(path.pts[0].x).toBeCloseTo(-4, 8);
    expect(path.pts.length).toBeGreaterThan(2);
    if (curved.kind === "sphere" || curved.kind === "patch") {
      expect(Math.hypot(curved.x, curved.y, curved.z)).toBeCloseTo(1, 5);
    }
  });
  it("keeps the gaussian window at the stated shape", () => {
    expect(windowAt("gaussian", 0).w).toBeCloseTo(1, 8);
    expect(windowAt("gaussian", 1).w).toBe(0);
    expect(windowAt("smooth", 0).w).toBeCloseTo(1, 8);
  });
  it("matches the index gradient by a finite difference", () => {
    const cfg = filmCfg(PRESETS.reach, 4, 20, 0.04);
    const p = { x: 0.4, y: 0.2, z: -0.1 };
    const g = gradIndex(cfg, p);
    const eps = 1e-4;
    const dx = (indexAt(cfg, { ...p, x: p.x + eps }) - indexAt(cfg, { ...p, x: p.x - eps })) / (2 * eps);
    expect(g.x).toBeCloseTo(dx, 3);
    expect(indexAt(cfg, { x: 10, y: 0, z: 0 })).toBe(1);
  });
  it("does not accept a straight fan or a jump", () => {
    const geo = analytic(4);
    expect(judge({ contTheta: geo.theta, contBeta: geo.beta, apparentBeta: geo.beta, stopped: "straight", flag: false, samples: [] }, 4, 0.01, true).accepted).toBe(false);
    expect(judge({ contTheta: 2.5, contBeta: 0.4, apparentBeta: 0.4, stopped: "jump", flag: false, samples: [] }, 4, 0.01, false).accepted).toBe(false);
  });
});
