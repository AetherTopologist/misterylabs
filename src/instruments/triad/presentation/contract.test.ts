/**
 * CC-SEAL-R1 presentation-contract tests: registry integrity (against the archive and the ride map), typed results,
 * qualification metadata never upgraded, refusals, cancellation, stale keys, and the module boundary.
 */
import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { EXPERIMENTS, PRESENTATION_CONTRACT_VERSION, TIERS, isStale, requestKey, runExperiment, validateRequest, validateResult, type ExperimentRequest } from "./index";
import { RIDE_DOMAINS, DOMAINS } from "../sim/domains";
import { FR_BANNER } from "../sim/finiteRegionView";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "../../../..");
const run = (req: ExperimentRequest, opt = {}) => runExperiment(req, { useWorker: false, ...opt }).result;

describe("contract identity", () => {
  it("is versioned and the tier vocabulary is the seal vocabulary", () => {
    assert.match(PRESENTATION_CONTRACT_VERSION, /^triad\.presentation\/1\.\d+\.\d+$/);
    assert.deepEqual([...TIERS], ["reference-qualified", "internally-consistent", "candidate-domain", "failed-holdout", "implemented", "conceptual", "not-implemented"]);
  });
});

describe("registry", () => {
  it("ids are unique; rides and domains exist; evidence and source paths exist in the repository", () => {
    const ids = EXPERIMENTS.map((e) => e.id);
    assert.equal(new Set(ids).size, ids.length);
    const rides = new Set(RIDE_DOMAINS.map((r) => r.id as string));
    const doms = new Set(DOMAINS.map((d) => d.id as string));
    for (const e of EXPERIMENTS) {
      if (e.ride) assert.ok(rides.has(e.ride), `${e.id}: unknown ride ${e.ride}`);
      for (const d of e.domains) assert.ok(doms.has(d), `${e.id}: unknown domain ${d}`);
      for (const q of e.qualification) for (const p of q.evidence) assert.ok(existsSync(join(repo, p)), `${e.id}: missing evidence ${p}`);
      for (const s of e.sources) assert.ok(existsSync(join(repo, s)), `${e.id}: missing source ${s}`);
      assert.ok(e.mustLabel.length > 0, `${e.id}: mustLabel required`);
    }
  });
  it("parameter metadata is self-consistent and presets use declared parameters", () => {
    for (const e of EXPERIMENTS) {
      for (const p of e.params) {
        if (p.kind === "number") assert.ok(p.min <= p.default && p.default <= p.max, `${e.id}.${p.key} default out of range`);
        else assert.ok(p.options.some((o) => o.value === p.default), `${e.id}.${p.key} default not an option`);
      }
      for (const pr of e.presets) assert.equal(validateRequest({ experimentId: e.id, presetId: pr.id, params: {} }), null, `${e.id}/${pr.id}`);
    }
  });
  it("qualification is never upgraded: failed gates and post-hoc domains are not shown as qualified", () => {
    for (const e of EXPERIMENTS) {
      if (e.failedGates.length) assert.notEqual(e.tier, "reference-qualified", `${e.id} has failed gates`);
      for (const q of e.qualification) {
        if (/post hoc/.test(q.domain)) assert.equal(q.tier, "candidate-domain", `${e.id}: ${q.observable}`);
        if (q.tier === "reference-qualified") assert.doesNotMatch(q.domain, /post hoc/);
      }
    }
    const fr = EXPERIMENTS.find((e) => e.id === "finite-region")!;
    assert.ok(fr.qualification.some((q) => q.tier === "failed-holdout" && /near field/.test(q.observable)));
    assert.ok(fr.failedGates.some((g) => /120°/.test(g)));
  });
  it("metric and temporal wings are not runnable and carry the no-coupling label", () => {
    for (const id of ["parting-the-waters", "temporal-crystal", "metric-engineering-gap"]) {
      const e = EXPERIMENTS.find((x) => x.id === id)!;
      assert.equal(e.run, "none");
      assert.ok(["not-implemented", "conceptual"].includes(e.tier));
    }
    assert.match(EXPERIMENTS.find((x) => x.id === "metric-engineering-gap")!.mustLabel.join(" "), /does not show that a source can be built/);
  });
});

describe("results", { timeout: 60_000 }, () => {
  it("finite region, default preset: typed result, candidate-domain tier, shared scales, cells, banners, stale key", async () => {
    const req: ExperimentRequest = { experimentId: "finite-region", presetId: "default-sphere", params: {} };
    const stages: string[] = [];
    const r = await run(req, { onProgress: (p: { stage: string }) => stages.push(p.stage) });
    assert.deepEqual(validateResult(r), []);
    assert.equal(r.status, "ok");
    assert.equal(r.qualification.tier, "candidate-domain");
    assert.equal(r.qualification.status, "CANDIDATE DOMAIN");
    const dQ = r.scalars.find((s) => s.key === "dQext")!.value!;
    assert.ok(Math.abs(dQ) < 0.02, `ΔQ_ext ${dQ}`);
    const E = r.fields.filter((f) => f.scaleGroup === "E").map((f) => f.key);
    assert.deepEqual(E, ["Etot", "Einc", "Esca", "Eref"]);
    assert.ok(r.fields.some((f) => f.key === "Ediff"));
    const cells = r.points.find((p) => p.key === "cells")!;
    assert.equal(cells.positions.length / 3, r.scalars.find((s) => s.key === "N")!.value);
    for (const b of FR_BANNER) assert.ok(r.banners.includes(b));
    assert.ok(stages.includes("solving"));
    assert.equal(r.requestKey, requestKey(req));
    assert.equal(isStale(r, req), false);
    assert.equal(isStale(r, { ...req, params: { x: 1.1 } }), true);
  });
  it("mode A is reference-qualified; mode C has no independent reference", async () => {
    const a = await run({ experimentId: "finite-region", presetId: "mie-reference", params: {} });
    assert.equal(a.qualification.tier, "reference-qualified");
    const c = await run({ experimentId: "finite-region", params: { mode: "shape", shape: "prolate", nAcross: "12" } });
    assert.deepEqual(validateResult(c), []);
    assert.equal(c.qualification.status, "NOT QUALIFIED"); // 12 cells is outside the candidate domain
    assert.equal(c.qualification.tier, "implemented");
  });
  it("refusals carry reasons and no partial outputs", async () => {
    const cases: [ExperimentRequest, RegExp][] = [
      [{ experimentId: "finite-region", params: { epsRe: 0.5 } }, /outside/],
      [{ experimentId: "finite-region", params: { mode: "triad" } }, /not one of/],
      [{ experimentId: "finite-region", presetId: "nope", params: {} }, /unknown preset/],
      [{ experimentId: "nope", params: {} }, /unknown experiment/],
      [{ experimentId: "parting-the-waters", params: {} }, /nothing to run/],
      [{ experimentId: "vacuum-field-survey", params: {} }, /Bureau view only/],
    ];
    for (const [req, re] of cases) {
      const r = await run(req);
      assert.equal(r.status, "refused");
      assert.match(r.refusal!.reason, re);
      assert.deepEqual(validateResult(r), []);
    }
  });
  it("cancellation returns a cancelled result with no partial solution", async () => {
    let h: ReturnType<typeof runExperiment> | null = null;
    h = runExperiment({ experimentId: "finite-region", presetId: "default-sphere", params: {} }, { useWorker: false, onProgress: (p) => { if ((p.iteration ?? 0) >= 1) h!.cancel(); } });
    const r = await h.result;
    assert.equal(r.status, "cancelled");
    assert.equal(r.refusal!.code, "cancelled");
    assert.equal(r.scalars.length + r.fields.length + r.points.length, 0);
  });
  it("the Boundary: closed-form preset closes its ledger; provisional Drude presets are not shown as qualified", async () => {
    const a = await run({ experimentId: "boundary", presetId: "absorbing", params: { grid: 40 } });
    assert.deepEqual(validateResult(a), []);
    assert.equal(a.qualification.tier, "reference-qualified");
    assert.ok(Math.abs(a.scalars.find((s) => s.key === "closure")!.value!) < 1e-6);
    const d = await run({ experimentId: "boundary", presetId: "drude-dry", params: { grid: 24 } });
    assert.equal(d.qualification.tier, "implemented");
  });
  it("the Living Continuum: ledger closes, power matches the EM ledger, and non-candidate snapshots are refused", async () => {
    const r = await run({ experimentId: "living-continuum-a", presetId: "one-day", params: {} });
    assert.deepEqual(validateResult(r), []);
    assert.equal(r.status, "ok");
    const v = (k: string) => r.scalars.find((s) => s.key === k)!.value!;
    assert.ok(Math.abs(v("closure")) < 1e-6 * v("deposited"));
    assert.ok(Math.abs(v("powerW") / v("emPowerW") - 1) < 1e-9);
    assert.ok(r.banners.some((b) => /SYNTHETIC/.test(b)));
    const out = await run({ experimentId: "living-continuum-a", params: { epsRe: 2.4025, epsLoss: 0, x: 2.5 } });
    assert.equal(out.status, "refused");
    assert.match(out.refusal!.reason, /candidate domain/);
  });
});

describe("module boundary", () => {
  it("contract, registry and validator import no solver module; presentation components may only import ./index", () => {
    for (const f of ["contract.ts", "registry.ts", "validate.ts"]) assert.doesNotMatch(readFileSync(join(here, f), "utf8"), /from\s+["']\.\.\/sim\//, f);
    assert.doesNotMatch(readFileSync(join(here, "contract.ts"), "utf8"), /^import /m);
    const exp = join(here, "../experience");
    if (existsSync(exp))
      for (const f of readdirSync(exp, { recursive: true }) as string[])
        if (/\.(ts|tsx)$/.test(f)) assert.doesNotMatch(readFileSync(join(exp, f), "utf8"), /from\s+["'][./]*(sim|ui)\//, `experience/${f} must import only ../presentation`);
  });
});
