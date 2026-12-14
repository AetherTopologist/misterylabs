/**
 * Adapters: solver results → presentation contract. They RE-EXPRESS what the solvers computed (vector magnitudes,
 * phases, unit labels, stable keys); they never compute physics. Every number in an ExperimentResult is either a
 * solver output, a norm/argument of one, or a declared input.
 */
import { BOUNDARY_PRESETS, boundaryView, presetState, type BoundaryPresetId } from "../sim/boundaryView";
import { buildSnapshot, canonicalJson, sha256Hex } from "../sim/constitutiveSnapshot";
import type { Shape } from "../sim/finiteRegion";
import { computeFiniteRegion, FR_BANNER, FR_DEFAULT, type FrResult, type FrSpec } from "../sim/finiteRegionView";
import { runLivingContinuum, type LivingContinuumRun } from "../sim/livingContinuum";
import {
  PRESENTATION_CONTRACT_VERSION,
  type ExperimentRequest, type ExperimentResult, type FieldSample, type PointSet, type ResultQualification, type Scalar, type Tier,
} from "./contract";
import { experimentById } from "./registry";

/** Stale-result key: SHA-256 of the canonical request (experiment, preset, parameters). */
export function requestKey(req: ExperimentRequest): string {
  return sha256Hex(canonicalJson({ contract: PRESENTATION_CONTRACT_VERSION, experimentId: req.experimentId, presetId: req.presetId ?? null, params: req.params }));
}
/** True when a result no longer matches the request the presentation is currently showing. */
export const isStale = (result: Pick<ExperimentResult, "requestKey">, current: ExperimentRequest) => result.requestKey !== requestKey(current);

/** Resolve preset + overrides into a full parameter set (defaults from the registry). */
export function resolveParams(req: ExperimentRequest): Record<string, number | string> {
  const d = experimentById(req.experimentId);
  if (!d) throw new Error(`unknown experiment ${req.experimentId}`);
  const out: Record<string, number | string> = {};
  for (const p of d.params) out[p.key] = p.default;
  const preset = req.presetId ? d.presets.find((p) => p.id === req.presetId) : undefined;
  if (req.presetId && !preset) throw new Error(`unknown preset ${req.presetId} for ${req.experimentId}`);
  Object.assign(out, preset?.params ?? {}, req.params);
  return out;
}

/** Matched-volume mode-C geometries (same values as the Bureau card). */
export const FR_SHAPES: Record<string, Shape> = {
  sphere: { kind: "sphere", r: 1 },
  prolate: { kind: "ellipsoid", a: 0.794, b: 0.794, c: 1.587 },
  oblate: { kind: "ellipsoid", a: 1.26, b: 1.26, c: 0.63 },
  cylinder: { kind: "cylinder", r: 0.874, h: 1.747 },
  box: { kind: "box", lx: 2.32, ly: 2.32, lz: 0.776 },
  shell: { kind: "shell", rOut: 1.084, rIn: 0.65 },
};

export function frSpecFromParams(p: Record<string, number | string>): FrSpec {
  const mode = String(p.mode ?? FR_DEFAULT.mode) as FrSpec["mode"];
  if (mode === "triad") throw new Error("mode D needs the engine source snapshot: Bureau only");
  const shape = mode === "shape" ? FR_SHAPES[String(p.shape ?? "sphere")] : FR_SHAPES.sphere;
  if (!shape) throw new Error(`unknown shape ${p.shape}`);
  return {
    ...FR_DEFAULT,
    mode,
    epsRe: Number(p.epsRe ?? FR_DEFAULT.epsRe),
    epsIm: -Math.abs(Number(p.epsLoss ?? -FR_DEFAULT.epsIm)),
    x: Number(p.x ?? FR_DEFAULT.x),
    nAcross: Number(p.nAcross ?? FR_DEFAULT.nAcross),
    shape,
    polarizability: (p.polarizability ?? FR_DEFAULT.polarizability) as FrSpec["polarizability"],
    incidence: (p.incidence ?? FR_DEFAULT.incidence) as FrSpec["incidence"],
    slice: (p.slice ?? FR_DEFAULT.slice) as FrSpec["slice"],
  };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const norm6 = (a: Float64Array, k: number) => Math.sqrt(a[6 * k] ** 2 + a[6 * k + 1] ** 2 + a[6 * k + 2] ** 2 + a[6 * k + 3] ** 2 + a[6 * k + 4] ** 2 + a[6 * k + 5] ** 2);
const round = (v: number) => (Number.isFinite(v) ? Number(v.toPrecision(7)) : null);

/** Map the solver's status word to the contract tier (never upgrades). */
export function tierOfStatus(status: string): Tier {
  switch (status) {
    case "REFERENCE": return "reference-qualified";
    case "CANDIDATE DOMAIN": return "candidate-domain";
    case "NO INDEPENDENT REFERENCE": return "implemented";
    case "NOT QUALIFIED": return "implemented";
    default: return "implemented";
  }
}

function provenance(experimentId: string, adapter: string, modules: string[], elapsedMs: number, commit?: string) {
  return { contract: PRESENTATION_CONTRACT_VERSION, experimentId, adapter, solverModules: modules, ...(commit ? { commit } : {}), elapsedMs };
}

export function refusedResult(req: ExperimentRequest, code: "refused" | "cancelled" | "invalid-request" | "not-runnable", reason: string, extra: Partial<ExperimentResult> = {}): ExperimentResult {
  return {
    contract: PRESENTATION_CONTRACT_VERSION, experimentId: req.experimentId, requestKey: requestKey(req),
    status: code === "cancelled" ? "cancelled" : "refused", refusal: { code, reason },
    scalars: [], fields: [], points: [], qualification: { tier: experimentById(req.experimentId)?.tier ?? "not-implemented", status: code === "cancelled" ? "CANCELLED" : "REFUSED", lines: [reason] },
    provenance: provenance(req.experimentId, "presentation/adapters.ts", [], 0), banners: experimentById(req.experimentId)?.mustLabel ?? [], ...extra,
  };
}

export type AdapterOptions = { commit?: string; createdUtc?: string; includePoints?: boolean };

/** FrResult → contract. */
export function finiteRegionToResult(req: ExperimentRequest, r: FrResult, opt: AdapterOptions = {}): ExperimentResult {
  const modules = experimentById("finite-region")!.sources;
  if (!r.ok) return refusedResult(req, r.refused === "cancelled" ? "cancelled" : "refused", r.refused ?? "refused", { provenance: provenance(req.experimentId, "presentation/adapters.ts#finiteRegionToResult", modules, r.elapsedMs, opt.commit) });
  const L = (prefix: string) => r.ledger.find((l) => l.label.startsWith(prefix))?.value ?? NaN;
  const absM = Math.sqrt(Math.hypot(r.spec.epsRe, r.spec.epsIm));
  const scalars: Scalar[] = r.ledger.map((l) => ({ key: slug(l.label), label: l.label, value: round(l.value), unit: l.unit, kind: l.kind }));
  const area = Math.PI; // a_eff = 1 m by definition of x in modes A–C
  if (r.spec.mode === "mie") {
    scalars.push({ key: "Qext", label: "extinction efficiency (Mie)", value: round(L("Q_ext (Mie")), unit: "", kind: "reference" });
    scalars.push({ key: "Qsca", label: "scattering efficiency (Mie)", value: round(L("Q_sca (Mie")), unit: "", kind: "reference" });
    scalars.push({ key: "Qabs", label: "absorption efficiency (Mie)", value: round(L("Q_abs = Q_ext")), unit: "", kind: "reference" });
  } else {
    scalars.push(
      { key: "Qext", label: "extinction efficiency (DDA, C_ext/πa_eff²)", value: round(L("C_ext") / area), unit: "", kind: "computed" },
      { key: "Qabs", label: "absorption efficiency (DDA, volume integral)", value: round(L("C_abs (cell-field") / area), unit: "", kind: "independent" },
      { key: "Qsca", label: "scattering efficiency (DDA, far-field integral)", value: round(L("C_sca") / area), unit: "", kind: "independent" },
      { key: "Pabs", label: "power absorbed at |E0| = 1 V/m", value: round(L("power absorbed (cell-field")), unit: "W", kind: "independent" },
      { key: "balance", label: "energy balance residual", value: round(L("energy balance")), unit: "", kind: "residual" },
      { key: "residual", label: "true linear residual", value: round(r.trueResidual), unit: "", kind: "residual" },
      { key: "absMkd", label: "|m|kd (domain coordinate)", value: round(absM * r.k0 * r.d), unit: "", kind: "input" },
      { key: "N", label: "solved cells", value: r.N, unit: "", kind: "input" },
    );
    if (r.spec.mode === "sphere-vs-mie") scalars.push({ key: "dQext", label: "reference discrepancy ΔQ_ext", value: round(L("reference discrepancy")), unit: "", kind: "residual" });
  }
  const fields: FieldSample[] = [];
  const s = r.slice;
  if (s) {
    const M = s.nu * s.nv;
    const mask = Array.from(s.inside);
    const base = { plane: s.plane, nu: s.nu, nv: s.nv, u0: s.u0, v0: s.v0, du: s.h, dv: s.h, mask, maskMeaning: "1 = point inside the material (shows the solved cell field)" };
    const prov = r.spec.mode === "mie" ? "analytical Mie series at each point" : "solved cell field on cells; direct sum of the solved dipoles elsewhere (no interpolation)";
    const mag = (a: Float64Array) => Array.from({ length: M }, (_, k) => round(norm6(a, k)) ?? 0);
    fields.push({ key: "Etot", label: "|Ẽ| total", unit: "V/m (|E0| = 1 V/m)", values: mag(s.eTot), scaleGroup: "E", provenance: prov, ...base });
    fields.push({ key: "Einc", label: "|Ẽ| incident", unit: "V/m (|E0| = 1 V/m)", values: mag(s.eInc), scaleGroup: "E", provenance: "incident plane wave", ...base });
    fields.push({ key: "Esca", label: "|Ẽ| scattered = total − incident", unit: "V/m (|E0| = 1 V/m)", values: mag(s.eSca), scaleGroup: "E", provenance: prov, ...base });
    if (s.eRef) {
      const ref = s.eRef;
      fields.push({ key: "Eref", label: "|Ẽ| Mie reference at the same points", unit: "V/m (|E0| = 1 V/m)", values: mag(ref), scaleGroup: "E", provenance: "analytical Mie series", ...base });
      fields.push({ key: "Ediff", label: "|Ẽ_DDA − Ẽ_Mie|", unit: "V/m (|E0| = 1 V/m)", values: Array.from({ length: M }, (_, k) => round(Math.sqrt([0, 1, 2, 3, 4, 5].reduce((a, q) => a + (s.eTot[6 * k + q] - ref[6 * k + q]) ** 2, 0))) ?? 0), scaleGroup: "Ediff", provenance: "difference of the two fields above", ...base });
    }
    fields.push({ key: "Sabs", label: "|⟨S⟩| = |½Re(Ẽ×H̃*)| outside the material", unit: "W/m² (|E0| = 1 V/m)", values: Array.from(s.sAbs, (v) => round(v) ?? 0), scaleGroup: "S", provenance: "vacuum exterior only; 0 with mask = 1 inside the material (not evaluated there)", ...base });
  }
  const points: PointSet[] = [];
  if (opt.includePoints !== false && r.N > 0) {
    const c = r.cells;
    const ch = (key: string, label: string, a: Float64Array) => ({ key, label, unit: "V/m (|E0| = 1 V/m)", values: Array.from({ length: r.N }, (_, k) => round(norm6(a, k)) ?? 0) });
    points.push({
      key: "cells", label: "solved cells (effective discretized material elements, not molecules)",
      positions: Array.from(c.pos, (v) => round(v) ?? 0),
      channels: [
        ch("Einc", "|Ẽ_inc| at the cell", c.eInc), ch("Eothers", "|field from all other cells|", c.eOthers), ch("Elocal", "|local (exciting) field|", c.eLocal), ch("Ecell", "|macroscopic cell field|", c.eCell),
        { key: "p", label: "|induced dipole p̃|", unit: "C·m (|E0| = 1 V/m)", values: Array.from({ length: r.N }, (_, k) => round(norm6(c.p, k)) ?? 0) },
        { key: "absDensity", label: "absorption density ½ωε0ε″|Ẽ|²", unit: "W/m³ (|E0| = 1 V/m)", values: Array.from(c.absDensity, (v) => round(v) ?? 0) },
      ],
      flags: [{ key: "surface", values: Array.from(c.surface) }],
      provenance: "solver cell arrays (finiteRegionView.ts)",
    });
  }
  const qualification: ResultQualification = { tier: tierOfStatus(r.qualification.status), status: r.qualification.status, lines: [...r.qualification.lines] };
  let snapshotId: string | undefined;
  if (opt.commit && opt.createdUtc && r.N > 0) snapshotId = buildSnapshot(r, { commit: opt.commit, createdUtc: opt.createdUtc }).snapshotId;
  return {
    contract: PRESENTATION_CONTRACT_VERSION, experimentId: req.experimentId, requestKey: requestKey(req), status: "ok",
    scalars, fields, points, qualification, provenance: provenance(req.experimentId, "presentation/adapters.ts#finiteRegionToResult", modules, r.elapsedMs, opt.commit),
    ...(snapshotId ? { snapshotId } : {}), banners: [...FR_BANNER, ...experimentById(req.experimentId)!.mustLabel.filter((m) => !(FR_BANNER as readonly string[]).includes(m))],
  };
}

/** Living Continuum stage A → contract (needs the finite-region result it was run on). */
export function livingContinuumToResult(req: ExperimentRequest, fr: FrResult, lc: LivingContinuumRun, opt: AdapterOptions = {}): ExperimentResult {
  const modules = experimentById("living-continuum-a")!.sources;
  if (!lc.ok || !lc.ledger) return refusedResult(req, "refused", lc.refused ?? "refused", { provenance: provenance(req.experimentId, "presentation/adapters.ts#livingContinuumToResult", modules, fr.elapsedMs, opt.commit) });
  let mx = 0, mean = 0;
  for (const v of lc.dT) { mx = Math.max(mx, v); mean += v / lc.dT.length; }
  const L = lc.ledger;
  const scalars: Scalar[] = [
    { key: "powerW", label: "imported absorbed power", value: round(lc.powerW), unit: "W", kind: "computed" },
    { key: "emPowerW", label: "EM ledger absorbed power (independent)", value: round(lc.emPowerW), unit: "W", kind: "independent" },
    { key: "deposited", label: "deposited energy", value: round(L.deposited), unit: "J", kind: "computed" },
    { key: "thermalChange", label: "thermal energy change", value: round(L.thermalChange), unit: "J", kind: "computed" },
    { key: "boundaryOut", label: "heat out through the boundary", value: round(L.boundaryOut), unit: "J", kind: "computed" },
    { key: "closure", label: "ledger closure ΔU − (deposited − boundary)", value: round(L.closure), unit: "J", kind: "residual" },
    { key: "maxDT", label: "max temperature rise", value: round(mx), unit: "K", kind: "computed" },
    { key: "meanDT", label: "mean temperature rise", value: round(mean), unit: "K", kind: "computed" },
  ];
  const points: PointSet[] = [{
    key: "cells", label: "temperature rise per cell", positions: Array.from(fr.cells.pos, (v) => round(v) ?? 0),
    channels: [{ key: "dT", label: "ΔT", unit: "K", values: Array.from(lc.dT, (v) => round(v) ?? 0) }],
    flags: [{ key: "surface", values: Array.from(fr.cells.surface) }], provenance: "livingContinuum.ts (thermal.ts, Crank–Nicolson)",
  }];
  return {
    contract: PRESENTATION_CONTRACT_VERSION, experimentId: req.experimentId, requestKey: requestKey(req), status: "ok", scalars, fields: [], points,
    qualification: { tier: "candidate-domain", status: fr.qualification.status, lines: [`thermal fixture: declared SYNTHETIC (ρ = ${lc.fixture.rho}, c = ${lc.fixture.cp}, k = ${lc.fixture.k}); not a catalogued material`, "heat-conduction solver reference-qualified (CC-R3-A); total imported power inherits the holdout-qualified Q_abs; the spatial distribution inherits the candidate-domain local-field caveat", ...fr.qualification.lines] },
    provenance: provenance(req.experimentId, "presentation/adapters.ts#livingContinuumToResult", modules, fr.elapsedMs, opt.commit),
    banners: experimentById(req.experimentId)!.mustLabel,
  };
}

/** The Boundary → contract (synchronous; the solve is closed-form). */
export function boundaryToResult(req: ExperimentRequest, opt: AdapterOptions = {}): ExperimentResult {
  const p = resolveParams(req);
  const id = String(p.preset) as BoundaryPresetId;
  if (!BOUNDARY_PRESETS.some((b) => b.id === id)) return refusedResult(req, "invalid-request", `unknown boundary preset ${id}`);
  const n = Math.max(16, Math.min(150, Math.round(Number(p.grid))));
  const v = boundaryView(presetState(id), n);
  const modules = experimentById("boundary")!.sources;
  if (!v.ok || !v.ledger || !v.grid) return refusedResult(req, "refused", v.refused ?? "refused", { provenance: provenance(req.experimentId, "presentation/adapters.ts#boundaryToResult", modules, v.elapsedMs, opt.commit) });
  const g = v.grid;
  const bc = Math.max(0, ...v.residuals.flatMap((r) => [r.eT, r.hT, r.dN, r.bN]));
  const base = { plane: "x-z (z into the stack)", nu: g.nx, nv: g.nz, u0: -g.span / 2, v0: g.zMin, du: g.span / Math.max(1, g.nx - 1), dv: (g.zMax - g.zMin) / Math.max(1, g.nz - 1), mask: Array.from(g.region), maskMeaning: "region index: 0 ambient, 1 prescribed material, 2 exit / substrate" };
  const fields: FieldSample[] = [
    { key: "Etot", label: "|Ẽ| total", unit: "V/m (|E0| = 1 V/m)", values: Array.from(g.eTot, (x) => round(x) ?? 0), scaleGroup: "E", provenance: "closed-form planar solution (interface.ts)", ...base },
    { key: "Einc", label: "|Ẽ| incident", unit: "V/m (|E0| = 1 V/m)", values: Array.from(g.eInc, (x) => round(x) ?? 0), scaleGroup: "E", provenance: "closed-form planar solution (interface.ts)", ...base },
    { key: "Sabs", label: "|⟨S⟩|", unit: "W/m² (|E0| = 1 V/m)", values: Array.from(g.sAbs, (x) => round(x) ?? 0), scaleGroup: "S", provenance: "closed-form planar solution (interface.ts)", ...base },
    { key: "pAbs", label: "absorption density", unit: "W/m³ (|E0| = 1 V/m)", values: Array.from(g.pAbs, (x) => round(x) ?? 0), scaleGroup: "pAbs", provenance: "closed-form planar solution (interface.ts)", ...base },
  ];
  return {
    contract: PRESENTATION_CONTRACT_VERSION, experimentId: req.experimentId, requestKey: requestKey(req), status: "ok",
    scalars: [
      { key: "R", label: "reflectance", value: round(v.ledger.R), unit: "", kind: "computed" },
      { key: "T", label: "transmittance", value: round(v.ledger.T), unit: "", kind: "computed" },
      { key: "A", label: "absorbed fraction (volumetric quadrature)", value: round(v.ledger.sumA), unit: "", kind: "independent" },
      { key: "closure", label: "1 − R − T − A", value: round(v.ledger.closure), unit: "", kind: "residual" },
      { key: "bcMax", label: "largest boundary-condition residual", value: round(bc), unit: "", kind: "residual" },
    ],
    fields, points: [],
    qualification: { tier: id.startsWith("drude") ? "implemented" : "reference-qualified", status: id.startsWith("drude") ? "PROVISIONAL MEDIUM DATA" : "REFERENCE PRESET", lines: [v.provenance] },
    provenance: provenance(req.experimentId, "presentation/adapters.ts#boundaryToResult", modules, v.elapsedMs, opt.commit),
    banners: [...v.banner],
  };
}

export { computeFiniteRegion, runLivingContinuum };
