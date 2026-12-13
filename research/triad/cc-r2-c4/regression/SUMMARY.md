# CC-R2-C4 regressions (run on the working tree committed unchanged as implementation commit ae4a419)

| Check | Command | Result | Baseline (C3) |
|---|---|---|---|
| full suite | `npx vitest run` | 524 passed, 2 failed (`higher-dimensional/mask-geometry.test.ts`, hollow relief Einstein/Tesla) | same 2 pre-existing failures, outside TRIAD |
| TRIAD tests | `npx vitest run src/instruments/triad` | 259/259 passed | — |
| typecheck | `npx tsc --noEmit -p tsconfig.app.json` | 24 error lines; the only TRIAD line is the pre-existing `ui/Viewport.tsx(602,20)` TS2352 | 24 |
| lint (all) | `npx eslint .` | 38 problems | 38 |
| lint (TRIAD) | `npx eslint src/instruments/triad` | 7 problems | 7 |
| production build | `npx vite build` | built, exit 0 (chunk-size warning only) | same |
| R1B reproduction | `npx tsx scripts/triad-cc-r1b-sweep.ts` vs `cc-r1b/outputs/sweep.md`, timing lines excluded | empty diff (`r1b-diff.txt`, 0 lines; output `r1b-sweep-rerun.md`) | empty |
| default engine | `git diff 8820c3f -- src/instruments/triad/sim/{fields,engine}.ts` | empty | empty |

Logs: `vitest-full.txt`, `vitest-triad.txt`, `tsc.txt`, `eslint-full.txt`, `eslint-triad.txt`, `build.txt` (each ends with the exit code), `r1b-diff.txt`, `r1b-sweep-rerun.md`, `engine-unchanged.txt`.
