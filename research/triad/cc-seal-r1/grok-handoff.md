# Grok experience handoff: Parting the Continuum (CC-SEAL-R1)

You own the presentation, educational experience, navigation and visual storytelling. Claude remains the scientific solver and qualification owner.

This guide gives you:
- what you may change (`ownership-map.md`);
- the interface you build on (`presentation-contract.md`);
- a route map, a component map, example payloads and the visual requirements that keep the science honest.

## 0. Ground rules

These are the only hard constraints.

1. **Import science only from `src/instruments/triad/presentation`.** New code goes in `src/instruments/triad/experience/`. The contract test fails if anything there imports `sim/` or `ui/`.
2. **Compute no physics.** Every number on screen comes from an `ExperimentResult`, an `ExperimentDescriptor`, or arithmetic on display coordinates (camera, layout, easing).
   - If you need a quantity the contract lacks, ask for it. It becomes an additive 1.x change.
3. **Always render** `result.banners`, the descriptor's `mustLabel`, and `result.qualification`: tier, solver status and lines. You may style, shorten visually (for example with an expandable chip) and translate their tone for each level. **You may not change their meaning, upgrade a tier, or hide a failed gate.** Use `TIER_LABEL` for wording.
4. **Refusals are content, not errors.** Show `refusal.reason`. Never auto-retry with altered parameters to get past a refusal.
5. **Stale results** (`isStale(result, request)`) are visibly marked or removed. They are never shown as current.
6. **Switching perspective is not coupling.** The shared aircraft-and-orb scene is a common visual reference. Moving from the electromagnetic perspective to the thermal or metric perspective must not suggest that one causes the other. Where a coupling *is* computed, it is exactly one: EM absorption → heat, one-way. Say so with the ledger.
7. **One request, one solve.** No solves per animation frame. Animation is display-time, such as the phasor rotation e^{jωt}. Label slow-motion as slow-motion, and as phase, not movement.

## 1. Four levels

All four read the same contract. Levels differ in density, not in truth.

| Level | Audience | What they see | Qualification display |
|---|---|---|---|
| **1 Visitor** | first-time public | A guided cinematic journey, one concept per scene, narrated. Presets only; no free parameters. | A tier chip on every computed scene. One plain sentence per must-label, e.g. "These cells are small chunks of material, not molecules." |
| **2 Explorer** | curious learner | Interactive comparisons: presets, two or three sliders per experiment within registry ranges, side-by-side A/B. | Chip plus one-line domain ("inside the candidate domain: agrees with Mie to < 1 % here, not yet independently confirmed"). Refusals are explained in plain words. |
| **3 Engineer** | technical user | Full parameter metadata (units, ranges), equations from the inventory, scalar tables with units and kinds, field samples with shared scales and difference views, progress and cancel. | Full `qualification.lines`, per-observable tiers and failed gates from the descriptor. |
| **4 Bureau** | researcher | The existing Bureau cards (`ui/FieldBureau.tsx` and its cards), unchanged in substance, plus evidence links (`qualification[].evidence`). | Everything, including evidence paths and refusal internals. |

## 2. Perspectives over the common scene

The scene: aircraft, three or four orbs (sources), and the formation frame. Each perspective is a lens with its own domain. The status column comes from the registry and the roadmap; keep it visible.

| Perspective | Domain | Backed by | Status |
|---|---|---|---|
| Source geometry | L-G | live engine (Bureau) | available |
| Electromagnetic fields | L-F | `vacuum-field-survey` (Bureau); `finite-region` slices | available |
| Symmetry and interference | L-F | `vacuum-field-survey` (Bureau) | available; internally-consistent |
| Material response | L-M, L-B | `boundary`, `finite-region`, `molecular-choir`, `medium-gate` | available; per-observable tiers |
| Thermal evolution | L-M, X | `living-continuum-a` | stage A only |
| Material motion | L-M | — | **not implemented** (R4). Show an empty, labelled lens; never animate flow. |
| Optical propagation | — | — | **not implemented** (R5). No RF ε is ever an optical index (`epsAt` returns null). |
| Prescribed spacetime geometry | L-S | `parting-the-waters` | **not implemented** (R6 design). Independent wing. |
| Metric engineering feasibility | L-S, X, H | `metric-engineering-gap` | **conceptual** (R7/R8 design). Show the gap, not a device. |

Temporal Crystal (L-T) stays a separate wing with its own entry. Every supporting ride stays reachable: Immersed Field, Boundary, Finite Region, Molecular Choir, Living Continuum, Three Clocks, Broken Triangle, Harmonic Cathedral, Silent Null, Schwinger Threshold and Destination (see `RIDE_ACCESS` in `sim/domains.ts`).

## 3. Route map (proposal; you own the final routes)

```
/triad                          → Visitor journey (default landing)
  /triad/journey/:scene         → scenes 1–9 below
/triad/explore                  → Explorer hub (cards per experiment, run: async|sync only)
  /triad/explore/:experimentId  → interactive experiment (presets + limited params)
/triad/engineer/:experimentId   → full parameter / output / qualification view
/triad/bureau                   → the existing instrument + Field Bureau (unchanged access paths)
/triad/wings/parting-the-waters → independent wing (not implemented: design summary only)
/triad/wings/temporal-crystal   → independent wing (conceptual)
/triad/gap                      → Metric Engineering Gap explainer (conceptual; numbers from cc-seal-r1/metric/outputs/gap-scales.md)
```

**Visitor journey scenes.** These follow the flagship index order. Each scene has one concept.

| # | Scene | Backing | Tier chip |
|---|---|---|---|
| 1 | Three orbs around an aircraft | engine geometry | available |
| 2 | Imposed phase organization (not rotation of matter) | engine phases | available |
| 3 | Interference and nulls | vacuum survey | internally-consistent |
| 4 | Fields in a uniform medium | immersed field | reference-qualified |
| 5 | Meeting a boundary | `boundary` (preset `absorbing`) | reference-qualified |
| 6 | A finite piece of material | `finite-region` (preset `default-sphere`), then `outside-candidate` to show a failed case honestly | candidate-domain / NOT QUALIFIED |
| 7 | Inside the material: the choir of elements | `molecular-choir` | candidate-domain |
| 8 | Absorbed energy becomes heat | `living-continuum-a` | candidate-domain (power: reference-qualified) |
| 9 | Beyond: spacetime is a separate laboratory | `parting-the-waters` and `metric-engineering-gap` (no run) | not implemented / conceptual |

Scene 9 must say: no source-to-metric mechanism is demonstrated; the electromagnetic energy density available is more than 10¹² times too small *and of the wrong sign* for a prescribed warp geometry (`gap-scales.md` §3).

## 4. Component map (suggested)

| Component | Consumes | Notes |
|---|---|---|
| `ExperimentRunner` hook | `runExperiment`, `isStale`, `validateRequest` | One in-flight request per experiment. Cancel on unmount or param change. |
| `QualificationChip` | `result.qualification`, `TIER_LABEL` | Colour by tier (§5). Never green for candidate-domain. |
| `BannerStrip` | `result.banners`, `descriptor.mustLabel` | Always visible while the result is on screen. |
| `RefusalPanel` | `result.refusal` | Calm styling; reason verbatim. |
| `ProgressBar` | `Progress` | Stage, iteration, residual. Show the Cancel button. |
| `FieldPlane` | `FieldSample` | Draw on the world grid (u0, v0, du, dv). Honour `scaleGroup` (one colour scale per group). Honour `mask` / `maskMeaning`. No interpolation beyond nearest-sample display. |
| `CellCloud` | `PointSet` (`cells`) | Surface flag visible. Channels selectable. Label: "effective discretized elements". |
| `ScalarTable` / `LedgerTable` | `Scalar[]` | Show `kind` (computed / independent / reference / residual) and units. |
| `ParamControl` | `ParamMeta` | Ranges from metadata only. Enums from options. |
| `EvidenceLinks` (Bureau) | `qualification[].evidence` | Repository-relative paths. |
| `SharedScene` | display only | Aircraft and orbs as a visual reference. It does not drive or receive physics. |

## 5. Visual requirements

**Tier colours.** These are a suggestion; keep the order.

| Tier | Colour | Note |
|---|---|---|
| reference-qualified | teal | — |
| internally-consistent | blue | — |
| candidate-domain | amber | **never green** |
| failed-holdout | red outline | — |
| implemented | grey | — |
| conceptual / not-implemented | dashed outline | — |

**Fields and units**
- Show units on every number and scale bar, using the unit string from the payload.
- "(|E0| = 1 V/m)" in a unit means the field is normalized. Say so.
- Shared scales: every `FieldSample` with the same `scaleGroup` uses one colour range. Difference views (`Ediff`) use their own range, stated.
- Phase: grey out low-amplitude points. The card uses 10⁻³ of the panel maximum. Do not draw phase where amplitude is negligible.

**What things are not**
- Arrows for ⟨S⟩ are electromagnetic energy flux, **not air flow and not spacetime**.
- Cells are effective elements, **not molecules, atoms or nuclei**. Never draw molecular structure inside them.
- No visual may show material moving, plasma forming, ionization, thrust, a warp bubble or a wormhole around the craft, as if computed.
- A metric wing visual must be labelled as a prescribed geometry, and must not share an animation timeline with the EM scene. If both appear on screen, separate them with a visible "independent laboratory" divider.

**Engineering and access**
- Performance: the Finite Region solves in a Worker; keep the page interactive and show progress.
  - Measured in C4: B 16 cells ≈ 1.3 s; 24 cells ≈ 8.4 s; Living Continuum ≈ 0.9 s on the page thread.
- Mobile: the C4 card has no horizontal overflow on a 390 px viewport. Keep that, and test at 390 × 664.
- Accessibility: tier is never conveyed by colour alone (chip text is required); keyboard access to Cancel and to every preset.

## 6. Example payloads

`contract/examples/*.json` (see `presentation-contract.md` §5). These are real solver outputs, validated, with point sets truncated to 24 points. Use them for static mockups before wiring the runner.

## 7. Requesting changes from the scientific owner

Ask for any of the following, citing the experiment id:
- a new preset;
- a wider parameter range;
- a new output or field sample;
- an adapter for a `bureau-only` experiment.

The scientific owner checks whether the request would move a case out of its qualification domain, and adds it additively.
