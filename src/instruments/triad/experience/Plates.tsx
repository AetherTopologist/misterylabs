import { useEffect, useRef } from "react";
import type { FieldSample, PointSet } from "../presentation";

function ramp(t: number): [number, number, number] {
  const x = Math.min(1, Math.max(0, t));
  const ink: [number, number, number] = [18, 22, 34];
  const brass: [number, number, number] = [212, 179, 106];
  const teal: [number, number, number] = [143, 208, 203];
  const mix = (a: [number, number, number], b: [number, number, number], u: number): [number, number, number] => [
    Math.round(a[0] + (b[0] - a[0]) * u),
    Math.round(a[1] + (b[1] - a[1]) * u),
    Math.round(a[2] + (b[2] - a[2]) * u),
  ];
  return x < 0.5 ? mix(ink, brass, x * 2) : mix(brass, teal, (x - 0.5) * 2);
}

/** Nearest stored sample. No interpolation, no new physics. */
export function FieldPlate({ sample, range }: { sample: FieldSample; range?: { lo: number; hi: number } }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    canvas.width = sample.nu;
    canvas.height = sample.nv;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let lo = range?.lo ?? Infinity;
    let hi = range?.hi ?? -Infinity;
    if (!range) {
      for (let i = 0; i < sample.values.length; i++) {
        if (sample.mask?.[i]) continue;
        const v = sample.values[i];
        if (!Number.isFinite(v)) continue;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    const img = ctx.createImageData(sample.nu, sample.nv);
    for (let i = 0; i < sample.values.length; i++) {
      const o = i * 4;
      if (sample.mask?.[i]) {
        img.data[o] = 120;
        img.data[o + 1] = 36;
        img.data[o + 2] = 32;
        img.data[o + 3] = 255;
        continue;
      }
      const v = sample.values[i];
      const t = !Number.isFinite(v) || hi === lo ? 0.5 : (v - lo) / (hi - lo);
      const [r, g, b] = ramp(t);
      img.data[o] = r;
      img.data[o + 1] = g;
      img.data[o + 2] = b;
      img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, [sample, range]);
  return (
    <figure className="p1-plate">
      <canvas ref={ref} className="p1-field" width={sample.nu} height={sample.nv} />
      <figcaption>
        {sample.label} · {sample.unit || "dimensionless"} · nearest sample, not interpolated
        {sample.maskMeaning ? ` · mask: ${sample.maskMeaning}` : ""} · {sample.provenance}
      </figcaption>
    </figure>
  );
}

/** xz projection of stored cell positions. Display only. */
export function CellCloud({ points, channel }: { points: PointSet; channel: string }) {
  const ch = points.channels.find((c) => c.key === channel) ?? points.channels[0];
  const n = points.positions.length / 3;
  let lo = Infinity;
  let hi = -Infinity;
  ch?.values.forEach((v) => {
    if (!Number.isFinite(v)) return;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  });
  const xs: number[] = [];
  const zs: number[] = [];
  for (let i = 0; i < n; i++) {
    xs.push(points.positions[i * 3]);
    zs.push(points.positions[i * 3 + 2]);
  }
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const span = Math.max(maxX - minX, maxZ - minZ, 1e-9);
  const surface = points.flags?.find((f) => /surface/i.test(f.key));
  return (
    <figure className="p1-plate">
      <svg className="p1-cells" viewBox="0 0 320 220" role="img">
        <title>{points.label}. xz projection. Not molecules.</title>
        {xs.map((x, i) => {
          const px = 24 + ((x - minX) / span) * 272;
          const py = 196 - ((zs[i] - minZ) / span) * 172;
          const t = !ch || hi === lo ? 0.5 : ((ch.values[i] ?? 0) - lo) / (hi - lo);
          const [r, g, b] = ramp(t);
          const edge = surface && surface.values[i] > 0;
          return <circle key={i} cx={px} cy={py} r={edge ? 4.2 : 3.1} fill={`rgb(${r},${g},${b})`} stroke={edge ? "#ebe6dc" : "none"} strokeWidth={edge ? 0.8 : 0} />;
        })}
      </svg>
      <figcaption>
        {points.label} · {ch ? `${ch.label} (${ch.unit || "channel"})` : "positions only"} · xz projection of stored points · {points.provenance}
      </figcaption>
    </figure>
  );
}
