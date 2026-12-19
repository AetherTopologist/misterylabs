import { FLAG, R, radialFan, trace, tracePath, type Cfg, type Hit, type HitKind } from "./kernel";
import { analytic } from "./transfer";
import { HALF_FOV } from "./presets";

export type RGB = { r: number; g: number; b: number };
export type PlateBook = { data: Uint8ClampedArray; size: number; cx: number; cy: number; r: number };
export type FilmMode = "color" | "polar" | "hemisphere" | "path" | "hit" | "seam";

export type FilmPixel = {
  kind: HitKind;
  theta: number;
  phi: number;
  path: number;
  x: number;
  y: number;
  z: number;
  beta: number;
};

export type Film = { n: number; pixels: FilmPixel[]; maxPath: number };

export type DrawnRay = { beta: number; phi: number; hit: Hit; pts: { x: number; y: number; z: number }[] };

const INK = "#0c0e14";
const GOLD = "#e0b85a";
const CYAN = "#7ec8c3";
const VIOLET = "#9b8cff";

export function loadPlate(img: HTMLImageElement): PlateBook {
  const size = 420;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (!g) return { data: new Uint8ClampedArray(size * size * 4), size, cx: size / 2, cy: size / 2, r: size / 2 - 2 };
  const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  g.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  const data = g.getImageData(0, 0, size, size).data;
  let minX = size;
  let minY = size;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const i = (y * size + x) * 4;
      const lum = 0.3 * data[i] + 0.5 * data[i + 1] + 0.2 * data[i + 2];
      if (lum > 16) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  return {
    data,
    size,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    r: Math.max(8, Math.min(maxX - minX, maxY - minY) / 2),
  };
}

export function sampleAt(plate: PlateBook | null, rho: number, phi: number): RGB {
  const t = Math.max(0, Math.min(1, rho));
  if (!plate) {
    const shade = Math.round(214 - t * 70);
    return { r: shade, g: shade, b: Math.round(shade * 0.96) };
  }
  const u = 0.5 + 0.5 * t * Math.cos(phi);
  const v = 0.5 + 0.5 * t * Math.sin(phi);
  const x = plate.cx + (u - 0.5) * 2 * plate.r;
  const y = plate.cy - (v - 0.5) * 2 * plate.r;
  const dx = x - plate.cx;
  const dy = y - plate.cy;
  if (dx * dx + dy * dy > plate.r * plate.r * 1.002) return { r: 12, g: 14, b: 18 };
  const ix = Math.max(0, Math.min(plate.size - 1, Math.round(x)));
  const iy = Math.max(0, Math.min(plate.size - 1, Math.round(y)));
  const i = (iy * plate.size + ix) * 4;
  return { r: plate.data[i], g: plate.data[i + 1], b: plate.data[i + 2] };
}

export function sampleTheta(plate: PlateBook | null, theta: number, phi: number) {
  return sampleAt(plate, theta / Math.PI, phi);
}

function css(c: RGB) {
  return `rgb(${c.r | 0},${c.g | 0},${c.b | 0})`;
}

function flagRGB(x: number, z: number): RGB {
  const u = (x - FLAG.x0) / (FLAG.x1 - FLAG.x0);
  const v = (z - FLAG.z0) / (FLAG.z1 - FLAG.z0);
  if (u < 0.42 && v > 0.5) return { r: 20, g: 42, b: 96 };
  const stripe = Math.floor((1 - v) * 7);
  return stripe % 2 === 0 ? { r: 186, g: 28, b: 48 } : { r: 236, g: 232, b: 224 };
}

export function chamberLayout(w: number, h: number, distance: number) {
  const xMin = -distance - 1.35;
  const xMax = 4.4;
  const zMin = -2.7;
  const zMax = 2.7;
  const pad = 18;
  const s = Math.min((w - pad * 2) / (xMax - xMin), (h - pad * 2) / (zMax - zMin));
  const ox = (w - s * (xMax - xMin)) / 2;
  const oy = (h - s * (zMax - zMin)) / 2;
  return {
    s,
    X: (x: number) => ox + (x - xMin) * s,
    Y: (z: number) => oy + (zMax - z) * s,
    worldX: (px: number) => xMin + (px - ox) / s,
    worldZ: (py: number) => zMax - (py - oy) / s,
  };
}

function fit(canvas: HTMLCanvasElement) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(2, Math.round((rect.width || canvas.clientWidth || 320) * dpr));
  const h = Math.max(2, Math.round((rect.height || canvas.clientHeight || 180) * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return { ctx: canvas.getContext("2d"), w, h, dpr };
}

export function castBow(cfg: Cfg, count = 13): DrawnRay[] {
  const limb = Math.asin(Math.min(1, R / cfg.distance));
  const betaMax = Math.min(0.9, Math.max(limb * 1.45, 0.28));
  const n = count % 2 === 0 ? count + 1 : count;
  const rays: DrawnRay[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * 2 - 1;
    const beta = Math.abs(t) * betaMax;
    const phi = Math.abs(t) < 1e-9 ? 0 : t > 0 ? Math.PI / 2 : -Math.PI / 2;
    const path = tracePath(cfg, beta, phi);
    rays.push({ beta, phi, hit: path.hit, pts: path.pts });
  }
  return rays;
}

export function castFilm(cfg: Cfg, n: number, halfFov = HALF_FOV): Film {
  const tanH = Math.tan(halfFov);
  const pixels: FilmPixel[] = [];
  let maxPath = 0;
  for (let j = 0; j < n; j++) {
    const sy = 1 - ((j + 0.5) / n) * 2;
    for (let i = 0; i < n; i++) {
      const sx = ((i + 0.5) / n) * 2 - 1;
      const ry = sy * tanH;
      const rz = sx * tanH;
      const inv = 1 / Math.hypot(1, ry, rz);
      const beta = Math.acos(Math.max(-1, Math.min(1, inv)));
      const phi = Math.atan2(rz * inv, ry * inv);
      const hit = trace(cfg, beta, phi);
      if (hit.path > maxPath) maxPath = hit.path;
      pixels.push({
        kind: hit.kind,
        theta: hit.theta,
        phi: Math.atan2(hit.z, hit.y),
        path: hit.path,
        x: hit.x,
        y: hit.y,
        z: hit.z,
        beta,
      });
    }
  }
  return { n, pixels, maxPath };
}

export function measuredHemispheres(film: Film) {
  const binsT = 24;
  const binsP = 48;
  const seen = new Uint8Array(binsT * binsP);
  let flag = false;
  for (const p of film.pixels) {
    if (p.kind === "flag" || p.kind === "patch") flag = true;
    if (p.kind !== "sphere" && p.kind !== "patch") continue;
    let ti = Math.floor((p.theta / Math.PI) * binsT);
    let pi = Math.floor(((Math.atan2(p.z, p.y) + Math.PI) / (2 * Math.PI)) * binsP);
    if (ti < 0) ti = 0;
    if (ti >= binsT) ti = binsT - 1;
    if (pi < 0) pi = 0;
    if (pi >= binsP) pi = 0;
    seen[ti * binsP + pi] = 1;
  }
  let near = 0;
  let far = 0;
  for (let ti = 0; ti < binsT; ti++) {
    const t0 = (ti / binsT) * Math.PI;
    const t1 = ((ti + 1) / binsT) * Math.PI;
    const bin = (Math.cos(t0) - Math.cos(t1)) / (2 * binsP);
    const mid = (t0 + t1) / 2;
    for (let pi = 0; pi < binsP; pi++) {
      if (!seen[ti * binsP + pi]) continue;
      if (mid < Math.PI / 2) near += bin;
      else far += bin;
    }
  }
  return { near, far, unique: near + far, flag };
}

export function cutSummary(cfg: Cfg) {
  const limb = analytic(cfg.distance).beta;
  const fan = radialFan(cfg, Math.min(0.95, Math.max(limb * 2, 0.2)), 32, Math.PI / 2);
  return fan;
}

function kindCode(kind: HitKind) {
  if (kind === "flag" || kind === "patch") return 2;
  if (kind === "sphere") return 1;
  return 0;
}

export function diagnosticRGB(
  mode: FilmMode,
  kind: HitKind,
  theta: number,
  path: number,
  maxPath: number,
  plate: PlateBook | null,
  x: number,
  z: number,
  phi: number,
): RGB {
  const code = kindCode(kind);
  if (mode === "hit") return code ? { r: 224, g: 184, b: 90 } : { r: 28, g: 32, b: 40 };
  if (!code) return { r: 18, g: 22, b: 30 };
  if (mode === "polar") {
    const t = Number.isFinite(theta) ? theta / Math.PI : 0;
    return { r: Math.round(40 + 190 * t), g: Math.round(210 - 80 * t), b: Math.round(190 - 120 * t) };
  }
  if (mode === "hemisphere") {
    if (code === 2) return { r: 186, g: 28, b: 48 };
    if (theta > Math.PI / 2) return { r: 155, g: 140, b: 255 };
    return { r: 214, g: 206, b: 188 };
  }
  if (mode === "path") {
    const t = maxPath > 0 ? Math.max(0, Math.min(1, path / maxPath)) : 0;
    return { r: Math.round(40 + 190 * t), g: Math.round(48 + 90 * t), b: Math.round(70) };
  }
  if (mode === "seam") {
    if (code === 2) return flagRGB(x, z);
    const t = Number.isFinite(theta) ? theta / Math.PI : 0;
    const v = Math.round(255 * t * t);
    return { r: v, g: v, b: v };
  }
  if (code === 2) return flagRGB(x, z);
  return sampleTheta(plate, Number.isFinite(theta) ? theta : 0, phi);
}

export function paintChamber(
  canvas: HTMLCanvasElement,
  rays: DrawnRay[],
  cfg: Cfg,
  selected: number | null,
  plate: PlateBook | null,
  contours: boolean,
  misses: boolean,
  extra: DrawnRay | null,
) {
  const { ctx, w, h } = fit(canvas);
  if (!ctx) return;
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, h);
  const { X, Y, s } = chamberLayout(w, h, cfg.distance);
  const amp = cfg.A * Math.max(0, cfg.curvature);
  if (contours && cfg.radius > 0 && amp > 0.01) {
    ctx.save();
    ctx.strokeStyle = VIOLET;
    ctx.lineWidth = Math.max(1, s * 0.015);
    ctx.setLineDash([Math.max(3, s * 0.08), Math.max(4, s * 0.1)]);
    for (const u of [1, 0.62, 0.3]) {
      ctx.globalAlpha = u === 1 ? 0.9 : 0.35;
      ctx.beginPath();
      ctx.arc(X(cfg.cx), Y(cfg.cz), Math.max(1, s * cfg.radius * u), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = VIOLET;
    ctx.beginPath();
    ctx.arc(X(cfg.cx), Y(cfg.cz), Math.max(4, s * 0.07), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d9d3ff";
    ctx.font = `${Math.max(12, s * 0.16)}px ui-sans-serif, sans-serif`;
    ctx.fillText(`n ${(1 + amp).toFixed(2)}`, X(cfg.cx) + s * 0.14, Y(cfg.cz) - s * 0.12);
    ctx.restore();
  }
  const mx = X(0);
  const my = Y(0);
  ctx.beginPath();
  ctx.arc(mx, my, s, 0, Math.PI * 2);
  ctx.fillStyle = "#141821";
  ctx.fill();
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2;
    const x = Math.cos(a);
    const z = Math.sin(a);
    const theta = Math.acos(Math.max(-1, Math.min(1, -x)));
    const col = sampleTheta(plate, theta, Math.atan2(z, 1e-6));
    ctx.strokeStyle = css(col);
    ctx.lineWidth = Math.max(2, s * 0.07);
    ctx.beginPath();
    ctx.moveTo(mx + x * s * 0.9, my - z * s * 0.9);
    ctx.lineTo(mx + x * s * 0.99, my - z * s * 0.99);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(mx, my, s, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(235,230,220,0.4)";
  ctx.lineWidth = Math.max(1, s * 0.018);
  ctx.stroke();
  ctx.setLineDash([3, 4]);
  ctx.strokeStyle = "rgba(235,230,220,0.2)";
  ctx.beginPath();
  ctx.moveTo(X(0), Y(-1));
  ctx.lineTo(X(0), Y(1));
  ctx.stroke();
  ctx.setLineDash([]);
  const stripes = 7;
  for (let k = 0; k < stripes; k++) {
    const zA = FLAG.z1 - (k / stripes) * (FLAG.z1 - FLAG.z0);
    const zB = FLAG.z1 - ((k + 1) / stripes) * (FLAG.z1 - FLAG.z0);
    const col = flagRGB((FLAG.x0 + FLAG.x1) / 2, (zA + zB) / 2);
    ctx.fillStyle = css(col);
    const top = Math.min(Y(zA), Y(zB));
    const bot = Math.max(Y(zA), Y(zB));
    ctx.fillRect(X(FLAG.x0), top, Math.max(1, X(FLAG.x1) - X(FLAG.x0)), Math.max(1, bot - top));
  }
  const canton = flagRGB(FLAG.x0 + 0.05, FLAG.z1 - 0.02);
  ctx.fillStyle = css(canton);
  ctx.fillRect(X(FLAG.x0), Y(FLAG.z1), (X(FLAG.x1) - X(FLAG.x0)) * 0.42, Math.max(1, Y(FLAG.z0 + (FLAG.z1 - FLAG.z0) * 0.5) - Y(FLAG.z1)));

  const draw = (ray: DrawnRay, on: boolean) => {
    const kind = kindCode(ray.hit.kind);
    if (!kind && !misses && !on) return;
    ctx.beginPath();
    ray.pts.forEach((p, i) => {
      const px = X(p.x);
      const py = Y(p.z);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = on ? "#fff6d8" : kind === 2 ? "#e7b2b8" : kind ? GOLD : "rgba(224,184,90,0.28)";
    ctx.lineWidth = on ? Math.max(2, s * 0.03) : Math.max(1, s * 0.016);
    ctx.stroke();
    const end = ray.pts[ray.pts.length - 1];
    if (!end) return;
    ctx.beginPath();
    ctx.arc(X(end.x), Y(end.z), on ? s * 0.05 : s * 0.028, 0, Math.PI * 2);
    ctx.fillStyle = kind === 2 ? "#c4344a" : kind ? GOLD : "rgba(224,184,90,0.35)";
    ctx.fill();
  };
  rays.forEach((ray, i) => draw(ray, selected === i));
  if (extra) draw(extra, true);

  const eye = Math.max(8, s * 0.16);
  ctx.beginPath();
  ctx.arc(X(-cfg.distance), Y(0), eye, 0, Math.PI * 2);
  ctx.fillStyle = CYAN;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(X(-cfg.distance) + eye * 0.28, Y(0), eye * 0.35, 0, Math.PI * 2);
  ctx.fillStyle = "#10221f";
  ctx.fill();
  ctx.fillStyle = CYAN;
  ctx.font = `${Math.max(11, s * 0.14)}px ui-sans-serif, sans-serif`;
  ctx.fillText("observer", X(-cfg.distance) - eye, Y(0) + eye * 1.7);
  ctx.fillStyle = "#e7b2b8";
  ctx.fillText("seam", X(FLAG.x1) + 4, Y((FLAG.z0 + FLAG.z1) / 2));
}

export function nearestRay(canvas: HTMLCanvasElement, rays: DrawnRay[], distance: number, clientX: number, clientY: number) {
  const rect = canvas.getBoundingClientRect();
  const dpr = canvas.width / Math.max(1, rect.width);
  const x = (clientX - rect.left) * dpr;
  const y = (clientY - rect.top) * dpr;
  const { X, Y } = chamberLayout(canvas.width, canvas.height, distance);
  let best = -1;
  let bestD = 16 * dpr;
  rays.forEach((ray, i) => {
    for (let s = 0; s < ray.pts.length; s += 2) {
      const p = ray.pts[s];
      const d = Math.hypot(X(p.x) - x, Y(p.z) - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  });
  return best;
}

export function fieldHit(canvas: HTMLCanvasElement, cfg: Cfg, clientX: number, clientY: number) {
  const rect = canvas.getBoundingClientRect();
  const dpr = canvas.width / Math.max(1, rect.width);
  const x = (clientX - rect.left) * dpr;
  const y = (clientY - rect.top) * dpr;
  const lay = chamberLayout(canvas.width, canvas.height, cfg.distance);
  const dx = lay.X(cfg.cx) - x;
  const dy = lay.Y(cfg.cz) - y;
  return Math.hypot(dx, dy) < Math.max(14, lay.s * 0.18);
}

export function fieldAt(canvas: HTMLCanvasElement, distance: number, clientX: number, clientY: number) {
  const rect = canvas.getBoundingClientRect();
  const dpr = canvas.width / Math.max(1, rect.width);
  const lay = chamberLayout(canvas.width, canvas.height, distance);
  return {
    cx: lay.worldX((clientX - rect.left) * dpr),
    cz: lay.worldZ((clientY - rect.top) * dpr),
  };
}

export function paintObserver(
  canvas: HTMLCanvasElement,
  film: Film,
  plate: PlateBook | null,
  distance: number,
  ghost: number,
  selected: number | null,
) {
  const { ctx, w, h } = fit(canvas);
  if (!ctx) return;
  ctx.fillStyle = "#090a0e";
  ctx.fillRect(0, 0, w, h);
  const buf = document.createElement("canvas");
  buf.width = film.n;
  buf.height = film.n;
  const bctx = buf.getContext("2d");
  if (!bctx) return;
  const pix = bctx.createImageData(film.n, film.n);
  film.pixels.forEach((p, i) => {
    const col = p.kind === "miss" ? { r: 9, g: 10, b: 14 } : diagnosticRGB("color", p.kind, p.theta, p.path, film.maxPath, plate, p.x, p.z, p.phi);
    const o = i * 4;
    pix.data[o] = col.r;
    pix.data[o + 1] = col.g;
    pix.data[o + 2] = col.b;
    pix.data[o + 3] = 255;
  });
  bctx.putImageData(pix, 0, 0);
  const side = Math.min(w, h);
  const ox = (w - side) / 2;
  const oy = (h - side) / 2;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(buf, ox, oy, side, side);
  const limb = Math.asin(Math.min(0.999, R / distance));
  const ndc = Math.tan(limb) / Math.tan(HALF_FOV);
  ctx.save();
  ctx.strokeStyle = "rgba(126,200,195,0.7)";
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = Math.max(1, side * 0.004);
  ctx.beginPath();
  ctx.arc(ox + side / 2, oy + side / 2, (ndc * side) / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (ghost > 0.02 && plate) {
    ctx.save();
    ctx.globalAlpha = ghost;
    ctx.beginPath();
    ctx.arc(ox + side / 2, oy + side / 2, (ndc * side) / 2, 0, Math.PI * 2);
    ctx.clip();
    const src = plateCanvas(plate);
    const d = ndc * side;
    ctx.drawImage(src, ox + (side - d) / 2, oy + (side - d) / 2, d, d);
    ctx.restore();
  }
  if (selected != null && film.pixels[selected] && film.pixels[selected].kind !== "miss") {
    const col = selected % film.n;
    const row = Math.floor(selected / film.n);
    ctx.strokeStyle = "#fff6d8";
    ctx.lineWidth = Math.max(1, side / film.n);
    ctx.strokeRect(ox + (col * side) / film.n, oy + (row * side) / film.n, side / film.n, side / film.n);
  }
}

const plateCache = new WeakMap<PlateBook, HTMLCanvasElement>();
function plateCanvas(plate: PlateBook) {
  const hit = plateCache.get(plate);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = plate.size;
  c.height = plate.size;
  const g = c.getContext("2d");
  if (g) g.putImageData(new ImageData(new Uint8ClampedArray(plate.data), plate.size, plate.size), 0, 0);
  plateCache.set(plate, c);
  return c;
}

export function pixelAt(canvas: HTMLCanvasElement, film: Film, clientX: number, clientY: number) {
  const rect = canvas.getBoundingClientRect();
  const side = Math.min(rect.width, rect.height);
  const ox = (rect.width - side) / 2;
  const oy = (rect.height - side) / 2;
  const u = (clientX - rect.left - ox) / side;
  const v = (clientY - rect.top - oy) / side;
  if (u < 0 || v < 0 || u >= 1 || v >= 1) return null;
  const i = Math.min(film.n - 1, Math.floor(u * film.n));
  const j = Math.min(film.n - 1, Math.floor(v * film.n));
  return j * film.n + i;
}

export function paintStrip(canvas: HTMLCanvasElement, rays: DrawnRay[], plate: PlateBook | null, mode: FilmMode, selected: number | null) {
  const { ctx, w, h } = fit(canvas);
  if (!ctx) return;
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, h);
  const maxPath = rays.reduce((m, r) => Math.max(m, r.hit.path), 0);
  const gap = Math.max(1, w * 0.004);
  const cw = (w - gap * (rays.length + 1)) / Math.max(1, rays.length);
  rays.forEach((ray, i) => {
    const col = diagnosticRGB(mode, ray.hit.kind, ray.hit.theta, ray.hit.path, maxPath, plate, ray.hit.x, ray.hit.z, ray.phi);
    ctx.fillStyle = css(col);
    const px = gap + i * (cw + gap);
    ctx.fillRect(px, gap, Math.max(1, cw), h - gap * 2);
    if (selected === i) {
      ctx.strokeStyle = "#fff6d8";
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 0.5, gap + 0.5, Math.max(1, cw) - 1, h - gap * 2 - 1);
    }
  });
}

export function paintDetector(canvas: HTMLCanvasElement, film: Film, plate: PlateBook | null, mode: FilmMode) {
  const { ctx, w, h } = fit(canvas);
  if (!ctx) return;
  const buf = document.createElement("canvas");
  buf.width = film.n;
  buf.height = film.n;
  const bctx = buf.getContext("2d");
  if (!bctx) return;
  const pix = bctx.createImageData(film.n, film.n);
  film.pixels.forEach((p, i) => {
    const col = diagnosticRGB(mode, p.kind, p.theta, p.path, film.maxPath, plate, p.x, p.z, p.phi);
    const o = i * 4;
    pix.data[o] = col.r;
    pix.data[o + 1] = col.g;
    pix.data[o + 2] = col.b;
    pix.data[o + 3] = 255;
  });
  bctx.putImageData(pix, 0, 0);
  ctx.fillStyle = "#090a0e";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  const side = Math.min(w, h);
  ctx.drawImage(buf, (w - side) / 2, (h - side) / 2, side, side);
}

export function paintCoverage(canvas: HTMLCanvasElement, film: Film, plate: PlateBook | null, distance: number, axisymmetric: boolean, contTheta: number) {
  const { ctx, w, h } = fit(canvas);
  if (!ctx) return;
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, h);
  const side = Math.min(w, h) * 0.78;
  const cx = w * 0.38;
  const cy = h / 2;
  const r = side / 2;
  const nt = 36;
  const np = 72;
  const mark = new Uint8Array(nt * np);
  for (const p of film.pixels) {
    if (p.kind !== "sphere" && p.kind !== "patch") continue;
    let ti = Math.floor((p.theta / Math.PI) * nt);
    let pi = Math.floor(((Math.atan2(p.z, p.y) + Math.PI) / (2 * Math.PI)) * np);
    if (ti < 0) ti = 0;
    if (ti > nt - 1) ti = nt - 1;
    if (pi < 0) pi = 0;
    if (pi > np - 1) pi = np - 1;
    mark[ti * np + pi] = 1;
  }
  const grown = new Uint8Array(mark);
  for (let ti = 0; ti < nt; ti++) {
    for (let pi = 0; pi < np; pi++) {
      if (!mark[ti * np + pi]) continue;
      for (const dt of [-1, 0, 1]) {
        for (const dp of [-1, 0, 1]) {
          const t2 = ti + dt;
          if (t2 < 0 || t2 >= nt) continue;
          let p2 = pi + dp;
          if (p2 < 0) p2 += np;
          if (p2 >= np) p2 -= np;
          grown[t2 * np + p2] = 1;
        }
      }
    }
  }
  const step = Math.max(2, Math.round(side / 140));
  for (let y = -r; y <= r; y += step) {
    for (let x = -r; x <= r; x += step) {
      const rho = Math.hypot(x, y) / r;
      if (rho > 1) continue;
      const theta = rho * Math.PI;
      const phi = Math.atan2(y, x);
      let ti = Math.floor((theta / Math.PI) * nt);
      let pi = Math.floor(((phi + Math.PI) / (2 * Math.PI)) * np);
      if (ti > nt - 1) ti = nt - 1;
      if (pi < 0) pi = 0;
      if (pi > np - 1) pi = np - 1;
      const hit = grown[ti * np + pi] === 1;
      if (hit) {
        ctx.fillStyle = css(sampleTheta(plate, theta, phi));
      } else {
        ctx.fillStyle = "#2a3344";
      }
      ctx.fillRect(cx + x, cy - y, step + 0.4, step + 0.4);
    }
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(235,230,220,0.55)";
  ctx.stroke();
  const thetaLimb = Math.acos(Math.min(1, R / Math.max(distance, 1.01)));
  ctx.beginPath();
  ctx.arc(cx, cy, r * (thetaLimb / Math.PI), 0, Math.PI * 2);
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = CYAN;
  ctx.stroke();
  ctx.setLineDash([]);
  if (axisymmetric && contTheta > thetaLimb + 0.02) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * (contTheta / Math.PI), 0, Math.PI * 2);
    ctx.strokeStyle = GOLD;
    ctx.setLineDash([2, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.font = `${Math.max(11, side * 0.045)}px ui-sans-serif, sans-serif`;
  const labelX = cx + r + 14;
  const labels: Array<[string, string, number]> = [
    ["measured", GOLD, -18],
    ["unseen", "#8ea0b8", 2],
    ["straight limb", CYAN, 22],
  ];
  if (labelX + 90 < w) {
    for (const [text, color, dy] of labels) {
      ctx.fillStyle = color;
      ctx.fillText(text, labelX, cy + dy);
    }
  } else {
    labels.forEach(([text, color], i) => {
      ctx.fillStyle = color;
      ctx.fillText(text, 12, h - 14 - (labels.length - 1 - i) * 16);
    });
  }
}

const BANDS = ["#e0b85a", "#7ec8c3", "#c47a5a", "#9b8cff", "#d45d6e"];

export function paintLesson(canvas: HTMLCanvasElement, rho: number) {
  const { ctx, w, h } = fit(canvas);
  if (!ctx) return;
  ctx.fillStyle = "#0c0e14";
  ctx.fillRect(0, 0, w, h);
  const r = Math.min(w, h) * 0.28;
  const disk = { x: w * 0.28, y: h * 0.55 };
  const sphere = { x: w * 0.72, y: h * 0.55 };
  for (let i = 5; i >= 1; i--) {
    const edge = i / 5;
    ctx.beginPath();
    ctx.arc(disk.x, disk.y, r * edge, 0, Math.PI * 2);
    ctx.fillStyle = BANDS[i - 1];
    ctx.globalAlpha = edge <= rho + 1e-6 ? 0.95 : 0.18;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(244,239,230,0.7)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(disk.x, disk.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(disk.x, disk.y, r * 0.5, 0, Math.PI * 2);
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 5; i >= 1; i--) {
    const edge = i / 5;
    const theta = edge * Math.PI;
    const cap = r * (theta / Math.PI);
    ctx.beginPath();
    ctx.arc(sphere.x, sphere.y, cap, 0, Math.PI * 2);
    ctx.fillStyle = BANDS[i - 1];
    ctx.globalAlpha = edge <= rho + 1e-6 ? 0.95 : 0.16;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(244,239,230,0.75)";
  ctx.beginPath();
  ctx.arc(sphere.x, sphere.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#c4344a";
  ctx.beginPath();
  ctx.arc(sphere.x, sphere.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f4efe6";
  ctx.font = `${Math.max(12, r * 0.16)}px ui-sans-serif, sans-serif`;
  ctx.fillText("plate", disk.x - r, disk.y - r - 10);
  ctx.fillText("sphere", sphere.x - r, sphere.y - r - 10);
  ctx.fillStyle = GOLD;
  ctx.fillText("ρ = ½", disk.x - 18, disk.y + 4);
  ctx.fillStyle = "#c4344a";
  ctx.fillText("seam", sphere.x + 8, sphere.y - 6);
}

export function lessonNumbers(rho: number) {
  const disk = rho * rho;
  const theta = Math.PI * rho;
  const sphere = 0.5 * (1 - Math.cos(theta));
  return { disk, sphere, theta };
}
