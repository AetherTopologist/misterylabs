import { useEffect, useMemo, useState } from "react";
import { catalog, conceptById, concepts, domains } from "./catalog";
import type { Concept, QualificationState, Reference, RelationClass } from "./types";
import { MindMap } from "./mind-map";

type SortKey = "alpha" | "source" | "domain" | "status";
type QualFilter = "all" | QualificationState;

const QUAL_LABEL: Record<QualificationState, string> = {
  indexed: "Indexed",
  identified: "Identified",
  reference_qualified: "Reference qualified",
  scale_qualified: "Scale qualified",
  liminal_qualified: "Liminal qualified",
  ambiguous_held: "Ambiguous / held",
};

const RELATION_LABEL: Record<RelationClass, string> = {
  established_physical: "Established physical connection",
  emergent_collective: "Emergent collective behavior",
  mathematical_correspondence: "Mathematical correspondence",
  optical_or_physical_analogue: "Optical or physical analogue",
  engineering_relationship: "Engineering relationship",
  documented_open_question: "Documented open question",
  speculative_hypothesis: "Speculative hypothesis",
  no_substantiated_cross_scale: "No substantiated cross-scale connection",
};

function qualificationOf(concept: Concept): QualificationState {
  return concept.qualification ?? "indexed";
}

function LiminalName() {
  return (
    <span>
      The Liminal Gr<span className="text-[#c4a46a]">e</span>y
    </span>
  );
}

function statusRank(concept: Concept) {
  if (concept.micro.specificity === "term") return 0;
  if (concept.review_status.includes("ambiguous")) return 1;
  return 2;
}

export function GrimoirePanel({
  onClose,
  initialId,
}: {
  onClose: () => void;
  initialId?: string | null;
}) {
  const [query, setQuery] = useState("");
  const [domain, setDomain] = useState("all");
  const [qual, setQual] = useState<QualFilter>("all");
  const [sort, setSort] = useState<SortKey>("alpha");
  const [view, setView] = useState<"list" | "map">("list");
  const [selectedId, setSelectedId] = useState<string | null>(initialId ?? null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = concepts.filter((concept) => {
      if (domain !== "all" && concept.domains[0] !== domain) return false;
      if (qual !== "all" && qualificationOf(concept) !== qual) return false;
      if (!q) return true;
      const hay = [
        concept.source_term,
        concept.canonical_term ?? "",
        concept.domains.join(" "),
        concept.definition ?? "",
        concept.status_label,
        concept.id,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sort === "source") return a.id.localeCompare(b.id);
      if (sort === "domain") return a.domains[0].localeCompare(b.domains[0]) || a.source_term.localeCompare(b.source_term);
      if (sort === "status") return statusRank(a) - statusRank(b) || a.source_term.localeCompare(b.source_term);
      return a.source_term.localeCompare(b.source_term, undefined, { sensitivity: "base" });
    });
    return sorted;
  }, [query, domain, sort, qual]);

  const selected = selectedId ? conceptById.get(selectedId) ?? null : null;

  return (
    <div data-grimoire="" className="fixed inset-0 z-[70] flex touch-pan-y select-text flex-col bg-[#12110e]/95 text-[#e8e0d2] backdrop-blur-sm">
      <header className="flex items-start justify-between gap-3 border-b border-[#3a342c] px-4 py-3">
        <div className="min-w-0">
          <p className="font-display text-sm tracking-wide text-[#c4a46a]">MisterY Labs · Babel</p>
          <h1 className="font-display text-3xl leading-none text-[#e8e0d2]">The Grimoire of Enigmatic Mysteries</h1>
          <p className="mt-1 text-sm text-[#8ea4b8]">
            <LiminalName />
          </p>
        </div>
        <button type="button" className="min-h-11 shrink-0 border border-[#3a342c] px-4 text-[#e8e0d2]" onClick={onClose}>
          Close
        </button>
      </header>

      <div className="border-b border-[#3a342c] px-4 py-3 text-sm text-[#9a9184]">
        <p>{catalog.disclaimer}</p>
        {catalog.counts.qualification && (
          <p className="mt-2">
            {catalog.counts.concepts} archived terms. Qualification, without double-counting:{" "}
            {catalog.counts.qualification.indexed} indexed · {catalog.counts.qualification.identified} identified ·{" "}
            {catalog.counts.qualification.reference_qualified} reference qualified ·{" "}
            {catalog.counts.qualification.scale_qualified} scale qualified ·{" "}
            {catalog.counts.qualification.liminal_qualified} liminal qualified ·{" "}
            {catalog.counts.qualification.ambiguous_held} ambiguous / held. Pauli campaign R2.1 reviewed{" "}
            {catalog.counts.r21_reviewed ?? 0}: {catalog.counts.r21_newly_liminal ?? 0} newly liminal qualified,{" "}
            {catalog.counts.r21_deepened ?? 0} deepened, {catalog.counts.r21_held ?? 0} held. The underworld is not open.
          </p>
        )}
        {catalog.count_notes && <p className="mt-2 text-xs text-[#9a9184]">{catalog.count_notes}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <label className="min-w-48 flex-1">
          <span className="sr-only">Search terms</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search the inventory"
            className="min-h-11 w-full border border-[#3a342c] bg-[#1c1a16] px-3 text-[#e8e0d2] outline-none"
          />
        </label>
        <label className="min-h-11">
          <span className="sr-only">Domain</span>
          <select
            value={domain}
            onChange={(event) => setDomain(event.target.value)}
            className="min-h-11 border border-[#3a342c] bg-[#1c1a16] px-2 text-[#e8e0d2]"
          >
            <option value="all">All domains</option>
            {domains.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="min-h-11">
          <span className="sr-only">Qualification</span>
          <select
            value={qual}
            onChange={(event) => setQual(event.target.value as QualFilter)}
            className="min-h-11 border border-[#3a342c] bg-[#1c1a16] px-2 text-[#e8e0d2]"
          >
            <option value="all">All qualifications</option>
            {(Object.keys(QUAL_LABEL) as QualificationState[]).map((key) => (
              <option key={key} value={key}>
                {QUAL_LABEL[key]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Sort</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
            className="min-h-11 border border-[#3a342c] bg-[#1c1a16] px-2 text-[#e8e0d2]"
          >
            <option value="alpha">Alphabetical</option>
            <option value="source">Source order</option>
            <option value="domain">Domain</option>
            <option value="status">Review status</option>
          </select>
        </label>
        <button
          type="button"
          className={`min-h-11 border px-3 ${view === "list" ? "border-[#c4a46a] text-[#c4a46a]" : "border-[#3a342c] text-[#e8e0d2]"}`}
          onClick={() => setView("list")}
        >
          Alphabetical list
        </button>
        <button
          type="button"
          className={`min-h-11 border px-3 ${view === "map" ? "border-[#c4a46a] text-[#c4a46a]" : "border-[#3a342c] text-[#e8e0d2]"}`}
          onClick={() => setView("map")}
        >
          Mind map
        </button>
      </div>

      <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1fr)_24rem]">
        <div className={`min-h-0 px-4 pb-4 ${selected ? "hidden md:flex md:flex-col" : "flex flex-col"}`}>
          {view === "list" ? (
            <ul className="min-h-0 flex-1 overflow-y-auto border border-[#3a342c]">
              {filtered.length === 0 && <li className="px-3 py-4 text-[#9a9184]">No terms match.</li>}
              {filtered.map((concept) => (
                <li key={concept.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(concept.id)}
                    className={`flex min-h-11 w-full items-baseline justify-between gap-3 border-b border-[#3a342c] px-3 py-2 text-left ${
                      concept.id === selectedId ? "bg-[#26231d]" : "bg-[#1c1a16]"
                    }`}
                  >
                    <span>
                      <span className="text-[#e8e0d2]">{concept.source_term}</span>
                      <span className="ml-2 text-xs text-[#9a9184]">{concept.id}</span>
                    </span>
                    <span className="shrink-0 text-xs text-[#8ea4b8]">{QUAL_LABEL[qualificationOf(concept)]}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <MindMap concepts={filtered} selectedId={selectedId} onSelect={setSelectedId} />
          )}
          <p className="pt-2 text-xs text-[#9a9184]">{filtered.length} shown. Source spellings are unchanged.</p>
        </div>
        <aside className={`min-h-0 overflow-y-auto border-[#3a342c] bg-[#1c1a16] md:border-l ${selected ? "block" : "hidden md:block"}`}>
          {selected ? (
            <Detail concept={selected} onBack={() => setSelectedId(null)} onOpen={setSelectedId} />
          ) : (
            <div className="p-4 text-sm text-[#9a9184]">
              <p className="font-display text-2xl text-[#e8e0d2]">Choose a term</p>
              <p className="mt-2">
                Each entry keeps the source wording. Micro, The Liminal Grey, and Macro are shown separately. A
                domain seed is not a finished explanation. Nothing here is offered as antigravity.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Detail({
  concept,
  onBack,
  onOpen,
}: {
  concept: Concept;
  onBack: () => void;
  onOpen: (id: string) => void;
}) {
  const pending = qualificationOf(concept) === "indexed" || qualificationOf(concept) === "identified";
  const qual = qualificationOf(concept);
  return (
    <article className="flex flex-col gap-4 p-4">
      <button type="button" className="min-h-11 self-start border border-[#3a342c] px-3 md:hidden" onClick={onBack}>
        Back to list
      </button>
      <header>
        <p className="text-xs text-[#c4a46a]">{concept.id}</p>
        <h2 className="font-display text-3xl leading-tight text-[#e8e0d2]">{concept.source_term}</h2>
        {concept.canonical_term && concept.canonical_term !== concept.source_term && (
          <p className="text-sm text-[#8ea4b8]">Resolved article: {concept.canonical_term}</p>
        )}
        <p className="mt-1 text-sm text-[#9a9184]">{concept.domains[0]}</p>
        <p className="mt-2 text-sm text-[#c4a46a]">{QUAL_LABEL[qual]}</p>
        <p className="text-sm text-[#c4a46a]">{concept.status_label}</p>
        {concept.relation_class && (
          <p className="text-xs text-[#9a9184]">Cross-scale class: {RELATION_LABEL[concept.relation_class]}</p>
        )}
        {concept.evidence_status && (
          <p className="text-xs text-[#9a9184]">Evidence class: {concept.evidence_status.replaceAll("_", " ")}</p>
        )}
        {!concept.evidence_status && <p className="text-xs text-[#9a9184]">Evidence class: not yet classified</p>}
      </header>

      {pending && (
        <p className="border border-[#3a342c] bg-[#12110e] p-3 text-sm text-[#9a9184]">
          Pending enrichment. These lanes are navigation seeds, not a completed account of this term.
        </p>
      )}
      {concept.review_status.includes("ambiguous") && (
        <p className="border border-[#8ea4b8] bg-[#12110e] p-3 text-sm text-[#8ea4b8]">
          Ambiguous source wording. {concept.resolution_note}
        </p>
      )}
      {!concept.review_status.includes("ambiguous") && (
        <p className="text-sm text-[#9a9184]">{concept.resolution_note}</p>
      )}

      {concept.definition ? (
        <p className="text-sm text-[#e8e0d2]">
          {concept.definition}
          {concept.definition_source === "wikipedia_lead" && (
            <span className="mt-1 block text-xs text-[#9a9184]">Abridged Wikipedia lead. Not a MisterY Labs derivation.</span>
          )}
        </p>
      ) : (
        <p className="text-sm text-[#9a9184]">Definition pending. No lead paragraph was stored for this entry.</p>
      )}

      <Lane title="Micro" tone="micro" summary={concept.micro.summary} scale={concept.micro.scale} />
      <Lane
        title="The Liminal Grey"
        tone="liminal"
        summary={concept.liminal.summary}
        scale={
          concept.relation_class
            ? RELATION_LABEL[concept.relation_class]
            : concept.liminal.bridge_type
              ? concept.liminal.bridge_type.replaceAll("_", " ")
              : "Bridge type not assigned"
        }
      />
      <p className="text-sm text-[#9a9184]">
        <span className="text-[#e8e0d2]">Limits. </span>
        {concept.liminal.limits}
      </p>
      <p className="text-sm text-[#9a9184]">
        <span className="text-[#e8e0d2]">Open question. </span>
        {concept.liminal.open_question ?? "None is asserted. An open question is not invented for this entry."}
      </p>
      <Lane title="Macro" tone="macro" summary={concept.macro.summary} scale={concept.macro.scale} />

      {concept.instruments && concept.instruments.length > 0 && (
        <section>
          <h3 className="font-display text-xl text-[#e8e0d2]">Instruments</h3>
          <ul className="mt-2 flex flex-col gap-2">
            {concept.instruments.map((item) => (
              <li key={item} className="text-sm text-[#9a9184]">
                {item}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 className="font-display text-xl text-[#e8e0d2]">References</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {concept.references.map((item) => (
            <li key={item.url}>
              <RefLink item={item} />
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-[#9a9184]">No Wikenigma page was verified for this entry. The homepage is not used as evidence.</p>
      </section>

      <section>
        <h3 className="font-display text-xl text-[#e8e0d2]">Proposed neighbors</h3>
        {concept.liminal.related_ids.length === 0 ? (
          <p className="text-sm text-[#9a9184]">None linked yet. Absence is not a claim of isolation.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1">
            {concept.liminal.related_ids.map((id) => {
              const other = conceptById.get(id);
              return (
                <li key={id}>
                  <button type="button" className="min-h-11 text-left text-[#8ea4b8]" onClick={() => onOpen(id)}>
                    {other?.source_term ?? id}
                    {concept.relations?.find((rel) => rel.id === id) && (
                      <span className="mt-1 block text-xs text-[#9a9184]">
                        {RELATION_LABEL[concept.relations.find((rel) => rel.id === id)!.nature]}.{" "}
                        {concept.relations.find((rel) => rel.id === id)!.note}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-xs text-[#9a9184]">Editorial neighbors inside this inventory, not a demonstrated physical coupling.</p>
      </section>
      <p className="text-xs text-[#9a9184]">{concept.provenance}</p>
    </article>
  );
}

function Lane({
  title,
  summary,
  scale,
  tone,
}: {
  title: string;
  summary: string;
  scale: string;
  tone: "micro" | "liminal" | "macro";
}) {
  const color = tone === "micro" ? "text-[#8ea4b8]" : tone === "macro" ? "text-[#c4a46a]" : "text-[#9a9184]";
  return (
    <section className="border-l-2 border-[#3a342c] pl-3">
      <h3 className={`font-display text-xl ${color}`}>{title}</h3>
      <p className="text-sm text-[#e8e0d2]">{summary}</p>
      <p className="text-xs text-[#9a9184]">{scale}</p>
    </section>
  );
}

function RefLink({ item }: { item: Reference }) {
  return (
    <a href={item.url} target="_blank" rel="noreferrer" className="block min-h-11 text-sm text-[#c4a46a] underline">
      {item.verified ? "Checked" : "Unverified search"} · {item.type} · {item.title}
      {item.note && <span className="mt-1 block text-xs text-[#9a9184] no-underline">{item.note}</span>}
    </a>
  );
}
