import { useEffect, useMemo, useRef, useState } from "react";
import { noteMilestone } from "@/interactive-atlas/npc/persist";
import { calibrationMae, freezeLinear, type Freeze } from "./calibration";
import { runSurvey, toCsv, type DoeFile } from "./doe";
import { paintFrame, paintTransfer, plateMae } from "./paint";
import { HALF_FOV, PRESET_ORDER, PRESETS, filmCfg } from "./presets";
import { analytic, branchPct, poleToPole } from "./transfer";
import "./flat-moon.css";

function asset(path: string) {
  return `${import.meta.env.BASE_URL || "/"}${path.replace(/^\//, "")}`;
}

export function Exhibit() {
  const [distance, setDistance] = useState(4);
  const [dialId, setDialId] = useState("conventional");
  const [dragging, setDragging] = useState(false);
  const [plate, setPlate] = useState<HTMLImageElement | null>(null);
  const [record, setRecord] = useState<DoeFile | null>(null);
  const [recordNote, setRecordNote] = useState("Loading the laboratory record…");
  const [surveying, setSurveying] = useState(false);
  const [surveyLabel, setSurveyLabel] = useState("");
  const [liveMae, setLiveMae] = useState<number | null>(null);
  const [cal, setCal] = useState<number | null>(null);
  const [freeze, setFreeze] = useState<Freeze | null>(null);
  const frameRef = useRef<HTMLCanvasElement>(null);
  const transferRef = useRef<HTMLCanvasElement>(null);
  const dial = PRESETS[dialId] ?? PRESETS.conventional;
  const cfg = useMemo(() => filmCfg(dial, distance, dial.maxPath, dial.step), [dial, distance]);
  const geo = analytic(distance);
  const back = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("from") === "interactive-atlas";
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");

  useEffect(() => {
    noteMilestone("flat-moon");
  }, []);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setPlate(img);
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
    const frame = frameRef.current;
    if (!frame) return;
    const handle = window.requestAnimationFrame(() => {
      paintFrame(frame, cfg, HALF_FOV, dragging ? Math.min(24, dial.res) : dial.res, plate);
      if (transferRef.current && !dragging) paintTransfer(transferRef.current, cfg);
      if (!dragging) {
        setLiveMae(plateMae(cfg, plate));
        setCal(freeze ? calibrationMae(cfg, freeze) : null);
      }
    });
    return () => window.cancelAnimationFrame(handle);
  }, [cfg, dial.res, dragging, plate, freeze]);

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

  return (
    <main className="flat-moon">
      <header className="fm-bar">
        <div>
          <p className="fm-kicker">MisterY Labs · Optical survey</p>
          <h1>The Flat Moon</h1>
        </div>
        {back ? <a className="fm-back" href={`${base}/atlas/interactive?resume=1`}>Return to the Atlas</a> : null}
      </header>
      <p className="fm-lead">
        What if everything you see is everything there is? A toy sphere of radius 1 wears one full-disk photograph
        wrapped from the near pole to the far pole. The observer does not walk around it. 221R is a numerical stand-in
        for a mean Earth–Moon distance in lunar radii. It is not a claim about the Moon.
      </p>
      <section className="fm-stage">
        <canvas ref={frameRef} aria-label="Flat Moon frame, 36 degree half-angle" />
        <div className="fm-readout">
          <p>Distance {distance.toFixed(1)}R · fixed half-FOV 36°</p>
          <p>Straight cap {(geo.cap * 100).toFixed(2)}% · limb diameter {geo.limbDeg.toFixed(2)}° · tangent θ {geo.thetaDeg.toFixed(2)}°</p>
          <p>Live plate MAE {liveMae == null ? "not measured" : `${(liveMae * 100).toFixed(2)}%`} · frozen-wrap θ MAE {cal == null ? "not frozen" : `${cal.toFixed(3)}°`}</p>
          <p className="fm-fine">Plate MAE is this frame only. It is not the archived survey and not proof of a landscape.</p>
        </div>
      </section>
      <section className="fm-controls">
        <label>
          Observer distance {distance.toFixed(1)}R
          <input
            type="range"
            min={2.8}
            max={8}
            step={0.1}
            value={distance}
            onPointerDown={() => setDragging(true)}
            onPointerUp={() => setDragging(false)}
            onChange={(event) => setDistance(Number(event.target.value))}
          />
        </label>
        <div className="fm-presets" role="group" aria-label="Optical dials">
          {PRESET_ORDER.map((id) => (
            <button key={id} type="button" data-on={dialId === id} onClick={() => setDialId(id)}>{PRESETS[id].name}</button>
          ))}
        </div>
        <div className="fm-actions">
          <button type="button" onClick={() => setDialId("reach")}>Unlimited Optical Power</button>
          <button type="button" onClick={() => setFreeze(freezeLinear(distance))} disabled={surveying}>Freeze linear wrap</button>
          <button type="button" onClick={execute} disabled={surveying}>{surveying ? "Measuring…" : "Execute Order 50"}</button>
        </div>
        <p className="fm-fine">The LARP is the invitation. The experiment is the substance. Unlimited Optical Power only selects the Maximum Reach dial.</p>
        <p className="fm-fine">
          {dial.name}: curvature {dial.curvature}, {dial.profile}, A {dial.A}, r {dial.radius}, center ({dial.cx}, {dial.cy}, {dial.cz}), step {dial.step}, max path {dial.maxPath}R, film {dial.res}px.
        </p>
      </section>
      <section className="fm-split">
        <div>
          <h2>Transfer</h2>
          <canvas ref={transferRef} aria-label="Polar angle against ray angle" />
          <p className="fm-fine">Gold is this dial along +y. Dust is the straight ray.</p>
        </div>
        <figure className="fm-larp">
          <img src={asset("flat-moon/halpatine-emblem.jpg")} alt="Fictional emblem of Emperor Halpatine. Not a photograph of a person." />
          <figcaption>
            Emperor Halpatine, keeper of the hidden hemisphere. Fictional parody inspired by the ZPE community. Not Hal Puthoff, and not his words or footage.
          </figcaption>
        </figure>
      </section>
      <section className="fm-lab">
        <h2>Laboratory record</h2>
        <p>{recordNote}</p>
        {surveying ? <p className="fm-progress">{surveyLabel}</p> : null}
        <div className="fm-exports">
          <button type="button" onClick={() => download("json")} disabled={!record}>Download JSON</button>
          <button type="button" onClick={() => download("csv")} disabled={!record}>Download CSV</button>
          <a href={asset("flat-moon/doe-lunar-distance.json")}>Archived JSON</a>
          <a href={asset("flat-moon/doe-lunar-distance.csv")}>Archived CSV</a>
        </div>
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
          Acceptance requires the continuous radial cap to beat the straight cap by more than 0.002, the apparent diameter to stay inside the band, and no jump or fold. A rejected band stays on the straight numbers. A thin annulus is not a new hemisphere. Pole-to-pole is claimed only at or above 179.95°.
        </p>
      </section>
    </main>
  );
}
