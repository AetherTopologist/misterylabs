import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DOME_FLOOR_Y, onObservationFloor, WALK_R } from "../dome-floor";
import { stairHeight } from "../ascent";
import { catalog } from "../../instruments/liminal-grey/catalog";
import { EXHIBITS } from "../destinations";
import { projectOut } from "../world";
import { HALPATINE, PAULI, PAULI_ALTAR } from "./place";
import { halpatine, pauli, pickSequence } from "./npcs";
import { emptySave } from "./persist";

describe("NPC-002 Pauli the Exclusioner", () => {
  it("stands on the observation disc, right of the axis, beside the altar", () => {
    expect(PAULI.y).toBe(DOME_FLOOR_Y);
    expect(PAULI_ALTAR.y).toBe(DOME_FLOOR_Y);
    expect(onObservationFloor(PAULI.x, PAULI.z)).toBe(true);
    expect(onObservationFloor(PAULI_ALTAR.x, PAULI_ALTAR.z)).toBe(true);
    expect(PAULI.x).toBeGreaterThan(0.8);
    expect(PAULI_ALTAR.x).toBeGreaterThan(PAULI.x);
    expect(Math.hypot(PAULI.x, PAULI.z)).toBeGreaterThan(3.4);
    expect(Math.hypot(PAULI.x, PAULI.z)).toBeLessThan(WALK_R - 1);
    expect(Math.hypot(PAULI_ALTAR.x, PAULI_ALTAR.z)).toBeGreaterThan(6);
    expect(Math.hypot(PAULI_ALTAR.x, PAULI_ALTAR.z)).toBeLessThan(WALK_R - 1);
    expect(Math.hypot(PAULI_ALTAR.x - PAULI.x, PAULI_ALTAR.z - PAULI.z)).toBeGreaterThan(PAULI.block + PAULI_ALTAR.block);
    expect(stairHeight(PAULI.x, PAULI.z)).toBeCloseTo(DOME_FLOOR_Y, 3);
    expect(HALPATINE).toEqual({ x: 16, y: 0, z: 198, block: 1.2, reach: 8 });
  });

  it("blocks the altar and the guardian without closing the centerline", () => {
    for (let z = 18; z >= -8; z -= 1) {
      const step = projectOut(0, z, 0, -1);
      expect(Math.abs(step.x)).toBeLessThan(0.05);
    }
    const into = projectOut(PAULI_ALTAR.x, PAULI_ALTAR.z + 0.4, 0, -1);
    expect(Math.hypot(into.x - PAULI_ALTAR.x, into.z - PAULI_ALTAR.z)).toBeGreaterThanOrEqual(PAULI_ALTAR.block - 0.05);
    const body = projectOut(PAULI.x + 0.2, PAULI.z, 1, 0);
    expect(Math.hypot(body.x - PAULI.x, body.z - PAULI.z)).toBeGreaterThanOrEqual(PAULI.block - 0.05);
  });

  it("is not an exhibit, and the floor ring is not a descent", () => {
    expect("pauli" in EXHIBITS).toBe(false);
    expect(pauli.radius).toBe(PAULI.reach);
    expect(pauli.realityUnlock.implemented).toBe(false);
    expect(pauli.attribution).toContain("Not Wolfgang Pauli");
    expect(pauli.billboard).toContain("npc/pauli-exclusioner.webp");
    expect(pauli.idlePortrait).toContain("babel/pauli-exclusioner.jpg");
    expect(pauli.talkAnimation).toBe(pauli.idlePortrait);
  });

  it("speaks the sealed-tower introduction, then the return line", () => {
    const fresh = emptySave();
    const intro = pickSequence(pauli, fresh);
    expect(intro.id).toBe("intro");
    expect(intro.lines.join(" ")).toContain("The tower beneath us remains sealed");
    expect(intro.lines.join(" ")).toContain("Liminal Grey");
    const talked = { ...fresh, npcs: { pauli: { introCompleted: true, timesTalked: 1 } } };
    expect(pickSequence(pauli, talked).lines[0]).toBe("Have you found another bridge, observer? Or merely another resemblance?");
  });

  it("points Halpatine's return branch inside, without replacing the survey", () => {
    const talked = { ...emptySave(), npcs: { halpatine: { introCompleted: true, timesTalked: 1 } } };
    const back = pickSequence(halpatine, talked);
    expect(back.id).toBe("return");
    expect(back.lines.at(-1)).toContain("guardian inside the cenotaph");
    const surveyed = { ...talked, milestones: { flatMoonDiscovered: true, distanceSurveyCompleted: true } };
    expect(pickSequence(halpatine, surveyed).id).toBe("survey");
  });

  it("reseats onto the loaded production cap instead of a second cenotaph", () => {
    const scene = readFileSync(resolve(process.cwd(), "src/interactive-atlas/scene.ts"), "utf8");
    expect(scene).toContain("seatPauli(reg.discY ?? DOME_FLOOR_Y)");
    expect(scene).not.toContain("mountCenotaph");
    expect(scene).toContain("buildPauliAltar");
  });

  it("keeps the grimoire counts frozen", () => {
    expect(catalog.counts.concepts).toBe(394);
    expect(catalog.counts.qualification?.indexed).toBe(316);
    expect(catalog.counts.qualification?.liminal_qualified).toBe(43);
    expect(catalog.counts.qualification?.ambiguous_held).toBe(35);
    expect(catalog.concepts).toHaveLength(394);
  });

  it("ships a transparent billboard cutout, not Halpatine's plate", () => {
    const file = readFileSync(resolve(process.cwd(), "public/npc/pauli-exclusioner.webp"));
    expect(file.subarray(0, 4).toString()).toBe("RIFF");
    expect(file.subarray(8, 12).toString()).toBe("WEBP");
    expect(file.byteLength).toBeGreaterThan(40_000);
    expect(file.byteLength).toBeLessThan(1_500_000);
    expect(file.includes(Buffer.from("halpatine"))).toBe(false);
  });
});
