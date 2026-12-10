/**
 * TRIAD exchange ledgers (domain X), CC-R2-A. Types and display population only.
 *
 * A term that is not computed carries value null and a status that says why. Unimplemented terms are
 * UNAVAILABLE, never zero. Residuals that cannot be evaluated are NOT_EVALUABLE. No energy or momentum
 * closure is claimed anywhere.
 */

import { C, radiatedPower } from "./fields.ts";
import type { MediumReport, SourceState } from "./medium.ts";

export type LedgerStatus = "COMPUTED" | "ESTIMATED" | "UNIMPLEMENTED" | "NOT_EVALUABLE" | "NOT_MODELLED";

export type LedgerKind =
  | "source energy"
  | "EM absorption estimate"
  | "external ionization energy"
  | "thermal deposition"
  | "momentum"
  | "angular momentum"
  | "material transport";

export type LedgerTerm = {
  key: string;
  kind: LedgerKind;
  label: string;
  status: LedgerStatus;
  /** null whenever status is not COMPUTED or ESTIMATED. */
  value: number | null;
  unit: string;
  note: string;
};

export type LedgerReport = { terms: LedgerTerm[]; residuals: LedgerTerm[]; closure: "NOT CLAIMED" };

function term(key: string, kind: LedgerKind, label: string, status: LedgerStatus, value: number | null, unit: string, note: string): LedgerTerm {
  const computed = status === "COMPUTED" || status === "ESTIMATED";
  return { key, kind, label, status, value: computed && value !== null && Number.isFinite(value) ? value : null, unit, note };
}

/** Builds the ledger from the source state and (optionally) a Medium Gate report. Reads only. */
export function buildLedger(src: SourceState, medium: MediumReport | null): LedgerReport {
  const omega = 2 * Math.PI * src.freqHz;
  const lives = src.dipoles.filter((d) => !d.dark && d.pAmp > 0);
  const pRadKernel = lives.reduce((s, d) => s + radiatedPower(d.pAmp, omega), 0);
  const e = src.energy;
  const terms: LedgerTerm[] = [];
  if (e) {
    terms.push(
      term("eChem", "source energy", "Stored chemical energy (remaining / initial)", "COMPUTED", e.eChem, "J", `initial ${e.eChem0.toExponential(3)} J (mass × specific energy)`),
      term("pBudget", "source energy", "Power budget E₀/duration", "COMPUTED", e.pBudget, "W", "engine energy model"),
      term("pDraw", "source energy", "Electrical draw", "COMPUTED", e.pDraw, "W", e.limited ? "budget-limited" : "not limited"),
      term("eta", "source energy", "Conversion efficiency η", "COMPUTED", e.efficiency, "–", "engine parameter"),
      term("pRad", "source energy", "Radiated power (engine) = draw × η", "COMPUTED", e.pRad, "W", "engine snapshot"),
    );
  } else {
    terms.push(term("eChem", "source energy", "Source energy state", "NOT_EVALUABLE", null, "J", "Commanded fixture: no engine energy state."));
  }
  terms.push(
    term("pRadKernel", "source energy", "Σ radiated power of delivered dipoles (isolated, no mutual impedance)", "COMPUTED", pRadKernel, "W", "cross-check of the engine value; mutual coupling between emitters is not modelled"),
  );
  const pAbs = medium?.raw.pAbs ?? null;
  terms.push(
    term("pAbsLocal", "EM absorption estimate", "Local absorbed power density at the sample", pAbs === null ? "NOT_EVALUABLE" : "ESTIMATED", pAbs, "W/m³", pAbs === null ? "no medium, excluded sample, or no field" : "½ Re σ |Ẽ|² with the vacuum (prescribed) field; not self-consistent"),
    term("pAbsVol", "EM absorption estimate", "Volume-integrated absorbed power", "UNIMPLEMENTED", null, "W", "requires a field-volume integration with a self-consistent field"),
    term("ionE", "external ionization energy", "Energy to produce or sustain the prescribed n_e", "UNIMPLEMENTED", null, "W/m³", "no ionization source, rate model or attachment rate; the D0 sustaining-power figure is an illustrative calculation only"),
    term("thermal", "thermal deposition", "Gas heating", "UNIMPLEMENTED", null, "W/m³", "no electron energy balance or gas energy equation"),
    term("pc", "momentum", "Radiated momentum flux bound P_rad/c", "COMPUTED", (e ? e.pRad : pRadKernel) / C, "N", "far-field upper bound on recoil; implies no medium force"),
    term("pAbsMom", "momentum", "Local absorbed momentum density rate p_abs/c", pAbs === null ? "NOT_EVALUABLE" : "ESTIMATED", pAbs === null ? null : pAbs / C, "N/m³", "upper bound for a plane wave fully absorbed; direction not resolved"),
    term("ponder", "momentum", "Ponderomotive force density", "UNIMPLEMENTED", null, "N/m³", "requires field gradients with a self-consistent medium response"),
    term("reaction", "momentum", "Reaction on the sources / airframe", "NOT_EVALUABLE", null, "N", "no boundary (L-B) and no back-reaction"),
    term("angMom", "angular momentum", "Field or medium angular momentum transfer", "UNIMPLEMENTED", null, "N·m", "R1B angular harmonics are not OAM flux; no torque model"),
    term("transport", "material transport", "Bulk gas or charge transport", "NOT_MODELLED", null, "kg/s", "no fluid, drift or diffusion model"),
  );
  const residuals = [
    term("rEnergy", "source energy", "Energy residual (source − radiated − absorbed − deposited)", "NOT_EVALUABLE", null, "W", "absorbed, ionization and thermal terms are unavailable"),
    term("rMomentum", "momentum", "Momentum residual", "NOT_EVALUABLE", null, "N", "ponderomotive and reaction terms are unavailable"),
    term("rAngMom", "angular momentum", "Angular momentum residual", "NOT_EVALUABLE", null, "N·m", "no angular momentum terms are computed"),
  ];
  return { terms, residuals, closure: "NOT CLAIMED" };
}
