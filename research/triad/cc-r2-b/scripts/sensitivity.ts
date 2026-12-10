/**
 * CC-R2-B §7 sensitivity sweeps. Engine operating points (delivered sources) are kept separate from
 * commanded-amplitude fixtures. Collision models are labelled; none is selected as "right".
 *   npx tsx research/triad/cc-r2-b/scripts/sensitivity.ts
 */
import { engineSourceState } from "../../../../src/instruments/triad/sim/bureau";
import { constantSigmaTable, eedfAverages, impliedConstantSigma } from "../../../../src/instruments/triad/sim/collisions";
import { createEngine } from "../../../../src/instruments/triad/sim/engine";
import {
  KB,
  N_MU_DRY_AIR,
  N_MU_DRY_AIR_UNC,
  N_MU_HUMID_1P5,
  evaluateMedium,
  isaTroposphere,
  mediumPreset,
  mediumSamplePoint,
  nuFromMobility,
  nuPatentProvisional,
  type MediumSpec,
  type SampleId,
} from "../../../../src/instruments/triad/sim/medium";

const e3 = (x: number | null | undefined, d = 3) => (x === null || x === undefined || !Number.isFinite(x) ? "—" : x.toExponential(d - 1));
const engines = new Map<number, ReturnType<typeof createEngine>>();
function eng(f: number) {
  if (!engines.has(f)) {
    const e = createEngine();
    e.setParams({ ...e.params, freqHz: f });
    for (let i = 0; i < 120; i++) e.step(1 / 60);
    engines.set(f, e);
  }
  return engines.get(f)!;
}
function run(spec: MediumSpec, f = 1e8, s: SampleId = "ring", fixture = false) {
  const e = eng(f);
  const dips = e.sources();
  let src = engineSourceState(dips, e);
  if (fixture) {
    const cmd = src.dipoles[0].pAmp / src.energy!.scale;
    src = { ...src, kind: "commanded-fixture", energy: null, dipoles: src.dipoles.map((d) => ({ ...d, pAmp: cmd })) };
  }
  const form = e.formation();
  return evaluateMedium(spec, src, mediumSamplePoint(s, form, form.radius, dips));
}
function airB(h: number, ne: number, nu: number, Te?: number): MediumSpec {
  const isa = isaTroposphere(h);
  const base = mediumPreset("ionized-air-sl");
  return { ...base, gas: { ...base.gas!, input: { T: isa.T, p: isa.p }, source: `ISA-1976 at ${h} m` }, electrons: { ne, neProvenance: "USER_PRESCRIBED", collision: "prescribed", nu, Te, TeProvenance: Te ? "USER_PRESCRIBED" : undefined } };
}
const hdr = "σ_re (S/m) | ε_r | phase | 1/α (m) | 1/(2α) (m) | p_abs (W/m³) | αL | adequacy | completeness | constitutive |\n";
const sep = "---|---|---|---|---|---|---|---|---|---|";
function cols(r: ReturnType<typeof run>) {
  const f = (k: string) => r.validity.factors.find((x) => x.key === k)?.value ?? null;
  const eps = r.raw.eps;
  return `${e3(r.raw.sigma?.re)} | ${eps ? `${(eps.re - 1).toExponential(2)}+1 ${eps.im <= 0 ? "−" : "+"} ${e3(Math.abs(eps.im))}j` : "—"} | ${e3(f("phase"))} | ${e3(r.raw.alpha ? 1 / r.raw.alpha : null)} | ${e3(r.raw.alpha ? 0.5 / r.raw.alpha : null)} | ${e3(r.raw.pAbs)} | ${e3(f("atten"))} | ${r.validity.adequacy} | ${r.validity.completeness} | ${r.validity.constitutive} |`;
}

const N0 = 101325 / (KB * 288.15);
const nuMob = nuFromMobility(N0);
const MODELS: [string, number][] = [
  ["mobility, dry (Milloy 1975) −1σ", nuFromMobility(N0, N_MU_DRY_AIR + N_MU_DRY_AIR_UNC)],
  ["mobility, dry (Milloy 1975)", nuMob],
  ["mobility, dry (Milloy 1975) +1σ", nuFromMobility(N0, N_MU_DRY_AIR - N_MU_DRY_AIR_UNC)],
  ["mobility, 1.5 % H₂O (Milloy 1975)", nuFromMobility(N0, N_MU_HUMID_1P5)],
  ["patent-derived 5e9·p[Torr] (provisional)", nuPatentProvisional(101325)],
];

console.log("# CC-R2-B sensitivity sweeps\n");
console.log("Engine operating points use engine.sources() after the energy budget (100 MHz unless stated; ring sample 0.7R). Fixture rows are marked.\n");

console.log("## 1. Collision-rate model × prescribed n_e (sea level, 100 MHz, engine delivered, ring)\n");
console.log("| n_e (m⁻³) | ν model | ν (s⁻¹) | " + hdr + "|---|---|---|" + sep);
for (const ne of [1e12, 1e14, 1e15, 1e16]) for (const [name, nu] of MODELS) console.log(`| ${e3(ne, 1)} | ${name} | ${e3(nu)} | ${cols(run(airB(0, ne, nu)))}`);

console.log("\n## 2. Frequency (engine delivered at each f; n_e = 1e14, thermal ν, sea level, ring)\n");
console.log("| f (Hz) | delivered ratio | |Ẽ| (V/m) | " + hdr + "|---|---|---|" + sep);
for (const f of [1e4, 1e5, 1e6, 1e7, 1e8, 1e9]) {
  const r = run(airB(0, 1e14, nuMob), f);
  console.log(`| ${e3(f, 1)} | ${r.raw.ratio?.toFixed(4)} | ${e3(r.raw.eSq === null ? null : Math.sqrt(r.raw.eSq))} | ${cols(r)}`);
}
console.log("\nSame frequencies, commanded-amplitude FIXTURE (not an engine operating point):\n");
console.log("| f (Hz) | |Ẽ| (V/m) | p_abs (W/m³) |\n|---|---|---|");
for (const f of [1e4, 1e6, 1e8, 1e9]) {
  const r = run(airB(0, 1e14, nuMob), f, "ring", true);
  console.log(`| ${e3(f, 1)} | ${e3(r.raw.eSq === null ? null : Math.sqrt(r.raw.eSq))} | ${e3(r.raw.pAbs)} |`);
}

console.log("\n## 3. Electron energy (declared Maxwellian T_e; n_e = 1e15, sea level, 100 MHz, engine delivered, ring)\n");
console.log("Two ILLUSTRATIVE σ_m(ε) models calibrated to the 294 K mobility: constant ν (ν independent of T_e) and constant σ (ν_DC ∝ √T_e). Neither is cross-section data; they bracket the shape dependence only.\n");
const sigC = impliedConstantSigma(N_MU_DRY_AIR, 294);
console.log("| T_e (K) | model | ν_DC (s⁻¹) | ⟨ν⟩ (s⁻¹) | " + hdr + "|---|---|---|---|" + sep);
for (const Te of [294, 1000, 3000, 11604]) {
  console.log(`| ${Te} | constant ν | ${e3(nuMob)} | ${e3(nuMob)} | ${cols(run(airB(0, 1e15, nuMob, Te)))}`);
  const a = eedfAverages({ components: [{ x: 1, table: constantSigmaTable(sigC) }] }, N0, { cls: Te === 294 ? "thermal-maxwellian" : "prescribed-Te-maxwellian", TeK: Te });
  console.log(`| ${Te} | constant σ = ${e3(sigC)} m² | ${e3(a.nuDC)} | ${e3(a.nuRate)} | ${cols(run(airB(0, 1e15, a.nuDC!, Te)))}`);
}

console.log("\n## 4. Gas temperature and neutral density (ISA altitudes; n_e = 1e15; ν ∝ N from the 294 K mobility; 100 MHz, engine delivered, ring)\n");
console.log("| h (m) | T (K) | N (m⁻³) | ν (s⁻¹) | T-extrapolation flagged | " + hdr + "|---|---|---|---|---|" + sep);
for (const h of [0, 3000, 6000, 10668]) {
  const isa = isaTroposphere(h);
  const N = isa.p / (KB * isa.T);
  const spec: MediumSpec = { ...airB(h, 1e15, 0), electrons: { ne: 1e15, neProvenance: "USER_PRESCRIBED", collision: "mobility-thermal" } };
  const r = run(spec);
  console.log(`| ${h} | ${isa.T.toFixed(2)} | ${e3(N, 4)} | ${e3(r.raw.nu)} | ${r.warnings.some((w) => /extrapolation/.test(w))} | ${cols(r)}`);
}
console.log("\nNeutral-only (class A) phase over the ring path vs altitude, 100 MHz and 1 GHz:\n");
console.log("| h (m) | phase 100 MHz | phase 1 GHz | adequacy 1 GHz |\n|---|---|---|---|");
for (const h of [0, 3000, 6000, 10668]) {
  const isa = isaTroposphere(h);
  const base = mediumPreset("dry-air-sl");
  const spec: MediumSpec = { ...base, gas: { ...base.gas!, input: { T: isa.T, p: isa.p } } };
  const a = run(spec, 1e8);
  const b = run(spec, 1e9);
  const ph = (r: typeof a) => r.validity.factors.find((x) => x.key === "phase")!.value;
  console.log(`| ${h} | ${e3(ph(a))} | ${e3(ph(b))} | ${b.validity.adequacy} |`);
}

console.log("\n## 5. Electron heating and energy-relaxation bounds (thermal ν, sea level, engine delivered)\n");
console.log("| f (Hz) | sample | E_rms (V/m) | ΔT_e upper bound (K) | τ_ε upper bound (s) | W5 |\n|---|---|---|---|---|---|");
for (const f of [1e6, 1e8]) for (const s of ["ring", "halo", "outside"] as SampleId[]) {
  const r = run(airB(0, 1e14, nuMob), f, s);
  const dTe = r.response.find((x) => x.key === "dTe")!.value;
  const te = r.times.find((x) => x.key === "teps")!;
  console.log(`| ${e3(f, 1)} | ${s} | ${e3(r.raw.eRms)} | ${e3(dTe)} | ${e3(te.value)} | ${te.note} |`);
}
