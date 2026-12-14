/**
 * TRIAD presentation contract (CC-SEAL-R1). Versioned, READ-ONLY interface between the scientific solvers and any
 * presentation layer (the Bureau cards, and the flagship experience redesigned by another team).
 *
 * RULES
 *  - Presentation code consumes these types. It never imports a solver module directly and never computes physics:
 *    every number shown comes from an ExperimentResult produced by an adapter in this folder.
 *  - Additive evolution only within a major version: new optional fields, new experiments, new presets, new outputs.
 *    Removing or renaming a field, changing a unit, or changing the meaning of a qualification tier is a MAJOR bump.
 *  - Qualification metadata is set by the scientific owner (registry.ts) and by the solver result. A presentation
 *    layer may restyle it but must not upgrade, hide or reword its tier.
 */

export const PRESENTATION_CONTRACT_VERSION = "triad.presentation/1.0.0" as const;

/**
 * Qualification vocabulary (CC-SEAL-R1 §2). Ordered from strongest to weakest evidence. "candidate-domain" is a domain
 * chosen AFTER seeing benchmark data (post hoc); it is never shown as qualified.
 */
export const TIERS = [
  "reference-qualified", // agrees with an independent reference within pre-declared criteria, on cases not used for tuning
  "internally-consistent", // conservation / convergence / closure checks pass; no independent reference for this observable
  "candidate-domain", // agreement observed on data that chose the domain (post hoc); needs a fresh holdout
  "failed-holdout", // a pre-registered holdout criterion failed for this observable
  "implemented", // code exists and runs; no qualification claim
  "conceptual", // design or narrative only
  "not-implemented",
] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_LABEL: Record<Tier, string> = {
  "reference-qualified": "REFERENCE-QUALIFIED",
  "internally-consistent": "INTERNALLY CONSISTENT",
  "candidate-domain": "CANDIDATE DOMAIN (post hoc, not independently validated)",
  "failed-holdout": "FAILED HOLDOUT",
  implemented: "IMPLEMENTED (no qualification claim)",
  conceptual: "CONCEPTUAL",
  "not-implemented": "NOT IMPLEMENTED",
};

/** Model domains (see sim/domains.ts). */
export type DomainId = "L-G" | "L-Φ" | "L-F" | "L-M" | "L-B" | "L-S" | "L-T" | "X" | "H";

export type ParamMeta =
  | { key: string; label: string; kind: "number"; unit: string; min: number; max: number; step: number; default: number; note?: string }
  | { key: string; label: string; kind: "enum"; unit: ""; options: { value: string; label: string }[]; default: string; note?: string };

export type OutputMeta = { key: string; label: string; unit: string; note?: string };

export type ObservableQualification = {
  observable: string;
  tier: Tier;
  /** domain of the claim, in words */
  domain: string;
  /** repository-relative evidence paths */
  evidence: string[];
  note?: string;
};

export type Preset = { id: string; title: string; note: string; params: Record<string, number | string> };

export type ExperimentDescriptor = {
  id: string;
  title: string;
  domains: DomainId[];
  /** ride id in sim/domains.ts, when the experiment backs a ride */
  ride?: string;
  /** overall tier = the weakest tier a visitor could be shown without further qualification lines */
  tier: Tier;
  summary: string;
  /** text that every presentation of this experiment MUST carry */
  mustLabel: string[];
  /** how it can be run through this contract */
  run: "async" | "sync" | "bureau-only" | "none";
  presets: Preset[];
  params: ParamMeta[];
  outputs: OutputMeta[];
  qualification: ObservableQualification[];
  /** known failed gates (never hidden) */
  failedGates: string[];
  /** source files behind the adapter (for provenance; presentation code must not import them) */
  sources: string[];
};

export type ExperimentRequest = { experimentId: string; presetId?: string; params: Record<string, number | string> };

export type Scalar = { key: string; label: string; value: number | null; unit: string; kind: "computed" | "independent" | "reference" | "residual" | "input"; note?: string };

/**
 * A visualization-ready scalar field on a regular 2D grid (row-major, v outer). Values are exactly what the solver
 * produced at those points (no interpolation); `mask` marks points with a special meaning (see maskMeaning).
 */
export type FieldSample = {
  key: string;
  label: string;
  unit: string;
  plane: string;
  nu: number;
  nv: number;
  /** world coordinates (m) of sample (0,0) along u and v, and the spacing */
  u0: number;
  v0: number;
  du: number;
  dv: number;
  values: number[];
  mask?: number[];
  maskMeaning?: string;
  /** shared-scale group: samples with the same group must be drawn on one colour scale */
  scaleGroup: string;
  provenance: string;
};

/** Point cloud (e.g. solved cells) with per-point scalar channels. */
export type PointSet = { key: string; label: string; positions: number[]; channels: { key: string; label: string; unit: string; values: number[] }[]; flags?: { key: string; values: number[] }[]; provenance: string };

export type Refusal = { code: "refused" | "cancelled" | "invalid-request" | "not-runnable"; reason: string };

export type ResultQualification = {
  tier: Tier;
  /** the solver's own status word for this result, verbatim */
  status: string;
  lines: string[];
};

export type Provenance = {
  contract: typeof PRESENTATION_CONTRACT_VERSION;
  experimentId: string;
  adapter: string;
  solverModules: string[];
  /** repository commit, when the host provides it */
  commit?: string;
  elapsedMs: number;
};

export type ExperimentResult = {
  contract: typeof PRESENTATION_CONTRACT_VERSION;
  experimentId: string;
  /** stale-result key: requestKey() of the request that produced this result */
  requestKey: string;
  status: "ok" | "refused" | "cancelled";
  refusal?: Refusal;
  scalars: Scalar[];
  fields: FieldSample[];
  points: PointSet[];
  qualification: ResultQualification;
  provenance: Provenance;
  /** content id of an exportable snapshot, when one exists (constitutive snapshot schema) */
  snapshotId?: string;
  /** banners that must be shown with the result */
  banners: string[];
};

export type Progress = { experimentId: string; requestKey: string; stage: string; iteration?: number; residual?: number };

export type RunHandle = { requestKey: string; result: Promise<ExperimentResult>; cancel(): void };
