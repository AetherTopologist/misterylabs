import { useContext, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { experimentById, isStale, type ExperimentDescriptor, type ExperimentRequest, type ExperimentResult, type ParamMeta } from "../presentation";
import { EmbedContext } from "./embed";
import { CHAPTERS, DEPTHS, WINGS, chapterById, sceneById, type Depth, type Scene } from "./model";
import { FailedGates, MustLabels, ProgressRow, ResultView, TierChip } from "./Readout";
import { loadSealed } from "./sealed";
import { CraftStage, EmptyStage, MetricStage } from "./Stage";
import { useLiveRun } from "./useRun";
import "./observatory.css";

const EXPLORER_KEYS: Record<string, string[]> = {
  boundary: ["grid"],
  "finite-region": ["epsLoss", "x", "nAcross"],
  "molecular-choir": ["epsLoss", "x", "nAcross"],
  "living-continuum-a": ["hours"],
};

function GapQuote() {
  return (
    <figure className="p1-gap" data-p1-gap>
      <blockquote>
        <p>
          At the sealed reference point v<sub>s</sub> = 0.01c, R = 50 m, σ = 1 m⁻¹, the prescribed geometry asks for about 3.01×10³⁷ J/m³ of Eulerian energy density. A classical field at the Schwinger limit holds about 7.71×10²⁴ J/m³. The ratio is about 3.9×10¹². At 1 MV/m it is about 6.8×10³⁶.
        </p>
        <p>
          The required density in that Eulerian frame is negative. Classical electromagnetic stress-energy does not go negative. Phase, arrangement, and amplitude do not close a sign gap. An electromagnetic-only accounting is also an incomplete source.
        </p>
      </blockquote>
      <figcaption>Quoted from research/triad/cc-seal-r1/metric/outputs/gap-scales.md §3. Not recomputed here.</figcaption>
    </figure>
  );
}

function ParamFields({ meta, values, onChange }: { meta: ParamMeta[]; values: Record<string, number | string>; onChange: (key: string, value: number | string) => void }) {
  if (!meta.length) return null;
  return (
    <div className="p1-params">
      {meta.map((p) =>
        p.kind === "number" ? (
          <label key={p.key}>
            <span>
              {p.label} <em>{values[p.key] ?? p.default} {p.unit}</em>
            </span>
            <input
              type="range"
              min={p.min}
              max={p.max}
              step={p.step}
              value={Number(values[p.key] ?? p.default)}
              onChange={(e) => onChange(p.key, Number(e.target.value))}
            />
            {p.note ? <small>{p.note}</small> : null}
          </label>
        ) : (
          <label key={p.key}>
            <span>{p.label}</span>
            <select value={String(values[p.key] ?? p.default)} onChange={(e) => onChange(p.key, e.target.value)}>
              {p.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            {p.note ? <small>{p.note}</small> : null}
          </label>
        ),
      )}
    </div>
  );
}

function RunPanel({ desc, depth, scene }: { desc: ExperimentDescriptor; depth: Depth; scene: Scene }) {
  const live = useLiveRun();
  const [presetId, setPresetId] = useState(desc.presets[0]?.id ?? "");
  const [extra, setExtra] = useState<Record<string, number | string>>({});
  const runnable = desc.run === "async" || desc.run === "sync";
  const showRefusalButton = desc.run === "none" && depth !== "visitor";
  const keys = depth === "engineer" ? desc.params.map((p) => p.key) : depth === "explorer" ? EXPLORER_KEYS[desc.id] ?? [] : [];
  const meta = desc.params.filter((p) => keys.includes(p.key));
  const current: ExperimentRequest = { experimentId: desc.id, presetId: presetId || undefined, params: extra };
  const stale = live.result ? isStale(live.result, current) : false;

  if (depth === "visitor" || desc.run === "bureau-only") return null;

  return (
    <div className="p1-run">
      {desc.presets.length > 1 ? (
        <label>
          <span>Preset</span>
          <select value={presetId} onChange={(e) => setPresetId(e.target.value)} data-p1-preset>
            {desc.presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <ParamFields meta={meta} values={extra} onChange={(key, value) => setExtra((prev) => ({ ...prev, [key]: value }))} />
      {runnable || showRefusalButton ? (
        <button type="button" className="p1-primary" data-p1-run disabled={live.busy} onClick={() => live.start(current)}>
          {desc.run === "none" ? "Read the refusal" : "Run this preset once"}
        </button>
      ) : null}
      {live.busy ? <ProgressRow progress={live.progress} onCancel={live.cancel} /> : null}
      {live.result ? <ResultView result={live.result} descriptor={desc} plate={scene.plate} mode={scene.mode} depth={depth} stale={stale} /> : null}
      {desc.id === "finite-region" || desc.id === "living-continuum-a" || desc.id === "molecular-choir" ? (
        <p className="p1-whisper">The refused 100 MHz formation is not on this page. A run uses only the registry ranges.</p>
      ) : null}
    </div>
  );
}

function Wings({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  return (
    <div className="p1-wings" data-p1-wings>
      <div className="p1-wings-head">
        <p className="p1-kicker">Research wing</p>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      <ul>
        {WINGS.map((w) => (
          <li key={w.id}>
            <button
              type="button"
              onClick={() => {
                if (w.id === "continuum") navigate("/observatory/triad/journey/formation");
                else if (w.id === "waters") navigate("/observatory/triad/journey/waters");
                else if (w.id === "hard-problem") navigate("/observatory/triad/journey/gap");
                else if (w.id === "schwinger") navigate("/observatory/triad/bureau?return=%2Fobservatory%2Ftriad");
                else navigate(`/observatory/triad/wings/${w.id}`);
                onClose();
              }}
            >
              <strong>{w.title}</strong>
              <em>{w.status}</em>
              <span>{w.blurb}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function WingPage({ id }: { id: string }) {
  const wing = WINGS.find((w) => w.id === id);
  const temporal = experimentById("temporal-crystal");
  return (
    <article className="p1-wing-page" data-p1-wing={id}>
      <p className="p1-kicker">{wing?.status ?? "Wing"}</p>
      <h1>{wing?.title ?? "Unknown room"}</h1>
      <p>{wing?.blurb}</p>
      {id === "temporal" && temporal ? (
        <>
          <TierChip tier={temporal.tier} />
          <MustLabels lines={temporal.mustLabel} />
          <p>{temporal.summary}</p>
        </>
      ) : null}
      {id === "captive-star" || id === "wobbelwerk" ? <p className="p1-soon">Coming soon. Nothing in this room is evidence of a device or of a secret program.</p> : null}
      <Link to="/observatory/triad/journey/formation">Return to the formation</Link>
    </article>
  );
}

export default function Observatory() {
  const location = useLocation();
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const [wingsOpen, setWingsOpen] = useState(false);
  const [sealed, setSealed] = useState<ExperimentResult | null>(null);
  const [sealError, setSealError] = useState<string | null>(null);

  const tail = location.pathname.replace(/^.*\/observatory\/triad\/?/, "");
  const bits = tail.split("/").filter(Boolean);
  const depthParam = sp.get("depth");
  let depth: Depth = DEPTHS.includes(depthParam as Depth) ? (depthParam as Depth) : "visitor";
  if (bits[0] === "explore") depth = "explorer";
  if (bits[0] === "engineer") depth = "engineer";

  let chapterId = bits[0] === "journey" ? bits[1] : bits[0] === "gap" ? "gap" : "formation";
  if ((bits[0] === "explore" || bits[0] === "engineer") && bits[1]) {
    const host = CHAPTERS.find((c) => c.scenes.some((s) => s.experimentId === bits[1] || s.id === bits[1]));
    if (host) chapterId = host.id;
  }
  const chapter = chapterById(CHAPTERS.some((c) => c.id === chapterId) ? chapterId : "formation");
  const scene = sceneById(chapter, sp.get("scene"));
  const wingId = bits[0] === "wings" ? bits[1] || "index" : null;
  const atDoor = bits.length === 0;

  const go = (nextChapter: string, nextScene: string, nextDepth: Depth = depth) => {
    const q = new URLSearchParams();
    q.set("depth", nextDepth);
    q.set("scene", nextScene);
    navigate(`/observatory/triad/journey/${nextChapter}?${q.toString()}`);
  };

  useEffect(() => {
    if (!scene.sealed || wingId || atDoor) {
      setSealed(null);
      return;
    }
    let dead = false;
    setSealError(null);
    void loadSealed(scene.sealed)
      .then((r) => {
        if (!dead) setSealed(r);
      })
      .catch((err: unknown) => {
        if (!dead) setSealError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      dead = true;
    };
  }, [scene.sealed, scene.id, wingId, atDoor]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      const index = chapter.scenes.findIndex((s) => s.id === scene.id);
      if (e.key === "ArrowRight" && index >= 0 && index < chapter.scenes.length - 1) go(chapter.id, chapter.scenes[index + 1].id);
      if (e.key === "ArrowLeft" && index > 0) go(chapter.id, chapter.scenes[index - 1].id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chapter.id, scene.id, depth]);

  const setDepth = (next: Depth) => {
    if (next === "bureau") {
      const ret = encodeURIComponent(`${location.pathname}${location.search}`);
      navigate(`/observatory/triad/bureau?return=${ret}`);
      return;
    }
    if (atDoor || wingId) {
      go("formation", "sources", next);
      return;
    }
    const q = new URLSearchParams(sp);
    q.set("depth", next);
    setSp(q, { replace: true });
  };

  const desc = scene.experimentId ? experimentById(scene.experimentId) : undefined;
  const finite = experimentById("finite-region");
  const embedded = useContext(EmbedContext);
  const bureauHref = `/observatory/triad/bureau?return=${encodeURIComponent(`${location.pathname}${location.search}`)}`;
  const frozen = chapter.id === "waters" || chapter.id === "gap";

  return (
    <div className={embedded ? "p1 is-embedded" : "p1"} data-p1-root data-p1-depth={depth} data-p1-chapter={atDoor ? "door" : chapter.id} data-p1-scene={atDoor ? "door" : scene.id}>
      <header className="p1-top">
        <div>
          <p className="p1-kicker">Mister Y Labs · Research observatory</p>
          <p className="p1-wordmark">Parting the Continuum</p>
        </div>
        <div className="p1-top-actions">
          <Link to="/atlas">Atlas</Link>
          <button type="button" onClick={() => setWingsOpen(true)} data-p1-open-wings>
            Wings
          </button>
        </div>
      </header>

      <nav className="p1-depths" aria-label="Depth">
        {DEPTHS.map((d) => (
          <button key={d} type="button" data-p1-depth-btn={d} aria-pressed={depth === d} onClick={() => setDepth(d)}>
            {d}
          </button>
        ))}
      </nav>

      <nav className="p1-chapters" aria-label="Chapters">
        {CHAPTERS.map((c) => (
          <button key={c.id} type="button" data-p1-chapter-btn={c.id} aria-pressed={!atDoor && c.id === chapter.id} onClick={() => go(c.id, c.scenes[0].id)}>
            <em>{c.roman}</em> {c.title}
          </button>
        ))}
      </nav>

      {wingsOpen ? <Wings onClose={() => setWingsOpen(false)} /> : null}

      {wingId && wingId !== "index" ? (
        <WingPage id={wingId} />
      ) : atDoor ? (
        <section className="p1-door">
          <p className="p1-kicker">A research hypothesis</p>
          <h1>Could distributed sources shape the region around a vehicle?</h1>
          <p className="p1-lead">Not a demonstrated technology. Five rooms, one question at a time. The laboratory underneath is unchanged.</p>
          <button type="button" className="p1-primary" data-p1-enter onClick={() => go("formation", "sources", "visitor")}>
            Enter the formation
          </button>
          <CraftStage mode="craft" frozen={false} />
        </section>
      ) : (
        <main className="p1-main">
          <p className="p1-kicker">
            Chapter {chapter.roman} · {scene.kicker}
          </p>
          <h1>{scene.title}</h1>
          <p className="p1-question">{scene.question}</p>

          <div className="p1-layout">
            <div>
              <p className="p1-domain" data-p1-domain={scene.domain} data-p1-state={scene.state}>
                {scene.domain} · {scene.state}
              </p>
              {scene.mode === "metric" && scene.metric ? (
                <MetricStage kind={scene.metric} frozenEm={frozen} />
              ) : scene.mode === "empty" ? (
                <EmptyStage text="Unavailable. Nothing is animated here, because motion and optics are not implemented." />
              ) : scene.mode === "field" || scene.mode === "cells" || scene.mode === "thermal" ? (
                sealed ? null : <EmptyStage text={sealError || "Opening the sealed example…"} />
              ) : (
                <CraftStage mode={scene.mode} frozen={frozen} />
              )}
              {sealed && desc ? (
                <div data-p1-sealed={scene.sealed ?? ""}>
                  <p className="p1-whisper">Archived sealed example. Not a live solve. Point clouds in the archive are truncated; the truncation is in the label.</p>
                  <ResultView result={sealed} descriptor={desc} plate={scene.plate} mode={scene.mode} depth={depth} stale={false} />
                </div>
              ) : null}
              {sealError ? <p className="p1-refusal">{sealError}</p> : null}
            </div>
            <div className="p1-copy">
              <p>{scene.visitor}</p>
              {depth !== "visitor" ? <p>{scene.more}</p> : null}
              {desc ? <TierChip tier={desc.tier} /> : null}
              {desc && !sealed ? <MustLabels lines={desc.mustLabel} /> : null}
              {desc && !sealed ? <FailedGates lines={desc.failedGates} /> : null}
              {scene.id === "triangle" && finite ? (
                <div data-p1-lattice-fail>
                  <p className="p1-whisper">A different record, from the finite-region force tests. Not the vacuum survey.</p>
                  <FailedGates lines={finite.failedGates.filter((g) => /120°|C3/.test(g))} />
                </div>
              ) : null}
              {chapter.id === "gap" ? <GapQuote /> : null}
              {chapter.id === "continuum" ? (
                <button type="button" data-p1-holdout onClick={() => go("continuum", "holdout")}>
                  The holdout that failed
                </button>
              ) : null}
              {desc ? <RunPanel key={scene.id} desc={desc} depth={depth} scene={scene} /> : null}
              <Link className="p1-bureau-link" to={bureauHref} data-p1-bureau={scene.access === "bureau" ? "direct" : "laboratory"}>
                {scene.access === "bureau" ? "Open this in the Bureau" : "The full laboratory"}
              </Link>
              {depth === "engineer" && desc ? <p className="p1-whisper">{desc.summary}</p> : null}
            </div>
          </div>

          <nav className="p1-scenes" aria-label="Scenes">
            {chapter.scenes.map((s) => (
              <button key={s.id} type="button" data-p1-scene-btn={s.id} aria-pressed={s.id === scene.id} onClick={() => go(chapter.id, s.id)}>
                {s.title}
              </button>
            ))}
          </nav>
        </main>
      )}
      <p className="p1-foot">Changing depth keeps this room. The Bureau does not rewrite a result, and a picture does not promote a tier.</p>
    </div>
  );
}
