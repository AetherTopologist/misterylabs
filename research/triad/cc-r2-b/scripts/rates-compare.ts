/**
 * CC-R2-B §3 collision-rate comparison. Values from measured transport (mobility) and the patent-derived
 * scaling are compared with what cross-section averaging WOULD need. No cross-section data are bundled
 * (LXCat forbids third-party redistribution; retrieval was blocked by a human-verification page), so the
 * cross-section rows are reported UNAVAILABLE unless the user passes a file they downloaded themselves:
 *
 *   npx tsx research/triad/cc-r2-b/scripts/rates-compare.ts [path/to/lxcat-N2.txt path/to/lxcat-O2.txt]
 *
 * With files, the first ELASTIC or EFFECTIVE block per file is used (N2 0.79, O2 0.21 by default); mixing
 * elastic and effective is refused by validateMixture (double counting). Local caches belong in
 * research/triad/cc-r2-b/data-cache/, which is git-ignored.
 */
import { readFileSync } from "node:fs";
import {
  constantSigmaTable,
  deltaElasticMin,
  eedfAverages,
  impliedConstantSigma,
  meanSpeed,
  parseLxcat,
  validateMixture,
  type Mixture,
} from "../../../../src/instruments/triad/sim/collisions";
import { KB, N_MU_DRY_AIR, N_MU_DRY_AIR_UNC, N_MU_HUMID_1P5, N_MU_T_REF, nuFromMobility, nuPatentProvisional } from "../../../../src/instruments/triad/sim/medium";

const e3 = (x: number | null | undefined, d = 3) => (x === null || x === undefined || !Number.isFinite(x) ? "—" : x.toExponential(d - 1));
const N_SL = 101325 / (KB * 288.15);
const N_REF = 101325 / (KB * N_MU_T_REF);
const N_FL = 23842 / (KB * 218.81);

console.log("# CC-R2-B collision-rate comparison\n");
console.log(`Reference densities: N(SL, 288.15 K) = ${e3(N_SL, 5)} m⁻³; N(294 K, 1 atm) = ${e3(N_REF, 5)}; N(FL350 ISA) = ${e3(N_FL, 5)}.\n`);

const nu = nuFromMobility(N_SL);
const nuLo = nuFromMobility(N_SL, N_MU_DRY_AIR + N_MU_DRY_AIR_UNC);
const nuHi = nuFromMobility(N_SL, N_MU_DRY_AIR - N_MU_DRY_AIR_UNC);
const nuH = nuFromMobility(N_SL, N_MU_HUMID_1P5);
const nuP = nuPatentProvisional(101325);
const sig = impliedConstantSigma(N_MU_DRY_AIR, N_MU_T_REF);
const vbar = meanSpeed(N_MU_T_REF);

console.log("## 1. Momentum-transfer rate at sea level\n");
console.log("| quantity | value | basis | uncertainty class |\n|---|---|---|---|");
console.log(`| ν_m, dry air, thermal (Nμ = 4.7e25 m⁻¹V⁻¹s⁻¹) | ${e3(nu)} s⁻¹ | Milloy et al. 1975 drift-tube Nμ, 294 K, Drude ν = eN/(m Nμ) | measurement ±4 % → ${e3(nuLo)} – ${e3(nuHi)}; temperature extrapolation from 294 K to 288.15 K NOT quantified (separate) |`);
console.log(`| ν_m, humid air 1.5 % H₂O | ${e3(nuH)} s⁻¹ (${(nuH / nu).toFixed(2)}× dry) | Milloy et al. 1975, Nμ = 8.4e24 | measurement ±2.4 %; only one humidity point; not interpolated |`);
console.log(`| ν, patent-derived 5e9·p[Torr] | ${e3(nuP)} s⁻¹ (${(nuP / nu).toFixed(1)}× dry thermal) | provisional benchmark (heated-electron regime) | no primary measurement located; not a thermal value |`);
console.log(`| implied constant σ_m | ${e3(sig)} m² | inverts Nμ assuming energy-independent σ (ν_DC = (3π/8)Nσ⟨v⟩) | MODEL-DEPENDENT: the real σ_m(ε) is energy-dependent (not evaluated here, no data retrieved); not a cross-section measurement |`);
console.log(`| thermal mean speed ⟨v⟩ at 294 K | ${e3(vbar)} m/s | √(8kT/πm) | exact |`);
console.log(`| ⟨v⟩ needed for patent ν with the implied σ | ${e3(nuP / ((3 * Math.PI) / 8) / (N_SL * sig))} m/s ≈ T_e ${e3((Math.PI * 9.1093837015e-31 * (nuP / ((3 * Math.PI) / 8) / (N_SL * sig)) ** 2) / (8 * KB))} K | ILLUSTRATIVE: assumes constant σ = implied σ | the true σ_m(ε) is not constant, so this is not a temperature estimate |`);

console.log("\n## 2. Averaging-definition dependence (Maxwellian, constant σ = implied σ)\n");
console.log("For constant ν all three definitions coincide (Drude exact). For constant σ they do not: ν_DC/⟨ν⟩ = 3π/8.\n");
console.log("| T_e (K) | EEDF class | ⟨ν⟩ = N⟨σv⟩ | ν_DC (mobility-equivalent) | ν_DC/⟨ν⟩ |\n|---|---|---|---|---|");
for (const Te of [294, 1000, 3000, 11604]) {
  const a = eedfAverages({ components: [{ x: 1, table: constantSigmaTable(sig) }] }, N_SL, { cls: Te === 294 ? "thermal-maxwellian" : "prescribed-Te-maxwellian", TeK: Te });
  console.log(`| ${Te} | ${a.eedf} | ${e3(a.nuRate)} | ${e3(a.nuDC)} | ${a.nuRate && a.nuDC ? (a.nuDC / a.nuRate).toFixed(6) : "—"} |`);
}
console.log(`\n3π/8 = ${((3 * Math.PI) / 8).toFixed(6)}. A prescribed-T_e Maxwellian is a declared distribution, not a solved non-equilibrium EEDF.`);

console.log("\n## 3. Cross-section-based averages\n");
const files = process.argv.slice(2);
if (files.length === 0) {
  console.log("UNAVAILABLE. No cross-section values were retrieved (LXCat output page requires human verification; LXCat terms forbid third-party redistribution). No value is substituted. Re-run with user-downloaded LXCat text files to evaluate.\n");
} else {
  const fr = [0.79, 0.21];
  const comps = files.map((f, i) => {
    const t = parseLxcat(readFileSync(f, "utf8")).find((b) => b.kind === "elastic" || b.kind === "effective");
    if (!t) throw new Error(`${f}: no ELASTIC/EFFECTIVE block`);
    return { x: fr[i] ?? 0, table: t };
  });
  const m: Mixture = { components: comps };
  const errs = validateMixture(m);
  if (errs.length) console.log("REFUSED: " + errs.join("; "));
  else {
    console.log("| T_e (K) | ⟨ν⟩ | ν_DC | outside-table fraction | notes |\n|---|---|---|---|---|");
    for (const Te of [294, 1000, 3000]) {
      const a = eedfAverages(m, N_SL, { cls: Te === 294 ? "thermal-maxwellian" : "prescribed-Te-maxwellian", TeK: Te });
      console.log(`| ${Te} | ${e3(a.nuRate)} | ${e3(a.nuDC)} | ${e3(a.outside)} | ${a.notes.join("; ")} |`);
    }
    console.log("\nSources: " + comps.map((c) => `${c.table.species} ${c.table.kind}: ${c.table.source}`).join("; "));
  }
}

console.log("## 4. Energy-loss lower bound (elastic recoil)\n");
const d = deltaElasticMin(["N2", "O2", "Ar", "CO2"]);
console.log(`δ_min = 2m/M = ${e3(d.delta, 4)} (${d.species}). Inelastic channels only increase δ when T_e > T_g, so δ ≥ δ_min strictly; τ_ε ≤ 1/(δ_min ν) = ${e3(1 / (d.delta * nu))} s at sea level (thermal ν). This is an upper bound on τ_ε, not an estimate.`);
for (const sp of ["N2", "O2"]) console.log(`- ${sp}: 2m/M = ${e3(deltaElasticMin([sp]).delta, 4)}`);
