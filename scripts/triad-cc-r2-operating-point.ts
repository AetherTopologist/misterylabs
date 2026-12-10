/**
 * TRIAD CC-R2-A operating point (benchmark B14). Diagnostics only; deterministic.
 *
 *   npx tsx scripts/triad-cc-r2-operating-point.ts
 *
 * Reads delivered source states from a fresh engine (engine.sources() after the energy budget) and runs
 * the Medium Gate on declared media. Nothing is written back. Media are presets of the Medium Gate, not
 * engine state: TRIAD has no atmosphere.
 */
import { engineSourceState } from "../src/instruments/triad/sim/bureau";
import { createEngine } from "../src/instruments/triad/sim/engine";
import { solveDipoleMoment, radiatedPower } from "../src/instruments/triad/sim/fields";
import { buildLedger } from "../src/instruments/triad/sim/ledger";
import {
  MEDIUM_PRESETS,
  evaluateMedium,
  mediumPreset,
  mediumSamplePoint,
  withElectronDensity,
  type MediumSpec,
  type SampleId,
} from "../src/instruments/triad/sim/medium";

const e = (x: number | null | undefined, d = 3) => (x === null || x === undefined || !Number.isFinite(x) ? "—" : x.toExponential(d - 1));
const SAMPLES: SampleId[] = ["ring", "halo", "outside"];

function warm(freqHz?: number) {
  const eng = createEngine();
  if (freqHz !== undefined) eng.setParams({ ...eng.params, freqHz });
  for (let i = 0; i < 120; i++) eng.step(1 / 60);
  return eng;
}

function run(eng: ReturnType<typeof createEngine>, spec: MediumSpec, s: SampleId) {
  const dips = eng.sources();
  const src = engineSourceState(dips, eng);
  const form = eng.formation();
  const rep = evaluateMedium(spec, src, mediumSamplePoint(s, form, form.radius, dips));
  return { rep, src, ledger: buildLedger(src, rep) };
}

const t0 = performance.now();
const eng = warm();
const p = eng.params;
const snap = eng.snapshot();
const cmd = solveDipoleMoment(p.eRef, p.freqHz, p.rRef);
const budget = (p.massKg * p.specificWh * 3600) / p.durationS;
const draw = (3 * radiatedPower(cmd, 2 * Math.PI * p.freqHz)) / p.efficiency;
console.log("# TRIAD CC-R2-A operating point (engine defaults, delivered sources)\n");
console.log("## 1. Delivered field provenance\n");
console.log("| Quantity | Value |\n|---|---|");
console.log(`| f | ${e(p.freqHz)} Hz (ω = ${e(2 * Math.PI * p.freqHz)} rad/s) |`);
console.log(`| E_ref, r_ref | ${p.eRef} V/m at ${p.rRef} m (commanded normalization) |`);
console.log(`| commanded moment | ${e(cmd, 4)} C·m |`);
console.log(`| delivered moment (engine.sources) | ${eng.sources().map((d) => e(d.pAmp, 4)).join(", ")} C·m |`);
console.log(`| delivered moment (snapshot.pAmp) | ${e(snap.pAmp, 4)} C·m |`);
console.log(`| budget E₀/T | ${budget.toFixed(0)} W |`);
console.log(`| commanded draw Σ P_rad/η | ${draw.toFixed(0)} W |`);
console.log(`| analytic √(budget/draw) | ${Math.sqrt(budget / draw).toFixed(6)} |`);
console.log(`| engine scale | ${snap.scale.toFixed(6)} (limited ${snap.limited}) |`);
console.log(`| engine P_rad | ${snap.pRad.toFixed(0)} W |`);
console.log(`| convention | F = Re(F̃ e^{+jωt}), F̃ peak; E_rms = √(½Ẽ·Ẽ*) |\n`);

console.log("## 2. Delivered |Ẽ| (peak phasor norm) and E_rms at the card samples, vacuum\n");
console.log("| f (Hz) | ratio | limited | sample | dist to source (m) | path (m) | excluded | |Ẽ| V/m | E_rms V/m |\n|---|---|---|---|---|---|---|---|---|");
for (const f of [1e4, 1e6, 1e7, 1e8, 1e9]) {
  const g = warm(f);
  for (const s of SAMPLES) {
    const { rep } = run(g, mediumPreset("vacuum"), s);
    const r = rep.raw;
    console.log(`| ${e(f, 1)} | ${r.ratio?.toFixed(4)} | ${g.snapshot().limited} | ${s} | ${r.minDist.toFixed(2)} | ${r.pathM.toFixed(1)} | ${r.excluded} | ${e(r.eSq === null ? null : Math.sqrt(r.eSq))} | ${e(r.eRms)} |`);
  }
}

console.log("\n## 3. Medium presets at the default operating point (100 MHz)\n");
console.log("| preset | sample | ε_r | α (m⁻¹) | 1/α (m) | p_abs (W/m³) | E_rms/N (Td) | phase | αL | field verdict | constitutive |\n|---|---|---|---|---|---|---|---|---|---|---|");
for (const preset of MEDIUM_PRESETS) {
  for (const s of SAMPLES) {
    const { rep } = run(eng, preset, s);
    if (rep.refused) {
      console.log(`| ${preset.id} | ${s} | refused: ${rep.refused} |`);
      continue;
    }
    const eps = rep.raw.eps;
    const f = (k: string) => rep.validity.factors.find((x) => x.key === k)?.value ?? null;
    const en = rep.response.find((x) => x.key === "EN")?.value ?? null;
    console.log(
      `| ${preset.id} | ${s} | ${eps ? `${eps.re.toPrecision(7)} ${eps.im <= 0 ? "−" : "+"} ${e(Math.abs(eps.im))}j` : "—"} | ${e(rep.raw.alpha)} | ${e(rep.raw.alpha ? 1 / rep.raw.alpha : null)} | ${e(rep.raw.pAbs)} | ${e(en)} | ${e(f("phase"))} | ${e(f("atten"))} | ${rep.validity.field} | ${rep.validity.constitutive} |`,
    );
  }
}

console.log("\n## 4. Externally ionized sea-level air (class B, prescribed n_e), ring sample, 100 MHz\n");
console.log("| n_e (m⁻³) | ν model | ν (s⁻¹) | ε_r | 1/α (m) | 1/(2α) (m) | p_abs (W/m³) | αL_path | field verdict |\n|---|---|---|---|---|---|---|---|---|");
for (const ne of [1e12, 1e13, 1e14, 1e15, 1e16, 1e17, 1e18]) {
  for (const model of ["mobility-thermal", "patent-provisional"] as const) {
    const base = withElectronDensity(mediumPreset("ionized-air-sl"), ne);
    const spec = { ...base, electrons: { ...base.electrons!, collision: model } };
    const { rep } = run(eng, spec, "ring");
    const eps = rep.raw.eps!;
    const LE = rep.raw.alpha ? 1 / rep.raw.alpha : null;
    const aL = rep.validity.factors.find((x) => x.key === "atten")!.value;
    console.log(`| ${e(ne, 1)} | ${model} | ${e(rep.raw.nu)} | ${eps.re.toPrecision(7)} − ${e(-eps.im)}j | ${e(LE)} | ${e(LE === null ? null : LE / 2)} | ${e(rep.raw.pAbs)} | ${e(aL)} | ${rep.validity.field} |`);
  }
}

console.log("\n## 5. Ledger availability (ionized-air-sl, ring, 100 MHz)\n");
const L = run(eng, mediumPreset("ionized-air-sl"), "ring").ledger;
console.log("| term | kind | status | value | unit |\n|---|---|---|---|---|");
for (const t of [...L.terms, ...L.residuals]) console.log(`| ${t.label} | ${t.kind} | ${t.status} | ${t.value === null ? "—" : e(t.value, 4)} | ${t.unit} |`);
console.log(`\nClosure: ${L.closure}.`);
console.log(`\n_${(performance.now() - t0).toFixed(0)} ms total (timing varies)._`);
