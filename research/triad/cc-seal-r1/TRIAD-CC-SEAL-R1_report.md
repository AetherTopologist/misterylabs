# TRIAD CC-SEAL-R1: scientific baseline freeze, Grok experience handoff, metric engineering design

**Branch:** `ccr-34f5446e-480y3b-seal-r1`, created from the C4 evidence tip `798b10a`. No C5 or R3-B checkpoint exists.

**Main:** `origin/main` moved during the checkpoint, from `952b14e` to `a2ee09b` (PR #55, PRIME). That change touches no TRIAD file, no `research/triad` file and no `scripts` file. The seal branch is **not** rebased onto it, so nothing was merged, deployed or changed on main, and no PR was opened.

**Commits**

| Commit | Contents |
|---|---|
| `d748e9e` | Implementation: presentation contract, terminology, `livingContinuum.ts` |
| next commit | Evidence: this folder, archive README and manifest |

## 1. Baseline verification (§1)

- **Remote branches.** All TRIAD review branches are present: `ccr-34f5446e-480y3b`, `-r1b`, `-r2a`, `-r2b`, `-r2c1`, `-r2c2`, `-r2c3` and `-r2c4`.
- **Ancestry.** C3 is an ancestor of C4. Main and C4 share merge base `6c4909d` (PR #51).
- **Working tree.** Clean at branch creation.
- **Archive integrity.** `research/triad/MANIFEST.sha256` verified 260/260 files before any change. After the seal, every historical file still verifies. The only changed archive file is `README.md` (the archive index, updated as required), and the manifest is regenerated to include the new folder.

## 2. Scientific baseline seal (§2)

| Document | Contents |
|---|---|
| `scientific-baseline-inventory.md` | Every solver, diagnostic, experiment, data contract and research domain, with governing equations, inputs and outputs with units, assumptions, method, references, tier by observable, failed cases, limitations, dependencies, tests, evidence, source files and commits. |
| `qualification-matrix.md` | Every observable, each with domain, reference, whether criteria were pre-registered, tier and result. Failed gates are listed, not hidden. |

**Terminology resolved.** These are labels only; no equation, method, criterion or historical verdict changed.

- The finite-region status for the post-hoc |m|kd ≤ 0.3 domain is now **"CANDIDATE DOMAIN"**, no longer "QUALIFIED". The code identifiers are renamed to match (`CANDIDATE_DOMAIN`, `inCandidateDomain`).
- **Q_abs** is stated as the one holdout-qualified finite-region observable (70/70).
- The constitutive snapshot schema goes from 0.1 to **0.2**, because the recorded status value changed.
- The stale C3 test title and the experiment-index limitation are corrected.
- The Molecular Choir access text now separates two things:
  - the effective-element cell inspector in the Finite Region card (C4);
  - the collision-resolved ride, which is still future conceptual.
- The Living Continuum physics (thermal grid set-up, EM power check) moved from `FiniteRegionCard.tsx` into `sim/livingContinuum.ts`.
  - The card and the contract now share one implementation.
  - The duplicate Z0 constants in the UI are gone.
  - The browser smoke test reproduces 396.6 W imported, as in C4.

**Post-hoc claims stay post hoc.** The contract test fails if:
- any observable whose domain is labelled post hoc is tiered above `candidate-domain`; or
- any experiment with failed gates is tiered `reference-qualified`.

## 3. Presentation contract (§3)

**Version:** `triad.presentation/1.0.0` (`src/instruments/triad/presentation/`). Documented in `presentation-contract.md`.

**What it exposes**
- A registry of 10 experiments.
- Typed parameters with units and ranges, presets, and outputs with units.
- Visualization-ready `FieldSample`s with shared scale groups and masks, and `PointSet`s.
- Qualification per observable, plus failed gates and evidence paths.
- Provenance, progress and cancellation.
- Refusal codes and reasons.
- A snapshot ID.
- Stale-result keys.

**Separation from the solvers**
- Solver internals stay behind adapters, which re-express results and compute no physics.
- The existing Bureau cards are preserved as the advanced Bureau level.

**Tests and examples**
- 12 contract tests.
- 8 example payloads plus `registry.json` under `contract/examples/`, all validated.

**Runnable now:**
- `finite-region` (modes A–C), `molecular-choir` and `living-continuum-a` run asynchronously in a Worker.
- `boundary` runs synchronously.

**Bureau-only, until adapters exist:** `vacuum-field-survey`, `immersed-field`, `medium-gate` and mode D. These read the live engine.

## 4. Ownership and boundaries (§4)

`ownership-map.md` defines five classes:

| Class | Contents |
|---|---|
| A | Protected solvers (38 files) |
| B | Protected tests (22) and append-only evidence |
| C | Presentation interfaces (6) |
| D | Components Grok may freely redesign, including the new `experience/` folder |
| E | Coordinated files: the Bureau cards and the capture-script selectors |

- `SEAL-MANIFEST.json` records SHA-256 hashes for A, B, C and E and a tree hash per evidence folder.
- `scripts/seal-manifest.ts --verify` detects any change.
- The rules for extending the contract are spelled out: additive within 1.x; a breaking change needs 2.0; tiers are data that only new evidence can raise.

## 5–9. Metric-engineering lane (design only)

| Document | Contents |
|---|---|
| `metric/dmah-register.md` | The Distributed Metric Actuator Hypothesis, split into H-DMA-0…8. The source account is not reviewed and not assumed. Fusion is not assumed. H-DMA-5 (source → metric) is the keystone and has **no demonstrated mechanism**. Field-line appearance, coherence, optical distortion and plasma redistribution are excluded as evidence of curvature. Rules are set for any modified-physics variant. |
| `metric/hard-problem-of-wormholes.md` | Warp geometries (trivial topology, shift-driven) are separated from traversable wormholes (throat, flare-out, NEC violation, topology change). It defines the forward and inverse paths and compares them on stress-energy, and states that an inverse Einstein calculation does not show buildability. |
| `metric/metric-laboratory-design.md` | Conventions, units and a coordinate / observer / invariant table. Specifications for Minkowski, Schwarzschild (plus Painlevé–Gullstrand as the shift test), Alcubierre, Natário and Ellis–Bronnikov, with closed-form benchmarks and the diagnostics listed in §7. A software contract, refusals and phasing R6-A…E. A cross-validation review of warpax, Warp Factory and SymPy. **No numerical-relativity engine added.** |
| `metric/pressure-differential.md` | The analogies translated into eight distinct quantities. **No friction coefficient.** Nose-to-tail differentials are defined for Alcubierre (Δθ ≠ 0) and Natário (θ ≡ 0; shear differential). The ship's proper acceleration is zero in both. Four directions stay independent: orbit sense, phase winding, shift direction and transport direction. |
| `metric/engineering-gap-instrument.md` | Inputs, a completeness rule (EM-only is labelled INCOMPLETE SOURCE), outputs, verdicts and phasing G-0…G-4. Conventional GR first. |
| `metric/scripts/gap-scales.ts` → `metric/outputs/gap-scales.md` | **Reproducible scales**, at v_s = 0.01c, R = 50 m, σ = 1 m⁻¹. |
| `metric/references.md` | Metadata checked against Crossref and PyPI; one reference is flagged as unverified. |

The gap-scale numbers:

| Quantity | Value |
|---|---|
| Required Alcubierre energy density | ≈ −3.0e37 J/m³ |
| Classical EM at the Schwinger limit | ≈ +7.7e24 J/m³ |
| EM at 1 MV/m | ≈ +4.4 J/m³ |
| Magnitude gap | 12.6 orders at the Schwinger limit; 36.8 orders at 1 MV/m |
| Sign | **wrong**: classical EM satisfies the dominant energy condition |

## 10. Grok experience handoff (§10)

`grok-handoff.md` provides:
- seven ground rules;
- four levels (Visitor, Explorer, Engineer, Bureau);
- nine perspectives with their status;
- a route map and a 9-scene Visitor journey;
- a component map;
- visual requirements: a tier colour scheme in which candidate is never green, units, shared scales, a phase mask, "not molecules / not air flow / not spacetime", and no shared animation timeline between the EM and metric scenes;
- performance and mobile budgets;
- a process for requesting changes.

All supporting rides and the Temporal Crystal wing are kept.

## 11. Roadmap (§11)

`master-roadmap.md` defines:
- R1–R3, from existing identifiers;
- R4–R8, as **proposed designations**;
- the material and metric lanes, which are independent and meet only in a stress-energy comparison;
- the gates for each lane, seven advancement rules and the blocker table.

## 12. Seal acceptance

All checks are at baseline; details are in `regression/SUMMARY.md`.

| Check | Result |
|---|---|
| Full suite | 536 passed; 2 pre-existing, disclosed mask-geometry failures |
| TRIAD tests | 271/271 |
| tsc | 24 lines, identical to C4 |
| eslint | 38 / TRIAD 7 |
| Build | OK |
| R1B reproduction | empty diff |
| Default engine | unchanged since `8820c3f` |
| Seal manifest | verified |

## Explicit disagreements with ChatGPT (the brief's author)

1. **Naming R8 "The Hard Problem of Wormholes" for this programme.**
   - The DMAH describes a transport geometry around a vehicle. That is warp-type: trivial topology, shift-driven.
   - A wormhole is a different object, with a throat and a topology change. Its creation is a separate and harder problem.
   - I kept the title as briefed, but the design treats wormholes as one family among transport geometries.
   - I recommend renaming the lane "The Hard Problem of Transport Geometries", so that visitors are not told the craft concept is a wormhole.
2. **"Metric engineering" and "inverse metric engineering" overstate what the inverse path does.**
   - It computes the stress-energy a geometry would need. It does not engineer anything, and it always "succeeds" algebraically.
   - I recommend "inverse metric analysis" for R7. The designs say this explicitly.
3. **The pressure analogy does not survive translation in the most relevant geometry.**
   - In Natário's geometry the expansion is identically zero, so there is no compression ahead and no expansion behind.
   - In both Alcubierre and Natário, the ship's proper acceleration is zero, so occupants feel no push.
   - In Alcubierre, the Eulerian energy density is symmetric fore and aft.
   - A "nose-to-tail differential" exists only in observer-dependent quantities (θ for Alcubierre, shear for Natário) and in the required matter's momentum density. It is not a pressure acting on the vehicle.
4. **The C3 conditional acceptance was premature, and the inventory says so.**
   - The C3 report's gate table ("PASS within a declared domain") is historical and preserved byte-for-byte.
   - The sealed inventory supersedes it per observable: the C4 holdout failed that domain for Q_ext, Q_sca, near field and invariance.
5. **warpax should not be "the" cross-validation reference.**
   - It is the most suitable tool: same signature, autodiff curvature, observer-robust energy conditions.
   - But it is a 2026, single-author release with a stated subluminal scope. It is one independent check among analytic benchmarks and (where a MATLAB licence exists) Warp Factory.
6. **Using the same aircraft and orb scene for every perspective** is acceptable only with the safeguards in the handoff: a domain label, an "independent laboratory" divider and no shared animation timeline. Without them, the shared scene itself implies coupling.
7. **"The Molecular Choir"** is still a misleading name for visitors, even with labels, because the cells are not molecules. Renaming is a naming decision for the project owner. I recommend "The Element Choir" for the card section; the ride id can stay.

## Remaining blockers

- Every blocker in `master-roadmap.md`, chiefly:
  - finite-region near-field and surface accuracy;
  - lattice C3 breaking;
  - the infeasible 100 MHz formation;
  - no redistributable collision data;
  - no qualified temperature-dependent or optical material data;
  - no source-to-metric mechanism.
- **Contract coverage.** `vacuum-field-survey`, `immersed-field`, `medium-gate` and finite-region mode D have no contract adapters yet (Bureau only). Adding them is an additive 1.x change.
- **Duplicated geometry presets.** The mode-C matched-volume shapes are listed both in `FiniteRegionCard.tsx` and in `presentation/adapters.ts` (same values). Unifying them is a coordinated (class E) change.
- **Captures.** No new UI captures were archived in this checkpoint. The UI was only smoke-tested, and the C4 captures remain the visual record.
- **Snapshot schema consumers.** The bump from 0.1 to 0.2 changes a status value. No consumer exists yet (xPRIMEray not modified).

## Recommended next checkpoints

| Checkpoint | Lane | Contents |
|---|---|---|
| **CC-R2-C5** | material | Fresh holdout for the candidate domain; surface-aware discretization; lattice-symmetry bound; standing-wave force |
| **CC-R6-A** | metric | Minkowski, Schwarzschild and Painlevé–Gullstrand with pre-registered analytic benchmarks, in `src/instruments/triad/metric/` |
| **P-1** | presentation | Grok builds the Visitor journey on `triad.presentation/1.x`, using the example payloads first |
