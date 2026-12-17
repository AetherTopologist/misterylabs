# Integration plan (not executed)

Do not merge. Do not deploy.

Compared 2026-12-16:

| | |
|---|---|
| Presentation tip at the start of P-2 | `fc9a5eb1f48c13409e3c05d7e48d14153ade77e2` |
| Scientific seal | `52648846bde42da5c595cb5b1d2983b8ab7145c6` |
| `main` | `e0a9e268861eced93c88f2b7512dcc4a21de3ee0` (Flat Moon gateway, PR #62) |
| GitHub compare | **diverged**, 26 commits each way, about 300 files |

## What is only on main

Babel / Liminal Grey, Pauli the Exclusioner, the conformal gate (EVERT-R0), PRIME scalar descent and its mobile fixes, Commit Radar as research, Flat Moon panels and the rear Cenotaph deck. None of that is TRIAD physics. A merge must keep it.

## What is only on the presentation branch

The CC-R1 and CC-R2 scientific stack through the seal (`798b10a`, `d748e9e`, `5264884`), then P-1 (`ff5881d`, `161f777`, `fc9a5eb`). `main` does not contain that seal. About 69 paths under `src/instruments/triad/` differ, including sealed solvers (`engine.ts` is not in the name-diff list against this shallow main tip; the finite-region, immersed, boundary, medium, and topology files are). Those solver files are the seal. They must not be replaced by an older `main` copy.

## Recommended order, later

1. Branch `triad-integrate` from the presentation tip, not from `main`.
2. Merge `main` in. Expect conflicts in `src/App.tsx` (routes) and anywhere both sides touched shared chrome. Resolve by keeping main's non-TRIAD pages and the presentation branch's TRIAD tree.
3. Do not auto-resolve `src/instruments/triad/sim/**` or `presentation/**` toward `main`.
4. Run, on the integration branch only:
   - `npx tsx research/triad/cc-seal-r1/scripts/seal-manifest.ts --verify`
   - `npx vitest run src/instruments/triad`
   - `npm run build`
   - a click-through of Atlas, Flat Moon, and `/observatory/triad` (door, Metric sheet, expanded Esc, laboratory)
5. Stop for Mister Y. No push to `main`, no Pages deploy, from that branch either, until he accepts both the picture and the merge.

## What this P-2 change does not do

It does not merge, rebase, or deploy. The review branch stays `triad-p1-presentation`.
