/**
 * Toy conformal metric for a later optical-degeneracy instrument.
 *
 * ds²̃ = Ω²(r) (−c² dt² + dr² + r² dω²)
 *
 * Ω is smooth and positive, and equals 1 at and outside a coordinate boundary.
 * This file evaluates two integrals. It does not trace rays, fit a stress-energy
 * tensor, or describe a planet. Unparameterized null geodesics of a conformal
 * rescaling agree with those of the background; that fact is recorded, not drawn.
 */

export const LIGHT_C = 299_792_458;

export type Deferred = "not-evaluated";

export type ToyReport = {
  kind: "toy-conformal-metric";
  planetaryModel: false;
  ride: false;
  boundaryCoordinateRadius: number;
  boundaryArealRadius: number;
  properRadialDistance: number;
  interiorVolume: number;
  euclideanVolume: number;
  clocks: "static-observer-proper-time-scales-with-omega";
  nullCoordinateTrajectories: "same-unparameterized-curves-as-the-background-not-traced-here";
  curvature: Deferred;
  massiveParticles: Deferred;
  stressEnergy: Deferred;
  energyConditions: Deferred;
};

export type OpticalReachHook = {
  connected: false;
  repository: "xPRIMEray";
  intent: string;
};

/** Reserved seam. R0 does not import or modify the xPRIMEray repository. */
export const OPTICAL_REACH: OpticalReachHook = {
  connected: false,
  repository: "xPRIMEray",
  intent:
    "A later pass may compare null-ray coordinate behavior in this toy with xPRIMEray optical-reach studies. Nothing in R0 calls that code.",
};

/**
 * Smooth positive factor, identically 1 outside `radius`.
 * The interior bump is the standard flat function exp(−1/(1−u²)), not a vacuum profile.
 */
export function exampleOmega(r: number, radius = 1, amplitude = 1.5): number {
  if (!(r >= 0) || !(radius > 0)) return 1;
  if (!(r < radius)) return 1;
  const u = r / radius;
  return 1 + amplitude * Math.exp(-1 / (1 - u * u));
}

export function trapezoid(fn: (r: number) => number, radius: number, steps = 512): number {
  if (!(radius > 0) || steps < 2) return 0;
  const h = radius / steps;
  let sum = 0.5 * (fn(0) + fn(radius));
  for (let i = 1; i < steps; i++) sum += fn(i * h);
  return sum * h;
}

/** L = ∫₀ᴿ Ω(r) dr. Proper radial distance in the conformal metric. */
export function properRadialDistance(omega: (r: number) => number, radius: number, steps = 512) {
  return trapezoid(omega, radius, steps);
}

/** V = 4π ∫₀ᴿ Ω³(r) r² dr. Spatial volume of the conformal 3-metric. */
export function interiorVolume(omega: (r: number) => number, radius: number, steps = 512) {
  return 4 * Math.PI * trapezoid((r) => omega(r) ** 3 * r * r, radius, steps);
}

export function euclideanVolume(radius: number) {
  return (4 / 3) * Math.PI * radius ** 3;
}

export function runToy(omega: (r: number) => number, radius = 1, steps = 512): ToyReport {
  const edge = omega(radius);
  return {
    kind: "toy-conformal-metric",
    planetaryModel: false,
    ride: false,
    boundaryCoordinateRadius: radius,
    boundaryArealRadius: edge * radius,
    properRadialDistance: properRadialDistance(omega, radius, steps),
    interiorVolume: interiorVolume(omega, radius, steps),
    euclideanVolume: euclideanVolume(radius),
    clocks: "static-observer-proper-time-scales-with-omega",
    nullCoordinateTrajectories: "same-unparameterized-curves-as-the-background-not-traced-here",
    curvature: "not-evaluated",
    massiveParticles: "not-evaluated",
    stressEnergy: "not-evaluated",
    energyConditions: "not-evaluated",
  };
}

export function sampleReport() {
  return runToy((r) => exampleOmega(r, 1, 1.5), 1);
}
