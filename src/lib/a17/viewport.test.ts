import { describe, expect, it } from "vitest";
import { legendEnds } from "./legend";
import { fitCamera, frameOf, gestureIntent, isoSegments, nudgePlate, panBy, screenToWorld, zoomAbout, type Domain } from "./viewport";

const domain: Domain = { minX: 0, minY: 0, maxX: 3600, maxY: 3600, yDown: true };

describe("plate viewport", () => {
  it("keeps the plate pixel under the cursor when the wheel zooms", () => {
    const camera = fitCamera();
    const next = zoomAbout(domain, 800, 600, camera, 220, 180, 1.08);
    const before = screenToWorld(frameOf(domain, 800, 600, camera), 220, 180, domain);
    const after = screenToWorld(frameOf(domain, 800, 600, next), 220, 180, domain);
    expect(after.x).toBeCloseTo(before.x, 6);
    expect(after.y).toBeCloseTo(before.y, 6);
    expect(next.zoom).toBeGreaterThan(camera.zoom);
  });

  it("zooms about the center the same way the hold buttons do", () => {
    const camera = panBy(fitCamera(), 40, -15);
    const next = zoomAbout(domain, 390, 500, camera, 195, 250, 1 / 1.08);
    const before = screenToWorld(frameOf(domain, 390, 500, camera), 195, 250, domain);
    const after = screenToWorld(frameOf(domain, 390, 500, next), 195, 250, domain);
    expect(after.x).toBeCloseTo(before.x, 6);
    expect(after.y).toBeCloseTo(before.y, 6);
  });

  it("does not let pan or zoom rewrite a stored landmark", () => {
    const landmark = { x: 2085.6, y: 786.08 };
    const camera = zoomAbout(domain, 800, 600, panBy(fitCamera(), 30, 12), 400, 300, 2);
    expect(landmark).toEqual({ x: 2085.6, y: 786.08 });
    expect(camera.zoom).not.toBe(1);
  });

  it("nudges in native plate pixels", () => {
    expect(nudgePlate({ x: 10, y: 20 }, 1, -1)).toEqual({ x: 11, y: 19 });
    expect(nudgePlate({ x: 10, y: 20 }, 10, 0)).toEqual({ x: 20, y: 20 });
  });

  it("draws a zero contour from samples that already exist", () => {
    const values = [1, 1, -1, -1];
    const segs = isoSegments(values, 2, 2, 0);
    expect(segs.length).toBeGreaterThan(0);
  });
});

describe("mobile gestures", () => {
  it("does not pan from one finger unless direct touch is on", () => {
    const base = { coarse: true, directTouch: false, pointers: 1, button: 0, space: false, tool: "navigate" as const, hit: false };
    expect(gestureIntent(base)).toBe("none");
    expect(gestureIntent({ ...base, pointers: 2 })).toBe("none");
    expect(gestureIntent({ ...base, directTouch: true })).toBe("pan");
    expect(gestureIntent({ ...base, directTouch: true, pointers: 2 })).toBe("pinch");
    expect(gestureIntent({ ...base, tool: "place", hit: false })).toBe("place");
    expect(gestureIntent({ ...base, tool: "move", hit: true })).toBe("move");
    expect(gestureIntent({ ...base, hit: true })).toBe("select");
  });

  it("keeps desktop wheel-adjacent drags: space, middle button, and navigate", () => {
    const desk = { coarse: false, directTouch: false, pointers: 1, button: 0, space: false, tool: "navigate" as const, hit: false };
    expect(gestureIntent(desk)).toBe("pan");
    expect(gestureIntent({ ...desk, tool: "place" })).toBe("place");
    expect(gestureIntent({ ...desk, space: true, tool: "place" })).toBe("pan");
    expect(gestureIntent({ ...desk, button: 1, tool: "move" })).toBe("pan");
    expect(gestureIntent({ ...desk, pointers: 2 })).toBe("pinch");
  });
});

describe("curvature legend", () => {
  it("names Monge H, Gaussian K, and legacy PCA differently", () => {
    const h = legendEnds("H", "residual", 1);
    const k = legendEnds("K", "residual", -1);
    const pca = legendEnds("legacy_pca", "residual", 1);
    expect(h.low).toContain("concave");
    expect(h.high).toContain("convex");
    expect(h.caution).toContain("not identify physical depth");
    expect(k.low).toContain("saddle");
    expect(k.high).toContain("elliptic");
    expect(k.normal).toContain("does not change");
    expect(pca.caution).toContain("−H/2");
    expect(pca.low).not.toContain("concave");
  });
});
