import { describe, expect, it } from "vitest";
import { applyPlateTransform } from "./kernel";
import { historicalFitAllowed, proposeSimilarity, registrationMessage } from "./registration";

describe("A17 registration gate", () => {
  it("refuses an unmatched photograph until the visitor declares it", () => {
    expect(historicalFitAllowed({ virtual: false, declared: false })).toBe(false);
    const msg = registrationMessage({
      virtual: false,
      declared: false,
      plateW: 3000,
      plateH: 3002,
      frameW: 3600,
      frameH: 3600,
    });
    expect(msg).toContain("3000×3002");
    expect(msg).toContain("3600×3600");
    expect(msg).toContain("not scaled");
  });

  it("allows the virtual recovery frame and a declared plate", () => {
    expect(historicalFitAllowed({ virtual: true, declared: false })).toBe(true);
    expect(historicalFitAllowed({ virtual: false, declared: true })).toBe(true);
    expect(
      registrationMessage({
        virtual: true,
        declared: false,
        plateW: 3600,
        plateH: 3600,
        frameW: 3600,
        frameH: 3600,
      }),
    ).toBeNull();
  });

  it("proposes a similarity and does not invent a declaration", () => {
    const truth = { cropX: 0, cropY: 0, rotationDeg: 12, scale: 0.4, tx: 80, ty: -30 };
    const from = [
      { x: 2085.6, y: 786.08 },
      { x: 2527.4, y: 727.52 },
      { x: 1675.6, y: 1747.88 },
    ];
    const pairs = from.map((p) => ({ from: p, to: applyPlateTransform(p, truth) }));
    const proposed = proposeSimilarity(pairs);
    expect(proposed).not.toBeNull();
    for (const p of from) {
      const got = applyPlateTransform(p, proposed!);
      const want = applyPlateTransform(p, truth);
      expect(got.x).toBeCloseTo(want.x, 4);
      expect(got.y).toBeCloseTo(want.y, 4);
    }
  });
});
