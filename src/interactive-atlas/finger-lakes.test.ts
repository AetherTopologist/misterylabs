import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COURT, FINGER_LAKES, FINGER_LAKES_HREF, GRAIL } from "./court";
import { MOTHER_HEARTH_DEDICATION, QUARTET, XTRINSIC_HREF } from "./xtrinsic-station";

describe("Finger Lakes at the Court of Perception", () => {
  it("adds a second entrance without moving X-trinsic, the quartet, or the grail", () => {
    expect(XTRINSIC_HREF).toBe("/observatory/apollo17?from=interactive-atlas");
    expect(FINGER_LAKES_HREF).toBe("/observatory/finger-lakes?from=interactive-atlas");
    expect(QUARTET.map((seat) => seat.name)).toEqual(["Monge", "Columbia", "Sagan", "Mother Hearth"]);
    expect(MOTHER_HEARTH_DEDICATION).toContain("For Mary Ann");
    expect(Math.hypot(FINGER_LAKES.x - COURT.x, FINGER_LAKES.z - COURT.z)).toBeGreaterThan(COURT.block);
    expect(Math.hypot(FINGER_LAKES.x - GRAIL.x, FINGER_LAKES.z - GRAIL.z)).toBeGreaterThan(GRAIL.block + FINGER_LAKES.block);
    const atlas = readFileSync("src/interactive-atlas/InteractiveAtlas.tsx", "utf8");
    expect(atlas.split("to={XTRINSIC_HREF}").length - 1).toBe(2);
    expect(atlas).toContain("to={FINGER_LAKES_HREF}");
    expect(atlas).toContain('to="/observatory/higher-dimensional/hollow-genius?from=interactive-atlas"');
  });
});
