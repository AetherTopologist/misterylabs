/**
 * CC-R2-C4 The Finite Region Bureau — pure compute for the card (runs in a Web Worker in the browser, directly in
 * tests). Modes:
 *   A "mie"            analytical Mie sphere (C3-A reference);
 *   B "sphere-vs-mie"  coupled-dipole sphere compared with Mie at identical points;
 *   C "shape"          prescribed finite geometries (no independent reference);
 *   D "triad"          reduced-electrical-size TRIAD reference (engine source snapshot, read-only).
 * NO INTERPOLATION: slices are lattice-aligned; a slice point that coincides with a solved cell shows the solved
 * macroscopic cell field; every other point is evaluated by direct sum of the solved dipoles (or analytically in
 * mode A). Energy flux ½Re(Ẽ × H̃*) is evaluated outside the material only (vacuum exterior).
 * The material is prescribed and stationary: NO MATERIAL MOTION IS COMPUTED.
 */
import { C_, type Cx } from "./interface";
import { EPS0, MU0 } from "./fields";
import { voxelize, type Shape } from "./finiteRegion";
import { mieSolve, type MieSolution } from "./mie";
import { mieCartesian } from "./finiteRegionCompare";
import {
  ddaCabsVolume, ddaCellField, ddaCsca, ddaLocalField, ddaScatteredEH, ddaSolve, incidentEH,
  type DdaSolution, type Incident, type Polarizability, type V3,
} from "./volumeIntegral";
import { feasibility, type Feasibility } from "./finiteRegionDiagnostics";

const { cx, add, sub } = C_;
const C0 = 1 / Math.sqrt(MU0 * EPS0);

export type FrMode = "mie" | "sphere-vs-mie" | "shape" | "triad";
export type SlicePlane = "xy" | "xz" | "yz";
export type FrIncidence = "z-x" | "z-y" | "x-z";
export type FrSpec = {
  mode: FrMode;
  epsRe: number;
  epsIm: number; // ≤ 0 (passive, e^{+jωt})
  /** modes A–C: size parameter k0·a_eff with a_eff = 1 m */
  x: number;
  shape: Shape;
  nAcross: number;
  polarizability: Polarizability;
  incidence: FrIncidence;
  slice: SlicePlane;
  /** mode D only */
  triad?: { dipoles: { r: V3; p: Cx[] }[]; centre: V3; orient: [V3, V3, V3]; freqHz: number; formationDiameterM: number };
};

export type FrQualification = { status: "CANDIDATE DOMAIN" | "REFERENCE" | "NOT QUALIFIED" | "NO INDEPENDENT REFERENCE" | "REFUSED"; lines: string[] };

export type FrResult = {
  ok: boolean;
  refused?: string;
  spec: FrSpec;
  N: number;
  iterations: number;
  residuals: number[];
  trueResidual: number;
  elapsedMs: number;
  k0: number;
  d: number;
  /** cells: positions, dipoles (6 per cell, re/im interleaved), local-field split, macroscopic field, absorption */
  cells: { pos: Float64Array; p: Float64Array; eInc: Float64Array; eOthers: Float64Array; eLocal: Float64Array; eCell: Float64Array; absDensity: Float64Array; surface: Uint8Array };
  slice: {
    plane: SlicePlane; nu: number; nv: number; u0: number; v0: number; h: number; w0: number;
    inside: Uint8Array; eTot: Float64Array; eInc: Float64Array; eSca: Float64Array; eRef: Float64Array | null;
    /** in-plane time-averaged Poynting components (W/m²) and magnitude; NaN inside the material */
    su: Float64Array; sv: Float64Array; sAbs: Float64Array;
  } | null;
  ledger: { label: string; value: number; unit: string; kind: "computed" | "independent" | "reference" | "residual" }[];
  qualification: FrQualification;
  feasibility: Feasibility[];
  sources: V3[];
};

const LIMIT_N = 12000;

const incidence = (inc: FrIncidence): { dir: V3; pol: Cx[] } =>
  inc === "z-x" ? { dir: [0, 0, 1], pol: [cx(1), cx(0), cx(0)] } : inc === "z-y" ? { dir: [0, 0, 1], pol: [cx(0), cx(1), cx(0)] } : { dir: [1, 0, 0], pol: [cx(0), cx(0), cx(1)] };

const put = (arr: Float64Array, k: number, v: Cx[]) => { for (let a = 0; a < 3; a++) { arr[6 * k + 2 * a] = v[a].re; arr[6 * k + 2 * a + 1] = v[a].im; } };
const empty = (spec: FrSpec, refused: string, feas: Feasibility[] = []): FrResult => ({
  ok: false, refused, spec, N: 0, iterations: 0, residuals: [], trueResidual: NaN, elapsedMs: 0, k0: 0, d: 0,
  cells: { pos: new Float64Array(0), p: new Float64Array(0), eInc: new Float64Array(0), eOthers: new Float64Array(0), eLocal: new Float64Array(0), eCell: new Float64Array(0), absDensity: new Float64Array(0), surface: new Uint8Array(0) },
  slice: null, ledger: [], qualification: { status: "REFUSED", lines: [refused] }, feasibility: feas, sources: [],
});

/**
 * CANDIDATE domain (CC-SEAL-R1 terminology: this was labelled "qualified" in C4, which overstated it). C3 declared |m| ≤ 1.6, |m|kd ≤ 0.5, ≥ 16 cells. The CC-R2-C4 pre-registered holdout FAILED inside
 * that domain (case H5, m = 1.55, x = 2.5: ΔQ_ext up to −4.9 % at |m|kd 0.48 and −2.5 % at 0.32), so the label is
 * NARROWED to |m|kd ≤ 0.3, where every holdout variant stayed within 0.94 %. The narrowing is chosen from holdout
 * data (post hoc) and is itself not yet validated on a fresh holdout, so results inside it carry the status
 * "CANDIDATE DOMAIN", never "QUALIFIED". The only finite-region observable that passed the pre-registered holdout across
 * the whole C3 domain is the absorption efficiency Q_abs (70/70). It is never widened here.
 */
export const CANDIDATE_DOMAIN = { absM: 1.6, absMkd: 0.3, minCells: 16 } as const;
export function inCandidateDomain(absM: number, kd: number, nAcross: number) {
  return absM <= CANDIDATE_DOMAIN.absM && absM * kd <= CANDIDATE_DOMAIN.absMkd && nAcross >= CANDIDATE_DOMAIN.minCells;
}

export function computeFiniteRegion(spec: FrSpec, onIteration?: (it: number, r: number) => boolean | void): FrResult {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const eps = cx(spec.epsRe, spec.epsIm);
  if (spec.epsIm > 0) return empty(spec, "active material (Im ε > 0 in e^{+jωt}) refused");
  if (!(spec.epsRe > 0)) return empty(spec, "Re ε ≤ 0 (metal- or plasma-like region) refused: the CM self term is not qualified there");
  const absM = Math.sqrt(Math.hypot(spec.epsRe, spec.epsIm));
  const feas: Feasibility[] = [];
  let k0 = spec.x;
  let shape: Shape = spec.mode === "mie" || spec.mode === "sphere-vs-mie" ? { kind: "sphere", r: 1 } : spec.shape;
  let inc: Incident;
  let centre: V3 = [0, 0, 0];
  const pw = incidence(spec.incidence);
  if (spec.mode === "triad") {
    const t = spec.triad;
    if (!t) return empty(spec, "no engine source snapshot");
    feas.push(feasibility(100e6, t.formationDiameterM, Math.max(1, absM)));
    feas.push(feasibility(t.freqHz, t.formationDiameterM, Math.max(1, absM)));
    if (t.freqHz > 10e6) return empty(spec, `operating point ${(t.freqHz / 1e6).toFixed(0)} MHz refused in the browser: only reduced-electrical-size references (≤ 10 MHz) are offered`, feas);
    k0 = (2 * Math.PI * t.freqHz) / C0;
    inc = { kind: "dipoles", dipoles: t.dipoles };
    centre = t.centre;
    shape = spec.shape;
  } else inc = { kind: "plane", dir: pw.dir, pol: pw.pol };
  feas.unshift(feasibility((k0 * C0) / (2 * Math.PI), 2 * Math.cbrt((3 / (4 * Math.PI)) * shapeVol(shape)), Math.max(1, absM)));

  const sources: V3[] = inc.kind === "dipoles" ? inc.dipoles.map((d) => d.r) : [];
  let mie: MieSolution | null = null;
  if (spec.mode === "mie" || spec.mode === "sphere-vs-mie") mie = mieSolve({ a: 1, k0, epsS: eps });

  /* ---------------- mode A: analytical only */
  if (spec.mode === "mie") {
    const m = mie!;
    const slice = buildSlice(spec.slice, 1, 1 / 12, [0, 0, 0], () => false, (r) => {
      const E = mieCartesian(m, r, pw.dir, pw.pol, "total"), Ei = mieCartesian(m, r, pw.dir, pw.pol, "incident");
      const H = Math.hypot(...r) > 1 ? mieCartesian(m, r, pw.dir, pw.pol, "total", [0, 0, 0], "H") : null;
      return { E, Ei, H, inside: Math.hypot(...r) <= 1 };
    }, null);
    return {
      ...empty(spec, ""), ok: true, refused: undefined, k0, d: 1 / 12, slice, feasibility: feas,
      elapsedMs: now() - t0,
      ledger: [
        { label: "Q_ext (Mie series)", value: m.Qext, unit: "", kind: "reference" },
        { label: "Q_sca (Mie series)", value: m.Qsca, unit: "", kind: "reference" },
        { label: "Q_abs = Q_ext − Q_sca", value: m.QabsIdentity, unit: "", kind: "reference" },
        { label: "asymmetry g", value: m.g, unit: "", kind: "reference" },
      ],
      qualification: { status: "REFERENCE", lines: ["ANALYTICAL REFERENCE: homogeneous sphere, plane-wave incidence (C3-A, compared with miepython)", "fields inside and outside are the analytical series, evaluated pointwise (no interpolation)"] },
    };
  }

  /* ---------------- modes B–D: coupled-dipole solve */
  const L = voxelize({ shape, eps, nAcross: spec.nAcross, centre, orient: spec.mode === "triad" ? spec.triad!.orient : undefined });
  const kd = k0 * L.d;
  if (L.eps.length > LIMIT_N) return empty(spec, `${L.eps.length} cells exceed the browser limit of ${LIMIT_N}`, feas);
  if (absM * kd > 1) return empty(spec, `|m|kd = ${(absM * kd).toFixed(2)} > 1: the lattice does not resolve the material wavelength`, feas);
  if (inc.kind === "dipoles") {
    for (const r of sources) for (let j = 0; j < L.eps.length; j++) {
      const q = [0, 1, 2].map((a) => L.origin[a] + L.idx[3 * j + a] * L.d);
      if (Math.hypot(q[0] - r[0], q[1] - r[1], q[2] - r[2]) < 2 * L.d) return empty(spec, "a source lies inside or within 2 cells of the region: refused (sources must be excluded)", feas);
    }
  }
  const s = ddaSolve({ lattice: L, k0, incident: inc, polarizability: spec.polarizability, tol: 1e-10, onIteration });
  if (!s.ok) return empty(spec, s.refused ?? "solver refused", feas);
  const N = s.N;
  const w = k0 * C0;
  const cells = {
    pos: s.pos, p: s.p, eInc: new Float64Array(6 * N), eOthers: new Float64Array(6 * N), eLocal: new Float64Array(6 * N),
    eCell: new Float64Array(6 * N), absDensity: new Float64Array(N), surface: new Uint8Array(N),
  };
  const occ = new Set<string>();
  const key = (a: number, b: number, c: number) => `${a},${b},${c}`;
  for (let j = 0; j < N; j++) occ.add(key(L.idx[3 * j], L.idx[3 * j + 1], L.idx[3 * j + 2]));
  for (let j = 0; j < N; j++) {
    const lf = ddaLocalField(s, j);
    put(cells.eInc, j, lf.inc); put(cells.eOthers, j, lf.others); put(cells.eLocal, j, lf.total);
    const E = ddaCellField(s, j);
    put(cells.eCell, j, E);
    cells.absDensity[j] = 0.5 * w * EPS0 * -L.eps[j].im * E.reduce((acc, c) => acc + c.re * c.re + c.im * c.im, 0);
    const [a, b, c] = [L.idx[3 * j], L.idx[3 * j + 1], L.idx[3 * j + 2]];
    cells.surface[j] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([u, v, z]) => !occ.has(key(a + u, b + v, c + z))) ? 1 : 0;
  }
  // slice: lattice-aligned through the lattice plane nearest the centre
  const cellAt = new Map<string, number>();
  for (let j = 0; j < N; j++) cellAt.set(key(L.idx[3 * j], L.idx[3 * j + 1], L.idx[3 * j + 2]), j);
  const toIdx = (r: V3) => [0, 1, 2].map((a) => Math.round((r[a] - L.origin[a]) / L.d));
  const half = (Math.max(...L.n) * L.d) / 2;
  const slice = buildSlice(spec.slice, half, L.d, snapToLattice(centre, L), (r) => cellAt.has(key(...(toIdx(r) as [number, number, number]))), (r) => {
    const id = toIdx(r);
    const j = cellAt.get(key(id[0], id[1], id[2]));
    if (j !== undefined) {
      const E = ddaCellField(s, j);
      const Ei = [0, 1, 2].map((a) => cx(s.einc[6 * j + 2 * a], s.einc[6 * j + 2 * a + 1]));
      return { E, Ei, H: null, inside: true };
    }
    const sc = ddaScatteredEH(s, r), ic = incidentEH(s, r);
    return { E: sc.E.map((e, a) => add(e, ic.E[a])), Ei: ic.E, H: sc.H.map((h, a) => add(h, ic.H[a])), inside: false };
  }, mie ? (r: V3) => mieCartesian(mie!, r, pw.dir, pw.pol, "total") : null);

  const Csca = ddaCsca(s, 24, 36);
  const Cabs = s.CabsDipole, CabsV = ddaCabsVolume(s);
  const isPlane = inc.kind === "plane";
  const Iinc = 1 / (2 * Math.sqrt(MU0 / EPS0)); // normalization used by ddaSolve (|E0| = 1 or unit for dipoles)
  const ledger: FrResult["ledger"] = isPlane
    ? [
        { label: "C_ext (forward / optical-theorem form, from p̃)", value: s.Cext, unit: "m²", kind: "computed" },
        { label: "C_sca (far-field angular integral)", value: Csca, unit: "m²", kind: "independent" },
        { label: "C_abs (dipole form)", value: Cabs, unit: "m²", kind: "computed" },
        { label: "C_abs (cell-field volume integral)", value: CabsV, unit: "m²", kind: "independent" },
        { label: "energy balance (C_ext − C_abs − C_sca)/C_ext", value: (s.Cext - Cabs - Csca) / s.Cext, unit: "", kind: "residual" },
        { label: "true linear residual ‖b − Ax‖/‖b‖", value: s.trueResidual, unit: "", kind: "residual" },
      ]
    : [
        { label: "power extinguished from the fixed-moment field", value: s.Cext * Iinc, unit: "W", kind: "computed" },
        { label: "power scattered (far-field integral)", value: Csca * Iinc, unit: "W", kind: "independent" },
        { label: "power absorbed in the region (dipole form)", value: Cabs * Iinc, unit: "W", kind: "computed" },
        { label: "power absorbed (cell-field volume integral)", value: CabsV * Iinc, unit: "W", kind: "independent" },
        { label: "energy balance (P_ext − P_abs − P_sca)/P_ext", value: (s.Cext - Cabs - Csca) / s.Cext, unit: "", kind: "residual" },
        { label: "true linear residual ‖b − Ax‖/‖b‖", value: s.trueResidual, unit: "", kind: "residual" },
        { label: "source loading / back-reaction", value: NaN, unit: "", kind: "computed" },
      ];
  const qual: FrQualification = { status: "NOT QUALIFIED", lines: [] };
  const dom = inCandidateDomain(absM, kd, spec.nAcross);
  if (spec.mode === "sphere-vs-mie") {
    const m = mie!;
    const dQ = s.Cext / Math.PI / m.Qext - 1;
    ledger.push({ label: "Mie Q_ext", value: m.Qext, unit: "", kind: "reference" }, { label: "reference discrepancy ΔQ_ext", value: dQ, unit: "", kind: "residual" });
    qual.status = dom ? "CANDIDATE DOMAIN" : "NOT QUALIFIED";
    qual.lines.push(dom ? `inside the post-hoc C4 CANDIDATE domain (|m| ≤ 1.6, |m|kd ≤ 0.3, ≥ 16 cells; |m|kd here ${(absM * kd).toFixed(2)}); not yet validated on a fresh holdout. Holdout rows inside it stayed within 0.94 % on Q_ext; this solve's own Mie discrepancy is in the ledger` : `outside the C4 domain (|m|kd here ${(absM * kd).toFixed(2)}; C4 holdout failed at |m|kd 0.32–0.48): shown for study, not qualified`);
    qual.lines.push("total absorbed power: Q_abs passed the pre-registered C4 holdout in 70/70 variants (the one holdout-qualified finite-region observable); its SPATIAL distribution inherits the local-field caveat below");
    qual.lines.push("local fields: interior RMS within 4.5 % of |E0| in the holdout (|m|kd ≤ 0.3), but SURFACE cells reach 24 % and the 3 % near-field criterion was NOT met (up to 6.9 %); see the difference view");
  } else if (spec.mode === "shape") {
    qual.status = dom ? "NO INDEPENDENT REFERENCE" : "NOT QUALIFIED";
    qual.lines.push(dom ? "numerical result inside the sphere candidate domain; no independent reference exists for this shape" : "outside the candidate domain");
    qual.lines.push("thin dimensions need ≥ 8 cells (C4 spheroid holdout passed at ≥ 8 thin-axis cells, Rayleigh regime only)");
  } else {
    qual.status = dom ? "NO INDEPENDENT REFERENCE" : "NOT QUALIFIED";
    qual.lines.push("REDUCED ELECTRICAL SIZE reference: not the 100 MHz operating point (refused, see feasibility)");
    qual.lines.push("fixed impressed moments; no source loading or back-reaction; prescribed region, NOT AIR unless declared");
  }
  qual.lines.push("prescribed, stationary material: NO MATERIAL MOTION COMPUTED");
  qual.lines.push(`grid placement / orientation can move Q_ext by up to 1.4 % at 16 cells (C4 holdout invariance check)`);
  return { ok: true, spec, N, iterations: s.iterations, residuals: s.residuals, trueResidual: s.trueResidual, elapsedMs: now() - t0, k0, d: L.d, cells, slice, ledger, qualification: qual, feasibility: feas, sources };
}

function now() { return typeof performance !== "undefined" ? performance.now() : Date.now(); }
function shapeVol(s: Shape) {
  switch (s.kind) {
    case "sphere": return (4 / 3) * Math.PI * s.r ** 3;
    case "ellipsoid": return (4 / 3) * Math.PI * s.a * s.b * s.c;
    case "cylinder": return Math.PI * s.r * s.r * s.h;
    case "box": return s.lx * s.ly * s.lz;
    case "shell": return (4 / 3) * Math.PI * (s.rOut ** 3 - s.rIn ** 3);
  }
}
function snapToLattice(c: V3, L: { origin: V3; d: number; n: [number, number, number] }): V3 {
  return [0, 1, 2].map((a) => L.origin[a] + Math.round((c[a] - L.origin[a]) / L.d) * L.d) as V3;
}

type Sample = { E: Cx[]; Ei: Cx[]; H: Cx[] | null; inside: boolean };
function buildSlice(plane: SlicePlane, half: number, h: number, c: V3, _isCell: (r: V3) => boolean, f: (r: V3) => Sample, ref: ((r: V3) => Cx[]) | null): NonNullable<FrResult["slice"]> {
  const [ua, va, wa] = plane === "xy" ? [0, 1, 2] : plane === "xz" ? [0, 2, 1] : [1, 2, 0];
  const steps = Math.min(30, Math.ceil((1.6 * half) / h));
  const nu = 2 * steps + 1, nv = nu, M = nu * nv;
  const out = {
    plane, nu, nv, u0: c[ua] - steps * h, v0: c[va] - steps * h, h, w0: c[wa],
    inside: new Uint8Array(M), eTot: new Float64Array(6 * M), eInc: new Float64Array(6 * M), eSca: new Float64Array(6 * M),
    eRef: ref ? new Float64Array(6 * M) : null, su: new Float64Array(M), sv: new Float64Array(M), sAbs: new Float64Array(M),
  };
  for (let jv = 0; jv < nv; jv++) for (let iu = 0; iu < nu; iu++) {
    const k = jv * nu + iu;
    const r: V3 = [0, 0, 0];
    r[ua] = out.u0 + iu * h; r[va] = out.v0 + jv * h; r[wa] = c[wa];
    const smp = f(r);
    out.inside[k] = smp.inside ? 1 : 0;
    put(out.eTot, k, smp.E); put(out.eInc, k, smp.Ei); put(out.eSca, k, smp.E.map((e, a) => sub(e, smp.Ei[a])));
    if (ref && out.eRef) put(out.eRef, k, ref(r));
    if (smp.H && !smp.inside) {
      const E = smp.E, H = smp.H;
      // S = ½ Re(E × H*)
      const S = [0, 1, 2].map((a) => {
        const b = (a + 1) % 3, d = (a + 2) % 3;
        return 0.5 * (E[b].re * H[d].re + E[b].im * H[d].im - (E[d].re * H[b].re + E[d].im * H[b].im));
      });
      out.su[k] = S[ua]; out.sv[k] = S[va]; out.sAbs[k] = Math.hypot(S[0], S[1], S[2]);
    } else { out.su[k] = NaN; out.sv[k] = NaN; out.sAbs[k] = NaN; }
  }
  return out;
}

export const FR_DEFAULT: FrSpec = { mode: "sphere-vs-mie", epsRe: 2.25, epsIm: -0.1, x: 1, shape: { kind: "sphere", r: 1 }, nAcross: 16, polarizability: "cm-rr", incidence: "z-x", slice: "xz" };

export const FR_BANNER = [
  "PRESCRIBED FINITE REGION · STATIONARY MATERIAL · NO MATERIAL MOTION COMPUTED",
  "Arrows are electromagnetic energy flux, not air flow. Cells are discretized material elements, not molecules.",
] as const;

export type { DdaSolution };
