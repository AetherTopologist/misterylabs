import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { fitCamera, frameOf, panBy, zoomAbout, type Camera, type Domain } from "@/lib/a17/viewport";
import { publicUrl } from "@/lib/a17/public-url";
import {
  ATMOSPHERE_BOUNDARY,
  ATMOSPHERE_CASES,
  PIXEL_UNCERTAINTY_TARGET,
  atmosphereCsv,
  atmosphereVerdict,
  convergenceSweep,
  fullDisplacement,
  heightProfile,
  lockedCameras,
  measureReversal,
  pixelSpan,
  scoreAtmosphere,
  sphereMomentum,
  wgs84Audit,
  type AtmosphereScore,
} from "@/lib/flm/atmosphere";
import { RESEARCH_SEAL } from "@/lib/flm/provenance";
import { controlSet } from "@/lib/flm/datasets";
import { historicalFrame } from "@/lib/flm/limb";
import { PLATE_URL } from "@/lib/flm/provenance";
import { catalogSpec, type CameraModelId } from "@/lib/flm/vacuum";
import "@/components/observatory/xtrinsic.css";
import "@/components/observatory/finger-lakes.css";

const FRAME = historicalFrame();

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  if (value !== 0 && Math.abs(value) < 10 ** -digits) return value.toExponential(2);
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

export function AtmosphericLens() {
  const domain = useMemo<Domain>(() => ({ minX: 0, minY: 0, maxX: FRAME.width, maxY: FRAME.height, yDown: true }), []);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const pan = useRef<{ x: number; y: number; cam: Camera } | null>(null);
  const [cameraId, setCameraId] = useState<CameraModelId>("catalog-only");
  const [atmosphereId, setAtmosphereId] = useState("reference");
  const [magnification, setMagnification] = useState(160);
  const [paintTick, setPaintTick] = useState(0);
  const [viewCamera, setViewCamera] = useState<Camera>(fitCamera());
  const [ledger, setLedger] = useState<AtmosphereScore[] | null>(null);
  const marks = useMemo(() => controlSet("control_points.csv").points.map((point) => ({ ...point })), []);
  const cameras = useMemo(() => lockedCameras(marks), [marks]);
  const camera = cameras.find((item) => item.id === cameraId) ?? cameras[0]!;
  const atmosphere = ATMOSPHERE_CASES.find((item) => item.id === atmosphereId) ?? ATMOSPHERE_CASES[1]!;
  const qualification = useMemo(() => {
    const spec = catalogSpec();
    const mark = marks.find((point) => point.name === "LikeOneida-W_A") ?? marks[0]!;
    const profile = ATMOSPHERE_CASES.find((item) => item.id === "reference")!.profile;
    const rows = convergenceSweep(mark.lon, mark.lat, spec.elevationM, spec, profile, [
      { tolM: 8, maxStepM: 5000, endpointM: 8 },
      { tolM: 1, maxStepM: 2000, endpointM: 2 },
      { tolM: 0.25, maxStepM: 500, endpointM: 0.5 },
    ]);
    return { spanPx: pixelSpan(rows), rows, reversal: measureReversal(spec, profile, mark.lon, mark.lat), audit: wgs84Audit(), momentum: sphereMomentum(), mark: mark.name };
  }, [marks]);
  const score = useMemo(() => scoreAtmosphere(marks, camera.spec, atmosphere.profile, camera.withheld, atmosphere.id, camera.id), [marks, camera, atmosphere]);
  const profiles = useMemo(() => {
    const spec = camera.spec;
    return {
      vacuum: heightProfile(spec, { kind: "vacuum" }, spec.cx, spec.cy),
      grin: heightProfile(spec, atmosphere.profile, spec.cx, spec.cy),
    };
  }, [camera, atmosphere]);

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
    const fr = frameOf(domain, cssW, cssH, viewCamera);
    const toS = (x: number, y: number) => ({ x: fr.ox + x * fr.s, y: fr.oy + y * fr.s });
    ctx.fillStyle = "#07090c";
    ctx.fillRect(0, 0, cssW, cssH);
    if (imageRef.current) {
      const a = toS(0, 0);
      const b = toS(FRAME.width, FRAME.height);
      ctx.drawImage(imageRef.current, a.x, a.y, b.x - a.x, b.y - a.y);
    }
    for (const row of score.rows) {
      if (!row.visible || !Number.isFinite(row.vacuumU)) continue;
      const from = toS(row.vacuumU, row.vacuumV);
      const to = toS(row.vacuumU + row.du * magnification, row.vacuumV + row.dv * magnification);
      ctx.strokeStyle = row.withheld ? "#9aa4b2" : "#e6c36a";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.fillStyle = "#9ecbff";
      ctx.beginPath();
      ctx.arc(from.x, from.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [domain, magnification, paintTick, score, viewCamera]);

  const path = (samples: { rangeKm: number; heightKm: number }[], width: number, height: number) => {
    if (samples.length < 2) return "";
    const maxR = Math.max(...samples.map((sample) => sample.rangeKm), 1);
    const maxH = Math.max(...samples.map((sample) => sample.heightKm), 1);
    return samples.map((sample, index) => `${index === 0 ? "M" : "L"} ${8 + (sample.rangeKm / maxR) * (width - 16)} ${height - 8 - (sample.heightKm / maxH) * (height - 16)}`).join(" ");
  };

  return (
    <main className="obs flm" data-attraction="atmospheric-lens">
      <header className="flm-bar">
        <div>
          <h1>The Atmospheric Lens</h1>
          <p>FLM-R4 — gradient-index rays, not an image warp</p>
        </div>
        <Link className="flm-return" to="/observatory/finger-lakes">Finger Lakes map</Link>
      </header>
      <div className="flm-body">
        <div className="flm-stage">
          <canvas ref={canvasRef} style={{ gridRow: "1 / -1" }} aria-label="Atmospheric displacement plate" onPointerDown={(event) => { pan.current = { x: event.clientX, y: event.clientY, cam: viewCamera }; event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={(event) => { if (!pan.current) return; setViewCamera(panBy(pan.current.cam, event.clientX - pan.current.x, event.clientY - pan.current.y)); }} onPointerUp={() => { pan.current = null; }} onWheel={(event) => { const rect = event.currentTarget.getBoundingClientRect(); setViewCamera(zoomAbout(domain, rect.width, rect.height, viewCamera, event.clientX - rect.left, event.clientY - rect.top, Math.exp(-event.deltaY * 0.001))); }} />
          <p className="flm-legend">Blue dots are the vacuum prediction. Brass arrows are the atmospheric shift, drawn at {magnification}×. Gray arrows are withheld.</p>
        </div>
        <aside className="flm-side">
          <p className="warn">{RESEARCH_SEAL}</p>
          <p className="warn">{ATMOSPHERE_BOUNDARY}</p>
          <p>{atmosphereVerdict(score)}</p>
          <p>Reference integrator on {qualification.mark}. {qualification.rows.map((row) => `${row.tolM} m tolerance, endpoint ${fmt(row.endpointM, 3)} m, ${row.iterations} shots, ${row.status}`).join("; ")}. Pixel coordinates across that sweep agree to {fmt(qualification.spanPx, 6)} px. The target is {PIXEL_UNCERTAINTY_TARGET} px. Reversal position {fmt(qualification.reversal?.positionM ?? Number.NaN, 3)} m, transverse {fmt(qualification.reversal?.transverseM ?? Number.NaN, 4)} m, image-plane {fmt(qualification.reversal?.imagePx ?? Number.NaN, 6)} px. An 80 m transverse error at this range would have been {fmt(qualification.reversal?.statedBoundPx ?? Number.NaN, 3)} px; the surface stop replaced that miss. Spherical optical angular momentum drifts by {fmt(qualification.momentum.relative, 6)} relatively and {fmt(qualification.momentum.absoluteM, 3)} m. On this WGS84 ray the same quantity changes by {fmt(qualification.reversal?.relativeDrift ?? Number.NaN, 6)} and {fmt(qualification.reversal?.absoluteDriftM ?? Number.NaN, 1)} m, because the gradient follows geodetic up ({fmt(qualification.audit.gradientUp, 6)}), not the radius vector ({fmt(qualification.audit.upVersusRadius, 6)}). WGS84 height closes to {fmt(qualification.audit.heightErrorM, 8)} m.</p>
          <p>Training RMS {fmt(score.trainRms, 1)} px. Withheld RMS {fmt(score.heldRms, 1)} px. Mean image shift {fmt(score.meanShiftPx, 3)} px, maximum {fmt(score.maxShiftPx, 3)} px. Image-plane bending {fmt(score.meanBendArcsec, 2)} arcsec. Geometric ray bending {fmt(score.meanRayBendArcsec, 1)} arcsec. Shift along the original residual {fmt(score.meanAlongPx, 3)} px.</p>
          <div className="flm-tabs" aria-label="Locked camera">
            {cameras.map((item) => (
              <button key={item.id} type="button" data-on={camera.id === item.id} onClick={() => setCameraId(item.id)}>{item.id === "catalog-only" ? "Catalog" : item.id}</button>
            ))}
          </div>
          <div className="flm-tabs" aria-label="Atmosphere">
            {ATMOSPHERE_CASES.map((item) => (
              <button key={item.id} type="button" data-on={atmosphere.id === item.id} onClick={() => setAtmosphereId(item.id)}>{item.id}</button>
            ))}
          </div>
          <label>Arrow magnification {magnification}
            <input type="range" min="20" max="200" step="20" value={magnification} onChange={(event) => setMagnification(Number(event.target.value))} />
          </label>
          <p className="muted">Center-ray height. The lower trace is geometric height above the ellipsoid. A straight vacuum ray and a refracted ray overlap at this scale; the difference is hundreds of meters, not the pixel shift.</p>
          <svg viewBox="0 0 280 90" role="img" aria-label="Ray height against range">
            <rect width="280" height="90" fill="#10141a" />
            <path d={path(profiles.vacuum.samples, 280, 90)} fill="none" stroke="#9ecbff" strokeWidth="1.4" />
            <path d={path(profiles.grin.samples, 280, 90)} fill="none" stroke="#e6c36a" strokeWidth="1.4" />
          </svg>
          <p className="muted">Withheld for every camera: {camera.withheld.join(", ")}. Catalog focal length {fmt(catalogSpec().focalPx, 1)} px is unchanged by the atmosphere. N0 {score.n0Units ?? "—"} and scale {score.scaleM ? `${score.scaleM / 1000} km` : "—"} were not fitted.</p>
          <button type="button" onClick={() => setLedger(cameras.flatMap((item) => ATMOSPHERE_CASES.filter((choice) => choice.id === "vacuum" || choice.id === "reference" || item.id === "catalog-only").map((choice) => scoreAtmosphere(marks, item.spec, choice.profile, item.withheld, choice.id, item.id))))}>Build the comparison ledger</button>
          {ledger ? (
            <>
              <table>
                <tbody>
                  {ledger.map((row) => (
                    <tr key={`${row.camera}-${row.atmosphere}`}>
                      <td>{row.camera}</td>
                      <td>{row.atmosphere}</td>
                      <td>{fmt(row.trainRms, 1)} / {fmt(row.heldRms, 1)}</td>
                      <td>{fmt(row.maxShiftPx, 3)} px</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="grid2">
                <button type="button" onClick={() => download("atmosphere-doe.json", JSON.stringify({ ...fullDisplacement(score, qualification.spanPx), sweep: qualification.rows, reversal: qualification.reversal, wgs84: qualification.audit, sphericalMomentum: qualification.momentum }, null, 2), "application/json")}>Download JSON</button>
                <button type="button" onClick={() => download("atmosphere-doe.csv", atmosphereCsv(ledger), "text/csv")}>Download CSV</button>
              </div>
            </>
          ) : null}
        </aside>
      </div>
    </main>
  );
}
