import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { noteMilestone, SAVE_KEY } from "@/interactive-atlas/npc/persist";
import { calibrationMae, freezeLinear, type Freeze } from "./calibration";
import { runSurvey, toCsv, type DoeFile } from "./doe";
import { tracePath } from "./kernel";
import { paintTransfer, plateMae } from "./paint";
import { HALF_FOV, PRESET_ORDER, PRESETS, filmCfg, type Dial } from "./presets";
import { analytic, branchPct, poleToPole, radialCap } from "./transfer";
import {
  castBow,
  castFilm,
  cutSummary,
  fieldAt,
  fieldHit,
  lessonNumbers,
  loadPlate,
  measuredHemispheres,
  nearestRay,
  paintChamber,
  paintCoverage,
  paintDetector,
  paintLesson,
  paintObserver,
  paintStrip,
  pixelAt,
  type DrawnRay,
  type Film,
  type FilmMode,
  type PlateBook,
} from "./view";
import "./flat-moon.css";

const MODES: { id: FilmMode; label: string }[] = [
  { id: "color", label: "Color" },
  { id: "polar", label: "Polar" },
  { id: "hemisphere", label: "Near / far" },
  { id: "path", label: "Path" },
  { id: "hit", label: "Hit" },
  { id: "seam", label: "Seam" },
];

function asset(path: string) {
  return `${import.meta.env.BASE_URL || "/"}${path.replace(/^\//, "")}`;
}

function cloneDial(id: string): Dial {
  return { ...PRESETS[id] };
}

export function Exhibit() {
  const [mode, setMode] = useState<"ride" | "research">("ride");
  const [distance, setDistance] = useState(4);
  const [dial, setDial] = useState<Dial>(() => cloneDial("emperor"));
  const [presetId, setPresetId] = useState("emperor");
  const [dragging, setDragging] = useState(false);
  const [unwrapping, setUnwrapping] = useState(false);
  const [plate, setPlate] = useState<PlateBook | null>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [record, setRecord] = useState<DoeFile | null>(null);
  const [recordNote, setRecordNote] = useState("Loading the laboratory record…");
  const [surveying, setSurveying] = useState(false);
  const [surveyLabel, setSurveyLabel] = useState("");
  const [filmMode, setFilmMode] = useState<FilmMode>("color");
  const [ghost, setGhost] = useState(0.35);
  const [contours, setContours] = useState(true);
  const [misses, setMisses] = useState(true);
  const [selected, setSelected] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [rho, setRho] = useState(0.5);
  const [freeze, setFreeze] = useState<Freeze | null>(null);
  const [liveMae, setLiveMae] = useState<number | null>(null);
  const [cal, setCal] = useState<number | null>(null);
  const [bow, setBow] = useState<DrawnRay[]>([]);
  const [film, setFilm] = useState<Film | null>(null);
  const [layout, setLayout] = useState(0);
  const chamberRef = useRef<HTMLCanvasElement>(null);
  const observerRef = useRef<HTMLCanvasElement>(null);
  const stripRef = useRef<HTMLCanvasElement>(null);
  const detectorRef = useRef<HTMLCanvasElement>(null);
  const coverageRef = useRef<HTMLCanvasElement>(null);
  const lessonRef = useRef<HTMLCanvasElement>(null);
  const transferRef = useRef<HTMLCanvasElement>(null);
  const dragField = useRef(false);
  const unwrapRaf = useRef(0);
  const cfg = useMemo(() => filmCfg(dial, distance, dial.maxPath, dial.step), [dial, distance]);
  const geo = analytic(distance);
  const back = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("from") === "interactive-atlas";
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  const axisymmetric = Math.abs(cfg.cx) < 1e-3 && Math.abs(cfg.cy) < 1e-3 && Math.abs(cfg.cz) < 1e-3;
  const [cut, setCut] = useState<ReturnType<typeof cutSummary> | null>(null);
  const hemi = film ? measuredHemispheres(film) : null;
  const lesson = lessonNumbers(rho);
  const extra = useMemo(() => {
    if (picked == null || !film) return null;
    const pixel = film.pixels[picked];
    if (!pixel) return null;
    const phi = filmRayPhi(film, picked);
    const path = tracePath(cfg, pixel.beta, phi);
    return { beta: pixel.beta, phi, hit: path.hit, pts: path.pts };
  }, [picked, film, cfg]);

  useEffect(() => {
    noteMilestone("flat-moon");
  }, []);

  useEffect(() => {
    const onResize = () => setLayout((n) => n + 1);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      setPhoto(img);
      setPlate(loadPlate(img));
    };
    img.src = asset("flat-moon/moon-plate.jpg");
  }, []);

  useEffect(() => {
    let dead = false;
    fetch(asset("flat-moon/doe-lunar-distance.json"))
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json() as Promise<DoeFile>;
      })
      .then((file) => {
        if (dead) return;
        setRecord(file);
        setRecordNote("Archived record. Opening this page did not run the survey.");
      })
      .catch(() => {
        if (!dead) setRecordNote("No archived record was found. Execute Order 50 to measure.");
      });
    return () => {
      dead = true;
    };
  }, []);

  useEffect(() => {
    const n = dragging ? 16 : Math.min(36, dial.res);
    const handle = window.requestAnimationFrame(() => {
      setBow(castBow(cfg, dragging ? 9 : 13));
      setFilm(castFilm(cfg, n, HALF_FOV));
      if (!dragging) setCut(cutSummary(cfg));
    });
    return () => window.cancelAnimationFrame(handle);
  }, [cfg, dial.res, dragging]);

  useEffect(() => {
    if (dragging) return;
    const handle = window.requestAnimationFrame(() => {
      setLiveMae(plateMae(cfg, photo));
      setCal(freeze ? calibrationMae(cfg, freeze) : null);
    });
    return () => window.cancelAnimationFrame(handle);
  }, [cfg, dragging, photo, freeze]);

  useEffect(() => {
    const handle = window.requestAnimationFrame(() => {
      if (chamberRef.current) paintChamber(chamberRef.current, bow, cfg, selected, plate, contours, misses, extra);
      if (observerRef.current && film) paintObserver(observerRef.current, film, plate, distance, ghost, picked);
      if (stripRef.current) paintStrip(stripRef.current, bow, plate, filmMode, selected);
      if (detectorRef.current && film) paintDetector(detectorRef.current, film, plate, filmMode);
      if (coverageRef.current && film) paintCoverage(coverageRef.current, film, plate, distance, axisymmetric, cut?.contTheta ?? geo.theta);
      if (lessonRef.current) paintLesson(lessonRef.current, rho);
      if (mode === "research" && transferRef.current && !dragging) paintTransfer(transferRef.current, cfg);
    });
    return () => window.cancelAnimationFrame(handle);
  }, [bow, film, cfg, selected, plate, contours, misses, extra, ghost, picked, filmMode, distance, axisymmetric, cut, geo.theta, rho, mode, dragging, layout]);

  useEffect(() => () => window.cancelAnimationFrame(unwrapRaf.current), []);

  function choosePreset(id: string) {
    setPresetId(id);
    setDial(cloneDial(id));
    setSelected(null);
    setPicked(null);
  }

  function unwrap() {
    window.cancelAnimationFrame(unwrapRaf.current);
    const start = dial.curvature;
    const t0 = performance.now();
    setUnwrapping(true);
    const step = (now: number) => {
      const u = Math.min(1, (now - t0) / 1700);
      const eased = 1 - (1 - u) ** 3;
      setDial((current) => ({ ...current, curvature: start * (1 - eased) }));
      if (u < 1) unwrapRaf.current = window.requestAnimationFrame(step);
      else setUnwrapping(false);
    };
    unwrapRaf.current = window.requestAnimationFrame(step);
  }

  async function execute() {
    if (surveying) return;
    setSurveying(true);
    try {
      const file = await runSurvey((done, total, label) => setSurveyLabel(`${label} (${done}/${total})`));
      setRecord(file);
      setRecordNote("Measured in the browser just now. The archived file is the copy shipped with this build.");
      noteMilestone("distance-survey");
      window.dispatchEvent(new CustomEvent("atlas-milestone", { detail: { id: "distance-survey" } }));
    } finally {
      setSurveying(false);
    }
  }

  function download(kind: "json" | "csv") {
    if (!record) return;
    const blob = new Blob([kind === "json" ? JSON.stringify(record, null, 2) : toCsv(record)], {
      type: kind === "json" ? "application/json" : "text/csv",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = kind === "json" ? "doe-lunar-distance.json" : "doe-lunar-distance.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function onChamberDown(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = chamberRef.current;
    if (!canvas) return;
    if (fieldHit(canvas, cfg, event.clientX, event.clientY)) {
      dragField.current = true;
      setDragging(true);
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    setSelected(nearestRay(canvas, bow, distance, event.clientX, event.clientY));
    setPicked(null);
  }

  function onChamberMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!dragField.current || !chamberRef.current) return;
    const next = fieldAt(chamberRef.current, distance, event.clientX, event.clientY);
    setDial((current) => ({ ...current, cx: next.cx, cz: next.cz }));
  }

  function onChamberUp() {
    dragField.current = false;
    setDragging(false);
  }

  function onObserverDown(event: PointerEvent<HTMLCanvasElement>) {
    if (!observerRef.current || !film) return;
    const index = pixelAt(observerRef.current, film, event.clientX, event.clientY);
    setPicked(index);
    setSelected(null);
  }

  const apparent = film
    ? (2 * film.pixels.reduce((m, p) => (p.kind === "miss" ? m : Math.max(m, p.beta)), 0) * 180) / Math.PI
    : null;
  const reachDeg = cut ? (cut.contTheta * 180) / Math.PI : null;

  return (
    <main className="flat-moon">
      <header className="fm-bar">
        <div>
          <p className="fm-kicker">MisterY Labs · Optical instrument</p>
          <h1>The Flat Moon</h1>
          <p className="fm-deck">What if everything you see is everything there is?</p>
        </div>
        <div className="fm-actions">
          <div className="fm-modes" role="group" aria-label="Experience">
            <button type="button" data-on={mode === "ride"} onClick={() => setMode("ride")}>Ride</button>
            <button type="button" data-on={mode === "research"} onClick={() => setMode("research")}>Research</button>
          </div>
          {back ? <a className="fm-back" href={`${base}/atlas/interactive?resume=1`}>Return to the Atlas</a> : null}
        </div>
      </header>

      <section className="fm-controls">
        <label>
          Optical curvature {Math.round(dial.curvature * 100)}%
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(dial.curvature * 100)}
            aria-label="Optical curvature"
            onPointerDown={() => setDragging(true)}
            onPointerUp={() => setDragging(false)}
            onChange={(event) => setDial((current) => ({ ...current, curvature: Number(event.target.value) / 100 }))}
          />
        </label>
        <label>
          Observer distance {distance.toFixed(1)}R
          <input
            type="range"
            min={2.8}
            max={8}
            step={0.1}
            value={distance}
            aria-label="Observer distance"
            onPointerDown={() => setDragging(true)}
            onPointerUp={() => setDragging(false)}
            onChange={(event) => setDistance(Number(event.target.value))}
          />
        </label>
        <p className="fm-fine">0% is straight propagation. 100% is this dial’s reference field, not a fraction of spacetime curvature.</p>
        <div className="fm-presets" role="group" aria-label="Optical dials">
          {PRESET_ORDER.map((id) => (
            <button key={id} type="button" data-on={presetId === id} onClick={() => choosePreset(id)}>{PRESETS[id].name}</button>
          ))}
        </div>
        <div className="fm-actions">
          <button type="button" onClick={unwrap} disabled={unwrapping}>{unwrapping ? "Unwrapping…" : "The Great Unwrapping"}</button>
          <button type="button" onClick={() => choosePreset("reach")}>Unlimited Optical Power</button>
          <button type="button" onClick={() => choosePreset(presetId)}>Reset field</button>
          <button type="button" data-on={contours} onClick={() => setContours((v) => !v)}>Contours</button>
          <button type="button" data-on={misses} onClick={() => setMisses((v) => !v)}>Misses</button>
        </div>
      </section>

      <section className="fm-panels">
        <figure className="fm-card">
          <figcaption><span>01</span> Optical transport</figcaption>
          <canvas
            ref={chamberRef}
            className="fm-chamber"
            aria-label="Observer to sphere cross section. Drag the violet center to move the field."
            onPointerDown={onChamberDown}
            onPointerMove={onChamberMove}
            onPointerUp={onChamberUp}
          />
        </figure>
        <figure className="fm-card">
          <figcaption><span>02</span> Ray-hit film</figcaption>
          <div className="fm-presets" role="group" aria-label="Film diagnostic">
            {MODES.map((item) => (
              <button key={item.id} type="button" data-on={filmMode === item.id} onClick={() => setFilmMode(item.id)}>{item.label}</button>
            ))}
          </div>
          <canvas ref={stripRef} className="fm-strip" aria-label="Equatorial detector strip" />
          <canvas ref={detectorRef} className="fm-detector" aria-label="Full detector" />
        </figure>
        <figure className="fm-card">
          <figcaption><span>03</span> What the observer sees</figcaption>
          <canvas
            ref={observerRef}
            className="fm-observer"
            aria-label="Lunar image from detector intersections"
            onPointerDown={onObserverDown}
          />
          <label>
            Reference ghost {Math.round(ghost * 100)}%
            <input type="range" min={0} max={100} value={Math.round(ghost * 100)} aria-label="Reference ghost" onChange={(event) => setGhost(Number(event.target.value) / 100)} />
          </label>
        </figure>
      </section>

      <section className="fm-metrics" aria-label="Optical reach">
        <Stat label="Sampled coverage" value={hemi ? `${branchPct(hemi.unique)}%` : "—"} />
        <Stat label="Straight-ray cap" value={`${branchPct(geo.cap)}%`} />
        <Stat label="Inferred radial cap" value={cut ? `${branchPct(radialCap(cut.contTheta))}%` : "—"} />
        <Stat label="Near / far" value={hemi ? `${branchPct(hemi.near)}% / ${branchPct(hemi.far)}%` : "—"} />
        <Stat label="Continuous reach" value={reachDeg == null ? "—" : `${reachDeg.toFixed(1)}°${poleToPole(reachDeg) ? " pole-to-pole" : ""}`} />
        <Stat label="Apparent diameter" value={apparent == null ? "—" : `${apparent.toFixed(1)}°`} />
        <Stat label="Flag" value={hemi ? (hemi.flag || cut?.flag ? "seen" : "not seen") : "—"} />
        <Stat label="Reconstruction" value={liveMae == null ? "—" : `${(liveMae * 100).toFixed(2)}%`} />
      </section>
      <p className="fm-fine">
        {cut && cut.stopped !== "straight" && cut.stopped !== "edge"
          ? `This cut stops as a ${cut.stopped}. A large polar angle is not continuous access to the far side.`
          : "The radial cap is one cut. It is not a filled map of the sphere."}
        {axisymmetric ? "" : " The field is off axis, so the gold ring of an inferred cap is withheld."}
        {cal != null ? ` Frozen-wrap error ${cal.toFixed(3)}°.` : ""}
      </p>
      <canvas ref={coverageRef} className="fm-coverage" aria-label="Measured surface coverage. Blue-gray is unseen." />

      <section className="fm-lesson">
        <h2>θ = πρ</h2>
        <canvas ref={lessonRef} className="fm-lesson-canvas" aria-label="Disk bands corresponding to latitude bands" />
        <label>
          Analytical radius ρ {rho.toFixed(2)}
          <input type="range" min={0} max={100} value={Math.round(rho * 100)} aria-label="Analytical plate radius" onChange={(event) => setRho(Number(event.target.value) / 100)} />
        </label>
        <p className="fm-fine">
          Disk area {(lesson.disk * 100).toFixed(1)}%. Spherical cap {(lesson.sphere * 100).toFixed(1)}%. θ {(lesson.theta * 180 / Math.PI).toFixed(1)}°.
          At ρ = ½ the central quarter of the plate is half the sphere. This map is not a measured ray.
        </p>
      </section>

      {mode === "research" ? (
        <section className="fm-lab">
          <h2>Laboratory record</h2>
          <div className="fm-advanced">
            <label>Amplitude {dial.A.toFixed(2)}
              <input type="range" min={0} max={4} step={0.05} value={dial.A} aria-label="Field amplitude" onChange={(event) => setDial((d) => ({ ...d, A: Number(event.target.value) }))} />
            </label>
            <label>Shell radius {dial.radius.toFixed(2)}R
              <input type="range" min={0.4} max={4} step={0.05} value={dial.radius} aria-label="Shell radius" onChange={(event) => setDial((d) => ({ ...d, radius: Number(event.target.value) }))} />
            </label>
            <label>Profile
              <select aria-label="Index profile" value={dial.profile} onChange={(event) => setDial((d) => ({ ...d, profile: event.target.value as Dial["profile"] }))}>
                <option value="smooth">smooth</option>
                <option value="gaussian">gaussian</option>
              </select>
            </label>
          </div>
          <p>{recordNote}</p>
          {surveying ? <p className="fm-progress">{surveyLabel}</p> : null}
          <div className="fm-actions">
            <button type="button" onClick={execute} disabled={surveying}>{surveying ? "Measuring…" : "Execute Order 50"}</button>
            <button type="button" onClick={() => setFreeze(freezeLinear(distance))} disabled={surveying}>Freeze linear wrap</button>
            <button type="button" onClick={() => download("json")} disabled={!record}>Download JSON</button>
            <button type="button" onClick={() => download("csv")} disabled={!record}>Download CSV</button>
            <a href={asset("flat-moon/doe-lunar-distance.json")}>Archived JSON</a>
            <a href={asset("flat-moon/doe-lunar-distance.csv")}>Archived CSV</a>
          </div>
          <canvas ref={transferRef} className="fm-transfer" aria-label="Polar angle against ray angle" />
          {record ? (
            <div className="fm-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>R</th><th>Dial</th><th>Band</th><th>Analytic</th><th>Sampled</th><th>Radial</th><th>θ</th><th>Apparent Ø</th><th>Deviation</th><th>Flag</th><th>Stop</th><th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {record.rows.map((row) => (
                    <tr key={`${row.distance}-${row.label}-${row.tolerance ?? "x"}`}>
                      <td>{row.distance}</td>
                      <td>{row.label}</td>
                      <td>{row.tolerance == null ? "—" : `${row.tolerance * 100}%`}</td>
                      <td>{branchPct(row.analyticCap)}%</td>
                      <td>{row.sampledUnique == null ? "—" : `${branchPct(row.sampledUnique)}%`}</td>
                      <td>{branchPct(row.radialCap)}%</td>
                      <td>{row.continuousDeg.toFixed(2)}°{poleToPole(row.continuousDeg) ? " pole-to-pole" : ""}</td>
                      <td>{row.apparentDiameterDeg.toFixed(2)}°</td>
                      <td>{(row.deviation * 100).toFixed(3)}%</td>
                      <td>{row.flag ? "seen" : "not seen"}</td>
                      <td>{row.stopped}</td>
                      <td>{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <p className="fm-fine">
            Acceptance still requires a continuous cap that beats the straight ray by more than 0.002, an apparent diameter inside the band, and no jump or fold. The Great Unwrapping does not write the survey milestone. Plate {asset("flat-moon/moon-plate.jpg").split("/").pop()} is the wrapped disk already in this build.
          </p>
        </section>
      ) : (
        <p className="fm-fine">The LARP is the invitation. The mathematics is the ride. Research keeps the archived survey.</p>
      )}
      <p className="fm-quiet" data-save={SAVE_KEY}>
        Fictional parody inspired by the ZPE community. Not Hal Puthoff, and not his words or footage.
      </p>
    </main>
  );
}

function filmRayPhi(film: Film, index: number) {
  const n = film.n;
  const j = Math.floor(index / n);
  const i = index % n;
  const sy = 1 - ((j + 0.5) / n) * 2;
  const sx = ((i + 0.5) / n) * 2 - 1;
  const tanH = Math.tan(HALF_FOV);
  return Math.atan2(sx * tanH, sy * tanH);
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <span>{label}</span>
      {value}
    </p>
  );
}
