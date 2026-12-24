import type { ExhibitId } from "./destinations";
import { onObservationFloor } from "./dome-floor";
import { constrainCenotaph } from "./ascent";
import { BABEL_SIGN, CONFORMAL_GATE, FLAT_MOON_GATE, HALPATINE, PAULI, PAULI_ALTAR, PENROSE } from "./npc/place";
import { GATEWAY_BLOCK, lunarGatewaySolid } from "./lunar-gate";
import { XTRINSIC } from "./xtrinsic-station";
import { COURT, COURT_SIGN, FINGER_LAKES, GRAIL } from "./court";

/** One coordinate record for the fair. The scene, the walker, and the map all read this. */
export const LAYOUT = 6.6;
export const GROUND_R = 96 * LAYOUT;

/** Circular plinth of the native Cenotaph. The map draws this. */
export const CEN_FOOT = 122;

/** Walker stays outside the stair and plinth, except the south mouth. */
export const CEN_BLOCK = 130;

export const GROUND_WALK = GROUND_R * 0.92;

/** Front court, just beyond the stair, facing the sphere. */
export const FOOT = { x: 0, z: 158 };

export type Place = {
  x: number;
  y: number;
  z: number;
  /** Cylinder the walker cannot enter. */
  block: number;
  /** Distance at which the name and question appear. */
  reach: number;
};

export const PLACES: Record<ExhibitId, Place> = {
  hydrogen: { x: 36 * LAYOUT, y: 2.4, z: 18 * LAYOUT, block: 4.4, reach: 18 },
  triad: { x: -48 * LAYOUT, y: 2.2, z: 12 * LAYOUT, block: 5.4, reach: 20 },
  optics: { x: 38 * LAYOUT, y: 2.2, z: -28 * LAYOUT, block: 5.8, reach: 20 },
  xprimeray: { x: 8 * LAYOUT, y: 2.4, z: -42 * LAYOUT, block: 4.6, reach: 18 },
  bell: { x: -26 * LAYOUT, y: 4.2, z: -56 * LAYOUT, block: 5.4, reach: 20 },
  photon: { x: 54 * LAYOUT, y: 2.2, z: -10 * LAYOUT, block: 5.2, reach: 18 },
  // The western spur already ended on this court. Hollow Genius occupies it
  // instead of cutting a new avenue past the Cenotaph or the other halls.
  "hollow-genius": { x: -36 * LAYOUT, y: 2.35, z: 4 * LAYOUT, block: 5.2, reach: 18 },
  // South of the Hall of Faces spur. The hall's +z entrance stays open.
  "ambiguous-dancer": { x: -50 * LAYOUT, y: 2.2, z: -8 * LAYOUT, block: 4.6, reach: 16 },
  // Further south-west along the same trail. The last leg arrives from +z.
  // The Eightfold Cross is the southern court, on its own spur.
  "inside-out": { x: -62 * LAYOUT, y: 2.2, z: -20 * LAYOUT, block: 5.2, reach: 16 },
  // Due west of the house. The path runs west, then the last leg arrives from +z
  // so the doorway faces the walk, the same way the other pavilions do.
  "cubic-worm": { x: -74 * LAYOUT, y: 2.2, z: -20 * LAYOUT, block: 4.8, reach: 16 },
  // Due south of the house. Square Throat stays on the west court.
  // The spur arrives from +z, so the cross faces the walk.
  "hypercross": { x: -62 * LAYOUT, y: 2.2, z: -34 * LAYOUT, block: 4.8, reach: 16 },
  // East of the front-court centerline. The south stair and x = 0 stay open.
  prometheus: { x: 7, y: 0, z: 170, block: 3.2, reach: 14 },
  // West of that same court. Prometheus keeps the east. The centerline stays clear.
  prime: { x: -11, y: 0, z: 176, block: 3.4, reach: 16 },
};

const at = (x: number, z: number): [number, number, number] => [x * LAYOUT, 0, z * LAYOUT];

/** The same control points the ground paths are built from. */
export const PATHS: Array<{ pts: Array<[number, number, number]>; samples: number; walk: number; glow: number }> = [
  { pts: [[0, 0, 196], [0, 0, 230], at(3.2, 36.4)], samples: 16, walk: 1.35, glow: 0.34 },
  { pts: [at(3.2, 36.4), at(16, 32), at(28, 24), at(36, 18)], samples: 24, walk: 1.15, glow: 0.28 },
  { pts: [at(3.2, 36.4), at(-14, 34), at(-26, 26)], samples: 18, walk: 1.15, glow: 0.28 },
  { pts: [at(-26, 26), at(-36, 18), at(-48, 12)], samples: 18, walk: 1.05, glow: 0.24 },
  // Approach to the Hollow Genius court. Same control points; the walk is
  // lit like the other exhibit spurs so the hall can be found on foot.
  // The last leg still arrives from +z. The perception court branches east of it.
  { pts: [at(-26, 26), at(-34, 16), at(-36, 4)], samples: 14, walk: 1.05, glow: 0.22 },
  { pts: [at(-34, 16), [-185, 0, 78], [-185, 0, 26]], samples: 16, walk: 1.0, glow: 0.18 },
  { pts: [[-185, 0, 26], [-148, 0, 26]], samples: 8, walk: 0.9, glow: 0.14 },
  // Leaves the same spur vertex and turns south-west, clear of the hall plinth.
  { pts: [at(-34, 16), at(-44, 4), at(-50, -8)], samples: 16, walk: 1.05, glow: 0.22 },
  // Continues west, then south, so the house is approached from +z.
  { pts: [at(-50, -8), at(-56, -8), at(-62, -14), at(-62, -20)], samples: 18, walk: 1.05, glow: 0.22 },
  // South from the house. Already arriving from +z.
  { pts: [at(-62, -20), at(-62, -27), at(-62, -34)], samples: 16, walk: 1.05, glow: 0.22 },
  // West from the house, then a short leg from +z into the doorway.
  { pts: [at(-62, -20), at(-68, -20), at(-74, -14), at(-74, -20)], samples: 16, walk: 1.05, glow: 0.22 },
  { pts: [at(3.2, 36.4), at(22, 30), at(34, 12), at(34, -8)], samples: 24, walk: 1.15, glow: 0.26 },
  { pts: [at(34, -8), at(38, -16), at(38, -28)], samples: 16, walk: 1.05, glow: 0.22 },
  { pts: [at(34, -8), at(22, -28), at(8, -42)], samples: 18, walk: 1.0, glow: 0.22 },
  { pts: [at(22, -28), at(-4, -36), at(-26, -56)], samples: 20, walk: 1.0, glow: 0.22 },
  { pts: [at(34, -8), at(44, -9), at(54, -10)], samples: 14, walk: 1.0, glow: 0.2 },
  // Short spur off the front-court centerline. It does not cross x = 0 onto Prometheus.
  { pts: [[0, 0, 186], [-11, 0, 176]], samples: 8, walk: 1.0, glow: 0.2 },
  // East of the front court, past Halpatine, to the X-trinsic station. Not a new hall.
  { pts: [[0, 0, 186], [22, 0, 200], [42, 0, 214]], samples: 12, walk: 1.05, glow: 0.22 },
];

export function projectOut(x: number, z: number, vx: number, vz: number, ox = x, oz = z) {
  if (Math.hypot(x, z) < 1e-3 && !onObservationFloor(x, z)) {
    x = 0;
    z = CEN_BLOCK;
  }
  const cen = constrainCenotaph(x, z, vx, vz, CEN_BLOCK, ox, oz);
  x = cen.x;
  z = cen.z;
  vx = cen.vx;
  vz = cen.vz;
  const push = (cx: number, cz: number, rad: number) => {
    const dx = x - cx;
    const dz = z - cz;
    const d = Math.hypot(dx, dz);
    if (d >= rad || d < 1e-4) return;
    const nx = dx / d;
    const nz = dz / d;
    x = cx + nx * rad;
    z = cz + nz * rad;
    const vn = vx * nx + vz * nz;
    if (vn < 0) {
      vx -= vn * nx;
      vz -= vn * nz;
    }
  };
  for (const id of Object.keys(PLACES) as ExhibitId[]) {
    const p = PLACES[id];
    push(p.x, p.z, p.block);
  }
  push(HALPATINE.x, HALPATINE.z, HALPATINE.block);
  push(PAULI.x, PAULI.z, PAULI.block);
  push(PAULI_ALTAR.x, PAULI_ALTAR.z, PAULI_ALTAR.block);
  push(BABEL_SIGN.x, BABEL_SIGN.z, BABEL_SIGN.block);
  push(PENROSE.x, PENROSE.z, PENROSE.block);
  push(CONFORMAL_GATE.x, CONFORMAL_GATE.z, CONFORMAL_GATE.block);
  if (lunarGatewaySolid()) push(FLAT_MOON_GATE.x, FLAT_MOON_GATE.z, GATEWAY_BLOCK);
  push(XTRINSIC.x, XTRINSIC.z, XTRINSIC.block);
  push(COURT.x, COURT.z, COURT.block);
  push(GRAIL.x, GRAIL.z, GRAIL.block);
  push(COURT_SIGN.x, COURT_SIGN.z, COURT_SIGN.block);
  push(FINGER_LAKES.x, FINGER_LAKES.z, FINGER_LAKES.block);
  const lim = GROUND_WALK;
  const r = Math.hypot(x, z);
  if (r > lim) {
    const nx = x / r;
    const nz = z / r;
    x = nx * lim;
    z = nz * lim;
    const vn = vx * nx + vz * nz;
    if (vn > 0) {
      vx -= vn * nx;
      vz -= vn * nz;
    }
  }
  return { x, z, vx, vz };
}
