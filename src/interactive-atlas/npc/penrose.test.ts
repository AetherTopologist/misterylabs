import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DOME_FLOOR_Y, onObservationFloor, WALK_R } from "../dome-floor";
import { EXHIBITS } from "../destinations";
import { projectOut } from "../world";
import { CONFORMAL_GATE, faceYaw, GATE_FACE, PAULI, PAULI_ALTAR, PENROSE, PENROSE_FACE } from "./place";
import { penrose, pickSequence } from "./npcs";
import { emptySave } from "./persist";

describe("NPC-003 Jedi Penrose and the Conformal Gate", () => {
  it("stands on the west side of the disc, clear of Pauli and the centerline", () => {
    expect(PENROSE.y).toBe(DOME_FLOOR_Y);
    expect(CONFORMAL_GATE.y).toBe(DOME_FLOOR_Y);
    expect(onObservationFloor(PENROSE.x, PENROSE.z)).toBe(true);
    expect(onObservationFloor(CONFORMAL_GATE.x, CONFORMAL_GATE.z)).toBe(true);
    expect(PENROSE.x).toBeLessThan(-1);
    expect(CONFORMAL_GATE.x).toBeLessThan(PENROSE.x);
    expect(Math.hypot(PENROSE.x, PENROSE.z)).toBeLessThan(WALK_R - 1);
    expect(Math.hypot(CONFORMAL_GATE.x, CONFORMAL_GATE.z)).toBeLessThan(WALK_R - 1);
    expect(Math.hypot(PENROSE.x - PAULI.x, PENROSE.z - PAULI.z)).toBeGreaterThan(PENROSE.block + PAULI.block + 4);
    expect(Math.hypot(CONFORMAL_GATE.x - PAULI_ALTAR.x, CONFORMAL_GATE.z - PAULI_ALTAR.z)).toBeGreaterThan(8);
    const between = Math.hypot(CONFORMAL_GATE.x - PENROSE.x, CONFORMAL_GATE.z - PENROSE.z);
    expect(between).toBeGreaterThan(PENROSE.reach + CONFORMAL_GATE.reach);
    for (let z = 18; z >= -8; z -= 1) {
      const step = projectOut(0, z, 0, -1);
      expect(Math.abs(step.x)).toBeLessThan(0.05);
    }
    const body = projectOut(PENROSE.x + 0.2, PENROSE.z, 1, 0);
    expect(Math.hypot(body.x - PENROSE.x, body.z - PENROSE.z)).toBeGreaterThanOrEqual(PENROSE.block - 0.05);
    const monument = projectOut(CONFORMAL_GATE.x + 0.3, CONFORMAL_GATE.z, 1, 0);
    expect(Math.hypot(monument.x - CONFORMAL_GATE.x, monument.z - CONFORMAL_GATE.z)).toBeGreaterThanOrEqual(CONFORMAL_GATE.block - 0.05);
  });

  it("faces the court, and the reaches do not stack", () => {
    const yaw = faceYaw(PENROSE.x, PENROSE.z, PENROSE_FACE.x, PENROSE_FACE.z);
    const dx = PENROSE_FACE.x - PENROSE.x;
    const dz = PENROSE_FACE.z - PENROSE.z;
    expect(Math.sin(yaw) * dx + Math.cos(yaw) * dz).toBeGreaterThan(0);
    const gateYaw = faceYaw(CONFORMAL_GATE.x, CONFORMAL_GATE.z, GATE_FACE.x, GATE_FACE.z);
    expect(Number.isFinite(gateYaw)).toBe(true);
    const spot = { x: -7.2, z: 1.2 };
    const gate = Math.hypot(spot.x - CONFORMAL_GATE.x, spot.z - CONFORMAL_GATE.z);
    const guardian = Math.hypot(spot.x - PENROSE.x, spot.z - PENROSE.z);
    expect(gate).toBeLessThan(CONFORMAL_GATE.reach);
    expect(gate).toBeGreaterThan(CONFORMAL_GATE.block);
    expect(guardian).toBeGreaterThan(PENROSE.reach);
  });

  it("is not an exhibit, and the seal is not a descent", () => {
    expect("penrose" in EXHIBITS).toBe(false);
    expect("evert" in EXHIBITS).toBe(false);
    expect(penrose.radius).toBe(PENROSE.reach);
    expect(penrose.realityUnlock.implemented).toBe(false);
    expect(penrose.attribution).toContain("Not Roger Penrose");
    expect(penrose.idlePortrait).toContain("npc/jedi-penrose-portrait.webp");
    expect(penrose.talkAnimation).toBe(penrose.idlePortrait);
    expect(penrose.billboard).toBeUndefined();
  });

  it("speaks the introduction, then the sealed return, and keeps the questions", () => {
    const intro = pickSequence(penrose, emptySave());
    expect(intro.id).toBe("intro");
    expect(intro.lines[0]).toBe("Ah. Another traveler attempting to determine which side of reality they inhabit.");
    expect(intro.lines.at(-1)).toContain("clocks, its rulers and its physical scale");
    const talked = { ...emptySave(), npcs: { penrose: { introCompleted: true, timesTalked: 1 } } };
    const back = pickSequence(penrose, talked);
    expect(back.id).toBe("return");
    expect(back.lines[0]).toBe("The gate remains sealed.");
    expect(back.lines.at(-1)).toContain("larger on the inside");
    expect(penrose.topics?.map((topic) => topic.id)).toEqual(["light", "evert", "vacuum", "enter"]);
    expect(penrose.topics?.find((topic) => topic.id === "enter")?.lines[0]).toBe("Not yet.");
    expect(penrose.topics?.find((topic) => topic.id === "light")?.lines.join(" ")).toContain("silhouette");
  });

  it("ships a cropped plate and a poster, not the raw master", () => {
    const portrait = readFileSync(resolve(process.cwd(), "public/npc/jedi-penrose-portrait.webp"));
    const poster = readFileSync(resolve(process.cwd(), "public/evert/jedi-penrose-poster.webp"));
    expect(portrait.subarray(0, 4).toString()).toBe("RIFF");
    expect(portrait.subarray(8, 12).toString()).toBe("WEBP");
    expect(poster.subarray(8, 12).toString()).toBe("WEBP");
    expect(portrait.byteLength).toBeGreaterThan(40_000);
    expect(portrait.byteLength).toBeLessThan(400_000);
    expect(poster.byteLength).toBeLessThan(700_000);
    const gate = readFileSync(resolve(process.cwd(), "src/interactive-atlas/conformal-gate.ts"), "utf8");
    expect(gate).toContain("GET INSIDe.");
    expect(gate).toContain("COMING SOON");
    expect(gate).toContain("The boundary is measurable.");
    expect(gate).toContain("conformal-gate-seal");
    expect(gate).toContain("not a sphere eversion");
  });
});
