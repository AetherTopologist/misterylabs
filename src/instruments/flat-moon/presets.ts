import type { Cfg, Profile } from "./kernel";

/** Square-frame half-angle. The corner of that frame is atan(√2 · tan 36°) ≈ 45.8°. */
export const HALF_FOV_DEG = 36;
export const HALF_FOV = (HALF_FOV_DEG * Math.PI) / 180;

export type Dial = {
  id: string;
  name: string;
  curvature: number;
  profile: Profile;
  A: number;
  radius: number;
  cx: number;
  cy: number;
  cz: number;
  step: number;
  maxPath: number;
  res: number;
};

const shared = { cy: 0, step: 0.05, maxPath: 16, res: 48 };

/**
 * Six dials. Curvature 0 is the straight instrument even when A is nonzero.
 * Flag uses the stated amplitude and radius. Its center is the same
 * placement as the emperor dial — it was not moved after a measurement.
 */
export const PRESETS: Record<string, Dial> = {
  conventional: {
    id: "conventional",
    name: "Conventional",
    curvature: 0,
    profile: "smooth",
    A: 1.2,
    radius: 2,
    cx: 0.2,
    cz: 0.3,
    ...shared,
  },
  emperor: {
    id: "emperor",
    name: "Emperor",
    curvature: 1,
    profile: "smooth",
    A: 1.2,
    radius: 2,
    cx: 0.2,
    cz: 0.3,
    ...shared,
  },
  flag: {
    id: "flag",
    name: "Flag",
    curvature: 1,
    profile: "smooth",
    A: 2.2,
    radius: 2.6,
    cx: 0.2,
    cz: 0.3,
    ...shared,
  },
  free: {
    id: "free",
    name: "Free",
    curvature: 0.65,
    profile: "smooth",
    A: 1.2,
    radius: 2,
    cx: 0.2,
    cz: 0.3,
    ...shared,
  },
  reach: {
    id: "reach",
    name: "Maximum Reach",
    curvature: 1,
    profile: "gaussian",
    A: 3.4,
    radius: 3.2,
    cx: 0.3,
    cz: 0,
    cy: 0,
    step: 0.04,
    maxPath: 22,
    res: 56,
  },
  illusion: {
    id: "illusion",
    name: "Grand Illusion",
    curvature: 1,
    profile: "smooth",
    A: 2.8,
    radius: 1.6,
    cx: 0.8,
    cz: 0,
    cy: 0,
    step: 0.04,
    maxPath: 22,
    res: 56,
  },
};

export const PRESET_ORDER = ["conventional", "emperor", "flag", "free", "reach", "illusion"] as const;

export function cfgFromDial(dial: Dial, distance: number): Cfg {
  return {
    distance,
    curvature: dial.curvature,
    profile: dial.profile,
    A: dial.A,
    radius: dial.radius,
    cx: dial.cx,
    cy: dial.cy,
    cz: dial.cz,
    step: dial.step,
    maxPath: dial.maxPath,
  };
}

export function filmCfg(dial: Dial, distance: number, maxPath: number, step: number): Cfg {
  return { ...cfgFromDial(dial, distance), maxPath, step };
}
