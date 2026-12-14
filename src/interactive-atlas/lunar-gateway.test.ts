import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { flatDiscCap, setMonumentCap } from "./monument-cap";
import { inTerrace } from "./terrace";
import { projectOut } from "./world";
import { emptySave, noteMilestone, SAVE_KEY } from "./npc/persist";
import { FLAT_MOON_GATE } from "./npc/place";
import {
  GATEWAY_BLOCK,
  GATEWAY_DISC_R,
  clearGatewayBoom,
  lunarGatewaySolid,
  moonPrompt,
  resetGatewayCache,
  setLunarGatewaySolid,
} from "./lunar-gate";
import { buildLunarGateway } from "./lunar-gateway";

describe("FM-R4 lunar gateway", () => {
  afterEach(() => {
    localStorage.removeItem(SAVE_KEY);
    resetGatewayCache();
    setMonumentCap(null);
  });

  it("stays dark until Halpatine has spoken, and discovery is not a survey", () => {
    const near = { x: FLAT_MOON_GATE.x, z: FLAT_MOON_GATE.z + 6 };
    const far = { x: FLAT_MOON_GATE.x, z: FLAT_MOON_GATE.z + 20 };
    expect(moonPrompt(near, emptySave())).toBe(false);
    const lunar = buildLunarGateway("/flat-moon/moon-apollo.jpg");
    lunar.tick(0, true);
    expect(lunar.group.visible).toBe(false);
    expect(lunarGatewaySolid()).toBe(false);

    const talked = {
      ...emptySave(),
      npcs: { halpatine: { introCompleted: true, timesTalked: 1 } },
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(talked));
    lunar.tick(0, true);
    expect(lunar.group.visible).toBe(true);
    expect(lunarGatewaySolid()).toBe(true);
    expect(moonPrompt(near, talked)).toBe(true);
    expect(moonPrompt(far, talked)).toBe(false);

    resetGatewayCache();
    localStorage.removeItem(SAVE_KEY);
    const opened = noteMilestone("flat-moon");
    expect(opened.milestones.flatMoonDiscovered).toBe(true);
    expect(opened.milestones.distanceSurveyCompleted).toBe(false);
    expect(moonPrompt(near, opened)).toBe(true);
    lunar.dispose();
  });

  it("is a flat circle with a plaque, and not a sphere or a new light", () => {
    const lunar = buildLunarGateway("/flat-moon/moon-apollo.jpg");
    const disc = lunar.group.getObjectByName("lunar-disc") as THREE.Mesh;
    expect(disc.geometry.type).toBe("CircleGeometry");
    expect((disc.geometry as THREE.CircleGeometry).parameters.radius).toBe(GATEWAY_DISC_R);
    expect((disc.material as THREE.MeshBasicMaterial).side).toBe(THREE.DoubleSide);
    disc.geometry.computeBoundingBox();
    const box = disc.geometry.boundingBox!;
    expect(box.max.z - box.min.z).toBeCloseTo(0, 5);
    for (const name of ["lunar-base", "lunar-pillar", "lunar-lintel", "lunar-rim", "lunar-halo", "lunar-plaque"]) {
      expect(lunar.group.getObjectByName(name)).toBeTruthy();
    }
    lunar.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) expect(mesh.geometry.type).not.toBe("SphereGeometry");
      expect((obj as THREE.Light).isLight).toBeFalsy();
    });
    const src = readFileSync(resolve(process.cwd(), "src/interactive-atlas/lunar-gateway.ts"), "utf8");
    expect(src).toContain("THE FLAT MOON");
    expect(src).toContain("Emperor Halpatine's Optical Deception");
    expect(src).toContain("AS11-44-6667");
    expect(src).not.toContain("SphereGeometry");
    expect(src).not.toContain("new THREE.PointLight");
    const photo = readFileSync(resolve(process.cwd(), "public/flat-moon/moon-apollo.jpg"));
    expect(photo.subarray(0, 2).toString("hex")).toBe("ffd8");
    expect(photo.length).toBeGreaterThan(50_000);
    lunar.dispose();
  });

  it("blocks the disc once solid and still leaves a walk around the terrace", () => {
    setMonumentCap(flatDiscCap(13.103));
    setLunarGatewaySolid(false);
    const open = projectOut(0.2, -106, 0, 0);
    expect(Math.hypot(open.x - 0.2, open.z + 106)).toBeLessThan(1);

    setLunarGatewaySolid(true);
    const pushed = projectOut(0.2, -104, 0, -1);
    expect(Math.hypot(pushed.x - FLAT_MOON_GATE.x, pushed.z - FLAT_MOON_GATE.z)).toBeGreaterThanOrEqual(GATEWAY_BLOCK - 0.05);
    const side = projectOut(6, -106, 0, 0);
    expect(Math.hypot(side.x - FLAT_MOON_GATE.x, side.z - FLAT_MOON_GATE.z)).toBeGreaterThan(GATEWAY_BLOCK);
    expect(inTerrace(side.x, side.z)).toBe(true);

    const pulled = clearGatewayBoom(0, -100, { x: 0, y: 8, z: -106 });
    expect(Math.hypot(pulled.x, pulled.z + 106)).toBeGreaterThanOrEqual(GATEWAY_BLOCK + 0.5);
    setLunarGatewaySolid(false);
    expect(clearGatewayBoom(0, -100, { x: 0, y: 8, z: -106 })).toEqual({ x: 0, y: 8, z: -106 });
  });
});
