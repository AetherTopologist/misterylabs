import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { paintFabric } from "@/lib/a17/fabric";
import { ellipsePoint } from "@/lib/a17/tissot";
import { fitCamera, frameOf, panBy, zoomAbout, type Camera, type Domain } from "@/lib/a17/viewport";
import { publicUrl } from "@/lib/a17/public-url";
import { controlSet } from "@/lib/flm/datasets";
import { historicalFrame } from "@/lib/flm/limb";
import { buildFingerPlate, deformationGlyph, OPENING } from "@/lib/flm/plate";
import { PLATE_URL } from "@/lib/flm/provenance";
import {
  PARAMETER_CLASS,
  REGISTRATION_NOTE,
  SCORE_NOTE,
  VACUUM_BOUNDARY,
  calibrateVacuum,
  catalogSpec,
  doeBundle,
  ledgerCsv,
  ledgerJson,
  predictLandmarks,
  projectLonLat,
  projectionJacobian,
  scoreSplit,
  type CalibrationReport,
  type Landmark,
  type ModelComparison,
  type VacuumSpec,
} from "@/lib/flm/vacuum";
import "@/components/observatory/xtrinsic.css";
import "@/components/observatory/finger-lakes.css";

type View = "tps" | "vacuum" | "residuals";

const FRAME = historicalFrame();
const VIEWS: { id: View; label: string }[] = [
  { id: "tps", label: "Observed TPS" },
  { id: "vacuum", label: "Vacuum prediction" },
  { id: "residuals", label: "Observed − predicted" },
];

function fmt(value: number, digits = 1): string {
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

function lineRuns(spec: VacuumSpec, axis: "lon" | "lat", value: number): { u: number; v: number }[][] {
  const runs: { u: number; v: number }[][] = [[]];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lon = axis === "lat" ? -86 + t * 16 : value;
    const lat = axis === "lon" ? 40 + t * 7 : value;
    const projected = projectLonLat(lon, lat, spec.elevationM, spec);
    const run = runs[runs.length - 1]!;
    if (!projected.visible) {
      if (run.length) runs.push([]);
      continue;
    }
    run.push({ u: projected.u, v: projected.v });
  }
  return runs.filter((run) => run.length > 1);
}

export function VacuumObservatory() {
  const domain = useMemo<Domain>(() => ({ minX: 0, minY: 0, maxX: FRAME.width, maxY: FRAME.height, yDown: true }), []);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const fabricRef = useRef<HTMLCanvasElement | null>(null);
  const pan = useRef<{ x: number; y: number; cam: Camera } | null>(null);
  const [view, setView] = useState<View>("vacuum");
  const [spec, setSpec] = useState<VacuumSpec>(catalogSpec);
  const [held, setHeld] = useState<string[]>([]);
  const [report, setReport] = useState<CalibrationReport | null>(null);
  const [ledger, setLedger] = useState<{ west: ModelComparison[]; east: ModelComparison[] } | null>(null);
  const [camera, setCamera] = useState<Camera>(fitCamera());
  const [paintTick, setPaintTick] = useState(0);

  const marks = useMemo<Landmark[]>(
    () => controlSet("control_points.csv").points.map((point) => ({ ...point, withhold: held.includes(point.name) })),
    [held],
  );
  const predicted = useMemo(() => predictLandmarks(marks, spec), [marks, spec]);
  const scored = useMemo(() => scoreSplit(marks, spec), [marks, spec]);
  const plate = useMemo(() => (view === "tps" ? buildFingerPlate(marks.map((mark) => ({ ...mark, withhold: mark.withhold }))) : null), [marks, view]);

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
    const fr = frameOf(domain, cssW, cssH, camera);
    const toS = (x: number, y: number) => ({ x: fr.ox + x * fr.s, y: fr.oy + y * fr.s });
    ctx.fillStyle = "#07090c";
    ctx.fillRect(0, 0, cssW, cssH);
    if (imageRef.current) {
      const a = toS(0, 0);
      const b = toS(FRAME.width, FRAME.height);
      ctx.drawImage(imageRef.current, a.x, a.y, b.x - a.x, b.y - a.y);
    }
    if (view === "tps" && fabricRef.current && plate) {
      ctx.save();
      ctx.globalAlpha = OPENING.fabricOpacity;
      const a = toS(0, 0);
      const b = toS(FRAME.width, FRAME.height);
      ctx.drawImage(fabricRef.current, a.x, a.y, b.x - a.x, b.y - a.y);
      ctx.restore();
      for (const sample of plate.tissot.samples) {
        const drawn = deformationGlyph(sample, Math.max(fr.s, 1e-6), cssW);
        ctx.strokeStyle = drawn.stroke.color;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) {
          const offset = ellipsePoint(sample, drawn.gain, (2 * Math.PI * i) / 24);
          const q = toS(sample.x + offset.x, sample.y + offset.y);
          if (i === 0) ctx.moveTo(q.x, q.y);
          else ctx.lineTo(q.x, q.y);
        }
        ctx.stroke();
      }
    }
    if (view === "vacuum") {
      ctx.strokeStyle = "rgba(158,203,255,0.85)";
      ctx.lineWidth = 1.1;
      for (const lon of [-85, -83, -81, -79, -77, -75]) {
        for (const run of lineRuns(spec, "lon", lon)) {
          ctx.beginPath();
          run.forEach((point, index) => {
            const q = toS(point.u, point.v);
            if (index === 0) ctx.moveTo(q.x, q.y);
            else ctx.lineTo(q.x, q.y);
          });
          ctx.stroke();
        }
      }
      for (const lat of [41, 42, 43, 44, 45]) {
        for (const run of lineRuns(spec, "lat", lat)) {
          ctx.beginPath();
          run.forEach((point, index) => {
            const q = toS(point.u, point.v);
            if (index === 0) ctx.moveTo(q.x, q.y);
            else ctx.lineTo(q.x, q.y);
          });
          ctx.stroke();
        }
      }
    }
    for (const row of predicted) {
      if (!row.visible) continue;
      const observed = toS(row.observedX, row.observedY);
      const guess = toS(row.predictedU, row.predictedV);
      if (view === "residuals") {
        ctx.strokeStyle = row.withheld ? "#8e98a3" : "#d1242f";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(guess.x, guess.y);
        ctx.lineTo(observed.x, observed.y);
        ctx.stroke();
      }
      if (view === "vacuum") {
        const source = marks.find((mark) => mark.name === row.name);
        if (source) {
          const jacobian = projectionJacobian(source, spec, ["yawDeg"]);
          ctx.strokeStyle = "rgba(196,164,106,0.9)";
          for (const step of jacobian.geographic) {
            const end = toS(row.predictedU + step.du * 0.15, row.predictedV + step.dv * 0.15);
            ctx.beginPath();
            ctx.moveTo(guess.x, guess.y);
            ctx.lineTo(end.x, end.y);
            ctx.stroke();
          }
        }
      }
      ctx.fillStyle = row.withheld ? "#8e98a3" : view === "vacuum" ? "#9ecbff" : "#c4a46a";
      ctx.beginPath();
      ctx.arc(view === "tps" ? observed.x : guess.x, view === "tps" ? observed.y : guess.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
      if (view !== "tps") {
        ctx.fillStyle = "#e6e1d6";
        ctx.beginPath();
        ctx.arc(observed.x, observed.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [camera, domain, marks, paintTick, plate, predicted, spec, view]);

  function edit(patch: Partial<VacuumSpec>) {
    setSpec((current) => ({ ...current, ...patch }));
    setReport(null);
  }

  function fit() {
    const result = calibrateVacuum(marks, spec);
    setReport(result);
    setSpec(result.spec);
  }

  return (
    <main className="obs flm" data-attraction="vacuum-observatory">
      <header className="flm-bar">
        <div>
          <h1>The Vacuum Observatory</h1>
          <p>FLM-R2 — straight rays, no atmospheric index</p>
        </div>
        <Link className="flm-return" to="/observatory/finger-lakes">Finger Lakes map</Link>
      </header>
      <div className="flm-body">
        <div className="flm-stage">
          <canvas
            ref={canvasRef}
            style={{ gridRow: "1 / -1" }}
            aria-label="Vacuum observatory plate"
            onPointerDown={(event) => {
              pan.current = { x: event.clientX, y: event.clientY, cam: camera };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!pan.current) return;
              setCamera(panBy(pan.current.cam, event.clientX - pan.current.x, event.clientY - pan.current.y));
            }}
            onPointerUp={() => { pan.current = null; }}
            onWheel={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              setCamera(zoomAbout(domain, rect.width, rect.height, camera, event.clientX - rect.left, event.clientY - rect.top, Math.exp(-event.deltaY * 0.001)));
            }}
          />
          <p className="flm-legend">
            {view === "tps"
              ? "Observed TPS deformation of the landmark table. It is not subtracted from the vacuum residuals."
              : view === "vacuum"
                ? "Blue curves are the vacuum perspective of a geographic grid. Brass ticks are predicted longitude and latitude steps, not TPS glyphs."
                : "Arrows run from the vacuum prediction to the observed pixel. Gray arrows are withheld."}
          </p>
        </div>
        <aside className="flm-side">
          <p className="warn">{VACUUM_BOUNDARY}</p>
          <p className="muted">{REGISTRATION_NOTE}</p>
          <div className="flm-tabs" role="tablist">
            {VIEWS.map((item) => (
              <button key={item.id} type="button" role="tab" data-on={view === item.id} aria-selected={view === item.id} onClick={() => setView(item.id)}>{item.label}</button>
            ))}
          </div>
          <p>{SCORE_NOTE} Training RMS {fmt(scored.training.stats.rms)} px, median {fmt(scored.training.stats.median)}, max {fmt(scored.training.stats.max)} across {scored.training.stats.count}, invalid {scored.training.invalid}. Withheld RMS {fmt(scored.held.stats.rms)} px, median {fmt(scored.held.stats.median)}, max {fmt(scored.held.stats.max)} across {scored.held.stats.count}, invalid {scored.held.invalid}.</p>
          <div className="grid2">
            <label>Yaw deg <span className="muted">{PARAMETER_CLASS.yawDeg}</span><input type="number" step="0.1" value={spec.yawDeg} onChange={(event) => edit({ yawDeg: Number(event.target.value) })} /></label>
            <label>Pitch deg <span className="muted">{PARAMETER_CLASS.pitchDeg}</span><input type="number" step="0.1" value={spec.pitchDeg} onChange={(event) => edit({ pitchDeg: Number(event.target.value) })} /></label>
            <label>Roll deg <span className="muted">{PARAMETER_CLASS.rollDeg}</span><input type="number" step="0.1" value={spec.rollDeg} onChange={(event) => edit({ rollDeg: Number(event.target.value) })} /></label>
            <label>Focal px <span className="muted">{PARAMETER_CLASS.focalPx}</span><input type="number" step="10" value={spec.focalPx} onChange={(event) => edit({ focalPx: Number(event.target.value) })} /></label>
            <label>Principal x <span className="muted">{PARAMETER_CLASS.cx}</span><input type="number" value={spec.cx} onChange={(event) => edit({ cx: Number(event.target.value) })} /></label>
            <label>Principal y <span className="muted">{PARAMETER_CLASS.cy}</span><input type="number" value={spec.cy} onChange={(event) => edit({ cy: Number(event.target.value) })} /></label>
            <label>k1 <span className="muted">{PARAMETER_CLASS.k1}</span><input type="number" step="0.01" value={spec.k1} onChange={(event) => edit({ k1: Number(event.target.value) })} /></label>
            <label>Landmark elevation m <span className="muted">{PARAMETER_CLASS.elevationM}</span><input type="number" value={spec.elevationM} onChange={(event) => edit({ elevationM: Number(event.target.value) })} /></label>
          </div>
          <p className="muted">Catalog altitude {fmt(spec.altitudeM / 1000, 0)} km is the spacecraft height, not the distance to Earth's center and not a range to a lake. Nadir {spec.nadirLatDeg} N, {Math.abs(spec.nadirLonDeg)} W. Photo center {spec.aimLatDeg} N, {Math.abs(spec.aimLonDeg)} W. Datum {spec.datum}.</p>
          <div className="grid2">
            <button type="button" onClick={() => edit({ datum: spec.datum === "wgs84" ? "sphere" : "wgs84" })}>{spec.datum === "wgs84" ? "Compare on a sphere" : "Return to WGS84"}</button>
            <button type="button" onClick={() => { setSpec(catalogSpec()); setReport(null); }}>Catalog pose</button>
          </div>
          <button type="button" onClick={fit}>Fit yaw, pitch, roll, and focal length</button>
          {report ? <p>{report.status}. {report.note} Condition {fmt(report.condition, 0)}. Bounds {report.bounds.map((item) => `${item.name} [${fmt(item.lo, 0)}, ${fmt(item.hi, 0)}]${item.atBound ? " at bound" : ""}`).join("; ") || "none"}. Fit RMS {fmt(report.fitted.rms)} px, median {fmt(report.fitted.median)}, max {fmt(report.fitted.max)} on {report.requestedTraining}. Withheld RMS {fmt(report.withheld.rms)} px, median {fmt(report.withheld.median)}, max {fmt(report.withheld.max)} on {report.requestedWithheld}. Invalid training {report.invalidTraining}.</p> : <p className="muted">The catalog pose has not been adjusted. The numbers above are the current prediction, not a solved calibration.</p>}
          <button type="button" onClick={() => setLedger(doeBundle(controlSet("control_points.csv").points))}>Compare catalog, pose, focal, and extended models</button>
          {ledger ? (
            <>
              <p className="muted">Western withheld group: EerieB, LakeEerie-NW_A, HuronB, HuronC. The eastern group is the same four models with Oneida and OntarioC held out. Historical pixels are not rewritten.</p>
              <table>
                <tbody>
                  {ledger.west.map((row) => (
                    <tr key={row.id}>
                      <td>{row.id}</td>
                      <td>{row.report.status}{row.report.degenerate ? ", degenerate" : ""}</td>
                      <td>train {fmt(row.report.fitted.rms)} / held {fmt(row.report.withheld.rms)} px</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="grid2">
                <button type="button" onClick={() => download("vacuum-doe.json", JSON.stringify({ west: JSON.parse(ledgerJson(ledger.west)), east: JSON.parse(ledgerJson(ledger.east)) }, null, 2), "application/json")}>Download JSON</button>
                <button type="button" onClick={() => download("vacuum-doe.csv", ledgerCsv(ledger.west), "text/csv")}>Download CSV</button>
              </div>
            </>
          ) : null}
          <button type="button" onClick={() => setHeld(marks.slice(-4).map((mark) => mark.name))}>Withhold the last four</button>
          <table>
            <tbody>
              {predicted.map((row) => (
                <tr key={row.name} onClick={() => setHeld((current) => current.includes(row.name) ? current.filter((name) => name !== row.name) : [...current, row.name])}>
                  <td>{row.withheld ? "held" : "fit"}</td>
                  <td>{row.name}</td>
                  <td>{row.residualPx === null ? row.reason : `${fmt(row.residualPx)} px`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </aside>
      </div>
    </main>
  );
}
