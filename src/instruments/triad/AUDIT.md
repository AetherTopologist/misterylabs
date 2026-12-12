# TRIAD audit map

Reference for the GitHub Pages port of the sandbox instrument.
This file is a map. It is not a new physical claim.

Route: `/observatory/triad`
Deployed: `https://aethertopologist.github.io/misterylabs/observatory/triad`
Base path: `vite.config.ts` → `base: '/misterylabs/'`
Pages refresh: `npm run build` copies `dist/index.html` to `dist/404.html`. `index.html` restores a `?/…` path if the source `public/404.html` redirector is what Pages served.

## Pipeline

Manual controls and a future preset macro share one path. The hypothesis drawing does not write back into it.

```
CONTROL
  ui/Instrument.tsx          sliders, modes, Freeze A/B, Test Maneuver, Schwinger sweep button
  sim/store.ts               patch / reset / maneuver / experiment / freeze / publish
  sim/experimentHost.ts      same functions, for preset macros. No second solver.
        ↓
GEOMETRY / NODE STATE
  sim/engine.ts              step, moveNodes, seek, integrateCraft, enforceClearance
  sim/airframe.ts            skinDistance, minimumClearRadius, splitRadii, B777 solid
        ↓
SOURCE PARAMETERS
  sim/engine.ts              dipoles(), fieldScale(), energyStep()
  sim/fields.ts              solveDipoleMoment, radiatedPower
        ↓
MAXWELL CALCULATION
  sim/fields.ts              fieldAt, poynting, emagnitude, bmagnitude, cyclePeakNearDipoles
  sim/sampling.ts            evaluateSweep (Maxwell face / geometric sweep readout)
        ↓
FIELD TELEMETRY
  sim/engine.ts              snapshot(), qedReadout() uses delivered dipoles()
  ui/Instrument.tsx          numbers on screen, including commanded vs delivered
        ↓
STRONG-FIELD / PAIR APPROXIMATION
  sim/qed.ts                 invariantsOf (F, G), regimeOf, pairRate, sampleStrongField, sweepCommanded
  sim/engine.ts              schwingerSweep() calls sweepCommanded. It does not set vacuumBore.
```

Separately, and only forward:

```
?????  →  HYPOTHESIS VISUALIZATION
  params.vacuumBore, params.ashton, params.rayMode, params.anchor, params.anchorKm, params.anchorBearing
  sim/engine.ts     syncBore copies vacuumBore onto display. Nothing computes it from E/Es or from the pair rate.
                    snapshot().axes is geometry telemetry only. It is not an input to dipoles, energy, or moveNodes.
  ui/Viewport.tsx   BoreHistory draws the hypothesis tube only when display.vacuumBore is set by that flag.
                    Aim axis is a short body-scale dashed ray. The range inset is log-compressed screen space.
                    Neither is a path to the anchor, and neither is read by the solver.
  ui/Instrument.tsx seam tab. The ????? cell is a label. It is not a transition.
```

## Experiment presets

`sim/presets.ts` defines five scripts as functions of integrator time.
`sim/experimentRun.ts` writes them through `experimentHost.setControls` before each existing `engine.step` in `TriadPage.tsx`.
Replay is the same script again. 0.25× changes `timeScale` only. The step stays 1/60 s.
Held keys are reapplied every step. That is not a solver lock.
`sim/runResult.ts` writes the post-run card from integrator-time samples already taken during that run. It does not step the solver and it does not add a threshold.
`seatBendDeg` is a geometric offset on node 2 when spacing is equal. Zero reproduces the old 120° ring. It is not an emitter phase and it does not enter `fields.ts` or `qed.ts`.

| Preset | Changes | Holds |
|---|---|---|
| 01 Control cliff | ω | speed, frame, E0, phase, frequency, airframe, R, a_max |
| 02 Break 120° | node-2 seat | E0, frequency, emitter phase, aircraft, ω |
| 03 Break phase | emitter phase | seats, R, ω, aircraft, E0, active count |
| 04 Schwinger sweep | E0 | aircraft, controller, geometry, phase, frequency, polarization, count |
| 05 Null A/B | one of E0, phase B, or active count | everything else |

E/Es = 1 does not set `vacuumBore`, the anchor, or a metric. Anchor range and bearing do not change peak E, peak B, F, G, the pair estimate, the energy ledger, or the controller.

## Not in this port

The ????? rung does not change the metric, the nodes, or the vacuum-bore flag.
No Pais, Puthoff, or Morris–Thorne transport law is implemented.


## Where to read each piece

| Concern | File | Symbols |
|---|---|---|
| Controller / tracking | `sim/engine.ts` | `moveNodes`, `seek`, `delayed`, `commandAngles`, `saturationOf` |
| Latency and acceleration cap | `sim/engine.ts` | `delayed` (latency buffer), `seek` (clips acceleration at `aMax`) |
| Orbit rate and ω²R | `sim/engine.ts` | `seek` subtracts `ω²` times the slot offset; `saturationOf` reports `ω²R / a_max` |
| Commanded R vs clearance vs actual | `sim/airframe.ts` `splitRadii`; `sim/engine.ts` `clearedR`, `enforceClearance`, `clearanceReadout` |
| 777-200ER solid | `sim/airframe.ts` | `B777`, `skinDistance`, `AIRFRAME_MESH` |
| Geometry frames | `sim/engine.ts` | `orbitPlane`, `borePlane`; `sim/types.ts` `GeoFrame` |
| Modes | `sim/types.ts` `Mode`; `sim/engine.ts` `moveNodes` (scripted / tracking / networked / phase-locked) |
| Source / emitter state | `sim/engine.ts` `dipoles`, `emPhase`, `updatePhase`, `onPreset`; phases on `Params` |
| Logarithmic amplitude | `ui/Instrument.tsx` | the source-amplitude slider writes `eRef` |
| Reservoir vs delivered field | `sim/engine.ts` | `energyStep`, `fieldScale`; telemetry in `qedReadout` |
| Maxwell point sample | `sim/fields.ts` | `fieldAt` |
| Maxwell face / Poynting | `sim/engine.ts` `paintField`; `ui/Viewport.tsx` `FieldSlice`, `PoyntingArrows` |
| Source-locus history | `sim/engine.ts` `recordBore`, `syncBore`; `ui/Viewport.tsx` `BoreHistory` |
| Field telemetry | `sim/engine.ts` `snapshot`, `qedReadout` | peak \|E\|, peak \|B\|, E/Es, c\|B\|/Es, where |
| F and G | `sim/qed.ts` | `invariantsOf` |
| Constant-field pair estimate | `sim/qed.ts` | `pairRate`, called from `sampleStrongField` |
| Ladder | `ui/Instrument.tsx` | `StrongFieldLadder` — CLASSICAL EM → STRONG-FIELD QED → E/Es = 1 → PAIR PRODUCTION → ????? |
| Schwinger sweep | `sim/qed.ts` `sweepCommanded`; `sim/engine.ts` `schwingerSweep`; chart in `ui/Instrument.tsx` |
| Freeze A / Freeze B | `sim/store.ts` `freeze`; comparison text `sim/qed.ts` `compareCaptures` |
| Test Maneuver | `sim/engine.ts` `triggerManeuver` (14 s command override) |
| Control-experiment buttons | `sim/engine.ts` `applyExperiment` |
| Page clock | `TriadPage.tsx` `useSim` | fixed `1/60` s, max 5 substeps, publish every 0.1 s. Calls `experimentRun.beforeStep` then `engine.step`. |
| Reset | `sim/engine.ts` `reset`, reached from the Reset button through `sim/store.ts` |
| Preset scripts | `sim/presets.ts`, `sim/experimentRun.ts` | five macros over `experimentHost` |
| Aim axis / range inset | `ui/Viewport.tsx`, `ui/Experiments.tsx` `RangeInset`, `sim/anchorView.ts` | local ray; `compressedRadius` |

`clearHistory` on the engine drops plotted samples and source-locus samples only. It does not clear the latency buffer and it does not change the Maxwell update.

## TRIAD v0.1 presentation (on main)

Main designates **TRIAD v0.1 · Research Instrument Preview**. Display focus (`BALANCED | AIRCRAFT | FIELD | SOURCES`) is opacity only in `ui/displayFocus.ts`. It is not a `Params` field and is not written into COPY RUN. Default `showBore` is off so source-locus helices do not cover the first frame. The 239-lives sentence lives in `TriadNotes`, not over the range frame.

The on-screen E/Es ratio is peak delivered `|E| / Es`. `pairRate` uses `ε`, not that displayed peak.

## v0.2 field bureau (this branch)

Visualization reads the existing Hertzian kernel. It does not write dipoles, phases, or hypothesis flags back into Maxwell, QED, or the controller. The five experiment presets are untouched.

```
engine.sources() / formation() / toView()     read-only seam. sources() latches emitter phase and does not step.
sim/topology.ts                               instantaneous B; RK2 streamlines; magnetic-null search; div B; C3 residual
sim/qed.ts                                    reused, not rewritten
sim/bureau.ts                                 debounced survey and dipole copies at Freeze A/B
ui/FieldLines.tsx                             streamlines, slice, r < 4 m spheres, C3 ticks, magnetic-null marks
ui/RideDock.tsx                               selector, Ride / Pause / Restart over the existing experiment runner
```

A magnetic-null candidate is a place where sampled `|B|` is numerically small. It is not the Null A/B experiment, which changes one control and compares telemetry. Source helices are emitter history, not magnetic field lines. A null is not reconnection. Energy balance stays NOT EVALUATED. The ????? seam is unchanged.


## CC-R1A symmetry qualification (diagnostics only)

Baseline `6c4909dc`. No change to `fields.ts`, `qed.ts`, `engine.ts`, `types.ts`, defaults, the energy ledger, or the controller. The hypothesis seam is untouched.

```
sim/symmetry.ts      symmetryReport, residualStats, phaseWinding, samplePoints, rotateVec   (new, read-only)
sim/topology.ts      symmetryScore (legacy static readout + report), searchNulls(kind), scaleReadout, survey rows "symmetry", "scale"
sim/bureau.ts        wavelengthTurns adds side √3R/λ and kR; note carries the amplitude-null line
ui/FieldBureau.tsx   wording only: instantaneous vs cycle-persistent nulls, scale sentence, rotations sentence
```

Convention: F(x, φ) = Re(F̃(x) e^{+jφ}). R is +120° right-handed about the unit orbit normal n̂, about the formation origin.

| Relation | Test | Meaning |
|---|---|---|
| q = 0 | F̃(Rp) = R F̃(p) | static C3 at every phase |
| q = ±1 | F̃(Rp) = e^{±j2π/3} R F̃(p) ⇔ F(Rp, φ) = R F(p, φ ± 2π/3) | combined rotation + phase shift |
| cycle average | ½\|F̃(Rp)\|² = ½\|F̃(p)\|² | holds for any one q; cannot separate them |

q is the angular harmonic index modulo 3. It is not a pure OAM ℓ, and it is not checked by any mode decomposition here (reserved for CC-R1B). Tests show q equals the source phase winding w about +n̂ for the fixtures. The sign therefore depends on the handedness of (e1, e2, n̂). In the engine's world frame, 0/120/240 reads as q = w = −1.

Residuals: scale S = median max(|a|,|b|); pairs with both below 1e-6 S are near-zero (kept in the global residual, reported as |Δ|/S); pointwise |Δ|/max(|a|,|b|) on the rest; global √Σ|Δ|² / √Σ(|a|²+|b|²)/2. S = 0 is NOT EVALUATED, never symmetric. The legacy `symmetryScore.residual` is now the scale-aware pointwise mean for +120° only. Before this change, a zero field read as 0.00 % (symmetric), and exact zeros on mirror lines read as O(1) asymmetry.

Nulls: `kind: "instantaneous"` minimises |Re(B̃ e^{jφ})| at one φ. `kind: "amplitude"` minimises |B̃|, which vanishes only if B vanishes at every phase. Each instantaneous hit carries `ampRatio` and `persistent`. The second-start nudge (1.2 m) is fixed and not scaled to λ. At 100 MHz (λ ≈ 3 m) it can land in a neighbouring λ-scale dip, so deep amplitude nulls may read under-resolved.

Rotations are separate quantities: mechanical orbit rate Ω (`orbitRate`), carrier ω = 2πf (`freqHz`), and emitter phase ordering (`phaseA..C`, winding w). Material rotation and vorticity do not exist in this solver. Phase winding is not material rotation.

Scale: λ = c/f. Triangle side √3R/λ (≈ 27.7 at 48 m, 100 MHz), ring diameter 2R/λ (≈ 32.0), kR (≈ 100.6), orbit-center k r to the nearest source, and array Fraunhofer distance 2(2R)²/λ (≈ 6.15 km).

## CC-R1B angular harmonic spectroscopy and scale qualification (diagnostics only)

Baseline R1A `b25b9373`. No change to `fields.ts`, `qed.ts`, `engine.ts`, `types.ts`, the energy ledger, the controller, or the hypothesis seam. Engine defaults are unchanged. The new bureau settings default to off, `aircraft`, and `legacy`.

```
sim/harmonics.ts     q-class projection P_q, ring spectra (FFT / masked LSQ), N vs 2N resolution, suggestN   (new, read-only)
sim/qualify.ts       reflection (polar E, axial B), origin vs centroid, frozen-position heuristics,
                     electrical-size sweep rows, Three Clocks, Field Bureau spectroscopy view            (new, read-only)
sim/topology.ts      searchNulls(..., verifier = "legacy" | "scaled"); SurveySettings.nullVerifier (optional)
sim/bureau.ts        settings spectro, spectroOrigin, nullVerifier; store.spectro
ui/FieldBureau.tsx   Spectroscopy toggle, origin and verifier selectors, SpectroCard
scripts/triad-cc-r1b-sweep.ts   reproducible sweep tables (npx tsx scripts/triad-cc-r1b-sweep.ts [--json])
```

Projection, with vector rotation (R acts on the vector, not only on the point):

  P_q F̃(p) = (1/3) Σ_{m=0..2} e^{−j q m δ} R^{−m} F̃(R^m p),   δ = 2π/3,  q ∈ {0, +1, −1}.

Σ_q P_q = 1, P_q² = P_q, and ⟨P_q F, P_q′ F⟩ = 0 under the norm summed over complete orbits {p, Rp, R²p}. Samples are generated orbit-closed. If any one point is inside the 7 m halo, the whole orbit is dropped. The weight w_q is the share of the sampled ‖F‖² in class q. It is a weight over the sample set, not an energy: there is no volume integral and no ε0 or μ0 factor. E and B are reported separately. A disagreement is flagged when the dominant class differs or when any weight differs by more than 0.05.

Ring spectra are taken in the co-rotating basis: u1 = unit(e1 ⟂ n̂), u2 = n̂ × u1, ρ̂ = cos φ u1 + sin φ u2, φ̂ = n̂ × ρ̂. The coefficient is a_{c,m} = (1/N) Σ F_c(φ_k) e^{−jmφ_k}, and synthesis is Σ a_{c,m} e^{+jmφ}. Class q allows only m ≡ q (mod 3), and Cartesian components break that rule. Under e^{+jωt}, a harmonic with m > 0 moves in the −φ sense at ω/|m|.

- Full rings use an FFT with |m| ≤ ⌊(N−1)/2⌋ (Nyquist).
- Rings with excluded samples use least squares on the valid samples only, with M ≤ (valid − 1)/4, and are never zero-filled.
- A line is reported only when N and 2N agree within 1e-6 of the peak. Convergence also requires power beyond the coarse M below 1e-9.
- The off-sample residual is evaluated at midpoints not used in the fit.

Source phase winding, angular field harmonics, sampled angular spectral weight, and electromagnetic OAM are four different quantities. No OAM flux is computed.

Reflection uses M = I − 2ssᵀ with det M = −1. The transformed fields are E′(p) = M E(Mp) and B′(p) = −M B(Mp). The tests check that this equals the field of the mirrored sources, and that the polar rule for B fails.

Null verifier `scaled`: local length L = max(0.02 m, min(λ/8, cell/4, clearance/2)). It polishes the minimum with steps down to L/64, nudges the second start by L instead of 1.2 m, and uses agreement radius min(2.5 m, L). The ratio thresholds (0.02 verified, 0.2 candidate) are unchanged. `legacy` remains the default and is byte-identical to R1A on the A/B fixtures.

The frozen-position indicators (β, Ω/ω, source shift during light time, k·shift) are heuristics, not error bounds. Liénard–Wiechert is not implemented.

## CC-R2-A Medium Gate: read-only constitutive diagnostics (domain L-M)

```
sim/medium.ts        Medium Gate: provenance schema, gas state (ideal gas, ISA-1976 troposphere), ITU-R P.453 dry ε_bg,
                     scalar cold-electron Drude, passive √ε branch, R/L/P magnetization assessment + 3×3 handedness solve,
                     regime descriptors, lengths/times, prescribed-field validity, presets            (new, imports fields.ts only)
sim/ledger.ts        exchange-ledger types and display population (COMPUTED / ESTIMATED / UNIMPLEMENTED /
                     NOT_EVALUABLE / NOT_MODELLED); residuals NOT_EVALUABLE; closure NOT CLAIMED       (new, read-only)
sim/domains.ts       L-G, L-Φ, L-F, L-M, L-B, L-S, L-T, X, H; ride-to-domain map; H source terms (none implemented) (new, data only)
sim/bureau.ts        settings medium (false), mediumPreset, mediumNe, mediumSample; store.medium; engineSourceState()
ui/FieldBureau.tsx   "Medium gate" toggle and MediumCard (seven sections)
scripts/triad-cc-r2-operating-point.ts   benchmark B14 from the live engine
```

Conventions: F = Re(F̃ e^{+jωt}), F̃ peak; E_rms = √(½ Ẽ·Ẽ*); p_abs = ½ Re σ |Ẽ|².

  σ = ε0 ωp²/(ν + jω),   ε_r = ε_bg − ωp²/[ω(ω − jν)],   k = (ω/c)√ε_r with Im k ≤ 0, k = β − jα.

Field e-fold length 1/α, intensity e-fold length 1/(2α). α > 0 with Re σ = 0 is evanescent, not absorbing. The good-conductor δ is shown only when |σ|/(ωε0) ≥ 10 ε_bg and ν ≥ 10ω.

Inputs: the delivered source state (engine.sources() after the energy budget, plus the energy snapshot), never E_ref. At defaults delivered/commanded = 0.514732 = √(265200 W / 1000945 W). A commanded-amplitude fixture is labelled "NOT an engine operating point".

Default ν for air is the thermal value from the zero-field dry-air mobility, Nμ = (4.7 ± 0.2)e6 cm s⁻¹ Td⁻¹ (ν ≈ 9.5e10 s⁻¹ at sea level). The patent-derived 5e9·p[Torr] scaling is available only as a labelled provisional benchmark assumption. Attachment, energy-loss and ionization rates are UNAVAILABLE and are not fabricated.

Ionization classes: A neutral, B prescribed external (declared n_e, never a TRIAD output). C (field-generated) and D (evolving) are refused as not implemented.

Prescribed-field validity factors: |ε − 1|, |n′ − 1| k0 L_path, α L_path, |σ|/(ωε0), |Ω_ce|/|ω − jν|, region vs path. Each < 0.1 is adequate, 0.1 to 1 marginal, ≥ 1 "REQUIRES SELF-CONSISTENT FIELD SOLUTION". Boundary (L-B) and back-reaction are always "not modelled". The constitutive verdict (VALID / VALID WITH WARNINGS / OUTSIDE MODEL DOMAIN) is reported separately.

Not changed: engine, kernel, controller, defaults, Params.constitutive / dnAlpha / rayMode / plasmaCosmetic. The card is off by default and is not evaluated when off. No visual effect is added to the scene. L-S and L-T are conceptual only.

## CC-R2-B material-data qualification (diagnostics only)

```
sim/phys.ts          QE, ME, KB (shared constants; breaks a medium ↔ collisions import cycle)          (new, pure)
sim/collisions.ts    cross-section tables (elastic | effective | rotational | vibrational | electronic | attachment |
                     ionization), mixture validation (elastic and effective never mixed: double counting), two-term
                     EEDF averages ⟨ν⟩, ν_DC, σ(ω) for thermal / prescribed-T_e Maxwellian / external tabulated EEDF;
                     "unsolved non-equilibrium" returns nothing; no extrapolation outside a table; elastic-recoil
                     energy-loss bounds (τ_ε upper bound, ΔT_e upper bound, W5 status, gas heating time); LXCat text
                     parser for user-downloaded files. No cross-section data are bundled.         (new, imports phys.ts only)
sim/medium.ts        ν from mobility marked PROVISIONAL with the Milloy, Reid & Crompton (1975) citation; temperature-
                     extrapolation warning separate from the ±4 % measurement uncertainty; W4/W5 notes from the bounds;
                     new time rows τ_m, τ_ε (upper bound), attachment / recombination / ionization (UNAVAILABLE), gas
                     heating; validity now reports adequacy, completeness (COMPLETE | INSUFFICIENT INFORMATION), missing
                     factors, scope omissions and medium-modified-field need (NOT INDICATED | INDICATED | UNDETERMINED)
ui/FieldBureau.tsx   PROVISIONAL badge; validity section lists adequacy, completeness, constitutive model, field need
```

Headline verdict: REQUIRES if any evaluated factor requires it; otherwise INSUFFICIENT INFORMATION if any applicable factor is not evaluable (magnetization without B₀, region extent undeclared); otherwise the adequacy. "Not applicable" factors (magnetization with no free electrons, inhomogeneity in vacuum) do not block completeness. Boundary and back-reaction are scope omissions of every CC-R2 phase and are listed, not scored. The air presets declare an unbounded homogeneous region (illustrative); the lab and ionosphere references leave it undeclared and are therefore INSUFFICIENT by design.

Not changed: engine, kernel, controller, defaults, ride presets, fields.ts. Nothing evolves (no species densities or temperatures). No visual effect added.

## CC-R2-C1 The Immersed Field: homogeneous-medium dipole kernel (separate, supporting experiment)

```
sim/immersed.ts         separate electromagnetic kernel for an INFINITE HOMOGENEOUS ISOTROPIC medium. exp(+jωt) peak
                        phasors; ε_r = ε′ − jε″ (passive, ε″ ≥ 0), μ_r real > 0 (μ_r = 1 for every shipped medium);
                        k = k0 √μ_r √ε_r on the passive branch Im k ≤ 0; η = ωμ/k. Full near (1/r³, screened by ε),
                        induction (1/r²) and radiation (1/r) terms of Ẽ and H̃ from the Lorenz-gauge vector potential;
                        not a vacuum field multiplied by exp(−αr). ⟨S⟩ = ½Re(Ẽ×H̃*), p_abs = ½ωε0ε″|Ẽ|². Closed-form
                        single-dipole flux P(r), Gauss–Legendre sphere flux and radial-panel shell absorption.
                        Refuses active media (ε″ < 0), μ_r ≤ 0 and ε_r = 0. Exclusion radius R_MIN = 4 m (as fields.ts).
                        Imports fields.ts and medium.ts only.                                        (new)
sim/immersedCompare.ts  media (vacuum, ITU dry air, lossless ε 4, absorbing 2.25 − 0.25j, provisional dry / humid Drude
                        with PRESCRIBED n_e), point metrics, slices, a confined null search with a cancellation ratio
                        |ΣB_i|/Σ|B_i|, q-class and ring-harmonic diagnostics reused from harmonics.ts.      (new)
sim/collisions.ts       ν_ε (energy-relaxation average) added to EEDF averages; BOUND_LABEL "conditional constant-ν model
                        bound"; ω-free heating bound. Maxwellian EEDF: ν_ε ≥ ν_DC for any σ_m (AM–HM); Druyvesteyn
                        counterexample 2√2/3 < 1 tested.
sim/medium.ts           W4/W5 rows and notes relabelled as conditional constant-ν model bounds; W4 "negligible" only if
                        the ω-free bound is below 0.1 T_g.
sim/bureau.ts           settings immersed (default false), immersedMedium, immersedNe; immersedView computed only when on.
sim/domains.ts          rides: parting-the-continuum = flagship; immersed-field = supporting experiment;
                        molecular-choir = future conceptual (depends on qualified cross sections and a solved EEDF).
ui/ImmersedCard.tsx     vacuum | medium | difference for |E|, |H|, phase, ⟨S⟩ (arrows = energy-flux direction), p_abs;
                        shared scales; under-sampled phase flagged; banner verbatim.                 (new)
ui/FieldBureau.tsx      off-by-default toggle "The Immersed Field".
```

Source models: A fixed moment and C engine-delivered VACUUM moment as a fixture are implemented. B (fixed outward power through a declared surface) is investigated only: in a lossy medium the moment it implies depends on the reference radius and the near-zone dissipation diverges as 1/r³ at the source, so B is undefined without a finite source model. C is never a power-qualified operating point in a medium: source impedance, mutual loading and delivered power are not computed.

Mandatory banner: INFINITE HOMOGENEOUS MEDIUM. NO FINITE BUBBLE OR INTERFACE. NO MATERIAL MOTION COMPUTED.

Not changed: engine.ts, fields.ts (the default kernel), controller, defaults, topology, symmetry, harmonics. No finite regions, interfaces, material motion, ionization kinetics, confinement, metric deformation or temporal-crystal dynamics. L-S and L-T remain independent and unconnected. Constants note: μ0 ε0 c² − 1 = 4.7e-10 in fields.ts (CODATA 2018 μ0 with the pre-2019 ε0), which limits vacuum identity checks to ~1e-9; fields.ts was deliberately left unchanged.

## CC-R2-C2 The Boundary: planar interfaces, layered media and a dipole over a half-space (supporting experiment)

```
sim/interface.ts        plane wave from a lossless ambient onto passive planar media. exp(+jωt) peak phasors, passive
                        branch Im k_z ≤ 0 (radicand conditioned at grazing). Tangential V/I formalism: Y_TE = k_z/(ωμ),
                        Z_TM = k_z/(ωε). Stable Airy/Redheffer recursion on reflection coefficients with log-amplitude
                        accumulation (no transfer-matrix overflow; tested to κd = 1e5). Coefficients in every amplitude
                        basis (tangential, H-field, E-field: for TM, t_E = (η2/η1) t_H ≠ 1 + r_E). Fields by scalar
                        formulas and, independently, by explicit vector plane waves; ⟨S⟩; p_abs; energy ledger with
                        absorption from VOLUMETRIC QUADRATURE (graded Gauss–Legendre), compared with flux differences;
                        BC residuals (E_t, H_t, D_n, B_n; PEC σ_f and K_f). Refuses lossy ambient, active media,
                        θ ∉ [0°, 90°) and a PEC ambient.                                             (new)
sim/dipoleBoundary.ts   PEC images (p_img = 2(p·n̂)n̂ − p) and closed-form power ratios; quasi-static image with a
                        validity flag (k·max(2h, r) < 0.1); Sommerfeld vertical electric dipole over a half-space
                        (real-axis integration with branch-point grading, evanescent/propagating separation, power
                        from the reflected field at the source, surface closure). Refuses Re ε2 ≤ 0 (surface-plasmon
                        pole not handled). The horizontal dipole over a dielectric is a design note only.     (new)
sim/boundaryView.ts     The Boundary view model: 8 reference presets, x–z grid, ledger, residuals, phase-mask classifier.
                        Reads no engine state.                                                       (new)
sim/immersedCompare.ts  C1 reconciliation: absolute cancellation floor (1e-6 of max |B̃|) with `resolvable` flag;
                        local phase-quality classifier (low amplitude vs unresolved).
sim/bureau.ts           Immersed grid ≤ λ/5; settings boundary (default false) and boundaryState; setBoundary computes the
                        Boundary view on change only (not in recompute); ImmersedView carries engine t.
sim/domains.ts          L-B lists the boundary modules (status prescribed, reference only); ride the-boundary (supporting
                        experiment, reads L-F, L-M, L-B); RIDE_ACCESS navigation map (no coupling).
ui/BoundaryCard.tsx     incident / reflected / transmitted / total |E|, |H|, phase (masked), ⟨S⟩ with arrows, p_abs,
                        geometry; shared log scales (3–6 decades); ledger; residuals; reproducible state line; animated
                        phase fronts (rAF, slow motion, separate mode, pausable at fixed ωt).        (new)
ui/fieldColor.ts        colour maps shared by the Immersed and Boundary cards.                       (new)
ui/ImmersedCard.tsx     phase masks, engine snapshot time.
```

Mandatory banner: PLANAR INTERFACES ONLY. PRESCRIBED MATERIALS; NO MATERIAL MOTION COMPUTED. ARROWS ARE ELECTROMAGNETIC ENERGY FLUX, NOT AIR FLOW OR SPACETIME.

Not changed: engine.ts, fields.ts, controller, defaults, topology, symmetry, harmonics. No boundary enters the engine's field calculation; the airframe does not scatter. No finite 3D region (C3 is design only), material motion, force density, ionization kinetics, metric deformation or temporal-crystal dynamics. The constants floor (μ0ε0c² − 1 = 4.7e-10) limits TE energy closures and the PEC surface-current check to ~1e-9; TM closures reach rounding.
