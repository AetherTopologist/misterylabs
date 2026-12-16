# TRIAD flagship experience (presentation-owned)

P-1 visitor journey for **Parting the Continuum**. This folder may be redesigned freely.

**One rule:** code here imports TRIAD science only through `../presentation`
(`triad.presentation/1.x`). It never imports `../sim/*` or `../ui/*`, and it never computes physics.
`presentation/contract.test.ts` enforces that for every `.ts`/`.tsx` file here.

The doorway is `Observatory.tsx`, mounted by `TriadPage` at `/observatory/triad`.
The existing laboratory stays at `/observatory/triad/bureau` (`BureauShell.tsx`, outside this folder).

Read `research/triad/cc-seal-r1/grok-handoff.md` and `research/triad/p-1/REPORT.md`.
