import { DOME_FLOOR_Y } from "../dome-floor";

/** East of the front-court centerline, south of Prometheus, clear of the stair. Not an exhibit. */
export const HALPATINE = { x: 16, y: 0, z: 198, block: 1.2, reach: 8 };

/** North terrace, behind the cenotaph. Not a map marker. The gateway cylinder is separate, and only after the reveal. */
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

/**
 * West of the nave: left when the south stair is behind you.
 * Clear of Pauli, the altar, and the centerline.
 */
export const PENROSE = { x: -4.7, y: DOME_FLOOR_Y, z: 5.35, block: 0.85, reach: 2.55 };

/** The portrait faces the south mouth, not the wall. */
export const PENROSE_FACE = { x: 0, z: 12 };

/**
 * Further west and deeper than Penrose, so the mouth, the pier, and Pauli stay open.
 * The threshold is a seal. The block is the monument, not a new hall.
 */
export const CONFORMAL_GATE = { x: -8.15, y: DOME_FLOOR_Y, z: -0.85, block: 1.45, reach: 2.7 };

/** The gate's front looks back toward the court between the center and Penrose. */
export const GATE_FACE = { x: -3.2, z: 4.2 };

/** Local +Z after this yaw points from (x, z) toward (tx, tz). */
export function faceYaw(x: number, z: number, tx: number, tz: number) {
  return Math.atan2(tx - x, tz - z);
}

export const NPC_PLACES = {
  halpatine: HALPATINE,
  pauli: PAULI,
  penrose: PENROSE,
} as const;
