# TRIAD P-1 — Parting the Continuum

Presentation review only. Not merged. Not deployed.

| | |
|---|---|
| Branch | `triad-p1-presentation` |
| Base | scientific seal `ccr-34f5446e-480y3b-seal-r1` @ `52648846bde42da5c595cb5b1d2983b8ab7145c6` |
| Contract | `triad.presentation/1.0.0` (implementation ancestor `d748e9e951efc26ecc3f00856018032b74da4023`) |
| `main` when this branch was cut | `e0a9e268861eced93c88f2b7512dcc4a21de3ee0` (Flat Moon). **Not the base.** |
| `a2ee09b` | exists, is not an ancestor of the seal, and the seal is not an ancestor of that `main`. |

The branch was cut from the verified seal so Atlas, PRIME, Pauli's Cenotaph, and Flat Moon work on `main` is untouched.

## Experience

A museum route, not a configuration panel. The door asks whether distributed sources could shape the region around a vehicle. Five chapters, one scene at a time. Four depths keep the room. The page says this is a hypothesis. It does not claim a device, a secret program, a material bubble, thrust, ionization, or a metric produced by the orbs.

`TriadPage` only routes. `/observatory/triad/bureau` lazy-loads `BureauShell`, which is the previous laboratory including the 1/60 clock. Everything else is `experience/Observatory.tsx`. Experience code imports science only from `../presentation`. `presentation/contract.test.ts` rejects `sim/` and `ui/` imports.

| Path | Room |
|---|---|
| `/observatory/triad` | Door |
| `/observatory/triad/journey/:chapter?depth=&scene=` | Chapters I–V |
| `/observatory/triad/wings/:id` | Coming-soon or conceptual wings |
| `/observatory/triad/bureau?return=` | Existing Field Bureau |

Chapters: I The Formation (four clocks, kept visually distinct), II The Invisible Orchestra, III The Living Continuum, IV Parting the Waters (its own metric clock), V The Missing Link. Wings: Continuum, Waters, Captive Star (no fusion claim), Schwinger Threshold (Bureau, not a transport), Temporal Crystal (imposed phases are not a time crystal), Hard Problem of Wormholes, Das Wobbelwerk (fiction; no historical apparatus).

Visitor never calls `runExperiment`. Explorer and Engineer run once, on the button, and can cancel. Stale results are labeled. Refusals show `refusal.reason`. The refused ~225 GB / 100 MHz formation is a sentence, not a button. Sealed examples are validated and labeled "not a live solve." `candidate-domain` stays the registry wording and is not drawn as green. The C4 holdout scene keeps NOT QUALIFIED next to the experiment's candidate-domain chip.

## Contract versus Bureau

Runnable here: `finite-region`, `molecular-choir`, `living-continuum-a`, `boundary`.

No presentation adapter, Bureau path kept:

| Experiment | Why |
|---|---|
| `vacuum-field-survey` | `run: "bureau-only"` |
| `immersed-field` | `run: "bureau-only"` |
| `medium-gate` | `run: "bureau-only"`. The Hidden Lattice scene is an empty stage. |
| finite-region mode D | adapter throws: the engine source snapshot is Bureau-only |
| `parting-the-waters`, `temporal-crystal`, `metric-engineering-gap` | `run: "none"` |

Chapter V quotes `research/triad/cc-seal-r1/metric/outputs/gap-scales.md` §3. It does not recompute it. The quoted point is vs = 0.01c, R = 50 m, σ = 1 m⁻¹, about 3.01×10³⁷ J/m³ Eulerian, Schwinger about 7.71×10²⁴, ratio about 3.9×10¹², and about 6.8×10³⁶ at 1 MV/m. The required Eulerian density is negative. Classical EM stress-energy is not.

## Design decisions

- Three devices, not four. The sealed formation is three.
- The aircraft is a schematic. Finite-region and boundary pictures are a prescribed sphere or a planar stack, not the craft.
- No `|B|` null is marked. That search is not the Null A/B preset.
- Alcubierre is a pinch sketch and Natário is a slide sketch, on a clock that is not the electromagnetic phase.
- Cells are effective elements. The collision-resolved Molecular Choir is named as a future room.
- A sealed archive stays on screen when a live run is added. The archive is labeled as not a live solve.
- Memorial 239 is not placed over the observatory stage.

## Verification

Production preview, Chromium, 1440×900 and 390×844. No page errors. No React #185.

Door question renders. Enter is on screen at 390×844. Boundary sealed plate is reference-qualified. Holdout body contains NOT QUALIFIED. Waters divider says independent laboratory. Gap quote matches the sealed figures and cites gap-scales.md. Explorer boundary run returns ok and stays reference-qualified. Engineer shows 9 finite-region controls. Bureau shows the existing canvas and Ride start. No captured page was wider than its viewport.

Shots: [captures/](captures/).

`npx vitest run src/instruments/triad`: 24 files, 274 tests passed, including `contract.test.ts` and `experience/journey.test.ts`.

`seal-manifest.ts --verify`: seal verified, no protected file or evidence folder changed. `research/triad/p-1/` is outside the hashed groups.

`npm run build` succeeded (3679 modules). `dist/` is not in this branch.

## Limitations and P-2

Chapter I cannot show a computed vacuum field until a survey adapter exists. The lattice has nothing to draw. Metric geometry is not solved. This line does not contain later `main` commits. A merge has to be done on purpose, and only after Mister Y approves. Do not deploy from this branch yet.

P-2, for Claude: adapters for `vacuum-field-survey`, `immersed-field`, and `medium-gate`, and a decision on mode D's engine snapshot. Do not widen the finite-region candidate domain. Keep the 100 MHz refusal. A future metric solver needs its own result type and must not share the electromagnetic clock.
