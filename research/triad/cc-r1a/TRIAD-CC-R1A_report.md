# TRIAD-CC-R1A — Static and Spatio-Temporal Symmetry Qualification

Prepared 2026-12-09 · Claude · for joint review with ChatGPT · **not merged, not deployed**

## 1. Baseline identity

| Item | Value |
|---|---|
| Repository | `AetherTopologist/misterylabs` |
| R0 baseline (preserved) | `6c4909dca19ce04e8d2bdb913a5bd0412135a116` (main, 2026-12-06, "Merge pull request #51 … atlas-npc-001-1-avatar") |
| `origin/main` at start of R1A | same commit. Main has not advanced, so there were no intervening changes to review |
| Working tree at start | clean (0 modified, 0 untracked) |
| Review branch | `ccr-34f5446e-480y3b`, commit **`b25b9373ec224ca6f2d17ec425f0002218926b9f`**, one commit on top of the baseline, pushed. No PR opened |
| Baseline test status | 302 pass / 2 fail. Both failures are `src/instruments/higher-dimensional/mask-geometry.test.ts`, which needs `/workspace/attachments/*.glb` fixtures absent from this container. They are unrelated to TRIAD |
| Baseline `tsc -p tsconfig.app.json` | 24 diagnostic lines. None in TRIAD `sim/`; one in TRIAD `ui/Viewport.tsx` |
| Baseline `eslint src/instruments/triad` | 7 errors (`prefer-const` in `engine.ts` and in `topology.ts` `transversePoint`) |

## 2. Reproduction of R0 §1.4

**Fixture (R0 probe):** R = 48 m, f = 100 MHz, |p| from `solveDipoleMoment(100 V/m, 1e8, 30 m)` = TRIAD defaults. Axes: origin 0, e1 = x̂, e2 = ŷ, n̂ = ẑ (right-handed). Source k at azimuth 120°·k about +ẑ, at (R cos, R sin, 0).

Orientations:
- *world-vertical, in-plane* = ŷ (lies in the orbit plane, as with defaults `orient: vertical` + `frame: bore`)
- *orbit-normal* = ẑ
- *radial* = r̂_k

Phases are emitter phases in `fields.ts`'s convention F(x, φ) = Re(F̃ e^{+jφ}).

**Legacy residual formula (baseline `symmetryScore`):** rings 0.35R and 0.7R, 8 azimuths at a = 2πi/8 (starting on e1), skipping points within 7 m (`EXCLUSION_HALO`) of a source. For each point and each turn ∈ {120°, 240°}: |b0 − b1| / max(b0, b1, 1e-30), with b = instantaneous |B| at the observation phase. Residual = mean.

Run against the **unmodified baseline `topology.ts`** (extracted with `git show 6c4909d:…` into a scratch directory):

| Fixture | R0 reported (obs 0 / 0.7 rad) | Reproduced, baseline code | Match |
|---|---|---|---|
| world-vertical, equal | 54.28 / 49.24 % | 54.28 / 49.24 % | ✔ |
| world-vertical, 0/120/240 | 56.63 / 56.49 % | 56.63 / 56.49 % | ✔ |
| orbit-normal, equal | 0.00 / 0.00 % | 0.00 / 0.00 % | ✔ |
| orbit-normal, 0/120/240 | 44.79 / 39.18 % | 44.79 / 39.18 % | ✔ |
| radial, equal | 15.74 / 15.47 % | 15.74 / 15.47 % | ✔ (F3) |
| radial, 0/120/240 | 51.44 / 54.35 % | 51.44 / 54.35 % | ✔ |
| combined rotate + phase (R0 c3c probe, 16 pts) | 1.8e-14 % | 2.6e-14 relative (new phasor test, 60 pts) | ✔ |

**Additional defect found during reproduction (F5).** With every source dark (zero field), the baseline reports **0.00 %, "Sampled |B| repeats under 120° rotation"**. The formula 0/max(0, 0, 1e-30) = 0 turns an empty field into a symmetry claim. This is now NOT EVALUATED.

**Engine default (live `engine.sources()` after 2 s of stepping):** frame `bore`, orient `vertical`, phases 0/120/240. All three dipole axes are (0, 1, 0). q = 0: BROKEN (1.27); q = +1: BROKEN (1.73); q = −1: BROKEN (1.18); cycle average: BROKEN (0.89). The default polarization is **not** classified as symmetric under any relation.

## 3. Exact changed-file list (baseline → `b25b937`)

| File | Change |
|---|---|
| `src/instruments/triad/sim/symmetry.ts` | **new**, 425 lines. `symmetryReport`, `residualStats`, `phaseWinding`, `samplePoints`, `rotateVec`, `DEFAULT_PLAN`, `NEAR_ZERO_REL`, `EXACT_REL`, `APPROX_REL` |
| `src/instruments/triad/sim/symmetry.test.ts` | **new**, 244 lines, 20 tests |
| `src/instruments/triad/sim/topology.ts` | `symmetryScore` rewritten as a legacy readout over `symmetryReport`; `searchNulls(…, kind = "instantaneous")` gains an amplitude mode plus `kind` / `phaseRad` / `ampRatio` / `persistent` on every hit; new `scaleReadout`; `survey` adds `ampNulls`, `ampNullNote`, `scale`, `symmetry.report`, and rows `symmetry` and `scale`; unused `rodrigues` removed |
| `src/instruments/triad/sim/bureau.ts` | `wavelengthTurns` adds `side` and `kR`; status note adds the amplitude-null line |
| `src/instruments/triad/ui/FieldBureau.tsx` | wording only: null kinds, scale sentence, rotations sentence |
| `src/instruments/triad/AUDIT.md` | new "CC-R1A" section |

**Unchanged:** `fields.ts`, `qed.ts`, `engine.ts`, `types.ts` (no default changed), `presets.ts`, `experimentRun.ts`, `runResult.ts`, `store.ts`, `Viewport.tsx`, `FieldLines.tsx` (null markers unchanged). `parity.test.ts`, `presets.test.ts`, and `qed.test.ts` pass unchanged. The hypothesis seam (`vacuumBore`, `ashton`, `anchor*`, `vacuumGain`) is untouched and still forward-only. Nothing new reads or writes it.

## 4. Mathematical definitions

**Conventions.**
- Phasor F̃(x), instantaneous F(x, φ) = Re(F̃(x) e^{+jφ}), φ = ωt (observation phase), as in `topology.instantOf` and `qed.instant`.
- R is the proper rotation by +120° about the **unit** orbit normal n̂, right-handed (Rodrigues), about the formation origin. B is axial and E is polar; for a proper rotation both transform as F → R F.
- Handedness of (e1, e2, n̂) is reported (`report.handedness`) but **not** assumed. All tests use n̂ only.

**q-class relations (static and combined, phase-independent).** For each sample p:

  Δ_q(p) = ‖ F̃(Rp) − e^{j q 2π/3} R F̃(p) ‖,  q ∈ {0, +1, −1}, ‖·‖ = complex 3-vector norm.

- q = 0 is **static C3**: R F(p, φ) = F(Rp, φ) for every φ.
- q = ±1 is **combined rotation + temporal phase shift**. Δ_q = 0 for all p ⇔ F(Rp, φ) = R F(p, φ + q·2π/3) for every φ. *Derivation:* Re(e^{jqδ} R F̃(p) e^{jφ}) = R Re(F̃(p) e^{j(φ+qδ)}).
- Both phase-shift signs are evaluated. Since R³ = 1, {0, ±1} are the only consistent C3 relations, and a non-zero field satisfies at most one.
- **Sign verified, not assumed.** A direct test evaluates B(Rp, φ) against R B(p, φ ± 2π/3) at three φ for the 0/120/240 ring. The + sign matches to < 1e-10; the − sign differs by > 10 %. Empirically **q = w**, the source phase winding defined below, on both right- and left-handed axes.
- Computed for **B and E** (vector covariance), on phasors.

**Instantaneous checks at the chosen φ.** Static scalar ||B(Rp, φ)| − |B(p, φ)||; static vector ‖B(Rp, φ) − R B(p, φ)‖; combined vector ‖B(Rp, φ) − R B(p, φ ± 2π/3)‖.

**Cycle-averaged scalar.** ⟨|B|²⟩ = ½|B̃|². Compares ½|B̃(Rp)|² with ½|B̃(p)|². It holds whenever any one q relation holds, so it is phase-blind and **cannot separate q**. It is meaningful as "what a slow detector sees".

**Source phase winding w.** Live sources are ordered by right-handed azimuth about +n̂. Steps φ_{k+1} − φ_k are wrapped to (−π, π], and w = round(Σ steps / 2π). A ±180° step is flagged ambiguous, and w is undefined for fewer than two sources. w is a statement about **emitter phase ordering only**.

**Residual statistics** (`residualStats`), over pairs (a_i, b_i, |Δ_i|):

| Quantity | Definition |
|---|---|
| excluded | either end within `halo` (7 m) of a live source, an invalid kernel sample, or no live source |
| scale S | median over non-excluded pairs of max(a_i, b_i) |
| near-zero | max(a_i, b_i) < 1e-6·S. Kept in the global residual and reported as max |Δ_i|/S, so masking can hide at most 2e-6 of the median field. A pair where only one side is small is **not** near-zero |
| pointwise | r_i = |Δ_i| / max(a_i, b_i) on valid pairs: max and mean |
| global | √Σ|Δ_i|² / √Σ ½(a_i² + b_i²) over all non-excluded pairs |
| absolute | max |Δ_i| and rms |Δ_i|, in T (B), V/m (E), or T² (cycle average) |
| verdict | S = 0 or no valid pair → NOT EVALUATED. Global < 1e-9 and pointwise max < 1e-6 → EXACT TO NUMERICAL PRECISION. Global < 0.03 → APPROXIMATE. Otherwise BROKEN. These are diagnostic labels only and gate nothing |

**Sample plan (default).** In-plane rings at 0.35, 0.7, 1.3 R plus the 0.7 R ring lifted ±0.25 R along n̂; 12 azimuths from e1. That gives 60 pairs per relation.

**Legacy `symmetryScore.residual`** (kept for the Bureau text and the existing test) is now the scale-aware pointwise mean of the static **instantaneous** |B| relation, on the legacy 16 points, for +120° only. Its text now states both the static and the combined (phasor) results, plus w.

**Nulls.**
- `instantaneous` = minimum of |Re(B̃ e^{jφ})| at one φ: zero at that phase only.
- `amplitude` = minimum of |B̃|: B ≈ 0 at **every** phase.
- Each instantaneous hit carries `ampRatio` = |B̃(p)| / median |B̃| on the search grid, and `persistent` = ampRatio < 0.02.
- Labels and notes say neither kind implies a topology change, confinement, or transport.

**Scale readout.** λ = c/f, k = 2π/λ, kR, side √3R/λ, ring diameter 2R/λ, orbit-center distance to the nearest source in λ and k r, Fraunhofer distance 2(2R)²/λ, and an optional probe distance / aperture D.

- Source zone: k r < 1 reactive, < 10 intermediate, else radiation.
- Array label: 2R/λ < 0.3 electrically small, < 3 comparable, else electrically large.

At the defaults: λ = 2.998 m, **side = 27.73 λ**, diameter = 32.02 λ, kR = 100.6, Fraunhofer ≈ 6.15 km.

**Rotation separation (Task 5).** Mechanical orbit rate Ω (`orbitRate`), carrier ω = 2πf (`freqHz`), and emitter phase ordering (w) are reported as three separate quantities (Ω/ω ≈ 1.9e-9 at the defaults). Material rotation and vorticity do not exist in the solver. The UI and AUDIT text state that phase winding is not material rotation and that q is a harmonic class modulo 3, **not a pure OAM ℓ** (ℓ = 1, −2, 4 … all fall in q = +1).

## 5. Regression test matrix (`sim/symmetry.test.ts`, 20 tests, all pass)

| Fixture | q = 0 | q = +1 | q = −1 | ⟨\|B\|²⟩ | w | Axes |
|---|---|---|---|---|---|---|
| radial, equal | EXACT | BROKEN | BROKEN | EXACT | 0 | RH and LH |
| orbit-normal, equal | EXACT | BROKEN | BROKEN | — | — | RH and LH |
| orbit-normal, 0/120/240 | BROKEN | EXACT (B and E; instantaneous + EXACT, − BROKEN) | BROKEN | EXACT | +1 | RH and LH |
| reversed, 0/240/120 | BROKEN | BROKEN | EXACT | — | −1 | RH and LH |
| world-vertical in-plane, equal and 0/120/240 | BROKEN | BROKEN | BROKEN | BROKEN | — | RH |
| broken spacing, node-3 bend 0.1° / 1° / 10° | — | 0.068 < 0.63 < 1.15, strictly increasing, no threshold | — | — | — | RH |
| unequal amplitude, node 2 ×1.1 / ×1.5 | — | > 0.03, increasing | — | — | — | RH |
| one inactive source | BROKEN | BROKEN | BROKEN | — | — | RH |
| zero field (all dark) | NOT EVALUATED, no "NaN" in text | | | | NaN | RH |
| underflow (×1e-300) | NOT EVALUATED | | | | | RH |
| near-zero (×1e-150) | identical verdicts and residuals to nominal (scale invariance) | | | | | RH |
| F3 mirror-line zeros (radial, azimuth 0) | legacy residual < 1e-9; near-zero > 0 counted; near-zero max/S < 1e-9 | | | | | RH |
| one-sided small value | not masked: pointwise ≈ 1, BROKEN | | | | | synthetic |
| resolution: bend 1°, 6/12/24/48 azimuths | 6 vs 48 differ > 20 %; 24 vs 48 within 5 % | | | | | RH |
| resolution: exact fixture at 6/12/24 azimuths | EXACT at each | | | | | RH |
| sign convention, direct instantaneous check | + sign < 1e-10, − sign > 0.1 | | | | | RH |
| no mutation of input dipoles | `structuredClone` deep-equal | | | | | RH |
| phase winding with 1 source / with a 180° pair | NaN / ambiguous | | | | | RH |
| scale at defaults; at 100 kHz | 27.73 λ side, 32.02 λ diameter, kR 100.6; "electrically small", "reactive near zone" | | | | | — |
| null kinds | equal-phase center: instantaneous + persistent; 0/120/240: some hits "this phase only"; amplitude hits carry kind and NaN phase; no "reconnect" in notes | | | | | RH |

Full suite: **322 pass / 2 fail** (the same 2 unrelated `.glb` tests as baseline). TRIAD: 57/57. `tsc`: 24 lines, identical to baseline. `eslint` TRIAD: 7 errors, identical to baseline (none in new code).

## 6. Before / after numerical results

Same R0 fixture and axes, observation phase 0 and 0.7 rad. "Legacy" = `symmetryScore.residual`. Columns q = 0/+1/−1 and ⟨|B|²⟩ are the new global relative residuals (phase-independent).

| Fixture | Legacy before | Legacy after | q = 0 | q = +1 | q = −1 | ⟨\|B\|²⟩ | best q | w | valid / near-zero / excluded |
|---|---|---|---|---|---|---|---|---|---|
| world-vertical, equal | 54.28 / 49.24 % | 54.28 / 49.24 % | 1.7 | 1.2 | 1.2 | 0.88 | (−1, broken) | 0 | 60/0/0 |
| world-vertical, 0/120/240 | 56.63 / 56.49 % | 55.60 / 54.43 % | 1.2 | 1.7 | 1.3 | 0.86 | (0, broken) | 1 | 60/0/0 |
| orbit-normal, equal | 0.00 / 0.00 % | 0.00 / 0.00 % | **2.7e-14** | 1.7 | 1.7 | 1.3e-14 | 0 | 0 | 60/0/0 |
| orbit-normal, 0/120/240 | 44.79 / 39.18 % | 48.81 / 39.96 % | 1.7 | **2.6e-14** | 1.7 | 1.5e-14 | +1 | +1 | 60/0/0 |
| orbit-normal, 0/240/120 | 44.79 / 39.18 % | 40.76 / 38.40 % | 1.7 | 1.7 | **2.8e-14** | 1.5e-14 | −1 | −1 | 60/0/0 |
| radial, equal | **15.74 / 15.47 %** | **0.00 / 0.00 %** | **3.2e-14** | 1.7 | 1.7 | 1.1e-14 | 0 | 0 | 42/**18**/0 |
| radial, 0/120/240 | 51.44 / 54.35 % | 58.37 / 57.68 % | 1.7 | **3.2e-14** | 1.7 | 1.7e-14 | +1 | +1 | 60/0/0 |
| orbit-normal, 0/120/240, bend 1° | 35.33 / 35.63 % | 34.48 / 31.85 % | 1.7 | 0.63 | 1.7 | 0.26 | (+1, broken) | +1 | 60/0/0 |
| same, bend 10° | 38.88 / 45.49 % | 39.97 / 44.31 % | 1.5 | 1.1 | 1.5 | 0.43 | (+1, broken) | +1 | 60/0/0 |
| same, node 2 ×1.5 | 44.82 / 42.70 % | 52.10 / 41.16 % | 1.7 | 0.34 | 1.7 | 0.52 | (+1, broken) | +1 | 60/0/0 |
| same, node 3 dark | 39.57 / 43.68 % | 41.93 / 47.52 % | 1.6 | 0.99 | 1.6 | 0.92 | (+1, broken) | 0 | 60/0/0 |
| all dark (zero field) | **0.00 / 0.00 % ("repeats")** | **NaN → "not evaluated"** | — | — | — | — | — | — | 0/0/60 |
| ×1e-300 (underflow) | 0.00 / 0.00 % | NaN → "not evaluated" | — | — | — | — | — | (+1) | 0/60/0 |

Notes:
- Legacy after ≠ before for asymmetric fixtures (for example 44.79 → 48.81 %) because the legacy readout now compares +120° only, and the 240° comparison is no longer averaged in. For symmetric fixtures it is redundant (R² = R⁻¹). The verdict class is unchanged in every case.
- Phase reversal: the legacy static scalar gives **identical** values for 0/120/240 and 0/240/120 (44.79 %), so it cannot see ordering. The q tests separate them exactly (+1 vs −1).
- An electrically large ring is very sensitive to geometry. A 0.1° seat bend moves node 3 by 8.4 cm ≈ 0.028 λ (about 10° of path phase) and already gives a 7 % combined residual.

**UI** (Bureau panel, rendered from the dev server with the page's own stylesheet; text copies alongside):
- `ui-1-default.png`: defaults. Static 58 % and "no C3 relation holds"; two instantaneous candidates, both "this phase only"; no amplitude null.
- `ui-2-equal-phase.png`: "Find the snowflake" (world frame, normal dipoles, equal phase, 1 MHz). Static exact; center null instantaneous **and** cycle-persistent.
- `ui-3-triad-0-120-240.png`: same, phases 0/120/240. Static 43.9 % broken; **combined exact, q = −1**.
- `ui-4-reversed-0-240-120.png`: combined exact, **q = +1**.

The engine's world frame (e1 = level right, e2 = level forward, n̂ = up) is ordered clockwise about +n̂. So 0/120/240 is w = q = −1 there and +1 in the right-handed test axes. This is the sign dependence the qualification is meant to expose rather than assume. The UI text prints w beside q.

## 7. Explicit limitations

1. **Sampling, not proof.** 60 pairs (default) or 16 (legacy) on fixed rings. "Exact" means to floating-point precision at those samples, not a theorem. Off-plane coverage is limited to ±0.25 R lifts on one ring.
2. **Origin is the formation origin (the aircraft).** In a live run the controller places nodes with tracking error, so C3 about the aircraft is generally approximate. That is correct behaviour, but the residual mixes controller error with design asymmetry. No "about the node centroid" variant exists yet.
3. **Rotation axis is the orbit normal only.** Other axes and reflections (σ_v, which would separate C3 from C3v) are not tested.
4. **q is a class modulo 3, not a mode spectrum.** No decomposition into angular harmonics and no power fraction per q is computed. That is reserved for CC-R1B.
5. **Thresholds** (1e-6 near-zero, 1e-9 exact, 0.03 approximate) are documented diagnostic labels, chosen against observed round-off (~1e-14). They gate nothing.
6. **Null verifier.** The pre-existing second-start nudge (1.2 m) and grid (5³/7³ over ±1.2 R) are not scaled to λ. At 100 MHz (λ ≈ 3 m) the nudge is 0.4 λ, so the equal-phase center amplitude null (depth 1.8e-16) is labelled *under-resolved* by the amplitude search. The instantaneous hit at the same spot is verified and flagged persistent. I left this unchanged to avoid altering existing null outputs.
7. **Survey cost** rises from 3.0 to 4.6 ms per survey (amplitude search plus two symmetry plans), measured headless on default params.
8. **Moving sources.** All tests use the frozen phasor kernel (retardation from current positions; the `motionState` caveat still applies).
9. **Screenshots** are panel-only re-renders. The live page's sticky stage and plot dock overlap the panel in a headless 1200 px viewport. That is layout behaviour, unchanged.

## 8. Commit identity / review branch

`ccr-34f5446e-480y3b` @ `b25b9373ec224ca6f2d17ec425f0002218926b9f`, pushed to origin. No pull request, no merge, no deploy. A PR into `main` can be opened on request after review.

## 9. Recommendation for CC-R1B

Scope: **angular mode content and symmetry completeness, still diagnostics-only.**

1. **Discrete C3 projection.** F̃ = Σ_q F̃_q with F̃_q(p) = ⅓ Σ_{m=0..2} e^{−jq m 2π/3} R^{−m} F̃(R^m p). Report the energy fraction in each q per sample shell. This is exact, cheap, and generalises the R1A verdicts into continuous numbers. A perturbed ring then reads, for example, "97 % q = +1, 3 % q = 0", not merely "broken".
2. **Azimuthal harmonic spectrum on rings.** FFT of the cylindrical components (B_ρ, B_φ, B_z) and E around rings of several radii and heights, with ℓ resolved to ±N/2. This shows explicitly that a three-element ring populates ℓ = 1, −2, 4, … (q = +1 aliasing). Report the angular-momentum flux density per ℓ on a far-field sphere only where kr ≫ 1 and r > 2D²/λ. Otherwise label it near-field and unsuitable for an OAM reading.
3. **Reflection symmetry (σ_v) and centroid origin**, to separate C3 from C3v and design asymmetry from controller error.
4. **λ-aware null verification** (nudge and grid scaled to min(λ/8, cell)), behind a flag, with before/after comparison as in R1A.
5. **Moving-source caveat.** Quantify the Doppler and phase error of the frozen-position kernel for the orbit (βΩ-scale) so R1B results carry an explicit bound.

Still out of scope for R1B: medium response, Regime Card (CC-R2), transport, metric.

## 10. Note on the newly supplied screenshots (Hypothesis A source)

The two new images are an Ashton Forbes post (11 Jan; a reply shows "This post was deleted by the post author") and the thread continuing to @TMBSPACESHIPS. They supply the Hypothesis A claims that were missing in R0:

| Claim (verbatim gist) | Counterpart / status | R1A relevance |
|---|---|---|
| "Directionality can be determined from the orientation of the plasma fusion drones that spin around the plane. It's going backwards." | An interpretation of unauthenticated footage. No coordinate system is given. Apparent rotation sense in video also depends on the camera's line of sight | R1A shows that the **field rotation sense is set by phase ordering (q = w), not by the mechanical orbit**. Neither one is a direction of travel |
| "teleportation … must be some kind of coordinate system, analogous to warp gates" | Undefined mechanism | — |
| "General Relativity teaches us all frames of reference are the same, BUT … there may be an absolute reference frame" | GR's general covariance says the laws take the same form in all coordinates, which is not the same claim. Observationally there is a cosmological rest frame (the CMB dipole frame) without any violation of local Lorentz invariance. A *dynamically* preferred frame is tightly constrained (Kostelecký & Russell, RMP 83, 11) | Supports R0's distinction: medium/cosmic rest frames are physical; a destination frame is not |
| "Otherwise the orbs shouldn't have to spin along the vertical axis of the plane" | Kinematic observation. TRIAD's `frame` options (world/body/velocity/bore) already parameterise the ring normal | R1A's handedness finding: the "sense" of a spin depends on which normal is used |
| "absolute reference frame is mentioned both by Eric W. Davis and John Cramer in 'Frontiers for Propulsion Science'" | **Still unverified at passage level.** The book is *Frontiers of Propulsion Science* (Millis & Davis eds., AIAA 2009). Ch. 15 Davis pp. 471–507 is confirmed. Ch. 16 Cramer's page range is not verified. Plausibly the source refers to FTL-causality discussions, where avoiding paradoxes is often argued to require a preferred frame. That would be a *consistency condition* on hypothetical FTL, not evidence of one. Needs a page-cited quote | — |
| SK: "Magnetic floating sphere … three spheres spinning for 33 seconds …" | Undefined | — |

None of these changes the R1A scope. They reinforce keeping orbit sense, phase ordering, and any future "direction" readout as separately measured quantities.
