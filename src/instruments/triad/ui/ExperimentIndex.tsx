import { FLAGSHIP_INDEX, RESEARCH_WINGS } from "../sim/domains";
import { useBureau } from "../sim/bureau";

/**
 * CC-R2-C4 experiment index for Parting the Continuum. Navigation only: opening a stage toggles its existing card.
 * The order is for understanding; it implies no causal coupling between domains.
 */
function open(card: "medium" | "immersed" | "boundary" | "finiteRegion") {
  const api = useBureau.getState();
  if (card === "boundary") api.setBoundary({ on: true });
  else {
    api.setSettings({ [card]: true });
    if (card !== "finiteRegion") api.recompute();
  }
  requestAnimationFrame(() => document.querySelector(`[data-bureau="${card === "finiteRegion" ? "finite-region" : card}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
}

export function ExperimentIndex() {
  return (
    <details className="bureau-index" data-experiment-index>
      <summary>Parting the Continuum · experiment index</summary>
      <p className="bureau-note">
        Source geometry → phase organization → interference → constitutive response → boundaries → finite regions → energy and momentum transfer → material evolution. Each stage is a separate computation with its own model domain. Moving from one stage to the next does not mean one causes the next.
      </p>
      <ol className="index-list">
        {FLAGSHIP_INDEX.map((s) => (
          <li key={s.stage} data-stage={s.stage} data-status={s.status}>
            <div className="index-head">
              <strong>{s.name}</strong> <span className="index-status">{s.status.toUpperCase()}</span> <span className="index-domain">{s.domain.join(" · ")}</span>
              {s.opens ? (
                <button className="btn btn-small" data-index-open={s.opens} onClick={() => open(s.opens!)}>
                  Open
                </button>
              ) : null}
            </div>
            <dl>
              <dt>Experiment</dt>
              <dd>{s.experiment}</dd>
              <dt>Inputs</dt>
              <dd>{s.inputs}</dd>
              <dt>Outputs</dt>
              <dd>{s.outputs}</dd>
              <dt>Limitations</dt>
              <dd>{s.limitations}</dd>
            </dl>
          </li>
        ))}
      </ol>
      <p className="immersed-title">Independent research wings (not stages, not coupled)</p>
      <ul className="index-list">
        {RESEARCH_WINGS.map((w) => (
          <li key={w.name}>
            <strong>{w.name}</strong> <span className="index-status">{w.status.toUpperCase()}</span> <span className="index-domain">{w.domain}</span> — {w.note}
          </li>
        ))}
      </ul>
    </details>
  );
}
