/**
 * CC-R3-A The Living Continuum, stage A — the one-way electromagnetic → thermal run used by the Bureau card and by the
 * presentation contract (CC-SEAL-R1 moved it here from FiniteRegionCard.tsx so that no presentation component holds
 * physics). Heat conduction only, in a STATIONARY material; no temperature feedback into permittivity; no motion,
 * ionization or plasma.
 *
 * Gate: only a mode-B finite-region result whose status is "CANDIDATE DOMAIN" (checked against Mie in the same solve)
 * may be imported. Its total absorbed power is the holdout-qualified observable (Q_abs 70/70); its spatial
 * distribution is not qualified cell by cell (surface cells, C4 holdout §3).
 */
import { Z0 } from "./fields";
import type { FrResult } from "./finiteRegionView";
import { importAbsorption, runThermal, THERMAL_FIXTURES, type ThermalLedger } from "./thermal";

export type LivingContinuumInput = {
  /** declared incident field amplitude (peak, V/m) */
  E0: number;
  /** simulated duration (h) */
  hours: number;
  /** convective coefficient to 300 K on exposed faces (W/(m²·K)); 0 = insulated */
  hConv: number;
  /** Crank–Nicolson steps (default 48) */
  steps?: number;
};
export type LivingContinuumRun = {
  ok: boolean;
  refused?: string;
  /** temperature rise per cell (K) */
  dT: Float64Array;
  ledger: ThermalLedger | null;
  /** power imported from the absorption density (W) */
  powerW: number;
  /** absorbed power from the EM ledger's cell-field volume integral at the same E0 (W): an independent check */
  emPowerW: number;
  fixture: { name: "syntheticDielectric"; rho: number; cp: number; k: number; synthetic: true };
  T0: number;
};

const T_AMBIENT = 300;

export function livingContinuumAllowed(r: FrResult): string | null {
  if (!r.ok || r.N === 0) return "no solved finite-region result";
  if (r.spec.mode !== "sphere-vs-mie" || r.qualification.status !== "CANDIDATE DOMAIN")
    return `only a mode-B snapshot inside the C4 candidate domain (checked against Mie in the same solve) may be imported; this result is "${r.qualification.status}"`;
  return null;
}

export function runLivingContinuum(r: FrResult, inp: LivingContinuumInput): LivingContinuumRun {
  const fx = THERMAL_FIXTURES.syntheticDielectric;
  const fixture = { name: "syntheticDielectric" as const, ...fx, synthetic: true as const };
  const refused = livingContinuumAllowed(r) ?? (!(inp.E0 > 0) ? "declare a positive field scale E0 (V/m)" : !(inp.hours > 0) ? "declare a positive duration" : !(inp.hConv >= 0) ? "h_conv must be ≥ 0" : null);
  if (refused) return { ok: false, refused, dT: new Float64Array(0), ledger: null, powerW: NaN, emPowerW: NaN, fixture, T0: T_AMBIENT };
  const N = r.N;
  const steps = inp.steps ?? 48;
  const idx = new Int32Array(3 * N);
  for (let j = 0; j < N; j++) for (let a = 0; a < 3; a++) idx[3 * j + a] = Math.round((r.cells.pos[3 * j + a] - r.cells.pos[a]) / r.d);
  const imp = importAbsorption({ status: r.qualification.status, d: r.d, idx, absDensity: r.cells.absDensity }, inp.E0);
  const grid = {
    h: r.d, idx,
    rho: new Float64Array(N).fill(fx.rho), cp: new Float64Array(N).fill(fx.cp), k: new Float64Array(N).fill(fx.k),
    bc: inp.hConv > 0 ? { kind: "convective" as const, h: inp.hConv, Tinf: T_AMBIENT } : { kind: "insulated" as const },
  };
  const run = runThermal({ grid, T0: T_AMBIENT, q: imp.q, dt: (inp.hours * 3600) / steps, steps, theta: 0.5 });
  const cabsV = r.ledger.find((l) => l.label.startsWith("C_abs (cell-field"))?.value ?? NaN;
  return { ok: true, dT: Float64Array.from(run.T, (T) => T - T_AMBIENT), ledger: run.ledger, powerW: imp.powerW, emPowerW: (cabsV * inp.E0 * inp.E0) / (2 * Z0), fixture, T0: T_AMBIENT };
}
