import type { ExperimentDescriptor, ExperimentResult, FieldSample, Progress } from "../presentation";
import { TIER_LABEL, type Tier } from "../presentation";
import { fmt } from "./format";
import { CellCloud, FieldPlate } from "./Plates";

const TIER_CLASS: Record<Tier, string> = {
  "reference-qualified": "is-ref",
  "internally-consistent": "is-internal",
  "candidate-domain": "is-candidate",
  "failed-holdout": "is-failed",
  implemented: "is-impl",
  conceptual: "is-concept",
  "not-implemented": "is-concept",
};

export function TierChip({ tier, status }: { tier: Tier; status?: string }) {
  return (
    <p className={`p1-tier ${TIER_CLASS[tier]}`} data-tier={tier}>
      <span>{TIER_LABEL[tier]}</span>
      {status ? <span className="p1-tier-status">{status}</span> : null}
    </p>
  );
}

export function MustLabels({ lines }: { lines: string[] }) {
  if (!lines.length) return null;
  return (
    <ul className="p1-must">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

export function FailedGates({ lines }: { lines: string[] }) {
  if (!lines.length) return null;
  return (
    <div className="p1-failed" data-p1-failed>
      <p>Failed gates stay visible</p>
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}

function sharedRange(fields: FieldSample[], group: string) {
  const mates = fields.filter((f) => f.scaleGroup === group);
  let lo = Infinity;
  let hi = -Infinity;
  for (const f of mates) {
    f.values.forEach((v, i) => {
      if (f.mask && f.mask[i]) return;
      if (!Number.isFinite(v)) return;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    });
  }
  if (!Number.isFinite(lo) || lo === hi) return undefined;
  return { lo, hi };
}

export function ResultView({
  result,
  descriptor,
  plate,
  mode,
  depth,
  stale,
}: {
  result: ExperimentResult;
  descriptor: ExperimentDescriptor | undefined;
  plate?: string;
  mode: string;
  depth: string;
  stale: boolean;
}) {
  const field = result.fields.find((f) => f.key === plate) ?? (mode === "field" ? result.fields[0] : undefined);
  const range = field && field.scaleGroup !== "Ediff" ? sharedRange(result.fields, field.scaleGroup) : undefined;
  const points = result.points.find((p) => p.key === "cells");
  const showEngineer = depth === "engineer";
  return (
    <div className="p1-result" data-p1-result={result.status}>
      {stale ? <p className="p1-stale">This result is from an earlier request. It is not the current one.</p> : null}
      {result.status !== "ok" && result.refusal ? (
        <p className="p1-refusal" data-p1-refusal>
          {result.refusal.reason}
        </p>
      ) : null}
      <TierChip tier={result.qualification.tier} status={result.qualification.status} />
      <MustLabels lines={result.banners} />
      {depth !== "visitor" && result.qualification.lines.length ? <p className="p1-line">{result.qualification.lines.join(" ")}</p> : null}
      {descriptor ? <FailedGates lines={descriptor.failedGates} /> : null}
      {field ? <FieldPlate sample={field} range={field.key === "Ediff" ? undefined : range} /> : null}
      {points && (mode === "cells" || mode === "thermal") ? <CellCloud points={points} channel={plate || points.channels[0]?.key || ""} /> : null}
      {depth !== "visitor" && result.scalars.length ? (
        <table className="p1-scalars">
          <caption>{showEngineer ? "Scalars from this payload, with kind and unit" : "A few numbers from this payload"}</caption>
          <tbody>
            {(showEngineer ? result.scalars : result.scalars.slice(0, 4)).map((s) => (
              <tr key={s.key}>
                <th>{s.label}</th>
                <td>
                  {fmt(s.value)} {s.unit}
                </td>
                {showEngineer ? <td>{s.kind}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {showEngineer && descriptor ? (
        <ul className="p1-qual-list">
          {descriptor.qualification.map((q) => (
            <li key={q.observable}>
              <TierChip tier={q.tier} />
              <span>
                {q.observable}. {q.domain}
                {q.note ? ` ${q.note}` : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function ProgressRow({ progress, onCancel }: { progress: Progress | null; onCancel: () => void }) {
  return (
    <p className="p1-progress">
      <span>
        {progress ? `${progress.stage}${progress.iteration != null ? ` · iteration ${progress.iteration}` : ""}${progress.residual != null ? ` · residual ${progress.residual.toExponential(2)}` : ""}` : "Working"}
      </span>
      <button type="button" onClick={onCancel} data-p1-cancel>
        Cancel
      </button>
    </p>
  );
}
