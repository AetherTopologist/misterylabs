# TRIAD-CC-R1B: Angular Harmonic Spectroscopy and Scale Qualification

**Status:** Diagnostic checkpoint, pushed to a separate branch for review. Not merged, not deployed, no PR.

**Separation used throughout:** OBSERVATION means a computed number from this code. MODEL means what the kernel assumes. INTERPRETATION means what a number does or does not imply. SPECULATION is kept out.

This checkpoint measures the angular structure of the electromagnetic field of three Hertzian dipoles. It does not test, and cannot support, any propulsion, transport, confinement, or MH370 claim.

---

## 1. Baseline and candidate identities

| Item | Value |
|---|---|
| R1A checkpoint (preserved) | `b25b9373ec224ca6f2d17ec425f0002218926b9f`, tree `f1d0ab9f5bb14b47c0343abaeafd059e496cc393`, branch `ccr-34f5446e-480y3b` (remote still points here) |
| R1B candidate | `65a00e2c165bc50faa7c262dc2607a333d82ca62`, tree `af9e45063ecce563f4bcb87c333e33b8656f1318`, branch `ccr-34f5446e-480y3b-r1b` (two commits: `daf1585` main change, then `65a00e2` card holds-test fix) |
| Ancestry | `6c4909d` (PR #51) → `b25b937` (R1A) → `daf1585` → `65a00e2` (R1B). R1B is two commits on top of R1A. |
| Current `origin/main` | `a8a17cab9ae730c907448fd59a31a1b444ba8b36` (PR #54, BABEL/Atlas). Main is not an ancestor of R1A or R1B. |

**Main versus TRIAD.** Since merge base `6c4909d`, main has changed 13 files (+1679 lines). None are under `src/instruments/triad`, and none are `package.json`, `package-lock.json` or `vite.config.ts`. No rebase was needed, and none was done.

**Working tree at start:** clean.

**R1A reproduced before any R1B edit:** 322 passed, 2 failed.
- The 2 failures are missing assets, not TRIAD regressions. Both are `src/instruments/higher-dimensional/mask-geometry.test.ts` ("Einstein relief", "Tesla relief"), which need `/workspace/attachments/*.glb`. Those files are absent in this container.

**R1B final run (at `65a00e2`):** 349 passed, the same 2 missing-asset failures, 63 files.
- The 27 new tests are: 13 in `harmonics.test.ts`, 14 in `qualify.test.ts`.
- tsc (`tsconfig.app.json`): 24 lines, identical to baseline. The one TRIAD line is the pre-existing `Viewport.tsx(602)`.
- eslint on TRIAD and the new script: 7 errors, identical to baseline. All are pre-existing `prefer-const` in `engine.ts` and `topology.ts`.
- `vite build` succeeds.

## 2. Mathematical specification

**Phasor and frame**
- F(x, t) = Re(F̃(x) e^{+jωt}).
- Axis n̂ is a unit vector. u1 = unit(e1 − (e1·n̂)n̂) and u2 = n̂ × u1, so (u1, u2, n̂) is right-handed whatever the handedness of the caller's axes.
- R is a +2π/3 right-handed rotation about n̂ through the chosen origin (Rodrigues).

**q-class projection.** R acts on the vector as well as the point:

  P_q F̃(p) = (1/3) Σ_{m=0..2} e^{−jqmδ} R^{−m} F̃(R^m p),  δ = 2π/3,  q ∈ {0, +1, −1}

- Each P_q F̃ satisfies the R1A relation P_q F̃(Rp) = e^{jqδ} R P_q F̃(p).
- Σ_q P_q = 1, P_q² = P_q, and ⟨P_q F, P_q′ F⟩ = 0 under the norm summed over complete orbits {p, Rp, R²p}.
- Samples are generated orbit-closed: rings 0.35/0.7/1.3 R, lifts ±0.25 R, 8 per sector, and a 0.07 rad offset.
- If any one point of an orbit falls inside the 7 m halo, the whole orbit is excluded.
- The weight w_q = Σ‖P_q F‖² / Σ‖F‖² is a weight over the sample set. It is not an energy: there is no spatial integral and no ε0 or μ0.
- A class is "pure" only when w_q ≥ 1 − 1e-9. Exact symmetry still requires the R1A residual test to pass.

**Ring Fourier analysis**
- Ring points: p(φ) = o + ρ(cos φ u1 + sin φ u2) + z n̂.
- Basis: ρ̂ = cos φ u1 + sin φ u2, φ̂ = −sin φ u1 + cos φ u2, ẑ = n̂. Components are complex projections, with no conjugation.
- a_{c,m} = (1/N) Σ_k F_c(φ_k) e^{−jmφ_k}, and F_c(φ) = Σ_m a_{c,m} e^{+jmφ}.
- In this basis, class q allows only m ≡ q (mod 3). Cartesian components shift m by ±1.
- Under e^{+jωt}, a harmonic with m > 0 has constant phase on φ = −ωt/m, so it moves in the −φ sense at ω/|m|.

**Resolution rules**
- Full rings use an FFT with |m| ≤ ⌊(N−1)/2⌋ (Nyquist).
- Rings with excluded samples use least squares on the valid samples only, with M ≤ min(48, (valid − 1)/4). They are never zero-filled.
- A line is "resolved" when N and 2N agree within 1e-6 of the peak.
- "Converged" means every significant line is resolved and the power beyond the coarse M is below 1e-9.
- Also reported: the on-sample residual (Parseval truncation), the off-sample residual at unused midpoints, and the edge fraction (power in |m| > 0.75M).
- N = next power of two ≥ max(64, 2(2kR(ρ+1) + m_geo) + 32), where m_geo = min(1024, ln 1e8 / |ln ρ|) covers the near-field (ρ/R)^m tail.

**Four distinct quantities.** These are kept apart in code, UI and this report.
1. Source phase winding w: the ordering of emitter phases.
2. Angular field harmonics a_{c,m}.
3. Sampled angular spectral weight: w_q and the ring class power.
4. Electromagnetic OAM.

No OAM flux is computed, and nothing here is a pure-OAM claim.

**Reflection**
- M = I − 2ssᵀ, det M = −1.
- E′(p) = M E(Mp) (polar). B′(p) = det(M) M B(Mp) = −M B(Mp) (axial).
- Mirrored dipoles: u′ = M u, with phases unchanged.

**Normalizations**
- Moment: fixed p0 = p(100 V/m at 30 m, 100 MHz).
- Reference field: p(100 V/m at 30 m, f).
- Power: p = √(12πcP0 / (μ0 ω⁴)), with P0 = P_rad(p0, 100 MHz).

## 3. Changed files (`b25b937..65a00e2`, 10 files, +1999 / −11)

| File | Change |
|---|---|
| `src/instruments/triad/sim/harmonics.ts` | new, 741 lines: projection, ring spectra, resolution, `suggestN` |
| `src/instruments/triad/sim/qualify.ts` | new, 461 lines: reflection, origins, motion heuristics, sweep, Three Clocks, bureau view |
| `src/instruments/triad/sim/harmonics.test.ts` | new, 13 tests |
| `src/instruments/triad/sim/qualify.test.ts` | new, 14 tests |
| `scripts/triad-cc-r1b-sweep.ts` | new, reproducible sweep (`npx tsx scripts/triad-cc-r1b-sweep.ts [--json]`) |
| `src/instruments/triad/sim/topology.ts` | `searchNulls(..., verifier = "legacy")`, `NullHit.verifier`/`nudgeM`, optional `SurveySettings.nullVerifier` |
| `src/instruments/triad/sim/bureau.ts` | settings `spectro` (off), `spectroOrigin` (`aircraft`), `nullVerifier` (`legacy`); `store.spectro` |
| `src/instruments/triad/ui/FieldBureau.tsx` | Spectroscopy toggle, origin and verifier toggles, `SpectroCard` |
| `src/instruments/triad/triad.css` | plain table and bar styles, no animation |
| `src/instruments/triad/AUDIT.md` | R1B section |

**Kernel diff** for `fields.ts`, `qed.ts`, `engine.ts`, `types.ts` and `symmetry.ts`: 0 lines. Engine defaults are unchanged. The hypothesis seam is untouched: everything new reads through `fieldAt` or `engine.sources()` and writes nothing back.

## 4. Regression matrix

| Check | Result |
|---|---|
| R1A `symmetry.test.ts` (20) and all other TRIAD tests | pass; TRIAD total 84/84 |
| Legacy null verifier vs R1A `searchNulls` (byte-compared JSON, 7 fixtures × {instantaneous, amplitude} × {light, refine} = 28 cases) | **identical in all 28** |
| `NULL_RATIO_VERIFIED = 0.02`, `NULL_RATIO_CANDIDATE = 0.2` | unchanged (asserted in tests) |
| `DEFAULT_BUREAU` survey output | identical path (spectroscopy off, legacy verifier) |
| Synthetic single modes m = +1, −2, +3, −1, +2 | correct class; reconstruction, idempotence and orthogonality < 1e-12 |
| Mixed modes (m = 0, 1, −2) | all three classes non-zero; Σw = 1 to 1e-12; ring coefficients recovered to 1e-12; other coefficients < 1e-14 |
| Uniform Cartesian field | q0 = 0, q±1 = 0.5 / 0.5 (vector rotation applied correctly) |
| Zero field / all sources dark | NOT EVALUATED, no class reported |
| Reversal 0/120/240 → 0/240/120 | q = +1 → q = −1 for E and B; equal phase gives q = 0 |
| Axis flip (n̂ → −n̂) | same sources relabel q → −q |
| Masked ring | LSQ on valid samples: spurious coefficients < 1e-8 (normal-equation conditioning); zero-fill contrast leaks > 1 % into other classes |
| Undersampled ring (N = 32 at 100 MHz) | `converged = false`; at the suggested N it converges and lists only resolved lines |
| Ring samples | all ≥ 7 m from every source |
| Reflection | see section 8 |
| Normalization invariance | weights match to 1e-12, harmonic fractions to 1e-10 |
| Fixed-power check | P_rad(f) / P0 = 1 to 1e-10 at 10 kHz, 1 MHz and 1 GHz |
| Three Clocks rigid-rotation law | residual < 1e-10 (observed ≈ 1e-14) |

## 5. Harmonic reconstruction evidence

**Synthetic fixtures** use a left-handed caller frame with an offset origin.

| Fixture | Projection (q0 / q+1 / q−1) | Reconstruction | Idempotence | Orthogonality | Ring classes | Top line |
|---|---|---|---|---|---|---|
| m = +1, φ̂ | 0 / 1 / 0 | 7.5e-16 | 2.7e-16 | 1.6e-31 | 0 / 1 / 0 | m = 1, converged, off-sample 3.5e-16 |
| m = −2, ẑ | 0 / 1 / 0 (−2 ≡ 1 mod 3) | < 1e-15 | < 1e-15 | < 1e-30 | 0 / 1 / 0 | m = −2 |
| m = 0 ẑ + m = 1 ρ̂ + m = 2 φ̂ | 0.108 / 0.573 / 0.320 | 5.5e-16 | – | – | 0.170 / 0.667 / 0.163 | – |
| uniform x | 0 / 0.5 / 0.5 | – | – | – | m = ±1 | – |

For the mixed fixture, the volume weights and the single-ring class powers differ because they are different sample sets. Both are reported, and neither is an energy.

**Kernel, normal-polarized 0/120/240, 10 MHz.**
- Every resolved line with fraction > 1e-12 has m ≡ +1 (mod 3), and the ring class power is q+1 > 1 − 1e-12.
- The Cartesian x component of the same B puts more than 10 % of its power at m ≢ 1. This is why the co-rotating basis is needed.

## 6. Frequency-sweep results

Run with `npx tsx scripts/triad-cc-r1b-sweep.ts`. The full output is in `sweep.md`.

Setup:
- 48 m ring, right-handed frame, ring ρ = 0.7R, z = 0, reference-field normalization.
- Each fixture sweeps 6 frequencies in about 0.3 s.

**Electrical size**

| f | λ | kR | side/λ | D/λ | ring→source/λ | 2D²/λ | Fraunhofer note |
|---|---|---|---|---|---|---|---|
| 10 kHz | 30 km | 0.010 | 2.8e-3 | 3.2e-3 | 4.8e-4 | 0.6 m | does not apply (D ≪ λ; use r ≫ λ and r ≫ D) |
| 100 kHz | 3 km | 0.101 | 2.8e-2 | 3.2e-2 | 4.8e-3 | 6.2 m | does not apply |
| 1 MHz | 300 m | 1.006 | 0.28 | 0.32 | 4.8e-2 | 62 m | does not apply |
| 10 MHz | 30 m | 10.06 | 2.8 | 3.2 | 0.48 | 615 m | order-of-magnitude onset |
| 100 MHz | 3 m | 100.6 | 27.7 | 32 | 4.8 | 6.15 km | order-of-magnitude onset |
| 1 GHz | 0.3 m | 1006 | 277 | 320 | 48 | 61.5 km | order-of-magnitude onset |

The ring radius over the aperture is 0.35 for all rows.

**Normal-polarized, 0/120/240**

All rows:
- q+1 = 1.0000 for both E and B, and E and B agree.
- Converged, with off-sample residual 6e-15 to 2.5e-13 and edge fraction ≤ 2e-26.
- Best-q residual 1.6e-15 to 2.7e-13.

| f | N | m95 B / E | Dominant resolved B lines (m:fraction) |
|---|---|---|---|
| 10 kHz | 256 | 7 / 5 | 1:0.370 −2:0.331 4:0.151 −5:0.092 7:0.030 |
| 100 kHz | 256 | 7 / 5 | 1:0.371 −2:0.331 4:0.151 −5:0.091 7:0.030 |
| 1 MHz | 256 | 5 / 5 | 1:0.411 −2:0.328 4:0.133 −5:0.080 7:0.026 |
| 10 MHz | 256 | 8 / 8 | 1:0.219 7:0.214 4:0.190 −5:0.180 −8:0.115 |
| 100 MHz | 1024 | 70 / 70 | 67:0.072 −68:0.070 −65:0.044 70:0.044 −59:0.031 |
| 1 GHz | 8192 | 700 / 700 | 697:0.017 −698:0.016 −695:0.015 700:0.014 694:0.013 |

**In-plane (u1) polarized, 0/120/240**
- q+1 ≈ 0 at every frequency. Weight is split between q0 and q−1, with B q0 0.47–0.57 and E q0 0.49–0.51.
- The best-q residual is about 1.2 at every frequency, so no C3 class holds.
- E and B disagree on the dominant class at 10 kHz to 100 MHz. At 1 GHz they agree within 0.05.
- Converged at every frequency.

**Normal-polarized, node 3 bent 1°**

| f | B q0 / q+1 / q−1 | best-q residual |
|---|---|---|
| 10 kHz | 0.0003 / 0.9994 / 0.0003 | 4.3e-2 |
| 1 MHz | 0.0003 / 0.9995 / 0.0003 | 4.0e-2 |
| 10 MHz | 0.0010 / 0.9980 / 0.0010 | 7.1e-2 |
| 100 MHz | 0.081 / 0.840 / 0.079 | 0.63 |
| 1 GHz | 0.188 / 0.567 / 0.245 | 0.90 |

**Normalization invariance (in-plane, 10 MHz)**
- p differs between modes: 7.60e-8, 7.70e-6 and 7.60e-6 C·m.
- Peak line power differs: 2.7e-18, 2.7e-14 and 2.7e-14.
- The q weights (0.5224 / 0 / 0.4776) and all harmonic fractions agree to 6 printed decimals, and the tests assert 1e-10 to 1e-12.

**Hypothesis: angular content changes with electrical size.**
- *Supported* for the harmonic distribution. For kR ≲ 1 the content is geometric (near-field (ρ/R)^m tail, m95 ≈ 5–7). For kR ≫ 1 it moves to |m| ≈ kρ (m95 ≈ 70 at kR 100 and ≈ 700 at kR 1006).
- *Not supported* for the q class of a symmetric configuration. It is exactly invariant (q+1 = 1 at all six frequencies), because the class is fixed by the source winding and the symmetry, not by size.
- *Supported* for sensitivity: the same 1° defect moves 0.05 % of weight at kR ≤ 1 and 43 % at kR ≈ 1000.
- In-plane polarization is insensitive to size in its class split. It is broken (q0/q−1) at every size.

## 7. Null verifier A/B

**What `scaled` changes**
- Local length L = max(0.02 m, min(λ/8, cell/4, clearance/2)).
- Polishing steps go down to L/64. The second start is nudged by L instead of 1.2 m, and the agreement radius is min(2.5 m, L).
- The ratio thresholds are unchanged.
- At 100 MHz L = 0.375 m. At 1 MHz L = 4.8–7.2 m (cell-limited).

| Fixture | Kind / detail | Legacy (= R1A) | Scaled |
|---|---|---|---|
| normal equal phase 100 MHz | amplitude / light | under-resolved, ratio 1.8e-16 | **verified cycle-persistent**, ratio 1.8e-16 |
| normal equal phase 100 MHz | amplitude / refine | under-resolved, 1.7e-16 | verified, 1.7e-16 |
| normal equal phase 100 MHz | instantaneous / refine | verified 2.7e-16 + under-resolved 9.2e-2 | verified 2.7e-16 + verified 4.2e-3 |
| normal 0/120/240 100 MHz | instantaneous / light | none | verified, ratio 1.3e-2 (marginal) |
| normal 0/120/240 100 MHz | amplitude | none | under-resolved, 2.1–2.2e-2 |
| in-plane equal 100 MHz | amplitude | under-resolved 1.4e-16 | verified 1.4e-16 |
| in-plane equal 100 MHz | instantaneous / refine | 3 verified + 1 under-resolved | 4 verified (5.3e-4 … 1.0e-2) |
| radial 0/120/240 100 MHz | instantaneous / refine | 1 verified + 3 under-resolved | 4 verified (0, 1.3e-3, 2.2e-3, 9.4e-3) |
| normal equal 1 MHz | all | verified (same depth) | verified (same depth) |
| normal 0/120/240 1 MHz | instantaneous | under-resolved, 0.16–0.17 | verified, 8.8e-4 – 1.4e-3 |
| normal 0/120/240, 10° bend, 100 MHz | instantaneous | none / under-resolved 0.18 | verified, 6.6e-3 – 7.7e-3 |

Per-case time was 0–6 ms for either verifier. Full output is in `nullab.out`.

**Interpretation**
- The equal-phase centre amplitude null that R1A flagged is the same point at the same depth (1.8e-16 of the median |B̃|). Its legacy "under-resolved" label came from the fixed 1.2 m nudge, which is 0.4 λ at 100 MHz. With a λ-scaled second start it confirms.
- This is numerical confirmation on a finite grid, not proof of a physical structure.
- The C3v symmetry of the equal-phase ring is exact (section 8), and the zero at its axis is consistent with that symmetry. The null is a property of the symmetric source model, not evidence of anything beyond it.
- Instantaneous zeros at a fixed ωt are generic for a real 3-vector field in 3D, so more of them confirming is expected. Several confirm at ratios of 1e-3 to 1.3e-2. These are *marginal* against the 0.02 threshold, and they are not cycle-persistent: their |B̃| ratios are 0.4 to 0.96.
- Amplitude nulls with non-symmetric ratios of about 2e-2 stay under-resolved under both verifiers.
- `legacy` remains the default. Promoting `scaled` would be a separate decision.

## 8. Reflection and centroid diagnostics

**Reflection.** The residuals below are relative, over 40 off-plane points.

| Case | E (polar) | B (axial rule) | B (polar rule, wrong) | Verdict |
|---|---|---|---|---|
| single ẑ dipole, σ ⟂ x̂ (contains moment) | 0 | 0 | 2.0 | mirror-symmetric |
| single ẑ dipole, σ ⟂ ẑ | 2.0 | 2.0 | – | not symmetric (the moment flips) |
| tilted dipole: reflected field vs field of mirrored source | 0 | 0 | ≫ 0.1 | axial rule required |
| equal-phase normal ring, σ through n̂ and each source (3 planes) | 1.9–3.3e-14 | 1.6–3.0e-14 | 2.0 | mirror-symmetric (C3v) |
| 0/120/240 normal ring, same 3 planes | 1.3–1.4 | 1.4–1.5 | – | not symmetric |
| 0/120/240: reflected field vs field of mirrored sources | 0 | 0 | – | consistent |
| q weights: original vs mirror image | q+1 = 1 → q−1 = 1 | | | mirror swaps winding |

Reflection distinguishes polar from axial and reverses handedness, as required. The winding ring is chiral under σ_v, and the equal-phase ring is not.

**Centroid vs aircraft origin.** Live engine, default parameters, 100 MHz, R = 48 m, Ω = 1.2 rad/s.

| Engine steps | Displacement | In plane / along n̂ | B weights about aircraft (q0 / q+1 / q−1) | about centroid | Combined residual about either |
|---|---|---|---|---|---|
| 0 | 0.000 m | 0 / 0 | 0.466 / 0 / 0.534 | same | 1.27 |
| 120 | 0.535 m | 0.000 / 0.535 | 0.518 / 0 / 0.482 | 0.519 / 0 / 0.481 | 1.18 |
| 600 | 0.533 m | 0.000 / 0.533 | 0.501 / 0 / 0.499 | 0.501 / 0 / 0.499 | 1.17 |

- The centroid moves about 0.53 m along n̂ only, with no in-plane offset.
- Changing origin moves the weights by less than 1e-3, and no residual changes. The default formation is broken about either origin, because its dipoles lie in the orbit plane (as in R1A).
- The E/B dominant class flips between snapshots while the weights hover near 0.5. A dominant-class flip at near-equal weights is weak evidence and should not be read as a structural change.
- Synthetic check: a ring shifted 2 m in plane is exact (< 1e-9) about its centroid and broken (> 1e-3) about the aircraft origin. The UI never recentres silently. The origin is an explicit toggle, and the displacement is always printed.

## 9. Frozen-position assessment (heuristic, not a bound)

Inputs: Ω = 1.2 rad/s, R = 48 m, craft speed 80 m/s, f = 100 MHz, observation distance 6148 m.

| Quantity | Value |
|---|---|
| largest source speed | 137.6 m/s |
| β | 4.59e-7 |
| Ω/ω | 1.91e-9 |
| source shift during light time across D = 2R | 4.41e-5 m (k·shift 9.2e-5 rad) |
| source shift during light time to 6148 m | 2.82e-3 m (k·shift 5.9e-3 rad) |
| Doppler fraction | 4.6e-7 |

**INTERPRETATION.** These are order-of-magnitude indicators that the frozen-position phasor kernel is a reasonable approximation for these speeds. They are not proven error bounds. A bound would need the Liénard–Wiechert solution, which is not implemented. At the km scale the k·shift of 6e-3 rad is no longer negligible for precise phase work.

**Three Clocks** (100 MHz, Ω = 1.2 rad/s, t = 0.5 s, α = Ωt = ±0.6 rad)

| Case | q | Dominant m | Rigid-rotation law residual | Pattern rate Ω − ω/m | of which Ω |
|---|---|---|---|---|---|
| stationary, w+ | +1 | 67 | 0 | −9.378e6 rad/s | 0 |
| stationary, w− | −1 | −67 | 0 | +9.378e6 | 0 |
| Ω+, w+ | +1 | 67 | 1.0e-14 | −9.378e6 | +1.2 |
| Ω−, w+ | +1 | 67 | 1.1e-14 | −9.378e6 | −1.2 |
| Ω+, w− | −1 | −67 | 1.2e-14 | +9.378e6 | +1.2 |
| Ω−, w− | −1 | −67 | 1.1e-14 | +9.378e6 | −1.2 |

**OBSERVATION.**
- q and the sign of the dominant m follow the emitter winding only. Mechanical sense does not change either of them.
- Rigid rotation of the geometry by α obeys a_m(α) = a_m(0) e^{−jmα} to 1e-14.
- The carrier-driven pattern rate exceeds Ω by about 7.8e6.

**MODEL.** These are snapshot comparisons of rigidly rotated geometry (frozen positions). They are not an evolving-geometry simulation. Mechanical rotation re-orients the pattern and nothing else.

**INTERPRETATION.** Phase winding is not material rotation. No torque, angular momentum transfer, or material rotation is inferred.

## 10. Performance

**Node** (vite-node, default formation after 60 steps, mean of 20):

| | 6c4909d | R1A | R1B legacy | R1B scaled |
|---|---|---|---|---|
| survey, default settings (two runs) | 3.5 / 2.9 ms | 5.3 / 4.0 ms | 5.3 / 3.8 ms | 4.3 / 4.0 ms |
| survey, refine | – | 5.4 / 4.8 ms | 5.0 / 5.2 ms | 6.0 / 5.4 ms |

**Browser** (Chromium, the R1A and R1B modules loaded in the same page, identical inputs, mean of 30):

| | R1A | R1B legacy | R1B scaled |
|---|---|---|---|
| survey, default settings (three runs) | 3.55 / 3.19 / 2.99 ms | 3.48 / 2.95 / 2.93 ms | 3.63 / 3.08 / 3.35 ms |

Bureau recompute in the browser (R1B):

| | spectroscopy off | spectroscopy on |
|---|---|---|
| default | 3.2–4.0 ms | – |
| 1 MHz | 4.0 ms | 16.5 ms |
| 100 MHz | 4.4 ms | 39.5 ms |
| 1 GHz | 3.6 ms | 138.5 ms (ring capped at 4096, checked at 8192) |

**Conclusion.**
- The default path has the same cost as R1A within run-to-run noise, because spectroscopy is off by default.
- Turning spectroscopy on costs 12–35 ms per recompute up to 100 MHz. At 1 GHz it costs about 135 ms, which is noticeable during the 1.1 s auto-recompute while running.
- The R1A figure of 4.6 ms/survey was measured in a different session, so the same-page numbers above are the fair comparison.

The A/B used a temporary untracked copy of the R1A module, which was deleted afterwards. A second dev server on an R1A worktree was abandoned because a symlinked `node_modules` loaded two copies of React.

## 11. UI captures

The files are next to this report in `/tmp/claude-0/s/464313787232/scratchpad/r1b/`.

| File | Content |
|---|---|
| `ui-r1b-1-default-aircraft.png` | default formation, 100 MHz. Broken: "no C3 class holds (smallest residual 1.2e+0 …)"; B weights split between q0 and q−1 (≈ 0.45–0.53 each, varying between snapshots); centroid about 0.54 m |
| `ui-r1b-2-default-centroid.png` | same formation, origin = centroid |
| `ui-r1b-3-equal-phase-1MHz.png` | equal phase, 1 MHz: "class q 0 holds (1.7e-15)" |
| `ui-r1b-4-winding-1MHz.png` | 0/120/240, 1 MHz: "class q −1 holds (1.4e-15)" (engine world frame), w −1, E/B agree, N 256 checked at 512 |
| `ui-r1b-5-winding-100MHz.png` | 0/120/240, 100 MHz: lines at \|m\| ≈ 67, N 1024 checked at 2048 |
| `ui-r1b-6-equal-100MHz-scaled-verifier.png` | equal phase, 100 MHz, scaled verifier. The null list reads "Verified cycle-persistent amplitude null candidate" (legacy reads under-resolved) |
| `ui-r1b-7-mobile-iphone13.png` | real mobile layout, iPhone 13 emulation, no cloning |

Each capture has a `.txt` file with the full panel text.

**Capture-specific modifications**
- Desktop captures 1–6 clone the `.bureau-spectro` element into a blank page wrapped in `<div class="triad-root"><div class="bureau">`, so the scoped CSS applies, at 760 px viewport and deviceScaleFactor 2. This avoids the sticky and fixed overlap seen in R1A. The application layout itself is not modified.
- Capture 7 is the live page.
- Formation changes were made through the store (`patch`) with the integrator paused.

**Mobile check**
- Panel width 343 px in a 390 px viewport, `scrollWidth == clientWidth` (no horizontal overflow).
- The toggle is 38 px tall.
- A site-shell floating "ATLAS" button overlaps the top right of the panel in capture 7. It is not part of this change.

**Three fixes made after reviewing the captures**
1. The bars were clipped by `max-width: 70 %`, so 0.411 and 0.328 drew the same length. The bars are now width = 70 % × fraction / top, with no clamp.
2. "best q" was printed even when no class held. It now reads "no C3 class holds (smallest residual … at q …)" when the best residual is ≥ 0.03.
3. The first version of that holds-test used only the combined q = ±1 residuals, so an exact static (q = 0) ring read "no C3 class holds". Commit `65a00e2` uses the best-q residual across all three classes, and a test covers the equal-phase, winding and broken cases.

There are no animations or cosmetic effects. The disagreement line and the "not converged" border are amber.

## 12. Limitations

**Sampling and spectra**
- The q weights and ring class powers are sampled weights, not energies. They depend on the orbit set and the ring, and differ between the two, as shown in section 5.
- Ring spectra describe one ring (ρ = 0.7R, z = 0 by default). They are not a global mode decomposition. A z-varying or 3D (spherical-harmonic) analysis was not done.
- Masked-ring LSQ uses normal equations, which lose about half the digits (≈ 1e-9 on the test fixture). A QR solve would be more robust if masked rings become common. With the 7 m halo, the default ρ = 0.7R ring is never masked.
- Above about 1 GHz on a 48 m ring, the UI caps N at 4096. Convergence is still checked empirically, and the card says when it is capped.

**Physics not modelled**
- No OAM flux, Poynting angular momentum, torque, or radiation reaction is computed.
- The frozen-position (quasi-static phasor) kernel is used throughout. The motion figures are heuristics only.
- Hertzian point dipoles inside a 4 m R_MIN and 7 m exclusion halo. No finite antenna structure, mutual impedance, or back-reaction. Momentum and energy closure are therefore not claimed.
- No medium: vacuum only. All deferred CC-R2 qualifications still apply.

**Verifier and engine**
- The scaled verifier is better resolved but still a finite-grid gradient search. Marginal confirmations at 1e-3 to 1.3e-2 are threshold-sensitive.
- The engine world frame gives q = −1 for phases 0/120/240. The sign is a handedness convention, not a physical direction.

**Environment**
- The 2 missing-asset test failures could not be cleared in this container.

## 13. Recommendation for CC-R2 (Medium Regime Card)

**Proceed** to a CC-R2 *design* review with the R1B instruments as qualification tooling. Do not proceed to an evolving medium. Concretely:

1. **Keep the R1B readouts as the before/after instrument for any medium.**
   - A medium card must report q weights, ring spectra and C3 residuals with the medium off and on, at the same geometry and normalization.
   - Any change attributed to a medium must exceed the size-dependent sensitivity measured here: a 1° geometric defect already moves 43 % of weight at kR ≈ 1000.
2. **Start with a static, linear, collision-aware complex permittivity ε(ω)** (Drude with collision frequency ν), applied as a dispersion relation k(ω) = (ω/c)√ε. Derive attenuation from Im k, not from the collisionless critical-density cutoff.
   - Treat critical density only as a reference quantity, not a universal opacity threshold.
   - Distinguish negligible field-driven ionization from literally zero neutral response.
3. **Make breakdown margins conditional.** State the gas composition, density, frequency and the source of every assumption. Report margins with those conditions attached.
4. **Validate dimensions independently.** Unit-check every new expression against an independent calculation in tests, in the same way as the fixed-power check here.
5. **Keep the closure statement explicit.** Mutual impedance and back-reaction are still absent, so do not claim momentum or energy closure.
6. **Promoting the scaled null verifier** to default should be its own reviewed change, with the marginal-confirmation behaviour in section 7 accepted or tightened first.
7. **Out of scope until separately authorized:** evolving plasma, CFD, transport, inertia, gravitational or metric effects.

Nothing in R1B supports a preferred propulsion mechanism. The angular structure measured here is fully accounted for by three phased Hertzian dipoles in vacuum: q is set by emitter winding and symmetry, the harmonic content is set by kR, and mechanical rotation only re-orients the pattern.

---
Supporting files in `/tmp/claude-0/s/464313787232/scratchpad/r1b/`: `sweep.md`, `perf-browser.txt`, `perf-node.txt`, `mobile-check.txt`, the UI captures, and the null A/B output (`/tmp/claude-0/s/464313787232/scratchpad/nullab.out`).
