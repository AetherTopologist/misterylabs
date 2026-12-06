import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { EXHIBITS } from "../destinations";
import { PLACES, projectOut } from "../world";
import { TERRACE_IN, TERRACE_OUT } from "../terrace";
import { halpatine, pickSequence } from "./npcs";
import { FLAT_MOON_GATE, HALPATINE } from "./place";
import { emptySave, noteMilestone, SAVE_KEY } from "./persist";

describe("NPC-001 Halpatine", () => {
  afterEach(() => localStorage.removeItem(SAVE_KEY));

  it("stands off the centerline and clear of Prometheus and PRIME", () => {
    expect(HALPATINE.x).toBeGreaterThan(8);
    expect(Math.hypot(HALPATINE.x - PLACES.prometheus.x, HALPATINE.z - PLACES.prometheus.z)).toBeGreaterThan(PLACES.prometheus.block + HALPATINE.block + 6);
    expect(Math.hypot(HALPATINE.x - PLACES.prime.x, HALPATINE.z - PLACES.prime.z)).toBeGreaterThan(PLACES.prime.block + HALPATINE.block + 6);
    for (let z = 158; z <= 210; z += 1) {
      expect(Math.abs(projectOut(0, z, 0, -1).x)).toBeLessThan(0.05);
    }
    const blocked = projectOut(HALPATINE.x, HALPATINE.z - 0.2, 0, -1);
    expect(Math.hypot(blocked.x - HALPATINE.x, blocked.z - HALPATINE.z)).toBeGreaterThanOrEqual(HALPATINE.block - 0.02);
  });

  it("is not an exhibit and not on the fair map", () => {
    expect("halpatine" in EXHIBITS).toBe(false);
    expect("flat-moon" in EXHIBITS).toBe(false);
    expect("halpatine" in PLACES).toBe(false);
    expect(halpatine.realityUnlock.implemented).toBe(false);
    expect(halpatine.attribution).toContain("Not Hal Puthoff");
  });

  it("hides the Flat Moon gate on the north terrace", () => {
    const r = Math.hypot(FLAT_MOON_GATE.x, FLAT_MOON_GATE.z);
    expect(r).toBeGreaterThan(TERRACE_IN);
    expect(r).toBeLessThan(TERRACE_OUT);
    expect(FLAT_MOON_GATE.z).toBeLessThan(-90);
  });

  it("picks survey, then discovery, then return, then intro", () => {
    const fresh = emptySave();
    expect(pickSequence(halpatine, fresh).id).toBe("intro");
    const talked = { ...fresh, npcs: { halpatine: { introCompleted: true, timesTalked: 1 } } };
    expect(pickSequence(halpatine, talked).id).toBe("return");
    const seen = { ...talked, milestones: { ...talked.milestones, flatMoonDiscovered: true } };
    expect(pickSequence(halpatine, seen).id).toBe("discovered");
    const surveyed = { ...seen, milestones: { ...seen.milestones, distanceSurveyCompleted: true } };
    expect(pickSequence(halpatine, surveyed).id).toBe("survey");
  });

  it("does not mark the survey when only the instrument was opened", () => {
    const opened = noteMilestone("flat-moon");
    expect(opened.milestones.flatMoonDiscovered).toBe(true);
    expect(opened.milestones.distanceSurveyCompleted).toBe(false);
    expect(noteMilestone("distance-survey").milestones.distanceSurveyCompleted).toBe(true);
  });

  it("resets an unknown save version", () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 9, mute: true, milestones: { distanceSurveyCompleted: true } }));
    expect(noteMilestone("flat-moon").milestones.distanceSurveyCompleted).toBe(false);
  });
});

describe("flat moon record", () => {
  it("keeps the straight rows on the analytic cap and does not invent plate MAE", () => {
    const file = JSON.parse(readFileSync(resolve(process.cwd(), "public/flat-moon/doe-lunar-distance.json"), "utf8"));
    expect(file.model).toBe("flat-moon-wrapped-toy");
    expect(file.notALunarClaim).toBe(true);
    expect(file.includesPlateMae).toBe(false);
    for (const distance of [4, 8, 16, 32, 64, 128, 221]) {
      const row = file.rows.find((item: { distance: number; label: string }) => item.distance === distance && item.label === "conventional");
      expect(row.analyticCap).toBeCloseTo(0.5 * (1 - 1 / distance), 6);
      expect(row.continuousDeg).toBeCloseTo((Math.acos(1 / distance) * 180) / Math.PI, 4);
      expect(row.limbDeg).toBeCloseTo((2 * Math.asin(1 / distance) * 180) / Math.PI, 4);
      expect(row.flag).toBe(false);
      expect(row.stopped).toBe("straight");
      expect(row.accepted).toBe(false);
    }
    for (const row of file.rows) {
      if (row.accepted) {
        expect(row.gain).toBeGreaterThan(0.002);
        expect(Math.abs(row.deviation)).toBeLessThan(row.tolerance);
        expect(row.stopped === "jump" || row.stopped === "fold").toBe(false);
      }
      if (row.continuousDeg < 179.95) expect(String(row.note).includes("pole-to-pole")).toBe(false);
    }
  });
});
