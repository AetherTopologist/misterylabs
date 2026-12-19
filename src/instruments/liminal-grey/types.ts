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

export type QualificationState =
  | "indexed"
  | "identified"
  | "reference_qualified"
  | "scale_qualified"
  | "liminal_qualified"
  | "ambiguous_held";

export type RelationClass =
  | "established_physical"
  | "emergent_collective"
  | "mathematical_correspondence"
  | "optical_or_physical_analogue"
  | "engineering_relationship"
  | "documented_open_question"
  | "speculative_hypothesis"
  | "no_substantiated_cross_scale";

export type LaneSpecificity = "term" | "domain_seed" | "unresolved";

export type ConceptRelation = {
  id: string;
  nature: RelationClass;
  note: string;
};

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
  qualification?: QualificationState;
  relation_class?: RelationClass | null;
  relations?: ConceptRelation[];
  instruments?: string[];
  campaign?: string | null;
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
  /** Present only after a later qualification pass. Phase 1 inventory omits these. */
  qualification?: {
    indexed: number;
    identified: number;
    reference_qualified: number;
    scale_qualified: number;
    liminal_qualified: number;
    ambiguous_held: number;
  };
  r21_reviewed?: number;
  r21_newly_liminal?: number;
  r21_deepened?: number;
  r21_held?: number;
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
