/**
 * CC-R2-C4 — Mie reference fields in Cartesian components for an arbitrary plane-wave direction and (complex)
 * polarization, for comparison with the finite-region (coupled-dipole) solver. Linear superposition of two
 * rotated copies of the x-polarized +z Mie solution (mie.ts); nothing here is fitted.
 */
import { C_, type Cx } from "./interface";
import { mieField, type FieldPart, type MieSolution } from "./mie";
import type { V3 } from "./volumeIntegral";

const { cx, add, scl, mul } = C_;

function frame(dir: V3): [V3, V3, V3] {
  const z = dir;
  const t: V3 = Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  // x' = (t × z) × z normalised, chosen so that dir = +z gives x' = +x
  let x: V3 = Math.abs(z[2]) > 0.999999 ? [1, 0, 0] : [t[1] * z[2] - t[2] * z[1], t[2] * z[0] - t[0] * z[2], t[0] * z[1] - t[1] * z[0]];
  if (Math.abs(z[2]) <= 0.999999) x = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const n = Math.hypot(...x);
  x = [x[0] / n, x[1] / n, x[2] / n];
  const y: V3 = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  return [x, y, z];
}

/** x-polarized, +z Mie field (Cartesian, local frame) at local Cartesian point q. */
function mieLocal(s: MieSolution, q: V3, part: FieldPart, which: "E" | "H" = "E"): Cx[] {
  const r = Math.hypot(...q);
  const th = r > 0 ? Math.acos(Math.max(-1, Math.min(1, q[2] / r))) : 0;
  const ph = Math.atan2(q[1], q[0]);
  const f0 = mieField(s, Math.max(r, 1e-12), th, ph, part);
  const f = { E: which === "E" ? f0.E : f0.H };
  const st = Math.sin(th), ct = Math.cos(th), sp = Math.sin(ph), cp = Math.cos(ph);
  return [
    add(add(scl(f.E.r, st * cp), scl(f.E.t, ct * cp)), scl(f.E.p, -sp)),
    add(add(scl(f.E.r, st * sp), scl(f.E.t, ct * sp)), scl(f.E.p, cp)),
    add(scl(f.E.r, ct), scl(f.E.t, -st)),
  ];
}

/** Mie electric field (V/m, |E0| = 1) at world point r for a sphere centred at `centre`, incidence along `dir`
 *  with polarization `pol` (complex, ⟂ dir, unit norm). */
export function mieCartesian(s: MieSolution, r: V3, dir: V3, pol: Cx[], part: FieldPart = "total", centre: V3 = [0, 0, 0], which: "E" | "H" = "E"): Cx[] {
  const [X, Y, Z] = frame(dir);
  const w: V3 = [r[0] - centre[0], r[1] - centre[1], r[2] - centre[2]];
  const q: V3 = [w[0] * X[0] + w[1] * X[1] + w[2] * X[2], w[0] * Y[0] + w[1] * Y[1] + w[2] * Y[2], w[0] * Z[0] + w[1] * Z[1] + w[2] * Z[2]];
  // polarization components in the local frame
  const px = add(add(scl(pol[0], X[0]), scl(pol[1], X[1])), scl(pol[2], X[2]));
  const py = add(add(scl(pol[0], Y[0]), scl(pol[1], Y[1])), scl(pol[2], Y[2]));
  const Fx = mieLocal(s, q, part, which);
  const Fr = mieLocal(s, [q[1], -q[0], q[2]], part, which); // field for y-polarization = R90 F(R90⁻¹ q)
  const Fy = [scl(Fr[1], -1), Fr[0], Fr[2]];
  const loc = [0, 1, 2].map((a) => add(mul(px, Fx[a]), mul(py, Fy[a])));
  return [0, 1, 2].map((a) => add(add(scl(loc[0], X[a]), scl(loc[1], Y[a])), scl(loc[2], Z[a])));
}

export const cnorm = (v: Cx[]) => Math.sqrt(v.reduce((acc, c) => acc + c.re * c.re + c.im * c.im, 0));
export const cdiff = (a: Cx[], b: Cx[]) => cnorm(a.map((c, i) => cx(c.re - b[i].re, c.im - b[i].im)));
