# TRIAD presentation contract `triad.presentation/1.0.0`

**Source**
- Code: `src/instruments/triad/presentation/`.
- Import surface: `presentation/index.ts`.
- Tests: `presentation/contract.test.ts` (12).
- Examples: `contract/examples/` in this folder. They are generated and validated by `scripts/examples.ts`.

## 1. What it is

A read-only, versioned layer between the solvers and any presentation. It exposes:

| Concern | Contract element |
|---|---|
| Experiment identity | `ExperimentDescriptor.id`, `title`, `ride` |
| Domain identity | `domains: DomainId[]` (`L-G`, `L-Φ`, `L-F`, `L-M`, `L-B`, `L-S`, `L-T`, `X`, `H`) |
| Supported presets | `presets: Preset[]` |
| Parameter metadata | `params: ParamMeta[]` (number: unit, min, max, step, default; enum: options, default) |
| Computed outputs and units | `outputs: OutputMeta[]`; `result.scalars: Scalar[]` (value, unit, kind: computed / independent / reference / residual / input) |
| Visualization-ready fields | `result.fields: FieldSample[]` (regular 2D grid, world origin and spacing, values exactly as solved, mask with stated meaning, `scaleGroup` for shared scales, provenance) and `result.points: PointSet[]` (cells with per-point channels and flags) |
| Qualification metadata | `descriptor.qualification[]` per observable (tier, domain, evidence), `descriptor.failedGates[]`, `result.qualification` (tier, solver status verbatim, lines) |
| Provenance | `result.provenance` (contract, adapter, solver modules, commit, elapsed) |
| Progress | `RunOptions.onProgress(Progress)` (stage, iteration, residual) |
| Cancellation | `RunHandle.cancel()`. Returns a `cancelled` result with no partial outputs. |
| Refusal reasons | `result.refusal` (`refused`, `cancelled`, `invalid-request`, `not-runnable`) plus the reason |
| Snapshot identity | `result.snapshotId` (SHA-256 of the constitutive snapshot, when the host passes commit and time) |
| Stale-result indicator | `result.requestKey` (SHA-256 of the canonical request); `isStale(result, currentRequest)` |
| Must-show text | `descriptor.mustLabel`, `result.banners` |

## 2. Usage

```ts
import { EXPERIMENTS, runExperiment, isStale, TIER_LABEL } from "../presentation";

const req = { experimentId: "finite-region", presetId: "default-sphere", params: { slice: "xz" } };
const run = runExperiment(req, { onProgress: (p) => setProgress(p) }); // runs in a Worker in the browser
const result = await run.result;                 // run.cancel() at any time
if (isStale(result, currentRequest)) markStale(); // never show it as current
// result.status: "ok" | "refused" | "cancelled"; always render result.banners and result.qualification
```

## 3. Experiments in 1.0.0

| id | run | tier (overall) | notes |
|---|---|---|---|
| `finite-region` | async (Worker) | candidate-domain | Modes A, B and C. Mode D needs the live engine: Bureau only. |
| `molecular-choir` | async | candidate-domain | Same solve as `finite-region`; read the `cells` point set. |
| `living-continuum-a` | async | candidate-domain | Finite region, then conduction. Refused outside the candidate domain. |
| `boundary` | sync | reference-qualified | Provisional Drude presets come back tier `implemented`. |
| `vacuum-field-survey` | bureau-only | internally-consistent | Reads the live engine. |
| `immersed-field` | bureau-only | reference-qualified | Reads the live engine. |
| `medium-gate` | bureau-only | implemented | Formulae reference-qualified; inputs provisional. |
| `parting-the-waters` | none | not-implemented | Independent L-S wing. |
| `temporal-crystal` | none | conceptual | Independent L-T wing. |
| `metric-engineering-gap` | none | conceptual | Design only. |

`bureau-only` experiments keep their existing cards. They join the async contract when an adapter is written. That is an additive 1.x change.

## 4. Invariants (tested)

1. **No physics in presentation.**
   - `contract.ts`, `registry.ts` and `validate.ts` import no solver module.
   - `experience/**` may import only `../presentation`.
   - Adapters only re-express solver output: norms, arguments, keys, units.
2. **Qualification is never upgraded.**
   - A descriptor with failed gates cannot be tier `reference-qualified`.
   - Any observable whose domain is "post hoc" is `candidate-domain`.
   - The solver status word is carried verbatim. The status "QUALIFIED" no longer exists for a post-hoc domain.
3. **Refusals are explicit.**
   - Out-of-range parameters, unknown presets, unknown experiments, non-runnable wings, solver refusals and cancellation all produce a `refusal` with a reason.
   - They never produce partial outputs.
4. **Stale protection.** Every result carries the key of the request that produced it.
5. **One request, one solve.** Nothing runs per animation frame. Workers keep the page responsive but do not change solver scaling.

## 5. Example payloads (`contract/examples/`)

The validator (`validateResult`) checked every example before it was written. Point sets in the archived examples are truncated to 24 points, and the truncation is stated in the label; live results are complete. `elapsedMs` is zeroed in the archive. `registry.json` is the full descriptor list.

| File | Shows |
|---|---|
| `finite-region.default-sphere.json` | ok, candidate-domain, 6 field samples, cells, snapshotId |
| `finite-region.mie-reference.json` | ok, reference-qualified (mode A) |
| `finite-region.outside-candidate.json` | ok but NOT QUALIFIED (the C4 holdout failure case H5) |
| `living-continuum-a.one-day.json` | ok; thermal ledger; ΔT per cell |
| `boundary.absorbing.json` | ok, reference-qualified, x–z fields with region mask |
| `refused.invalid-parameter.json` | invalid-request |
| `refused.not-runnable.json` | not-runnable (Parting the Waters) |
| `refused.living-continuum-outside-candidate.json` | solver refusal from the thermal gate |

## 6. Versioning

The extension rules are in `ownership-map.md` §"How future scientific checkpoints extend the interface". In short:
- additive within 1.x;
- breaking changes need 2.0.0;
- tiers are data that only scientific evidence can raise.
