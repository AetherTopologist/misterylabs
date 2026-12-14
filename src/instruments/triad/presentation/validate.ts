/**
 * Structural validation of an ExperimentResult (presentation contract 1.x). No solver imports: a presentation layer
 * can run this on any payload it receives (including the archived example payloads).
 */
import { PRESENTATION_CONTRACT_VERSION, TIERS, type ExperimentResult } from "./contract";

export function validateResult(x: unknown): string[] {
  const p: string[] = [];
  const r = x as ExperimentResult;
  if (!r || typeof r !== "object") return ["not an object"];
  if (r.contract !== PRESENTATION_CONTRACT_VERSION) p.push(`contract must be ${PRESENTATION_CONTRACT_VERSION}`);
  if (typeof r.experimentId !== "string" || !r.experimentId) p.push("experimentId required");
  if (typeof r.requestKey !== "string" || !/^[0-9a-f]{64}$/.test(r.requestKey)) p.push("requestKey must be a SHA-256 hex digest");
  if (!["ok", "refused", "cancelled"].includes(r.status)) p.push("status must be ok | refused | cancelled");
  if (r.status !== "ok" && (!r.refusal || !r.refusal.reason)) p.push("a refused or cancelled result must carry a refusal reason");
  if (r.status !== "ok" && (r.scalars?.length || r.fields?.length || r.points?.length)) p.push("a refused or cancelled result must not carry partial outputs");
  if (!r.qualification || !(TIERS as readonly string[]).includes(r.qualification.tier) || typeof r.qualification.status !== "string" || !Array.isArray(r.qualification.lines)) p.push("qualification {tier, status, lines} required");
  if (!Array.isArray(r.banners)) p.push("banners required");
  if (!r.provenance || r.provenance.contract !== PRESENTATION_CONTRACT_VERSION || !r.provenance.adapter) p.push("provenance {contract, adapter} required");
  for (const s of r.scalars ?? []) {
    if (!s.key || typeof s.label !== "string" || typeof s.unit !== "string") p.push(`scalar ${s.key}: key, label, unit required`);
    if (!(s.value === null || Number.isFinite(s.value))) p.push(`scalar ${s.key}: value must be finite or null`);
  }
  for (const f of r.fields ?? []) {
    if (!(f.nu > 0 && f.nv > 0) || f.values.length !== f.nu * f.nv) p.push(`field ${f.key}: values must have nu × nv entries`);
    if (f.mask && f.mask.length !== f.values.length) p.push(`field ${f.key}: mask length mismatch`);
    if (f.mask && !f.maskMeaning) p.push(`field ${f.key}: mask needs maskMeaning`);
    if (!f.unit || !f.scaleGroup || !f.provenance) p.push(`field ${f.key}: unit, scaleGroup, provenance required`);
    if (f.values.some((v) => !Number.isFinite(v))) p.push(`field ${f.key}: non-finite value`);
  }
  for (const s of r.points ?? []) {
    const n = s.positions.length / 3;
    if (!Number.isInteger(n)) p.push(`points ${s.key}: positions must be xyz triples`);
    for (const c of s.channels) if (c.values.length !== n) p.push(`points ${s.key}/${c.key}: one value per point`);
    for (const g of s.flags ?? []) if (g.values.length !== n) p.push(`points ${s.key}/${g.key}: one flag per point`);
  }
  if (r.snapshotId !== undefined && !/^[0-9a-f]{64}$/.test(r.snapshotId)) p.push("snapshotId must be a SHA-256 hex digest");
  return p;
}
