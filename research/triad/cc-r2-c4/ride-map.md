# Ride map after CC-R2-C4 / CC-R3-A

Source of truth: `src/instruments/triad/sim/domains.ts` (`RIDE_DOMAINS`, `RIDE_ACCESS`, `FLAGSHIP_INDEX`, `RESEARCH_WINGS`, `FLAGSHIP_STAGES`). Access is navigation only; no ride passes values to another except the one declared, one-way import EM absorption → thermal (stage A), which accepts only a QUALIFIED finite-region snapshot.

| Ride | Role | Reads | Access (C4) |
|---|---|---|---|
| Parting the Continuum | flagship | L-G L-Φ L-F L-M L-B X | the instrument view; experiment index in the Field Bureau |
| The Three Clocks, Broken Triangle, Harmonic Cathedral, Silent Null, Schwinger Threshold, Destination | ride (design) | as before | nearest Field Bureau entries (unchanged) |
| The Immersed Field | supporting experiment | L-G L-Φ L-F L-M | Field Bureau (off by default); index stage 4 |
| The Boundary | supporting experiment | L-F L-M L-B | Field Bureau (off by default); index stage 5 |
| **The Finite Region** | supporting experiment | L-F L-M L-B | Field Bureau → "The Finite Region" (off by default, **new UI in C4**); index stages 6–7 |
| **The Molecular Choir** | section of The Finite Region | L-M | inside the Finite Region card (cell inspector + phase-ordering table). Cells are effective discretized elements, not molecules |
| **The Living Continuum** | supporting experiment, **stage A only** | L-M L-F X | Finite Region card → Living Continuum section; enabled only for a QUALIFIED snapshot; index stage 8 |
| Parting the Waters | independent wing | L-S | listed in the index as NOT IMPLEMENTED; no link to L-F or L-M |
| The Temporal Crystal | independent wing | L-T | listed in the index as NOT IMPLEMENTED; TRIAD phases are imposed, not a time crystal |

## Flagship experiment index (as rendered, capture `captures/ui-r2c4-10-experiment-index.png`)

| # | Stage | Status | Experiment | Limitations shown |
|---|---|---|---|---|
| 1 | Source geometry | available | instrument view | rigid kinematics; airframes do not scatter |
| 2 | Phase organization | available | phase controls; Three Clocks (scripts) | imposed phases are not material rotation and not a time crystal |
| 3 | Interference | available | Field Bureau survey | frozen positions; no mutual impedance or back-reaction |
| 4 | Constitutive response | available | Medium Gate; The Immersed Field | prescribed, non-evolving; no finite region |
| 5 | Boundaries | available | The Boundary | planar interfaces only |
| 6 | Finite regions | reference only | The Finite Region (A–D) + Molecular Choir | global accuracy qualified only for abs m ≤ 1.6, abs(m)kd ≤ 0.3 (post hoc, C4); surface and near fields not qualified at 3 %; 100 MHz refused |
| 7 | Energy and momentum transfer | reference only | ledgers; force/torque scripts | force on sources and system total NOT computed; no thrust |
| 8 | Material evolution | stage A only | The Living Continuum (heat conduction) | stationary; no flow, ionization or permittivity feedback |
| 9 | Metric / spacetime | not implemented (independent wing) | — | — |

Changes from C3: The Finite Region moved from "no UI entry" to an off-by-default card; The Molecular Choir moved from "not reachable" to a labelled section of that card; The Living Continuum moved from "future conceptual" to "supporting experiment, stage A". The flagship-stage statuses are derived from `FLAGSHIP_INDEX`, so the index and the stage list cannot disagree.
