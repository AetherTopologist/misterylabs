import { R, type Fan } from "./kernel";

export function analytic(distance: number) {
  const x = Math.min(1, R / distance);
  const cap = 0.5 * (1 - x);
  const theta = Math.acos(x);
  const beta = Math.asin(x);
  return {
    cap,
    theta,
    beta,
    thetaDeg: (theta * 180) / Math.PI,
    limbDeg: (2 * beta * 180) / Math.PI,
  };
}

export function radialCap(theta: number) {
  return 0.5 * (1 - Math.cos(theta));
}

export function doeHalfFov(distance: number, seenBeta: number) {
  const limb = Math.asin(Math.min(1, R / distance));
  return Math.min(0.95, Math.max(limb * 1.35, seenBeta * 1.15));
}

/** Geometric disk ≈ 28 px, then clamped to the detector budget of 24–56. */
export function doePixels(distance: number, halfFov: number) {
  const limb = Math.asin(Math.min(1, R / Math.max(distance, 1.01)));
  const px = Math.round((28 * halfFov) / Math.max(limb, 1e-6));
  return Math.max(24, Math.min(56, px));
}

export function deviationOf(apparentBeta: number, distance: number) {
  const width = analytic(distance).beta;
  if (width <= 0) return 0;
  return apparentBeta / width - 1;
}

export function gainOf(theta: number, distance: number) {
  return radialCap(theta) - analytic(distance).cap;
}

export type Verdict = {
  accepted: boolean;
  gain: number;
  deviation: number;
  radial: number;
  reason: string;
};

/** A legal improvement beats the straight cap, stays inside the diameter band, and does not jump or fold. */
export function judge(fan: Fan, distance: number, tolerance: number, straight: boolean): Verdict {
  const gain = gainOf(fan.contTheta, distance);
  const deviation = straight ? 0 : deviationOf(fan.apparentBeta, distance);
  const radial = radialCap(fan.contTheta);
  if (straight || fan.stopped === "straight") {
    return { accepted: false, gain: 0, deviation: 0, radial: analytic(distance).cap, reason: "straight baseline" };
  }
  if (fan.stopped === "jump" || fan.stopped === "fold") {
    return { accepted: false, gain, deviation, radial, reason: fan.stopped };
  }
  if (!(gain > 0.002)) return { accepted: false, gain, deviation, radial, reason: "does not beat the straight cap" };
  if (!(Math.abs(deviation) < tolerance)) return { accepted: false, gain, deviation, radial, reason: "apparent diameter leaves the band" };
  return { accepted: true, gain, deviation, radial, reason: gain < 0.02 ? "thin annulus" : "accepted" };
}

/** Floor a near-unity fraction so 0.99999 is not printed as 100. */
export function branchPct(fraction: number) {
  if (!Number.isFinite(fraction)) return "—";
  if (fraction >= 1) return "100";
  if (fraction >= 0.999) return (Math.floor(fraction * 100000) / 1000).toFixed(3);
  return (fraction * 100).toFixed(2);
}

export function poleToPole(thetaDeg: number) {
  return thetaDeg >= 179.95;
}
