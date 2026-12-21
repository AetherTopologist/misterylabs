import { describe, expect, it } from "vitest";
import { HALPATINE } from "./npc/place";
import { PLACES } from "./world";
import { KEEPER_ATTRIBUTION, KEEPER_VERSE, QUARTET, XTRINSIC, xtrinsicPrompt } from "./xtrinsic-station";

describe("X-trinsic station", () => {
  it("stands clear of the front-court monuments", () => {
    for (const id of ["prometheus", "prime", "hydrogen"] as const) {
      const place = PLACES[id];
      expect(Math.hypot(XTRINSIC.x - place.x, XTRINSIC.z - place.z)).toBeGreaterThan(place.block + XTRINSIC.block + 4);
    }
    expect(Math.hypot(XTRINSIC.x - HALPATINE.x, XTRINSIC.z - HALPATINE.z)).toBeGreaterThan(HALPATINE.block + XTRINSIC.block + 4);
    expect("xtrinsic" in PLACES).toBe(false);
  });

  it("answers only inside its own reach", () => {
    expect(xtrinsicPrompt({ x: XTRINSIC.x, z: XTRINSIC.z + 8 })).toBe(true);
    expect(xtrinsicPrompt({ x: 0, z: 158 })).toBe(false);
    expect(xtrinsicPrompt(null)).toBe(false);
  });

  it("labels the verse as fiction", () => {
    expect(KEEPER_VERSE).toContain("Gauss shall measure, Monge shall turn");
    expect(KEEPER_VERSE).toContain("Neither red nor blue decree");
    expect(KEEPER_VERSE).toContain("Mother Earth or Mother Hearth?");
    expect(KEEPER_ATTRIBUTION.toLowerCase()).toContain("not a historical quotation");
  });

  it("seats the quartet around the marble, and not as an exhibit id", () => {
    expect(QUARTET.map((seat) => seat.quadrant)).toEqual([
      "Known known",
      "Known unknown",
      "Unknown known",
      "Unknown unknown",
    ]);
    expect(QUARTET.map((seat) => seat.name)).toEqual(["Monge", "Columbia", "Sagan", "Mother Hearth"]);
    expect(QUARTET.map((seat) => seat.id)).toEqual(["monge", "columbia", "sagan", "mary"]);
  });
});
