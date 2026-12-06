import { flagProbe, radialFan, sampleCoverage, type Cfg, type Profile } from "./kernel";
import { PRESETS, type Dial } from "./presets";
import { analytic, deviationOf, doeHalfFov, doePixels, gainOf, judge, radialCap } from "./transfer";

export const DOE_DISTANCES = [4, 8, 16, 32, 64, 128, 221] as const;
export const DOE_TOLERANCES = [0.01, 0.001, 0.0001] as const;
const AMPS = [0.25, 0.6, 1.2, 2.0, 3.2];
const RADII = [1.2, 2.0, 3.2];
const CENTERS = [0, 0.45, 0.9];
const PROFILES: Profile[] = ["smooth", "gaussian"];

export type DoeRow = {
  distance: number;
  label: string;
  tolerance: number | null;
  analyticCap: number;
  analyticThetaDeg: number;
  limbDeg: number;
  sampledUnique: number | null;
  radialCap: number;
  continuousDeg: number;
  continuousDiameterDeg: number;
  apparentDiameterDeg: number;
  deviation: number;
  flag: boolean;
  stopped: string;
  gain: number;
  profile: string | null;
  amplitude: number | null;
  radius: number | null;
  cx: number | null;
  accepted: boolean;
  note: string;
  detector: number | null;
};

export type DoeFile = {
  model: "flat-moon-wrapped-toy";
  notALunarClaim: true;
  includesPlateMae: false;
  kernel: string;
  attribution: string;
  distances: number[];
  tolerances: number[];
  rows: DoeRow[];
};

const KERNEL =
  "RK4 isotropic GRIN. Smooth window (1-u^2)^2. Gaussian window exp(-3.5 u^2)*(1-u^2). Step 0.04 inside the shell. Free flight where n = 1. Straight rows are the analytic tangent cap.";
const ATTRIBUTION = "Fictional parody inspired by the ZPE community. Not Hal Puthoff, and not his words or footage.";

function deg(rad: number) {
  return (rad * 180) / Math.PI;
}

function dialCfg(dial: Dial, distance: number): Cfg {
  return {
    distance,
    curvature: dial.curvature,
    profile: dial.profile,
    A: dial.A,
    radius: dial.radius,
    cx: dial.cx,
    cy: dial.cy,
    cz: dial.cz,
    step: 0.04,
    maxPath: distance + 28,
  };
}

function betaMaxFor(distance: number, kind: "compare" | "optimize") {
  const limb = Math.asin(Math.min(1, 1 / distance));
  return Math.min(0.95, (kind === "compare" ? 8 : 2) * limb);
}

function stepsFor(distance: number, betaMax: number) {
  const limb = Math.asin(Math.min(1, 1 / distance));
  return Math.max(32, Math.round(betaMax / (limb / 32)));
}

export function measureDial(dial: Dial, distance: number, withCoverage: boolean): DoeRow {
  const geo = analytic(distance);
  const cfg = dialCfg(dial, distance);
  const betaMax = betaMaxFor(distance, "compare");
  const fan = radialFan(cfg, betaMax, stepsFor(distance, betaMax), 0);
  const straight = dial.curvature <= 0;
  const contTheta = straight ? geo.theta : fan.contTheta;
  const contBeta = straight ? geo.beta : fan.contBeta;
  const apparentBeta = straight ? geo.beta : fan.apparentBeta;
  let sampled: number | null = null;
  let detector: number | null = null;
  let flag = false;
  if (!straight) {
    flag = fan.flag || flagProbe(cfg, betaMax);
  }
  if (withCoverage) {
    const half = doeHalfFov(distance, apparentBeta);
    detector = doePixels(distance, half);
    const cov = sampleCoverage(cfg, half, detector);
    sampled = cov.unique;
    if (cov.flag) flag = true;
  }
  return {
    distance,
    label: dial.id,
    tolerance: null,
    analyticCap: geo.cap,
    analyticThetaDeg: geo.thetaDeg,
    limbDeg: geo.limbDeg,
    sampledUnique: sampled,
    radialCap: straight ? geo.cap : radialCap(contTheta),
    continuousDeg: deg(contTheta),
    continuousDiameterDeg: deg(2 * contBeta),
    apparentDiameterDeg: deg(2 * apparentBeta),
    deviation: straight ? 0 : deviationOf(apparentBeta, distance),
    flag,
    stopped: straight ? "straight" : fan.stopped,
    gain: straight ? 0 : gainOf(contTheta, distance),
    profile: dial.profile,
    amplitude: dial.A,
    radius: dial.radius,
    cx: dial.cx,
    accepted: false,
    note: straight ? "analytic tangent geometry" : "comparison dial, not an acceptance",
    detector,
  };
}

type Trial = {
  profile: Profile;
  A: number;
  radius: number;
  cx: number;
  fanStopped: string;
  contTheta: number;
  contBeta: number;
  apparentBeta: number;
  flag: boolean;
  radial: number;
  gain: number;
  deviation: number;
};

function grid(distance: number): Trial[] {
  const geo = analytic(distance);
  const betaMax = betaMaxFor(distance, "optimize");
  const steps = stepsFor(distance, betaMax);
  const out: Trial[] = [];
  for (const profile of PROFILES) {
    for (const radius of RADII) {
      for (const A of AMPS) {
        for (const cx of CENTERS) {
          const cfg: Cfg = {
            distance,
            curvature: 1,
            profile,
            A,
            radius,
            cx,
            cy: 0,
            cz: 0,
            step: 0.04,
            maxPath: distance + 28,
          };
          const fan = radialFan(cfg, betaMax, steps, 0);
          const radial = radialCap(fan.contTheta);
          out.push({
            profile,
            A,
            radius,
            cx,
            fanStopped: fan.stopped,
            contTheta: fan.contTheta,
            contBeta: fan.contBeta,
            apparentBeta: fan.apparentBeta,
            flag: fan.flag,
            radial,
            gain: radial - geo.cap,
            deviation: deviationOf(fan.apparentBeta, distance),
          });
        }
      }
    }
  }
  return out;
}

function blankOptimized(distance: number, tolerance: number, note: string): DoeRow {
  const geo = analytic(distance);
  return {
    distance,
    label: "optimized",
    tolerance,
    analyticCap: geo.cap,
    analyticThetaDeg: geo.thetaDeg,
    limbDeg: geo.limbDeg,
    sampledUnique: null,
    radialCap: geo.cap,
    continuousDeg: geo.thetaDeg,
    continuousDiameterDeg: geo.limbDeg,
    apparentDiameterDeg: geo.limbDeg,
    deviation: 0,
    flag: false,
    stopped: "straight",
    gain: 0,
    profile: null,
    amplitude: null,
    radius: null,
    cx: null,
    accepted: false,
    note,
    detector: null,
  };
}

function optimizeDistance(distance: number): DoeRow[] {
  const trials = grid(distance);
  let bestLegal = analytic(distance).cap;
  const rows: DoeRow[] = [];
  for (const tolerance of DOE_TOLERANCES) {
    let best: Trial | null = null;
    for (const trial of trials) {
      const verdict = judge(
        {
          contTheta: trial.contTheta,
          contBeta: trial.contBeta,
          apparentBeta: trial.apparentBeta,
          stopped: trial.fanStopped as "edge",
          flag: trial.flag,
          samples: [],
        },
        distance,
        tolerance,
        false,
      );
      if (!verdict.accepted) continue;
      if (!best || trial.radial > best.radial) best = trial;
    }
    const illegal = trials.filter((t) => t.fanStopped === "jump" || t.fanStopped === "fold").sort((a, b) => b.radial - a.radial)[0];
    const legalCap = best ? best.radial : bestLegal;
    if (best) bestLegal = Math.max(bestLegal, best.radial);
    const extra = illegal && illegal.radial > legalCap + 0.01
      ? ` A discontinuous trial reached radial cap ${illegal.radial.toFixed(4)} and was rejected (${illegal.fanStopped}).`
      : "";
    if (!best) {
      rows.push(blankOptimized(distance, tolerance, "No profile in the grid beat the straight-ray cap inside this band." + extra));
      continue;
    }
    const note = (best.gain < 0.02 ? "This is a thin annulus, not a new hemisphere." : "Accepted inside the band. Still a toy sphere.") + extra;
    rows.push({
      distance,
      label: "optimized",
      tolerance,
      analyticCap: analytic(distance).cap,
      analyticThetaDeg: analytic(distance).thetaDeg,
      limbDeg: analytic(distance).limbDeg,
      sampledUnique: null,
      radialCap: best.radial,
      continuousDeg: deg(best.contTheta),
      continuousDiameterDeg: deg(2 * best.contBeta),
      apparentDiameterDeg: deg(2 * best.apparentBeta),
      deviation: best.deviation,
      flag: best.flag,
      stopped: best.fanStopped,
      gain: best.gain,
      profile: best.profile,
      amplitude: best.A,
      radius: best.radius,
      cx: best.cx,
      accepted: true,
      note,
      detector: null,
    });
  }
  return rows;
}

export type SurveyProgress = (done: number, total: number, label: string) => void;

function yieldNow() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0));
}

export async function runSurvey(onProgress?: SurveyProgress): Promise<DoeFile> {
  const rows: DoeRow[] = [];
  const compare = [PRESETS.conventional, PRESETS.reach, PRESETS.illusion];
  const total = DOE_DISTANCES.length * (compare.length + 1);
  let done = 0;
  for (const distance of DOE_DISTANCES) {
    for (const dial of compare) {
      done += 1;
      onProgress?.(done, total, `${dial.name} at ${distance}R`);
      await yieldNow();
      rows.push(measureDial(dial, distance, true));
    }
    done += 1;
    onProgress?.(done, total, `constrained grid at ${distance}R`);
    await yieldNow();
    rows.push(...optimizeDistance(distance));
  }
  return {
    model: "flat-moon-wrapped-toy",
    notALunarClaim: true,
    includesPlateMae: false,
    kernel: KERNEL,
    attribution: ATTRIBUTION,
    distances: [...DOE_DISTANCES],
    tolerances: [...DOE_TOLERANCES],
    rows,
  };
}

export function toCsv(file: DoeFile) {
  const header = [
    "distance", "label", "tolerance", "analyticCap", "analyticThetaDeg", "limbDeg", "sampledUnique", "radialCap",
    "continuousDeg", "continuousDiameterDeg", "apparentDiameterDeg", "deviation", "flag", "stopped", "gain",
    "profile", "amplitude", "radius", "cx", "accepted", "note", "detector",
  ];
  const lines = [header.join(",")];
  for (const row of file.rows) {
    lines.push(header.map((key) => {
      const value = row[key as keyof DoeRow];
      if (value == null) return "";
      const text = String(value);
      return text.includes(",") ? `"${text.replaceAll('"', '""')}"` : text;
    }).join(","));
  }
  return lines.join("\n") + "\n";
}
