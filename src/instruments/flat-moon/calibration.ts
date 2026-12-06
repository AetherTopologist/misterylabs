import { trace, type Cfg } from "./kernel";
import { analytic } from "./transfer";

export type FreezeSample = { sx: number; sy: number; theta: number; phi: number };
export type Freeze = { distance: number; samples: FreezeSample[] };

export function freezeLinear(distance: number, n = 9): Freeze {
  const limb = analytic(distance).beta;
  const samples: FreezeSample[] = [];
  const cfg: Cfg = {
    distance,
    curvature: 0,
    profile: "none",
    A: 0,
    radius: 1,
    cx: 0,
    cy: 0,
    cz: 0,
    step: 0.04,
    maxPath: distance + 4,
  };
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const sx = ((i + 0.5) / n) * 2 - 1;
      const sy = ((j + 0.5) / n) * 2 - 1;
      const beta = limb * Math.hypot(sx, sy);
      if (beta >= limb) continue;
      const phi = Math.atan2(sx, sy);
      const hit = trace(cfg, beta, phi);
      if (hit.kind !== "sphere" && hit.kind !== "patch") continue;
      samples.push({ sx, sy, theta: hit.theta, phi: Math.atan2(hit.z, hit.y) });
    }
  }
  return { distance, samples };
}

export function calibrationMae(cfg: Cfg, freeze: Freeze) {
  if (freeze.samples.length === 0) return null;
  const limb = analytic(freeze.distance).beta;
  let acc = 0;
  let n = 0;
  for (const sample of freeze.samples) {
    const beta = limb * Math.hypot(sample.sx, sample.sy);
    const phi = Math.atan2(sample.sx, sample.sy);
    const hit = trace(cfg, beta, phi);
    if (hit.kind !== "sphere" && hit.kind !== "patch") continue;
    acc += Math.abs(hit.theta - sample.theta);
    n += 1;
  }
  if (n === 0) return null;
  return ((acc / n) * 180) / Math.PI;
}
