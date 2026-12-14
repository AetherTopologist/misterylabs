# TRIAD flagship experience (presentation-owned)

This folder belongs to the presentation team. It may be redesigned freely.

**One rule:** code here imports TRIAD science only through `../presentation` (the versioned presentation contract,
`triad.presentation/1.x`). It never imports `../sim/*` or `../ui/*` solver views, and never computes physics itself.
`presentation/contract.test.ts` enforces this for every `.ts`/`.tsx` file in this folder.

Read first: `research/triad/cc-seal-r1/grok-handoff.md` (route map, component map, payload examples, visual
requirements) and `research/triad/cc-seal-r1/presentation-contract.md` (the interface).

The existing Bureau cards in `../ui/` remain the advanced "Bureau" level and keep working unchanged.
