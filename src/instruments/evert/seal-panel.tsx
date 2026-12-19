import { Link } from "react-router-dom";
import { SEAL_COPY } from "./synopsis";

/** Atlas dock for the sealed gate. It reads the record. It does not enter. */

export function SealPanel({ onClose, onDepart }: { onClose: () => void; onDepart?: () => void }) {
  return (
    <div className="npc-dock ev-seal-dock" role="dialog" aria-label="EVERT, the sealed Conformal Gate">
      <div className="npc-box">
        <p className="npc-name">
          {SEAL_COPY.name}
          <span>{SEAL_COPY.title}</span>
        </p>
        <p className="npc-attrib">{SEAL_COPY.status} · {SEAL_COPY.motto}</p>
        <p className="ev-seal-line">{SEAL_COPY.inscription}</p>
        {SEAL_COPY.paragraphs.slice(0, 2).map((paragraph) => (
          <p key={paragraph} className="ev-seal-copy">
            {paragraph}
          </p>
        ))}
        <div className="ev-seal-actions">
          <Link to="/observatory/evert?from=interactive-atlas" onClick={() => onDepart?.()}>
            Read the sealed record
          </Link>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
