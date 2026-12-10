/**
 * Visual descent for PRIME.
 * t = 0 is the sculpture at arm's length. t = 1 is the repulsion wall.
 * A larger t is a smaller gap, and every visual here moves the same way:
 * the thumb closes, the sculpture steps aside, the view resolves inward.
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

/** CSS degrees. Negative opens the air gap. Zero is the approved seed. */
export function thumbDegrees(t: number) {
  const closed = smooth(0, 0.18, t);
  return -3.5 * (1 - closed);
}

/** 0 while the sculpture fills the stage. 1 once it has become the inset. */
export function pipAmount(t: number) {
  return smooth(0.1, 0.21, t);
}

/** Magnification of the fingertip plate. Grows as the gap shrinks. */
export function surfaceZoom(t: number) {
  return 1 + 1.35 * smooth(0.22, 0.52, t);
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
