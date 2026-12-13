/// <reference lib="webworker" />
/**
 * CC-R2-C4 Finite Region worker. One job at a time; the card cancels by terminating the worker and tags every job
 * with an id so a late result from a superseded job is discarded (stale-result protection).
 */
import { computeFiniteRegion, type FrSpec } from "../sim/finiteRegionView";

const ctx = self as unknown as DedicatedWorkerGlobalScope;
ctx.onmessage = (ev: MessageEvent<{ id: number; spec: FrSpec }>) => {
  const { id, spec } = ev.data;
  let last = 0;
  ctx.postMessage({ id, type: "progress", stage: "solving", it: 0, res: 1 });
  try {
    const result = computeFiniteRegion(spec, (it, res) => {
      const t = performance.now();
      if (t - last > 80) {
        last = t;
        ctx.postMessage({ id, type: "progress", stage: "solving", it, res });
      }
    });
    ctx.postMessage({ id, type: "done", result });
  } catch (e) {
    ctx.postMessage({ id, type: "error", message: String(e) });
  }
};
