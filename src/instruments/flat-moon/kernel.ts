/**
 * Flat Moon toy kernel.
 * Sphere radius 1. Observer on the −x axis.
 * θ = acos(−x / r) from the Earth-facing pole.
 * Straight rays use analytic tangent geometry.
 * Curved rays are RK4 in an isotropic GRIN shell.
 * Where n is exactly 1 the ray is free flight, which is the same path.
 */

export const R = 1;

export type Profile = "smooth" | "gaussian" | "none";

export type Cfg = {
  distance: number;
  curvature: number;
  profile: Profile;
  A: number;
  radius: number;
  cx: number;
  cy: number;
  cz: number;
  step: number;
  maxPath: number;
};

export type HitKind = "miss" | "sphere" | "flag" | "patch";

export type Hit = {
  kind: HitKind;
  x: number;
  y: number;
  z: number;
  theta: number;
  path: number;
  beta: number;
};

export const FLAG = { x0: 1.02, x1: 1.3, y0: -0.11, y1: 0.11, z0: 0.015, z1: 0.28 };

type V = { x: number; y: number; z: number };
const EPS = 1e-4;

export function hypot3(x: number, y: number, z: number) {
  return Math.hypot(x, y, z);
}

export function inFlagFootprint(x: number, y: number, z: number) {
  return x > 0.86 && y >= FLAG.y0 && y <= FLAG.y1 && z >= FLAG.z0 && z <= FLAG.z1;
}

export function thetaOf(x: number, y: number, z: number) {
  const r = hypot3(x, y, z) || 1;
  return Math.acos(Math.max(-1, Math.min(1, -x / r)));
}

export function windowAt(profile: Profile, u: number) {
  if (u >= 1 || profile === "none") return { w: 0, dw: 0 };
  const u2 = u * u;
  if (profile === "gaussian") {
    const e = Math.exp(-3.5 * u2);
    const w = e * (1 - u2);
    const dw = -u * e * (7 * (1 - u2) + 2);
    return { w, dw };
  }
  const w = (1 - u2) * (1 - u2);
  const dw = -4 * u * (1 - u2);
  return { w, dw };
}

export function shellStrength(cfg: Cfg) {
  if (cfg.curvature <= 0 || cfg.A === 0 || cfg.profile === "none" || cfg.radius <= 0) return 0;
  return cfg.A * cfg.curvature;
}

export function indexAt(cfg: Cfg, p: V) {
  const s = shellStrength(cfg);
  if (s === 0) return 1;
  const dist = hypot3(p.x - cfg.cx, p.y - cfg.cy, p.z - cfg.cz);
  return 1 + s * windowAt(cfg.profile, dist / cfg.radius).w;
}

export function gradIndex(cfg: Cfg, p: V): V {
  const s = shellStrength(cfg);
  if (s === 0) return { x: 0, y: 0, z: 0 };
  const dx = p.x - cfg.cx;
  const dy = p.y - cfg.cy;
  const dz = p.z - cfg.cz;
  const dist = hypot3(dx, dy, dz);
  if (dist < 1e-8) return { x: 0, y: 0, z: 0 };
  const { dw } = windowAt(cfg.profile, dist / cfg.radius);
  if (dw === 0) return { x: 0, y: 0, z: 0 };
  const scale = (s * dw) / (cfg.radius * dist);
  return { x: scale * dx, y: scale * dy, z: scale * dz };
}

function direction(beta: number, phi: number): V {
  const s = Math.sin(beta);
  return { x: Math.cos(beta), y: s * Math.cos(phi), z: s * Math.sin(phi) };
}

function rayNear(o: V, dir: V, radius: number): number | null {
  const b = o.x * dir.x + o.y * dir.y + o.z * dir.z;
  const c = o.x * o.x + o.y * o.y + o.z * o.z - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const tNear = -b - Math.sqrt(disc);
  return tNear > 1e-4 ? tNear : null;
}

function raySphere(o: V, dir: V, radius: number): number | null {
  const b = o.x * dir.x + o.y * dir.y + o.z * dir.z;
  const c = o.x * o.x + o.y * o.y + o.z * o.z - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const t0 = -b - s;
  const t1 = -b + s;
  if (t0 > EPS) return t0;
  if (t1 > EPS) return t1;
  return null;
}

function rayAabb(o: V, dir: V, tCap: number): number | null {
  let t0 = 0;
  let t1 = tCap;
  const bounds: Array<[number, number, number, number]> = [
    [o.x, dir.x, FLAG.x0, FLAG.x1],
    [o.y, dir.y, FLAG.y0, FLAG.y1],
    [o.z, dir.z, FLAG.z0, FLAG.z1],
  ];
  for (const [origin, d, lo, hi] of bounds) {
    if (Math.abs(d) < 1e-15) {
      if (origin < lo || origin > hi) return null;
      continue;
    }
    let ta = (lo - origin) / d;
    let tb = (hi - origin) / d;
    if (ta > tb) {
      const swap = ta;
      ta = tb;
      tb = swap;
    }
    if (ta > t0) t0 = ta;
    if (tb < t1) t1 = tb;
    if (t0 > t1) return null;
  }
  return t0 > EPS ? t0 : t1 > EPS ? t1 : null;
}

function classifySphere(p: V, path: number, beta: number): Hit {
  const r = hypot3(p.x, p.y, p.z) || 1;
  const x = p.x / r;
  const y = p.y / r;
  const z = p.z / r;
  const kind: HitKind = inFlagFootprint(x, y, z) ? "patch" : "sphere";
  return { kind, x, y, z, theta: thetaOf(x, y, z), path, beta };
}

function classifyFlag(p: V, path: number, beta: number): Hit | null {
  if (hypot3(p.x, p.y, p.z) <= 1.015) return null;
  return { kind: "flag", x: p.x, y: p.y, z: p.z, theta: Number.NaN, path, beta };
}

function miss(beta: number, path: number): Hit {
  return { kind: "miss", x: 0, y: 0, z: 0, theta: Number.NaN, path, beta };
}

function remember(pts: V[] | undefined, x: number, y: number, z: number) {
  if (pts) pts.push({ x, y, z });
}

function traceStraight(origin: V, dir: V, beta: number, pts?: V[]): Hit {
  remember(pts, origin.x, origin.y, origin.z);
  const tMoon = raySphere(origin, dir, R);
  const tFlag = rayAabb(origin, dir, 1e6);
  let flagHit: Hit | null = null;
  if (tFlag != null) {
    flagHit = classifyFlag(
      { x: origin.x + dir.x * tFlag, y: origin.y + dir.y * tFlag, z: origin.z + dir.z * tFlag },
      tFlag,
      beta,
    );
  }
  if (tMoon != null && (flagHit == null || tMoon <= tFlag!)) {
    const p = { x: origin.x + dir.x * tMoon, y: origin.y + dir.y * tMoon, z: origin.z + dir.z * tMoon };
    remember(pts, p.x, p.y, p.z);
    return classifySphere(p, tMoon, beta);
  }
  if (flagHit) {
    remember(pts, flagHit.x, flagHit.y, flagHit.z);
    return flagHit;
  }
  return miss(beta, 0);
}

type State = { x: number; y: number; z: number; px: number; py: number; pz: number };

function derive(cfg: Cfg, s: State) {
  const n = Math.max(indexAt(cfg, s), 1e-6);
  const g = gradIndex(cfg, s);
  return { dx: s.px / n, dy: s.py / n, dz: s.pz / n, dpx: g.x, dpy: g.y, dpz: g.z };
}

function addState(s: State, k: ReturnType<typeof derive>, h: number): State {
  return {
    x: s.x + k.dx * h,
    y: s.y + k.dy * h,
    z: s.z + k.dz * h,
    px: s.px + k.dpx * h,
    py: s.py + k.dpy * h,
    pz: s.pz + k.dpz * h,
  };
}

function renormalize(cfg: Cfg, s: State) {
  const n = indexAt(cfg, s);
  const mag = hypot3(s.px, s.py, s.pz);
  if (mag < 1e-12) return;
  const scale = n / mag;
  s.px *= scale;
  s.py *= scale;
  s.pz *= scale;
}

function rk4(cfg: Cfg, s: State, h: number) {
  const k1 = derive(cfg, s);
  const k2 = derive(cfg, addState(s, k1, h / 2));
  const k3 = derive(cfg, addState(s, k2, h / 2));
  const k4 = derive(cfg, addState(s, k3, h));
  const next: State = {
    x: s.x + (h / 6) * (k1.dx + 2 * k2.dx + 2 * k3.dx + k4.dx),
    y: s.y + (h / 6) * (k1.dy + 2 * k2.dy + 2 * k3.dy + k4.dy),
    z: s.z + (h / 6) * (k1.dz + 2 * k2.dz + 2 * k3.dz + k4.dz),
    px: s.px + (h / 6) * (k1.dpx + 2 * k2.dpx + 2 * k3.dpx + k4.dpx),
    py: s.py + (h / 6) * (k1.dpy + 2 * k2.dpy + 2 * k3.dpy + k4.dpy),
    pz: s.pz + (h / 6) * (k1.dpz + 2 * k2.dpz + 2 * k3.dpz + k4.dpz),
  };
  renormalize(cfg, next);
  return next;
}

function outsideShell(cfg: Cfg, p: V) {
  const g = gradIndex(cfg, p);
  return Math.abs(indexAt(cfg, p) - 1) < 1e-10 && hypot3(g.x, g.y, g.z) < 1e-10;
}

function traceGrin(cfg: Cfg, origin: V, dir: V, beta: number, pts?: V[]): Hit {
  let x = origin.x;
  let y = origin.y;
  let z = origin.z;
  let traveled = 0;
  const h = Math.max(cfg.step, 1e-4);
  const limit = cfg.maxPath;
  let px = dir.x;
  let py = dir.y;
  let pz = dir.z;
  let guard = 0;
  remember(pts, x, y, z);
  while (traveled < limit && guard < 200000) {
    guard += 1;
    const here = { x, y, z };
    if (outsideShell(cfg, here)) {
      const mag = hypot3(px, py, pz) || 1;
      const fly = { x: px / mag, y: py / mag, z: pz / mag };
      const rel = { x: x - cfg.cx, y: y - cfg.cy, z: z - cfg.cz };
      const insideBall = hypot3(rel.x, rel.y, rel.z) <= cfg.radius + 1e-4;
      if (!insideBall) {
        const tMoon = raySphere(here, fly, R);
        const tFlag = rayAabb(here, fly, limit - traveled);
        const lens = rayNear(rel, fly, cfg.radius);
        const events: Array<{ t: number; what: "moon" | "flag" | "lens" }> = [];
        if (tMoon != null) events.push({ t: tMoon, what: "moon" });
        if (tFlag != null) events.push({ t: tFlag, what: "flag" });
        if (lens != null) events.push({ t: lens, what: "lens" });
        events.sort((a, b) => a.t - b.t);
        const next = events.find((e) => e.t > EPS);
        if (!next || traveled + next.t > limit + 1e-6) return miss(beta, traveled);
        if (next.what === "moon") {
          const p = { x: x + fly.x * next.t, y: y + fly.y * next.t, z: z + fly.z * next.t };
          remember(pts, p.x, p.y, p.z);
          return classifySphere(p, traveled + next.t, beta);
        }
        if (next.what === "flag") {
          const p = { x: x + fly.x * next.t, y: y + fly.y * next.t, z: z + fly.z * next.t };
          const flag = classifyFlag(p, traveled + next.t, beta);
          if (flag) {
            remember(pts, p.x, p.y, p.z);
            return flag;
          }
        }
        const t = Math.max(h, next.t - h * 0.25);
        x += fly.x * t;
        y += fly.y * t;
        z += fly.z * t;
        traveled += t;
        remember(pts, x, y, z);
        const n = indexAt(cfg, { x, y, z });
        px = fly.x * n;
        py = fly.y * n;
        pz = fly.z * n;
        continue;
      }
    }
    const s0: State = { x, y, z, px, py, pz };
    const s1 = rk4(cfg, s0, h);
    const r0 = hypot3(x, y, z);
    const r1 = hypot3(s1.x, s1.y, s1.z);
    if (r0 > 1 && r1 <= 1) {
      const span = r0 - r1 || 1;
      const t = (r0 - 1) / span;
      const p = { x: x + (s1.x - x) * t, y: y + (s1.y - y) * t, z: z + (s1.z - z) * t };
      remember(pts, p.x, p.y, p.z);
      return classifySphere(p, traveled + h * t, beta);
    }
    const segLen = hypot3(s1.x - x, s1.y - y, s1.z - z);
    if (segLen > 1e-8) {
      const udir = { x: (s1.x - x) / segLen, y: (s1.y - y) / segLen, z: (s1.z - z) / segLen };
      const tFlag = rayAabb({ x, y, z }, udir, segLen);
      if (tFlag != null) {
        const p = { x: x + udir.x * tFlag, y: y + udir.y * tFlag, z: z + udir.z * tFlag };
        const flag = classifyFlag(p, traveled + tFlag, beta);
        if (flag) {
          remember(pts, p.x, p.y, p.z);
          return flag;
        }
      }
    }
    x = s1.x;
    y = s1.y;
    z = s1.z;
    px = s1.px;
    py = s1.py;
    pz = s1.pz;
    traveled += h;
    remember(pts, x, y, z);
    if (hypot3(x, y, z) > cfg.distance + cfg.radius + 40) return miss(beta, traveled);
  }
  return miss(beta, traveled);
}

export function trace(cfg: Cfg, beta: number, phi = 0): Hit {
  const origin = { x: -cfg.distance, y: 0, z: 0 };
  const dir = direction(beta, phi);
  if (shellStrength(cfg) === 0) return traceStraight(origin, dir, beta);
  return traceGrin(cfg, origin, dir, beta);
}

/** Same hit as trace(). The points are only for drawing. */
export function tracePath(cfg: Cfg, beta: number, phi = 0): { hit: Hit; pts: V[] } {
  const pts: V[] = [];
  const origin = { x: -cfg.distance, y: 0, z: 0 };
  const dir = direction(beta, phi);
  const hit = shellStrength(cfg) === 0 ? traceStraight(origin, dir, beta, pts) : traceGrin(cfg, origin, dir, beta, pts);
  return { hit, pts };
}

export type Stopped = "miss" | "jump" | "fold" | "straight" | "edge";
export type Sample = { beta: number; hit: Hit };

const BRIDGE_DEPTH = 4;
const SOFT_GAP = (4 * Math.PI) / 180;

/** Recursive bridge, depth 4. Not a single midpoint-within-10° test. */
export function bridge(cfg: Cfg, a: Sample, b: Sample, depth: number, phi: number): "ok" | "jump" | "fold" {
  if (b.hit.kind !== "sphere" || a.hit.kind !== "sphere") return "jump";
  if (b.hit.theta + 1e-3 < a.hit.theta) return "fold";
  const gap = b.hit.theta - a.hit.theta;
  if (gap <= SOFT_GAP) return "ok";
  if (depth <= 0) return "jump";
  const midBeta = 0.5 * (a.beta + b.beta);
  const mid = trace(cfg, midBeta, phi);
  if (mid.kind !== "sphere") return "jump";
  if (mid.theta < a.hit.theta - 1e-3 || mid.theta > b.hit.theta + 1e-3) return "fold";
  const left = bridge(cfg, a, { beta: midBeta, hit: mid }, depth - 1, phi);
  if (left !== "ok") return left;
  return bridge(cfg, { beta: midBeta, hit: mid }, b, depth - 1, phi);
}

export type Fan = {
  contTheta: number;
  contBeta: number;
  apparentBeta: number;
  stopped: Stopped;
  flag: boolean;
  samples: Sample[];
};

export function radialFan(cfg: Cfg, betaMax: number, steps: number, phi = 0): Fan {
  const n = Math.max(2, steps);
  const samples: Sample[] = [];
  for (let i = 0; i <= n; i++) samples.push({ beta: (betaMax * i) / n, hit: trace(cfg, (betaMax * i) / n, phi) });
  const flag = samples.some((s) => s.hit.kind === "flag" || s.hit.kind === "patch");
  if (shellStrength(cfg) === 0) {
    const limb = Math.asin(Math.min(1, R / cfg.distance));
    const theta = Math.acos(Math.min(1, R / cfg.distance));
    return { contTheta: theta, contBeta: limb, apparentBeta: limb, stopped: "straight", flag, samples };
  }
  if (samples[0].hit.kind !== "sphere") {
    return { contTheta: 0, contBeta: 0, apparentBeta: 0, stopped: "miss", flag, samples };
  }
  let contTheta = samples[0].hit.theta;
  let contBeta = 0;
  let stopped: Stopped = "edge";
  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1];
    const cur = samples[i];
    if (cur.hit.kind !== "sphere") {
      stopped = "miss";
      break;
    }
    const verdict = bridge(cfg, prev, cur, BRIDGE_DEPTH, phi);
    if (verdict !== "ok") {
      stopped = verdict;
      break;
    }
    contBeta = cur.beta;
    contTheta = cur.hit.theta;
    stopped = "edge";
  }
  let apparentBeta = 0;
  for (const s of samples) {
    if (s.hit.kind === "sphere" || s.hit.kind === "patch" || s.hit.kind === "flag") apparentBeta = s.beta;
  }
  return { contTheta, contBeta, apparentBeta, stopped, flag, samples };
}

export function flagProbe(cfg: Cfg, betaMax: number) {
  const phis = [0.6, 1.1, Math.PI / 2, 2.0, 2.6];
  for (const phi of phis) {
    for (let i = 0; i <= 8; i++) {
      const hit = trace(cfg, (betaMax * i) / 8, phi);
      if (hit.kind === "flag" || hit.kind === "patch") return true;
    }
  }
  return false;
}

export type Coverage = { unique: number; flag: boolean; pixels: number };

export function sampleCoverage(cfg: Cfg, halfFov: number, pixels: number): Coverage {
  const binsT = 24;
  const binsP = 48;
  const seen = new Uint8Array(binsT * binsP);
  let flag = false;
  const tanH = Math.tan(Math.min(halfFov, 1.2));
  const n = Math.max(4, pixels);
  for (let j = 0; j < n; j++) {
    const sy = ((j + 0.5) / n) * 2 - 1;
    for (let i = 0; i < n; i++) {
      const sx = ((i + 0.5) / n) * 2 - 1;
      const ry = sy * tanH;
      const rz = sx * tanH;
      const inv = 1 / Math.hypot(1, ry, rz);
      const beta = Math.acos(Math.max(-1, Math.min(1, inv)));
      const phi = Math.atan2(rz * inv, ry * inv);
      const hit = trace(cfg, beta, phi);
      if (hit.kind === "flag" || hit.kind === "patch") flag = true;
      if (hit.kind !== "sphere" && hit.kind !== "patch") continue;
      let ti = Math.floor((hit.theta / Math.PI) * binsT);
      if (ti < 0) ti = 0;
      if (ti >= binsT) ti = binsT - 1;
      let pi = Math.floor(((Math.atan2(hit.z, hit.y) + Math.PI) / (2 * Math.PI)) * binsP);
      if (pi < 0) pi = 0;
      if (pi >= binsP) pi = 0;
      seen[ti * binsP + pi] = 1;
    }
  }
  let unique = 0;
  for (let ti = 0; ti < binsT; ti++) {
    const t0 = (ti / binsT) * Math.PI;
    const t1 = ((ti + 1) / binsT) * Math.PI;
    const bin = (Math.cos(t0) - Math.cos(t1)) / (2 * binsP);
    for (let pi = 0; pi < binsP; pi++) if (seen[ti * binsP + pi]) unique += bin;
  }
  return { unique, flag, pixels: n };
}
