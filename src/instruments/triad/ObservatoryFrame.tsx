import { useEffect, useState, type ComponentType } from "react";
import { Link, useLocation } from "react-router-dom";
import { EmbedContext } from "./experience/embed";
import Observatory from "./experience/Observatory";
import { engine } from "./sim/engine";
import { experimentRun } from "./sim/experimentRun";
import { useTriad } from "./sim/store";
import { useBureau } from "./sim/bureau";
import { setDisplayFocus } from "./ui/displayFocus";
import { ExpandDock, RideDock } from "./ui/RideDock";
import { Header, Inspector, Overlay, PlotDock } from "./ui/Instrument";
import { ExperimentDeck, RangeInset, TriadNotes } from "./ui/Experiments";
import { FieldBureau } from "./ui/FieldBureau";
import { getSheetView, look, setSheetView, useSheetView, type InstrumentSheet } from "./ui/sheetView";
import "./triad.css";
import "./experience/observatory.css";

/**
 * Page clock. Same fixed step as the sandbox reference:
 * sim dt = 1/60 s, at most 5 substeps per frame, telemetry publish every 0.1 s.
 * Wall-clock time is not the integrator step.
 */
function useSim() {
  const publish = useTriad((s) => s.publish);
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let pub = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (engine.params.running) {
        acc += dt * engine.params.timeScale;
        const h = 1 / 60;
        let n = 0;
        while (acc >= h && n < 5) {
          experimentRun.beforeStep();
          if (!engine.params.running) {
            acc = 0;
            break;
          }
          engine.step(h);
          experimentRun.afterStep();
          acc -= h;
          n++;
        }
      }
      pub += dt;
      if (pub >= 0.1) {
        pub = 0;
        publish();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    publish();
    return () => cancelAnimationFrame(raf);
  }, [publish]);
}

const SHEETS: { id: InstrumentSheet; label: string }[] = [
  { id: "journey", label: "Journey" },
  { id: "formation", label: "Formation" },
  { id: "fields", label: "Fields" },
  { id: "material", label: "Material" },
  { id: "metric", label: "Metric" },
  { id: "laboratory", label: "Laboratory" },
];

export default function ObservatoryFrame() {
  useSim();
  const location = useLocation();
  const view = useSheetView();
  const bore = useTriad((s) => s.params.vacuumBore);
  const patch = useTriad((s) => s.patch);
  const perp = useBureau((s) => s.view?.perp);
  const orbit = useBureau((s) => s.view?.slice);
  const [View, setView] = useState<ComponentType | null>(null);

  useEffect(() => {
    let dead = false;
    void import("./ui/Viewport").then((mod) => {
      if (!dead) setView(() => mod.Viewport);
    });
    return () => {
      dead = true;
    };
  }, []);

  useEffect(() => {
    if (location.pathname.includes("/observatory/triad/bureau")) setSheetView({ sheet: "laboratory" });
  }, [location.pathname]);

  useEffect(() => {
    const waters = location.pathname.includes("/journey/waters");
    const scene = new URLSearchParams(location.search).get("scene");
    if (waters) setSheetView({ metric: scene === "natario" ? "natario" : "alcubierre" });
    else if (getSheetView().sheet !== "metric") setSheetView({ metric: "off" });
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (view.sheet === "fields") setDisplayFocus("field");
    else if (view.sheet === "formation") setDisplayFocus("sources");
    else if (view.sheet === "material") setDisplayFocus("aircraft");
    else setDisplayFocus("balanced");
  }, [view.sheet]);

  return (
    <div className="triad-root" data-triad="instrument" data-p2-frame data-p2-sheet={view.sheet}>
      <Link className="triad-exit" to="/atlas">
        Atlas
      </Link>
      <main className="app-shell">
        <Header />
        <div className="stage is-observatory">
          <RideDock />
          <div className="viewport-frame" data-viewport-frame>
            {View ? <View /> : <div className="grid h-full place-items-center kicker">Opening range frame</div>}
            <Overlay />
            <RangeInset />
            <ExpandDock />
          </div>
          <aside className="sheet-dock" data-p2-sheet-dock>
            <nav className="sheet-tabs" aria-label="Instrument sheets">
              {SHEETS.map((s) => (
                <button key={s.id} type="button" data-p2-tab={s.id} aria-pressed={view.sheet === s.id} onClick={() => setSheetView({ sheet: s.id })}>
                  {s.label}
                </button>
              ))}
            </nav>
            {view.sheet === "journey" ? (
              <EmbedContext.Provider value={true}>
                <Observatory />
              </EmbedContext.Provider>
            ) : null}
            {view.sheet === "formation" ? <FormationSheet /> : null}
            {view.sheet === "fields" ? <FieldsSheet hasOrbit={!!orbit} hasPerp={!!perp} slice={view.slice} /> : null}
            {view.sheet === "material" ? <MaterialSheet /> : null}
            {view.sheet === "metric" ? (
              <MetricSheet metric={view.metric} bore={bore} onBore={() => patch({ vacuumBore: !bore })} onMetric={(metric) => setSheetView({ metric })} />
            ) : null}
            {view.sheet === "laboratory" ? <LaboratorySheet /> : null}
          </aside>
        </div>
      </main>
    </div>
  );
}

function CameraRow() {
  return (
    <div className="sheet-row" data-p2-cameras>
      <button type="button" onClick={() => look("transverse")}>
        Transverse
      </button>
      <button type="button" onClick={() => look("top")}>
        Top
      </button>
      <button type="button" onClick={() => look("side")}>
        Side
      </button>
      <button type="button" onClick={() => look("nose")}>
        Nose
      </button>
    </div>
  );
}

function FormationSheet() {
  return (
    <section data-p2-formation>
      <p className="kicker">Source geometry · body axes +x right, +y up, +z nose</p>
      <h2>The aircraft stays in frame</h2>
      <p>The brass line is the nose-to-tail axis of the schematic airframe. The blue ring is the transverse orbital plane of the source ring. Neither line is a field sample.</p>
      <p data-p2-axis>Cameras move the viewpoint only. They do not rotate a field texture into a new cross-section.</p>
      <CameraRow />
    </section>
  );
}

function FieldsSheet({ hasOrbit, hasPerp, slice }: { hasOrbit: boolean; hasPerp: boolean; slice: "orbit" | "perp" }) {
  return (
    <section data-p2-fields>
      <p className="kicker">Electromagnetic sample · already computed, or absent</p>
      <h2>One plane at a time</h2>
      <p>The live survey can store an orbital-plane sample and, when it was actually integrated, a perpendicular sample. This sheet shows one of those grids. It does not turn the other grid on its side and call that a new solve.</p>
      <div className="sheet-row">
        <button type="button" data-p2-slice="orbit" aria-pressed={slice === "orbit"} onClick={() => setSheetView({ slice: "orbit" })}>
          Orbital plane {hasOrbit ? "· stored" : "· not stored"}
        </button>
        <button type="button" data-p2-slice="perp" aria-pressed={slice === "perp"} onClick={() => setSheetView({ slice: "perp" })}>
          Perpendicular {hasPerp ? "· stored" : "· not computed"}
        </button>
      </div>
      {!hasOrbit && slice === "orbit" ? <p>No orbital field grid is stored yet. Opening this sheet does not start a solve.</p> : null}
      {slice === "perp" && !hasPerp ? (
        <p data-p2-missing-perp>A perpendicular sample is not in the current survey. A longitudinal side slice and a longitudinal top-down field slice are not adapters on this aircraft. The side and top cameras show the airframe only.</p>
      ) : null}
      <CameraRow />
    </section>
  );
}

function MaterialSheet() {
  return (
    <section data-p2-material>
      <p className="kicker">Material response · not this mesh</p>
      <h2>No bubble on the airframe</h2>
      <p>The finite-region solve is a prescribed sphere or shape in a plane wave. Its cells are effective elements, not molecules, and they are not painted onto this aircraft. Nothing here shows plasma, ionization, or a material shell.</p>
      <p>Open Journey, chapter III, or the Laboratory sheet for the sealed plates and the cards. Those plates stay in their own coordinates.</p>
    </section>
  );
}

function MetricSheet({
  metric,
  bore,
  onBore,
  onMetric,
}: {
  metric: "off" | "alcubierre" | "natario";
  bore: boolean;
  onBore: () => void;
  onMetric: (m: "off" | "alcubierre" | "natario") => void;
}) {
  return (
    <section data-p2-metric={metric}>
      <p className="kicker">Independent laboratory · separate clock</p>
      <h2>Parting the Waters, on the same aircraft</h2>
      <p>The sketch uses its own clock. It is not the carrier phase and it is not produced by the orbs. No vacuum-energy density is claimed.</p>
      <div className="sheet-row">
        <button type="button" data-p2-metric-btn="alcubierre" aria-pressed={metric === "alcubierre"} onClick={() => onMetric("alcubierre")}>
          Alcubierre pinch
        </button>
        <button type="button" data-p2-metric-btn="natario" aria-pressed={metric === "natario"} onClick={() => onMetric("natario")}>
          Natário slide
        </button>
        <button type="button" data-p2-metric-btn="off" aria-pressed={metric === "off"} onClick={() => onMetric("off")}>
          Sketch off
        </button>
      </div>
      <button type="button" data-p2-bore aria-pressed={bore} onClick={onBore}>
        Vacuum bore graphic {bore ? "on" : "off"}
      </button>
      <p>The bore is the existing hypothesis drawing: a swept cylinder and a short lead, only while this toggle is on. E/Es does not arm it. The nose-to-tail axis stays the brass line. The transverse orbital plane stays the blue ring.</p>
      <CameraRow />
    </section>
  );
}

function LaboratorySheet() {
  return (
    <div data-p1-bureau-shell data-p2-laboratory>
      <div className="experiment-stack">
        <details className="triad-about">
          <summary>Experiment record</summary>
          <ExperimentDeck />
        </details>
        <details className="triad-about">
          <summary>Field topology · magnetic structure, not the Null A/B run</summary>
          <FieldBureau />
        </details>
        <TriadNotes />
      </div>
      <PlotDock />
      <Inspector />
    </div>
  );
}
