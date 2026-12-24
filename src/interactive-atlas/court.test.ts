import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COURT, COURT_COPY, COURT_SIGN, GRAIL, courtPrompt } from "./court";
import { MOTHER_HEARTH_DEDICATION, QUARTET, XTRINSIC, XTRINSIC_HREF } from "./xtrinsic-station";
import { LAYOUT, PATHS, PLACES, projectOut } from "./world";

describe("Court of Perception", () => {
  it("stands east of Hollow Genius and leaves the quartet at the north station", () => {
    expect(XTRINSIC).toEqual({ x: 42, y: 0, z: 214, block: 3.8, reach: 14 });
    expect("xtrinsic" in PLACES).toBe(false);
    expect("court" in PLACES).toBe(false);
    expect("grail" in PLACES).toBe(false);
    const hall = PLACES["hollow-genius"];
    expect(hall.x).toBeCloseTo(-36 * LAYOUT, 5);
    expect(hall.z).toBeCloseTo(4 * LAYOUT, 5);
    expect(COURT).toMatchObject({ x: -185, z: 26 });
    expect(Math.hypot(COURT.x - hall.x, COURT.z - hall.z)).toBeGreaterThan(hall.block + COURT.block + 8);
    const door = { x: hall.x, z: hall.z + hall.block + 3 };
    expect(Math.hypot(door.x - COURT.x, door.z - COURT.z)).toBeGreaterThan(COURT.block + 6);
    expect(Math.hypot(door.x - COURT_SIGN.x, door.z - COURT_SIGN.z)).toBeGreaterThan(COURT_SIGN.block + 6);
    expect(Math.hypot(GRAIL.x - COURT.x, GRAIL.z - COURT.z)).toBeGreaterThan(COURT.block + GRAIL.block + 4);
    expect(GRAIL.x).toBeGreaterThan(COURT.x);
    for (const id of Object.keys(PLACES) as Array<keyof typeof PLACES>) {
      const place = PLACES[id];
      for (const mark of [COURT, GRAIL, COURT_SIGN]) {
        expect(Math.hypot(mark.x - place.x, mark.z - place.z)).toBeGreaterThan(place.block + mark.block + 2);
      }
    }
    expect(Math.hypot(XTRINSIC.x - COURT.x, XTRINSIC.z - COURT.z)).toBeGreaterThan(XTRINSIC.block + COURT.block + 20);
    const hallPath = PATHS.find((path) => path.pts.at(-1)?.[0] === hall.x && path.pts.at(-1)?.[2] === hall.z);
    expect(hallPath?.pts[0]).toEqual([-26 * LAYOUT, 0, 26 * LAYOUT]);
    const north = PATHS.find((path) => path.pts.some((pt) => pt[0] === 42 && pt[2] === 214));
    expect(north?.pts).toEqual([[0, 0, 186], [22, 0, 200], [42, 0, 214]]);
    const branch = PATHS.find((path) => path.pts.some((pt) => pt[0] === -185 && pt[2] === 26));
    expect(branch?.pts[0]).toEqual([-34 * LAYOUT, 0, 16 * LAYOUT]);
    expect(branch?.pts.at(-1)).toEqual([-185, 0, 26]);
    expect(PATHS.some((path) => path.pts.at(-1)?.[0] === -148 && path.pts.at(-1)?.[2] === 26)).toBe(true);
  });

  it("answers at the court and not at the hall door", () => {
    expect(courtPrompt({ x: COURT.x, z: COURT.z + 6 })).toBe(true);
    expect(courtPrompt({ x: COURT_SIGN.x, z: COURT_SIGN.z })).toBe(true);
    expect(courtPrompt({ x: PLACES["hollow-genius"].x, z: PLACES["hollow-genius"].z + 8 })).toBe(false);
    expect(courtPrompt(null)).toBe(false);
    expect(COURT_COPY.texture).toMatch(/Shape from texture/);
    expect(COURT_COPY.shading).toMatch(/Shape from shading/);
    expect(COURT_COPY.grail).toMatch(/reserved/i);
  });

  it("keeps Mother Hearth's stele and records the dedication", () => {
    const mary = QUARTET.find((seat) => seat.id === "mary");
    expect(mary).toMatchObject({ name: "Mother Hearth", x: -2.85, z: 0 });
    expect(MOTHER_HEARTH_DEDICATION).toBe("For Mary Ann, who made the world feel like home\nbefore I ever wondered about its shape.\nMrY Labs — Christmas 2026.");
    expect(XTRINSIC_HREF).toBe("/observatory/apollo17?from=interactive-atlas");
    const atlas = readFileSync("src/interactive-atlas/InteractiveAtlas.tsx", "utf8");
    expect(atlas.split("to={XTRINSIC_HREF}").length - 1).toBe(2);
    expect(atlas).toContain('to="/observatory/higher-dimensional/hollow-genius?from=interactive-atlas"');
    expect(COURT_COPY.grail).toMatch(/reserved/i);
  });

  it("does not let the walker stand inside the reserved plinth", () => {
    const pushed = projectOut(GRAIL.x + 0.25, GRAIL.z, 0, 1);
    expect(Math.hypot(pushed.x - GRAIL.x, pushed.z - GRAIL.z)).toBeGreaterThanOrEqual(GRAIL.block - 1e-6);
  });
});
