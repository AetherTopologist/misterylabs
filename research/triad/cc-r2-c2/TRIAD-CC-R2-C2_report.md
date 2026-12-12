# TRIAD CC-R2-C2 — The Boundary: Electromagnetic Interfaces and Layered Continua

**Status:** review checkpoint. Gates C2-A, C2-B and C2-C pass. Not merged, not deployed; `main` untouched.
**Branch:** `ccr-34f5446e-480y3b-r2c2`. Baseline evidence `e6c789e`, implementation `ff3c676`, parent branch `ccr-34f5446e-480y3b-r2c1`.

Central question: how does a *prescribed* material boundary reorganize electromagnetic propagation, interference and energy transfer? The answer below is restricted to planar boundaries and prescribed media. No material region is generated, maintained or moved. Electromagnetic energy flux, material velocity, optical effective geometry and spacetime metric stay distinct throughout. The Boundary is a supporting experiment; Parting the Continuum remains the flagship.

Labels used: **OBSERVATION** (computed or measured here), **MODEL** (a derivation or an assumption the computation rests on), **INTERPRETATION** (what an observation means within the model), **SPECULATION** (not supported by this checkpoint).

---

## 1. Identities

| item | value |
|---|---|
| Repository | `AetherTopologist/misterylabs` |
| Review branch | `ccr-34f5446e-480y3b-r2c2`, created from `e6c789e` |
| Baseline evidence / implementation | `e6c789e2f20f` / `ff3c6766d76a` |
| Remote `main` at start | `23e7eb72fa1b` (pushed by someone else; not touched) |
| Remote `-r2c1` | `e6c789e2f20f` (unchanged) |
| Node / Vitest | v22.23.5 / 3.2.4 |
| Engine isolation | `git diff e6c789e -- sim/fields.ts sim/engine.ts` is empty |
| External data | none retrieved; no external terms accepted |

Commits in this phase: (a) implementation (`src/` only), (b) evidence (`research/triad/cc-r2-c2/`, archive README, manifest).

## 2. C1 reconciliation

| C1 observation | Finding in C2 | Change |
|---|---|---|
| Attenuation minima vs interference cancellation | OBSERVATION: two C1 "interference" hits (absorbing medium, amplitude nulls, engine and asymmetric fixtures) have denominators Σ\|B̃_i\| at 0.46 × an absolute floor of 1e-6 × max \|B̃\|. Every contribution there is > 120 dB below the strongest field in the box. | `nullSearchC1` gains an absolute denominator floor, `denominator` and `resolvable`. Those hits are now *unresolvable*, not interference. Interference count for the absorbing amplitude case falls 2 → 1. Every other classification stands (denominators ≥ 5.8 × floor). `outputs/nulls-floor.md` |
| Source phase coherence vs propagated organization | Kept distinct; see §9. | — |
| Exact C3 survives a homogeneous isotropic transformation | Confirmed, and extended to boundaries: a boundary preserves the class exactly only if it is itself invariant under the rotation (§9). | — |
| Point-source energy closure ≠ source-power closure | Kept. C2-C closes a fixed-moment point dipole's drawn power against surface flux; it is not an impedance or delivered-power qualification. | Wording in `dipole.md` §6 |
| Maxwellian inequality ≠ non-equilibrium heating | Unchanged; no heating calculation in C2. | — |
| Phase unreliability | OBSERVATION: at the C1 grid (≈3 cells/λ) 93 % of vacuum cells had a > 90° wrapped phase jump to a neighbour. | Local phase-quality classifier: **grey** where \|Ẽ·n̂\| < 1e-3 of the local \|Ẽ\| (phase undefined; attenuation alone is never masked; a test with 30 decades of decay passes unmasked); **dimmed** where a > 90° jump exists. Immersed grid raised to ≤ λ/5. |
| Nyquist ≠ convergence | OBSERVATION (`outputs/convergence.md`, 4000 off-grid points against the exact kernel): nearest-cell phase error p50 25.5° at 3 cells/λ, 14.7° at 5, 9.4° at 8; bilinear complex interpolation 4.6° → 0.9° → 0.3°. \|Ẽ\| converges O(cell) nearest, O(cell²) bilinear. | INTERPRETATION: the C1 display met Nyquist but had not converged for phase. ≥ 5 cells/λ plus masks is the new default; flagged-unresolved cells fall to 17.8 % (vacuum) and 8.0 % (dry Drude). |
| Screenshot ring values vs archive | OBSERVATION (`outputs/reconcile-ring.md`): the screenshot matches engine t = 3.7167 s (dt 1/60; Σ log-error² 7e-6). The archive froze the engine at t = 2.000 s. | Not a solver error: the ring sample is on the world-fixed e₁ axis while the sources spin. The Immersed card now prints the engine snapshot time, and captures reset and step the engine deterministically. |

## 3. Derivation (planar interfaces)

Full derivation in the header of `src/instruments/triad/sim/interface.ts`. Summary:

**MODEL.** Fields go as exp(+jωt) with peak phasors. ε_r = ε′ − jε″ with ε″ ≥ 0 (passive), μ_r real > 0, ambient lossless with ε_a > 0. The plane of incidence is x–z, with z into the stack.

- **Conserved and normal wavenumbers.** k_x = k_a sin θ is conserved across every interface. In each layer k_z = √(k² − k_x²) on the passive branch Im k_z ≤ 0 (decaying into +z, or propagating forward). The radicand is formed as (k² − k_a²) + (k_a cos θ)², so it stays accurate at grazing incidence.
- **TE / TM bases.** TE: Ẽ = ŷ E_y, with tangential V = E_y and I = −H_x. TM: H̃ = ŷ H_y, with V = E_x and I = H_y. In both, S_z = ½Re(V I\*).
- **Wave admittances and impedances.** Y_TE = k_z/(ωμ), Z_TM = k_z/(ωε).
- **Single interface (tangential basis).** Γ = (Y₁ − Y₂)/(Y₁ + Y₂) for TE, (Z₂ − Z₁)/(Z₂ + Z₁) for TM, and τ = 1 + Γ. This holds *only* in the tangential basis.
- **TM in the H-field basis.** r_H = −Γ, t_H = 1 + r_H.
- **TM in the field-amplitude basis.** r_E = r_H and t_E = (η₂/η₁) t_H, so t_E ≠ 1 + r_E. Both follow from continuity of E_x and H_y, not by assumption. `interfaceCoefficients` returns every basis, labelled.
- **Evanescent solutions.** When k_x > Re k, k_z ≈ −jκ. The field decays as e^{−κz} and carries zero normal flux in a lossless medium (TIR: \|Γ\| = 1).
- **Poynting flux and dissipation.** ⟨S⟩ = ½Re(Ẽ×H̃\*) and p_abs = ½ωε₀ε″\|Ẽ\|².
- **Surface sources.** At dielectric interfaces σ_f = K_f = 0 is declared and the residuals test continuity directly. At a PEC face, tangential E and normal B must vanish; the induced σ_f = ε E_n and K_f = n̂×H are *reported*, not assumed.
- **Layered stacks.** The Airy/Redheffer recursion runs from the bottom: Γ_bot,j = (r_j + Γ_top,j+1)/(1 + r_j Γ_top,j+1), then Γ_top,j = Γ_bot,j e^{−2jk_z d}. Only factors of modulus ≤ 1 are multiplied. Forward amplitudes are referenced at each layer top and backward ones at each layer bottom, and log\|a\| is accumulated separately, so log₁₀T is exact even where T underflows.
- **Independent absorption.** A_j is the integral of p_abs over layer j by composite Gauss–Legendre, with panels graded for decay. It is compared with the flux difference S_z(top) − S_z(bottom). Closure is 1 − R − T − ΣA with A from quadrature. Absorption is never defined as 1 − R − T.

## 4. Planar benchmark matrix (Gate C2-A) — PASS

`src/instruments/triad/sim/interface.test.ts` has 17 tests. Numbers from `outputs/planar.md`.

| benchmark | reference | max error |
|---|---|---|
| Identical media | Γ = 0, TE/TM, 0–89.9° | 0 |
| Normal incidence | (n₁ − n₂)/(n₁ + n₂) | 5.6e-17 |
| Oblique incidence | Hecht r_s, t_s, r_p, t_p (p in field-amplitude basis); 3 index pairs × 4 angles | 8.9e-16 |
| Brewster | R_TM(56.3099°) = 0 | R = 4.6e-33 |
| TIR | \|Γ\| = 1 plus closed-form TE/TM phases | 1.8e-15 |
| Evanescent penetration | e^{−κz} decay | < 1e-12 |
| Lossy transmission | half-space ledger: entering power vs quadrature-absorbed to 20 decay lengths | TM ≤ 8e-15; TE ≤ 4.7e-10 (constants floor, §14) |
| PEC | Γ = −1, K_f = 2E₀/η₀, σ_f = 2ε₀E₀ sin θ (TM) | 5.1e-10 (constants floor) |
| Good-conductor limit | ε = 1 − 1e14 j → Γ → −1 | 1.7e-7 (\|ε\|^−½, as expected) |
| Negative ε = −3 | R = 1, T = 0 | 2.2e-16 |
| Grazing (90° − θ = 1e-3 … 1e-12) | finite, passive, BC residual | TM ≤ 1.1e-16; TE 1.1e-14 at 1e-3, 4.9e-5 at 1e-12 (§14) |
| Reciprocity | forward = backward transmission | rounding |
| BC residuals (tangential E/H, normal D/B) | 0 | < 1e-13 (unit test); ≤ 1.1e-15 archived |
| Scalar vs vector field assembly, finite-difference curl | agreement | rounding / FD order |

## 5. Slab and multilayer matrix (Gate C2-B) — PASS

`layers.test.ts` has 11 tests.

| benchmark | reference | max error |
|---|---|---|
| Zero-thickness layer | stack without the layer | rounding |
| Layer identical to ambient | Γ shifted by e^{−2jk_z d} (physical phase reference) | rounding |
| Quarter-wave AR | R = 0 | 6.7e-32 |
| Fabry–Pérot (n = 2) | Airy T = 1/(1 + F sin² k_z d); resonance T = 1 | 3.7e-15 |
| Thick absorbing slab | single-pass \|t₀₁t₁₀\|² e^{−2αd}, R → R₁ | within the derived echo bound 3R₁e^{−2αd} |
| Frustrated TIR | closed form TE/TM | 2.5e-15 relative |
| Lossless ε = −3 layer | tunnelling closed form | 4.4e-16 relative |
| Reciprocity / passivity | T_f = T_b, R_f ≠ R_b for asymmetric lossy stacks; R, T, A ≥ 0 | rounding |
| Extreme thickness | κd = 1e5: log₁₀T matches the asymptote. The naive transfer-matrix product returns NaN from d = 3e4 m. A 1000 km Drude slab is finite. | see table in `planar.md` |
| Standing waves | standing-wave ratio from forward/backward amplitudes | test |
| Evanescent layers | FTIR and the ε < 0 barrier | above |

Quadrature convergence of the independent absorption integral (TM 30°, 4-layer stack):

| panels × nodes | closure |
|---|---|
| 1×2 | −9.3e-3 |
| 2×4 | 2.9e-7 |
| 4×6 | 5.5e-15 |
| 16×12 (default) | 3.9e-15 |

## 6. Boundary-condition residuals

**OBSERVATION** (`planar.md` §2):
- All dielectric interfaces of a 4-layer lossy stack (it includes a lossy negative-ε layer), FTIR, and a PEC-terminated stack, for TE/TM at 0° and 70°: \|ΔE_t\|, \|ΔH_t\|, \|ΔD_n\|, \|ΔB_n\| ≤ 1.1e-15 relative.
- PEC faces: \|E_t\| = 0 and \|B_n\| ≤ 1.1e-11. Induced \|K_f\| = 3.4e-3 … 7.1e-3 A/m is reported.
- The NaN entries for ΔH_t and ΔD_n at a PEC face are deliberate. Those quantities are discontinuous there (the discontinuity is K_f and σ_f), so they are not tested.
- Dipole (C2-C, `dipole.md` §4): continuity at z = 0 from independently integrated reflected and transmitted spectra holds to ≤ 5e-12, and ≤ 3.7e-11 for the 80 − 300j ground.
- The Boundary card shows the residual table live for every preset. All presets are < 1e-12 (unit test).

## 7. Independent energy closure

**OBSERVATION.** 1 − R − T − ΣA, with A by volumetric quadrature:
- 4-layer stack (`planar.md`): TM ≤ 2.1e-14; TE ≤ 1.9e-10.
- Per layer, \|A_j − ΔS_j\| reaches the same floors.
- Boundary presets: absorbing slab closure 9.6e-15 (shown in the card), Drude slabs < 2e-9 (TE).
- Lossy half-spaces distinguish power *entering* at z = 0 from power *absorbed* within a stated depth, and report the flux still crossing that depth. They agree to the floors above.

**MODEL.** The TE floor of ~4.7e-10 comes from the repository constants: μ₀ε₀c² − 1 = 4.74e-10, because TE flux uses μ₀ and dissipation uses ε₀. TM closes to rounding. fields.ts was deliberately not changed.

**INTERPRETATION.** Entering ≠ absorbed. In the absorbing slab preset, R 0.019, T 0.323 and A 0.658: about 0.98 enters at the top face, and 0.32 of it leaves through the far face.

## 8. Dipole–interface results (Gate C2-C) — PASS

`dipoleBoundary.test.ts` has 12 tests; tables in `outputs/dipole.md`.

**PEC.**
- Images: p_img = 2(p·n̂)n̂ − p.
- Tangential Ẽ and normal B̃ on an arbitrary plane are < 1e-13.
- Sphere flux of dipole + image vs the closed-form P/P₀ (vertical 1 + 3[sin x/x³ − cos x/x²]; horizontal 1 − 1.5[sin x/x + cos x/x² − sin x/x³]; x = 2kh): ≤ 2.2e-13 over h = 0.05…10 m.
- Vertical → 2 and horizontal → 0 as h → 0. The image signs are therefore verified.

**Identical-medium limit.** Reflected field < 1e-12 of the direct field; transmitted field = direct field.

**Quasi-static image.**
- K = (ε₂ − ε₁)/(ε₂ + ε₁); p_⊥ → Kp_⊥, p_∥ → −Kp_∥; transmitted factor 2ε₂/(ε₁ + ε₂).
- Valid only when k·max(2h, r) < 0.1. Its error falls > 50× per decade of frequency and is < 1e-5 at 100 kHz.
- At 100 MHz it is wrong by O(1) and is flagged invalid. It is never used in place of the full solution.

**Sommerfeld vertical electric dipole (general dielectric half-space).**
- Formulation: Hertz-potential spectral integrals with R = (ε₂k_z1 − ε₁k_z2)/(ε₂k_z1 + ε₁k_z2) and T = 2ε₁k_z1/(…).
- Integration path: the real axis, with the k_ρ = k₁ branch point removed by the substitutions k_ρ = k₁ sin u and k₁ cosh v. Around the k_ρ = Re k₂ branch point, geometrically graded panels.
- Cutoff: k_max = 1.5k₁ + 46/ζ.
- Poles: for Re ε₂ > 0 the TM surface-wave pole is off the proper sheet's real axis, so the real path is valid. Re ε₂ ≤ 0 (plasmonic ground) is **refused**.
- Benchmarks: Sommerfeld identity (R = 1) ~1e-15; PEC limit converges as \|ε₂\|^−½.
- Energy closure: closed-surface flux (hemisphere + disk into the ground) vs fixed-moment power drawn at the source agrees to ≤ 1.7e-15 for 3 grounds × 2 radii. Source powers: 2390 W for ε₂ = 4, 2435 W for 4 − 1j, 1744 W for dry Drude, at h = 0.5 m, p = 1e-8 C·m, 100 MHz.

**Separation.**
- OBSERVATION: over a lossy ground the fixed-moment power diverges as h → 0. P/P₀ = 398 at h = 0.02 m for 4 − 1j, and 137 for the provisional dry Drude ground. This is near-field dissipation ∝ ε″/h³, the planar analogue of the C1 near-source divergence.
- The evanescent (k_ρ > k₁) part dominates the reaction field as h → 0, with fraction 0.9999 and the cancellation column at 1.00.
- **Correction made during this checkpoint:** at h ≳ λ/4 the propagating and evanescent parts each exceed the total by up to 74× and cancel. Their "fraction" near 0.5 is an artefact of splitting the path at k₁, not a physical share. `dipole.md` §7 now carries a cancellation column (\|E_p\| + \|E_e\|)/\|E_t\| and says so.

**Not done (design note only).** The horizontal electric dipole over a general dielectric needs both TE and TM spectral kernels and φ harmonics m = ±1 (Sommerfeld/Michalski formulation C or the Michalski–Mosig mixed-potential form). Its benchmarks would be the PEC images above, the identical-medium limit, the reciprocity VED ↔ HED cross terms, and surface closure. It is independently benchmarkable, but was not implemented in this checkpoint for time. No claims rest on it.

Not claimed: source loading by a real antenna, mutual impedance, delivered power, or power closure for the TRIAD sources (which still radiate into unbounded vacuum in the engine). The vacuum field is never multiplied by a single Fresnel coefficient.

## 9. Symmetry and coherence-transfer analysis

Script `scripts/symmetry-boundary.ts`, output `outputs/symmetry-boundary.md`. The sources plus exact PEC images are evaluated with the unmodified R1A/R1B q-class and ring-harmonic diagnostics. The source-to-plane distance is 1.6R unless stated, and all sources and samples are on the vacuum side.

**OBSERVATION.** Off-class power is ring power outside the vacuum's dominant class.

| boundary | exact C3 fixture: q weights B (0 / +1 / −1), off-class ring power | engine fixture: class +1 ring power |
|---|---|---|
| none | 0 / 1 / 0, off-class 0 | 0.000000 |
| PEC parallel to the orbit plane | 0 / 1 / 0 (pure), off-class 0.00 | 0.000000 |
| PEC tilted 30° | 0.030 / 0.940 / 0.030, off-class 5.95e-2 | 0.029 |
| PEC perpendicular (normal e₁), 1.6R | 0.018 / 0.953 / 0.029, off-class 5.48e-2 | 0.033 |
| perpendicular, 4R | off-class 5.74e-3 | 0.0058 |
| perpendicular, 10R | off-class 1.11e-3 | 0.0014 |

**MODEL.** A boundary invariant under R(120°) about n through the origin commutes with the combined rotation–phase operation, so the image system inherits the source system's class. A non-invariant boundary need not.

**INTERPRETATION.**
- *Source-induced vs boundary-induced breaking.*
  - The exact C3 fixture stays pure under the invariant plane and acquires 5–6 % off-class content only from non-invariant planes. That content is boundary-induced, and it falls as the plane recedes (×9.5 from 1.6R to 4R, ×5.2 from 4R to 10R; 1/D² would give ×6.25).
  - The engine fixture is already mixed in vacuum (q0 0.52 / q−1 0.48: source-induced). Its class +1 is exactly empty in vacuum and under the invariant plane, so class +1 content is a clean marker of boundary-induced breaking for this fixture.
- *Coherence transfer, kept as five separate things:*
  - **Source coherence** is the imposed phases 0/120/240° (L-Φ).
  - **Propagation phase** is k·r accumulated in each medium. A boundary adds reflection phases (arg Γ; TIR phases are benchmarked) and changes k_z.
  - **Local cancellation** is the interference nulls. The new floor separates these from attenuation minima.
  - **Polarization organization** is the TE/TM split at a planar interface. Brewster removes the TM reflection while TE remains, so a boundary can filter polarization.
  - **Material response** is the prescribed ε. No feedback from the fields is computed.
- A boundary transfers the sources' phase organization into the reflected field (via images or spectra), with reflection-phase shifts. It can redistribute q-class content only when its geometry breaks the rotation.

**SPECULATION excluded.** No OAM statement: ring harmonics are not angular-momentum flux, and no angular-momentum density or flux was computed. No temporal-crystal inference: the phases are imposed.

## 10. Captures and performance

**Captures** (`captures/`, script `scripts/shot-r2c2.cjs`):
- The engine is paused, reset and stepped 120 × 1/60 s, so every Immersed capture is at t = 2.000 s. Each Boundary capture's text file contains its full `BoundaryState` JSON.
- `ui-r2c2-1..8`: presets 1 invisible boundary, 2 Brewster, 3 TIR, 4 resonant slab, 5 absorbing slab, 6 evanescent barrier, 7a dry Drude, 7b humid Drude.
- `ui-r2c2-9`: animated phase-front mode, paused at ωt = 0.
- `ui-r2c2-10, 11`: Immersed card with phase masks (dry Drude; ε = 4).
- `ui-r2c2-12`: iPhone 13 emulation. No horizontal overflow (card 343 px in a 390 px viewport; 0 overflowing descendants).
- Page errors: 0 on desktop and 0 on mobile.

**Visualization decisions (§6 of the brief).**
- *Absolute vs relative magnitude.* Incident, reflected, transmitted and total \|Ẽ\| share one log scale, spanning 3–6 decades (≥ 3 so weak reflections stay visible, ≤ 6 so a rounding-level reflection does not flatten everything else). A clipped floor is marked "≤".
- *Phase masking.* The rules are the same as the Immersed card: grey = node, dimmed = > 90° jump.
- *Arrow density.* About 10 per side. Arrows below 1e-6 of the panel maximum are not drawn.
- *Interpolation.* Panels are cell-sampled; there is no interpolation and no uncertainty band. Convergence was measured separately (§2).
- *Colour.* The colour maps are shared through `ui/fieldColor.ts`.
- *Phase vs flux vs motion.* Animated phase fronts are a separate, labelled slow-motion mode (one period per 2 s) showing Re(t e^{jωt}). They are phase, not energy transport and not material motion.

**Performance.**

*Browser (`captures/browser-check.txt`, headless with software GL):*
- `recompute` is 3.2–3.3 ms with the Boundary off and 2.9–3.9 ms with it on. The Boundary is not part of `recompute`; it is computed on change only (23–36 ms per preset for a 150² grid plus ledger).
- Page rAF: baseline 19.0 Hz, 17.7 Hz with the card open, 16.5 Hz while phase fronts play (about −13 % in software GL; not measured on hardware).
- The Immersed recompute at the λ/5 grid is 86–93 ms (C1, λ/3: 29–35 ms). This is a deliberate cost of display convergence, paid only when the Immersed card is on.

*Node (`outputs/perf.md`):*
- `solveStack` 4 µs for 1 layer and 28 µs for 50 layers.
- `energyLedger` 32 µs.
- `boundaryView` 18–22 ms.
- VED field 0.7 ms per point.
- Surface closure 37 ms.
- `engine.step` 0.10 ms; the module is unchanged.

## 11. Regressions

`outputs/regressions.txt`.

| check | result | baseline |
|---|---|---|
| Full vitest | 478 passed, 2 failed | 419 passed + the same 2 failures (pre-existing mask-geometry GLB) |
| New tests | 59 | — |
| TRIAD tests | 213 passed | 154 |
| tsc | 24 lines | 24 |
| ESLint repo | 38 problems | 38 |
| ESLint TRIAD | 7 errors | 7 (engine.ts / topology.ts) |
| Build | OK | OK |
| R1B sweep (timing lines excluded) | 0 differing lines | — |
| fields.ts / engine.ts | unchanged | — |

## 12. C3 architecture (design only — not implemented)

Target: a finite 3D material region near the TRIAD sources, with the progression A Mie sphere → B slab/cylinder → C ellipsoid → D region around TRIAD → E aircraft geometry.

| approach | unknowns / cost | browser feasibility | high-contrast, lossy | source exclusion | open boundary | energy / momentum accounting |
|---|---|---|---|---|---|---|
| **VIE / MoM** (volume integral, polarization currents in the region only) | N cells inside the region; dense N×N. Iterative solve with FFT acceleration on a regular grid gives O(N log N) per matvec. | Good for N ≲ 1e5 (WebWorker, Float64; GPU optional) | Conditioning degrades as \|ε\| grows; needs preconditioning; lossy is fine | Natural: the sources are the incident field from the existing kernels | Exact (Green's function) | Absorption is ∫p_abs over the region; scattered power by surface flux; the optical theorem gives an independent check |
| **FDTD** | Whole box, time-stepping; cell ≤ λ/20 in the densest medium; CFL limits | 3D at 30 m wavelengths in a km-scale box is heavy; GPU (WebGPU) is required for the D/E stages | Dispersive (Drude) media need ADE/convolution; staircased curved surfaces | Soft sources; near-source resolution is costly | PML needed; reflections must be qualified | Poynting-box and dissipation sums per step; time-averaging needs many periods |
| **FEM** (frequency domain, edge elements) | Sparse; meshing in the browser is the main obstacle | Poor (needs a mesher plus a sparse direct or AMG solver) | Best for high contrast and curved geometry | Natural | PML or absorbing BC | Element-wise integrals; good |
| **Hybrid / reduced order** (T-matrix or Mie for canonical shapes, VIE for the rest; low-rank incident-field expansion) | Small for A–C | Excellent for A–C | Exact for spheres | Natural | Exact | Optical theorem plus absorption cross-section |

**Recommendation.** A and B with closed forms (Mie series; slab = C2-B; cylinder series) as benchmarks. Then a VIE solver (FFT-accelerated, iterative, in a WebWorker) for C and D, benchmarked against A–B and against C2 in the large-slab limit. FDTD is kept as an offline cross-check only. E (aircraft geometry) needs a surface-integral (PEC or impedance-boundary) formulation coupled to the VIE; it is out of browser scope until the D stage is qualified.

**Convergence plan.** Cell refinement (λ/10 → λ/20 → λ/40 in the region), Richardson extrapolation, optical-theorem residual, independent absorption-vs-flux closure (the C2 standard), and BC residuals on the region surface. Interpolation for display uses the C2 masks.

**Where force density and stress could enter (identification only).**
- Time-averaged force density on a prescribed linear medium needs a constitutive choice of electromagnetic momentum and stress. The candidates are Minkowski, Abraham, Einstein–Laub and Helmholtz: f = −½\|E\|²∇ε plus electrostriction terms (Helmholtz) vs f = ½Re[(P·∇)E\* + …] (Einstein–Laub).
- These give the same *total* force on an isolated body in vacuum but different *distributions* inside the body. They also differ at boundaries, which is exactly where C2 shows the fields are discontinuous (D_n and E_t).
- In a lossy medium, absorbed momentum (radiation pressure ∝ absorbed power/c) adds to the gradient force.
- A force density is not a material velocity. Converting it to motion requires a fluid model (L-M dynamics), pressure response and back-reaction on ε. None of that exists, and nothing here authorizes it.

Not prescribed: no "bubble" is proposed as evidence; C3 asks only how a given finite region scatters and absorbs.

## 13. Ride-to-domain map

From `sim/domains.ts`: `RIDE_DOMAINS` gives the domains each ride reads, and `RIDE_ACCESS` how it is reached. Access is navigation only; no ride passes values to another, and no implicit coupling is authorized.

| ride | role | reads | access from the flagship |
|---|---|---|---|
| Parting the Continuum | flagship | L-G, L-Φ, L-F, L-M, L-B, X | the TRIAD instrument view itself |
| The Three Clocks | ride (design) | L-G, L-Φ, L-F | no UI entry; a Three Clocks diagnostic exists in `qualify.ts` (tests and scripts only) |
| The Broken Triangle | ride (design) | L-G, L-Φ, L-F | nearest existing entry: Field Bureau "break" |
| The Harmonic Cathedral | ride (design) | L-G, L-F | Field Bureau symmetry/harmonic readout |
| The Silent Null | ride (design) | L-F | Field Bureau null search (attenuation ≠ cancellation, now with an absolute floor) |
| The Schwinger Threshold | ride (design) | L-F | Field Bureau strong-field readout |
| The Destination | ride (design) | L-G | Destination anchor toggle (hypothesis) |
| Parting the Waters | ride (design) | L-S only | NOT IMPLEMENTED; independent lane |
| The Temporal Crystal | ride (design) | L-T only | NOT IMPLEMENTED; independent lane |
| The Immersed Field | supporting experiment | L-G, L-Φ, L-F, L-M | flagship → Field Bureau → The Immersed Field |
| **The Boundary** | supporting experiment | L-F, L-M, L-B | flagship → Field Bureau → The Boundary (off by default) |
| The Molecular Choir | future conceptual | L-M | not reachable; needs qualified collision data |

**Domain L-B** changes from *empty* to *prescribed (reference only)*. Its modules are `interface.ts`, `dipoleBoundary.ts` and `boundaryView.ts`. No boundary enters the engine's field calculation, and the airframe does not scatter.

## 14. Limitations and disagreements

1. **Planar only.** No finite region, no curved surface, no scattering by the airframe. The flagship's L-B entry is still "not modelled" for the engine field.
2. **Prescribed materials.** ε is fixed, with no field dependence, no ionization dynamics and no heating feedback. The Drude presets are PROVISIONAL (constant-ν, provisional mobility, n_e PRESCRIBED 1e15 m⁻³).
3. **Constants floor.** TE energy closure and the PEC surface-current check are limited to ~1e-9 by μ₀ε₀c² − 1 = 4.7e-10 in fields.ts. TM reaches rounding. Recorded, not fixed (fields.ts frozen).
4. **Extreme grazing TE.** At 90° − θ = 1e-12 the TE BC residual is 4.9e-5. This is the conditioning of k_z ≈ 1e-12 k, not a formulation error. Above 1e-6 it is < 4e-11.
5. **Sommerfeld scope.** Only the vertical dipole is implemented. The plasmonic ground (Re ε₂ ≤ 0) is refused because the surface-wave pole is not extracted; that would matter for a dense collisionless plasma half-space. The horizontal dipole is a design note.
6. **Fixed-moment semantics.** All dipole powers are drawn by a fixed point moment. There is no source impedance, no finite source and no mutual coupling, and the h → 0 divergence over lossy grounds is a property of the point model.
7. **Evanescent/propagating split** is path-dependent. It is meaningful only where the cancellation column ≈ 1 (corrected in this checkpoint, §8).
8. **Display.** Cell-sampled panels with no uncertainty bands; animation cost was measured only in headless software GL; there is no hardware frame-time measurement.
9. **Disagreement with a reading of the brief.** "Report normal D/B with declared surface charge/current": at dielectric interfaces we *declare* zero and test continuity. At a PEC we *compute* σ_f and K_f rather than declaring them, because declaring them would make the test circular.
10. **Ring-reconciliation history.** The C1 capture's snapshot time was not recorded. The inferred t = 3.7167 s is the best fit over the swept times (Σ log-error² 7e-6 across five displayed values), not a recorded value.

## 15. Recommended next checkpoint

**CC-R2-C3a — finite scatterer benchmarks.** A Mie sphere (exact series), then an FFT-accelerated VIE in a WebWorker, qualified against Mie, against C2 slabs in the large-radius limit, and by the optical theorem and independent absorption closure. Display through The Boundary's vocabulary.

Before that, optionally: the horizontal-dipole Sommerfeld kernel (§8), and surface-plasmon pole extraction so that plasmonic half-spaces can be handled instead of refused.

Force density, material motion and transport stay out of scope until a constitutive momentum choice is made explicitly and a fluid model is reviewed. No transport claims.
