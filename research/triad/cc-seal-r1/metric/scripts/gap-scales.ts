/** CC-SEAL-R1 Metric Engineering Gap — order-of-magnitude scales (design evidence, not an instrument).
 *   npx tsx research/triad/cc-seal-r1/metric/scripts/gap-scales.ts
 * Conventional GR, SI. Prescribed Alcubierre metric (Alcubierre 1994) with flat slices and unit lapse:
 *   Eulerian energy density ρ_E c² = −(c⁴/8πG)(v_s/c)² (y² + z²)/(4 r_s²) (df/dr_s)²   (an exact consequence of the metric).
 * The required peak is found numerically on the plane x_s = 0 (y² + z² = r_s²). Electromagnetic energy density is
 * u = ε0 E²/2 + B²/2μ0 ≥ 0, and classical Maxwell stress-energy satisfies the dominant energy condition, so the
 * comparison below is of magnitude AND sign. */
import { writeFileSync } from "node:fs";
const c = 299792458, G = 6.6743e-11, EPS0 = 8.8541878128e-12;
const K = c ** 4 / (8 * Math.PI * G); // J/m³ per (1/m²) of curvature: G_μν = (8πG/c⁴) T_μν
const f = (r: number, R: number, s: number) => (Math.tanh(s * (r + R)) - Math.tanh(s * (r - R))) / (2 * Math.tanh(s * R));
const peakRho = (v: number, R: number, s: number) => {
  let mx = 0;
  for (let i = 1; i < 200000; i++) {
    const r = (i / 200000) * (R + 20 / s);
    const h = 1e-6 * Math.max(r, 1 / s);
    const df = (f(r + h, R, s) - f(r - h, R, s)) / (2 * h);
    mx = Math.max(mx, (K * v * v * df * df) / 4);
  }
  return mx; // |ρ_E c²| in J/m³ (negative sign in the metric's Eulerian frame)
};
// total Eulerian energy: ∫ ρ dV with y²+z² weighting; spherical shell average of sin²θ = 2/3
const totalE = (v: number, R: number, s: number) => {
  let E = 0; const n = 400000, rmax = R + 40 / s;
  for (let i = 0; i < n; i++) {
    const r = ((i + 0.5) / n) * rmax, dr = rmax / n, h = 1e-6 * Math.max(r, 1 / s);
    const df = (f(r + h, R, s) - f(r - h, R, s)) / (2 * h);
    E += ((K * v * v * df * df) / 4) * (2 / 3) * 4 * Math.PI * r * r * dr;
  }
  return E;
};
const out: string[] = [];
const L = (s = "") => { out.push(s); console.log(s); };
L("# Metric Engineering Gap — order-of-magnitude scales\n");
L(`Coupling: c⁴/(8πG) = ${K.toExponential(3)} J/m³ per m⁻² of curvature (8πG/c⁴ = ${(1 / K).toExponential(3)} m⁻² per J/m³).\n`);
L("## 1. Required by a prescribed Alcubierre geometry (Eulerian frame; NEGATIVE energy density)\n");
L("| v_s / c | R (m) | σ (1/m) | peak |ρ_E c²| (J/m³) | total Eulerian energy (J) | total / (M_sun c²) |");
L("|---|---|---|---|---|---|");
const Msun = 1.98892e30 * c * c;
for (const [v, R, s] of [[1e-3, 50, 1], [1e-2, 50, 1], [1e-1, 50, 1], [1e-2, 50, 0.1], [1e-2, 5, 1]]) {
  const p = peakRho(v, R, s), E = totalE(v, R, s);
  L(`| ${v} | ${R} | ${s} | −${p.toExponential(2)} | −${E.toExponential(2)} | −${(E / Msun).toExponential(2)} |`);
}
L("\nThe peak follows (c⁴/8πG)(v_s/c)² σ²/16 for σR ≫ 1. Subluminal speeds only: these are prescribed metrics, and the table makes no claim about how such a geometry could be produced or sustained.\n");
L("## 2. Available from classical electromagnetic fields (POSITIVE energy density)\n");
L("| field amplitude E (V/m) | u = ε0E²/2 (J/m³) | spacetime curvature scale 8πG u/c⁴ (m⁻²) | metric perturbation over 100 m, ~ curvature × L² |");
L("|---|---|---|---|---|");
for (const E of [1e3, 1e6, 3e6, 1e9, 1.32e18]) {
  const u = (EPS0 * E * E) / 2, curv = u / K;
  L(`| ${E.toExponential(2)}${E === 3e6 ? " (dielectric breakdown of air, order)" : E === 1.32e18 ? " (Schwinger critical field)" : ""} | ${u.toExponential(2)} | ${curv.toExponential(2)} | ${(curv * 1e4).toExponential(2)} |`);
}
const req = peakRho(1e-2, 50, 1), sch = (EPS0 * 1.32e18 ** 2) / 2;
L(`\n## 3. The gap at one reference point (v_s = 0.01c, R = 50 m, σ = 1 m⁻¹)\n`);
L(`- Magnitude: required |ρ_E c²| ≈ ${req.toExponential(2)} J/m³; even a field at the Schwinger limit gives u ≈ ${sch.toExponential(2)} J/m³, a ratio of ≈ ${(req / sch).toExponential(1)}. At 1 MV/m the ratio is ≈ ${(req / (EPS0 * 1e12 / 2)).toExponential(1)}.`);
L("- Sign: the required Eulerian energy density is NEGATIVE; classical electromagnetic stress-energy satisfies the weak and dominant energy conditions (u ≥ |Poynting|/c ≥ 0) for every observer. No arrangement, phase organization or amplitude of classical electromagnetic fields closes a sign gap.");
L("- Completeness: an electromagnetic-only T^μν is not the source of a device: currents, supports, confinement and material stresses contribute, and ∇_μ T^μν = 0 must hold for the complete system (Engineering Gap design §3).");
writeFileSync(new URL("../outputs/gap-scales.md", import.meta.url), out.join("\n") + "\n");
