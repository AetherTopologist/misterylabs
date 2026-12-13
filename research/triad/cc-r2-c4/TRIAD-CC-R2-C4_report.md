# TRIAD CC-R2-C4 / CC-R3-A — Convergence, Visualization and the First Living Continuum

Branch `ccr-34f5446e-480y3b-r2c4`, created from `ccr-34f5446e-480y3b-r2c3` at `b40e00a`. `main` is unchanged (`952b14e`). Nothing was merged or deployed, and no PR was opened.

**Commits**

| Commit | Contents |
|---|---|
| `98c31dd` | Holdout pre-registration, committed and pushed **before any holdout case was run** |
| `932770a` | Implementation: Finite Region Bureau card and worker, LDR and matrix-free direct backends, stress force and torque, thermal solver, snapshot export |
| `ae4a419` | Implementation: experiment index, Living Continuum section, label fixes |
| next commit | Evidence: this folder, `cc-r3-a/`, README, manifest |

## Headline

1. **The pre-registered holdout FAILED.** The C3 qualified domain (abs m ≤ 1.6, abs(m)kd ≤ 0.5, ≥ 16 cells) did not survive cases that were not used for tuning.
   - Cross sections fail for H5 (m = 1.55, x = 2.5): −3.5 to −4.9 % at 16 cells, −2.0 to −2.5 % at 24 cells.
   - Two invariance groups exceed 1 %.
   - The 3 % pointwise near-field criterion fails in 25 of 70 in-domain runs.
2. **I narrowed the qualified label to abs(m)kd ≤ 0.3 after seeing the results.** This was post hoc, and it is disclosed in the UI, the code, `holdout/outputs/posthoc.md` and here.
   - Inside the narrower label: max ΔQ_ext 0.94 %, interior RMS ≤ 4.5 %.
   - The near field still misses 3 % (6.9 %), and one invariance group (H2, 16 cells, 1.25 %) still exceeds 1 %.
   - The narrowed label is **not** holdout-validated. The domain was narrowed, never widened.
3. **LDR is not a consistent improvement.** It reduces abs ΔQ_ext in only 31 of 70 runs (44 %), although it lowers the worst cases. CM + radiation reaction stays the default.
4. **The "30 % worst surface cell" is a property of the discretization, not a bug.**
   - The worst cell is a staircase-corner surface cell in 100 % of runs.
   - Its error does not fall with resolution (ε = 4 static sphere: 27 % at 8 cells, 42 % at 32 cells), while bulk RMS falls from 5.8 % to 2.3 %.
5. **The Finite Region Bureau card is built and off by default.**
   - Modes A–D, a 3D view, orthogonal slices with shared scales, difference views, ledgers, qualification and feasibility.
   - Solves run in a worker with progress, cancel and stale-result protection.
   - The Molecular Choir section shows per-cell local and inter-cell fields.
6. **Force and torque on finite-region solutions are qualified against independent references.** The exception is the 120° (C3) zero-force test: **the cubic voxel lattice itself breaks C3 symmetry at about 5e-3 of the force scale.** That bound applies to every voxel-based TRIAD C3 study.
7. **CC-R3-A thermal qualification passes on every pre-declared criterion.** The one-way EM → thermal stage A runs only on a QUALIFIED snapshot. That means the TRIAD mode-D reduced reference (NO INDEPENDENT REFERENCE) **cannot** be thermally coupled, and the UI refuses it.
8. **The 210–230 GB figure is reconciled** (89–96 % of it is the padded FFT grid). A matrix-free direct backend is implemented and agrees with FFT to 1e-12, but it trades memory for an O(N²) cost: about 60 years per product at the default formation. Web Workers keep the page responsive; they do not change scaling.

## §1 Branch and preservation

- Parent verified at `b40e00a`.
- `git diff 8820c3f -- sim/fields.ts sim/engine.ts` is empty, so the default engine is unchanged.
- Historical evidence (`cc-r0` … `cc-r2-c3`) was not touched. The manifest verifies the old entries byte-for-byte; only new files were added.

## §2 Holdout: C3 follow-up

**Disclosure carried forward from C3.** The C3-B tolerance was set after trial runs. C4 therefore pre-registered a new matrix and criteria (`holdout/PREREGISTRATION.md`, commit `98c31dd`) before running anything.

**Matrix**
- Spheres:

  | Case | m | x |
  |---|---|---|
  | H1 | 1.2 | 1.5 |
  | H2 | 1.45 − 0.05j | 0.8 |
  | H3 | 1.6 − 0.3j | 1.2 (out of domain, probe) |
  | H4 | 1.1 − 0.02j | 3 |
  | H5 | 1.55 | 2.5 |
  | H6 | 1.3 − 0.15j | 0.3 |

  - Resolutions: 12 (base only), 16 and 24 cells.
  - Seven variants: incidence direction, polarization (linear, y, circular), grid offset (half cell, irrational) and oblique incidence.
- Spheroids S1–S4: aspect ratios 1:1:2 and 2:2:1, tilted 35°, at 16, 24 and 32 cells.
- Both CM-RR and LDR.
- Outputs: `holdout/outputs/holdout.md` and `holdout.json`. Run time 401 s.

**Results (CM-RR, in domain, ≥ 16 cells)**

| Criterion | Pass | Failures |
|---|---|---|
| Q_ext within 2 % | 59/70 | all H5 |
| Q_abs within 2 % | 70/70 | — |
| Q_sca within 3 % | 63/70 | H5, 16 cells |
| interior RMS local field ≤ 10 % | 65/70 | H5, 16 cells (10.4 %) |
| near field (r = 1.5a, 2a) pointwise ≤ 3 % | 45/70 | H5 up to 58 %; others up to 7.7 % |
| Q_ext invariance over variants ≤ 1 % | 8/10 groups | H2 n16 1.25 %, H5 n16 1.41 % |
| spheroid C_ext ≤ 3 % (judged) | 15/15 | — |

**Global vs local accuracy.** Global and local accuracy are different claims, and a 2 % cross-section error does not establish 2 % local accuracy.
- Cross sections integrate the field over the whole region.
- The local field at a surface cell can be wrong by tens of per cent while Q_ext is right to below 1 %.
- The near field at 1.5a sits closer to the staircase than the far field and inherits its error.

The card therefore states:
- the global claim (cross sections, interior RMS);
- that near fields and individual surface cells are **not** qualified;
- that grid placement and orientation can move Q_ext by up to 1.4 % at 16 cells.

**The worst surface cell** (`holdout/outputs/surface.md`, `holdout.md §3`)
- In all 90 runs the worst cell is a surface cell. Median 15.9 %, max 84 %. Surface RMS is a median 7.3 × the bulk RMS.
- On the C3 case (static sphere, ε = 4, exact uniform interior field):

  | Cells across | Bulk RMS | Surface RMS | Worst cell |
  |---|---|---|---|
  | 8 | 5.8 % | 17.7 % | 27 % |
  | 32 | 2.3 % | about 19 % | 42 % |

  The worst cell always has three missing face neighbours (a staircase corner).
- Refinement makes the staircase finer, but there are always corner cells. Their point-collocated cubic self term sees a local geometry unlike the smooth surface.
- LDR cannot fix this: its corrections scale as (kd)² and vanish in the static case. Across the holdout it lowers the worst-cell error in only 25 of 90 variants.
- A real fix needs surface-aware corrections: filtered coupled dipoles, surface-cell polarizability corrections, or conformal/weighted boundary cells. These are listed as the next checkpoint.

**Stale claim corrected.** The C3 header comment in `volumeIntegral.test.ts` claimed "abs m ≤ 2, x ≤ 2". It now carries a C4 note pointing to the actual qualified domain.

## §3 Alternative polarizabilities and discretization error

- **LDR** (Draine & Goodman 1993) is implemented: SI units, e^{+jωt}, b1–b3 and S = Σ(â_j ê_j)².
  - Unit test: LDR reduces to CM-RR as kd → 0.
- **Outcome:** LDR reduces abs ΔQ_ext in 31/70 sphere runs and abs ΔC_ext in 6/21 spheroid runs.
  - It lowers the maxima: Q_ext 4.88 → 1.68 %; interior RMS 10.4 → 8.4 %.
  - It is **not consistent**: it helps the larger-abs(m)kd cases and slightly hurts many small ones.
  - CM-RR stays the baseline and default. LDR is selectable in the card and is labelled as an alternative.
- **Discretization:**
  - Thin and short axes: spheroids pass at ≥ 8 thin-axis cells.
  - Oblique boundaries: the S4 tilted spheroid gives −1.58 % at 16 and 24 cells, −0.84 % at 32.
  - Grid offset: invariance groups are within 1.4 % at 16 cells and ≤ 1 % at 24.
  - The staircase dominates local error everywhere.

## §4 Scalability (`scalability/outputs/scaling.md`)

**Measured** (Node, single thread):

| Cells across | N | M | FFT per product | Direct per product |
|---|---|---|---|---|
| 8 | 280 | 4096 | 2.3 ms | 44 ms |
| 16 | 2176 | 32768 | 13.3 ms | 2.74 s (206× slower) |
| 32 | 17256 | 262144 | 148 ms | — |

Constants: about 564 ns per padded FFT point and about 579 ns per dipole pair.

**210–230 GB reconciled.** Default formation: 96 m sphere at 100 MHz, cell = λ_material/10.

| Allocation | Memory |
|---|---|
| Six stored Green-tensor spectra | 96 GB |
| Polarization arrays P | 48 GB |
| Field arrays E | 48 GB |
| Solver vectors | 7.7–26 GB |
| **Total** | **213 / 229 GB** |

- 89–96 % of the total is the padded FFT grid. M = 1024³ because 2n = 960 rounds up to a power of two.
- Runtime is dominated by the FFTs: about 9–10 min per product at the default formation, times hundreds of iterations.

**Feasibility table.** It keeps memory and runtime separate, with a status for each approach: dense, matrix-free direct, FFT, non-power-of-two FFT, symmetry and single precision, FMM, adaptive, preconditioning, Web Worker, native/GPU.
- The best constant-factor FFT savings (about 25 GB) are still above the 2 GB browser budget.
- **Implemented:**
  - matrix-free direct backend (`backend: "direct"`); O(N) memory, O(N²) time; matches FFT to 1e-12 (unit test);
  - the worker (responsiveness only).
- No approach brings the 100 MHz default formation into the browser. It stays refused.

## §5 The Finite Region Bureau card

Field Bureau → "The Finite Region". Off by default (`settings.finiteRegion = false`, verified in the browser).

**Modes**

| Mode | What it shows |
|---|---|
| A | Analytical Mie |
| B | Numerical sphere vs Mie, compared at identical points |
| C | Prescribed geometries: spheroids, shell, cube, two spheres |
| D | Reduced-electrical-size TRIAD reference, 3 MHz |

At 100 MHz mode D is refused with the feasibility row (225 GB).

**Shows**
- A rotatable 3D view: cells (surface cells bright), TRIAD sources as triangles, and colour by abs p, phase, absorption or temperature.
- Orthogonal lattice-aligned slices on shared scales: total, incident, scattered, and phase with an unreliable-amplitude mask. Mode B adds DDA vs Mie difference views.
- Energy-flux arrows drawn outside the material only.
- An energy ledger in which each line states how it was obtained (computed, independent or residual), the true linear residual, and the qualification block.
- A feasibility table: the λ/10 rule shown separately from the cells actually used.

**Responsiveness**
- Solves run in a module worker with throttled progress.
- Cancel terminates the worker; no partial solution is shown.
- A job-id plus settings hash marks old results STALE.
- Nothing is solved per frame.
- Measured rAF rate (headless): about 17–18 Hz with the card off, idle, during a 24-cell worker solve (8.4 s), and during the carrier animation. The solve does not stall the page.

**Refused:** active material, Re ε ≤ 0, N > 12 000, abs(m)kd > 1, a source within 2d of the region, mode D above 10 MHz.

Captures are in `captures/` (11 PNG with matching text dumps, plus `browser-check.txt`). Mobile (iPhone 13) has no horizontal overflow and no page errors.

## §6 The Molecular Choir

A section of the Finite Region card. Clicking a cell shows, per component, with magnitude and phase:
- incident field;
- field from all other cells;
- local (exciting) field;
- macroscopic cell field;
- induced dipole;
- abs(others)/abs(incident) at that cell and averaged over all cells;
- local absorption density.

Every cell is labelled **an effective discretized material element, not a molecule, atom or nucleus**.

In mode D, a phase-ordering table runs a separate solve for each ordering:

| Ordering | Absorbed power | Phase spread |
|---|---|---|
| reversed | 1.068e-4 W | 0.625 rad |
| in-phase | 1.693e-4 W | 0.194 rad |
| engine | 1.072e-4 W | 0.585 rad |

The card states that changing the ordering changes the linear response of a stationary material and implies no transport, spontaneous temporal order or spacetime coupling. The carrier slow motion is labelled as phase, not movement.

## §7 Force and torque (`force/outputs/force.md`)

The vacuum-exterior Maxwell stress is integrated on a sphere around the region. The surface is refused if it cuts the region (clearance < d) or encloses a source.

| Benchmark | Reference | Result |
|---|---|---|
| Radiation-pressure force, spheres | Mie | 0.02–0.7 %, tracking ΔQ_ext; independent of surface radius |
| Same, method check | Independent coupled-dipole force formula (Hoekstra et al. 2001) | about 6e-11 at adequate quadrature; 3e-6 at 12 × 24 nodes |
| Zero force, mirror and C4 (90°) configurations | 0 | 6.9e-14 and 5.8e-13 of scale: **PASS** |
| Zero force, C3 (120°) configuration | 0 | 4.9e-3 of scale: **FAIL**, attributed to lattice C3 breaking (the dipole formula agrees) |
| Rayleigh gradient force near a point source, D/a = 0.5, 1, 2 | Point-dipole force law | 6.1 / 2.2 / 0.5 %, the same at 8 and 12 cells. This is the limit of the reference model (∝ (a/D)²), not resolution |
| Torque, circular polarization | −C_abs I/ω | 2.7e-4 and 2.1e-3 (matches ΔQ_abs); linear polarization about 1e-28 |
| Standing wave | — | **not run**: no superposed incident type exists yet |

**TRIAD reduced reference** (3 MHz oblate ellipsoid): the force on the **material** is 7.68e-13 N, the same for surfaces of radius 18, 24 and 30 m. A 50.4 m surface is refused because it encloses a source.
- The force on the sources and the system total are NOT computed.
- No body-force distribution is inferred. The momentum-ledger limitations of C3 stand.

## §8 CC-R3-A: The Living Continuum, stage A (`../cc-r3-a/outputs/r3a.md`)

**Model.** ρc ∂T/∂t = ∇·(k∇T) + q in stationary voxels, finite-volume θ-scheme with Jacobi-PCG.
- Boundary conditions: Dirichlet, convective, insulated.
- The ledger is exactly discrete.
- Acceptance criteria were declared in `thermal.test.ts` before running.
- Fixtures are declared synthetic (ρ = c = 1000; k = 1 or 0.5). They are not catalogued materials.

**Benchmarks: all PASS**

| Benchmark | Result |
|---|---|
| Insulated uniform heating | error 3e-13 / 1.6e-12 |
| 1D sinusoid, spatial order | 1.99–2.00 |
| Backward Euler order | 0.97–0.99 |
| Crank–Nicolson order | 2.06–2.57 |
| 3D Gaussian, σ0/h = 2 / 3 / 4 | 1.2e-2 / 5.1e-3 / 2.9e-3 |
| Linear slab | 1.4e-14 K |
| Parabola order | 2.00 |
| Mixed-boundary energy closure | 4e-14 / 1.2e-13 relative |

**Coupling (one-way, after qualification).**
- Snapshot: QUALIFIED mode-B sphere, a = 1 m, 47.7 MHz, N = 2176, E0 = 1 kV/m.
- Imported 396.6 W; the EM ledger agrees to 1e-14.
- At 24 h: max ΔT 9.94 K, mean 5.55 K. Deposited 3.43e7 J, stored 2.33e7 J, boundary 1.10e7 J, closure −9.6e-5 J.
- These three energies are reported separately.

**Excluded:** T → ε feedback, motion, ionization and plasma.

**UI.** The Living Continuum section in the card runs 48 Crank–Nicolson steps on the page thread (about 0.94 s, measured) and refuses non-QUALIFIED snapshots.

## §9 Navigation

`FLAGSHIP_INDEX` in `domains.ts` drives the experiment index in the Field Bureau (`ride-map.md`, capture 10).
- Eight stages, each with domain, experiment, status, inputs, outputs and limitations. "Open" buttons reach the four existing cards.
- Parting the Waters and The Temporal Crystal are listed separately as NOT IMPLEMENTED independent wings, with the statement that moving between stages implies no causation.
- All previous access paths still work (verified in the browser).

## §10 xPRIMEray export

`constitutiveSnapshot.ts`, schema `triad.constitutive-region/0.1`, read-only.
- The snapshot ID is the SHA-256 of canonical JSON (pure TS, checked against the FIPS vectors).
- `validateSnapshot` catches tampering, refused results and schema drift.
- `epsAt` returns null outside the ±1 % RF band, so **no RF value can be queried as an optical property**.
- A geometric-optics validity flag is included.
- xPRIMEray was not modified.

## Explicit disagreements with ChatGPT (the brief's author)

1. **The C3 qualified domain was not robust.** C3 was conditionally accepted, but the holdout shows the abs(m)kd ≤ 0.5 domain fails at m = 1.55, x = 2.5. The honest response was to narrow the label post hoc and say so, not to keep it.
2. **"A 2 % cross-section error does not establish 2 % local accuracy": agreed, and it is worse than the brief implies.** Pointwise near fields fail 3 % widely, and the worst surface cell does not converge with refinement. No pointwise local-field claim should be made for this discretization.
3. **LDR is not the fix.** The brief framed alternative polarizabilities as a likely improvement. The holdout shows they help selected cases only, and they cannot touch the static staircase error.
4. **The C3 (120°) symmetry test is unreliable on a cubic lattice.** Any TRIAD claim about C3 breaking from a voxel solve must first subtract or bound the lattice's own C3 breaking (about 5e-3 here). The brief's "symmetric zero-force" benchmark passes only for symmetries the lattice shares.
5. **Thermal coupling of the TRIAD reference is not available in this checkpoint.** The brief asks for EM absorption from a qualified snapshot. Mode D has no independent reference, so it is never QUALIFIED and the Living Continuum refuses it. That is by design, not a gap to be filled by relabelling.
6. **Scaling is not a worker problem.** As the brief anticipates, but stated plainly: no approach evaluated here brings the default formation inside a browser budget. The default operating point stays refused.

## Limitations

- The narrowed domain (abs(m)kd ≤ 0.3) is not holdout-validated, and inside it one invariance group exceeds 1 % (H2, 16 cells, 1.25 %).
- Near fields and surface cells are not qualified.
- No standing-wave or superposed incident force benchmark.
- The gradient-force reference is a point-dipole model.
- Force on sources and system momentum are not computed.
- The thermal stage-A solve runs on the page thread (about 0.9 s at N = 2176), not in the worker.
- Thermal fixtures are synthetic.
- Captures come from headless SwiftShader. The rAF rates are relative, not device frame rates.

## Regressions (`regression/SUMMARY.md`)

| Check | Result |
|---|---|
| Full suite | 524 passed, 2 pre-existing mask-geometry failures outside TRIAD |
| TRIAD tests | 259/259 |
| tsc | 24 lines (baseline), the only TRIAD line pre-existing |
| eslint | 38 / TRIAD 7 (baseline) |
| Build | OK |
| R1B sweep | identical apart from timing |
| Default engine | `fields.ts` and `engine.ts` unchanged since `8820c3f` |

## Recommended next checkpoint (CC-R2-C5)

1. A **fresh** pre-registered holdout for the narrowed abs(m)kd ≤ 0.3 label, with new m and x values.
2. Surface-aware discretization: filtered coupled dipoles or surface-cell corrections, judged on near-field and surface RMS.
3. A lattice-symmetry study: bound the C3 breaking vs resolution and orientation before any TRIAD C3 interpretation.
4. A superposed incident type (standing wave) and the corresponding force benchmark.
5. Move the thermal stage to the worker. Then R3 stage B (still without T → ε feedback until a temperature-dependent material model is qualified from data).
