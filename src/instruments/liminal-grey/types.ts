export type BridgeType =
  | "established_scale_transition"
  | "mathematical_structure"
  | "effective_model"
  | "experimental_application"
  | "analogy_only"
  | "open_research"
  | "no_established_bridge"
  | "not_applicable"
  | "unresolved_term";

export type EvidenceStatus =
  | "established_experimental"
  | "established_mathematical"
  | "supported_model"
  | "theoretical"
  | "conjecture"
  | "speculative"
  | "ambiguous";

export type Reference = {
  title: string;
  url: string;
  type: "wikipedia" | "search" | "paper" | "encyclopedia" | "wikenigma";
  verified: boolean;
  verified_on: string | null;
  note: string;
};

export type LaneSpecificity = "term" | "domain_seed" | "unresolved";

export type Lane = {
  summary: string;
  scale: string;
  related_ids: string[];
  references: Reference[];
  specificity: LaneSpecificity;
};

export type Concept = {
  id: string;
  source_term: string;
  canonical_term: string | null;
  aliases: string[];
  domains: string[];
  definition: string | null;
  definition_source: "wikipedia_lead" | null;
  micro: Lane;
  macro: Lane;
  liminal: {
    bridge_type: BridgeType | null;
    summary: string;
    limits: string;
    open_question: string | null;
    related_ids: string[];
    references: Reference[];
    specificity: LaneSpecificity;
  };
  evidence_status: EvidenceStatus | null;
  status_label: string;
  references: Reference[];
  review_status: string;
  resolution: "exact" | "parent_or_normalized" | "unmatched";
  resolution_note: string;
  provenance: string;
  wikipedia_search_url: string;
  lookup_query: string;
};

export type CatalogCounts = {
  concepts: number;
  term_specific: number;
  domain_seed_pending: number;
  ambiguous: number;
  with_verified_reference: number;
  unmatched: number;
  open_questions_stated: number;
  anchored_urls_ok: number;
  anchored_urls_failed: string[];
};

export type Catalog = {
  title: string;
  liminal_name_default: "Grey";
  generated_on: string;
  disclaimer: string;
  count_notes?: string;
  counts: CatalogCounts;
  concepts: Concept[];
};
