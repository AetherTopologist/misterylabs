import { validateResult, type ExperimentResult } from "../presentation";
import type { SealedKey } from "./model";

const loaders: Record<SealedKey, () => Promise<{ default: unknown }>> = {
  boundary: () => import("../../../../research/triad/cc-seal-r1/contract/examples/boundary.absorbing.json"),
  finite: () => import("../../../../research/triad/cc-seal-r1/contract/examples/finite-region.default-sphere.json"),
  holdout: () => import("../../../../research/triad/cc-seal-r1/contract/examples/finite-region.outside-candidate.json"),
  thermal: () => import("../../../../research/triad/cc-seal-r1/contract/examples/living-continuum-a.one-day.json"),
};

const cache = new Map<SealedKey, ExperimentResult>();

/** Archived example, checked against the contract. Not a live solve. */
export async function loadSealed(key: SealedKey): Promise<ExperimentResult> {
  const hit = cache.get(key);
  if (hit) return hit;
  const mod = await loaders[key]();
  const raw = mod.default;
  const problems = validateResult(raw);
  if (problems.length) throw new Error(problems.join("; "));
  const result = raw as ExperimentResult;
  cache.set(key, result);
  return result;
}
