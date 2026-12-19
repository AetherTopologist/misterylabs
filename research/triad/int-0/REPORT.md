# INT-0 integration acceptance report

The rehearsal in [INTEGRATION.md](../p-2/INTEGRATION.md) was executed on `triad-int-0` only. The conflict ledger is [LEDGER.md](LEDGER.md). `main` was not merged into, and nothing was deployed.

Merge parents: `6163e660ade8792d993fc9be0b0b927b0013229e` and `e0a9e268861eced93c88f2b7512dcc4a21de3ee0`. Merge commit: `48410009fe3778e10ac025d93da271ca24e51986`.

## What the merge kept

From main: Atlas, Babel / Liminal Grey, Pauli the Exclusioner, EVERT, PRIME, Flat Moon, Commit Radar.

From P-2: the sealed TRIAD stack and the one-aircraft observatory (six sheets, HUD, expanded transport, metric sketches).

The only shared edit was `src/App.tsx`. Both the nested triad route and the Liminal Grey and EVERT routes remain. See the ledger.

## Solver comparison

71 sealed paths match `52648846bde42da5c595cb5b1d2983b8ab7145c6`. The sim tree, the presentation contract, and `finiteRegion.worker.ts` have an empty diff against that commit. Nothing in the merge wrote hypothesis state back into a solver.

## Checks

| Check | Result |
|---|---|
| `npx tsx research/triad/cc-seal-r1/scripts/seal-manifest.ts --verify` | pass. No protected file or evidence folder changed. |
| `npx vitest run src/instruments/triad --testTimeout 20000` | 25 files, 276 passed. Same count as P-2. |
| `npx vitest run --testTimeout 20000` | 84 files passed, 1 file failed. 574 passed, 2 failed. See baseline below. |
| `npx tsc --noEmit` | pass, empty output. |
| `npx eslint .` | exit 1. 23 errors, 17 warnings. All inherited. See baseline below. |
| `npm run build` | pass, 46.5s, 3711 modules. Pre-existing chunk-size warning and the old browserslist database note. `dist/` is gitignored. |

The suites used `--testTimeout 20000`, as on P-2, because the matrix-free C4 case can exceed the repo's 5s default when the machine is loaded. It was not the failure in this run. The default 5s timeout was not re-proven.

## Browser

Production preview `http://127.0.0.1:4181/misterylabs/`. Desktop 1440×900 and mobile 390×844. No page errors. No horizontal overflow on the captured pages (`scrollWidth` equaled `clientWidth`).

| Surface | Evidence |
|---|---|
| Atlas | `desktop-atlas`, `mobile-atlas`. Links to interactive atlas, TRIAD, PRIME, and Flat Moon are in the page. |
| Atlas cenotaph world | `desktop-atlas-cenotaph`, `mobile-atlas-cenotaph`. Canvas mounted. |
| PRIME | `desktop-prime`, `mobile-prime`. Gap readout present. |
| Flat Moon | `desktop-flat-moon`, `mobile-flat-moon`. |
| EVERT | `desktop-evert`, `mobile-evert`. |
| Pauli / Cenotaph | Gate `desktop-pauli-gate`. After "Start — enter the nave": `desktop-pauli-cenotaph` (prompt "Speak with the guardian"). `mobile-pauli-cenotaph`. |
| TRIAD door and journey | `desktop-triad-door`, `desktop-journey` (Enter opens formation). `mobile-triad-door`. |
| Six sheets | Journey, Formation, Fields, Material, Metric, Laboratory. Sheet captures: formation, fields (perpendicular sample absent, stated as not computed), material, metric, laboratory. |
| Alcubierre | `desktop-metric-alcubierre`. Label: prescribed sketch, separate clock, not produced by the orbs, not a vacuum-energy density. |
| Natário | `desktop-metric-natario` and Parting the Waters `desktop-waters` (`data-p1-chapter=waters`, label begins "NATÁRIO SLIDE"). `mobile-metric`. |
| Vacuum bore | Fresh HUD has no bore line. Button starts "Vacuum bore graphic off". After the toggle: `aria-pressed=true`, HUD says the hypothesis is on and the graphic is on the Metric sheet. `desktop-vacuum-bore`. |
| Expanded transport | Play → `running` at T+0.2s. Pause → `paused` at T+0.8s. Stop stays `paused` at T+0.8s (no rewind). Escape removes `[data-p2-expand]` and the `is-full` class. Same Escape result on mobile. `desktop-expanded`, `mobile-expanded`. |
| Laboratory | `/observatory/triad/bureau` sets the sheet to laboratory. Experiment record and the Field topology summary (not the Null A/B run) are on the sheet. `desktop-laboratory`, `mobile-laboratory`. |

On a 390×844 screen the Journey "Enter the observatory" control is in the sheet below the viewport (document y ≈ 1379). That is the P-2 column order, not a new overlap. Horizontal overflow is zero.

## New failures

None from the merge.

## Known baseline, not introduced here

1. Full-suite failures, both parents, file unchanged by either: `src/instruments/higher-dimensional/mask-geometry.test.ts` cannot open `/workspace/attachments/EinsteinMask_Decimate013.glb` or `TeslaMask_Decimate010.glb` in this sandbox. The other tests in that file ran. This is a missing local fixture, not a TRIAD or merge defect.
2. `eslint .` already fails on both parents. Findings sit in files identical to P-2, to main, or to both. The sealed `engine.ts` / `topology.ts` `prefer-const` errors are inside the seal and were not edited. The two Journey hook warnings are the P-2 experience files, absent on main, unchanged by this merge. `src/App.tsx` is not in the lint output.
3. Vite's chunk-size warning (ObservatoryFrame remains about 829 kB) and the stale caniuse-lite notice. Not "fixed" in this rehearsal.
4. `stderr` from jsdom `getContext` during atlas pavilion tests. Those tests still passed.

## Not done

Not merged to `main`. No pull request. No GitHub Pages deploy. `SEAL-MANIFEST.json` was not regenerated.

## Recommended release steps

1. Mister Y accepts this branch's pictures and the ledger.
2. Merge `triad-int-0` into `main` with a merge commit. Do not rebase the seal away. Do not force-push.
3. Let the existing Pages workflow deploy from that `main` push. It builds; it does not run the test suite.
4. Do not edit sealed solvers to silence eslint, and do not treat the missing mask GLBs as a TRIAD regression.
