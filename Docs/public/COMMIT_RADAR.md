# Commit Radar

**Status:** research note, recovered from draft PR #2 (`68100a0`, 2026-09-01) and rewritten against `main` @ `a2ee09b` (2026-12-13).  
**Does not:** change Atlas cards, Observatory routes, TRIAD, EVERT, rides, or xPRIMEray.  
**Does:** keep the ranking, the scale table, and the provenance rules that are still true.

Commit Radar ranks *what small public exhibit earns its complexity next*. It is not Atlas, not the live instrument set, and not an engine change.

The September note assumed an empty queue, no Schwinger exhibit, Atlas cards living in `src/pages/Atlas.tsx`, an Observatory `Fixture` layer model, and `demos/portals_pocket/` as the demo pattern. Those assumptions are obsolete. This file does not restore them.

## What shipped after the draft

| September claim | State on current main |
|---|---|
| No Schwinger / QED exhibit | TRIAD already sweeps the Schwinger scale. `ES = 1.32e18` V/m in `src/instruments/triad/sim/fields.ts`. `regimeOf` names classical EM, strong-field QED, and Schwinger-scale field. Do not open a second `/observatory/schwinger-scale` toy. |
| No epistemic labels | The public charter already splits model, observation, interpretation, and speculation. EVERT publishes those four layers (`src/instruments/evert/epistemic.ts`). Photon Journey tags links observed / calculated / interpreted / hypothesized. Do not add a third badge component. |
| Atlas Pais card in `Atlas.tsx` | The card is `salvatore-pais` in `src/data/atlasInspirations.ts`. It still links Wikipedia only. That gap is real. |
| Inspiration queue empty | `INSPIRATION_QUEUE.md` holds published instruments and captured ideas. New entries append. They do not replace the file. |
| First visual should be a Schwinger elevator | The decade gap is now feelable inside TRIAD. A separate elevator is not the next commit. |

## What is still worth keeping

1. Pais primary sources (patents and IEEE/SAE), in [`inspirations/pais/SOURCES.md`](./inspirations/pais/SOURCES.md). Wikipedia stays a locator.
2. Four provenance grades on anything derived from those sources: as written, mathematical analogy, MisterY Labs extrapolation, speculative visualization.
3. The scale rungs below, as a reference table. Schwinger is a marker, not evidence that the Sun or a Pais device reaches it.
4. Three Suns stays behind that marker. Do not merge Pais with Electric Universe. Their causal arrows point opposite ways.
5. The public-language bans already in the charter: a simulation is not a claim that nature works that way. Never “proves,” “confirms,” “endorsed by,” or “Navy demonstrated.”

## Scale rungs (research labels, not a new route)

| Rung | Approx | Label |
|---|---|---|
| Quiet-Sun photospheric B | ~10⁻⁴ T | OBSERVATION |
| Sunspot B | ~0.1–0.4 T | OBSERVATION |
| Lab tokamak B | ~5–10 T | ESTABLISHED PHYSICS |
| Petawatt-class laser E | ~10¹³–10¹⁵ V/m | ESTABLISHED PHYSICS (lab) |
| Magnetar surface B | ~10⁸–10¹¹ T | OBSERVATION |
| QED critical B_c | ~4.4×10⁹ T | ESTABLISHED PHYSICS (theory) |
| Schwinger E_c | ~1.32×10¹⁸ V/m | ESTABLISHED PHYSICS (theory) |

Sunspot B against B_c is about ten orders of magnitude. That gap is the point of the table. TRIAD’s `Es` is the same E_c.

## Ranked remainder

Not a build order that overrides shipped work.

| Rank | Item | Why it is still open | Do not |
|---|---|---|---|
| Now | Pais source dossier | Live Atlas card has no patent list | Rewrite the card in this note |
| Next | Sheath / rotating-orb toys | Not shipped. Grade 3 extrapolation at most | Present them as a solar model |
| Later | Three Suns selector | Same glyph, three causes. Mislead risk is high | Ship it before a visitor can feel the decade gap, or fuse Pais with Electric Universe |
| Later | xPRIMEray optical probe | Only with a field the engine already owns | Invent engine semantics to host Pais |
| Last | MH370 optical-signature sandbox | Hypothesis explorer, not a finding | Declare what occurred |

Finer vocabulary for those rows lives in [`EPISTEMIC_LABELS.md`](./EPISTEMIC_LABELS.md). It maps onto the charter and onto EVERT. It is not a new chrome system.

## Protection clause

Protect the weirdness. Protect the science. The border is the product.
