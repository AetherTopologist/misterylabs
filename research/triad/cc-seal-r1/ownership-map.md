# Ownership and modification boundaries (CC-SEAL-R1)

**Roles**
- **Scientific owner** (Claude): the solvers, qualification and evidence.
- **Experience owner** (Grok): presentation, educational experience, navigation and visual storytelling.

All paths are relative to `src/instruments/triad/` unless they start with `research/`. File hashes at the seal are in `SEAL-MANIFEST.json`.

## A. Protected scientific solver files (scientific owner only)

The experience owner does not edit these. A change here requires a scientific checkpoint: a brief, tests, an evidence folder and a regression run.

| Area | Files |
|---|---|
| Default engine and vacuum kernel | `sim/engine.ts`, `sim/fields.ts`, `sim/qed.ts`, `sim/airframe.ts`, `sim/types.ts`, `sim/store.ts`, `sim/intent.ts` |
| Field diagnostics | `sim/topology.ts`, `sim/symmetry.ts`, `sim/harmonics.ts`, `sim/qualify.ts`, `sim/sampling.ts` |
| Presets and runs | `sim/presets.ts`, `sim/experimentRun.ts`, `sim/experimentHost.ts`, `sim/runResult.ts` |
| Constitutive | `sim/medium.ts`, `sim/collisions.ts`, `sim/phys.ts` |
| Media and boundaries | `sim/immersed.ts`, `sim/immersedCompare.ts`, `sim/interface.ts`, `sim/dipoleBoundary.ts`, `sim/boundaryView.ts` |
| Finite regions | `sim/mie.ts`, `sim/volumeIntegral.ts`, `sim/finiteRegion.ts`, `sim/finiteRegionCompare.ts`, `sim/finiteRegionDiagnostics.ts`, `sim/finiteRegionView.ts` |
| Living Continuum | `sim/thermal.ts`, `sim/livingContinuum.ts` |
| Export | `sim/constitutiveSnapshot.ts` |
| Bureau state | `sim/bureau.ts`, `sim/ledger.ts` |
| Domain register | `sim/domains.ts`, `sim/research.ts` (scientific data: domains, ride roles, must-labels, hypothesis register) |
| Worker | `ui/finiteRegion.worker.ts` (runs the solver; protocol shared with `presentation/runner.ts`) |

## B. Protected qualification tests and historical evidence

**Tests (scientific owner only):** every `sim/*.test.ts`, plus `presentation/contract.test.ts`.
- Acceptance criteria and tolerances live in these tests.
- A failing test is never fixed by loosening a tolerance, skipping it or editing a verdict.
- Fix the code, or record the failure.

**Evidence:** `research/triad/**` is **append-only**.
- Historical folders are byte-for-byte frozen and verified by `research/triad/MANIFEST.sha256`.
- A new checkpoint adds a new folder.
- Pre-registration files (for example `cc-r2-c4/holdout/PREREGISTRATION.md`) are never edited after the run they govern.

**Verdicts:** tiers in `presentation/registry.ts` and qualification statuses produced by solvers are scientific data.
- The experience owner may restyle how they look.
- The experience owner may not upgrade, hide, reword their meaning or omit them.

## C. Presentation interfaces (shared contract; owned by science, consumed by experience)

| File | Role |
|---|---|
| `presentation/contract.ts` | Types, version, tier vocabulary. |
| `presentation/registry.ts` | Experiment descriptors: params, presets, outputs, per-observable qualification, failed gates, evidence. |
| `presentation/adapters.ts` | Solver result → contract. Re-expression only. |
| `presentation/runner.ts` | Validation, worker/inline execution, progress, cancel, refusals, stale keys. |
| `presentation/validate.ts` | Structural validator usable on any payload. |
| `presentation/index.ts` | **The only import surface for the experience.** |

## D. Presentation components the experience owner may freely redesign

| Path | Notes |
|---|---|
| `experience/**` (new) | The flagship experience: Visitor, Explorer, Engineer and Bureau entry points. Must import only `../presentation` (enforced by `contract.test.ts`). |
| `triad.css` | Styling. Keep the existing `data-*` hooks used by the capture scripts, or update those scripts in the same change. |
| `ui/Instrument.tsx`, `ui/Viewport.tsx`, `ui/FieldLines.tsx`, `ui/RideDock.tsx`, `ui/Experiments.tsx`, `ui/ExperimentIndex.tsx`, `ui/displayFocus.ts`, `ui/fieldColor.ts`, `ui/format.ts`, `ui/rideControl.ts` | Layout, visuals, navigation, camera, colour. They may be restyled or wrapped. Must-label text and refusal text must survive any redesign. |
| `TriadPage.tsx` | Page composition; routes to the new experience. |

## E. Files requiring coordinated changes (both owners, one change)

| File | Why |
|---|---|
| `ui/FieldBureau.tsx`, `ui/FiniteRegionCard.tsx`, `ui/BoundaryCard.tsx`, `ui/ImmersedCard.tsx` | These are the **Bureau level**. They display solver outputs directly and carry qualification text. The experience owner may restyle them; any change to what is computed, which status is shown or which refusal applies is a scientific change. |
| `ui/rideControl.test.ts` | Ride control behaviour. |
| `research/triad/cc-*/scripts/shot-*.cjs` | Capture scripts depend on `data-*` selectors. |
| `presentation/registry.ts` presets and parameter ranges | The experience may *request* new presets or ranges. The scientific owner adds them, because a range can move a case out of the candidate domain. |

## How future scientific checkpoints extend the interface without breaking exhibits

1. **Additive only within 1.x.** Allowed additions:
   - new experiments, presets, outputs and parameters (with defaults);
   - new `FieldSample` / `PointSet` keys;
   - new optional result fields.

   Existing keys, units and meanings are never changed within a major version.
2. **Tier changes are data, not code.**
   - A tier can be **raised** only by a new checkpoint's evidence (for example a fresh holdout), with the evidence path added to the registry row.
   - A tier is **lowered** immediately when a failure is found. Exhibits must already render every tier, so a downgrade never breaks them.
3. **Refusals are part of the contract.**
   - New refusals are allowed at any time.
   - The experience must render `refusal.reason` verbatim and must not retry with altered parameters to avoid a refusal.
4. **Breaking changes** (renamed keys, changed units, removed experiments) require `triad.presentation/2.0.0`. 1.x is kept alongside for one checkpoint, and `contract.test.ts` is kept green for both.
5. **Each scientific checkpoint** runs `contract.test.ts`. It regenerates the example payloads with `research/triad/cc-seal-r1/scripts/examples.ts`, or that script's successor, into its own evidence folder, so the experience owner can diff payloads between checkpoints.
