import { describe, expect, it } from "vitest";
import { EXPERIMENTS } from "../presentation";
import { CHAPTERS, DEPTHS, WINGS } from "./model";

describe("P-1 journey map", () => {
  it("has five chapters, four depths, and seven wings", () => {
    expect(CHAPTERS.map((c) => c.id)).toEqual(["formation", "orchestra", "continuum", "waters", "gap"]);
    expect([...DEPTHS]).toEqual(["visitor", "explorer", "engineer", "bureau"]);
    expect(WINGS.map((w) => w.id)).toEqual(["continuum", "waters", "captive-star", "schwinger", "temporal", "hard-problem", "wobbelwerk"]);
  });

  it("points every scene at a real experiment whose run mode matches access", () => {
    const scenes = CHAPTERS.flatMap((c) => c.scenes);
    for (const scene of scenes) {
      expect(scene.experimentId, scene.id).toBeTruthy();
      const exp = EXPERIMENTS.find((e) => e.id === scene.experimentId);
      expect(exp, scene.id).toBeTruthy();
      if (scene.access === "bureau") expect(exp!.run).toBe("bureau-only");
      if (scene.access === "none") expect(exp!.run).toBe("none");
      if (scene.access === "sealed") expect(["sync", "async"]).toContain(exp!.run);
    }
    expect(scenes.some((s) => s.id === "holdout")).toBe(true);
    expect(EXPERIMENTS.find((e) => e.id === "parting-the-waters")?.tier).toBe("not-implemented");
    expect(EXPERIMENTS.find((e) => e.id === "metric-engineering-gap")?.mustLabel.join(" ")).toMatch(/does not show that a source can be built/);
  });

  it("keeps the finite region a candidate domain and names the near-field failure", () => {
    const region = CHAPTERS.flatMap((c) => c.scenes).find((s) => s.id === "region");
    const exp = EXPERIMENTS.find((e) => e.id === region?.experimentId);
    expect(exp?.tier).not.toBe("reference-qualified");
    expect(exp?.failedGates.join(" ")).toMatch(/near field/i);
  });
});
