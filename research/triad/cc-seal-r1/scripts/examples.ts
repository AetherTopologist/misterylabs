/** CC-SEAL-R1: generate representative presentation-contract payloads and validate them.
 *   npx tsx research/triad/cc-seal-r1/scripts/examples.ts
 * Point sets are truncated to the first 24 points in the archived examples (marked) to keep files small; fields are whole. */
import { writeFileSync } from "node:fs";
import { EXPERIMENTS, runExperiment, validateResult, type ExperimentRequest, type ExperimentResult } from "../../../../src/instruments/triad/presentation/index";

const out = new URL("../contract/examples/", import.meta.url);
const meta = { commit: "d748e9e", createdUtc: "2026-12-14T00:00:00Z" };
const cases: [string, ExperimentRequest][] = [
  ["finite-region.default-sphere", { experimentId: "finite-region", presetId: "default-sphere", params: { slice: "xz" } }],
  ["finite-region.mie-reference", { experimentId: "finite-region", presetId: "mie-reference", params: {} }],
  ["finite-region.outside-candidate", { experimentId: "finite-region", presetId: "outside-candidate", params: {} }],
  ["living-continuum-a.one-day", { experimentId: "living-continuum-a", presetId: "one-day", params: {} }],
  ["boundary.absorbing", { experimentId: "boundary", presetId: "absorbing", params: { grid: 48 } }],
  ["refused.invalid-parameter", { experimentId: "finite-region", params: { epsRe: 0.5 } }],
  ["refused.not-runnable", { experimentId: "parting-the-waters", params: {} }],
  ["refused.living-continuum-outside-candidate", { experimentId: "living-continuum-a", params: { epsRe: 2.4025, epsLoss: 0, x: 2.5 } }],
];
const lines: string[] = ["# Example payloads (presentation contract)", "", "| file | experiment | status | tier / solver status | validator |", "|---|---|---|---|---|"];
const trunc = (r: ExperimentResult) => ({ ...r, points: r.points.map((p) => { const n = Math.min(24, p.positions.length / 3); return { ...p, label: `${p.label} [EXAMPLE TRUNCATED to ${n} of ${p.positions.length / 3} points]`, positions: p.positions.slice(0, 3 * n), channels: p.channels.map((c) => ({ ...c, values: c.values.slice(0, n) })), flags: p.flags?.map((f) => ({ ...f, values: f.values.slice(0, n) })) }; }) });
for (const [name, req] of cases) {
  const r = await runExperiment(req, { useWorker: false, ...meta }).result;
  const problems = validateResult(r);
  if (problems.length) throw new Error(`${name}: ${problems.join("; ")}`);
  const t = trunc(r);
  if (validateResult(t).length) throw new Error(`${name}: truncated example invalid`);
  // elapsed time is machine-dependent: zeroed in the archived example
  t.provenance = { ...t.provenance, elapsedMs: 0 };
  writeFileSync(new URL(`${name}.json`, out), JSON.stringify(t, null, 1) + "\n");
  lines.push(`| ${name}.json | ${r.experimentId} | ${r.status}${r.refusal ? ` (${r.refusal.code})` : ""} | ${r.qualification.tier} / ${r.qualification.status} | valid |`);
}
writeFileSync(new URL("registry.json", out), JSON.stringify(EXPERIMENTS, null, 1) + "\n");
lines.push("", "`registry.json` is the full experiment registry (descriptors) as served by `EXPERIMENTS`.");
writeFileSync(new URL("README.md", out), lines.join("\n") + "\n");
console.log(lines.join("\n"));
