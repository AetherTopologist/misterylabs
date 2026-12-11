/**
 * CC-R2-C1 §7–§9: identical source fixtures in vacuum and prescribed homogeneous media.
 *   npx tsx research/triad/cc-r2-c1/scripts/compare.ts
 */
import { createEngine } from "../../../../src/instruments/triad/sim/engine";
import { fieldAt, radiatedPower, type Dipole, type Vec } from "../../../../src/instruments/triad/sim/fields";
import { mediumSamplePoint } from "../../../../src/instruments/triad/sim/medium";
import { searchNulls } from "../../../../src/instruments/triad/sim/topology";
import { fieldInMedium, sphereFlux, shellAbsorption, wave } from "../../../../src/instruments/triad/sim/immersed";
import { IMMERSED_MEDIA, immersedMedium, nullSearchC1, pointMetrics, symmetryAndHarmonics } from "../../../../src/instruments/triad/sim/immersedCompare";

const e3 = (x: number | null | undefined, d = 3) => (x === null || x === undefined || !Number.isFinite(x) ? "—" : x.toExponential(d - 1));
const deg = (r: number) => (Number.isFinite(r) ? ((r * 180) / Math.PI).toFixed(1) : "—");
const eng = createEngine();
for (let i = 0; i < 120; i++) eng.step(1 / 60);
const F = eng.params.freqHz;
const src = eng.sources();
const form = eng.formation();
const axes = { origin: form.origin, e1: form.e1, e2: form.e2, n: form.n };
const R = form.radius;
const media = IMMERSED_MEDIA.map((m) => immersedMedium(m.id, F));

console.log("# CC-R2-C1 vacuum versus homogeneous-medium comparison\n");
console.log(`Fixture C: engine.sources() after the vacuum energy budget, f = ${e3(F)} Hz, ring R = ${R} m, ${src.filter((d) => !d.dark).length} live sources, |p| = ${src.map((d) => d.pAmp.toExponential(3)).join(", ")} C·m, phases ${src.map((d) => deg(d.phase)).join("°, ")}°. The SAME impressed moments are used in every medium (fixed-moment semantics, model A); they are not power-qualified in any medium other than vacuum.\n`);

console.log("## 1. Media and propagation constants\n");
console.log("| medium | ε_r | k (m⁻¹) | η (Ω) | 1/α field (m) | 1/(2α) intensity (m) | kind | provenance |\n|---|---|---|---|---|---|---|---|");
for (const m of media) {
  const w = wave(F, m);
  console.log(`| ${m.label} | ${m.epsR.re.toPrecision(7)} ${m.epsR.im < 0 ? "−" : "+"} ${e3(Math.abs(m.epsR.im))}j | ${w.k.re.toFixed(4)} − ${e3(-w.k.im)}j | ${w.eta.re.toFixed(2)} ${w.eta.im < 0 ? "−" : "+"} ${Math.abs(w.eta.im).toFixed(2)}j | ${w.alpha > 0 ? e3(1 / w.alpha) : "∞"} | ${w.alpha > 0 ? e3(0.5 / w.alpha) : "∞"} | ${w.kind} | ${m.provenance} |`);
}

console.log("\n## 2. Point comparison (same fixture, same points)\n");
const samples = (["ring", "halo", "outside"] as const).map((id) => mediumSamplePoint(id, { origin: form.origin, e1: form.e1 }, R, src));
console.log("Phase is arg(Ẽ·n̂), n̂ = orbit normal. Linear = |Ẽ·Ẽ|/|Ẽ|² (1 linear, 0 circular). S_r = ⟨S⟩ · (p − origin)/|p − origin|.\n");
console.log("| sample | medium | |Ẽ| (V/m) | |Ẽ|/|Ẽ_vac| | |H̃| (A/m) | phase (°) | Δphase vs vacuum (°) | linear | |⟨S⟩| (W/m²) | S_r (W/m²) | p_abs (W/m³) |\n|---|---|---|---|---|---|---|---|---|---|---|");
for (const s of samples) {
  const vac = pointMetrics(fieldInMedium(src, s.p, F, media[0]), F, media[0], form.n);
  const rh = (() => { const d = { x: s.p.x - form.origin.x, y: s.p.y - form.origin.y, z: s.p.z - form.origin.z }; const L = Math.hypot(d.x, d.y, d.z); return { x: d.x / L, y: d.y / L, z: d.z / L }; })();
  for (const m of media) {
    const pm = pointMetrics(fieldInMedium(src, s.p, F, m), F, m, form.n);
    const dph = Math.atan2(Math.sin(pm.phase - vac.phase), Math.cos(pm.phase - vac.phase));
    console.log(`| ${s.label} | ${m.label} | ${e3(pm.eAbs)} | ${(pm.eAbs / vac.eAbs).toPrecision(4)} | ${e3(pm.hAbs)} | ${deg(pm.phase)} | ${deg(dph)} | ${pm.linear.toFixed(4)} | ${e3(Math.hypot(pm.S.x, pm.S.y, pm.S.z))} | ${e3(pm.S.x * rh.x + pm.S.y * rh.y + pm.S.z * rh.z)} | ${e3(pm.pAbs)} |`);
  }
}

console.log("\n## 3. Total outward power and absorption (spheres about the formation origin)\n");
console.log(`Vacuum radiated power of the three fixed moments (fields.ts radiatedPower, mutual impedance omitted): ${e3(src.reduce((a, d) => a + radiatedPower(d.pAmp, 2 * Math.PI * F), 0), 6)} W.\n`);
console.log("Angular quadrature is chosen from the field bandwidth: nθ = ⌈2 Re(k) R⌉ + 48, nφ = 2 nθ (sources sit R from the sphere centre, so the integrand carries angular harmonics up to ≈ 2 Re(k) R). The closure script shows convergence.\n");
console.log("| medium | nθ × nφ | P_out(R+10) (W) | P_out(R+30) (W) | ∫p_abs shell (W) | normalized closure residual |\n|---|---|---|---|---|---|");
const S = { center: form.origin, axis: form.n };
for (const m of media) {
  const nt = Math.ceil(2 * wave(F, m).k.re * R) + 48;
  const np = 2 * nt;
  const P1 = sphereFlux(src, S, R + 10, F, m, nt, np).P;
  const P2 = sphereFlux(src, S, R + 30, F, m, nt, np).P;
  const A = m.epsR.im < 0 ? shellAbsorption(src, S, R + 10, R + 30, F, m, 6, 8, nt, np).P : 0;
  const res = m.epsR.im < 0 ? Math.abs(P1 - P2 - A) / A : Math.abs(P1 - P2) / Math.abs(P1);
  console.log(`| ${m.label} | ${nt} × ${np} | ${e3(P1, 6)} | ${e3(P2, 6)} | ${m.epsR.im < 0 ? e3(A, 6) : "0 (lossless)"} | ${e3(res)}${m.epsR.im < 0 ? "" : " (flux conservation)"} |`);
}

console.log("\n## 4. Static and combined rotation–phase symmetry (q classes) and angular harmonics\n");
const asym: Dipole[] = src.map((d, i) => (i === 1 ? { ...d, phase: d.phase + (40 * Math.PI) / 180 } : { ...d }));
for (const [name, fx] of [["engine fixture (phases 0/120/240°)", src], ["asymmetric fixture: engine geometry, source 2 phase +40°", asym]] as const) {
  console.log(`### ${name}\n`);
  console.log("| medium | q weights B (orbit sample) | dominant | pure | ring 0.7R class power B (q0/q+1/q−1) | M95 B | converged | top resolved B harmonics m (fraction) |\n|---|---|---|---|---|---|---|---|");
  for (const m of media) {
    const r = symmetryAndHarmonics(fx as Dipole[], F, m, axes, R);
    const w = r.q.B.weights;
    const cp = r.ring.classPower.B;
    console.log(`| ${m.label} | ${w["0"].toFixed(6)} / ${w["1"].toFixed(6)} / ${w["-1"].toFixed(6)} | ${r.q.B.dominant} | ${r.q.B.pure} | ${cp["0"].toFixed(6)} / ${cp["1"].toFixed(6)} / ${cp["-1"].toFixed(6)} | ${r.ring.m95.B} | ${r.ring.converged.B} | ${r.topB.map((l) => `${l.m} (${l.fraction.toFixed(3)})`).join(", ")} |`);
  }
  console.log("");
}

console.log("## 5. Nulls\n");
console.log("Generic search (immersedCompare.nullSearchC1): same box as topology.searchNulls (half-width 1.2R, half-thickness 0.45R), 9³ grid, pattern-search refinement confined to the box, halo 7 m. Each hit reports the CC-R1A median ratio |B|/median|B| (verified < 0.02) and the cancellation ratio |ΣB_i|/Σ|B̃_i| (interference null < 0.02, interior hits only). Coordinates (e1, e2, n) in metres from the formation origin.\n");
const pos = (p: Vec) => { const d = { x: p.x - form.origin.x, y: p.y - form.origin.y, z: p.z - form.origin.z }; return `(${(d.x * form.e1.x + d.y * form.e1.y + d.z * form.e1.z).toFixed(2)}, ${(d.x * form.e2.x + d.y * form.e2.y + d.z * form.e2.z).toFixed(2)}, ${(d.x * form.n.x + d.y * form.n.y + d.z * form.n.z).toFixed(2)})`; };
console.log("Vacuum reference from the unmodified topology.searchNulls (refine, scaled verifier). It uses a 7³ grid and a different refinement and verifier, so hit lists are not expected to coincide; the cancellation ratio of the immersed vacuum field is evaluated at each of its hits:\n");
for (const kind of ["amplitude", "instantaneous"] as const) {
  const ref = searchNulls(src, F, 0, axes, R, "refine", kind, "scaled");
  const parts = ref.nulls.map((h) => {
    const tot = fieldInMedium(src, h.p, F, media[0]);
    let sum = 0;
    for (const d of src.filter((x) => !x.dark)) {
      const f = fieldInMedium([d], h.p, F, media[0]);
      sum += Math.sqrt(f.H.xr ** 2 + f.H.xi ** 2 + f.H.yr ** 2 + f.H.yi ** 2 + f.H.zr ** 2 + f.H.zi ** 2);
    }
    const H = tot.H;
    const v = kind === "amplitude" ? Math.sqrt(H.xr ** 2 + H.xi ** 2 + H.yr ** 2 + H.yi ** 2 + H.zr ** 2 + H.zi ** 2) : Math.hypot(H.xr, H.yr, H.zr);
    return `${pos(h.p)} ${h.klass}, cancellation ${e3(v / sum)}`;
  });
  console.log(`- ${kind}: ${ref.nulls.length} hit(s): ${parts.join("; ") || "none"}`);
}
console.log("");
for (const [name, fx] of [["engine fixture", src], ["asymmetric fixture (source 2 +40°)", asym]] as const) {
  console.log(`### ${name}\n`);
  console.log("| medium | kind | hits | CC-R1A verified | interference nulls (cancellation < 0.02, interior) | best cancellation, position, median ratio |\n|---|---|---|---|---|---|");
  for (const m of media) {
    for (const kind of ["amplitude", "instantaneous"] as const) {
      const r = nullSearchC1(fx as Dipole[], F, m, axes, R, kind, 0);
      const h = r.hits[0];
      console.log(`| ${m.label} | ${kind}${kind === "instantaneous" ? " (φ = 0)" : ""} | ${r.hits.length} | ${r.hits.filter((x) => x.verified).length} | ${r.hits.filter((x) => x.interference).length} | ${h ? `${e3(h.cancellation)} at ${pos(h.p)}, ${e3(h.ratio)}` : "—"} |`);
    }
  }
  console.log("");
}
void fieldAt;
