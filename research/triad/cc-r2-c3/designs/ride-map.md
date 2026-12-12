# Ride map after CC-R2-C3

Source of truth: `src/instruments/triad/sim/domains.ts` (`RIDE_DOMAINS`, `RIDE_ACCESS`, `FLAGSHIP_STAGES`). Access is navigation only; no ride passes values to another.

| Ride | Role | Reads | Access |
|---|---|---|---|
| Parting the Continuum | flagship | L-G L-Φ L-F L-M L-B X | the instrument view |
| The Three Clocks, Broken Triangle, Harmonic Cathedral, Silent Null, Schwinger Threshold, Destination | ride (design) | as before | nearest Field Bureau entries |
| The Immersed Field | supporting experiment | L-G L-Φ L-F L-M | Field Bureau (off by default) |
| The Boundary | supporting experiment | L-F L-M L-B | Field Bureau (off by default) |
| **The Finite Region** (new) | supporting experiment | L-F L-M L-B | no UI entry yet (card designed, not built); tests and scripts |
| The Molecular Choir | future conceptual | L-M | not reachable |
| **The Living Continuum** (new) | future conceptual | L-M L-F X | not reachable (R3-D0 design) |
| Parting the Waters, The Temporal Crystal | independent lanes | L-S, L-T | not implemented (designs in `cc-r2-c3/lanes/`) |

## Flagship progression (honest status)

| Stage | Name | Status |
|---|---|---|
| 1 | Sources and phase | available |
| 2 | Vacuum fields, harmonics, nulls | available |
| 3 | Prescribed medium diagnostics | available |
| 4 | Infinite homogeneous medium | available |
| 5 | Planar boundaries | available |
| 6 | Finite prescribed region | reference only (solver + scripts, no UI) |
| 7 | EM momentum and stress | reference only (Mie sphere) |
| 8 | Material response and flow | not implemented |
| 9 | Metric / spacetime (independent) | not implemented |
