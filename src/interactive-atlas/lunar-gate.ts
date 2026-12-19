import type { AtlasSave } from "./npc/types";
import { FLAT_MOON_GATE } from "./npc/place";
import { loadSave, SAVE_KEY } from "./npc/persist";

/** Disc radius. A circle, not a sphere. */
export const GATEWAY_DISC_R = 1.85;

/**
 * Walker cylinder once the gateway is solid.
 * Wide enough to keep a body off the disc, narrow enough that the terrace
 * beside it (x ≈ 6) stays open.
 */
export const GATEWAY_BLOCK = 2.35;

const CAMERA_CLEAR = GATEWAY_BLOCK + 0.55;

let solid = false;

export function setLunarGatewaySolid(next: boolean) {
  solid = next;
}

export function lunarGatewaySolid() {
  return solid;
}

/** The existing save. No second unlock flag. */
export function gatewayRevealed(save: AtlasSave) {
  return Boolean(save.npcs.halpatine?.introCompleted) || save.milestones.flatMoonDiscovered;
}

export function moonPrompt(walker: { x: number; z: number } | null, save: AtlasSave) {
  if (!walker || !gatewayRevealed(save)) return false;
  return Math.hypot(walker.x - FLAT_MOON_GATE.x, walker.z - FLAT_MOON_GATE.z) <= FLAT_MOON_GATE.reach;
}

/**
 * Pull a follow camera out of the solid gateway.
 * No-op while the deck is still empty.
 */
export function clearGatewayBoom(x: number, z: number, boom: { x: number; y: number; z: number }) {
  if (!solid) return boom;
  const dx = boom.x - FLAT_MOON_GATE.x;
  const dz = boom.z - FLAT_MOON_GATE.z;
  const d = Math.hypot(dx, dz);
  if (d >= CAMERA_CLEAR) return boom;
  let nx = d < 1e-4 ? boom.x - x : dx;
  let nz = d < 1e-4 ? boom.z - z : dz;
  const len = Math.hypot(nx, nz);
  if (len < 1e-4) {
    nx = 1;
    nz = 0;
  } else {
    nx /= len;
    nz /= len;
  }
  return {
    x: FLAT_MOON_GATE.x + nx * CAMERA_CLEAR,
    y: boom.y,
    z: FLAT_MOON_GATE.z + nz * CAMERA_CLEAR,
  };
}

let cachedRaw: string | null = null;
let cachedRevealed = false;

/** Parse the save only when the stored string changes. */
export function readGatewayReveal() {
  if (typeof localStorage === "undefined") return gatewayRevealed(loadSave());
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw === cachedRaw) return cachedRevealed;
  cachedRaw = raw;
  cachedRevealed = gatewayRevealed(loadSave());
  return cachedRevealed;
}

export function resetGatewayCache() {
  cachedRaw = null;
  cachedRevealed = false;
  solid = false;
}
