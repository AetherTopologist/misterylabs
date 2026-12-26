import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { fitCamera, frameOf, gestureIntent, panBy, screenToWorld, zoomAbout, type Camera, type Domain, type NavTool } from "@/lib/a17/viewport";
import { familyModel, warpRaster } from "@/lib/a17/optics";
import { publicUrl } from "@/lib/a17/public-url";
import { LAYER_NOTES, displayPoint, mapPolyline, recomputedEvolute, recomputedNormal, storePoint, type LayerMode } from "@/lib/flm/coupling";
import {
  BROKEN_CIRCLE_BOUNDARY,
  DISTINCTIONS,
  GEOMETRIC_DISTANCE_NOTE,
  SAMPLE_CLASS_NOTE,
  clipInterval,
  ellipseEvolute,
  fitCurve,
  fitEllipse,
  normalAngleDeg,
  projectConvexLimb,
  type CurveAttempt,
  type CurveKind,
  type SphereRig,
} from "@/lib/flm/broken-circle";
import {
  HISTORICAL_MODEL,
  LIMB_NORMAL_NOTE,
  detectEdges,
  historicalFrame,
  sampleNormals,
  uvGrid,
  type LimbSample,
} from "@/lib/flm/limb";
import { PLATE_URL } from "@/lib/flm/provenance";
import "@/components/observatory/xtrinsic.css";
import "@/components/observatory/finger-lakes.css";

type Sample = LimbSample & { id: string };
type KindFilter = LimbSample["kind"] | "all";

const FRAME = historicalFrame();
const KINDS: { id: KindFilter; label: string }[] = [
  { id: "all", label: "Every sample" },
  { id: "archived-curve", label: "Archived circle samples" },
  { id: "atmospheric-edge", label: "Atmospheric-edge candidates" },
  { id: "cloud-boundary", label: "Cloud-boundary candidates" },
  { id: "visitor", label: "Visitor samples" },
];

function seededArchive(): Sample[] {
  return sampleNormals(HISTORICAL_MODEL, FRAME.width, FRAME.height, 36).curve.map((point, index) => ({
    ...point,
    id: `archive:${index}`,
    kind: "archived-curve" as const,
  }));
}

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}

function drawCurve(ctx: CanvasRenderingContext2D, toS: (x: number, y: number) => { x: number; y: number } | null, points: { x: number; y: number }[], color: string, width = 1.8) {
  if (points.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  let open = false;
  points.forEach((point) => {
    const q = toS(point.x, point.y);
    if (!q) {
      open = false;
      return;
    }
    if (!open) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
    open = true;
  });
  ctx.stroke();
}

function circleArc(cx: number, cy: number, r: number, x0: number, x1: number, n = 80) {
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n - 1);
    const disc = r * r - (x - cx) * (x - cx);
    if (disc <= 0) continue;
    points.push({ x, y: cy - Math.sqrt(disc) });
  }
  return points;
}

function parabolaArc(a: number, b: number, c: number, x0: number, x1: number, n = 80) {
  return Array.from({ length: n }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / (n - 1);
    return { x, y: a * x * x + b * x + c };
  });
}

function ellipseArc(model: NonNullable<ReturnType<typeof fitEllipse>>, n = 120) {
  const cos = Math.cos(model.theta);
  const sin = Math.sin(model.theta);
  return Array.from({ length: n }, (_, i) => {
    const t = (2 * Math.PI * i) / (n - 1);
    const ex = model.a * Math.cos(t);
    const ey = model.b * Math.sin(t);
    return { x: model.cx + ex * cos - ey * sin, y: model.cy + ex * sin + ey * cos };
  }).filter((point) => point.x >= -40 && point.x <= FRAME.width + 40 && point.y >= -40 && point.y <= FRAME.height + 40);
}

export function BrokenCircle() {
  const domain = useMemo<Domain>(() => ({ minX: 0, minY: 0, maxX: FRAME.width, maxY: FRAME.height, yDown: true }), []);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const warpRef = useRef<HTMLCanvasElement | null>(null);
  const drag = useRef<string | null>(null);
  const pan = useRef<{ x: number; y: number; cam: Camera } | null>(null);
  const [samples, setSamples] = useState<Sample[]>(seededArchive);
  const [filter, setFilter] = useState<KindFilter>("archived-curve");
  const [x0, setX0] = useState(0);
  const [x1, setX1] = useState(FRAME.width);
  const [selected, setSelected] = useState<string | null>(null);
  const [tool, setTool] = useState<NavTool>("navigate");
  const [camera, setCamera] = useState<Camera>(fitCamera());
  const [showHistorical, setShowHistorical] = useState(true);
  const [showFits, setShowFits] = useState(true);
  const [showNormals, setShowNormals] = useState(true);
  const [showEvolute, setShowEvolute] = useState(false);
  const [showUv, setShowUv] = useState(false);
  const [layer, setLayer] = useState<LayerMode>("reference");
  const [preview, setPreview] = useState(false);
  const [paintTick, setPaintTick] = useState(0);
  const [rig, setRig] = useState<SphereRig>({
    radiusKm: 6371,
    altitudeKm: 20000,
    focalPx: 700,
    tiltDeg: 0,
    yawDeg: 0,
    k1: 0,
    width: 720,
    height: 420,
    count: 80,
  });

  const active = useMemo(() => {
    const kinded = filter === "all" ? samples : samples.filter((sample) => sample.kind === filter);
    const visible = new Set(clipInterval(kinded, x0, x1));
    return kinded.filter((sample) => visible.has(sample));
  }, [samples, filter, x0, x1]);
  const fits = useMemo(() => {
    const out = {} as Record<CurveKind, CurveAttempt>;
    for (const kind of ["circle", "ellipse", "parabola"] as const) out[kind] = fitCurve(kind, active, 12);
    return out;
  }, [active]);
  const ellipse = useMemo(() => (active.length >= 6 ? fitEllipse(active) : null), [active]);
  const projection = useMemo(() => projectConvexLimb(rig), [rig]);
  const projectionFit = useMemo(() => fitCurve("circle", projection.points, 8), [projection]);
  const optic = useMemo(() => familyModel("barrel", FRAME.width, FRAME.height), []);
  const warped = layer === "coupled" || (layer === "custom" && preview);
  const uv = useMemo(() => (showUv ? uvGrid(HISTORICAL_MODEL, FRAME.width, FRAME.height) : []), [showUv]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => setPaintTick((n) => n + 1));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      setPaintTick((n) => n + 1);
    };
    image.src = publicUrl(PLATE_URL);
  }, []);

  useEffect(() => {
    const image = imageRef.current;
    if (!image || !warped) {
      warpRef.current = null;
      return;
    }
    const src = document.createElement("canvas");
    src.width = image.width;
    src.height = image.height;
    const ctx = src.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, src.width, src.height);
    const result = warpRaster({ width: src.width, height: src.height, data: pixels.data }, optic);
    if (result.rejected) {
      warpRef.current = null;
      return;
    }
    const out = document.createElement("canvas");
    out.width = result.width;
    out.height = result.height;
    out.getContext("2d")?.putImageData(new ImageData(result.data as unknown as Uint8ClampedArray<ArrayBuffer>, result.width, result.height), 0, 0);
    warpRef.current = out;
  }, [optic, warped, paintTick]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    if (cssW < 2 || cssH < 2) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const fr = frameOf(domain, cssW, cssH, camera);
    const toS = (x: number, y: number) => ({ x: fr.ox + x * fr.s, y: fr.oy + y * fr.s });
    const shown = (point: { x: number; y: number }) => {
      const placed = displayPoint(point, layer === "coupled" ? "coupled" : "reference", optic);
      return placed ? toS(placed.x, placed.y) : null;
    };
    const place = (x: number, y: number) => shown({ x, y });
    ctx.fillStyle = "#07090c";
    ctx.fillRect(0, 0, cssW, cssH);
    const photo = warped && warpRef.current ? warpRef.current : imageRef.current;
    if (photo) {
      const a = toS(0, 0);
      const b = toS(FRAME.width, FRAME.height);
      ctx.drawImage(photo, a.x, a.y, b.x - a.x, b.y - a.y);
    }
    if (layer !== "custom") {
      if (showUv) {
        ctx.fillStyle = "rgba(158,203,255,0.45)";
        for (const record of mapPolyline(uv.filter((item) => item.family === "iso-v"), layer, optic)) {
          const q = toS(record.x, record.y);
          ctx.fillRect(q.x - 1, q.y - 1, 2, 2);
        }
      }
      if (showHistorical) drawCurve(ctx, place, circleArc(HISTORICAL_MODEL.cx, HISTORICAL_MODEL.cy, HISTORICAL_MODEL.r, 0, FRAME.width), "#7eb6ff", 2.2);
      if (showFits && fits.circle.status === "converged") {
        const circle = fits.circle.parameters;
        const cx = circle.find((item) => item.name === "cx")?.value ?? 0;
        const cy = circle.find((item) => item.name === "cy")?.value ?? 0;
        const r = circle.find((item) => item.name === "r")?.value ?? 0;
        drawCurve(ctx, place, circleArc(cx, cy, r, x0, x1), "#d1242f", 1.6);
      }
      if (showFits && fits.parabola.status === "converged") {
        const para = fits.parabola.parameters;
        drawCurve(ctx, place, parabolaArc(para.find((item) => item.name === "a")?.value ?? 0, para.find((item) => item.name === "b")?.value ?? 0, para.find((item) => item.name === "c")?.value ?? 0, x0, x1), "#e6c36a", 1.5);
      }
      if (showFits && fits.ellipse.status === "converged" && ellipse) {
        const arc = ellipseArc(ellipse);
        drawCurve(ctx, place, arc, "#c4a46a", 1.5);
        if (showEvolute) {
          const mapped = mapPolyline(arc, layer, optic);
          const evolute = layer === "coupled" ? recomputedEvolute(mapped) : null;
          const points = evolute ? [evolute] : ellipseEvolute(ellipse);
          ctx.fillStyle = "#b9a6e0";
          for (const point of points) {
            const q = layer === "coupled" ? toS(point.x, point.y) : shown(point);
            if (!q || point.y < -200 || point.y > FRAME.height + 200) continue;
            ctx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3);
          }
        }
      }
      if (showNormals && fits.circle.status === "converged") {
        ctx.strokeStyle = "rgba(209,36,47,0.8)";
        ctx.lineWidth = 1;
        if (layer === "coupled") {
          const circle = fits.circle.parameters;
          const arc = mapPolyline(circleArc(circle.find((item) => item.name === "cx")?.value ?? 0, circle.find((item) => item.name === "cy")?.value ?? 0, circle.find((item) => item.name === "r")?.value ?? 0, x0, x1), "coupled", optic);
          arc.forEach((point, index) => {
            if (index % 3 !== 0) return;
            const normal = recomputedNormal(arc, index);
            if (!normal) return;
            const a = toS(point.x, point.y);
            const b = toS(point.x + normal.nx * 70, point.y + normal.ny * 70);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          });
        } else {
          const cx = fits.circle.parameters.find((item) => item.name === "cx")?.value ?? 0;
          const cy = fits.circle.parameters.find((item) => item.name === "cy")?.value ?? 0;
          active.filter((_, index) => index % 3 === 0).forEach((sample) => {
            const nx = cx - sample.x;
            const ny = cy - sample.y;
            const len = Math.hypot(nx, ny) || 1;
            const a = shown(sample);
            const b = shown({ x: sample.x + (nx / len) * 70, y: sample.y + (ny / len) * 70 });
            if (!a || !b) return;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          });
        }
      }
      for (const sample of samples) {
        const q = shown(sample);
        if (!q) continue;
        const used = active.some((item) => item.id === sample.id);
        ctx.beginPath();
        ctx.arc(q.x, q.y, sample.id === selected ? 5 : 3, 0, Math.PI * 2);
        ctx.fillStyle = !used ? "#5c6770" : sample.kind === "cloud-boundary" ? "#e6c36a" : sample.kind === "visitor" ? "#c4a46a" : sample.kind === "atmospheric-edge" ? "#9ad7c8" : "#7eb6ff";
        ctx.fill();
      }
    }
  }, [active, camera, domain, ellipse, fits, layer, optic, paintTick, preview, samples, selected, showEvolute, showFits, showHistorical, showNormals, showUv, uv, warped, x0, x1]);

  function pointer(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const fr = frameOf(domain, rect.width, rect.height, camera);
    return screenToWorld(fr, event.clientX - rect.left, event.clientY - rect.top, domain);
  }

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const world = pointer(event);
    const rect = event.currentTarget.getBoundingClientRect();
    const fr = frameOf(domain, rect.width, rect.height, camera);
    let hit: Sample | null = null;
    let best = 16 / Math.max(fr.s, 0.2);
    for (const sample of samples) {
      const shownSample = displayPoint(sample, layer === "coupled" ? "coupled" : "reference", optic) ?? sample;
      const distance = Math.hypot(shownSample.x - world.x, shownSample.y - world.y);
      if (distance < best) {
        hit = sample;
        best = distance;
      }
    }
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const intent = gestureIntent({
      coarse,
      directTouch: true,
      pointers: 1,
      button: event.button,
      space: event.shiftKey,
      tool,
      hit: Boolean(hit),
    });
    if (intent === "place") {
      const stored = storePoint(world, layer === "coupled" ? "coupled" : "reference", optic);
      if (!stored) return;
      const id = `visitor:${Date.now()}`;
      setSamples((current) => [...current, { id, x: stored.x, y: stored.y, kind: "visitor" }]);
      setSelected(id);
      setFilter("all");
      return;
    }
    if (intent === "move" && hit) {
      setSelected(hit.id);
      drag.current = hit.id;
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (intent === "select" && hit) {
      setSelected(hit.id);
      return;
    }
    if (intent === "pan") {
      pan.current = { x: event.clientX, y: event.clientY, cam: camera };
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (drag.current) {
      const world = pointer(event);
      const stored = storePoint(world, layer === "coupled" ? "coupled" : "reference", optic);
      if (!stored) return;
      const id = drag.current;
      setSamples((current) => current.map((sample) => (sample.id === id ? { ...sample, x: stored.x, y: stored.y } : sample)));
      return;
    }
    if (!pan.current) return;
    setCamera(panBy(pan.current.cam, event.clientX - pan.current.x, event.clientY - pan.current.y));
  }

  function onWheel(event: React.WheelEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const factor = Math.exp(-event.deltaY * 0.001);
    setCamera(zoomAbout(domain, rect.width, rect.height, camera, event.clientX - rect.left, event.clientY - rect.top, factor));
  }

  function loadDetected(kind: "atmospheric-edge" | "cloud-boundary") {
    const image = imageRef.current;
    if (!image) return;
    const scratch = document.createElement("canvas");
    scratch.width = image.width;
    scratch.height = image.height;
    const ctx = scratch.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(image, 0, 0);
    const found = detectEdges(ctx.getImageData(0, 0, image.width, image.height).data, image.width, image.height);
    const source = kind === "atmospheric-edge" ? found.atmospheric : found.cloud;
    const next = source.filter((_, index) => index % 8 === 0).map((point, index) => ({ ...point, id: `${kind}:${index}`, kind }));
    setSamples((current) => [...current.filter((sample) => sample.kind !== kind), ...next]);
    setFilter(kind);
  }

  const firstNormal = fits.circle.status === "converged" && active[0]
    ? normalAngleDeg((fits.circle.parameters.find((item) => item.name === "cx")?.value ?? 0) - active[0].x, (fits.circle.parameters.find((item) => item.name === "cy")?.value ?? 0) - active[0].y)
    : null;
  const evoluteInside = ellipse ? ellipseEvolute(ellipse).filter((point) => point.x >= 0 && point.y >= 0 && point.x <= FRAME.width && point.y <= FRAME.height).length : 0;

  return (
    <main className="obs flm" data-attraction="broken-circle" data-layer={layer}>
      <header className="flm-bar">
        <div>
          <h1>The Broken Circle</h1>
          <p>FLM-R1 — partial limb laboratory</p>
        </div>
        <Link className="flm-return" to="/observatory/finger-lakes">Finger Lakes map</Link>
      </header>
      <div className="flm-body">
        <div className="flm-stage">
          <div className="flm-tools">
            {(["navigate", "move", "place"] as NavTool[]).map((item) => (
              <button key={item} type="button" data-on={tool === item} onClick={() => setTool(item)}>{item}</button>
            ))}
          </div>
          <canvas ref={canvasRef} aria-label="Broken Circle limb laboratory" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={() => { drag.current = null; pan.current = null; }} onWheel={onWheel} />
          <p className="flm-legend">{LIMB_NORMAL_NOTE} Navigate pans. Move drags a sample. Place adds one. One finger does not scroll the page across the plate.</p>
        </div>
        <aside className="flm-side">
          <p className="warn">{BROKEN_CIRCLE_BOUNDARY}</p>
          <h2>Identical samples</h2>
          <p className="muted">{SAMPLE_CLASS_NOTE[filter]} {GEOMETRIC_DISTANCE_NOTE}</p>
          <label>
            Sample set
            <select value={filter} onChange={(event) => setFilter(event.target.value as KindFilter)}>
              {KINDS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <div className="grid2">
            <label>Interval start<input type="number" value={x0} onChange={(event) => setX0(Number(event.target.value))} /></label>
            <label>Interval end<input type="number" value={x1} onChange={(event) => setX1(Number(event.target.value))} /></label>
          </div>
          <p>{active.length} samples in the fit.</p>
          <div className="grid2">
            <button type="button" onClick={() => loadDetected("atmospheric-edge")}>Load atmospheric candidates</button>
            <button type="button" onClick={() => loadDetected("cloud-boundary")}>Load cloud candidates</button>
          </div>
          <button type="button" onClick={() => { setSamples(seededArchive()); setFilter("archived-curve"); setSelected(null); }}>Reset to the archived curve</button>
          {selected ? <button type="button" onClick={() => { setSamples((current) => current.filter((sample) => sample.id !== selected)); setSelected(null); }}>Delete selected sample</button> : null}
          <table>
            <tbody>
              {(["circle", "ellipse", "parabola"] as const).map((kind) => {
                const fit = fits[kind];
                const failure = fit.bootstrapDraws ? `, bootstrap failures ${(fit.bootstrapFailureFraction * 100).toFixed(0)}%` : "";
                return (
                  <tr key={kind}>
                    <td>{kind}</td>
                    <td>{fit.status === "converged" && fit.orthogonal ? `RMS ${fmt(fit.orthogonal.rms, 3)} px, max ${fmt(fit.orthogonal.max, 3)}${failure}` : `Failed. ${fit.reason}`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {fits.circle.status === "converged" ? (
            <p className="muted">
              Circle center ({fmt(fits.circle.parameters.find((item) => item.name === "cx")?.value ?? 0, 1)}, {fmt(fits.circle.parameters.find((item) => item.name === "cy")?.value ?? 0, 1)}),
              R {fmt(fits.circle.parameters.find((item) => item.name === "r")?.value ?? 0, 1)} px.
              Bootstrap σ(R) {fmt(fits.circle.parameters.find((item) => item.name === "r")?.bootstrapStd ?? 0, 2)} px
              from {fits.circle.bootstrapDraws - fits.circle.bootstrapFailures} of {fits.circle.bootstrapDraws} draws
              (failure fraction {fmt(fits.circle.bootstrapFailureFraction, 2)}).
              A 1 px nudge moves R by {fmt(fits.circle.parameters.find((item) => item.name === "r")?.sensitivity ?? 0, 2)} px.
              {firstNormal !== null ? ` First normal ${fmt(firstNormal, 1)}°.` : ""}
            </p>
          ) : <p className="warn">Circle fit failed. {fits.circle.reason}</p>}
          <p className="muted">{fits.ellipse.status === "converged" ? "Orthogonal distance to the fitted ellipse. A short arc can leave the axes uncertain even when the residual is small." : fits.ellipse.reason} {showEvolute ? (evoluteInside ? `${evoluteInside} evolute samples fall inside the frame.` : "The evolute is outside the frame. For a near-circle it is the algebraic center.") : ""}</p>
          <label className="row"><input type="checkbox" checked={showHistorical} onChange={(event) => setShowHistorical(event.target.checked)} /> Historical circle</label>
          <label className="row"><input type="checkbox" checked={showFits} onChange={(event) => setShowFits(event.target.checked)} /> Recomputed circle, ellipse, parabola</label>
          <label className="row"><input type="checkbox" checked={showNormals} onChange={(event) => setShowNormals(event.target.checked)} /> Image-plane normals</label>
          <label className="row"><input type="checkbox" checked={showEvolute} onChange={(event) => setShowEvolute(event.target.checked)} /> Evolute</label>
          <div className="flm-tabs" aria-label="Layer mode">
            {(["reference", "custom", "coupled"] as const).map((mode) => (
              <button key={mode} type="button" data-on={layer === mode} onClick={() => setLayer(mode)}>{mode[0]!.toUpperCase() + mode.slice(1)}</button>
            ))}
          </div>
          <p className="muted">{LAYER_NOTES[layer]} The fit still uses the archived sample coordinates.</p>
          {layer === "custom" ? <label className="row"><input type="checkbox" checked={preview} onChange={(event) => setPreview(event.target.checked)} /> Preview the barrel demonstration on the photograph only</label> : null}
          <label className="row"><input type="checkbox" checked={showUv} onChange={(event) => setShowUv(event.target.checked)} /> Historical UV grid</label>
          <h2>Convex sphere</h2>
          <p className="muted">{projection.note} Physical curvature {projection.physicalCurvaturePerKm.toExponential(3)} /km. Apparent on-axis radius {fmt(projection.apparentRadiusPx, 1)} px. Observer altitude {fmt(projection.altitudeKm, 1)} km. Distance to sphere center {fmt(projection.centerDistanceKm, 1)} km. Concavity: {projection.concavity}.</p>
          <div className="grid2">
            <label>Altitude above surface, km<input type="number" value={rig.altitudeKm} onChange={(event) => setRig({ ...rig, altitudeKm: Number(event.target.value) })} /></label>
            <label>Focal px<input type="number" value={rig.focalPx} onChange={(event) => setRig({ ...rig, focalPx: Number(event.target.value) })} /></label>
            <label>Tilt deg<input type="number" value={rig.tiltDeg} onChange={(event) => setRig({ ...rig, tiltDeg: Number(event.target.value) })} /></label>
            <label>k1<input type="number" step="0.01" value={rig.k1} onChange={(event) => setRig({ ...rig, k1: Number(event.target.value) })} /></label>
          </div>
          <p>Synthetic samples in frame: {projection.points.length}. Circle RMS {projectionFit.orthogonal ? fmt(projectionFit.orthogonal.rms, 3) : "failed"} px. The declared radius stays {rig.radiusKm} km. Center distance stays {fmt(projection.centerDistanceKm, 1)} km.</p>
          <svg viewBox={`0 0 ${rig.width} ${rig.height}`} role="img" aria-label="Projected convex silhouette">
            <rect width={rig.width} height={rig.height} fill="#10161c" />
            {projection.points.filter((_, index) => index % 2 === 0).map((point, index) => (
              <circle key={index} cx={point.x} cy={point.y} r="2.2" fill="#9ecbff" />
            ))}
          </svg>
          <h2>What is not the same thing</h2>
          {DISTINCTIONS.map((item) => (
            <article key={item.id}><h3>{item.title}</h3><p>{item.body}</p></article>
          ))}
        </aside>
      </div>
    </main>
  );
}
