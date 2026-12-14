# TRIAD qualification matrix (CC-SEAL-R1)

Rows are observables, not modules. Tier definitions are in `scientific-baseline-inventory.md`. The machine-readable form is the `qualification` field of each experiment in `presentation/registry.ts`; `contract.test.ts` checks that its evidence paths exist and that no post-hoc domain is tiered above `candidate-domain`.

**Legend for "pre-reg?"**
- yes: criteria were committed before the run.
- declared: criteria were written in the test file before the run.
- no: criteria were set after seeing results.

## 1. Vacuum fields and diagnostics (R1)

| # | Observable | Domain of the claim | Reference | Pre-reg? | Tier | Evidence |
|---|---|---|---|---|---|---|
| 1.1 | Hertzian dipole fields | outside R_MIN / halo | closed form (self-consistent identities) | — | internally-consistent | `cc-r2-c1/outputs/closure.md` |
| 1.2 | C3 static / spatio-temporal verdicts | engine fixtures, sampled rings | synthetic samplers | declared | internally-consistent | `cc-r1a/` |
| 1.3 | q-class weights, ring spectra | one ring per run; sampled, not energies | synthetic spectra | declared | internally-consistent | `cc-r1b/` |
| 1.4 | R1B electrical-size sweep | as archived | byte-for-byte reproduction | — | internally-consistent | `cc-r1b/outputs/sweep.md`; `regression/r1b-diff.txt` |
| 1.5 | Schwinger pair-rate readout | constant-field formula on a snapshot | — | — | implemented | `qed.ts` header |

## 2. Constitutive response (R2-A, R2-B)

| # | Observable | Domain | Reference | Pre-reg? | Tier | Evidence |
|---|---|---|---|---|---|---|
| 2.1 | Drude ε, σ, α, δ for a declared state | B1–B14 fixtures | closed forms | yes (D0 values) | reference-qualified | `cc-r2-a/` §5 |
| 2.2 | ν of air (default operating point) | provisional mobility point | one primary source | — | implemented (provisional input) | `cc-r2-b/` §2 |
| 2.3 | Collision averages ⟨ν⟩, ν_DC, σ(ω) | analytic tables | constant-ν / constant-σ identities | declared | internally-consistent; no qualified input data | `cc-r2-b/` |

## 3. Homogeneous media and boundaries (R2-C1, R2-C2)

| # | Observable | Domain | Reference | Pre-reg? | Tier | Evidence |
|---|---|---|---|---|---|---|
| 3.1 | Dipole fields and flux in a homogeneous medium | passive ε, real μ | `fields.ts`, scaling law, FD curl of Ã, closed-form flux | declared | reference-qualified | `cc-r2-c1/` |
| 3.2 | Delivered power in a medium | — | — | — | **not computed** (fixed moments) | `cc-r2-c1/` §4 |
| 3.3 | R, T, A for planar stacks | lossless ambient, passive layers | Fresnel, Brewster, TIR, Fabry–Pérot, absorbing slab, FTIR | declared | reference-qualified | `cc-r2-c2/outputs/planar.md` |
| 3.4 | Dipole over a PEC / dielectric half-space | Gate C2-C fixtures | images; spectral vs direct Sommerfeld | declared | reference-qualified | `cc-r2-c2/outputs/dipole.md` |

## 4. Finite regions (R2-C3, R2-C4)

The CC-R2-C4 holdout was pre-registered in commit `98c31dd` before any holdout run.

| # | Observable | Domain | Reference | Pre-reg? | Tier | Result |
|---|---|---|---|---|---|---|
| 4.1 | Mie Q and fields (mode A) | homogeneous sphere | miepython | yes (C3-A) | reference-qualified | PASS |
| 4.2 | **Q_abs** | \|m\| ≤ 1.6, \|m\|kd ≤ 0.5, ≥ 16 cells | Mie | **yes** | **reference-qualified** | 70/70 |
| 4.3 | Q_ext | C3 domain (\|m\|kd ≤ 0.5) | Mie | yes | **failed-holdout** | 59/70; H5 −2.0 to −4.9 % |
| 4.4 | Q_ext | \|m\|kd ≤ 0.3 | Mie | **no (post hoc)** | candidate-domain | max 0.94 % on the rows that chose it |
| 4.5 | Q_sca | C3 domain | Mie | yes | failed-holdout | 63/70 |
| 4.6 | Q_sca | \|m\|kd ≤ 0.3 | Mie | no | candidate-domain | max 0.94 % |
| 4.7 | Interior RMS local field | C3 domain, ≤ 10 % | Mie | yes | failed-holdout | 65/70 (H5 10.4 %) |
| 4.8 | Interior RMS local field | \|m\|kd ≤ 0.3 | Mie | no | candidate-domain | ≤ 4.5 % |
| 4.9 | Near field pointwise (1.5a, 2a), ≤ 3 % | everywhere tested | Mie | yes | **failed-holdout** | 45/70; still 6.9 % inside \|m\|kd ≤ 0.3 |
| 4.10 | Q_ext invariance to placement and orientation, ≤ 1 % | C3 domain | variants | yes | **failed-holdout** | 8/10; H2 n16 1.25 % (inside \|m\|kd ≤ 0.3), H5 n16 1.41 % |
| 4.11 | Individual surface-cell fields | — | Mie | not a criterion | implemented (no pointwise claim) | worst cell median 16 %, max 84 %; does not converge |
| 4.12 | Spheroid C_ext (Rayleigh) | aspect 2:1 and 1:2, tilted 35°, ≥ 8 thin-axis cells | analytic depolarization | yes | reference-qualified | 15/15 |
| 4.13 | Cylinder, box, shell (mode C) | — | none | — | implemented | — |
| 4.14 | LDR as an improvement over CM-RR | holdout | rule 2 | yes | **failed** (not consistent) | 31/70 better |
| 4.15 | Energy balance, linear residual | every solve | identity | — | internally-consistent | 1e-13 / 1e-10 |
| 4.16 | Stress force vs Mie | spheres | Mie stress | declared | reference-qualified | 0.02–0.7 % |
| 4.17 | Stress force vs coupled-dipole force formula | spheres | Hoekstra et al. 2001 | declared | reference-qualified | ≈ 6e-11 |
| 4.18 | Zero net force, mirror and 90° configurations | — | symmetry | declared | reference-qualified | 6.9e-14, 5.8e-13 |
| 4.19 | **Zero net force, 120° (C3) configuration** | cubic lattice | symmetry | declared | **failed** | 4.9e-3 of scale (lattice breaks C3) |
| 4.20 | Rayleigh gradient force | D/a ≥ 2 | point-dipole law | declared | reference-qualified only where the reference is valid | 6.1 / 2.2 / 0.5 % at D/a = 0.5 / 1 / 2 |
| 4.21 | CP torque | absorbing sphere | −C_abs I/ω | declared | reference-qualified | 2.7e-4, 2.1e-3 |
| 4.22 | Standing-wave force | — | — | — | **not run** (no superposed incident type) | — |
| 4.23 | Force on sources; system momentum | — | — | — | **not computed** | — |
| 4.24 | TRIAD reduced reference (mode D), any observable | 3 MHz, prescribed ε | none | — | implemented ("NO INDEPENDENT REFERENCE") | — |
| 4.25 | Default formation, 100 MHz | — | — | — | **refused** (≈ 225 GB) | — |

## 5. Living Continuum (R3-A)

| # | Observable | Domain | Reference | Pre-reg? | Tier | Result |
|---|---|---|---|---|---|---|
| 5.1 | Heat conduction: solution and order | insulated, Dirichlet, convective; BE and CN | analytic | declared | reference-qualified | all PASS |
| 5.2 | Energy ledger closure | mixed boundary conditions | identity | declared | internally-consistent | 1e-13 relative |
| 5.3 | Imported total power | mode-B candidate snapshot | EM volume integral | — | reference-qualified (inherits 4.2) | 1e-14 |
| 5.4 | Temperature distribution | — | — | — | candidate-domain (inherits 4.8, 4.11) | — |
| 5.5 | Thermal material properties | — | — | — | **synthetic fixture** (no catalogued material) | — |

## 6. Export and presentation

| # | Observable | Tier |
|---|---|---|
| 6.1 | Snapshot integrity (SHA-256, canonical JSON, validation) | implemented; tested |
| 6.2 | Presentation contract: registry integrity, typed results, refusals, cancellation, stale keys | implemented; tested (12) |

## 7. Not implemented or conceptual

Each of these has no qualification of any kind:
- L-S prescribed metrics;
- L-T temporal crystal;
- Metric Engineering Gap;
- the Distributed Metric Actuator Hypothesis;
- R3 stages B–F;
- R4–R8.
