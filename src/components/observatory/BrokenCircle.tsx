import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { fitCamera, frameOf, screenToWorld, type Camera, type Domain } from "@/lib/a17/viewport";
import { publicUrl } from "@/lib/a17/public-url";
import {
  BROKEN_CIRCLE_BOUNDARY,
  DISTINCTIONS,
  clipInterval,
  ellipseEvolute,
  fitCurve,
  fitEllipse,
  normalAngleDeg,
  projectConvexLimb,
  type CurveFit,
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
import { HISTORICAL_CIRCLE, PLATE_URL } from "@/lib/flm/provenance";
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

function drawCurve(ctx: CanvasRenderingContext2D, toS: (x: number, y: number) => { x: number; y: number }, points: { x: number; y: number }[], color: string, width = 1.8) {
  if (points.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach((point, index) => {
    const q = toS(point.x, point.y);
    if (index === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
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
  const drag = useRef<string | null>(null);
  const [samples, setSamples] = useState<Sample[]>(seededArchive);
  const [filter, setFilter] = useState<KindFilter>("archived-curve");
  const [x0, setX0] = useState(0);
  const [x1, setX1] = useState(FRAME.width);
  const [selected, setSelected] = useState<string | null>(null);
  const [camera] = useState<Camera>(fitCamera());
  const [showHistorical, setShowHistorical] = useState(true);
  const [showFits, setShowFits] = useState(true);
  const [showNormals, setShowNormals] = useState(true);
  const [showEvolute, setShowEvolute] = useState(false);
  const [showUv, setShowUv] = useState(false);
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
    return clipInterval(kinded, x0, x1);
  }, [samples, filter, x0, x1]);
  const fits = useMemo(() => {
    const out = {} as Partial<Record<CurveKind, CurveFit | null>>;
    for (const kind of ["circle", "ellipse", "parabola"] as const) out[kind] = fitCurve(kind, active, 12);
    return out;
  }, [active]);
  const ellipse = useMemo(() => (active.length >= 6 ? fitEllipse(active) : null), [active]);
  const projection = useMemo(() => projectConvexLimb(rig), [rig]);
  const projectionFit = useMemo(() => fitCurve("circle", projection.points, 8), [projection]);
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
    ctx.fillStyle = "#07090c";
    ctx.fillRect(0, 0, cssW, cssH);
    if (imageRef.current) {
      const a = toS(0, 0);
      const b = toS(FRAME.width, FRAME.height);
      ctx.drawImage(imageRef.current, a.x, a.y, b.x - a.x, b.y - a.y);
    }
    if (showUv) {
      ctx.fillStyle = "rgba(158,203,255,0.45)";
      for (const record of uv) {
        if (record.family !== "iso-v") continue;
        const q = toS(record.x, record.y);
        ctx.fillRect(q.x - 1, q.y - 1, 2, 2);
      }
    }
    if (showHistorical) drawCurve(ctx, toS, circleArc(HISTORICAL_MODEL.cx, HISTORICAL_MODEL.cy, HISTORICAL_MODEL.r, 0, FRAME.width), "#7eb6ff", 2.2);
    if (showFits) {
      const circle = fits.circle?.parameters;
      if (circle) {
        const cx = circle.find((item) => item.name === "cx")?.value ?? 0;
        const cy = circle.find((item) => item.name === "cy")?.value ?? 0;
        const r = circle.find((item) => item.name === "r")?.value ?? 0;
        drawCurve(ctx, toS, circleArc(cx, cy, r, x0, x1), "#d1242f", 1.6);
      }
      const para = fits.parabola?.parameters;
      if (para) {
        drawCurve(ctx, toS, parabolaArc(para.find((item) => item.name === "a")?.value ?? 0, para.find((item) => item.name === "b")?.value ?? 0, para.find((item) => item.name === "c")?.value ?? 0, x0, x1), "#e6c36a", 1.5);
      }
      if (ellipse) drawCurve(ctx, toS, ellipseArc(ellipse), "#c4a46a", 1.5);
    }
    if (showEvolute && ellipse) {
      ctx.fillStyle = "#b9a6e0";
      for (const point of ellipseEvolute(ellipse)) {
        if (point.y < 0 || point.y > FRAME.height || point.x < 0 || point.x > FRAME.width) continue;
        const q = toS(point.x, point.y);
        ctx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3);
      }
    }
    if (showNormals && fits.circle) {
      const cx = fits.circle.parameters.find((item) => item.name === "cx")?.value ?? 0;
      const cy = fits.circle.parameters.find((item) => item.name === "cy")?.value ?? 0;
      ctx.strokeStyle = "rgba(209,36,47,0.8)";
      ctx.lineWidth = 1;
      active.filter((_, index) => index % 3 === 0).forEach((sample) => {
        const nx = cx - sample.x;
        const ny = cy - sample.y;
        const len = Math.hypot(nx, ny) || 1;
        const a = toS(sample.x, sample.y);
        const b = toS(sample.x + (nx / len) * 70, sample.y + (ny / len) * 70);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      });
    }
    for (const sample of samples) {
      const q = toS(sample.x, sample.y);
      const used = active.some((item) => item.id === sample.id);
      ctx.beginPath();
      ctx.arc(q.x, q.y, sample.id === selected ? 5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = !used ? "#5c6770" : sample.kind === "cloud-boundary" ? "#e6c36a" : sample.kind === "visitor" ? "#c4a46a" : sample.kind === "atmospheric-edge" ? "#9ad7c8" : "#7eb6ff";
      ctx.fill();
    }
  }, [active, camera, domain, ellipse, fits, paintTick, samples, selected, showEvolute, showFits, showHistorical, showNormals, showUv, uv, x0, x1]);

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
      const distance = Math.hypot(sample.x - world.x, sample.y - world.y);
      if (distance < best) {
        hit = sample;
        best = distance;
      }
    }
    if (event.shiftKey || !hit) {
      const id = `visitor:${Date.now()}`;
      setSamples((current) => [...current, { id, x: world.x, y: world.y, kind: "visitor" }]);
      setSelected(id);
      setFilter("all");
      return;
    }
    setSelected(hit.id);
    drag.current = hit.id;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drag.current) return;
    const world = pointer(event);
    const id = drag.current;
    setSamples((current) => current.map((sample) => (sample.id === id ? { ...sample, x: world.x, y: world.y } : sample)));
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

  const firstNormal = fits.circle && active[0]
    ? normalAngleDeg((fits.circle.parameters.find((item) => item.name === "cx")?.value ?? 0) - active[0].x, (fits.circle.parameters.find((item) => item.name === "cy")?.value ?? 0) - active[0].y)
    : null;
  const evoluteInside = ellipse ? ellipseEvolute(ellipse).filter((point) => point.x >= 0 && point.y >= 0 && point.x <= FRAME.width && point.y <= FRAME.height).length : 0;

  return (
    <main className="obs flm" data-attraction="broken-circle">
      <header className="flm-bar">
        <div>
          <h1>The Broken Circle</h1>
          <p>FLM-R1 — partial limb laboratory</p>
        </div>
        <Link className="flm-return" to="/observatory/finger-lakes">Finger Lakes map</Link>
      </header>
      <div className="flm-body">
        <div className="flm-stage">
          <canvas ref={canvasRef} style={{ gridRow: "1 / -1" }} aria-label="Broken Circle limb laboratory" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={() => { drag.current = null; }} />
          <p className="flm-legend">{LIMB_NORMAL_NOTE} Shift-click adds a visitor sample. Drag moves one.</p>
        </div>
        <aside className="flm-side">
          <p className="warn">{BROKEN_CIRCLE_BOUNDARY}</p>
          <h2>Identical samples</h2>
          <p className="muted">Circle, ellipse, and parabola are fit to the same points. Archived-curve samples trace the published circle. They are not the missing detector samples behind the {fmt(HISTORICAL_CIRCLE.residMeanPx, 3)} px residual.</p>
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
                return (
                  <tr key={kind}>
                    <td>{kind}</td>
                    <td>{fit ? `RMS ${fmt(fit.orthogonal.rms, 3)} px, max ${fmt(fit.orthogonal.max, 3)}` : "No stable fit"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {fits.circle ? (
            <p className="muted">
              Circle center ({fmt(fits.circle.parameters.find((item) => item.name === "cx")?.value ?? 0, 1)}, {fmt(fits.circle.parameters.find((item) => item.name === "cy")?.value ?? 0, 1)}),
              R {fmt(fits.circle.parameters.find((item) => item.name === "r")?.value ?? 0, 1)} px.
              Bootstrap σ(R) {fmt(fits.circle.parameters.find((item) => item.name === "r")?.bootstrapStd ?? 0, 2)} px.
              A 1 px nudge moves R by {fmt(fits.circle.parameters.find((item) => item.name === "r")?.sensitivity ?? 0, 2)} px.
              {firstNormal !== null ? ` First normal ${fmt(firstNormal, 1)}°.` : ""}
            </p>
          ) : null}
          <p className="muted">{ellipse ? fits.ellipse?.note : "The ellipse did not settle on this arc. A short limb can look like a circle, a parabola, or an ellipse with a wild axis."} {showEvolute ? (evoluteInside ? `${evoluteInside} evolute samples fall inside the frame.` : "The evolute is outside the frame. For a near-circle it is the algebraic center.") : ""}</p>
          <label className="row"><input type="checkbox" checked={showHistorical} onChange={(event) => setShowHistorical(event.target.checked)} /> Historical circle</label>
          <label className="row"><input type="checkbox" checked={showFits} onChange={(event) => setShowFits(event.target.checked)} /> Recomputed circle, ellipse, parabola</label>
          <label className="row"><input type="checkbox" checked={showNormals} onChange={(event) => setShowNormals(event.target.checked)} /> Image-plane normals</label>
          <label className="row"><input type="checkbox" checked={showEvolute} onChange={(event) => setShowEvolute(event.target.checked)} /> Evolute</label>
          <label className="row"><input type="checkbox" checked={showUv} onChange={(event) => setShowUv(event.target.checked)} /> Historical UV grid</label>
          <h2>Convex sphere</h2>
          <p className="muted">{projection.note} Physical curvature {projection.physicalCurvaturePerKm.toExponential(3)} /km. Apparent radius at zero tilt and zero distortion {fmt(projection.apparentRadiusPx, 1)} px. Concavity: {projection.concavity}.</p>
          <div className="grid2">
            <label>Altitude km<input type="number" value={rig.altitudeKm} onChange={(event) => setRig({ ...rig, altitudeKm: Number(event.target.value) })} /></label>
            <label>Focal px<input type="number" value={rig.focalPx} onChange={(event) => setRig({ ...rig, focalPx: Number(event.target.value) })} /></label>
            <label>Tilt deg<input type="number" value={rig.tiltDeg} onChange={(event) => setRig({ ...rig, tiltDeg: Number(event.target.value) })} /></label>
            <label>k1<input type="number" step="0.01" value={rig.k1} onChange={(event) => setRig({ ...rig, k1: Number(event.target.value) })} /></label>
          </div>
          <p>Synthetic samples in frame: {projection.points.length}. Circle RMS {projectionFit ? fmt(projectionFit.orthogonal.rms, 3) : "—"} px. The declared radius stays {rig.radiusKm} km.</p>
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
