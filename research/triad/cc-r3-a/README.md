# CC-R3-A — The Living Continuum, stage A

Evidence for the one-way electromagnetic → thermal stage. The narrative is in `../cc-r2-c4/TRIAD-CC-R2-C4_report.md` §8.

- `outputs/r3a.md`: thermal benchmarks (all PASS against criteria declared in `src/instruments/triad/sim/thermal.test.ts`), then a coupled run on a QUALIFIED finite-region snapshot.
- `scripts/r3a-evidence.ts`: produces `r3a.md`. Run it from the repository root with `npx tsx research/triad/cc-r3-a/scripts/r3a-evidence.ts`.

Scope: stationary material; heat conduction only. Declared synthetic thermal fixtures. No temperature feedback into permittivity. No motion, ionization or plasma.
