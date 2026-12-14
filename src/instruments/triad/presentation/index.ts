/**
 * TRIAD presentation contract — the ONLY entry point a presentation layer should import.
 * See research/triad/cc-seal-r1/presentation-contract.md.
 */
export * from "./contract";
export { EXPERIMENTS, experimentById } from "./registry";
export { requestKey, isStale, resolveParams } from "./adapters";
export { runExperiment, validateRequest, type RunOptions } from "./runner";
export { validateResult } from "./validate";
