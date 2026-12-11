# TRIAD-CC-R2-C1 — The Immersed Field: homogeneous-medium electromagnetic propagation

Baseline `fc43453` (CC-R2-B evidence) · implementation checkpoint carried forward `8643e9a` · branch `ccr-34f5446e-480y3b-r2c1`.
Not merged, not deployed. The default engine field kernel (`sim/fields.ts`, `sim/engine.ts`) is unchanged (`git diff fc43453` empty for both files).

> INFINITE HOMOGENEOUS MEDIUM. NO FINITE BUBBLE OR INTERFACE. NO MATERIAL MOTION COMPUTED.

Labels used throughout: **OBSERVATION** (a computed or measured number), **MODEL** (an assumption that number rests on), **INTERPRETATION** (what the number means within the model), **SPECULATION** (beyond the model; kept to a minimum and flagged).

Scope statement: this phase asks only whether TRIAD can correctly compute electromagnetic fields inside a *prescribed* material. It says nothing about how such a material could be created, sustained or moved, and nothing about transport. No real plasma generation is implied by any provisional Drude medium: its electron density is typed in, not produced.

---

## 0. CC-R2-B reconciliation (§2)

| item | action in CC-R2-C1 |
|---|---|
| Mobility source | Kept **PROVISIONAL** (Milloy, Reid & Crompton 1975, abstract-level verification). Wording is unchanged and still shown in every Drude provenance string. |
| Cross sections | None were retrieved. None are invented or bundled. Their absence does **not** gate solver qualification: the immersed kernel only needs ε_r, and the benchmarks use analytic media. |
| W4/W5 elastic-recoil bounds | Relabelled **"conditional constant-ν model bound"** (`collisions.BOUND_LABEL`) in collisions.ts, medium.ts and the UI. See §0.1. |
| External terms | **None were accepted in this phase.** No web form, licence or terms page was clicked or agreed to. The LXCat terms acceptance during CC-R2-B is recorded as a disagreement in §13 and was not repeated. |

### 0.1 W4/W5 review (MODEL and INTERPRETATION)

The mobility-equivalent frequency ν_DC is a harmonic-type mean of ν_m(ε) = N σ_m(ε) v(ε). Energy relaxation by elastic recoil instead uses ν_ε = ∫ν_m ε^{3/2} f dε / ∫ε^{3/2} f dε.

- **Rigorous for a Maxwellian EEDF.** ν_DC = 1/⟨1/ν_m⟩ and ν_ε = ⟨ν_m⟩ are taken under the same positive weight (with ∂f/∂ε ∝ −f, the DC weight reduces to ε^{3/2} f). The AM–HM inequality then gives **ν_ε ≥ ν_DC for any σ_m(ε)**. Constant σ gives ν_ε/ν_DC = 32/(9π) ≈ 1.13. All of this is tested, including a synthetic non-monotone table.
- **Not general.** For a Druyvesteyn EEDF with constant σ, ν_ε/ν_DC = 2√2/3 ≈ 0.94 < 1, so the inequality fails for non-Maxwellian EEDFs (tested).
- **Consequence.** With a Maxwellian at T_e, τ_ε ≤ 1/(δ_min ν_DC(T_e)) and ΔT_e ≤ e²E²/(1.5 k m δ_min ν_DC(T_e)²), and the second bound holds for every ω. But ν_DC(T_e) is a mobility at the *heated* temperature, and that was not measured. The measured ν is the thermal (zero-field) value. Every number computed from it therefore remains a **conditional constant-ν model bound**. W4 now reads "negligible under the constant-ν model (conditional)" only when the ω-free bound is below 0.1 T_g; otherwise it warns. The result strengthens W4/W5 but does not close them.

---

## 1. Identities

| quantity | value |
|---|---|
| Phase | TRIAD-CC-R2-C1 |
| Branch | `ccr-34f5446e-480y3b-r2c1` (from `fc43453`) |
| Preserved branches | R1A `ccr-34f5446e-480y3b` @ `b25b937`; R1B `…-r1b` @ `65a00e2`; R2-A `…-r2a` @ `08983c8`; R2-B `…-r2b` @ `fc43453`; main @ `a8a17ca` (none touched) |
| Commits | (a) implementation `ff3c6766d76a11a0b3ff306ec94a0238159cfca2`; (b) evidence: the commit that adds this file (its parent is `ff3c676`). |
| Archive | `research/triad/cc-r2-c1/` (scripts with repository-relative imports, outputs, captures, this report). `research/triad/MANIFEST.sha256` regenerated. |

---

## 2. Derivation (§3)

**Conventions (MODEL).**
- Time dependence is exp(+jωt). Ẽ and H̃ are peak phasors (E_rms = |Ẽ|/√2).
- The medium is linear, isotropic, homogeneous, time-invariant and unbounded.
- ε = ε0 ε_r with ε_r = ε′ − jε″. Passivity requires ε″ ≥ 0.
- μ = μ0 μ_r with μ_r real and positive. **μ_r = 1 for every shipped medium.** Magnetic loss is not modelled.
- The kernel refuses ε″ < 0 (active), μ_r ≤ 0, and ε_r = 0.

**Wave parameters.**
- k² = ω² μ ε, giving k = k0 √μ_r √ε_r.
- The branch is chosen so that Im k ≤ 0 (the passive, outgoing branch; principal √ with a sign flip if needed). Write k = β − jα with α ≥ 0.
- Wave impedance η = ωμ/k. Tested identities: k·η = ωμ and k² = ω²με.
- Lossless ε_r > 0 gives α = 0. Lossless ε_r < 0 gives β = 0 (evanescent: "reactive, no propagation").

**Source.**
- An impressed point dipole p̃ = |p| e^{jφ} û at r_s, equivalent to an impressed current density J̃ = jω p̃ δ(r − r_s).
- The impressed moment is the free (impressed) dipole. Medium polarization is accounted for through ε, not added to p̃.

**Potential.** In the Lorenz gauge, Ã = μ jω p̃ e^{−jkr}/(4πr), with r = |r − r_s| and n̂ = (r − r_s)/r.

**Fields.** From H̃ = (1/μ) ∇×Ã and Ẽ = (1/(jωε)) ∇×H̃ (source-free for r > 0):

```
H̃ = (ω/4π) e^{−jkr} (k/r − j/r²) (n̂ × p̃)
Ẽ = e^{−jkr}/(4π ε) · { k² p̃⊥ / r  +  [3 n̂(n̂·p̃) − p̃] (1/r³ + j k/r²) },    p̃⊥ = p̃ − n̂(n̂·p̃)
```

- **Terms.** Radiation ∝ 1/r, induction ∝ 1/r², near ∝ 1/r³. All three are kept, and each can be switched off for diagnostics (`terms`).
- The **near term is quasi-static and screened by ε**: it is p̃/(4πε r³), not p̃/(4πε0 r³).
- k is complex in every term, so attenuation, phase velocity and the near/far crossover all move together.
- **This is not the vacuum field multiplied by exp(−αr).** That shortcut would leave the near term unscreened, keep the vacuum wavelength in the phase and break ∇×Ẽ = −jωμH̃. The finite-difference vector-potential test and the curl-residual test both fail for it.

**Polarization and vector conventions.**
- p̃ carries both the phase and the orientation û of each engine dipole exactly as `fields.ts` defines them.
- Superposition is the complex vector sum.
- Rotating every source and the observation point by one rotation R rotates Ẽ and H̃ by R (tested to 1e-12).
- B̃ = μ0 μ_r H̃ (`bOf`) is the quantity compared with `fields.ts` B.

**Energy (time-averaged).**
- ⟨S⟩ = ½ Re(Ẽ × H̃*) and p_abs = ½ ω ε0 ε″ |Ẽ|². Poynting's theorem for this medium is ∇·⟨S⟩ = −p_abs.
- Closed-form outward power of one dipole through a sphere of radius r:

```
P(r) = (|p|² ω / 12π) e^{−2αr} Re{ (1/ε) r² (k²/r − jk/r² − 1/r³)(conj(k)/r + j/r²) }
```

- Limits:
  - vacuum: P = μ0 |p|² ω⁴/(12πc), the same value as fields.radiatedPower;
  - lossless dielectric: P = n·P_vac (fixed moment);
  - lossless ε < 0: P ≡ 0.
- Angular closed form used for absorption: ∮|Ẽ|² dΩ = (8π/3)|E_θ/sinθ|² + (4π/3)|E_r/cosθ|².

**Numerics.**
- Sphere flux: Gauss–Legendre in cos θ × trapezoid in φ (spectrally accurate for band-limited periodic integrands).
- Shell absorption: composite Gauss–Legendre on geometrically graded radial panels × the same angular rule.
- Points inside the exclusion radius R_MIN = 4 m of any source are withheld and counted, never silently zeroed.

---

## 3. Changed-file inventory

Implementation commit (no research files):

| file | status | lines | purpose |
|---|---|---|---|
| `src/instruments/triad/sim/immersed.ts` | new | 430 | separate homogeneous-medium kernel, energy functions, source-model text; imports `fields.ts` and `medium.ts` only |
| `src/instruments/triad/sim/immersed.test.ts` | new | 381 | 20 tests (§5) |
| `src/instruments/triad/sim/immersedCompare.ts` | new | 262 | the six comparison media, point metrics, slices, confined null search with cancellation ratio, q-class and harmonic diagnostics |
| `src/instruments/triad/ui/ImmersedCard.tsx` | new | 284 | Bureau view "The Immersed Field" |
| `src/instruments/triad/sim/collisions.ts` | modified | +41/−6 | ν_ε average, `BOUND_LABEL`, ω-free heating bound, conditional docs |
| `src/instruments/triad/sim/collisions.test.ts` | modified | +56 | 5 reconciliation tests (AM–HM, 32/9π, Druyvesteyn 2√2/3, labels) |
| `src/instruments/triad/sim/medium.ts` | modified | +8/−7 | W4/W5 rows and notes relabelled as conditional |
| `src/instruments/triad/sim/bureau.ts` | modified | +75 | `immersed` (default false), `immersedMedium`, `immersedNe`, `immersedView` (computed only when on) |
| `src/instruments/triad/sim/domains.ts` | modified | +24/−5 | L-F modules; rides immersed-field (supporting experiment) and molecular-choir (future conceptual); flagship role on parting-the-continuum |
| `src/instruments/triad/ui/FieldBureau.tsx` | modified | +8 | off-by-default toggle |
| `src/instruments/triad/triad.css` | modified | +37 | card styles, mobile rule |
| `src/instruments/triad/AUDIT.md` | modified | +33 | CC-R2-C1 section |

Unchanged on purpose: `engine.ts`, `fields.ts`, controller, defaults, `topology.ts`, `symmetry.ts`, `harmonics.ts`, ride presets.

Evidence commit: `research/triad/cc-r2-c1/**`, `research/triad/README.md`, `research/triad/MANIFEST.sha256`.

---

## 4. Source normalization contract (§4)

| model | status | definition | what it is not |
|---|---|---|---|
| **A** fixed moment | implemented | p̃ is prescribed. The medium changes the field and the power drawn; p̃ does not change. | not a fixed-power or fixed-current source with an internal impedance |
| **C** engine vacuum moment as a fixture | implemented | `engine.sources()` after the *vacuum* energy budget, reused unchanged in every medium (A semantics) | **not a power-qualified engine operating point in any medium other than vacuum** |
| **B** fixed outward power through a declared surface | investigated only, not implemented | the |p| that puts P_ref through a sphere of radius r_ref | — |

**Model B investigation (OBSERVATION → INTERPRETATION)** (`outputs/source-models.md`). Target is the per-source vacuum power at the delivered moment, 2.652e4 W.
- Vacuum and lossless dielectrics: |p_B|/|p_delivered| is independent of r_ref (1.000 and 0.7071 = 1/√n), because flux is conserved.
- Lossy media: the ratio depends on the declared radius.
  - Dry Drude: 0.378 at 0.1 m, 1.245 at 4 m, 261 at 100 m.
  - Absorbing 2.25 − 0.25j: up to 3.06e7 at 100 m.
- The ratio tends to 0 as r_ref → 0 because near-source dissipation diverges as 1/r³ (×r1³ → ≈10 W·m³ in the dry Drude case).
- Lossless ε = −3: P ≡ 0, so B is undefined.
- **Conclusion:** B needs both a declared reference surface and a finite-size source model with an impedance before it means anything.

**Terms that are not computed (reported, §4):**
- source internal impedance;
- radiation resistance and reactance in the medium;
- near-field loading inside the 4 m exclusion radius;
- mutual impedance and mutual loading between the three sources;
- the power each source would actually deliver into the medium;
- any feedback of the medium on the controller or the energy budget.

Under model C at 4 m, the fixed moment pushes P/P_vac = 2.000 (ε = 4), 0.376 (absorbing), 0.645 (dry Drude) and 0.925 (humid Drude) across the exclusion sphere. These are *flux-at-a-surface* numbers, not delivered powers.

---

## 5. Benchmark results (§5)

All `immersed.test.ts` (20/20) and `collisions.test.ts` (21/21) tests pass.

References are independent of the kernel formula wherever possible:
- `fields.ts` (vacuum);
- an exact frequency–permittivity scaling law;
- a finite-difference curl of the vector potential Ã (which never touches the closed-form Ẽ and H̃);
- Maxwell curl residuals;
- closed-form flux;
- `fields.radiatedPower`.

Test media: vacuum; lossless ε 4; weak 2.25 − 0.01j; strong 4 − 4j; negative ε = −3; provisional dry and humid Drude (n_e prescribed 1e15 m⁻³, 100 MHz).

| benchmark | reference | tolerance / result |
|---|---|---|
| Branch and passivity | k·η = ωμ0; k² = ω²με; Im k ≤ 0; refusal of ε″ < 0, μ_r ≤ 0, ε_r = 0 | exact identities to 1e-12; refusals return `ok:false` with reason |
| Vacuum identity | `fields.fieldAt` | E 1e-9, H 1e-12 (E floor set by the constants inconsistency, §13) |
| Lossless dielectric | E(ε_r, f) = E_vac(n f)/ε_r, H = H_vac(n f)/n | 1e-9 |
| Weak / strong / negative-ε / Drude | finite-difference ∇×Ã, independent of the closed forms | H 1e-6, E 1e-5 (FD truncation) |
| Maxwell consistency (E/H) | ∇×Ẽ = −jωμH̃, ∇×H̃ = jωεẼ (FD) | 1e-6 |
| Term decomposition | near + induction + radiation = full | rounding |
| Near-field limit (kr ≪ 1) | quasi-static p/(4πε r³) pattern | 3e-4 |
| Far-field limit (|k|r ≫ 1) | transverse radiation term, E_r/E_θ ≤ 2cotθ/(kr) | bound satisfied |
| Rotational covariance | rotate sources and point together | 1e-12 |
| Superposition | sum of single-source fields | rounding |
| Closed-form flux | vacuum = radiatedPower (2e-9); lossless ε conserved in r; ε = −3 gives 0; ε = 4 gives 2 P_vac | pass |
| Sphere quadrature | closed form | 1e-12 |
| TRIAD source geometry | engine `sources()` in vacuum equal `fields.fieldAt`; 3-source shell closure at engine geometry (10 MHz, 96×144, 4×8) 1e-7; Σ single-source P ≠ total P | pass |
| C3 theorem | exactly C3-covariant fixture: phases 0/120/240 → q = +1, 0/240/120 → q = −1, 0/0/0 → q = 0 in **every** medium | pass |
| Isolation | immersed.ts imports only fields/medium; engine/fields/topology/symmetry/harmonics/medium never reference "immersed" | pass |

---

## 6. Energy closure (§6)

Source: `outputs/closure.md`. Exclusion radius R_MIN = 4 m. Repository constant floor μ0ε0c² − 1 = 4.74e-10.

**Single-source closure (OBSERVATION).**
- Sphere flux vs closed form: ≤ 4.3e-15 at every resolution down to 4×8. The single-dipole angular integrand is a degree-2 polynomial in cos θ, so even 2-point Gauss–Legendre is exact; the table shows the rounding floor.
- Shell 5 → 25 m, P(r1) − P(r2) vs ∫p_abs dV, in four media (absorbing, dry Drude, humid Drude, 4 − 4j):
  - normalized residual 2.0–3.7e-15 (1D angular closed form) and 7.3e-15–2.1e-14 (full 3D quadrature);
  - absolute residual ≤ 9.4e-12 W on ~10² W, and 2.5e-19 W on 2.0e-5 W for 4 − 4j.
- Volume convergence (dry Drude):

| radial quadrature | normalized residual |
|---|---|
| 1×2 | 5.9e-3 |
| 1×4 | 4.4e-5 |
| 2×4 | 2.9e-7 |
| 4×4 | 1.3e-9 |
| 8×8 | 4.2e-15 |

**Near-source singularity (OBSERVATION → INTERPRETATION).**
- ∫_{r1}^{25} p_abs dV × r1³ → 9.98 W·m³ as r1 → 0.01 m: absorbed power diverges as 1/r1³ because p_abs ∝ ε″/r⁶.
- A point source in a lossy medium would therefore deliver infinite power. Only shells with a finite inner exclusion surface close.
- **Full source closure is not claimed.**

**Multi-source closure (engine geometry, fixture C, 100 MHz, interference included).**
- Spheres sit at R + 10 m and R + 30 m about the formation origin.
- Flux converges by 128×256 (dry Drude) and 192×384 (absorbing).
- Shell residual vs the finest flux difference:
  - absorbing: 1.8e-9 → 5.3e-12;
  - dry Drude: 6.9e-13 → 3.9e-14.
- Sum of single-source outward powers ÷ total: 1.00000 (absorbing) and 1.00003 (dry Drude). The difference is interference. In the 10 MHz unit test, where sources are within a wavelength of each other, the difference is not negligible, and the test asserts it.
- **Distinction:**
  - single-source closure is a property of the kernel;
  - multi-source closure checks the superposed field's energy balance including interference cross-terms;
  - **mutual loading** (how each source's own drawn power changes because of the others) needs source impedances and is not computed.

---

## 7. Vacuum vs material comparison (§7)

Source: `outputs/compare.md`.
- Fixture C: 3 live sources, |p| = 3.912e-8 C·m, phases 0/120/240°, R = 48 m, f = 100 MHz.
- The same moments are used in every medium (model A semantics).

| medium | ε_r | k (m⁻¹) | η (Ω) | 1/α (m) | ring-point |E|/|E_vac| | Δphase (°) | P_out(R+10) (W) | ∫p_abs(R+10→R+30) (W) |
|---|---|---|---|---|---|---|---|---|
| vacuum | 1 | 2.0958 | 376.73 | ∞ | 1 | 0 | 7.96098e4 | 0 |
| neutral dry air | 1.000546 | 2.0964 | 376.63 | ∞ | 1.003 | −0.7 | 7.96476e4 | 0 |
| lossless ε 4 | 4 | 4.1917 | 188.37 | ∞ | 1.023 | 130.8 | 1.59019e5 | 0 |
| absorbing | 2.25 − 0.25j | 3.1486 − 0.174j | 250.0 + 13.9j | 5.73 | 0.0484 | 63.2 | 6.776e2 | 6.773e2 |
| dry Drude (PROVISIONAL) | 1.000195 − 0.0531j | 2.0968 − 0.0557j | 376.3 + 10.0j | 18.0 | 0.364 | 4.3 | 7.78e3 | 7.25e3 |
| humid Drude (PROVISIONAL) | 1.000535 − 0.0095j | 2.0964 − 0.00995j | 376.6 + 1.8j | 100 | 0.814 | 1.5 | 4.12e4 | 1.67e4 |

Notes on the table:
- The vacuum sphere flux 7.96098e4 W differs from the 7.95600e4 W sum of isolated radiated powers by 6e-4. That is the interference/mutual term, which `fields.radiatedPower` omits.
- Lossless media conserve flux to 1.4–4.5e-14 between the two spheres.

**Comparison by quantity (OBSERVATION).**
- **Amplitude and phase.**
  - Lossless dielectric: shorter wavelength (λ/2), screened near field, and a 130.8° phase shift at the ring point.
  - Lossy media attenuate with distance from each source, so the ring interior is dominated by the nearest source.
- **Polarization.** The linearity |Ẽ·Ẽ|/|Ẽ|² rises toward 1 in every lossy medium (ring point: 0.975 vac → 0.999 absorbing / dry Drude): the circular component built from three phased sources needs comparable contributions from all of them, which attenuation removes.
- **Poynting flux.** S_r at the ring interior stays negative (inward from the nearer sources) in all media, and its magnitude follows |E||H|. ⟨S⟩ is an energy flux. **It is not air motion, material displacement or spacetime flow.**
- **Absorption.** p_abs at the ring point: 1.2e-2 (absorbing, where the field is already small), 0.149 (dry Drude) and 0.133 W/m³ (humid Drude).

**Static and combined symmetry (MODEL → OBSERVATION).** For q weights B (q0/q+1/q−1):
- Vacuum: 0.518/0/0.482.
- ε = 4: 0.486/0/0.514. The dominant class flips to −1.
- Lossy media: → 0.500/0/0.500.
- q+1 is exactly 0 in every medium.
- The asymmetric fixture (source 2 at +40°) shifts weights with the medium (vacuum q−1 = 0.509 → absorbing 0.599).

**Angular harmonics.**
- Lossless media keep sharp spectra peaked near m ≈ ±k R_eff (vacuum ±66–69; ε = 4 ±135–138, M95 doubles from 70 to 140).
- Lossy media flatten the spectrum: absorbing top fractions are all ≈ 0.012, the signature of angular localization around the nearest source rather than a ring mode.

---

## 8. Symmetry and harmonic applicability (§7, qualification)

| diagnostic | applies in a homogeneous isotropic medium? | reason |
|---|---|---|
| q-class decomposition (CC-R1A) | **Yes.** It is a geometric projection of whatever field is sampled. | Isotropic homogeneous media commute with rotations about n̂, so a C3-covariant fixture stays in its q class (theorem; tested in every medium). |
| "pure q class" claims for the engine default | **No, in any medium, vacuum included.** | The engine fixture is not exactly C3-covariant: it is a q0/q−1 mixture in vacuum already. Its weights change with medium because the near/far mix changes. |
| Ring harmonic spectra (CC-R1B) | **Yes, as a description.** N must follow Re(k) (`suggestN` with the medium wavelength). | In lossy media, flat spectra mean localization, not new symmetry. M95 is not comparable across media without accounting for Re(k)R. |
| Vacuum flux / radiated-power diagnostics, QED invariants | **No.** | They assume ε = ε0 and a lossless far zone. In lossy media "radiated power" is radius-dependent (§4) and has no unique value. |

---

## 9. Null-topology comparison (§7)

**MODEL.**
- The CC-R1A verifier calls a hit "verified" when |B|/median|B| < 0.02 over the search box.
- In a lossy medium the field decays strongly away from the sources, so a small ratio can come from **attenuation** rather than **cancellation**.
- CC-R2-C1 therefore adds a cancellation ratio |ΣB̃_i| / Σ|B̃_i|, which is scale-free and local. An *interference null* needs cancellation < 0.02 at an interior point.

**OBSERVATION** (engine fixture, 9³ grid, refinement confined to the box):
- Vacuum: 1 amplitude null (cancellation 1.6e-3) and 13 instantaneous nulls (12 verified).
- Absorbing: 3 amplitude hits all "verified", only 2 interference nulls.
- Dry Drude: 6 verified, 5 interference.
- Asymmetric fixture, dry Drude: 5 hits, 3 verified, **1** interference.
- In the absorbing medium the best hit has median ratio 2.6e-4 but cancellation 5.3e-3. The median ratio is 20× smaller because the field is attenuated, not because it cancels.

**INTERPRETATION.**
1. **Persistent (amplitude) nulls.** Interference amplitude nulls of the same fixture survive in every medium, but they move and their count changes (vacuum 1, dry Drude 5 interference). They are not invariant features of the vacuum configuration.
2. **Instantaneous nulls.** Instantaneous zeros at one phase exist in every medium in comparable numbers (11–25). Lossy media make the field more linearly polarized, and a linearly polarized field has instantaneous zeros twice per cycle at every point. **Instantaneous zeros are therefore not interference-specific** and carry little topological meaning in lossy media.
3. **The CC-R1A median threshold does not transfer to lossy media.** Use the cancellation ratio.
4. topology.searchNulls (unchanged, vacuum only) is listed for reference. Its hit list differs from nullSearchC1 because grid, refinement and verifier differ. The cancellation ratio is evaluated at its hits.

---

## 10. Captures and performance

**Captures** in `captures/`, each a PNG plus a text dump:
- `ui-r2c1-1-drude-dry-1e15`
- `-2-drude-humid-1e15`
- `-3-absorbing`
- `-4-lossless-eps4`
- `-5-neutral-dry-air`
- `-6-drude-dry-1e13`
- `-7-mobile-iphone13.png`

**Card layout.** Columns are vacuum | medium | difference; rows are |Ẽ| (V/m), |H̃| (A/m), phase arg(Ẽ·n̂), |⟨S⟩| (W/m², arrows = in-plane energy-flux direction) and p_abs (W/m³).
- Vacuum and medium share one log scale per row.
- The phase difference is wrapped to ±180° on a diverging map.
- Phase panels are replaced by an UNDER-SAMPLED notice when the cell size exceeds λ/2.
- Withheld exclusion cells are dark red.
- The banner is verbatim.
- The slice note says arrows are "not moving air, not material displacement and not spacetime".
- No streamlines of air or spacetime are drawn.

**Browser** (`captures/browser-check.txt`, Vite dev, Chromium):
- off by default (0 card elements);
- recompute 2.9–3.3 ms with the view off, 29–35 ms with it on;
- `immersedView` 32.6 ms (2 × 150² cells, 1.00 m);
- store returns to null after toggle-off;
- 0 page errors desktop and mobile;
- mobile 390 px with no horizontal overflow.

**Node** (`outputs/perf-node.txt`, Node 22):

| operation | mean |
|---|---|
| fieldAt vacuum (1 point, 3 sources) | 1.75 µs |
| fieldInMedium (same) | 1.31 µs |
| immersedSlice 150² | 31.4 ms |
| sphereFlux 192×384 | 95.8 ms |
| shellAbsorption 4×8×96×192 | 595 ms |
| nullSearchC1 | 7.0 ms |
| symmetryAndHarmonics | 24.8 ms |
| bureau immersedView | 54.7 ms |

Energy integrals run only in research scripts and tests, never per frame.

---

## 11. Regressions

Full record: `outputs/regressions.txt`.

| check | result |
|---|---|
| TRIAD vitest | 154/154 (129 + 25 new) |
| Full vitest | 419 pass, 2 fail. The failures are the pre-existing `mask-geometry.test.ts` cases needing an absent `/workspace/attachments/*.glb`, unchanged since R1A. |
| tsc (app) | 24 lines, equal to baseline |
| eslint repo / TRIAD | 38 / 7, equal to baseline. All 7 are pre-existing in engine.ts and topology.ts; 0 in new or edited files. |
| vite build | success |
| fields.ts, engine.ts | unchanged vs fc43453 |
| R1B sweep | identical to `cc-r1b/outputs/sweep.md` apart from timing |

---

## 12. R2-C2 design note (design only, NOT implemented)

**Goal:** the first finite-geometry step — fields at and across a **planar** interface between two homogeneous passive media, still with no motion and no self-consistency.

1. **Geometry and conventions.**
   - Interface z = 0. Medium 1 (z > 0) has ε1, μ1; medium 2 (z < 0) has ε2, μ2. Keep exp(+jωt) and the passive branch.
   - Transverse wavenumber k_x is conserved. k_zi = √(k_i² − k_x²) with Im k_zi ≤ 0 and branch-cut choice documented (Sommerfeld branch for real k_x > Re k_i).
2. **TE/TM Fresnel coefficients.**
   - r_TE = (μ2 k_z1 − μ1 k_z2)/(μ2 k_z1 + μ1 k_z2) and r_TM = (ε2 k_z1 − ε1 k_z2)/(ε2 k_z1 + ε1 k_z2), with t = 1 + r in the convention stated for each.
   - Tests: normal incidence (TE = −TM sign convention check), Brewster angle in lossless media, total internal reflection |r| = 1, Stokes relations, reciprocity.
3. **Lossy transmission.**
   - Complex k_z2 produces inhomogeneous waves (planes of constant phase ≠ planes of constant amplitude).
   - Power transmittance T = Re(k_z2*/μ2*)/Re(k_z1*/μ1*) |t|² for TE (TM analogue), not |t|².
   - Test R + T = 1 for lossless media and R + T + A = 1 otherwise.
4. **Slabs.**
   - Transfer-matrix method for N layers, with the stable formulation (scattering or impedance recursion, not raw exponential growth).
   - Reflection, transmission and absorption per layer.
   - Benchmarks: quarter-wave antireflection, Fabry–Pérot resonances, thin-film limit, thick lossy slab → single-interface limit.
5. **Boundary-condition residuals.** At z = 0, report |ΔE_t|, |ΔH_t|, |Δ(εE_n)| and |Δ(μH_n)| normalized by the local field. Target is rounding.
6. **Dipole near an interface.**
   - Sommerfeld integrals over k_ρ for vertical and horizontal dipoles (spectral domain with the Fresnel coefficients).
   - Numerical path deformation around branch points and surface-wave poles.
   - Validation:
     - image-theory limits: PEC, and quasi-static ε2 → ∞ or ε2 = ε1 giving no reflection;
     - far-field saddle-point asymptotics;
     - energy closure through a closed surface straddling the interface, plus absorption in each half-space.
7. **Separation.** A new module (e.g. `sim/interface.ts`). The R2-C1 homogeneous kernel is its ε1 = ε2 limit and must be reproduced to rounding. The default engine kernel is untouched. The same off-by-default rule applies.
8. **Explicitly still out of scope.** Curved or finite bubbles, inhomogeneous profiles, motion, ionization kinetics, back-reaction, confinement, metric or temporal-crystal dynamics, and any transport claim.

---

## 13. Limitations and disagreements

**Limitations (MODEL).**
1. **Constants.** The repository's μ0 (CODATA 2018) and ε0 (pre-2019 value) are mutually inconsistent at 4.7e-10. This sets a ~1e-9 floor on vacuum identity checks against `fields.ts`. It is documented as `CONSTANT_CONSISTENCY`; fields.ts was deliberately not changed (default kernel frozen).
2. **μ_r = 1 only** for every shipped medium. Real μ_r > 0 is supported, but no magnetic loss.
3. **Point dipoles with a 4 m exclusion radius.** Fields inside are withheld. Near-source dissipation diverges, so no full source closure is possible.
4. **No source impedance, mutual impedance, mutual loading or delivered power.** Fixture C is **not** a power-qualified engine operating point in any material. Model B is not implemented.
5. **Infinite homogeneous medium.** The medium also fills the space around the sources. No bubble, interface, gradient, boundary or edge effects.
6. **Provisional Drude media.**
   - n_e is prescribed. ν comes from a provisional mobility source (abstract-level verification). The humid medium omits water-vapour refractivity.
   - Constant-ν Drude with no magnetization, no spatial dispersion and no nonlinearity.
   - No plasma is generated or implied.
7. **Vacuum-only diagnostics** (radiated-power budget, QED invariants, vacuum flux) do not transfer to lossy media.
8. **The CC-R1A median null threshold does not transfer.** The cancellation ratio is the replacement in lossy media. Instantaneous zeros are not interference-specific there.
9. **W4/W5.** AM–HM makes ν_ε ≥ ν_DC rigorous for a Maxwellian EEDF only. Without a measured ν_DC(T_e) and a solved EEDF, the bounds remain conditional constant-ν model bounds.
10. **UI resolution.** The slice uses ≥ 3 cells per minimum wavelength (capped at 192). Phase panels are flagged when under-sampled rather than smoothed.

**Disagreements and process notes.**
- During CC-R2-B the LXCat terms page was clicked through while retrieving data. That accepted external terms without the user's authorization and should not have happened. **No external terms of any kind were accepted in CC-R2-C1**, and no external data were retrieved in this phase.
- The brief lists "strong" and "negative-ε" media in the benchmark matrix. In the negative-ε (lossless, ε = −3) case, "outward power" is identically zero and model B is undefined. That is reported as a property of the medium, not as a failure.
- A first draft of the tests claimed the engine default keeps C3 purity across media. That was coincidental and has been replaced by a theorem test on an exactly C3-covariant fixture. The engine default is a q0/q−1 mixture already in vacuum.

**SPECULATION** (flagged, not supported by any computation here): none offered. In particular, nothing in this phase bears on transport, propulsion or any specific historical event.

---

*Stopped before merge and deploy. No pull request was opened.*
