import { describe, expect, it } from "vitest";
import {
  STAGE_IDS,
  dominantStage,
  fingertipGapPx,
  padClose,
  pipAmount,
  stageWeights,
  thumbDegrees,
} from "./stages";

describe("descent direction", () => {
  it("decreases the measured fingertip gap as descent increases", () => {
    const open = fingertipGapPx(thumbDegrees(0));
    const seed = fingertipGapPx(0);
    const near = fingertipGapPx(thumbDegrees(1));
    expect(thumbDegrees(0)).toBeCloseTo(3.5, 5);
    expect(thumbDegrees(1)).toBeCloseTo(-1.5, 5);
    expect(open).toBeGreaterThan(seed);
    expect(seed).toBeGreaterThan(near);
    let previous = open;
    for (let step = 1; step <= 20; step += 1) {
      const next = fingertipGapPx(thumbDegrees(step / 20));
      expect(next).toBeLessThanOrEqual(previous + 1e-6);
      previous = next;
    }
  });

  it("reopens that same gap when the descent is scrubbed backward", () => {
    const forward = fingertipGapPx(thumbDegrees(0.1));
    const back = fingertipGapPx(thumbDegrees(0));
    expect(back).toBeGreaterThan(forward);
  });

  it("keeps the sculpture full at arm's length and insets it once the pads take over", () => {
    expect(pipAmount(0)).toBe(0);
    expect(pipAmount(1)).toBe(1);
    expect(dominantStage(0)).toBe("sculpture");
    expect(dominantStage(0.223)).toBe("pads");
    expect(dominantStage(1)).toBe("perception");
  });

  it("slides the macro plates closed without a jump, then holds", () => {
    expect(padClose(0)).toBe(0);
    expect(padClose(1)).toBe(1);
    let previous = padClose(0);
    for (let step = 1; step <= 20; step += 1) {
      const next = padClose(step / 20);
      expect(next).toBeGreaterThanOrEqual(previous - 1e-9);
      previous = next;
    }
  });

  it("crossfades without dropping the view", () => {
    for (let step = 0; step <= 10; step += 1) {
      const weights = stageWeights(step / 10);
      const sum = STAGE_IDS.reduce((total, id) => total + weights[id], 0);
      expect(sum).toBeCloseTo(1, 6);
    }
  });
});
