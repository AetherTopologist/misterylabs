# INT-0 conflict-resolution ledger

Rehearsal only. `main` was not updated. No pull request. No Pages deploy. The scientific seal was not rewritten.

| | |
|---|---|
| Integration branch | `triad-int-0` |
| Branched from | `6163e660ade8792d993fc9be0b0b927b0013229e` (P-2, `triad-p1-presentation`) |
| Merged | `e0a9e268861eced93c88f2b7512dcc4a21de3ee0` (`origin/main`, Flat Moon gateway) |
| Merge commit | `48410009fe3778e10ac025d93da271ca24e51986` |
| Merge base | `6c4909dca19ce04e8d2bdb913a5bd0412135a116` |
| Seal verified | `52648846bde42da5c595cb5b1d2983b8ab7145c6` |
| Divergence | 27 commits on P-2 not in main, 26 commits on main not in P-2 |

## Files both sides changed

One path, since the merge base:

`src/App.tsx`

| Side | Change |
|---|---|
| P-2 | Route `path="/observatory/triad/*"` so nested journey URLs hit the same page |
| main | Lazy `LiminalGreyPage` and `EvertPage`, plus `/observatory/liminal-grey` and `/observatory/evert` |

The hunks do not overlap. Git auto-merged them. The result was read in full. Both sides stay. There were no conflict markers and no directory was taken wholesale.

Kept from that file, among others:

- `/atlas` and `/atlas/interactive`
- `/observatory/triad` and `/observatory/triad/*`
- `/observatory/prime`
- `/observatory/flat-moon`
- `/observatory/liminal-grey` (Pauli / Cenotaph grimoire)
- `/observatory/evert`

## Files only one side changed

103 paths came in from main and were not edited on the presentation branch. They were kept as main wrote them. That is Atlas (cenotaph, Pauli, the conformal gate, the lunar gateway), Babel / Liminal Grey, EVERT-R0, PRIME, Flat Moon, and the Commit Radar notes.

The merge did not touch `src/instruments/triad/`. The P-2 observatory, the journey, and the sealed stack stay as they were on `6163e66`.

## Solvers against the seal

Every path in seal groups A, B, C, and E (71 files) is byte-identical to `52648846bde42da5c595cb5b1d2983b8ab7145c6`.

`git diff 52648846bde42da5c595cb5b1d2983b8ab7145c6 -- src/instruments/triad/sim src/instruments/triad/presentation src/instruments/triad/ui/finiteRegion.worker.ts` is empty.

No difference to investigate inside the solvers, the presentation contract, or the finite-region worker. `seal-manifest.ts --verify` reports no protected file or evidence folder changed. The manifest was not regenerated.
