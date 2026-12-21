/** Isolines of a raster. Visualization only. Not a curvature estimator. */

const CASES: number[][] = [
  [],
  [3, 0],
  [0, 1],
  [3, 1],
  [1, 2],
  [3, 0, 1, 2],
  [0, 2],
  [3, 2],
  [2, 3],
  [0, 2],
  [0, 1, 2, 3],
  [1, 2],
  [1, 3],
  [0, 1],
  [0, 3],
  [],
];

export function isolineSegments(
  cols: number,
  rows: number,
  values: ArrayLike<number>,
  level: number,
): Array<[number, number, number, number]> {
  const at = (r: number, c: number) => values[r * cols + c] ?? NaN;
  const cross = (r0: number, c0: number, r1: number, c1: number): [number, number] => {
    const a = at(r0, c0);
    const b = at(r1, c1);
    const t = (level - a) / (b - a || 1e-12);
    return [c0 + (c1 - c0) * t, r0 + (r1 - r0) * t];
  };
  const edge = (r: number, c: number, id: number): [number, number] => {
    if (id === 0) return cross(r, c, r, c + 1);
    if (id === 1) return cross(r, c + 1, r + 1, c + 1);
    if (id === 2) return cross(r + 1, c, r + 1, c + 1);
    return cross(r, c, r + 1, c);
  };
  const out: Array<[number, number, number, number]> = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const vs = [at(r, c), at(r, c + 1), at(r + 1, c + 1), at(r + 1, c)];
      if (vs.some((v) => !Number.isFinite(v))) continue;
      let bits = 0;
      if (vs[0]! >= level) bits |= 1;
      if (vs[1]! >= level) bits |= 2;
      if (vs[2]! >= level) bits |= 4;
      if (vs[3]! >= level) bits |= 8;
      const ids = CASES[bits] ?? [];
      for (let i = 0; i < ids.length; i += 2) {
        const a = edge(r, c, ids[i]!);
        const b = edge(r, c, ids[i + 1]!);
        out.push([a[0], a[1], b[0], b[1]]);
      }
    }
  }
  return out;
}
