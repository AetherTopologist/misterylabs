import { trace, type Cfg, type Hit } from "./kernel";
import { analytic } from "./transfer";

export type Plate = HTMLImageElement | null;
let cache: { img: HTMLImageElement; data: Uint8ClampedArray; width: number; height: number } | null = null;

function plateData(plate: HTMLImageElement) {
  if (cache?.img === plate) return cache;
  const canvas = document.createElement("canvas");
  canvas.width = plate.naturalWidth;
  canvas.height = plate.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(plate, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  cache = { img: plate, data, width: canvas.width, height: canvas.height };
  return cache;
}

function samplePlate(plate: Plate, hit: Hit): [number, number, number] | null {
  if (!plate?.complete || !plate.naturalWidth) return null;
  if (hit.kind !== "sphere" && hit.kind !== "patch") return null;
  const book = plateData(plate);
  if (!book) return null;
  const rho = hit.theta / Math.PI;
  const phi = Math.atan2(hit.z, hit.y);
  const x = Math.max(0, Math.min(book.width - 1, Math.floor((0.5 + 0.5 * rho * Math.cos(phi)) * book.width)));
  const y = Math.max(0, Math.min(book.height - 1, Math.floor((0.5 + 0.5 * rho * Math.sin(phi)) * book.height)));
  const o = (y * book.width + x) * 4;
  return [book.data[o], book.data[o + 1], book.data[o + 2]];
}

function shade(hit: Hit): [number, number, number] {
  if (hit.kind === "flag" || hit.kind === "patch") return [224, 184, 90];
  if (hit.kind !== "sphere") return [8, 9, 14];
  const v = Math.max(0, Math.min(1, (0.55 + 0.45 * Math.cos(hit.theta)) * (0.82 + 0.18 * Math.sin(12 * hit.y + 7 * hit.z))));
  return [Math.round(214 * v), Math.round(206 * v), Math.round(188 * v)];
}

export function paintFrame(canvas: HTMLCanvasElement, cfg: Cfg, halfFov: number, res: number, plate: Plate) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const n = Math.max(8, res);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(480 * dpr);
  canvas.height = Math.round(480 * dpr);
  canvas.style.width = "100%";
  canvas.style.height = "auto";
  const image = ctx.createImageData(n, n);
  const tanH = Math.tan(halfFov);
  for (let j = 0; j < n; j++) {
    const sy = 1 - ((j + 0.5) / n) * 2;
    for (let i = 0; i < n; i++) {
      const sx = ((i + 0.5) / n) * 2 - 1;
      const ry = sy * tanH;
      const rz = sx * tanH;
      const inv = 1 / Math.hypot(1, ry, rz);
      const hit = trace(cfg, Math.acos(Math.max(-1, Math.min(1, inv))), Math.atan2(rz * inv, ry * inv));
      const rgb = samplePlate(plate, hit) ?? shade(hit);
      const o = (j * n + i) * 4;
      image.data[o] = rgb[0];
      image.data[o + 1] = rgb[1];
      image.data[o + 2] = rgb[2];
      image.data[o + 3] = 255;
    }
  }
  const blot = document.createElement("canvas");
  blot.width = n;
  blot.height = n;
  blot.getContext("2d")?.putImageData(image, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(blot, 0, 0, canvas.width, canvas.height);
}

export function plateMae(cfg: Cfg, plate: Plate, n = 12) {
  if (!plate?.complete || !plate.naturalWidth) return null;
  const limb = analytic(cfg.distance).beta;
  const straight: Cfg = { ...cfg, curvature: 0, A: 0, profile: "none" };
  let acc = 0;
  let count = 0;
  for (let j = 0; j < n; j++) {
    const sy = ((j + 0.5) / n) * 2 - 1;
    for (let i = 0; i < n; i++) {
      const sx = ((i + 0.5) / n) * 2 - 1;
      const beta = limb * Math.hypot(sx, sy) * 0.98;
      if (beta >= limb) continue;
      const phi = Math.atan2(sx, sy);
      const a = samplePlate(plate, trace(cfg, beta, phi));
      const b = samplePlate(plate, trace(straight, beta, phi));
      if (!a || !b) continue;
      acc += (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])) / (3 * 255);
      count += 1;
    }
  }
  return count ? acc / count : null;
}

export function paintTransfer(canvas: HTMLCanvasElement, cfg: Cfg) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = 320;
  const h = 160;
  canvas.width = w;
  canvas.height = h;
  ctx.fillStyle = "#12141a";
  ctx.fillRect(0, 0, w, h);
  const betaMax = Math.min(0.95, analytic(cfg.distance).beta * 4);
  ctx.strokeStyle = "#3a4154";
  ctx.strokeRect(28, 10, w - 40, h - 28);
  for (let i = 0; i <= 48; i++) {
    const beta = (betaMax * i) / 48;
    const straight = trace({ ...cfg, curvature: 0, A: 0, profile: "none" }, beta, 0);
    const hit = trace(cfg, beta, 0);
    const mark = (theta: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(28 + (beta / betaMax) * (w - 40), 10 + (1 - theta / Math.PI) * (h - 28), 2.4, 2.4);
    };
    if (straight.kind === "sphere") mark(straight.theta, "#8d8678");
    if (hit.kind === "sphere") mark(hit.theta, "#e0b85a");
  }
  ctx.fillStyle = "#a79f90";
  ctx.font = "11px ui-monospace, monospace";
  ctx.fillText("β →    gold = this dial    dust = straight", 28, h - 4);
}
