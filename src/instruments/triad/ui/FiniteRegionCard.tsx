import { useEffect, useMemo, useRef, useState } from "react";
import { engine } from "../sim/engine";
import type { Dipole } from "../sim/fields";
import type { Shape } from "../sim/finiteRegion";
import { triadIncident } from "../sim/finiteRegionDiagnostics";
import { FR_BANNER, FR_DEFAULT, type FrIncidence, type FrMode, type FrResult, type FrSpec, type SlicePlane } from "../sim/finiteRegionView";
import type { Polarizability, V3 } from "../sim/volumeIntegral";
import { MASK_LOW, SEQ, cyclic, dim, diverging, ramp, type RGB } from "./fieldColor";
import { sci } from "./format";
import { importAbsorption, runThermal, THERMAL_FIXTURES, type ThermalLedger } from "../sim/thermal";

/**
 * CC-R2-C4 The Finite Region Bureau. Supporting experiment, off by default. Solves run on demand in a Web Worker
 * (progress, cancellation, stale-result protection); nothing is solved per animation frame. Includes The Molecular
 * Choir inspector: the induced dipoles are EFFECTIVE DISCRETIZED MATERIAL ELEMENTS (cells), not molecules or nuclei.
 */

type Ordering = "engine" | "reversed" | "in-phase";
type RegionPreset = "oblate" | "tilted" | "sphere" | "prolate";
type ColorMode = "magnitude" | "phase" | "carrier" | "absorption" | "temperature";
type ThermalView = { dT: Float64Array; ledger: ThermalLedger; powerW: number; emPowerW: number; E0: number; hours: number; hConv: number };
type Job = { id: number; key: string; spec: FrSpec; ordering: Ordering };

const SHAPES: { id: string; label: string; shape: Shape }[] = [
  { id: "ellipsoid", label: "Prolate ellipsoid 1:1:2 (matched volume)", shape: { kind: "ellipsoid", a: 0.794, b: 0.794, c: 1.587 } },
  { id: "oblate", label: "Oblate ellipsoid 2:2:1 (matched volume)", shape: { kind: "ellipsoid", a: 1.26, b: 1.26, c: 0.63 } },
  { id: "cylinder", label: "Finite cylinder h = 2r (matched volume)", shape: { kind: "cylinder", r: 0.874, h: 1.747 } },
  { id: "box", label: "Slab-like box 3:3:1 (matched volume)", shape: { kind: "box", lx: 2.32, ly: 2.32, lz: 0.776 } },
  { id: "shell", label: "Hollow shell r_in = 0.6 r_out (matched volume)", shape: { kind: "shell", rOut: 1.084, rIn: 0.65 } },
];

function triadSpec(base: FrSpec, freqHz: number, preset: RegionPreset, ordering: Ordering): FrSpec {
  const f = engine.formation();
  const live = engine.sources().filter((d: Dipole) => !d.dark);
  const ph0 = live.length ? live[0].phase : 0;
  const re = live.map((d) => ({ ...d, phase: ordering === "engine" ? d.phase : ordering === "reversed" ? 2 * ph0 - d.phase : ph0 }));
  const inc = triadIncident(re);
  const e1: V3 = [f.e1.x, f.e1.y, f.e1.z], e2: V3 = [f.e2.x, f.e2.y, f.e2.z], n: V3 = [f.n.x, f.n.y, f.n.z];
  const t = (30 * Math.PI) / 180;
  const orient: [V3, V3, V3] =
    preset === "tilted"
      ? [e1, [0, 1, 2].map((a) => e2[a] * Math.cos(t) + n[a] * Math.sin(t)) as V3, [0, 1, 2].map((a) => -e2[a] * Math.sin(t) + n[a] * Math.cos(t)) as V3]
      : [e1, e2, n];
  const shape: Shape =
    preset === "sphere" ? { kind: "sphere", r: Math.cbrt(14 * 14 * 7) } : preset === "prolate" ? { kind: "ellipsoid", a: 18, b: 9.8, c: 7.8 } : { kind: "ellipsoid", a: 14, b: 14, c: 7 };
  return { ...base, mode: "triad", shape, triad: { dipoles: inc.dipoles, centre: [f.origin.x, f.origin.y, f.origin.z], orient, freqHz, formationDiameterM: 2 * f.radius } };
}

/* ------------------------------------------------------------------------------------------ helpers */
const mag6 = (a: Float64Array, k: number) => Math.sqrt(a[6 * k] ** 2 + a[6 * k + 1] ** 2 + a[6 * k + 2] ** 2 + a[6 * k + 3] ** 2 + a[6 * k + 4] ** 2 + a[6 * k + 5] ** 2);
const comp = (a: Float64Array, k: number, c: number): [number, number] => [a[6 * k + 2 * c], a[6 * k + 2 * c + 1]];
const fe = (v: number) => (Number.isFinite(v) ? v.toExponential(3) : "not computed");
const polar = (re: number, im: number) => `${Math.hypot(re, im).toExponential(2)} ∠ ${((Math.atan2(im, re) * 180) / Math.PI).toFixed(0)}°`;

function dominantAxis(r: FrResult): number {
  const s = [0, 0, 0];
  for (let j = 0; j < r.N; j++) for (let a = 0; a < 3; a++) s[a] += r.cells.p[6 * j + 2 * a] ** 2 + r.cells.p[6 * j + 2 * a + 1] ** 2;
  return s.indexOf(Math.max(...s));
}

/** circular spread of the dominant-component phase over cells with reliable phase (|p_u| ≥ 1e-3 max) */
function phaseSpread(r: FrResult, u: number): number {
  let mx = 0;
  for (let j = 0; j < r.N; j++) mx = Math.max(mx, Math.hypot(...comp(r.cells.p, j, u)));
  let c = 0, s = 0, n = 0;
  for (let j = 0; j < r.N; j++) {
    const [re, im] = comp(r.cells.p, j, u);
    if (Math.hypot(re, im) < 1e-3 * mx) continue;
    const ph = Math.atan2(im, re);
    c += Math.cos(ph); s += Math.sin(ph); n++;
  }
  if (!n) return NaN;
  const R = Math.hypot(c, s) / n;
  return Math.sqrt(-2 * Math.log(Math.max(R, 1e-12)));
}

/* --------------------------------------------------------------------------------------------- 3D view */
function Geometry3D({ r, colorMode, selected, onSelect, animate, extra }: { r: FrResult; colorMode: ColorMode; selected: number; onSelect: (j: number) => void; animate: boolean; extra?: Float64Array }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const rot = useRef({ yaw: 0.6, pitch: 0.5 });
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const proj = useRef<{ x: Float64Array; y: Float64Array } | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!animate) return;
    let raf = 0;
    const loop = () => {
      setTick((t) => t + 1);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [animate]);
  const u = useMemo(() => dominantAxis(r), [r]);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const W = 420, H = 320;
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#0b111a";
    ctx.fillRect(0, 0, W, H);
    const N = r.N;
    const cen = [0, 0, 0];
    for (let j = 0; j < N; j++) for (let a = 0; a < 3; a++) cen[a] += r.cells.pos[3 * j + a] / Math.max(N, 1);
    let ext = 1e-9;
    for (let j = 0; j < N; j++) ext = Math.max(ext, Math.hypot(r.cells.pos[3 * j] - cen[0], r.cells.pos[3 * j + 1] - cen[1], r.cells.pos[3 * j + 2] - cen[2]));
    for (const s of r.sources) ext = Math.max(ext, Math.hypot(s[0] - cen[0], s[1] - cen[1], s[2] - cen[2]));
    const sc = (0.44 * Math.min(W, H)) / ext;
    const { yaw, pitch } = rot.current;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const P = (p: V3) => {
      const x = p[0] - cen[0], y = p[1] - cen[1], z = p[2] - cen[2];
      const x1 = cy * x - sy * y, y1 = sy * x + cy * y;
      const y2 = cp * y1 - sp * z, z2 = sp * y1 + cp * z;
      return [W / 2 + sc * x1, H / 2 - sc * z2, y2] as const;
    };
    const px = new Float64Array(N), py = new Float64Array(N), pz = new Float64Array(N);
    for (let j = 0; j < N; j++) {
      const q = P([r.cells.pos[3 * j], r.cells.pos[3 * j + 1], r.cells.pos[3 * j + 2]]);
      px[j] = q[0]; py[j] = q[1]; pz[j] = q[2];
    }
    proj.current = { x: px, y: py };
    let pmax = 0, umax = 0, qmax = 0;
    for (let j = 0; j < N; j++) {
      pmax = Math.max(pmax, mag6(r.cells.p, j));
      umax = Math.max(umax, Math.hypot(...comp(r.cells.p, j, u)));
      qmax = Math.max(qmax, r.cells.absDensity[j]);
    }
    const theta = (tick * 0.05) % (2 * Math.PI);
    let xmax = 0;
    if (extra) for (const v of extra) xmax = Math.max(xmax, v);
    const color = (j: number): RGB => {
      if (colorMode === "temperature") return extra && xmax > 0 ? ramp(SEQ, extra[j] / xmax) : MASK_LOW;
      if (colorMode === "magnitude") return ramp(SEQ, mag6(r.cells.p, j) / (pmax || 1));
      if (colorMode === "absorption") return qmax > 0 ? ramp(SEQ, r.cells.absDensity[j] / qmax) : MASK_LOW;
      const [re, im] = comp(r.cells.p, j, u);
      if (Math.hypot(re, im) < 1e-3 * umax) return MASK_LOW;
      if (colorMode === "phase") return cyclic(Math.atan2(im, re));
      return diverging((re * Math.cos(theta) - im * Math.sin(theta)) / (umax || 1));
    };
    const order = Array.from({ length: N }, (_, j) => j).sort((a, b) => pz[a] - pz[b]);
    const rad = Math.max(1.5, Math.min(5, (sc * (r.d || 0.1)) / 2));
    for (const j of order) {
      const col = color(j);
      ctx.fillStyle = `rgb(${(r.cells.surface[j] ? col : dim(col)).join(",")})`;
      ctx.fillRect(px[j] - rad, py[j] - rad, 2 * rad, 2 * rad);
    }
    if (selected >= 0 && selected < N) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px[selected], py[selected], rad + 4, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffd27a";
    for (const s of r.sources) {
      const q = P(s);
      ctx.beginPath();
      ctx.moveTo(q[0], q[1] - 6);
      ctx.lineTo(q[0] - 5, q[1] + 4);
      ctx.lineTo(q[0] + 5, q[1] + 4);
      ctx.closePath();
      ctx.fill();
    }
    // world axes
    const o = P(cen as V3);
    const L = 0.25 * ext;
    (["x", "y", "z"] as const).forEach((lab, a) => {
      const e = [...cen] as V3;
      e[a] += L;
      const q = P(e);
      ctx.strokeStyle = ["#e06666", "#6aa84f", "#6fa8dc"][a];
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(o[0], o[1]);
      ctx.lineTo(q[0], q[1]);
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillText(lab, q[0] + 2, q[1] - 2);
    });
  }, [r, colorMode, selected, tick, u, extra]);
  const down = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    if (!d.moved) return;
    rot.current.yaw += dx * 0.01;
    rot.current.pitch = Math.max(-1.5, Math.min(1.5, rot.current.pitch + dy * 0.01));
    d.x = e.clientX;
    d.y = e.clientY;
    setTick((t) => t + 1);
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved || !proj.current || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * ref.current.width, y = ((e.clientY - rect.top) / rect.height) * ref.current.height;
    let best = -1, bd = 1e9;
    for (let j = 0; j < proj.current.x.length; j++) {
      const dd = Math.hypot(proj.current.x[j] - x, proj.current.y[j] - y);
      if (dd < bd) { bd = dd; best = j; }
    }
    if (best >= 0 && bd < 20) onSelect(best);
  };
  return (
    <figure className="boundary-panel fr-3d">
      <canvas ref={ref} className="fr-canvas3d" role="img" aria-label="Rotatable 3D view of the solved cells and sources" data-fr-3d onPointerDown={down} onPointerMove={move} onPointerUp={up} />
      <figcaption>
        Drag to rotate; click a cell to inspect it. Squares: solved cells (surface cells bright, interior dimmed); triangles: TRIAD sources. Colour: {colorMode === "magnitude" ? "|p̃| (induced dipole magnitude)" : colorMode === "phase" ? `phase of p̃ along ${"xyz"[u]} (grey: |p̃| < 10⁻³ max, phase unreliable)` : colorMode === "absorption" ? "absorption density ½ωε0ε″|Ẽ|²" : colorMode === "temperature" ? "temperature rise ΔT from the Living Continuum stage-A run (conduction in a stationary material)" : `Re(p̃_${"xyz"[u]} e^{jθ}) in SLOW MOTION (θ advances on screen; real period 1/f). Colour changes only: cells do not move and no material motion is computed.`}
      </figcaption>
    </figure>
  );
}

/* ----------------------------------------------------------------------------------------- slice panels */
type SliceData = NonNullable<FrResult["slice"]>;
function SlicePanel({ s, value, label, scale, kind, arrows }: { s: SliceData; value: (k: number) => number; label: string; scale: number; kind: "seq" | "phase"; arrows?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const px = Math.max(3, Math.floor(240 / s.nu));
    c.width = s.nu * px;
    c.height = s.nv * px;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    for (let jv = 0; jv < s.nv; jv++)
      for (let iu = 0; iu < s.nu; iu++) {
        const k = jv * s.nu + iu;
        const v = value(k);
        const col: RGB = !Number.isFinite(v) ? MASK_LOW : kind === "phase" ? cyclic(v) : ramp(SEQ, scale > 0 ? v / scale : 0);
        ctx.fillStyle = `rgb(${col.join(",")})`;
        ctx.fillRect(iu * px, (s.nv - 1 - jv) * px, px, px);
      }
    // material boundary: edges between inside and outside cells
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 1;
    for (let jv = 0; jv < s.nv; jv++)
      for (let iu = 0; iu < s.nu; iu++) {
        const k = jv * s.nu + iu;
        const y = (s.nv - 1 - jv) * px;
        if (iu + 1 < s.nu && s.inside[k] !== s.inside[k + 1]) { ctx.beginPath(); ctx.moveTo((iu + 1) * px, y); ctx.lineTo((iu + 1) * px, y + px); ctx.stroke(); }
        if (jv + 1 < s.nv && s.inside[k] !== s.inside[k + s.nu]) { ctx.beginPath(); ctx.moveTo(iu * px, y); ctx.lineTo((iu + 1) * px, y); ctx.stroke(); }
      }
    if (arrows) {
      let smax = 0;
      for (let k = 0; k < s.sAbs.length; k++) if (Number.isFinite(s.sAbs[k])) smax = Math.max(smax, Math.hypot(s.su[k], s.sv[k]));
      const stride = Math.max(3, Math.round(s.nu / 9));
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      for (let jv = stride >> 1; jv < s.nv; jv += stride)
        for (let iu = stride >> 1; iu < s.nu; iu += stride) {
          const k = jv * s.nu + iu;
          const a = Math.hypot(s.su[k], s.sv[k]);
          if (!Number.isFinite(a) || a < 1e-3 * smax) continue;
          const x0 = iu * px + px / 2, y0 = (s.nv - 1 - jv) * px + px / 2;
          const Lr = stride * px * 0.42;
          const dx = (s.su[k] / a) * Lr, dy = -(s.sv[k] / a) * Lr;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + dx, y0 + dy); ctx.stroke();
          ctx.beginPath(); ctx.arc(x0 + dx, y0 + dy, 1.5, 0, 2 * Math.PI); ctx.stroke();
        }
    }
  }, [s, value, scale, kind, arrows]);
  return (
    <figure className="boundary-panel">
      <canvas ref={ref} className="immersed-canvas" role="img" aria-label={label} />
      <figcaption>{label}</figcaption>
    </figure>
  );
}

function Slices({ r, part }: { r: FrResult; part: "total" | "incident" | "scattered" }) {
  const s = r.slice!;
  const arr = part === "total" ? s.eTot : part === "incident" ? s.eInc : s.eSca;
  const uu = r.N ? dominantAxis(r) : r.spec.incidence === "z-y" ? 1 : r.spec.incidence === "x-z" ? 2 : 0;
  const M = s.nu * s.nv;
  let shared = 0;
  for (let k = 0; k < M; k++) {
    shared = Math.max(shared, mag6(s.eTot, k), mag6(s.eInc, k));
    if (s.eRef) shared = Math.max(shared, mag6(s.eRef, k));
  }
  let dmax = 0;
  const diff = (k: number) => (s.eRef ? Math.sqrt([0, 1, 2, 3, 4, 5].reduce((acc, q) => acc + (s.eTot[6 * k + q] - s.eRef![6 * k + q]) ** 2, 0)) : NaN);
  if (s.eRef) for (let k = 0; k < M; k++) dmax = Math.max(dmax, diff(k));
  let cmax = 0;
  for (let k = 0; k < M; k++) cmax = Math.max(cmax, Math.hypot(...comp(arr, k, uu)));
  const phase = (k: number) => {
    const [re, im] = comp(arr, k, uu);
    return Math.hypot(re, im) < 1e-3 * cmax ? NaN : Math.atan2(im, re);
  };
  const ax = s.plane === "xy" ? ["x", "y", "z"] : s.plane === "xz" ? ["x", "z", "y"] : ["y", "z", "x"];
  const unit = r.spec.mode === "triad" ? "V/m from the engine's fixed impressed moments" : "V/m (|E0| = 1 V/m)";
  return (
    <>
      <div className="boundary-grid immersed-grid fr-slices" data-fr-slices>
        {r.spec.mode === "sphere-vs-mie" ? (
          <>
            <SlicePanel s={s} value={(k) => mag6(s.eTot, k)} label={`Coupled-dipole |Ẽ| total (shared scale 0–${sci(shared)} ${unit})`} scale={shared} kind="seq" arrows />
            <SlicePanel s={s} value={(k) => mag6(s.eRef!, k)} label={`Mie |Ẽ| total at identical points (same scale)`} scale={shared} kind="seq" />
            <SlicePanel s={s} value={diff} label={`Difference |Ẽ_DDA − Ẽ_Mie| (own scale 0–${sci(dmax)} V/m)`} scale={dmax} kind="seq" />
          </>
        ) : (
          <>
            <SlicePanel s={s} value={(k) => mag6(s.eTot, k)} label={`|Ẽ| total (shared scale 0–${sci(shared)} ${unit}); arrows: ½Re(Ẽ×H̃*) outside the material`} scale={shared} kind="seq" arrows />
            <SlicePanel s={s} value={(k) => mag6(s.eInc, k)} label="|Ẽ| incident (same scale)" scale={shared} kind="seq" />
            <SlicePanel s={s} value={(k) => mag6(s.eSca, k)} label="|Ẽ| scattered = total − incident (same scale)" scale={shared} kind="seq" />
          </>
        )}
        <SlicePanel s={s} value={phase} label={`Phase of the ${part} E_${"xyz"[uu]} (grey: amplitude < 10⁻³ of the panel maximum, phase unreliable)`} scale={1} kind="phase" />
      </div>
      <p className="bureau-note">
        Slice: {ax[0]} to the right, {ax[1]} up, through {ax[2]} = {s.w0.toFixed(3)} m, {s.nu}² points at the lattice spacing {s.h.toPrecision(3)} m. White edges: material boundary. Points on solved cells show the solved cell field; points outside are direct sums of the solved dipoles{r.spec.mode === "mie" ? " (mode A: analytical series everywhere)" : ""}. Nothing is interpolated. Energy flux is drawn only outside the material, where the exterior is vacuum.
      </p>
    </>
  );
}

/* ---------------------------------------------------------------------------------------- Molecular Choir */
function Choir({ r, j, compare }: { r: FrResult; j: number; compare: { ordering: Ordering; pAbs: number; meanP: number; spread: number }[] }) {
  if (j < 0 || j >= r.N) return <p className="bureau-note">Select a cell in the 3D view.</p>;
  const row = (lab: string, a: Float64Array) => (
    <tr key={lab}>
      <td>{lab}</td>
      {[0, 1, 2].map((c) => (
        <td key={c}>{polar(...comp(a, j, c))}</td>
      ))}
    </tr>
  );
  const others = mag6(r.cells.eOthers, j), inc = mag6(r.cells.eInc, j);
  let ratio = 0;
  for (let q = 0; q < r.N; q++) ratio += mag6(r.cells.eOthers, q) / Math.max(mag6(r.cells.eInc, q), 1e-300);
  return (
    <div className="boundary-ledger fr-choir" data-fr-choir>
      <p className="immersed-title">The Molecular Choir · cell {j} of {r.N} {r.cells.surface[j] ? "(surface cell)" : "(interior cell)"}</p>
      <p className="bureau-note">
        Each cell is an EFFECTIVE DISCRETIZED MATERIAL ELEMENT of size d = {r.d.toPrecision(3)} m carrying the induced dipole p̃ = α Ẽ_local. It is not a molecule, an atom or a nucleus, and nothing here resolves molecular structure. Collective response = the field each element receives from all the others.
      </p>
      <table>
        <thead>
          <tr>
            <th>field at the cell (V/m)</th>
            <th>x</th>
            <th>y</th>
            <th>z</th>
          </tr>
        </thead>
        <tbody>
          {row("incident Ẽ_inc", r.cells.eInc)}
          {row("from all other cells", r.cells.eOthers)}
          {row("local (exciting) Ẽ_inc + others", r.cells.eLocal)}
          {row("macroscopic cell field Ẽ", r.cells.eCell)}
          {row("induced dipole p̃ (C·m)", r.cells.p)}
        </tbody>
      </table>
      <table>
        <tbody>
          <tr>
            <td>|others| / |incident| at this cell</td>
            <td>{(others / Math.max(inc, 1e-300)).toFixed(3)}</td>
          </tr>
          <tr>
            <td>mean over all cells</td>
            <td>{(ratio / r.N).toFixed(3)}</td>
          </tr>
          <tr>
            <td>local absorption density ½ωε0ε″|Ẽ|²</td>
            <td>{r.cells.absDensity[j] > 0 ? `${r.cells.absDensity[j].toExponential(3)} W/m³` : "0 (lossless cell)"}</td>
          </tr>
          <tr>
            <td>position (m)</td>
            <td>{[0, 1, 2].map((a) => r.cells.pos[3 * j + a].toFixed(3)).join(", ")}</td>
          </tr>
        </tbody>
      </table>
      {compare.length ? (
        <>
          <p className="immersed-title">Emitter phase orderings (prescribed source phases; each row is a separate solve)</p>
          <table data-fr-orderings>
            <thead>
              <tr>
                <th>ordering</th>
                <th>absorbed power</th>
                <th>mean |p̃|</th>
                <th>phase spread (rad)</th>
              </tr>
            </thead>
            <tbody>
              {compare.map((c) => (
                <tr key={c.ordering}>
                  <td>{c.ordering}</td>
                  <td>{fe(c.pAbs)} W</td>
                  <td>{fe(c.meanP)} C·m</td>
                  <td>{c.spread.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="bureau-note">
            Changing the source phase ordering changes the linear response of a stationary prescribed material. It does not imply nuclear or material transport, spontaneous temporal order, or any coupling to spacetime.
          </p>
        </>
      ) : null}
    </div>
  );
}

/* --------------------------------------------------------------------- The Living Continuum, stage A */
function LivingContinuum({ r, view, onRun }: { r: FrResult; view: ThermalView | null; onRun: (E0: number, hours: number, hConv: number) => void }) {
  const [E0, setE0] = useState(1000);
  const [hours, setHours] = useState(24);
  const [hConv, setHConv] = useState(10);
  const qualified = r.qualification.status === "QUALIFIED";
  const fx = THERMAL_FIXTURES.syntheticDielectric;
  return (
    <div className="boundary-ledger fr-living" data-fr-living>
      <p className="immersed-title">The Living Continuum · stage A (CC-R3-A): one-way electromagnetic → thermal</p>
      <p className="bureau-note">
        Heat conduction ρc ∂T/∂t = ∇·(k∇T) + q in the SAME cells, stationary. q = E0² × the solved absorption density. Declared SYNTHETIC thermal fixture (ρ = {fx.rho} kg/m³, c = {fx.cp} J/(kg·K), k = {fx.k} W/(m·K)); not a catalogued material. Exposed faces lose heat by convection h(T − 300 K). No material motion, no ionization, no plasma and NO feedback of temperature into ε.
      </p>
      {!qualified ? (
        <p className="bureau-note" data-fr-living-refused>
          REFUSED: only a QUALIFIED finite-region snapshot (mode B inside the C4 domain) may be imported. This result is “{r.qualification.status}”.
        </p>
      ) : (
        <>
          <div className="medium-controls">
            <label className="medium-field">
              Field scale E0 (V/m, declared)
              <input data-fr="e0" type="number" min={1} value={E0} onChange={(e) => setE0(Math.max(1, Number(e.target.value)))} />
            </label>
            <label className="medium-field">
              Duration (h)
              <input data-fr="hours" type="number" min={0.1} value={hours} onChange={(e) => setHours(Math.max(0.1, Number(e.target.value)))} />
            </label>
            <label className="medium-field">
              Convection h (W/(m²·K))
              <input data-fr="hconv" type="number" min={0} value={hConv} onChange={(e) => setHConv(Math.max(0, Number(e.target.value)))} />
            </label>
          </div>
          <div className="bureau-actions">
            <button className="btn" data-fr="heat" onClick={() => onRun(E0, hours, hConv)}>
              Run conduction (48 Crank–Nicolson steps)
            </button>
          </div>
        </>
      )}
      {view ? (
        <table data-fr-thermal-ledger>
          <tbody>
            <tr>
              <td>absorbed EM power imported (E0² Σ q d³)</td>
              <td>{view.powerW.toExponential(4)} W</td>
            </tr>
            <tr>
              <td>EM ledger check: E0² × C_abs(cell-field) × I</td>
              <td>{view.emPowerW.toExponential(4)} W</td>
            </tr>
            <tr>
              <td>deposited electromagnetic energy ∫P dt</td>
              <td>{view.ledger.deposited.toExponential(4)} J</td>
            </tr>
            <tr>
              <td>thermal energy change Σ ρcV ΔT</td>
              <td>{view.ledger.thermalChange.toExponential(4)} J</td>
            </tr>
            <tr>
              <td>heat leaving through the boundary</td>
              <td>{view.ledger.boundaryOut.toExponential(4)} J</td>
            </tr>
            <tr>
              <td>closure ΔU − (deposited − boundary)</td>
              <td>{view.ledger.closure.toExponential(2)} J</td>
            </tr>
            <tr>
              <td>
                max / mean ΔT after {view.hours} h (E0 = {view.E0} V/m, h = {view.hConv})
              </td>
              <td>
                {Math.max(...view.dT).toExponential(3)} / {(view.dT.reduce((a, b) => a + b, 0) / view.dT.length).toExponential(3)} K
              </td>
            </tr>
          </tbody>
        </table>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------------------------- the card */
export function FiniteRegionCard() {
  const [mode, setMode] = useState<FrMode>("sphere-vs-mie");
  const [epsRe, setEpsRe] = useState(2.25);
  const [epsIm, setEpsIm] = useState(0.1);
  const [x, setX] = useState(1);
  const [shapeId, setShapeId] = useState("ellipsoid");
  const [nAcross, setNAcross] = useState(16);
  const [pol, setPol] = useState<Polarizability>("cm-rr");
  const [incidence, setIncidence] = useState<FrIncidence>("z-x");
  const [slice, setSlice] = useState<SlicePlane>("xz");
  const [part, setPart] = useState<"total" | "incident" | "scattered">("total");
  const [freqMHz, setFreqMHz] = useState(3);
  const [preset, setPreset] = useState<RegionPreset>("oblate");
  const [ordering, setOrdering] = useState<Ordering>("engine");
  const [colorMode, setColorMode] = useState<ColorMode>("magnitude");
  const [sel, setSel] = useState(-1);
  const [result, setResult] = useState<{ r: FrResult; key: string; ordering: Ordering } | null>(null);
  const [busy, setBusy] = useState<{ it: number; res: number; started: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [thermal, setThermal] = useState<ThermalView | null>(null);
  const [orderings, setOrderings] = useState<{ ordering: Ordering; pAbs: number; meanP: number; spread: number }[]>([]);
  const worker = useRef<Worker | null>(null);
  const job = useRef<Job | null>(null);
  const nextId = useRef(1);

  const key = JSON.stringify({ mode, epsRe, epsIm, x, shapeId, nAcross, pol, incidence, slice, freqMHz, preset, ordering: mode === "triad" ? ordering : "" });
  const stale = result !== null && result.key !== key;

  useEffect(() => () => worker.current?.terminate(), []);

  const solve = () => {
    const base: FrSpec = {
      ...FR_DEFAULT, mode, epsRe, epsIm: -Math.abs(epsIm), x, nAcross, polarizability: pol, incidence, slice,
      shape: mode === "shape" ? SHAPES.find((s) => s.id === shapeId)!.shape : { kind: "sphere", r: 1 },
    };
    const spec = mode === "triad" ? triadSpec(base, freqMHz * 1e6, preset, ordering) : base;
    worker.current?.terminate();
    let w: Worker;
    try {
      w = new Worker(new URL("./finiteRegion.worker.ts", import.meta.url), { type: "module" });
    } catch {
      setErr("Web Workers are unavailable in this browser: the solve is refused rather than run on the page thread.");
      return;
    }
    worker.current = w;
    const id = nextId.current++;
    job.current = { id, key, spec, ordering };
    setErr(null);
    setBusy({ it: 0, res: 1, started: performance.now() });
    w.onmessage = (ev: MessageEvent) => {
      const m = ev.data as { id: number; type: string; it?: number; res?: number; result?: FrResult; message?: string };
      if (!job.current || m.id !== job.current.id) return; // stale-result protection
      if (m.type === "progress") setBusy((b) => (b ? { ...b, it: m.it ?? 0, res: m.res ?? 1 } : b));
      else if (m.type === "error") {
        setErr(m.message ?? "solver error");
        setBusy(null);
      } else if (m.type === "done" && m.result) {
        const r = m.result;
        setResult({ r, key: job.current.key, ordering: job.current.ordering });
        setThermal(null);
        setBusy(null);
        let worst = -1;
        if (r.ok && r.N) {
          // default inspection: the cell with the largest |p̃|
          let pm = -1;
          for (let j = 0; j < r.N; j++) { const v = mag6(r.cells.p, j); if (v > pm) { pm = v; worst = j; } }
        }
        setSel(worst);
        if (r.ok && r.spec.mode === "triad") {
          const absRow = r.ledger.find((l) => l.label.startsWith("power absorbed in the region"));
          let mp = 0;
          for (let j = 0; j < r.N; j++) mp += mag6(r.cells.p, j) / r.N;
          const entry = { ordering: job.current.ordering, pAbs: absRow?.value ?? NaN, meanP: mp, spread: phaseSpread(r, dominantAxis(r)) };
          setOrderings((o) => [...o.filter((e) => e.ordering !== entry.ordering), entry]);
        }
      }
    };
    w.postMessage({ id, spec });
  };
  const cancel = () => {
    worker.current?.terminate();
    worker.current = null;
    job.current = null;
    setBusy(null);
    setErr("Cancelled. No partial solution is shown.");
  };

  const r = result?.r;
  const runHeat = (E0: number, hours: number, hConv: number) => {
    if (!r || r.qualification.status !== "QUALIFIED") return;
    const N = r.N;
    const idx = new Int32Array(3 * N);
    for (let j = 0; j < N; j++) for (let a = 0; a < 3; a++) idx[3 * j + a] = Math.round((r.cells.pos[3 * j + a] - r.cells.pos[a]) / r.d);
    const imp = importAbsorption({ status: r.qualification.status, d: r.d, idx, absDensity: r.cells.absDensity }, E0);
    const fx = THERMAL_FIXTURES.syntheticDielectric;
    const grid = { h: r.d, idx, rho: new Float64Array(N).fill(fx.rho), cp: new Float64Array(N).fill(fx.cp), k: new Float64Array(N).fill(fx.k), bc: hConv > 0 ? { kind: "convective" as const, h: hConv, Tinf: 300 } : { kind: "insulated" as const } };
    const run = runThermal({ grid, T0: 300, q: imp.q, dt: (hours * 3600) / 48, steps: 48, theta: 0.5 });
    const cabsV = r.ledger.find((l) => l.label.startsWith("C_abs (cell-field"))?.value ?? NaN;
    setThermal({ dT: Float64Array.from(run.T, (T) => T - 300), ledger: run.ledger, powerW: imp.powerW, emPowerW: cabsV * E0 * E0 / (2 * Math.sqrt(1.25663706212e-6 / 8.854187817e-12)), E0, hours, hConv });
    setColorMode("temperature");
  };
  return (
    <div className="bureau-immersed bureau-finite" data-finite-mode={mode}>
      <p className="kicker">The Finite Region · supporting electromagnetic–material experiment (CC-R2-C4)</p>
      <p className="immersed-banner" data-banner>
        {FR_BANNER.map((b) => (
          <span key={b}>{b}</span>
        ))}
      </p>
      <div className="medium-controls">
        <label className="medium-field">
          Mode
          <select data-fr="mode" value={mode} onChange={(e) => setMode(e.target.value as FrMode)}>
            <option value="mie">A · Analytical Mie sphere</option>
            <option value="sphere-vs-mie">B · Numerical sphere vs Mie</option>
            <option value="shape">C · Prescribed finite geometries</option>
            <option value="triad">D · Reduced-electrical-size TRIAD reference</option>
          </select>
        </label>
        <label className="medium-field">
          Material ε′
          <input data-fr="epsre" type="number" step="0.05" value={epsRe} onChange={(e) => setEpsRe(Number(e.target.value))} />
        </label>
        <label className="medium-field">
          Loss ε″ ≥ 0 (ε = ε′ − jε″)
          <input data-fr="epsim" type="number" step="0.05" min={0} value={epsIm} onChange={(e) => setEpsIm(Math.abs(Number(e.target.value)))} />
        </label>
        {mode !== "triad" ? (
          <label className="medium-field">
            Size parameter x = k0·a_eff (a_eff = 1 m)
            <input data-fr="x" type="number" step="0.1" min={0.05} value={x} onChange={(e) => setX(Math.max(0.05, Number(e.target.value)))} />
          </label>
        ) : (
          <>
            <label className="medium-field">
              Frequency
              <select data-fr="freq" value={freqMHz} onChange={(e) => setFreqMHz(Number(e.target.value))}>
                <option value={1}>1 MHz (reduced reference)</option>
                <option value={3}>3 MHz (reduced reference)</option>
                <option value={10}>10 MHz (reduced reference)</option>
                <option value={100}>100 MHz operating point (refused: infeasible)</option>
              </select>
            </label>
            <label className="medium-field">
              Region (prescribed, centred on the formation)
              <select data-fr="preset" value={preset} onChange={(e) => setPreset(e.target.value as RegionPreset)}>
                <option value="oblate">Oblate ellipsoid 14 × 14 × 7 m, axis ∥ n̂</option>
                <option value="tilted">Same ellipsoid tilted 30°</option>
                <option value="sphere">Sphere, same volume</option>
                <option value="prolate">Prolate ellipsoid in the orbit plane</option>
              </select>
            </label>
            <label className="medium-field">
              Emitter phase ordering
              <select data-fr="ordering" value={ordering} onChange={(e) => setOrdering(e.target.value as Ordering)}>
                <option value="engine">Engine phases</option>
                <option value="reversed">Reversed ordering</option>
                <option value="in-phase">All in phase</option>
              </select>
            </label>
          </>
        )}
        {mode === "shape" ? (
          <label className="medium-field">
            Geometry
            <select data-fr="shape" value={shapeId} onChange={(e) => setShapeId(e.target.value)}>
              {SHAPES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {mode !== "mie" ? (
          <>
            <label className="medium-field">
              Cells across
              <select data-fr="n" value={nAcross} onChange={(e) => setNAcross(Number(e.target.value))}>
                {[10, 12, 16, 20, 24].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="medium-field">
              Polarizability
              <select data-fr="pol" value={pol} onChange={(e) => setPol(e.target.value as Polarizability)}>
                <option value="cm-rr">CM + radiation reaction (baseline)</option>
                <option value="ldr">LDR (comparison)</option>
              </select>
            </label>
          </>
        ) : null}
        {mode !== "triad" ? (
          <label className="medium-field">
            Incidence
            <select data-fr="inc" value={incidence} onChange={(e) => setIncidence(e.target.value as FrIncidence)}>
              <option value="z-x">k ∥ +z, E ∥ x</option>
              <option value="z-y">k ∥ +z, E ∥ y</option>
              <option value="x-z">k ∥ +x, E ∥ z</option>
            </select>
          </label>
        ) : null}
        <label className="medium-field">
          Cross-section
          <select data-fr="slice" value={slice} onChange={(e) => setSlice(e.target.value as SlicePlane)}>
            <option value="xz">x–z</option>
            <option value="xy">x–y</option>
            <option value="yz">y–z</option>
          </select>
        </label>
        <label className="medium-field">
          Phase panel shows
          <select data-fr="part" value={part} onChange={(e) => setPart(e.target.value as "total" | "incident" | "scattered")}>
            <option value="total">total field</option>
            <option value="incident">incident field</option>
            <option value="scattered">scattered field</option>
          </select>
        </label>
      </div>
      <div className="bureau-actions">
        <button className="btn" data-fr="solve" onClick={solve} disabled={!!busy}>
          {mode === "mie" ? "Evaluate" : "Solve"}
        </button>
        {busy ? (
          <button className="btn" data-fr="cancel" onClick={cancel}>
            Cancel
          </button>
        ) : null}
        <span className="bureau-note" data-fr-status>
          {busy ? `Solving in a Web Worker… iteration ${busy.it}, residual ${busy.res.toExponential(2)}, ${((performance.now() - busy.started) / 1000).toFixed(1)} s` : stale ? "STALE: settings changed since this result; press Solve to update." : r ? `Result for the current settings (${r.elapsedMs.toFixed(0)} ms in the worker).` : "Nothing solved yet. Solves run only on request, never per animation frame."}
        </span>
      </div>
      {err ? <p className="bureau-note" data-fr-error>{err}</p> : null}
      {r && !r.ok ? (
        <div className="boundary-ledger" data-fr-refused>
          <p className="immersed-title">REFUSED</p>
          <p className="bureau-note">{r.refused}</p>
        </div>
      ) : null}
      {r && r.ok ? (
        <div className={stale ? "fr-stale" : undefined}>
          <div className="fr-qual" data-fr-qual={r.qualification.status}>
            <strong>{r.qualification.status}</strong>
            <ul>
              {r.qualification.lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </div>
          {r.N ? (
            <>
              <div className="medium-controls">
                <label className="medium-field">
                  3D colour
                  <select data-fr="color" value={colorMode} onChange={(e) => setColorMode(e.target.value as ColorMode)}>
                    <option value="magnitude">|p̃| induced polarization</option>
                    <option value="phase">phase of p̃ (dominant component)</option>
                    <option value="absorption">absorption density</option>
                    <option value="carrier">carrier phase, slow motion</option>
                    {thermal ? <option value="temperature">temperature rise (Living Continuum)</option> : null}
                  </select>
                </label>
              </div>
              <Geometry3D r={r} colorMode={colorMode} selected={sel} onSelect={setSel} animate={colorMode === "carrier"} extra={thermal?.dT} />
            </>
          ) : null}
          {r.slice ? <Slices r={r} part={part} /> : null}
          <div className="boundary-ledger" data-fr-ledger>
            <p className="immersed-title">Energy ledger (each line says how it was obtained)</p>
            <table>
              <tbody>
                {r.ledger.map((l) => (
                  <tr key={l.label}>
                    <td>
                      {l.label} <em>({l.kind})</em>
                    </td>
                    <td>{Number.isFinite(l.value) ? `${l.value.toExponential(4)} ${l.unit}` : "NOT COMPUTED"}</td>
                  </tr>
                ))}
                {r.N ? (
                  <tr>
                    <td>BiCGSTAB iterations / cells</td>
                    <td>
                      {r.iterations} / {r.N}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          {r.N ? <Choir r={r} j={sel} compare={mode === "triad" ? orderings : []} /> : null}
          {r.N ? <LivingContinuum r={r} view={thermal} onRun={runHeat} /> : null}
        </div>
      ) : null}
      {r && r.feasibility.length ? (
        <div className="boundary-ledger" data-fr-feasibility>
          <p className="immersed-title">Computational feasibility at the λ_material/10 sizing rule (FFT coupled-dipole solver, 2 GB budget). This solve used {r.N || "no"} cells.</p>
          <table>
            <thead>
              <tr>
                <th>f</th>
                <th>D (m)</th>
                <th>unknowns at λ/10</th>
                <th>memory</th>
                <th>verdict</th>
              </tr>
            </thead>
            <tbody>
              {r.feasibility.map((q, i) => (
                <tr key={i}>
                  <td>{(q.freqHz / 1e6).toPrecision(3)} MHz</td>
                  <td>{q.diameterM.toPrecision(3)}</td>
                  <td>{q.unknowns.toExponential(2)}</td>
                  <td>{q.memoryGB.toPrecision(3)} GB</td>
                  <td>{q.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="bureau-note">Moving a solver into a Web Worker keeps the page responsive; it does not change the solver's memory or operation count.</p>
        </div>
      ) : null}
    </div>
  );
}
