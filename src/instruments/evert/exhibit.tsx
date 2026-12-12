import { EPISTEMIC, type EpistemicId } from "./epistemic";
import { EVERT } from "./identity";
import { FOUNDATIONS, FOUNDATION_SECTIONS } from "./foundations";
import { REFERENCES } from "./references";
import { ROADMAP } from "./roadmap";
import { STAGES } from "./stages";
import { SEAL_COPY } from "./synopsis";
import { OPTICAL_REACH, sampleReport } from "./toy-metric";
import "./evert.css";

function asset(path: string) {
  return `${import.meta.env.BASE_URL || "/"}${path.replace(/^\//, "")}`;
}

function format(value: number, digits = 4) {
  return value.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function Exhibit() {
  const back = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("from") === "interactive-atlas";
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  const toy = sampleReport();

  return (
    <main className="evert">
      <header className="ev-bar">
        <div>
          <p className="ev-kicker">{SEAL_COPY.kicker}</p>
          <h1>{EVERT.name}</h1>
          <p className="ev-title">{EVERT.title}</p>
        </div>
        {back ? (
          <a className="ev-back" href={`${base}/atlas/interactive?resume=1`}>
            Return to the Atlas
          </a>
        ) : (
          <a className="ev-back" href={`${base}/atlas/interactive`}>
            Atlas
          </a>
        )}
      </header>

      <p className="ev-status" role="status">
        COMING SOON · SEALED · There is no ride in this release.
      </p>
      <p className="ev-motto">{EVERT.motto}</p>
      <p className="ev-lead">
        {EVERT.department}. The Conformal Gate stands in the cenotaph, west of the nave, and the threshold stays shut.
        {` ${EVERT.inscription}`}
      </p>

      <figure className="ev-plate">
        <img
          src={asset("evert/jedi-penrose-poster.webp")}
          alt="Promotional plate for the fictional Jedi Penrose, guardian of a sealed attraction. Not a photograph of Roger Penrose."
        />
        <figcaption>
          Signage for the sealed gate. Fictional parody inspired by Roger Penrose’s scientific work. Not his portrait, words, or endorsement.
        </figcaption>
      </figure>

      {SEAL_COPY.paragraphs.map((paragraph) => (
        <p key={paragraph} className="ev-lead">
          {paragraph}
        </p>
      ))}

      <section className="ev-layers" aria-label="Epistemic layers">
        {(Object.keys(EPISTEMIC) as EpistemicId[]).map((id) => (
          <p key={id} data-layer={id}>
            <strong>{EPISTEMIC[id].label}</strong>
            {EPISTEMIC[id].summary}
          </p>
        ))}
      </section>

      {FOUNDATION_SECTIONS.map((section) => {
        const claims = FOUNDATIONS.filter((claim) => claim.section === section);
        return (
          <section key={section} className="ev-section">
            <h2>
              {section}. {claims[0]?.sectionTitle}
            </h2>
            {claims.map((claim) => (
              <article key={claim.id}>
                <p className="ev-badge" data-layer={claim.epistemic}>
                  {EPISTEMIC[claim.epistemic].label}
                </p>
                <p>{claim.text}</p>
              </article>
            ))}
          </section>
        );
      })}

      <section className="ev-section">
        <h2>Future rooms</h2>
        <p className="ev-fine">Defined, not built. Nothing in this list can be entered.</p>
        <ol className="ev-stages">
          {STAGES.map((stage) => (
            <li key={stage.index}>
              <span>Stage {stage.index}</span>
              <strong>{stage.name}</strong>
              <em>Not built</em>
              <p>{stage.summary}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="ev-section">
        <h2>Toy metric, not a world</h2>
        <p>
          A later bench may study ds̃² = Ω²(r)(−c²dt² + dr² + r²dω²), with Ω smooth, positive, and equal to 1 outside a
          chosen boundary. R0 only evaluates the two integrals that ask whether proper radius and volume can part company
          with the boundary. No ray is traced. No stress-energy is inferred.
        </p>
        <dl className="ev-numbers">
          <div>
            <dt>Boundary areal radius</dt>
            <dd>{format(toy.boundaryArealRadius)}</dd>
          </div>
          <div>
            <dt>Proper radial distance L</dt>
            <dd>{format(toy.properRadialDistance)}</dd>
          </div>
          <div>
            <dt>Interior volume V</dt>
            <dd>{format(toy.interiorVolume)}</dd>
          </div>
          <div>
            <dt>Euclidean volume of the same coordinate ball</dt>
            <dd>{format(toy.euclideanVolume)}</dd>
          </div>
        </dl>
        <p className="ev-fine">
          Worked example with a compact bump inside a unit boundary. Planetary model: no. Ride: no. Curvature, massive
          particles, stress-energy, and energy conditions: not evaluated. Null curves are recorded as “the same
          unparameterized curves as the background,” and they are not drawn.
        </p>
        <p className="ev-fine">{OPTICAL_REACH.intent}</p>
      </section>

      <section className="ev-section">
        <h2>Roadmap</h2>
        <ul className="ev-road">
          {ROADMAP.map((item) => (
            <li key={item.id}>
              <span>{item.when === "R0" ? "This release" : "Later"}</span>
              <strong>{item.title}</strong>
              <p>{item.note}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="ev-section">
        <h2>References</h2>
        <ul className="ev-refs">
          {REFERENCES.map((item) => (
            <li key={item.id}>
              <p>{item.citation}</p>
              <p className="ev-fine">{item.use}</p>
              <p className="ev-fine">{item.reuse}</p>
              {item.href ? (
                <a href={item.href} rel="noreferrer">
                  Publisher record
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <p className="ev-foot">We don’t build monuments to what we know. We build instruments for what we don’t yet understand.</p>
    </main>
  );
}
