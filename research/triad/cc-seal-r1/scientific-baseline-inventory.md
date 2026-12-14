# TRIAD scientific baseline inventory (CC-SEAL-R1)

Sealed at implementation commit `d748e9e` on `ccr-34f5446e-480y3b-seal-r1`. The parent is the C4 evidence tip `798b10a`, and no C5 or R3-B checkpoint exists. File hashes are in `SEAL-MANIFEST.json`.

## Tiers

These are the presentation-contract tiers (`presentation/contract.ts`). They are applied **per observable**, never to a whole module.

| Tier | Meaning |
|---|---|
| **reference-qualified** | Agrees with an independent reference within criteria declared before the comparison, on cases not used for tuning. |
| **internally-consistent** | Conservation, convergence, closure or identity checks pass, but there is no independent reference for that observable. |
| **candidate-domain** | Agreement observed on the same data that chose the domain (post hoc). Needs a fresh holdout. **Never displayed as qualified.** |
| **failed-holdout** | A pre-registered criterion failed. |
| **implemented** | Code runs; no qualification claim. |
| **conceptual** | Design or narrative only. |
| **not-implemented** | Nothing exists. |

**Conventions everywhere**

- Real field = Re{F̃ e^{+jωt}}, with peak phasors.
- Passive media have Im ε ≤ 0 (ε = ε′ − jε″).
- SI units, a right-handed frame, and μ_r real (no magnetic loss).

---

## 1. Default engine and vacuum field kernel (R0–R1)

### 1.1 `engine.ts`: TRIAD integrator (L-G, L-Φ, X)

- **Equations:**
  - Rigid formation kinematics: orbit, frames, airframe clearance.
  - Prescribed emitter phases and a phase controller.
  - Hertzian moment from the energy budget (`fields.solveDipoleMoment`).
- **Inputs:** formation radius (m), orbit (rad/s), carrier frequency (Hz), phases (rad), budget (W).
- **Outputs:** source positions (m) and dipole moments (C·m), telemetry.
- **Assumptions:**
  - Sources are impressed point dipoles.
  - No mutual impedance, source loading or back-reaction.
  - The vacuum bore is a display flag copied from params, never switched on by a field.
- **Method:** explicit time stepping on the page clock.
- **Qualification:**
  - Kinematics are *implemented*.
  - The R1B sweep reproduces byte-for-byte apart from timing (*internally-consistent*).
- **Limitations:** a 100 MHz, 96 m formation cannot be passed to any finite-region solver (≈ 225 GB).
- **Dependencies:** fields, airframe, qed.
- **Tests:** `presets.test.ts`, `parity.test.ts`, `topology.test.ts`.
- **Evidence:** `cc-r0/`, `cc-r1a/`, `cc-r1b/`.
- **Commit:** `9657875`. It has been **unchanged since `8820c3f`** (verified each checkpoint).

### 1.2 `fields.ts`: Hertzian dipole fields (L-F)

- **Equations:**
  - Short-dipole near, intermediate and far field with retardation e^{−jkr}.
  - ⟨u⟩ = ε0|Ẽ|²/4 + μ0|H̃|²/4.
  - ⟨S⟩ = ½Re(Ẽ × H̃*).
- **Inputs:** dipoles (m, C·m, rad), point (m).
- **Outputs:** Ẽ (V/m), H̃ (A/m), u (J/m³), S (W/m²).
- **Assumptions:**
  - Frozen positions.
  - Superposition only; powers add (no mutual impedance).
  - Invalid inside R_MIN (4 m) and the 7 m halo.
- **Method:** closed form.
- **Qualification:** internally-consistent (identities and curl residuals in C1; C1 uses `fields.ts` as its vacuum reference).
- **Tests:** `topology.test.ts`, `qed.test.ts`.
- **Commit:** `491a680` (unchanged since `8820c3f`).

### 1.3 `topology.ts`, `symmetry.ts`, `harmonics.ts`, `qualify.ts`, `sampling.ts`: field diagnostics (L-F)

- **Equations:**
  - Streamlines of instantaneous B.
  - Null search.
  - C3 rotation tests R F(p) vs F(Rp), static and spatio-temporal (R1A).
  - q-class decomposition, ring angular spectra a_m by FFT and least squares (R1B).
  - Reflection and centroid tests.
  - Electrical-size sweep.
  - The Three Clocks experiment.
  - Geometric sampling pitch (Δz120 = L_rev/3).
- **Inputs:** a sampler (engine kernel or synthetic).
- **Outputs:** verdicts, residual statistics, spectra, weights. These are dimensionless or in the field units above.
- **Assumptions:**
  - "Exact" means floating-point agreement on the sampled points; it is not a theorem.
  - q weights are sampled weights, not energies.
  - Thresholds label diagnostics; they gate nothing.
- **Qualification:** internally-consistent (synthetic samplers with known spectra; R1A 20 tests; R1B reproduction).
- **Tests:** `symmetry.test.ts` (16), `harmonics.test.ts` (13), `qualify.test.ts` (14), `sampling.test.ts` (4), `topology.test.ts` (6).
- **Commits:** `b25b937`, `daf1585`, `65a00e2`, `491a680`.

### 1.4 `qed.ts`: strong-field readout (L-F)

- **Equations:**
  - Invariants ℱ = (c²B² − E²)/2 and 𝒢 = c E·B.
  - Eigenfields ε, β.
  - Constant-field Schwinger series (n = 1…4).
- **Inputs:** E, B (SI).
- **Outputs:** invariants, regime class, pair-rate estimate (m⁻³ s⁻¹).
- **Assumptions:** a constant-field formula applied to a snapshot; not an oscillating-field calculation; no back-reaction.
- **Qualification:** internally-consistent (pure-E and pure-B identities).
- **Tests:** `qed.test.ts` (4).
- **Commit:** `491a680`.

### 1.5 Presets and runs: `presets.ts`, `experimentRun.ts`, `experimentHost.ts`, `runResult.ts`

- These are deterministic scripts over the same store and engine as the sliders. There is no second simulation.
- **Qualification:** implemented (replay determinism is tested).
- **Tests:** `presets.test.ts` (12), `rideControl.test.ts` (3).

## 2. Constitutive response (R2-A, R2-B)

### 2.1 `medium.ts`: Medium Gate (L-M)

- **Equations:**
  - Cold-electron Drude ε = ε_bg − ωp²/(ω(ω − jν)).
  - Magnetized R/L/P responses.
  - Propagation k = β − jα and skin depth.
  - Regime descriptors.
  - ISA atmosphere and ITU refractivity.
- **Inputs:** a **declared** medium state (n_e m⁻³, ν s⁻¹, gas N m⁻³, B T), plus the delivered source state.
- **Outputs:** ε, σ, α, δ, lengths and times, a validity of the prescribed vacuum field.
- **Assumptions:**
  - n_e is never computed.
  - No evolution and no write-back.
- **Method:** closed form.
- **Qualification:**
  - The formulae are **reference-qualified**: closed-form benchmarks B1–B14 in the R2-A report.
  - The inputs for air (ν from a provisional mobility) are **implemented / provisional** (R2-B).
- **Tests:** `medium.test.ts` (29).
- **Evidence:** `cc-r2-a/`, `cc-r2-b/`.
- **Commit:** `ff3c676`.

### 2.2 `collisions.ts`: collision averaging (L-M)

- **Equations:** two-term isotropic EEDF averages ⟨ν⟩, ν_DC, σ(ω) (Hagelaar & Pitchford 2005), with energy-loss bounds.
- **Inputs:** caller-supplied cross-section tables (m², eV).
- **Outputs:** collision frequencies (s⁻¹), conductivity (S/m), time bounds.
- **Assumptions:**
  - The EEDF is declared, never solved.
  - **No cross-section data are bundled**, because LXCat does not authorize redistribution.
- **Qualification:**
  - The averaging identities are internally-consistent (constant-ν and constant-σ analytic tables).
  - There is no qualified input data.
- **Tests:** `collisions.test.ts` (21).
- **Commit:** `ff3c676`.

## 3. Homogeneous medium and boundaries (R2-C1, R2-C2)

### 3.1 `immersed.ts`, `immersedCompare.ts`: The Immersed Field (L-F, L-M)

- **Equations:** dipole fields in an infinite homogeneous isotropic linear medium, with k = ω√(με) on the passive branch and η = ωμ/k.
- **Inputs:** declared ε_r (complex), μ_r (real), engine dipoles as fixed impressed moments (source model C).
- **Outputs:** Ẽ, H̃, ⟨S⟩, absorption density, flux and shell absorption (W).
- **Assumptions:**
  - Infinite medium (no finite region).
  - Fixed moments: **not a power-qualified engine operating point** in any material.
- **Qualification:** **reference-qualified**. References: vacuum `fields.ts`, the frequency–permittivity scaling law, the finite-difference curl of Ã, closed-form flux and closure (C1 §5–6).
- **Tests:** `immersed.test.ts` (20), `immersedQuality.test.ts` (6).
- **Commit:** `ff3c676` / `3199c32`.

### 3.2 `interface.ts`, `boundaryView.ts`: The Boundary (L-B)

- **Equations:** plane-wave transfer through planar stacks (TE/TM, conserved k_x, passive k_z branch), field reconstruction, Poynting, volumetric absorption, boundary-condition residuals.
- **Inputs:** lossless ambient ε > 0; layers (ε complex, μ real, d m); substrate (may be PEC); f (Hz); θ (deg); polarization.
- **Outputs:** R, T, A (fractions), closure, fields (V/m), residuals.
- **Assumptions:** planar only; incidence from a lossy medium is refused.
- **Qualification:**
  - **reference-qualified**: Gate C2-A (Fresnel, Brewster, total internal reflection, PEC) and Gate C2-B (Fabry–Pérot, absorbing slab, frustrated TIR, multilayer) both PASS. A + R + T closes independently.
  - The provisional Drude presets are *implemented / provisional medium data*.
- **Tests:** `interface.test.ts` (17), `layers.test.ts` (11), `boundaryView.test.ts` (13).
- **Evidence:** `cc-r2-c2/outputs/planar.md`, `convergence.md`.
- **Commit:** `3199c32`.

### 3.3 `dipoleBoundary.ts`: dipole near a half-space (L-B)

- **Equations:** PEC images; the quasi-static image; a vertical electric dipole over a half-space by Sommerfeld integral (spectral and direct forms); power ratios; surface closure.
- **Qualification:** **reference-qualified** (Gate C2-C PASS: closed-form PEC power ratios; spectral and direct forms agree).
- **Tests:** `dipoleBoundary.test.ts` (12).
- **Commit:** `3199c32`.

## 4. Finite regions (R2-C3, R2-C4)

### 4.1 `mie.ts`: Mie sphere (L-B reference)

- **Equations:** Bohren & Huffman series in e^{+jωt}. Fields are the complex conjugate of BH's, with m_BH = conj(m). Includes efficiencies, g, internal and external fields, and the stress force.
- **Inputs:** a (m), k0 (m⁻¹), ε_s (complex), μ_s (real).
- **Outputs:** Q_ext, Q_sca, Q_abs, g, Ẽ (V/m, |E0| = 1), force (N).
- **Qualification:** **reference-qualified** against miepython (C3-A, 16 tests).
- **Evidence:** `cc-r2-c3/c3a-mie/outputs/mie.md`.
- **Commit:** `b96e441`.

### 4.2 `volumeIntegral.ts`, `finiteRegion.ts`, `finiteRegionCompare.ts`, `finiteRegionDiagnostics.ts`, `finiteRegionView.ts`: coupled-dipole / DDA solver and the Finite Region card compute

- **Equations:**
  - Volume-integral equation discretized on a cubic lattice (equal-volume rule).
  - Cell polarizability: Clausius–Mossotti + radiation reaction (baseline), or LDR (alternative).
  - The FFT-accelerated (or matrix-free direct) Green-tensor product, solved by BiCGSTAB.
  - Cross sections by the optical theorem, far-field integral and volume integral.
  - Vacuum Maxwell-stress force and torque.
- **Inputs:** shape (m), ε (complex), nAcross, polarizability, plane wave or impressed dipoles (C·m), f (Hz).
- **Outputs:** cell dipoles (C·m), cell fields (V/m), C_ext/C_sca/C_abs (m²), absorbed power (W), slices, force (N), torque (N·m).
- **Assumptions:**
  - Prescribed, stationary region.
  - Sources excluded by ≥ 2 cells.
  - Vacuum exterior.
- **Refusals:**
  - active material;
  - Re ε ≤ 0;
  - N > 12 000;
  - |m|kd > 1;
  - a source within 2d;
  - mode D above 10 MHz.
- **Qualification by observable:** see the qualification matrix, §4. In short:
  - Q_abs is **reference-qualified** (pre-registered holdout, 70/70).
  - Q_ext, Q_sca and interior RMS field are a **candidate domain** (|m|kd ≤ 0.3, post hoc).
  - Near field and grid invariance are a **failed holdout**.
  - Surface cells are *implemented* (no pointwise claim).
  - Spheroids in the Rayleigh regime are **reference-qualified**.
  - Force and torque are **reference-qualified**, except the 120° zero-force test, which failed because of lattice symmetry breaking.
- **Failed cases:**
  - H5 (m = 1.55, x = 2.5) at |m|kd 0.32–0.48.
  - Two invariance groups.
  - Near field in 25 of 70 runs.
  - The C3 symmetry zero-force test.
- **Limitations:**
  - The default 100 MHz formation needs ≈ 213–229 GB; FFT grid memory is 89–96 % of that.
  - The matrix-free direct backend is O(N²), about 60 years per product at that size.
- **Tests:** `volumeIntegral.test.ts` (10), `finiteRegionC4.test.ts` (11).
- **Evidence:** `cc-r2-c3/c3b-volume-integral/`, `cc-r2-c4/holdout/`, `force/`, `scalability/`.
- **Commits:**
  - `b717b21` (C3 solver);
  - `932770a` (C4 backends, stress, card compute);
  - `d748e9e` (candidate-domain terminology).

### 4.3 `constitutiveSnapshot.ts`: xPRIMEray export (X)

- **Contract:** schema `triad.constitutive-region/0.2`. It was 0.1 in C4 and was bumped at the seal because the status value "QUALIFIED" became "CANDIDATE DOMAIN".
  - Canonical JSON plus a SHA-256 snapshot ID.
  - ε recorded only in a ±1 % RF band.
  - `epsAt` returns null outside the band, so no RF value is ever usable as an optical index.
- **Qualification:** implemented. It is validated by FIPS SHA-256 vectors and tamper, refusal and out-of-band tests.
- xPRIMEray itself is **not modified**.
- **Tests:** in `finiteRegionC4.test.ts`.
- **Commit:** `d748e9e`.

## 5. Living Continuum (R3-A)

### 5.1 `thermal.ts`: heat conduction (L-M)

- **Equation:** ρc ∂T/∂t = ∇·(k∇T) + q.
- **Method:** finite volume on voxels; θ-scheme (backward Euler or Crank–Nicolson); Jacobi-PCG; harmonic-mean face conductance; Dirichlet, convective or insulated faces.
- **Inputs:** ρ (kg/m³), c (J/(kg·K)), k (W/(m·K)), h (m), boundary conditions, q (W/m³), dt (s).
- **Outputs:** T (K); a ledger of deposited, stored and boundary energy and closure (J).
- **Assumptions:** stationary; no feedback into ε; no motion, phase change, ionization or plasma.
- **Qualification:** **reference-qualified**. Criteria were declared before running:
  - insulated uniform heating;
  - 1D sinusoid (spatial order 2.00, backward Euler 0.97–0.99, Crank–Nicolson 2.06–2.57);
  - 3D Gaussian;
  - linear and parabolic slab;
  - mixed-boundary closure 1e-13.
- **Tests:** `thermal.test.ts` (9).
- **Evidence:** `cc-r3-a/outputs/r3a.md`.
- **Commit:** `932770a`.

### 5.2 `livingContinuum.ts`: one-way EM → thermal, stage A

- **What it does:** imports q = E0² × absorption density from a mode-B result whose status is CANDIDATE DOMAIN, then runs 48 Crank–Nicolson steps with the declared **synthetic** fixture.
- **Qualification:**
  - total power is **reference-qualified** (inherits Q_abs; the ledger agrees with the EM volume integral to 1e-14);
  - the spatial distribution is a **candidate domain**.
- The TRIAD mode-D reference is never importable.
- **Commit:** `d748e9e`. It moved out of the UI at the seal; the gate and numbers are unchanged (smoke test: 396.6 W imported, as in C4).

## 6. Data, ledgers and registers

| Module | Purpose | Tier |
|---|---|---|
| `domains.ts` | Domains, rides, flagship index, wings, access paths | data |
| `ledger.ts` | Exchange-ledger types: UNAVAILABLE ≠ 0 | implemented |
| `research.ts` | Citation register; status is part of each sentence | data |
| `airframe.ts` | 777-200ER schematic used for clearance only | implemented |
| `phys.ts` | CODATA constants | data |

## 7. Presentation contract (CC-SEAL-R1)

The `presentation/` folder holds `contract.ts`, `registry.ts`, `adapters.ts`, `runner.ts`, `validate.ts` and `index.ts`.
- Version `triad.presentation/1.0.0`.
- Tests: `contract.test.ts` (12).
- Described in `presentation-contract.md`.

## 8. Research domains with no implementation

| Domain | Status | Design |
|---|---|---|
| L-S Parting the Waters (prescribed metrics) | not-implemented | `metric/metric-laboratory-design.md`; `cc-r2-c3/lanes/parting-the-waters-natario.md` |
| L-T The Temporal Crystal | conceptual | `cc-r2-c3/lanes/temporal-crystal.md` |
| Metric Engineering Gap | conceptual | `metric/engineering-gap-instrument.md` |
| Distributed Metric Actuator Hypothesis | conceptual (hypothesis register) | `metric/dmah-register.md` |
| Collision-resolved Molecular Choir | conceptual (blocked on qualified cross-section data) | `cc-r2-c2` ride map |
| R3 stages B–F (coupled material evolution) | not-implemented | `cc-r2-c3/designs/r3-d0-living-continuum.md` |

## 9. Terminology resolved at the seal

| Before | After | Why |
|---|---|---|
| Finite-region status "QUALIFIED" for \|m\|kd ≤ 0.3 | "CANDIDATE DOMAIN" | The domain was chosen post hoc from holdout data. |
| `QUALIFIED_DOMAIN` / `inQualifiedDomain` | `CANDIDATE_DOMAIN` / `inCandidateDomain` | Same reason. |
| Index limitation "global accuracy qualified only for … \|m\|kd ≤ 0.3" | Q_abs holdout-qualified; extinction and interior fields candidate; near and surface fields not qualified | Per observable. |
| Living Continuum gate "only a QUALIFIED snapshot" | "only a mode-B snapshot inside the C4 candidate domain (checked against Mie in the same solve)" | Says what is actually checked. |
| C3 test title "… in the QUALIFIED domain (\|m\| ≤ 1.6, x ≤ 2 …)" | "C3 reference cases … NOT a qualified domain" | A stale C3 claim. |
| Molecular Choir access "not reachable" while a card section bears the name | Separates the effective-element section from the collision-resolved ride | Two different things shared one name. |

No governing equation, numerical method, acceptance criterion or historical verdict was changed.
