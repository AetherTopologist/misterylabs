# TRIAD master roadmap (CC-SEAL-R1)

**About the designations**
- **R1–R3** follow the existing checkpoint identifiers (CC-R1A/B, CC-R2-A…C4, CC-R3-A).
- **R4–R8 are proposed research designations** introduced here. No earlier document assigns these numbers.
- Earlier documents used "R3 stages A–F" for the Living Continuum (`cc-r2-c3/designs/r3-d0-living-continuum.md`). Those stages B–F are mapped to R3 (heat) and R4 (motion and ionization) below.

**Two lanes advance independently**
- The **material lane** (R1 → R5).
- The **metric lane** (R6 → R8).

They meet only in the Engineering Gap comparison (R7/R8), and only as a comparison of stress-energy. Neither lane's output is an input to the other's physics.

```
MATERIAL LANE                                          METRIC LANE
R1 EM organization ─► R2 constitutive & finite region ─► R3 Living Continuum ─► R4 coupled material evolution
                                    │                                                   │
                                    └────────► R5 optical continuum / xPRIMEray          │
R6 prescribed metric lab ─► R7 inverse metric engineering ─► R8 Hard Problem of Wormholes │
                                        ▲                                                 │
                                        └──── Engineering Gap (G-1…G-4): compares T^μν ◄──┘
```

## Lanes and gates

| ID | Name | Status at seal | Next gate (must pass before dependants advance) | Depends on |
|---|---|---|---|---|
| **R1** | Electromagnetic organization: sources, phases, vacuum fields, C3 symmetry, harmonics | implemented; internally-consistent | — (sealed) | — |
| **R2** | Constitutive and finite-region response: Medium Gate, collisions, immersed, boundaries, Mie, DDA, force | reference-qualified per observable (see matrix). Finite-region Q_ext and interior fields are only a **candidate domain**; near field and invariance **failed**; Q_abs qualified. | **R2-C5:** a fresh pre-registered holdout for the \|m\|kd ≤ 0.3 candidate domain; surface-aware discretization; a lattice-symmetry bound for C3 studies; a superposed incident type (standing wave) | R1 |
| **R3** | Living Continuum: heat conduction (stage A); then temperature-dependent properties and stage B | stage A: solver reference-qualified; coupling inherits R2 tiers | **R3-B:** temperature-dependent ρ, c and k from **qualified data** (no invented values); thermal in a worker; *still no T → ε feedback* until a qualified ε(T) exists | R2 (Q_abs gate holds; the distribution gate waits on R2-C5) |
| **R4** | Coupled material evolution: ionization, plasma, motion, mechanics, T → ε feedback | not implemented | R4-0 design; requires qualified collision and rate data (R2-B found none redistributable) and a solved electron energy distribution | R3-B, R2-B data |
| **R5** | Optical continuum and xPRIMEray interoperability | export contract implemented (`triad.constitutive-region/0.2`); no optical data | R5-0: an optical ε source with provenance. RF ε is never reused as optical (`epsAt` returns null outside the band). | R2, R4 (for an evolving ε) |
| **R6** | Prescribed metric laboratory (Parting the Waters) | design (`metric/metric-laboratory-design.md`) | **R6-A:** Minkowski, Schwarzschild, Painlevé–Gullstrand analytic benchmarks (pre-registered) → R6-B warp families → R6-C wormhole and geodesics → R6-D warpax cross-validation | none (independent of R1–R5) |
| **R7** | Inverse metric engineering: required T^μν, energy conditions, realizability | design (`metric/hard-problem-of-wormholes.md` §3) | R7-I after R6-B: required T^μν with observer-optimized energy conditions | R6 |
| **R8** | The Hard Problem of Wormholes: forward vs inverse comparison (Engineering Gap) | design; scales computed (`metric/outputs/gap-scales.md`) | G-1: EM-only comparison labelled INCOMPLETE SOURCE; G-2 needs R4 mechanics plus declared supports | R7, R2 (EM T^μν), R4 (complete source) |
| L-T | Temporal Crystal (independent wing) | conceptual | a comparative oscillator taxonomy design | none |
| P | Presentation (Grok) | contract 1.0 in place | additive 1.x per checkpoint; contract tests green | every lane, read-only |

## Rules that govern advancement

1. **Pre-registration.** Every new qualification states its cases and tolerances in a committed file before its first run.
2. **Failed gate means stop.** No dependent physics advances on a failed or candidate-only gate for the observable it depends on. Example: R3 spatial distributions stay candidate-tier until R2-C5 passes.
3. **Post-hoc domains** are `candidate-domain` until a fresh holdout passes.
4. **No invented data.** Material properties, rate coefficients and optical constants come with provenance. Synthetic fixtures are labelled synthetic.
5. **Lanes do not feed each other.** The metric lane never takes TRIAD fields as a source of geometry. The material lane never takes a metric as a material input. The Engineering Gap compares them; it does not couple them.
6. **The default engine stays unchanged** (`engine.ts`, `fields.ts`) unless a checkpoint explicitly targets it, with a before/after study.
7. **Presentation never upgrades a tier.**

## Remaining blockers (carried into the next checkpoints)

| Blocker | Blocks | Resolution path |
|---|---|---|
| Finite-region near-field and surface-cell accuracy | R2 local claims, R3 distributions, Molecular Choir per-cell claims | surface-aware discretization (filtered coupled dipoles, surface corrections); fresh holdout |
| Lattice C3 symmetry breaking (≈ 5e-3) | any voxel-based TRIAD C3 interpretation | lattice-orientation study; a bound vs resolution |
| Default 100 MHz formation infeasible (≈ 213–229 GB) | finite-region physics at the operating point | native/GPU or distributed FFT; FMM; out of browser scope |
| No redistributable qualified collision data | R4 ionization and plasma | user-supplied data with licences; solved electron energy distribution |
| No qualified temperature-dependent material data | R3-B | data with provenance |
| No optical ε with provenance | R5 | data with provenance |
| No source-to-metric mechanism | H-DMA-5, R8 support verdicts | none within established physics; modified-physics hypotheses must meet DMAH §3 |
| Standing-wave / superposed incident type missing | force qualification completeness | add an incident type in R2-C5 |
