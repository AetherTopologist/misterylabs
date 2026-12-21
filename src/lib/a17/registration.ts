import type { PlateTransform } from "./field";

/** Names the visitor can pin. These three span the historical hull. */
export const CHECK_NAMES = ["Guardafui", "Valsad", "Inhambane"] as const;
export type CheckName = (typeof CHECK_NAMES)[number];

export type XY = { x: number; y: number };

/**
 * A photograph may enter the historical fit only when the visitor has
 * declared a registration, or when they are on the virtual frame the
 * coordinates were written for. Dimension match is not a declaration.
 */
export function historicalFitAllowed(args: {
  virtual: boolean;
  declared: boolean;
}): boolean {
  return args.virtual || args.declared;
}

export function registrationMessage(args: {
  virtual: boolean;
  declared: boolean;
  plateW: number;
  plateH: number;
  frameW: number;
  frameH: number;
}): string | null {
  if (args.virtual || args.declared) return null;
  const size =
    args.plateW === args.frameW && args.plateH === args.frameH
      ? `This file is ${args.plateW}×${args.plateH}, the same count as the declared frame. The hash is not a NASA master from the recovery package.`
      : `This photograph is ${args.plateW}×${args.plateH}. The recovery coordinates were written for ${args.frameW}×${args.frameH}. They are not scaled onto this crop.`;
  return `${size} Pin Guardafui, Valsad, and Inhambane, preview the similarity, then declare it. Until then the original 17 stay out of the fit.`;
}

/**
 * Similarity: crop 0, then rotate, uniform scale, translate.
 * Least squares on the pairs. A proposal, not a declaration.
 */
export function proposeSimilarity(pairs: { from: XY; to: XY }[]): PlateTransform | null {
  if (pairs.length < 2) return null;
  // [x, -y, 1, 0; y, x, 0, 1] [a, b, tx, ty] = [x', y']
  const ata = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  const atb = [0, 0, 0, 0];
  const add = (row: number[], rhs: number) => {
    for (let i = 0; i < 4; i++) {
      atb[i] += row[i]! * rhs;
      for (let j = 0; j < 4; j++) ata[i]![j] += row[i]! * row[j]!;
    }
  };
  for (const p of pairs) {
    add([p.from.x, -p.from.y, 1, 0], p.to.x);
    add([p.from.y, p.from.x, 0, 1], p.to.y);
  }
  const m = ata.map((row, i) => [...row, atb[i]!]);
  for (let col = 0; col < 4; col++) {
    let pivot = col;
    for (let r = col + 1; r < 4; r++) if (Math.abs(m[r]![col]!) > Math.abs(m[pivot]![col]!)) pivot = r;
    if (Math.abs(m[pivot]![col]!) < 1e-12) return null;
    if (pivot !== col) {
      const tmp = m[col]!;
      m[col] = m[pivot]!;
      m[pivot] = tmp;
    }
    const div = m[col]![col]!;
    for (let c = col; c < 5; c++) m[col]![c] /= div;
    for (let r = 0; r < 4; r++) {
      if (r === col) continue;
      const f = m[r]![col]!;
      for (let c = col; c < 5; c++) m[r]![c] -= f * m[col]![c]!;
    }
  }
  const a = m[0]![4]!;
  const b = m[1]![4]!;
  const scale = Math.hypot(a, b);
  if (!Number.isFinite(scale) || scale < 1e-8) return null;
  return {
    cropX: 0,
    cropY: 0,
    rotationDeg: (Math.atan2(b, a) * 180) / Math.PI,
    scale,
    tx: m[2]![4]!,
    ty: m[3]![4]!,
  };
}
