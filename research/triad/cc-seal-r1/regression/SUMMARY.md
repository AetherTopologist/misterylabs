# CC-SEAL-R1 regressions (working tree = implementation commit d748e9e)

| Check | Command | Result | Baseline (C4) |
|---|---|---|---|
| Full suite | `npx vitest run` | 536 passed, 2 failed (`higher-dimensional/mask-geometry.test.ts`, hollow relief Einstein / Tesla) | Same 2 failures, outside TRIAD (missing assets; disclosed since R1B) |
| TRIAD tests | `npx vitest run src/instruments/triad` | 271/271 passed (C4 259 + 12 presentation-contract tests) | 259 |
| Typecheck | `npx tsc --noEmit -p tsconfig.app.json` | 24 error lines, identical to C4; the only TRIAD line is the pre-existing `ui/Viewport.tsx(602,20)` TS2352 | 24 |
| Lint (all) | `npx eslint .` | 38 problems | 38 |
| Lint (TRIAD) | `npx eslint src/instruments/triad` | 7 problems (all pre-existing `prefer-const` in `engine.ts` and `topology.ts`) | 7 |
| Production build | `npx vite build` | built, exit 0 | same |
| R1B reproduction | `npx tsx scripts/triad-cc-r1b-sweep.ts` vs `cc-r1b/outputs/sweep.md`, timing lines excluded | empty diff | empty |
| Default engine | `git diff 8820c3f -- src/instruments/triad/sim/{fields,engine}.ts` | empty | empty |
| Historical archive | `sha256sum -c research/triad/MANIFEST.sha256` (before the seal's README update) | 260/260 files verified | — |
| Seal manifest | `npx tsx research/triad/cc-seal-r1/scripts/seal-manifest.ts --verify` | verified | — |
| Browser smoke test of the refactored card | C4 capture script against a fresh dev server, output to scratch (not archived) | Living Continuum imports 396.6 W (as in C4); mode-D refusal shows the new wording; index 8 stages; mobile no overflow; no page errors | C4 captures |

Logs: `vitest-full.txt`, `vitest-triad.txt`, `tsc.txt`, `eslint-full.txt`, `eslint-triad.txt`, `build.txt` (each ends with its exit code), `r1b-sweep-rerun.md`, `r1b-diff.txt`, `engine-unchanged.txt`.
