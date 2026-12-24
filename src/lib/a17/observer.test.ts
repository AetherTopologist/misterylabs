import { describe, expect, it } from "vitest";
import { buildBlock, exportTrials, imageClassUnique, LEDGER_NOTE, OBSERVER_LIMIT, scoreBlock, sharedAlbedo, trialsToCsv, baselineSpec, type TrialResponse } from "./observer";
import { materialRgb } from "./calibration";

describe("Sagan observer session", () => {
  it("repeats a seed and hides the answer inside the record, not the framing", () => {
    const a = buildBlock(7, 12);
    const b = buildBlock(7, 12);
    expect(a.map((item) => item.id)).toEqual(b.map((item) => item.id));
    expect(buildBlock(8, 12).map((item) => item.truth).join("")).not.toBe(a.map((item) => item.truth).join(""));
    const ambiguous = a.filter((item) => item.factor === "ambiguous-orthographic");
    expect(ambiguous.map((item) => item.truth).sort()).toEqual(["concave", "convex"]);
    for (const item of ambiguous) {
      expect(item.spec.projection).toBe("orthographic");
      expect(item.spec.angleDeg).toBe(0);
      expect(item.spec.shade).toBe("texture");
      expect(item.spec.texture).toBe("checker");
      expect(item.spec.compare).toBe(false);
    }
    const gains = new Set(a.map((item) => item.spec.displayGain));
    const apertures = new Set(a.map((item) => item.spec.aperture));
    expect(gains.size).toBe(1);
    expect(apertures.size).toBe(1);
    expect(sharedAlbedo()).toEqual(materialRgb());
    for (const item of ambiguous) expect(imageClassUnique(item.spec)).toBe(false);
    const perspective = baselineSpec("convex");
    expect(imageClassUnique(perspective)).toBe(true);
    expect(imageClassUnique(baselineSpec("plane", { projection: "orthographic", angleDeg: 28, shade: "texture" }))).toBe(true);
    expect(imageClassUnique(baselineSpec("convex", { projection: "orthographic", angleDeg: 0, shade: "shaded" }))).toBe(true);
  });

  it("scores a confusion matrix without transmitting anything about a person", () => {
    const stimuli = buildBlock(3, 8);
    const responses: TrialResponse[] = stimuli.map((item, index) => ({
      stimulusId: item.id,
      choice: index === 0 ? "indeterminate" : item.truth === "concave" ? "convex" : item.truth,
      confidence: index % 2 === 0 ? 0.9 : 0.4,
      rtMs: 800 + index,
    }));
    const ledger = scoreBlock(stimuli, responses);
    expect(ledger.n).toBe(stimuli.length);
    expect(ledger.indeterminate).toBe(1);
    expect(ledger.concaveCalledConvex).toBe(stimuli.filter((item, index) => index !== 0 && item.truth === "concave").length);
    expect(ledger.ambiguous).toBeGreaterThanOrEqual(2);
    const uniqueIndeterminate = stimuli.filter((item, index) => imageClassUnique(item.spec) && responses[index]?.choice === "indeterminate").length;
    expect(ledger.identifiable + ledger.ambiguous).toBe(ledger.n - uniqueIndeterminate);
    expect(LEDGER_NOTE).toMatch(/does not characterize a visitor as biased/i);
    expect(LEDGER_NOTE).toMatch(/uniquely supported one class/i);
    const rows = exportTrials(stimuli, responses);
    const csv = trialsToCsv(rows);
    expect(csv).toContain("truth");
    expect(csv).toContain("choice");
    expect(csv).toContain("imageUnique");
    expect(csv.toLowerCase()).not.toContain("email");
    expect(csv.toLowerCase()).not.toContain("name");
    expect(csv.toLowerCase()).not.toContain("bias");
    expect(JSON.stringify(rows)).not.toContain("server");
    expect(OBSERVER_LIMIT).toMatch(/not a validated psychological experiment/i);
    expect(OBSERVER_LIMIT).toMatch(/not a reproduction/i);
    expect(OBSERVER_LIMIT).toMatch(/not sent to a server/i);
  });

  it("does not treat an ambiguous picture as a misreading or a personal bias", () => {
    const stimuli = [
      { id: "a", spec: baselineSpec("concave", { projection: "orthographic" as const, angleDeg: 0, shade: "texture" as const, texture: "checker" as const }), truth: "concave" as const, factor: "ambiguous-orthographic" as const },
      { id: "b", spec: baselineSpec("convex"), truth: "convex" as const, factor: "baseline" as const },
    ];
    expect(imageClassUnique(stimuli[0].spec)).toBe(false);
    expect(imageClassUnique(stimuli[1].spec)).toBe(true);
    const ledger = scoreBlock(stimuli, [
      { stimulusId: "a", choice: "convex", confidence: 0.95, rtMs: 400 },
      { stimulusId: "b", choice: "plane", confidence: 0.2, rtMs: 500 },
    ]);
    expect(ledger.accuracy).toBe(0);
    expect(ledger.ambiguous).toBe(1);
    expect(ledger.ambiguousMatchedGeometry).toBe(0);
    expect(ledger.identifiable).toBe(1);
    expect(ledger.identifiableCorrect).toBe(0);
    expect(ledger.identifiableAccuracy).toBe(0);
    expect(ledger.concaveCalledConvex).toBe(1);
    expect(ledger.confidenceWhenWrong).toBeCloseTo(0.2);
    expect(ledger.confidenceWhenCorrect).toBeNull();
  });
});
