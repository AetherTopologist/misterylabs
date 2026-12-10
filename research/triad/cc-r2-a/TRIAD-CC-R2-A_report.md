# TRIAD-CC-R2-A — The Medium Gate: Read-Only Constitutive Diagnostics

**Status: implemented on a review branch. Not merged, not deployed, no PR.**

Scope is the CC-R2-D0 §14 proposal plus the R2-A reconciliations. The Gate establishes what a *declared* medium does with the *delivered* field. It does not create the conditions the flagship hypothesis would need.

Labels used below: **OBSERVATION** (computed or measured here), **MODEL** (an equation or assumption), **INTERPRETATION** (what the numbers mean), **SPECULATION** (not supported by computation). Nothing here concerns MH370 transport.

---

## 1. Baseline and candidate identities

| Item | Identity |
|---|---|
| Base (R1B checkpoint) | `65a00e2` (tree `af9e450…`), branch `ccr-34f5446e-480y3b-r1b` (unchanged) |
| R1A checkpoint | `b25b937`, branch `ccr-34f5446e-480y3b` (unchanged) |
| Review branch | `ccr-34f5446e-480y3b-r2a` |
| Commit 1, research archive | `c0a6e5f` — R0, R1A, R1B, D0 evidence in `research/triad/` (+ eslint ignore for `research`) |
| Commit 2, implementation | `471fc63` — Medium Gate, ledger, domains, card, tests, script, AUDIT section |
| Commit 3, R2-A evidence | this report and `research/triad/cc-r2-a/` (the commit that adds this file) |
| main | `a8a17ca` (not touched) |

**OBSERVATION:** `git diff 65a00e2 471fc63` touches no file of R1A or R1B, and no engine, kernel, field, types, store or research module. The verification is in §11.

## 2. Changed-file list (implementation commit `471fc63`)

| File | Change | Lines |
|---|---|---|
| `src/instruments/triad/sim/medium.ts` | new; imports `fields.ts` only | +911 |
| `src/instruments/triad/sim/ledger.ts` | new; imports `fields.ts` and `medium.ts` (types) | +81 |
| `src/instruments/triad/sim/domains.ts` | new; data only, no imports | +69 |
| `src/instruments/triad/sim/medium.test.ts` | new; 29 tests | +482 |
| `src/instruments/triad/sim/bureau.ts` | settings `medium`/`mediumPreset`/`mediumNe`/`mediumSample`, `store.medium`, `engineSourceState()`, `mediumView()` | +55 |
| `src/instruments/triad/ui/FieldBureau.tsx` | "Medium gate" toggle and `MediumCard` | +208 |
| `src/instruments/triad/triad.css` | card styles (static; mobile rows) | +47 |
| `src/instruments/triad/AUDIT.md` | CC-R2-A section | +30 |
| `scripts/triad-cc-r2-operating-point.ts` | new; benchmark B14 | new |

Not changed:
- `engine.ts`, `fields.ts`, `types.ts` and `DEFAULT_PARAMS`, `store.ts`, `topology.ts`, `symmetry.ts`, `harmonics.ts`, `qualify.ts`, `research.ts`.
- `Params.constitutive`, `dnAlpha`, `rayMode`, `plasmaCosmetic`, `ashton`, `vacuumGain`.

## 3. Mathematical specification

**Conventions.**
- Phasors: F(t) = Re(F̃ e^{+jωt}), where F̃ is the peak amplitude. Every formula takes ω = 2πf.
- E_rms = √(½ Ẽ·Ẽ*). |Ẽ| = √(Ẽ·Ẽ*) is labelled "peak for linear polarization".
- Cycle-averaged absorbed power: p_abs = ½ Re σ |Ẽ|² = Re σ E_rms².

**Scalar cold-electron Drude (M2), with neutral background ε_bg (M1).**
- From m(jω + ν)ṽ = −eẼ:
  - σ = ε0 ωp²/(ν + jω)
  - ε_r = ε_bg + σ/(jωε0) = ε_bg − ωp²/[ω(ω − jν)]
- Real and imaginary parts:
  - ε′ = ε_bg − ωp²/(ω² + ν²)
  - ε″ = −ωp²ν/[ω(ω² + ν²)] ≤ 0
  - Re σ = ε0ωp²ν/(ν² + ω²) ≥ 0
- The neutral contribution is ε_bg − 1. The free-electron contribution is ε_r − ε_bg.
- Implementation:
  - The Smith-style scaling by s = max(ν, ω) avoids overflow at large ν.
  - n_e = 0 returns ε_bg exactly.
  - ω ≤ 0 returns "ε not defined", with σ_DC = n_e e²/(m ν) reported.

**Propagation.**
- k = (ω/c)√ε_r. The square root is computed without cancellation (principal root via (|z| + |Re z|)/2), then moved to the passive branch Im ≤ 0. This gives k = β − jα, α ≥ 0.
- L_E = 1/α is the amplitude length. L_I = 1/(2α) is the intensity length.
- Classification:
  - α > 0 with Re σ = 0 is **evanescent** (reactive, no dissipation).
  - α > 0 with Re σ > 0 is **absorbing**; it is "absorbing + reactive" if ε′ < 0.
- The good-conductor depth δ = √(2/(ωμ0σ_DC)) is shown only when |σ|/(ωε0) ≥ 10 ε_bg and ν ≥ 10ω. Otherwise its value is null and the reason is shown.

**Background.**
- ITU-R P.453 dry term: n − 1 = 77.6×10⁻⁶ P[hPa]/T, with ε_bg = n².
- Water vapour and neutral absorption are not modelled, and the card says so.

**Gas state.**
- Ideal gas p = N k_B T. Any two of the three derive the third; all three are checked against each other to 1 %.
- ISA-1976 troposphere for 0–11 km: T = 288.15 − 0.0065h, p = 101325 (T/288.15)^5.25588.

**Collision frequency.**
- Default: thermal ν = eN/(m_e·Nμ), with Nμ = 4.7×10²⁵ (V m s)⁻¹. This gives ν = 9.53×10¹⁰ s⁻¹ at sea level.
- Option: the provisional ν = 5×10⁹ p[Torr], labelled ILLUSTRATIVE.
- Option: a prescribed value, with a warning when it differs from the thermal value by more than 3×.

**Magnetized response (assessment only).**
- Circular basis about b̂, signed Ω = qB/m:
  - R = ε_bg − ωp²/[ω(ω − jν + Ω)]
  - L = ε_bg − ωp²/[ω(ω − jν − Ω)]
  - P = ε_bg − ωp²/[ω(ω − jν)]
- R multiplies e_R = (x̂ − jŷ)/√2. Its handedness is fixed by an independent 3×3 solve of jm(ω − jν)v = q(E + v×B), not by transcription. The test checks that e_R resonates at ω = |Ω_ce| and e_L does not.
- Scalar validity:
  - |Ω_ce|/|ω − jν| < 0.01: OK
  - 0.01 to 0.1: warning
  - ≥ 0.1: OUTSIDE MODEL DOMAIN
- Ions are omitted.

**Regime descriptors.** These coexist; none is a switch.
- Collisionality ν/ω.
- Collective damping ωp/ν. Plasma oscillations are overdamped when ν > 2ωp.
- Debye screening λ_D/L, with L = min(region or path, L_∇).
- Plasma parameter N_D.
- Quasineutrality: shown as "assumed, not computed".
- Magnetization: |Ω|/|ω − jν| and |Ω|/ν.
- Continuum: Kn = λ_mfp/L, hard sphere with d = 3.7×10⁻¹⁰ m (EMPIRICAL_ESTIMATE).
- Driving-frequency response ω/ωp, with no opacity wording.
- Ionization fraction n_e/N.
- n_e/n_c, for reference only.
- k₀R is reported in the delivered-field section as L-F source metadata, not as a medium number.

The composite description lists each collective criterion as yes or no. It never says "is a plasma".

**Lengths and times.**
- Lengths: λ₀, 2π/β, 1/α, 1/(2α), δ (domain-gated), λ_D, λ_mfp, r_L = v_th/|Ω_ce|, L_∇ = |Ẽ|/|∇|Ẽ|| (central differences, h = 0.25 m), L_path, region.
- Times: 1/f, 1/ν, 2π/ωp, 2π/|Ω_ce|.
- τ_ε and τ_a are UNAVAILABLE, because there is no energy-loss or attachment data.

**Prescribed-field validity.** These factors are separate from the constitutive verdict:

| Factor | Definition |
|---|---|
| contrast | \|ε − 1\|, with normal-incidence \|r\| shown |
| phase | \|n′ − 1\| k₀ L_path |
| attenuation | α L_path |
| loading | \|σ\|/(ωε0) |
| magnetized | \|Ω_ce\|/\|ω − jν\| |
| inhomogeneity | region vs path |
| boundary (L-B) | always "not modelled" |
| back-reaction | always "not modelled" |

- Bands: < 0.1 adequate; 0.1–1 marginal; ≥ 1 **REQUIRES SELF-CONSISTENT FIELD SOLUTION**. The verdict is the worst factor.
- Constitutive verdict (VALID / VALID WITH WARNINGS / OUTSIDE MODEL DOMAIN) comes from:
  - ω ≤ 0;
  - magnetization;
  - ionization fraction > 10⁻³;
  - λ_D/L;
  - W1, the thermal ratio k·v_th/|ω − jν|;
  - W2, λ_mfp/L_∇;
  - the provisional ν model.
- W4 (field heating) and W5 (energy relaxation) are reported NOT EVALUABLE.
- The constant-ν caveat is always shown.

## 4. Parameter and provenance schema

**Provenance classes.** Every quantity carries exactly one, shown as a badge with a legend.

| Class | Badge | Used for |
|---|---|---|
| User prescribed | USER | n_e overrides, prescribed ν, prescribed ε_bg |
| Analytically derived | DERIVED | Drude, propagation, lengths, ratios, p_abs |
| Literature sourced | LIT | ISA-1976 state, ITU-R ε_bg, mobility-derived ν |
| Empirical estimate | EST | hard-sphere λ_mfp and Kn |
| Illustrative assumption | ILLUS | preset n_e, preset B₀, T_e = T_g, patent ν |
| Unavailable | N/A | τ_ε, τ_a, quasineutrality check, undeclared region |
| Engine state | ENGINE | delivered moment, f, field phasors |

**`MediumSpec`** (independent of `Params`):
- `ionization` ∈ {A, B, C, D}; C and D are refused.
- `gas` {composition, input {T, p, N}, provenance, source}.
- `epsBg` ("itu-dry" | number).
- `electrons` {ne, neProvenance, Te, collision: mobility-thermal | patent-provisional | prescribed, nu}.
- `B0` {tesla, dir, frame, provenance}.
- `regionM`, `bodyM`, `note`.

**`SourceState`:**
- kind (`engine-delivered` | `commanded-fixture`);
- f, E_ref, r_ref, orbit radius;
- delivered `Dipole[]`;
- TAS;
- energy snapshot {pRad, pDraw, pBudget, eChem, eChem0, scale, limited, empty, η}.

**Refusals:**
- negative n_e or ν, non-positive T or p;
- class A with n_e > 0;
- classes C and D;
- a missing ν when n_e > 0.

**Warnings** (evaluated, not refused):
- gas mismatch > 1 %;
- n_e > N;
- T_e < T_g;
- prescribed ν off the thermal value by more than 3×;
- the provisional ν in use;
- a sample inside the 7 m halo (local quantities are not evaluated).

**Presets** (card only; nothing enters engine defaults):

| id | class | notes |
|---|---|---|
| vacuum | A | identity |
| dry-air-sl | A | ISA 0 m, ITU dry ε_bg |
| dry-air-fl350 | A | ISA 10 668 m |
| ionized-air-sl | B | n_e 10¹⁵ ILLUSTRATIVE (user override), thermal ν |
| collisionless-lab | B | n_e 10¹², ν = 0, T_e 1 eV |
| ionosphere-like | B | n_e 10¹⁰, ν = 10³, T_e 1000 K, B₀ 50 µT |

## 5. Benchmark results

**OBSERVATION:** `npx vitest run src/instruments/triad` gives 113/113 (84 previous + 29 new). The log is in `outputs/triad-tests.txt`.

| ID | Fixture | Expected (D0) | Result |
|---|---|---|---|
| B1 | vacuum, 100 MHz | ε = 1 exactly, α = 0, p_abs = 0 | exact; no NaN in any quantity |
| B2 | dry air, sea level | N = 2.547e25, ε_bg − 1 = 5.457e-4 | 2.547e25; 5.458e-4 (n² form); α = 0; response nonzero |
| B3 | n_e 1e12, ν 0 | ε = 0.99194, ωp/ω = 0.0898 | 0.991938; 0.0898; n_c = 1.240e14 |
| B4 | n_e 1e15, ν 0 | ε = −7.0616, α = 5.569, evanescent | −7.06164; 5.5694; Re σ = 0; p_abs = 0; equals the exact evanescent formula to 1e-12 |
| B5 | n_e 1e15, ν 1e12 | 1/α = 188.4 m | 188.39 m; ε″ = −5.0653e-3 |
| B6 | n_e 1e17, ν 1e12 | 1/α = 1.940 m, δ invalid | 1.9398 m; δ refused |
| B7 | n_e 1e19, ν 1e12 | 0.0957 vs δ 0.0948; 9.48 m at 10 kHz | 0.09572 vs 0.09481; 9.4810 = δ to 1e-6 |
| B8 | 4000 fuzzed inputs | Im ε ≤ 0, Re σ ≥ 0; p_abs 0.1409 W/m³ | all passive, finite, α ≥ 0; 0.14093 |
| B9 | n_e 1e10, ν 1e3, 50 µT | R 3.017, L 0.664 at 1 MHz; resonance 1.400 MHz | 3.0173, 0.6640; f_ce 1.3996 MHz; the 3×3 solve equals closed-form R, L and P to 1e-12; resonance in e_R only |
| B10 | edge cases | n = 0 gives ε_bg; ω = 0 gives undefined ε with σ_DC; ν = 0 safe | all hold; evaluateMedium at f = 0 gives OUTSIDE MODEL DOMAIN without throwing |
| B11 | units | f vs ω, ωp, Torr, eV, Td | passing f for ω changes ε by > 100 %; 56.41√n; 133.322 Pa; 11604.518 K/eV |
| B12 | gas | 5 % mismatch warns; ISA FL350 | warns; two-of-three exact; 218.81 K, 23 842 Pa, 7.892e24 |
| B13 | independent α | weak formula within 1e-3 (B5) | agrees within 1e-3 |
| B14 | operating point | ratio ≈ 0.515 | 0.514732 = analytic √(265200/1000945) to 1e-9; delivered moment = snapshot.pAmp |
| B15 | no write-back | snapshot, params and sources unchanged; no forbidden imports | identical JSON before and after all presets × samples; medium, ledger and domains import only `./fields.ts` and `./medium.ts` |

**Additional coverage (R2-A §10), all passing:**
- Commanded vs delivered: a fixture at the commanded moment gives ratio 1. The field scales by the delivered ratio to 1e-9. The fixture is labelled "NOT an engine operating point", and its ledger source energy is NOT_EVALUABLE.
- Peak vs RMS: E_rms = |Ẽ|/√2, and ½ Re σ|Ẽ|² = Re σ E_rms². Amplitude vs intensity: L_I = L_E/2.
- Square-root branch: 7 quadrant and edge cases, including ε = 1 − 10⁻²⁰j. That case gives α to 1e-12 relative, with no cancellation.
- Weakly ionized collisional air: the description is built from separate criteria ("weakly ionized", "resistive", "plasma oscillations survive collisions: no", "λ_D ≪ L: yes"). The collisionless reference passes the damping criterion with the same machinery.
- Invalid prescribed field: n_e = 10¹⁷ air over 96 m gives REQUIRES SELF-CONSISTENT FIELD SOLUTION, while the constitutive verdict is not OUTSIDE MODEL DOMAIN.
- Missing vs zero: every non-computed ledger term is null. Residuals are NOT_EVALUABLE and closure is NOT CLAIMED. Engine P_rad equals Σ kernel P_rad to 1e-9.
- Optical-hypothesis independence: the Gate output is byte-identical after setting `constitutive` to "e2" and then "energy", `dnAlpha` 0.3, and toggling `rayMode` and `plasmaCosmetic`. `DEFAULT_PARAMS.constitutive` is still "vacuum".
- Neutral-air phase over 96 m: 0.0549 rad at 100 MHz (adequate); marginal at 1 GHz.
- Zero density with an air background gives ε_bg exactly, not vacuum, and E_eff/N is null.
- Mobility-derived ν: 9.53e10 s⁻¹. Patent ν: 3.80e12 s⁻¹, ILLUSTRATIVE, with a warning.
- Classes C and D are refused. Prescribed n_e is never ENGINE or DERIVED provenance. The halo constant equals `EXCLUSION_HALO`.

## 6. Default operating point

The source is `outputs/operating-point.md`, produced by `npx tsx scripts/triad-cc-r2-operating-point.ts` on a fresh engine after 2 s of stepping.

**OBSERVATION: delivered field provenance (section 1 of R2-A).**

| Quantity | Value |
|---|---|
| f, ω | 1.00e8 Hz, 6.283e8 rad/s |
| Commanded moment (E_ref 100 V/m at 30 m) | 7.600e-8 C·m |
| Delivered moment (engine.sources(), each node) | 3.912e-8 C·m (= snapshot.pAmp) |
| Delivered / commanded | **0.514732** (analytic √(265200 W / 1000945 W) = 0.514732) |
| Budget limited | yes; engine P_rad = 79 560 W (draw 265 200 W × η 0.3) |
| Convention | peak phasors; E_rms = √(½Ẽ·Ẽ*) |
| Samples | ring 0.7R along e₁ (17.0 m from nearest source); halo edge 7.01 m outward of source 1; R + 30 m (30.2 m from nearest source) |
| Exclusion | none of the three samples is inside the 7 m halo; a 5 m sample is excluded (test) |

**Delivered |Ẽ| at 100 MHz (V/m, peak):**

| Sample | \|Ẽ\| | E_rms |
|---|---|---|
| ring | 87.2 | 61.7 |
| halo edge | 130 | 91.9 |
| outside | 57.4 | 40.6 |

At 10 kHz and 1 MHz the budget is not limited (ratio 1.000). The halo reaches 1.3–1.5×10⁴ V/m there.

**R1B fixtures vs the engine.** R1B's sweeps used commanded-amplitude fixtures, and those are *not* engine operating points. At ≥ 10 MHz the engine delivers 0.508–0.515× the commanded field. The Gate always reads the delivered state; a fixture is accepted only when labelled.

**OBSERVATION: neutral air at the default point.**
- ε_bg − 1 = 5.46×10⁻⁴ (sea level) and 1.69×10⁻⁴ (FL350); α = 0.
- E_rms/N ≤ 3.6×10⁻³ Td (sea level) and ≤ 1.2×10⁻² Td (FL350).
- Path phase 0.043–0.066 rad (sea level), which is adequate.

**INTERPRETATION.** In neutral air the medium response is real but small. The vacuum field is an adequate prescribed input at 100 MHz. Field-driven ionization is not evaluated (class C, not implemented), and the reduced field is about four orders below values usually associated with ionization in air.

**D0 CORRECTION.** D0 §7 used ν ≈ 1–4×10¹² s⁻¹ (the patent scaling) for electrons in sea-level air. The literature zero-field mobility gives thermal ν ≈ 9.5×10¹⁰ s⁻¹, about 40× lower. For a prescribed n_e = 10¹⁵ m⁻³ at 100 MHz the amplitude attenuation length is therefore **18.0 m, not 188 m**. Attenuation for a given n_e is about 10× stronger (α ∝ 1/ν when ν ≫ ω). D0's B5 benchmark itself is unchanged: it is a fixture with ν = 10¹² prescribed. The patent scaling describes heated electrons and is retained only as a labelled provisional benchmark assumption. D0's illustrative sustaining-power estimate (~5×10⁵ W/m³) remains illustrative. It is not used by the Gate, and the ledger keeps that term UNIMPLEMENTED.

## 7. Prescribed-field validity matrix (100 MHz, delivered sources)

| Medium | Sample | ε_r | 1/α | phase | αL | Field verdict | Constitutive |
|---|---|---|---|---|---|---|---|
| vacuum | all | 1 | — | 0 | 0 | ADEQUATE | VALID |
| dry air SL | ring / halo / outside | 1 + 5.46e-4 | — | 0.043 / 0.052 / 0.066 | 0 | ADEQUATE | VALID |
| dry air FL350 | ring / halo / outside | 1 + 1.69e-4 | — | 0.013 / 0.016 / 0.021 | 0 | ADEQUATE | VALID |
| ionized air SL, n_e 1e12 | ring | 1 + 5.45e-4 − 5.3e-5j | 18 km | — | 0.004 | ADEQUATE | VALID |
| ionized air SL, n_e 1e13 | ring | — | 1.8 km | — | 0.042 | ADEQUATE | VALID |
| ionized air SL, n_e 1e14 | ring | — | 180 m | — | 0.42 | MARGINAL | VALID |
| ionized air SL, n_e 1e15 | ring / halo / outside | 1 + 1.95e-4 − 0.053j | 18.0 m | 0.07–0.11 | 4.2 / 5.1 / 6.4 | **REQUIRES SELF-CONSISTENT FIELD SOLUTION** | VALID |
| ionized air SL, n_e 1e16–1e18 | ring | — | 1.85 m → 0.093 m | — | 41 → 807 | **REQUIRES** | VALID |
| collisionless lab, n_e 1e12 | ring / halo / outside | 0.99194 | — | 0.64 / 0.78 / 0.98 | 0 | MARGINAL | VALID |
| ionosphere-like | ring | 1 − 8.1e-5 − 1.3e-10j | 7.4e9 m | 0.006 | 1e-8 | MARGINAL (magnetization 0.014) | VALID WITH WARNINGS |
| ionosphere-like at 1 MHz | ring | — | — | — | — | — | **OUTSIDE MODEL DOMAIN** (magnetized; scalar invalid) |

Boundary (L-B) and back-reaction are "not modelled" in every row.

With the provisional patent ν, the REQUIRES threshold moves from n_e ≈ 2×10¹⁴ to ≈ 10¹⁶ m⁻³ (table 4 of `operating-point.md`).

**INTERPRETATION.** Every ionized-air case where the medium would matter over the 48 m ring (αL ≳ 1, so n_e ≳ 3×10¹⁴ m⁻³ with thermal ν) is also a case where the vacuum field is no longer a valid input. Within this architecture, a medium strong enough to matter cannot be evaluated by the prescribed-field Gate; it needs a self-consistent field solution, which is not authorized. The constitutive calculation itself stays VALID there, so the two verdicts must be read separately.

## 8. Literature status

| Item | Status | Use in the Gate |
|---|---|---|
| ITU-R P.453 dry refractivity 77.6 P/T | Coefficient confirmed across several revisions (earlier D0 search). The wet-term form varies by revision. | LIT, ε_bg; the wet term is not used |
| ISA-1976 troposphere | Standard closed form | LIT, presets |
| Zero-field electron mobility in dry air, Nμ = (4.7 ± 0.2)×10⁶ cm s⁻¹ Td⁻¹ | Seen as a secondary listing ("Zero-field Mobility for Electrons in Dry and Humid Air"). **The primary paper was not read**; the authors and venue need verification. Humidity raises μ; the T dependence is not modelled. | LIT, default ν, ±4 % |
| Patent-derived ν ≈ 5×10⁹ p[Torr] | Not peer reviewed. Describes heated electrons. | ILLUSTRATIVE, opt-in, warns |
| Phelps / Itikawa cross sections (LXCat), BOLSIG+ | Exist. The "effective" vs elastic momentum-transfer distinction is noted. Not ingested. | none (CC-R2-B candidate) |
| Attachment, recombination, energy-loss fraction δ, ionization coefficient, W value | Not sourced in this phase | UNAVAILABLE; never fabricated |
| Hard-sphere air diameter 3.7×10⁻¹⁰ m | Textbook kinetic-theory value, ±20 % | EST, Kn only |
| Natário (CQG 19, 1157, 2002); Santiago–Schuster–Visser (arXiv 2105.03079); Bandyopadhyay time-crystal claims | Verified in D0. L-S and L-T lanes only. | none: conceptual domains |

**Sources** (consulted during D0/R2-A web research; exact URLs were not retained for every item):
- ITU-R Recommendation P.453, "The radio refractive index: its formula and refractivity data" — https://www.itu.int/rec/R-REC-P.453
- "Zero-field Mobility for Electrons in Dry and Humid Air" (secondary listing on ResearchGate; primary not read)
- LXCat database (Phelps, Itikawa sets) — https://lxcat.net
- Natário, Class. Quantum Grav. 19, 1157 (2002), gr-qc/0110086; Santiago, Schuster, Visser, arXiv:2105.03079; Rodal, arXiv:2512.19837
- Watanabe & Oshikawa, PRL 114, 251603; Else, Bauer, Nayak, PRL 117, 090402; Zhang et al., Nature 543, 217; Choi et al., Nature 543, 221

## 9. UI captures

All captures are in `captures/`. Desktop cards are cloned into a `.triad-root` page at deviceScaleFactor 2, with live `<select>` state copied into the clone. The mobile capture is the real iPhone 13 layout. A `.txt` text dump accompanies each desktop capture.

| File | State |
|---|---|
| `ui-r2a-1-vacuum-ring.png` | vacuum: ADEQUATE / VALID |
| `ui-r2a-2-dry-air-sl-ring.png` | neutral air: ε_bg from ITU (LIT); α = 0; phase adequate |
| `ui-r2a-3-ionized-air-1e13-adequate.png` | class B, user n_e 10¹³: ADEQUATE |
| `ui-r2a-4-ionized-air-1e15-requires.png` | class B, n_e 10¹⁵ (ILLUS), outside: REQUIRES SELF-CONSISTENT FIELD SOLUTION, constitutive VALID |
| `ui-r2a-5-ionosphere-1MHz-outside-domain.png` | magnetized reference at 1 MHz: OUTSIDE MODEL DOMAIN; R/L/P shown as a validity diagnostic |
| `ui-r2a-6-mobile-iphone13.png` | iPhone 13 real layout, sections 1 and 6 open |

**OBSERVATION** (`captures/browser-check.txt`):
- Default `settings.medium = false`; there are 0 `.bureau-medium` elements by default; toggling off sets `store.medium = null`.
- 0 page errors on desktop and mobile.
- Mobile: viewport 390 px, card 343 px, card scrollWidth = clientWidth = 343, document scrollWidth 390, 0 overflowing descendants. There is no horizontal scroll.

**Card layout.**
- Seven sections: Delivered field; Prescribed medium; Constitutive response; Dimensionless regime indicators; Characteristic lengths and times; Prescribed-field validity; Exchange ledger availability.
- Each row shows the label, value and unit, a provenance badge, and a meaning line.
- Values near 1 display as "1 + 5.46e-4", so small deviations are not rounded away.
- No animation, and no scene effect.
- The card states that parting, ionization, transport, ponderomotive and metric effects are NOT COMPUTED.

**Fixed during capture review:**
- The convention string had been rendered in the commanded-moment row.
- ε and n near 1 rounded to "1".
- Long validity badges squeezed labels on mobile.
- A duplicated note.

## 10. Performance

| Measure | Result |
|---|---|
| Node, evaluate + ledger per call (`outputs/perf-node.txt`) | 25–35 µs per preset (includes 7 field evaluations for L_∇) |
| Browser, bureau recompute, medium OFF (20-run mean, two runs) | 3.83, 3.48 ms |
| Browser, bureau recompute, medium ON, ionized air | 4.66, 4.09 ms |
| Browser, Gate alone | 0.3–0.8 ms (performance.now granularity) |

When the card is off the Gate is not called (`settings.medium ? … : null`), so the default survey cost is unchanged. On/off differences are within run-to-run noise.

## 11. Regressions

| Check | Baseline | R2-A |
|---|---|---|
| Full test suite | 349 passed, 2 failed (`higher-dimensional/mask-geometry`, missing asset) | **378 passed**, same 2 failed (pre-existing, not TRIAD) |
| TRIAD tests | 84/84 | 113/113 (84 unchanged + 29 new) |
| `tsc --noEmit -p tsconfig.app.json` | 24 lines (only TRIAD line Viewport.tsx(602)) | 24 lines, identical |
| eslint, repo | 38 problems (23 errors, 15 warnings) | 38, identical |
| eslint, TRIAD | 7 errors (pre-existing prefer-const in engine.ts and topology.ts) | 7, identical; new files clean |
| `vite build` | pass | pass |
| R1B sweep (`npx tsx scripts/triad-cc-r1b-sweep.ts`) vs archived `sweep.md` | — | **identical except the two timing lines** (`outputs/r1b-sweep-rerun.md`) |
| R1A/R1B source files | — | `git diff 65a00e2 471fc63` empty for symmetry, harmonics, qualify and topology (and their tests), engine, fields, types, store and research |
| D0 report and calc.out | sha256 ce15fac2…, 96b99d7b… | unchanged in `research/triad/cc-r2-d0/` |

## 12. Limitations

1. **Prescribed field only.** The medium never modifies the field. Wherever a factor reaches ≥ 1, the Gate says so rather than correcting it. There is no Green's function in a medium, no iteration and no boundary.
2. **Constant-ν Drude.** The energy dependence of ν, the EEDF and field heating are not modelled. W4 and W5 are NOT EVALUABLE. The error of constant ν is not quantified.
3. **Thermal ν rests on one mobility value from a secondary listing.** The primary must be read before this becomes a validated default. The T dependence (FL350) and humidity are not modelled.
4. **Electrons only.** Ions, electron–ion (Coulomb) collisions and the quasineutrality check are not modelled. A warning fires above an ionization fraction of 10⁻³.
5. **Magnetized response is an assessment only.** There is no anisotropic propagation solver, and B₀ direction does not enter the scalar numbers.
6. **Local quantities only.** p_abs is a local ESTIMATE at one sample. The volume integral is UNIMPLEMENTED. L_path is the maximum straight source→sample distance, which is a crude proxy for propagation distance in the near field.
7. **Halo.** Inside 7 m nothing local is evaluated. The "halo edge" sample sits at 7.01 m, where the point-dipole field is itself least reliable.
8. **Medium-relative motion is not used.** TAS is carried in the source state, but no Doppler or Minkowski term is evaluated (D0: β|ε − 1| ≈ 2.5×10⁻¹⁰).
9. **Neutral absorption and water vapour are not modelled.**
10. **The dev-server capture method** depends on a fresh server: Vite HMR duplicates module instances. Captures were taken after a restart.

## 13. CC-R3 recommendation

**INTERPRETATION.**
- The Gate shows that at the default operating point, neutral air leaves the vacuum field adequate.
- A declared ionized medium only matters for n_e ≳ 10¹⁴ m⁻³ (thermal ν).
- At those densities the prescribed-field approximation fails first.
- The next defensible step is therefore *not* kinetics.

Recommended order, each needing its own authorization:

1. **CC-R2-B (literature hardening, read-only):**
   - Read the primary source for the dry-air mobility and add its T dependence.
   - Ingest Phelps/Itikawa ν_m(ε) and δ(ε) tables from LXCat, or BOLSIG+ outputs, as offline data with citations.
   - Turn W4 and W5 into evaluable *estimates*.
   - Still no ionization.
2. **CC-R2-C (medium-modified field, bounded):**
   - A homogeneous-ε Green's function, so k → k₀√ε and the impedance rescale, replacing the vacuum kernel *only inside a declared region*.
   - Validate against the current vacuum kernel at ε = 1.
   - Report the field change for the REQUIRES cases in §7.
   - This is the minimum needed before any medium response can be shown as a field effect.
3. **CC-R3 (kinetics)** only after R2-B and R2-C:
   - Ionization, attachment and recombination with sourced rates.
   - An explicit power ledger closing against the engine budget.
   - SPECULATION: on D0's illustrative numbers (~10⁵ W/m³ to sustain 10¹⁵ m⁻³ against attachment, versus an 80 kW radiated budget), self-sustained field-generated ionization at the default operating point looks implausible. R3 should test that, not assume it.

L-S (Natário) and L-T (temporal taxonomy) stay conceptual. No ride should depict medium parting until R2-C reports a calculated magnitude; until then the card says NOT COMPUTED.

---

*Evidence: `outputs/operating-point.md`, `outputs/r1b-sweep-rerun.md`, `outputs/triad-tests.txt`, `outputs/perf-node.txt`, `captures/*`, `scripts/shot-r2a.cjs`, `scripts/cost-r2a.ts`. The sha256 values are in `research/triad/MANIFEST.sha256`.*
