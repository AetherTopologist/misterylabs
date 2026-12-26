import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { STAGE_LEGEND } from "@/lib/a17/experiments";
import { paintFabric } from "@/lib/a17/fabric";
import { ellipsePoint } from "@/lib/a17/tissot";
import {
  OPTICAL_FAMILIES,
  assembleModel,
  familyModel,
  isIdentityModel,
  mappingReport,
  opticalForward,
  scanCenter,
  warpRaster,
  type OpticalModel,
} from "@/lib/a17/optics";
import { publicUrl } from "@/lib/a17/public-url";
import { fitCamera, frameOf, panBy, screenToWorld, zoomAbout, type Camera, type Domain } from "@/lib/a17/viewport";
import { LAYER_NOTES, displayPoint, framesComparable, mapPolyline, recomputedEvolute, recomputedNormal, type LayerMode } from "@/lib/flm/coupling";
import { compareHistoricalLoo, historicalLooRmseKm, leaveOneOut, withheldOnly } from "@/lib/flm/diagnostics";
import { CONTROL_SETS, controlSet, type ControlSetId } from "@/lib/flm/datasets";
import {
  HISTORICAL_MODEL,
  LIMB_NORMAL_NOTE,
  curvatureOf,
  detectEdges,
  fitLimb,
  historicalFrame,
  sampleNormals,
  uvGrid,
  type CircleModel,
  type LimbSample,
  type ParabolaModel,
} from "@/lib/flm/limb";
import { DEFORMATION_COLUMNS, MODEL_BOUNDARY, RESERVED_MODEL } from "@/lib/flm/model";
import { OPENING, SUPPORT_NOTE, FRAME_WARNING, buildFingerPlate, deformationGlyph, type PlateExtent, type PlatePoint } from "@/lib/flm/plate";
import { EVIDENCE, FRAME_ID, HISTORICAL_CIRCLE, HISTORICAL_LOO_LAMBDA, NASA_SHA256, PLATE_SHA256, PLATE_URL, RESEARCH_SEAL, UNRESOLVED } from "@/lib/flm/provenance";
import { registrationVerdict } from "@/lib/flm/registration";
import { FIELD_NOTES } from "@/lib/flm/story";
import "@/components/observatory/xtrinsic.css";
import "@/components/observatory/finger-lakes.css";

type Tab = "map" | "landmarks" | "optics" | "limb" | "models" | "ledger" | "notes";
type Tool = "navigate" | "move" | "place";
type Mark = PlatePoint & { id: string; source: "historical" | "visitor" };

const STEPS = [0.25, 0.5, 1, 2] as const;
const FRAME = historicalFrame();

function cloneSet(id: ControlSetId): Mark[] {
  return controlSet(id).points.map((point, index) => ({
    ...point,
    id: `${id}:${index}:${point.name}`,
    source: "historical" as const,
    withhold: false,
  }));
}

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}

export function FingerLakes({ returnTo }: { returnTo: string | null }) {
  const domain = useMemo<Domain>(
    () => ({ minX: 0, minY: 0, maxX: FRAME.width, maxY: FRAME.height, yDown: true }),
    [],
  );
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<HTMLCanvasElement | null>(null);
  const warpRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const drag = useRef<{ id: string } | null>(null);
  const pan = useRef<{ x: number; y: number; cam: Camera } | null>(null);
  const [dataset, setDataset] = useState<ControlSetId>("control_points.csv");
  const [marks, setMarks] = useState<Mark[]>(() => cloneSet("control_points.csv"));
  const [selected, setSelected] = useState<string | null>(null);
  const [step, setStep] = useState<(typeof STEPS)[number]>(0.5);
  const [extent, setExtent] = useState<PlateExtent>("supported");
  const [lambda, setLambda] = useState(OPENING.lambda);
  const [tab, setTab] = useState<Tab>("map");
  const [tool, setTool] = useState<Tool>("navigate");
  const [camera, setCamera] = useState<Camera>(fitCamera());
  const [optic, setOptic] = useState<OpticalModel>(() => familyModel("rectilinear", FRAME.width, FRAME.height));
  const [corrected, setCorrected] = useState(false);
  const [layer, setLayer] = useState<LayerMode>("reference");
  const [showCenters, setShowCenters] = useState(false);
  const [showLimb, setShowLimb] = useState(false);
  const [limbKind, setLimbKind] = useState<LimbSample["kind"]>("atmospheric-edge");
  const [samples, setSamples] = useState<LimbSample[]>([]);
  const [cloud, setCloud] = useState<LimbSample[]>([]);
  const [paintTick, setPaintTick] = useState(0);

  const verdict = useMemo(() => mappingReport(optic, FRAME.width, FRAME.height, 7), [optic]);
  const coupled = layer === "coupled" && !isIdentityModel(optic) && verdict.invertible;
  const preview = layer === "custom" && corrected && !isIdentityModel(optic) && verdict.invertible;
  const warped = coupled || preview;
  const shown = useMemo(() => {
    if (!coupled) return marks;
    const moved: Mark[] = [];
    for (const mark of marks) {
      const placed = displayPoint(mark, "coupled", optic);
      if (placed) moved.push({ ...mark, x: placed.x, y: placed.y });
    }
    return moved;
  }, [marks, optic, coupled]);
  const plate = useMemo(() => buildFingerPlate(shown, { lonStep: step, latStep: step, lambda, extent }), [shown, step, lambda, extent]);
  const pool = limbKind === "cloud-boundary" ? cloud : samples.filter((sample) => sample.kind === limbKind);
  const limbFit = useMemo(() => (pool.length >= 6 ? fitLimb(pool, pool.length <= 80) : null), [pool]);
  const uvCount = useMemo(() => uvGrid(HISTORICAL_MODEL, FRAME.width, FRAME.height).length, []);
  const report = useMemo(() => (marks.length >= 6 ? leaveOneOut(marks, lambda) : null), [marks, lambda]);
  const held = useMemo(() => withheldOnly(marks, lambda), [marks, lambda]);
  const historical = report ? compareHistoricalLoo(report.loo, lambda) : null;
  const registration = registrationVerdict();

  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      const scratch = document.createElement("canvas");
      scratch.width = image.width;
      scratch.height = image.height;
      const ctx = scratch.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(image, 0, 0);
      const found = detectEdges(ctx.getImageData(0, 0, image.width, image.height).data, image.width, image.height);
      setSamples(found.atmospheric);
      setCloud(found.cloud);
      setPaintTick((n) => n + 1);
    };
    image.src = publicUrl(PLATE_URL);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => setPaintTick((n) => n + 1));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!plate) {
      fabricRef.current = null;
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = FRAME.width;
    canvas.height = FRAME.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    paintFabric(ctx, FRAME.width, FRAME.height, FRAME.width, FRAME.height, plate.fabric, { checker: true, dots: false, dotR: 0 });
    fabricRef.current = canvas;
    setPaintTick((n) => n + 1);
  }, [plate]);

  useEffect(() => {
    const image = imageRef.current;
    if (!image || !warped || !verdict.invertible) {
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
    const raster = warpRaster({ width: src.width, height: src.height, data: pixels.data }, optic);
    if (raster.rejected) {
      warpRef.current = null;
    } else {
      const out = document.createElement("canvas");
      out.width = raster.width;
      out.height = raster.height;
      out.getContext("2d")?.putImageData(new ImageData(raster.data as unknown as Uint8ClampedArray<ArrayBuffer>, raster.width, raster.height), 0, 0);
      warpRef.current = out;
    }
  }, [warped, optic, verdict.invertible, paintTick]);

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
    const photo = warped && warpRef.current ? warpRef.current : imageRef.current;
    if (photo) {
      const a = toS(0, 0);
      const b = toS(FRAME.width, FRAME.height);
      ctx.drawImage(photo, a.x, a.y, b.x - a.x, b.y - a.y);
    }
    if (layer !== "custom" && fabricRef.current) {
      ctx.save();
      ctx.globalAlpha = OPENING.fabricOpacity;
      const a = toS(0, 0);
      const b = toS(FRAME.width, FRAME.height);
      ctx.drawImage(fabricRef.current, a.x, a.y, b.x - a.x, b.y - a.y);
      ctx.restore();
    }
    if (layer !== "custom" && plate) {
      ctx.save();
      ctx.strokeStyle = "rgba(196,164,106,0.9)";
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      plate.support.image.forEach((point, index) => {
        const q = toS(point.x, point.y);
        if (index === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      const drawGlyph = (
        sample: { x: number; y: number; sigmaMax: number; orientation: "expected" | "reversed" | "singular" },
        stroke: { color: string; dash: number[]; warning: boolean },
      ) => {
        const drawn = deformationGlyph(sample, Math.max(fr.s, 1e-6), cssW);
        ctx.setLineDash(stroke.dash);
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.warning ? 1.5 : 1.35;
        ctx.beginPath();
        for (let i = 0; i <= 28; i++) {
          const offset = ellipsePoint(sample, drawn.gain, (2 * Math.PI * i) / 28);
          const q = toS(sample.x + offset.x, sample.y + offset.y);
          if (i === 0) ctx.moveTo(q.x, q.y);
          else ctx.lineTo(q.x, q.y);
        }
        ctx.closePath();
        ctx.stroke();
        const major = ellipsePoint(sample, drawn.gain, 0);
        const west = toS(sample.x - major.x, sample.y - major.y);
        const east = toS(sample.x + major.x, sample.y + major.y);
        ctx.beginPath();
        ctx.moveTo(west.x, west.y);
        ctx.lineTo(east.x, east.y);
        ctx.stroke();
      };
      ctx.save();
      ctx.globalAlpha = 0.92;
      for (const sample of plate.tissot.samples) drawGlyph(sample, deformationGlyph(sample, Math.max(fr.s, 1e-6), cssW).stroke);
      ctx.globalAlpha = 0.7;
      for (const sample of plate.extrapolatedGlyphs) drawGlyph(sample, { color: "#8e98a3", dash: [3, 3], warning: true });
      ctx.restore();
    }
    if (showLimb && layer !== "custom") {
      const curves: { model: CircleModel | ParabolaModel; color: string }[] = [{ model: HISTORICAL_MODEL, color: "#7eb6ff" }];
      if (limbFit && (limbFit.model.mode === "circle" || limbFit.model.mode === "parabola")) {
        const trial = sampleNormals(limbFit.model, FRAME.width, FRAME.height, 18);
        const mid = trial.curve[Math.floor(trial.curve.length / 2)]?.y ?? 0;
        if (mid > 25 && mid < 420) curves.push({ model: limbFit.model, color: "#e6c36a" });
      }
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      for (const curveLayer of [...curves].reverse()) {
        const drawn = sampleNormals(curveLayer.model, FRAME.width, FRAME.height, 18);
        const historical = curveLayer.color === "#7eb6ff";
        const curve = mapPolyline(drawn.curve, layer, optic);
        ctx.lineWidth = historical ? 2.4 : 1.6;
        ctx.strokeStyle = curveLayer.color;
        ctx.globalAlpha = historical ? 0.95 : 0.75;
        ctx.beginPath();
        curve.forEach((point, index) => {
          const q = toS(point.x, point.y);
          if (index === 0) ctx.moveTo(q.x, q.y);
          else ctx.lineTo(q.x, q.y);
        });
        ctx.stroke();
        const reach = historical ? 150 : 90;
        if (layer === "coupled") {
          curve.forEach((point, index) => {
            if (index % 2 !== 0) return;
            const normal = recomputedNormal(curve, index);
            if (!normal) return;
            const a = toS(point.x, point.y);
            const b = toS(point.x + normal.nx * reach, point.y + normal.ny * reach);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          });
          const evolute = recomputedEvolute(curve);
          if (evolute) {
            const q = toS(evolute.x, evolute.y);
            ctx.strokeRect(q.x - 4, q.y - 4, 8, 8);
          }
          mapPolyline(uvGrid(curveLayer.model, FRAME.width, FRAME.height).filter((record) => record.family === "iso-v").map((record) => ({ x: record.x, y: record.y })), layer, optic).forEach((point) => {
            const q = toS(point.x, point.y);
            ctx.fillStyle = curveLayer.color;
            ctx.fillRect(q.x - 1, q.y - 1, 2, 2);
          });
        } else {
          for (const line of drawn.lines) {
            const a = toS(line.x0, line.y0);
            const b = toS(line.x0 + line.nx * reach, line.y0 + line.ny * reach);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#9ad";
      pool.filter((_, index) => index % 24 === 0).forEach((sample) => {
        const placed = displayPoint(sample, layer, optic);
        if (!placed) return;
        const q = toS(placed.x, placed.y);
        ctx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3);
      });
      ctx.restore();
    }
    if (showCenters && layer !== "custom") {
      const scan = scanCenter(FRAME.width, FRAME.height);
      for (const mark of [
        { p: scan, color: "#9ecbff" },
        { p: { x: optic.brown.cx, y: optic.brown.cy }, color: "#c4a46a" },
      ]) {
        const placed = displayPoint(mark.p, layer, optic);
        if (!placed) continue;
        const q = toS(placed.x, placed.y);
        ctx.strokeStyle = mark.color;
        ctx.beginPath();
        ctx.moveTo(q.x - 8, q.y);
        ctx.lineTo(q.x + 8, q.y);
        ctx.moveTo(q.x, q.y - 8);
        ctx.lineTo(q.x, q.y + 8);
        ctx.stroke();
      }
    }
    if (layer !== "custom") for (const mark of shown) {
      const q = toS(mark.x, mark.y);
      ctx.beginPath();
      ctx.arc(q.x, q.y, mark.id === selected ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = mark.withhold ? "#8e98a3" : "#c4a46a";
      ctx.fill();
      if (mark.id === selected) {
        ctx.fillStyle = "#e6e1d6";
        ctx.font = "12px IBM Plex Sans, sans-serif";
        ctx.fillText(mark.name, q.x + 7, q.y - 6);
      }
    }
  }, [camera, plate, shown, selected, showLimb, showCenters, limbFit, pool, optic, warped, layer, paintTick, domain]);

  function pointerWorld(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const fr = frameOf(domain, rect.width, rect.height, camera);
    return screenToWorld(fr, event.clientX - rect.left, event.clientY - rect.top, domain);
  }

  function storePoint(point: { x: number; y: number }) {
    return warped ? opticalForward(point, optic) : point;
  }

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const world = pointerWorld(event);
    if (tool === "place") {
      const stored = storePoint(world);
      const id = `visitor:${Date.now()}`;
      setMarks((current) => [
        ...current,
        { id, name: "visitor", x: stored.x, y: stored.y, lon: -78.5, lat: 43, withhold: false, source: "visitor" },
      ]);
      setSelected(id);
      setTab("landmarks");
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const fr = frameOf(domain, rect.width, rect.height, camera);
    const reach = 14 / Math.max(fr.s, 0.2);
    let hit: Mark | null = null;
    let best = reach;
    for (const mark of shown) {
      const distance = Math.hypot(mark.x - world.x, mark.y - world.y);
      if (distance < best) {
        hit = marks.find((item) => item.id === mark.id) ?? null;
        best = distance;
      }
    }
    if (tool === "move" && hit) {
      setSelected(hit.id);
      drag.current = { id: hit.id };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (hit) setSelected(hit.id);
    pan.current = { x: event.clientX, y: event.clientY, cam: camera };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (drag.current) {
      const stored = storePoint(pointerWorld(event));
      const id = drag.current.id;
      setMarks((current) => current.map((mark) => (mark.id === id ? { ...mark, x: stored.x, y: stored.y, source: "visitor" } : mark)));
      return;
    }
    if (!pan.current) return;
    setCamera(panBy(pan.current.cam, event.clientX - pan.current.x, event.clientY - pan.current.y));
  }

  function onPointerUp() {
    drag.current = null;
    pan.current = null;
  }

  function onWheel(event: React.WheelEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const factor = Math.exp(-event.deltaY * 0.001);
    setCamera(zoomAbout(domain, rect.width, rect.height, camera, event.clientX - rect.left, event.clientY - rect.top, factor));
  }

  function loadDataset(id: ControlSetId) {
    setDataset(id);
    setMarks(cloneSet(id));
    setSelected(null);
  }

  function updateSelected(patch: Partial<Mark>) {
    if (!selected) return;
    setMarks((current) => current.map((mark) => (mark.id === selected ? { ...mark, ...patch, source: "visitor" } : mark)));
  }

  function adopt(next: OpticalModel) {
    setOptic(next);
  }

  const selectedMark = marks.find((mark) => mark.id === selected) ?? null;
  const curveModel = limbFit && (limbFit.model.mode === "circle" || limbFit.model.mode === "parabola") ? limbFit.model : HISTORICAL_MODEL;
  const curve = curvatureOf(curveModel, FRAME.width, FRAME.height, 60);
  const spacing = plate
    ? `Requested ${step}° by ${step}°. Effective ${plate.fabric.lonStep}° by ${plate.fabric.latStep}°.`
    : `Requested ${step}° by ${step}°. The weave waits for six landmarks.`;

  function exportSession() {
    const blob = new Blob([
      JSON.stringify({
        attraction: "finger-lakes",
        frame: FRAME_ID,
        dataset,
        lambda,
        step,
        registration,
        plateSha256: PLATE_SHA256,
        nasaSha256: NASA_SHA256,
        landmarks: marks,
        optical: optic,
        corrected: coupled,
        limb: limbFit,
        historicalCircle: HISTORICAL_CIRCLE,
        diagnostics: report,
        withheld: held,
        reservedModel: RESERVED_MODEL,
        note: MODEL_BOUNDARY,
      }, null, 2),
    ], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "finger-lakes-session.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "map", label: "Map" },
    { id: "landmarks", label: "Landmarks" },
    { id: "optics", label: "Optics" },
    { id: "limb", label: "Limb" },
    { id: "models", label: "Models" },
    { id: "ledger", label: "Ledger" },
    { id: "notes", label: "Field notes" },
  ];

  return (
    <main className="obs flm" data-attraction="finger-lakes" data-dataset={dataset} data-optic={optic.family} data-correction={layer} data-layer={layer}>
      <header className="flm-bar">
        <div>
          <h1>The Finger Lakes Mysteries</h1>
          <p>The Cartographer's Frontier II — Through the Atmospheric Lens</p>
        </div>
        <Link className="flm-return" to={returnTo ?? "/atlas"}>
          {returnTo ? "Return to the Court" : "Atlas"}
        </Link>
      </header>
      <div className="flm-body">
        <div className="flm-stage">
          <div className="flm-tools">
            {(["navigate", "move", "place"] as Tool[]).map((item) => (
              <button key={item} type="button" data-on={tool === item} onClick={() => setTool(item)}>{item}</button>
            ))}
          </div>
          <canvas
            ref={canvasRef}
            aria-label="Finger Lakes photograph"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onWheel={onWheel}
          />
          <p className="flm-legend" data-spacing="true">
            Principal deformation axes of the geographic map. Not curvature. {spacing}
            {plate?.warning ? ` ${plate.warning}` : ""}
          </p>
        </div>
        <aside className="flm-side">
          <div className="flm-tabs" role="tablist">
            {tabs.map((item) => (
              <button key={item.id} type="button" role="tab" data-on={tab === item.id} aria-selected={tab === item.id} onClick={() => setTab(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
          {tab === "map" ? (
            <section>
              <h2>Deformation</h2>
              <p className="muted">The full sentence stays with the map: {STAGE_LEGEND.deformation} {MODEL_BOUNDARY}</p>
              <label>
                Regional spacing
                <select value={step} onChange={(event) => setStep(Number(event.target.value) as (typeof STEPS)[number])}>
                  {STEPS.map((value) => <option key={value} value={value}>{value}°</option>)}
                </select>
              </label>
              <p data-spacing="true">{spacing}</p>
              <p className="muted">{SUPPORT_NOTE}</p>
              <label className="row">
                <input type="checkbox" checked={extent === "frame"} onChange={(event) => setExtent(event.target.checked ? "frame" : "supported")} />
                Show full-frame extrapolation
              </label>
              {plate?.warning ? <p className="warn">{FRAME_WARNING}</p> : null}
              <label>
                TPS λ
                <input type="number" step="0.001" min={0} value={lambda} onChange={(event) => setLambda(Number(event.target.value))} />
              </label>
              <p className="muted">Archived leave-one-out used λ = {HISTORICAL_LOO_LAMBDA}. The limb script's in-sample summary used a different count and λ = 0.001.</p>
              {report ? (
                <p>
                  In-sample RMSE {fmt(report.rmseKm, 4)} km. Leave-one-out RMSE {fmt(report.looRmseKm, 2)} km across {report.count} points.
                  {historical?.compared ? ` Match to the archived 14-point table: max |Δ| ${fmt(historical.maxAbsKm ?? 0, 6)} km.` : ` ${historical?.note ?? ""}`}
                </p>
              ) : null}
              <p className="muted">Archived 14-point leave-one-out RMSE {fmt(historicalLooRmseKm(), 2)} km. That file is kept as shipped.</p>
            </section>
          ) : null}
          {tab === "landmarks" ? (
            <section>
              <h2>Landmarks</h2>
              <label>
                Historical table
                <select value={dataset} onChange={(event) => loadDataset(event.target.value as ControlSetId)}>
                  {CONTROL_SETS.map((set) => <option key={set.id} value={set.id}>{set.file} ({set.count})</option>)}
                </select>
              </label>
              <p className="muted">{controlSet(dataset).note}</p>
              <div className="grid2">
                <button type="button" onClick={() => loadDataset(dataset)}>Reset this table</button>
                <button type="button" onClick={exportSession}>Export session</button>
              </div>
              {selectedMark ? (
                <div>
                  <h3>Selected</h3>
                  <label>Name<input value={selectedMark.name} onChange={(event) => updateSelected({ name: event.target.value })} /></label>
                  <div className="grid2">
                    <label>Longitude<input type="number" step="0.0001" value={selectedMark.lon} onChange={(event) => updateSelected({ lon: Number(event.target.value) })} /></label>
                    <label>Latitude<input type="number" step="0.0001" value={selectedMark.lat} onChange={(event) => updateSelected({ lat: Number(event.target.value) })} /></label>
                  </div>
                  <label className="row">
                    <input type="checkbox" checked={Boolean(selectedMark.withhold)} onChange={(event) => updateSelected({ withhold: event.target.checked })} />
                    Withhold from the fit
                  </label>
                  <button type="button" onClick={() => setMarks((current) => current.filter((mark) => mark.id !== selectedMark.id))}>Delete</button>
                </div>
              ) : <p className="muted">Choose move, then a brass point. Place drops a visitor landmark. Stored pixels stay in the working raster.</p>}
              {held.length ? <p>Withheld residual: {held.map((row) => `${row.name} ${fmt(row.errKm, 1)} km`).join("; ")}.</p> : null}
              <table>
                <tbody>
                  {marks.map((mark) => (
                    <tr key={mark.id} onClick={() => setSelected(mark.id)}>
                      <td>{mark.name}</td>
                      <td>{fmt(mark.lon, 3)}</td>
                      <td>{fmt(mark.lat, 3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : null}
          {tab === "optics" ? (
            <section>
              <h2>Optics</h2>
              <p className="muted">
                {optic.authority === "rectilinear-assumption"
                  ? "Rectilinear reference. No distortion is assumed. That is not a Nikon calibration."
                  : optic.authority === "experimental-demonstration"
                    ? "Experimental demonstration. These coefficients are not a calibration of ISS031-E-123071."
                    : "Visitor coefficients. Experimental. Not a historical calibration."}
                {" "}The principal point starts at the scan center. It is not the limb center. This photograph has no complete disc.
              </p>
              <div className="flm-tabs">
                {OPTICAL_FAMILIES.map((item) => (
                  <button key={item.id} type="button" data-on={optic.family === item.id} onClick={() => adopt(familyModel(item.id, FRAME.width, FRAME.height, { x: optic.brown.cx, y: optic.brown.cy }))}>
                    {item.label}
                  </button>
                ))}
              </div>
              <p>{OPTICAL_FAMILIES.find((item) => item.id === optic.family)?.detail ?? "Visitor coefficients. Not a catalog calibration."}</p>
              <div className="flm-tabs" aria-label="Layer mode">
                {(["reference", "custom", "coupled"] as const).map((mode) => (
                  <button key={mode} type="button" data-on={layer === mode} onClick={() => setLayer(mode)}>{mode[0]!.toUpperCase() + mode.slice(1)}</button>
                ))}
              </div>
              <p>{LAYER_NOTES[layer]}</p>
              {layer === "custom" ? (
                <label className="row">
                  <input type="checkbox" checked={corrected} onChange={(event) => setCorrected(event.target.checked)} />
                  Preview the experimental optic on the photograph only
                </label>
              ) : null}
              {!verdict.invertible ? <p className="warn">This map folds on the sample grid. The photograph was not rewritten, and coupled geometry was not drawn in that frame.</p> : null}
              <p>{coupled ? `Coupled display. Archived numbers stay in the observed frame. Max displacement ${fmt(verdict.maxDisplacementPx, 1)} px.` : "Observed frame. Coefficients are not baked into the landmarks."}</p>
              <div className="grid2">
                <label>Principal x<input type="number" value={optic.brown.cx} onChange={(event) => adopt(assembleModel({ family: "experimental", brown: { ...optic.brown, cx: Number(event.target.value) }, fx: optic.fx, fy: optic.fy, affine: optic.affine, width: FRAME.width, height: FRAME.height }))} /></label>
                <label>Principal y<input type="number" value={optic.brown.cy} onChange={(event) => adopt(assembleModel({ family: "experimental", brown: { ...optic.brown, cy: Number(event.target.value) }, fx: optic.fx, fy: optic.fy, affine: optic.affine, width: FRAME.width, height: FRAME.height }))} /></label>
              </div>
              <button type="button" onClick={() => { adopt(familyModel("rectilinear", FRAME.width, FRAME.height)); setCorrected(false); }}>
                Reset to rectilinear scan center
              </button>
              <label className="row">
                <input type="checkbox" checked={showCenters} onChange={(event) => setShowCenters(event.target.checked)} />
                Scan center and principal point
              </label>
              <p className="muted">Film-frame center is unknown. There is no Earth-disc center on this partial limb.</p>
              <h3>Brown–Conrady, experimental</h3>
              <div className="grid2">
                {(["k1", "k2", "k3", "p1", "p2"] as const).map((key) => (
                  <label key={key}>
                    {key}
                    <input type="number" step="0.01" value={optic.brown[key]} onChange={(event) => adopt(assembleModel({ family: "experimental", brown: { ...optic.brown, [key]: Number(event.target.value) }, fx: optic.fx, fy: optic.fy, affine: optic.affine, width: FRAME.width, height: FRAME.height }))} />
                  </label>
                ))}
              </div>
              <p className="warn">A coefficient that matches a preset is labeled as that demonstration. It is still not a Nikon calibration.</p>
            </section>
          ) : null}
          {tab === "limb" ? (
            <section>
              <h2>Partial limb</h2>
              <p>{LIMB_NORMAL_NOTE}</p>
              <p>Archived circle: center ({fmt(HISTORICAL_CIRCLE.cx, 4)}, {fmt(HISTORICAL_CIRCLE.cy, 4)}) px, radius {fmt(HISTORICAL_CIRCLE.r, 4)} px, mean residual {fmt(HISTORICAL_CIRCLE.residMeanPx, 4)} px. The detector samples behind that residual were not archived.</p>
              <p><Link to="/observatory/finger-lakes/broken-circle">Open the Broken Circle laboratory</Link></p>
              <label>
                Fit these samples
                <select value={limbKind} onChange={(event) => setLimbKind(event.target.value as LimbSample["kind"])}>
                  <option value="atmospheric-edge">Atmospheric edge candidate</option>
                  <option value="cloud-boundary">Cloud-boundary candidate</option>
                  <option value="visitor">Visitor samples</option>
                </select>
              </label>
              <label className="row">
                <input type="checkbox" checked={showLimb} onChange={(event) => setShowLimb(event.target.checked)} />
                Draw the curve and image-plane normals
              </label>
              <p className="muted">
                {pool.length} samples in this set.
                {limbFit ? ` Recomputed ${limbFit.model.mode}, mean residual ${fmt(limbFit.residMeanPx, 3)} px, RMS ${fmt(limbFit.residRmsPx, 3)} px.` : " Need six samples to fit."}
                {" "}Historical UV grid has {uvCount} records.
              </p>
              {limbFit?.model.mode === "circle" ? <p>Circle ({fmt(limbFit.model.cx, 2)}, {fmt(limbFit.model.cy, 2)}), R {fmt(limbFit.model.r, 2)} px. This is a new fit, not a claim that the archived residual was recovered.</p> : null}
              <p className="muted">Image-plane κ along the archived curve{curve[0] ? `, first sample ${curve[0].kappa.toExponential(3)} /px` : ""}. {layer === "coupled" ? "The drawn evolute is recomputed in the coupled frame and is not the archived center." : "The evolute quoted here is the center of that archived image curve."} {framesComparable(layer, "reference") ? "" : "This display is not compared with the archived residual."}</p>
              <button type="button" onClick={() => { setSamples((current) => [...current, { x: FRAME.width / 2, y: 80, kind: "visitor" }]); setLimbKind("visitor"); }}>
                Add a visitor limb sample
              </button>
            </section>
          ) : null}
          {tab === "models" ? (
            <section>
              <h2>Reserved model</h2>
              <p><Link to="/observatory/finger-lakes/vacuum">Open the vacuum observatory</Link>. Straight rays only. The geographic TPS on this page is not applied there. <Link to="/observatory/finger-lakes/residual">Open the residual chamber</Link> to compare the two maps. <Link to="/observatory/finger-lakes/atmosphere">Open the atmospheric lens</Link> for a separate gradient-index ray.</p>
              <p>{MODEL_BOUNDARY}</p>
              <ul>
                <li>Camera: {RESERVED_MODEL.camera.body}, {RESERVED_MODEL.camera.focalLengthMm} mm, distortion {RESERVED_MODEL.camera.distortion}.</li>
                <li>Window: {RESERVED_MODEL.window.port}. Wedge {RESERVED_MODEL.window.wedge}.</li>
                <li>Pose: altitude {RESERVED_MODEL.pose.altitudeKm} km, nadir {RESERVED_MODEL.pose.nadirLat} N, {Math.abs(RESERVED_MODEL.pose.nadirLon ?? 0)} W. Rotation {RESERVED_MODEL.pose.rotation}.</li>
                <li>WGS84 is the metric of the geographic map only.</li>
                <li>Terrain and lake elevation: {RESERVED_MODEL.terrain.terrain}.</li>
                <li>Vacuum ray: {RESERVED_MODEL.vacuum.status}. Atmospheric GRIN: {RESERVED_MODEL.atmosphericGrin.status}. xPRIMEray landmarks: {RESERVED_MODEL.xprimeray.status}.</li>
              </ul>
              {DEFORMATION_COLUMNS.map((column) => (
                <article key={column.id}><h3>{column.title}</h3><p>{column.body}</p></article>
              ))}
            </section>
          ) : null}
          {tab === "ledger" ? (
            <section>
              <h2>Provenance</h2>
              <p>{registration.statement}</p>
              <p>{RESEARCH_SEAL}</p>
              <p className="muted">Working raster SHA-256 {PLATE_SHA256}. EOL large JPEG SHA-256 {NASA_SHA256}.</p>
              <table>
                <tbody>
                  {EVIDENCE.map((item) => (
                    <tr key={item.id}>
                      <td>{item.label}</td>
                      <td><strong>{item.klass}</strong><div>{item.value}</div><div className="muted">{item.source}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h3>Unresolved</h3>
              <ul>{UNRESOLVED.map((item) => <li key={item}>{item}</li>)}</ul>
            </section>
          ) : null}
          {tab === "notes" ? (
            <section>
              <p className="muted">{FIELD_NOTES.kicker}</p>
              <h2>{FIELD_NOTES.title}</h2>
              <p>{FIELD_NOTES.lede}</p>
              {FIELD_NOTES.cards.map((card) => (
                <article className="fiction" key={card.title}><h3>{card.title}</h3><p>{card.body}</p></article>
              ))}
              <p className="warn">{FIELD_NOTES.disclaimer}</p>
            </section>
          ) : null}
        </aside>
      </div>
    </main>
  );
}
