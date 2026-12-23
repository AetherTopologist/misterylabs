import { describe, expect, it } from "vitest";
import { buildBlock, exportTrials, OBSERVER_LIMIT, scoreBlock, sharedAlbedo, trialsToCsv, type TrialResponse } from "./observer";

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
    expect(sharedAlbedo()).toEqual(sharedAlbedo());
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
    expect(ledger.matrix.convex.convex + ledger.matrix.concave.concave + ledger.matrix.plane.plane + ledger.matrix.convex.indeterminate + ledger.matrix.concave.indeterminate + ledger.matrix.plane.indeterminate + ledger.concaveCalledConvex).toBeGreaterThan(0);
    const rows = exportTrials(stimuli, responses);
    const csv = trialsToCsv(rows);
    expect(csv).toContain("truth");
    expect(csv).toContain("choice");
    expect(csv.toLowerCase()).not.toContain("email");
    expect(csv.toLowerCase()).not.toContain("name");
    expect(JSON.stringify(rows)).not.toContain("server");
    expect(OBSERVER_LIMIT).toMatch(/not a validated psychological experiment/i);
    expect(OBSERVER_LIMIT).toMatch(/not a reproduction/i);
    expect(OBSERVER_LIMIT).toMatch(/not sent to a server/i);
  });
});
