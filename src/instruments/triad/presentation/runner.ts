/**
 * Runner for the presentation contract: validates a request against the registry, runs it off the page thread when
 * a Worker is available (the existing Finite Region worker), reports progress, supports cancellation, and tags the
 * result with its request key for stale-result protection.
 *
 * A Worker keeps the page responsive; it does not change any solver's computational scaling.
 * Nothing here runs per animation frame: one request → one solve.
 */
import type { FrResult } from "../sim/finiteRegionView";
import {
  boundaryToResult, computeFiniteRegion, finiteRegionToResult, frSpecFromParams, livingContinuumToResult, refusedResult,
  requestKey, resolveParams, runLivingContinuum, type AdapterOptions,
} from "./adapters";
import type { ExperimentRequest, ExperimentResult, Progress, RunHandle } from "./contract";
import { experimentById } from "./registry";

export type RunOptions = AdapterOptions & {
  onProgress?: (p: Progress) => void;
  /** default true when a Worker constructor exists */
  useWorker?: boolean;
};

/** Validate parameters against the registry metadata. Returns a reason, or null. */
export function validateRequest(req: ExperimentRequest): string | null {
  const d = experimentById(req.experimentId);
  if (!d) return `unknown experiment "${req.experimentId}"`;
  if (req.presetId && !d.presets.some((p) => p.id === req.presetId)) return `unknown preset "${req.presetId}"`;
  let params: Record<string, number | string>;
  try { params = resolveParams(req); } catch (e) { return String((e as Error).message); }
  for (const [k, v] of Object.entries(params)) {
    const m = d.params.find((p) => p.key === k);
    if (!m) return `unknown parameter "${k}"`;
    if (m.kind === "number") {
      const x = Number(v);
      if (!Number.isFinite(x) || x < m.min || x > m.max) return `${m.label} = ${v} is outside [${m.min}, ${m.max}] ${m.unit}`.trim();
    } else if (!m.options.some((o) => o.value === String(v))) return `${m.label}: "${v}" is not one of ${m.options.map((o) => o.value).join(", ")}`;
  }
  return null;
}

export function runExperiment(req: ExperimentRequest, opt: RunOptions = {}): RunHandle {
  const key = requestKey(req);
  const d = experimentById(req.experimentId);
  const done = (r: ExperimentResult): RunHandle => ({ requestKey: key, result: Promise.resolve(r), cancel() {} });
  if (!d) return done(refusedResult(req, "invalid-request", `unknown experiment "${req.experimentId}"`));
  if (d.run === "none" || d.run === "bureau-only")
    return done(refusedResult(req, "not-runnable", d.run === "none" ? `${d.title} is ${d.tier.replace("-", " ")}: nothing to run` : `${d.title} runs in the Bureau view only (it reads the live engine state)`));
  const bad = validateRequest(req);
  if (bad) return done(refusedResult(req, "invalid-request", bad));
  const params = resolveParams(req);
  if (d.run === "sync") return done(boundaryToResult(req, opt));

  let spec;
  try { spec = frSpecFromParams(params); } catch (e) { return done(refusedResult(req, "invalid-request", String((e as Error).message))); }
  if (d.id === "living-continuum-a") spec = { ...spec, mode: "sphere-vs-mie" as const };
  const progress = (stage: string, iteration?: number, residual?: number) => opt.onProgress?.({ experimentId: req.experimentId, requestKey: key, stage, iteration, residual });
  const finish = (fr: FrResult): ExperimentResult => {
    if (d.id !== "living-continuum-a") return finiteRegionToResult(req, fr, opt);
    if (!fr.ok) return finiteRegionToResult(req, fr, opt);
    progress("conduction");
    const lc = runLivingContinuum(fr, { E0: Number(params.E0), hours: Number(params.hours), hConv: Number(params.hConv) });
    return livingContinuumToResult(req, fr, lc, opt);
  };
  let cancelled = false;
  let cancelHook = () => {};
  const useWorker = (opt.useWorker ?? true) && typeof Worker !== "undefined";
  const result = new Promise<ExperimentResult>((resolve) => {
    const cancelledResult = () => refusedResult(req, "cancelled", "cancelled: no partial solution is shown");
    if (useWorker) {
      const w = new Worker(new URL("../ui/finiteRegion.worker.ts", import.meta.url), { type: "module" });
      cancelHook = () => { w.terminate(); resolve(cancelledResult()); };
      w.onmessage = (ev: MessageEvent<{ id: number; type: string; it?: number; res?: number; result?: FrResult; message?: string }>) => {
        const m = ev.data;
        if (m.type === "progress") progress("solving", m.it, m.res);
        else if (m.type === "done" && m.result) { w.terminate(); resolve(finish(m.result)); }
        else if (m.type === "error") { w.terminate(); resolve(refusedResult(req, "refused", `solver error: ${m.message}`)); }
      };
      progress("queued");
      w.postMessage({ id: 1, spec });
    } else {
      cancelHook = () => { cancelled = true; };
      // inline (tests, Node): yield once so the caller can attach handlers or cancel before the solve starts
      queueMicrotask(() => {
        if (cancelled) return resolve(cancelledResult());
        progress("solving", 0, 1);
        const fr = computeFiniteRegion(spec, (it, res) => { progress("solving", it, res); return !cancelled; });
        resolve(cancelled || fr.refused === "cancelled" ? cancelledResult() : finish(fr));
      });
    }
  });
  return { requestKey: key, result, cancel: () => cancelHook() };
}
