import { DOME_FLOOR_Y } from "../dome-floor";

/** East of the front-court centerline, south of Prometheus, clear of the stair. Not an exhibit. */
export const HALPATINE = { x: 16, y: 0, z: 198, block: 1.2, reach: 8 };

/** North terrace, behind the cenotaph. Not a map marker and not a collision. */
export const FLAT_MOON_GATE = { x: 0, z: -106, reach: 8 };

/**
 * Observation disc, right of the axis when the south stair is behind you.
 * y is the disc, not the bowl. The block is a body, not a wall across the nave.
 */
export const PAULI = { x: 4.55, y: DOME_FLOOR_Y, z: 4.9, block: 0.85, reach: 2.6 };

/** Further right, and deeper, so the centerline and the south mouth stay open. */
export const PAULI_ALTAR = { x: 7.35, y: DOME_FLOOR_Y, z: 1.6, block: 1.05, reach: 2.55 };

/** Same altar. Scene and collision use this name. */
export const BABEL_ALTAR = PAULI_ALTAR;

/** Beside the approach, still on the disc. Not a second building. */
export const BABEL_SIGN = { x: 3.55, y: DOME_FLOOR_Y, z: 10.15, block: 0.42, reach: 0 };

export const NPC_PLACES = {
  halpatine: HALPATINE,
  pauli: PAULI,
} as const;
