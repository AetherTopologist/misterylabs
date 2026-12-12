/** Shared colour vocabulary for the Immersed Field (CC-R2-C1) and The Boundary (CC-R2-C2) cards. */
export type RGB = [number, number, number];
export const SEQ: RGB[] = [
  [12, 18, 40],
  [28, 64, 120],
  [24, 128, 150],
  [96, 180, 110],
  [230, 210, 90],
  [255, 248, 210],
];
export const DIV_NEG: RGB = [70, 140, 230];
export const DIV_MID: RGB = [40, 44, 54];
export const DIV_POS: RGB = [235, 160, 50];
export const MASK_LOW: RGB = [58, 58, 62];

export function ramp(stops: RGB[], t: number): RGB {
  const x = Math.max(0, Math.min(1, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  return [0, 1, 2].map((c) => Math.round(stops[i][c] + (stops[i + 1][c] - stops[i][c]) * f)) as RGB;
}
export function diverging(t: number): RGB {
  const a = Math.max(-1, Math.min(1, t));
  const end = a < 0 ? DIV_NEG : DIV_POS;
  const f = Math.abs(a);
  return [0, 1, 2].map((c) => Math.round(DIV_MID[c] + (end[c] - DIV_MID[c]) * f)) as RGB;
}
export function cyclic(rad: number): RGB {
  const h = ((rad / (2 * Math.PI)) % 1 + 1) % 1;
  const k = (n: number) => (n + h * 6) % 6;
  const f = (n: number) => 1 - Math.max(0, Math.min(k(n), 4 - k(n), 1));
  return [Math.round(60 + 170 * f(5)), Math.round(60 + 170 * f(3)), Math.round(60 + 170 * f(1))];
}
export const dim = (c: RGB): RGB => [0, 1, 2].map((i) => Math.round(c[i] * 0.35 + 58 * 0.65)) as RGB;

export type Scale = { lo: number; hi: number; clipped?: boolean } | null;
/** Shared log10 range over several fields (1st to 99.5th percentile of valid, positive cells). */
export function sharedLogMany(fields: Float64Array[], invalid?: Uint8Array, minDecades = 0, maxDecades = Infinity): Scale {
  const v: number[] = [];
  for (const a of fields) for (let i = 0; i < a.length; i++) if (!(invalid && invalid[i]) && a[i] > 0) v.push(Math.log10(a[i]));
  if (!v.length) return null;
  v.sort((x, y) => x - y);
  const lo = v[Math.floor(v.length * 0.01)];
  const hi = v[Math.min(v.length - 1, Math.floor(v.length * 0.995))];
  if (minDecades > 0 && hi - lo < minDecades) return { lo: hi - minDecades, hi };
  if (hi - lo > maxDecades) return { lo: hi - maxDecades, hi, clipped: true };
  return hi > lo ? { lo, hi } : { lo: lo - 0.5, hi: hi + 0.5 };
}
