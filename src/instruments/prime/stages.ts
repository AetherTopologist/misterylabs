/**
 * Visual descent for PRIME.
 * t = 0 is the sculpture at view distance. t = 1 is the repulsion wall.
 * A larger t is a closer reading, and every motion here agrees:
 * the thumb tip moves toward the middle finger, the macro plates follow,
 * then the view resolves inward.
 *
 * Rotation sign was measured, not assumed. CSS clockwise is positive.
 * On this cutout the tip sits above the pivot, so a positive angle swings
 * it right, away from the middle finger. Negative continues past the seed
 * toward the middle finger. Past about −3° the tip crosses the facing edge
 * and the inpaint seam opens, so the ride stops at −1.5°.
 */

export const STAGE_IDS = [
  "sculpture",
  "pads",
  "skin",
  "boundary",
  "section",
  "receptors",
  "signal",
  "perception",
] as const;

export type StageId = (typeof STAGE_IDS)[number];

export const STAGE_CAPTION: Record<StageId, string> = {
  sculpture: "The hand, still at a distance",
  pads: "Fingertips. The gap is still air.",
  skin: "Outer skin. Ridges, not a cross-section.",
  boundary: "Electron clouds meet. They do not share a place.",
  section: "Force enters tissue. Deformation is not a spike.",
  receptors: "Endings in the skin. Firing is not a feeling.",
  signal: "A spike train. The nerve is not the experience.",
  perception: "Awareness is built afterward.",
};

type Band = { center: number; width: number };

const BANDS: Record<StageId, Band> = {
  sculpture: { center: 0.06, width: 0.18 },
  pads: { center: 0.3, width: 0.14 },
  skin: { center: 0.47, width: 0.12 },
  boundary: { center: 0.58, width: 0.11 },
  section: { center: 0.68, width: 0.1 },
  receptors: { center: 0.78, width: 0.11 },
  signal: { center: 0.89, width: 0.1 },
  perception: { center: 0.98, width: 0.08 },
};

function smooth(start: number, end: number, t: number) {
  if (t <= start) return 0;
  if (t >= end) return 1;
  const u = (t - start) / (end - start);
  return u * u * (3 - 2 * u);
}

/** IP joint, image pixels of the 1111×1415 seed. */
export const PIVOT = { x: 914, y: 706 };
/** Distal thumb tip at the unrotated seed pose. */
export const THUMB_TIP = { x: 880, y: 466 };
/** Facing edge of the middle finger. Stable on the base plate, not the inpaint. */
export const MIDDLE_EDGE = { x: 867, y: 471 };

/** CSS degrees. Positive opens the air gap. −1.5 is as close as the cutout stays clean. */
export const THUMB_OPEN_DEG = 3.5;
export const THUMB_NEAR_DEG = -1.5;

export function thumbDegrees(t: number) {
  const closed = smooth(0, 0.22, t);
  return THUMB_OPEN_DEG + (THUMB_NEAR_DEG - THUMB_OPEN_DEG) * closed;
}

/** Thumb-tip position after a CSS clockwise rotation about the pivot. Y grows downward. */
export function thumbTipAt(cssDeg: number) {
  const th = (cssDeg * Math.PI) / 180;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const dx = THUMB_TIP.x - PIVOT.x;
  const dy = THUMB_TIP.y - PIVOT.y;
  return {
    x: PIVOT.x + dx * c - dy * s,
    y: PIVOT.y + dx * s + dy * c,
  };
}

/** Pixel distance from the rotated thumb tip to the middle-finger edge. Not a nanometer. */
export function fingertipGapPx(cssDeg: number) {
  const tip = thumbTipAt(cssDeg);
  return Math.hypot(tip.x - MIDDLE_EDGE.x, tip.y - MIDDLE_EDGE.y);
}

/** 0 while the sculpture fills the stage. 1 once it has become the inset. */
export function pipAmount(t: number) {
  return smooth(0.1, 0.21, t);
}

/**
 * How far the macro fingertip plates have slid toward each other.
 * 0 at the start of that plate, 1 once microscopy takes over.
 */
export function padClose(t: number) {
  return smooth(0.16, 0.46, t);
}

/** Magnification starts after the plates have begun to close, so zoom does not reopen the gap. */
export function surfaceZoom(t: number) {
  return 1 + 0.75 * smooth(0.4, 0.62, t);
}

export function stageWeights(t: number): Record<StageId, number> {
  const raw = {} as Record<StageId, number>;
  let sum = 0;
  for (const id of STAGE_IDS) {
    const band = BANDS[id];
    const span = Math.abs(t - band.center) / band.width;
    const weight = span >= 1 ? 0 : (1 - span) ** 2;
    raw[id] = weight;
    sum += weight;
  }
  if (sum === 0) {
    raw.sculpture = 1;
    return raw;
  }
  for (const id of STAGE_IDS) raw[id] /= sum;
  return raw;
}

export function dominantStage(t: number): StageId {
  const weights = stageWeights(t);
  return STAGE_IDS.reduce((best, id) => (weights[id] > weights[best] ? id : best));
}
