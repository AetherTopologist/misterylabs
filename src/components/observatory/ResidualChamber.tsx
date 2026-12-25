import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { paintFabric } from "@/lib/a17/fabric";
import { fitCamera, frameOf, panBy, zoomAbout, type Camera, type Domain } from "@/lib/a17/viewport";
import { publicUrl } from "@/lib/a17/public-url";
import { controlSet } from "@/lib/flm/datasets";
import { historicalFrame } from "@/lib/flm/limb";
import { buildFingerPlate, OPENING } from "@/lib/flm/plate";
import { PLATE_URL } from "@/lib/flm/provenance";
import {
  GRIN_RESERVED,
  RESIDUAL_BOUNDARY,
  modelResidualFields,
  residualCsv,
  residualJson,
} from "@/lib/flm/residual";
import { doeBundle, ledgerCsv, projectLonLat, type CameraModelId, type ModelComparison } from "@/lib/flm/vacuum";
import "@/components/observatory/xtrinsic.css";
import "@/components/observatory/finger-lakes.css";

type Experiment = "observed" | "vacuum" | "residual" | "vectors" | "magnitude" | "compare";

const FRAME = historicalFrame();
const EXPERIMENTS: { id: Experiment; label: string }[] = [
  { id: "observed", label: "Observed" },
  { id: "vacuum", label: "Vacuum" },
  { id: "residual", label: "Residual" },
  { id: "vectors", label: "Vectors" },
  { id: "magnitude", label: "Magnitude" },
  { id: "compare", label: "Side by side" },
];

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}

function download(name: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function axes(ctx: CanvasRenderingContext2D, x: number, y: number, deg: number, major: number, minor: number, color: string) {
  const a = (deg * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - ux * major, y - uy * major);
  ctx.lineTo(x + ux * major, y + uy * major);
  ctx.moveTo(x + uy * minor, y - ux * minor);
  ctx.lineTo(x - uy * minor, y + ux * minor);
  ctx.stroke();
}

export function ResidualChamber() {
  const domain = useMemo<Domain>(() => ({ minX: 0, minY: 0, maxX: FRAME.width, maxY: FRAME.height, yDown: true }), []);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const fabricRef = useRef<HTMLCanvasElement | null>(null);
  const pan = useRef<{ x: number; y: number; cam: Camera } | null>(null);
  const [experiment, setExperiment] = useState<Experiment>("residual");
  const [magnification, setMagnification] = useState(1);
  const [modelId, setModelId] = useState<CameraModelId>("catalog-only");
  const [camera, setCamera] = useState<Camera>(fitCamera());
  const [paintTick, setPaintTick] = useState(0);
  const [ledger, setLedger] = useState<{ west: ModelComparison[]; east: ModelComparison[] } | null>(null);
  const marks = useMemo(() => controlSet("control_points.csv").points.map((point) => ({ ...point })), []);
  const models = useMemo(() => modelResidualFields(marks, 0.5), [marks]);
  const field = models.find((item) => item.id === modelId) ?? models[0]!;
  const summary = field.summary;
  const plate = useMemo(() => (experiment === "observed" || experiment === "compare" ? buildFingerPlate(marks) : null), [experiment, marks]);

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
    const split = experiment === "compare";
    const panes = split ? [0, 1] : [0];
    panes.forEach((pane) => {
      const width = split ? cssW / 2 : cssW;
      const fr = frameOf(domain, width, cssH, camera);
      const origin = pane * width;
      const toS = (x: number, y: number) => ({ x: origin + fr.ox + x * fr.s, y: fr.oy + y * fr.s });
      ctx.fillStyle = "#07090c";
      ctx.fillRect(origin, 0, width, cssH);
      if (imageRef.current) {
        const a = toS(0, 0);
        const b = toS(FRAME.width, FRAME.height);
        ctx.drawImage(imageRef.current, a.x, a.y, b.x - a.x, b.y - a.y);
      }
      const showObserved = experiment === "observed" || (split && pane === 0);
      if (showObserved && fabricRef.current) {
        ctx.save();
        ctx.globalAlpha = OPENING.fabricOpacity;
        const a = toS(0, 0);
        const b = toS(FRAME.width, FRAME.height);
        ctx.drawImage(fabricRef.current, a.x, a.y, b.x - a.x, b.y - a.y);
        ctx.restore();
      }
      const accepted = field.samples.filter((sample) => sample.supported && !sample.refused);
      const glyph = (sample: ResidualSample, kind: "observed" | "vacuum" | "residual") => {
        const q = toS(sample.x, sample.y);
        const anisotropy = kind === "observed" ? sample.observedAnisotropy : kind === "vacuum" ? sample.vacuumAnisotropy : sample.anisotropy;
        const deg = kind === "observed" ? sample.observedImageDeg : kind === "vacuum" ? sample.vacuumImageDeg : sample.imageDeg;
        const major = Math.min(18, 7 * magnification);
        const minor = Math.max(1.5, major / Math.max(anisotropy, 1));
        const color = kind === "residual" ? "#e6c36a" : kind === "vacuum" ? "#9ecbff" : "#d1242f";
        axes(ctx, q.x, q.y, deg, major, minor, color);
      };
      if (showObserved) accepted.forEach((sample) => glyph(sample, "observed"));
      if (experiment === "vacuum") accepted.forEach((sample) => glyph(sample, "vacuum"));
      if (experiment === "residual" || (split && pane === 1)) accepted.forEach((sample) => glyph(sample, "residual"));
      if (experiment === "magnitude") {
        for (const sample of accepted) {
          const q = toS(sample.x, sample.y);
          const stretch = Math.min(1, Math.abs(Math.log(Math.max(sample.stretchMajor, 1e-6))) / 1.5);
          ctx.fillStyle = `rgba(${Math.round(80 + 150 * stretch)}, ${Math.round(180 - 80 * stretch)}, 90, 0.9)`;
          ctx.beginPath();
          ctx.arc(q.x, q.y, 3 + 5 * stretch * magnification, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (experiment === "vectors") {
        const spec = field.report.spec;
        for (const mark of marks) {
          const predicted = projectLonLat(mark.lon, mark.lat, spec.elevationM, spec);
          const observed = toS(mark.x, mark.y);
          if (predicted.visible) {
            const guess = toS(predicted.u, predicted.v);
            ctx.strokeStyle = "#d1242f";
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(guess.x, guess.y);
            ctx.lineTo(observed.x, observed.y);
            ctx.stroke();
            ctx.fillStyle = "#9ecbff";
            ctx.beginPath();
            ctx.arc(guess.x, guess.y, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#e6e1d6";
          ctx.beginPath();
          ctx.arc(observed.x, observed.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
    if (split) {
      ctx.strokeStyle = "rgba(230,225,214,0.4)";
      ctx.beginPath();
      ctx.moveTo(cssW / 2, 0);
      ctx.lineTo(cssW / 2, cssH);
      ctx.stroke();
    }
  }, [camera, domain, experiment, field, magnification, marks, paintTick, plate]);

  const legend = experiment === "observed"
    ? "Observed TPS, inside the landmark hull. Glyph size matches the Finger Lakes opening, times the magnification."
    : experiment === "vacuum"
      ? "Vacuum-camera principal axes at the same geographic samples. Not a TPS glyph."
      : experiment === "vectors"
        ? "Observed landmark pixels. The ledger holds the predicted residual of each one."
        : experiment === "magnitude"
          ? "Dot size follows how far the major residual stretch is from 1. Magnification is display only."
          : experiment === "compare"
            ? "Left: observed deformation. Right: residual deformation. Same samples, same magnification."
            : "Residual principal axes. Magnification changes the drawing, not the stretch.";

  return (
    <main className="obs flm" data-attraction="residual-chamber">
      <header className="flm-bar">
        <div>
          <h1>The Residual Chamber</h1>
          <p>FLM-R3 — observed map against the vacuum prediction</p>
        </div>
        <Link className="flm-return" to="/observatory/finger-lakes">Finger Lakes map</Link>
      </header>
      <div className="flm-body">
        <div className="flm-stage">
          <canvas ref={canvasRef} style={{ gridRow: "1 / -1" }} aria-label="Residual deformation plate" onPointerDown={(event) => { pan.current = { x: event.clientX, y: event.clientY, cam: camera }; event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={(event) => { if (!pan.current) return; setCamera(panBy(pan.current.cam, event.clientX - pan.current.x, event.clientY - pan.current.y)); }} onPointerUp={() => { pan.current = null; }} onWheel={(event) => { const rect = event.currentTarget.getBoundingClientRect(); setCamera(zoomAbout(domain, rect.width, rect.height, camera, event.clientX - rect.left, event.clientY - rect.top, Math.exp(-event.deltaY * 0.001))); }} />
          <p className="flm-legend">{legend}</p>
        </div>
        <aside className="flm-side">
          <p className="warn">{RESIDUAL_BOUNDARY}</p>
          <p className="muted">{GRIN_RESERVED}</p>
          <div className="flm-tabs" role="tablist">
            {EXPERIMENTS.map((item) => (
              <button key={item.id} type="button" role="tab" data-on={experiment === item.id} aria-selected={experiment === item.id} onClick={() => setExperiment(item.id)}>{item.label}</button>
            ))}
          </div>
          <label>Glyph magnification {fmt(magnification, 2)}
            <input type="range" min="0.5" max="3" step="0.25" value={magnification} onChange={(event) => setMagnification(Number(event.target.value))} />
          </label>
          <p>Supported {summary.supported}. Accepted {summary.accepted}. Refused inside the hull {summary.refused}. Reversals {summary.reversals}. Median major stretch {fmt(summary.medianStretch, 3)}. Signed det(F) {fmt(summary.medianSignedDet, 3)}. Absolute area {fmt(summary.medianAbsoluteArea, 3)}. Anisotropy {fmt(summary.medianAnisotropy, 3)}.</p>
          <p className="muted">Glyphs follow the left singular vector, in the image. The right singular vector is east-north and is not the drawn axis. Signed det is not the absolute area.</p>
          <p className="muted">{field.role === "catalog" ? "Catalog residuals. No camera parameter was solved." : `Optimized ${field.id} residuals. This is not the catalog field.`} The withheld landmarks are {field.withheld.join(", ")} for every model. Training RMS {fmt(field.report.fitted.rms, 1)} px, withheld RMS {fmt(field.report.withheld.rms, 1)} px. {field.report.status}{field.report.degenerate ? ", degenerate" : ""}.</p>
          <div className="flm-tabs" role="tablist" aria-label="Camera model">
            {models.map((item) => (
              <button key={item.id} type="button" data-on={field.id === item.id} onClick={() => setModelId(item.id)}>{item.role === "catalog" ? "Catalog" : item.id}</button>
            ))}
          </div>
          <button type="button" onClick={() => setLedger(doeBundle(marks, 8))}>Build the comparison ledger</button>
          {ledger ? (
            <>
              <table>
                <tbody>
                  {ledger.west.map((row) => (
                    <tr key={row.id}>
                      <td>{row.id}</td>
                      <td>{row.report.status}{row.report.degenerate ? ", degenerate" : ""}</td>
                      <td>{fmt(row.report.fitted.rms, 1)} / {fmt(row.report.withheld.rms, 1)} px</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="grid2">
                <button type="button" onClick={() => download("residual-field.json", residualJson(models), "application/json")}>Download JSON</button>
                <button type="button" onClick={() => download("residual-field.csv", residualCsv(field), "text/csv")}>Download CSV</button>
              </div>
              <p className="muted">The CSV is this residual field. The western model residuals are in {ledgerCsv(ledger.west).split("\n").length - 1} rows and are not written back onto the landmarks.</p>
            </>
          ) : null}
        </aside>
      </div>
    </main>
  );
}
