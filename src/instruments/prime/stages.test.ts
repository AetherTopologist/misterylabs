import { describe, expect, it } from "vitest";
import { STAGE_IDS, dominantStage, pipAmount, stageWeights, thumbDegrees } from "./stages";

describe("descent direction", () => {
  it("closes the thumb as the gap gets smaller and never reopens it", () => {
    expect(thumbDegrees(0)).toBeCloseTo(-3.5, 5);
    expect(thumbDegrees(1)).toBeCloseTo(0, 5);
    let previous = thumbDegrees(0);
    for (let step = 1; step <= 20; step += 1) {
      const next = thumbDegrees(step / 20);
      expect(next).toBeGreaterThanOrEqual(previous - 1e-9);
      previous = next;
    }
  });

  it("keeps the sculpture full at arm's length and insets it once the pads take over", () => {
    expect(pipAmount(0)).toBe(0);
    expect(pipAmount(1)).toBe(1);
    expect(dominantStage(0)).toBe("sculpture");
    expect(dominantStage(0.223)).toBe("pads");
    expect(dominantStage(1)).toBe("perception");
  });

  it("crossfades without dropping the view", () => {
    for (let step = 0; step <= 10; step += 1) {
      const weights = stageWeights(step / 10);
      const sum = STAGE_IDS.reduce((total, id) => total + weights[id], 0);
      expect(sum).toBeCloseTo(1, 6);
    }
  });
});
