# TRIAD research archive (CC-R0 to CC-SEAL-R1)

This folder holds the **historical evidence** behind the TRIAD continuum-coupling review checkpoints: reports, raw outputs, the scripts that produced them, and UI captures.

**Historical, not current.** Nothing in this folder is imported by the application, built, linted or tested. It records what was run and observed at each checkpoint. When a report and the current code disagree, the code at the named commit is authoritative for that checkpoint, and the current branch is authoritative for current behaviour.

Files were copied byte-for-byte from the working scratch area of the Claude Code session that produced them. The contents were not edited. Checksums are in `MANIFEST.sha256`.

## Checkpoints

| Phase | Kind | Code baseline | Code candidate | Branch (remote) | Folder |
|---|---|---|---|---|---|
| CC-R0 | Read-only independent review | `6c4909dca19ce04e8d2bdb913a5bd0412135a116` (main at the time, PR #51) | none (no code change) | none | `cc-r0/` |
| CC-R1A | Static vs spatio-temporal C3 symmetry qualification | `6c4909d` | `b25b9373ec224ca6f2d17ec425f0002218926b9f` (tree `f1d0ab9f5bb14b47c0343abaeafd059e496cc393`) | `ccr-34f5446e-480y3b` | `cc-r1a/` |
| CC-R1B | Angular harmonic spectroscopy and scale qualification | `b25b937` | `daf15854c2ff098a0605ae39d8de5351a5b4fd5f`, then `65a00e2c165bc50faa7c262dc2607a333d82ca62` (tree `af9e45063ecce563f4bcb87c333e33b8656f1318`) | `ccr-34f5446e-480y3b-r1b` | `cc-r1b/` |
| CC-R2-D0 | Medium Gate design review (no code change) | `65a00e2` | none | none | `cc-r2-d0/` |
| CC-R2-A | Medium Gate: read-only constitutive diagnostics | `65a00e2` | archive `c0a6e5f`, implementation `471fc63`, evidence `08983c8` | `ccr-34f5446e-480y3b-r2a` | `cc-r2-a/` |
| CC-R2-B | Material data qualification: collision data, averaging, energy-loss bounds, completeness | `08983c8` | implementation `8643e9a`, evidence commit adding `cc-r2-b/` | `ccr-34f5446e-480y3b-r2b` | `cc-r2-b/` |
| CC-R2-C1 | The Immersed Field: separate homogeneous-medium dipole kernel (supporting experiment) | `fc43453` (implementation checkpoint `8643e9a`) | implementation `ff3c676`, then evidence commit adding `cc-r2-c1/` | `ccr-34f5446e-480y3b-r2c1` | `cc-r2-c1/` |
| CC-R2-C2 | The Boundary: planar interfaces, layered continua, dipole over a half-space (supporting experiment) | `e6c789e` (implementation checkpoint `ff3c676`) | implementation commit, then evidence commit adding `cc-r2-c2/` | `ccr-34f5446e-480y3b-r2c2` | `cc-r2-c2/` |
| CC-R2-C3 | The Finite Region: Mie sphere, coupled-dipole finite-region solver, geometries, reduced-size TRIAD integration, Mie Maxwell stress; R3-D0, lane and xPRIMEray designs | `8820c3f` | Mie `b96e441` + evidence `64aa579`; DDA `b717b21`; then evidence commit adding the rest of `cc-r2-c3/` | `ccr-34f5446e-480y3b-r2c3` | `cc-r2-c3/` |
| CC-R2-C4 / CC-R3-A | Pre-registered holdout (FAILED; label narrowed post hoc), LDR, surface-cell study, scalability, Finite Region Bureau card + Molecular Choir, stress force and torque, thermal stage A, experiment index, snapshot export | `b40e00a` | pre-registration `98c31dd`; implementation `932770a`, `ae4a419`; then evidence commit adding `cc-r2-c4/` and `cc-r3-a/` | `ccr-34f5446e-480y3b-r2c4` | `cc-r2-c4/`, `cc-r3-a/` |
| CC-SEAL-R1 | Scientific baseline freeze, presentation contract `triad.presentation/1.0.0`, Grok handoff, metric-engineering designs (DMAH register, metric lab, pressure differential, Engineering Gap); no new physics | `798b10a` | implementation `d748e9e`, then evidence commit adding `cc-seal-r1/` | `ccr-34f5446e-480y3b-seal-r1` | `cc-seal-r1/` |

This archive was committed on `ccr-34f5446e-480y3b-r2a`, on top of `65a00e2`, *before* any CC-R2-A implementation commit. Later CC-R2-A evidence goes in `cc-r2-a/`, committed separately.

## Contents

```
cc-seal-r1/ TRIAD-CC-SEAL-R1_report.md, README.md (index), scientific-baseline-inventory.md, qualification-matrix.md,
            ownership-map.md, presentation-contract.md + contract/examples/ (validated payloads), grok-handoff.md,
            master-roadmap.md, SEAL-MANIFEST.json (verify: npx tsx research/triad/cc-seal-r1/scripts/seal-manifest.ts
            --verify), metric/ (DMAH register, wormholes, metric-lab design, pressure differential, Engineering Gap,
            references, gap-scales script + output), regression/ (SUMMARY.md plus logs)
cc-r2-c4/   TRIAD-CC-R2-C4_report.md, ride-map.md, holdout/ (PREREGISTRATION.md committed before any run;
            scripts holdout.ts, analyse.ts, surface.ts, posthoc.ts; outputs holdout.md/json, surface.md,
            posthoc.md), force/ (force.ts → force.md), scalability/ (scaling.ts → scaling.md), captures/
            (ui-r2c4-1..10 png/txt, browser-check.txt), scripts/shot-r2c4.cjs (takes the output directory as its
            argument; needs the preinstalled Playwright and a fresh dev server on 127.0.0.1:5179), regression/
            (SUMMARY.md plus logs). tsx scripts use repository-relative imports: run from the repo root with
            `npx tsx research/triad/cc-r2-c4/<part>/scripts/<name>.ts`.
cc-r3-a/    README.md, outputs/r3a.md (thermal benchmarks + one-way EM → thermal run), scripts/r3a-evidence.ts
cc-r2-c3/   TRIAD-CC-R2-C3_report.md, c3a-mie/ (miepython reference numbers + evidence script), c3b-volume-integral/
            (convergence, geometries, feasibility, TRIAD q-class study), designs/ (C2 reconciliation, R3-D0 Living
            Continuum, xPRIMEray contract, Finite Region card, ride map), lanes/ (Natário, Temporal Crystal), regression/
cc-r0/      TRIAD-CC-R0_report.md, scripts/ (C3 symmetry probes c3*.ts)
cc-r1a/     TRIAD-CC-R1A_report.md, beforeafter.md (legacy symmetry before/after table),
            captures/ (Field Bureau panel PNG + panel text), captures-superseded/ (first capture attempt,
            replaced because sticky elements overlapped the panel), scripts/
cc-r1b/     TRIAD-CC-R1B_report.md, captures/ (7 PNG + panel text), outputs/ (sweep.md, null A/B,
            centroid, reflection, performance, mobile check, h2.out), scripts/
cc-r2-a/    TRIAD-CC-R2-A_report.md, outputs/ (operating-point.md, r1b-sweep-rerun.md, triad-tests.txt, perf-node.txt),
            captures/ (ui-r2a-1..6 png/txt, browser-check.txt), scripts/ (shot-r2a.cjs, cost-r2a.ts).
            shot-r2a.cjs must be run from a directory where require('playwright') resolves to the preinstalled
            Playwright (the repo pins another version), against a freshly started dev server (HMR duplicates modules).
cc-r2-b/    TRIAD-CC-R2-B_report.md, data-meta/ (LXCat process inventory and group references: METADATA ONLY,
            no cross-section values; LXCat forbids third-party redistribution), outputs/ (rates-compare.md,
            reconcile-en.md, sensitivity.md, r1b-sweep-rerun.md, triad-tests.txt, perf-node.txt), captures/
            (ui-r2b-1..7, browser-check.txt), scripts/ (relative-import tsx scripts; cost-r2b.ts and shot-r2b.cjs
            use absolute paths like their R2-A counterparts). User-downloaded data go in cc-r2-b/data-cache/
            (git-ignored).
cc-r2-c1/   TRIAD-CC-R2-C1_report.md (13 deliverables, R2-C2 interface design note), outputs/ (closure.md,
            compare.md, source-models.md, perf-node.txt, triad-tests.txt, regressions.txt, r1b-sweep-rerun.md),
            captures/ (ui-r2c1-1..7 png/txt, browser-check.txt), scripts/ (closure.ts, compare.ts,
            source-models.ts, perf.ts: repository-relative imports, run from the repo root with
            `npx tsx research/triad/cc-r2-c1/scripts/<name>.ts`; shot-r2c1.cjs takes the output directory as its
            argument and needs the preinstalled Playwright and a fresh dev server on 127.0.0.1:5179).
            No external data were retrieved and no external terms were accepted in this phase.
cc-r2-c2/   TRIAD-CC-R2-C2_report.md (15 deliverables, C3 architecture note), outputs/ (planar.md, dipole.md,
            convergence.md, nulls-floor.md, reconcile-ring.md, symmetry-boundary.md, perf.md, regressions.txt,
            triad-tests.txt, tsc/eslint/build logs, r1b-sweep-rerun.md, r1b-sweep-diff.txt), captures/
            (ui-r2c2-1..12 png/txt, browser-check.txt), scripts/ (repository-relative tsx scripts, run from the repo
            root with `npx tsx research/triad/cc-r2-c2/scripts/<name>.ts`; shot-r2c2.cjs takes the output directory
            as its argument, needs a fresh dev server on 127.0.0.1:5179, and uses the preinstalled Chromium at
            /opt/pw-browsers/chromium when present, overridable with TRIAD_CHROME). No external data were retrieved
            and no external terms were accepted in this phase.
cc-r2-d0/   TRIAD-CC-R2-D0_design_report.md, outputs/calc.out (benchmark and operating-point numbers),
            scripts/ (calc.ts, delivered.ts)
```

## Running the historical scripts

- The scripts contain the **absolute paths** they were run with: `/home/user/misterylabs/...` for the repository and `/tmp/claude-0/s/464313787232/scratchpad/...` for scratch. To re-run one, check out the commit named for its phase and fix the paths.
- Before/after and performance scripts in `cc-r1a/scripts` and `cc-r1b/scripts` import "baseline" copies of TRIAD modules. Those copies were not archived because git reproduces them exactly:
  - `scratchpad/baseline/{topology,fields,qed}.ts` = `git show 6c4909d:src/instruments/triad/sim/<file>.ts`
  - `scratchpad/r1a_src/{topology,symmetry,fields,qed}.ts` = `git show b25b937:src/instruments/triad/sim/<file>.ts`
- Runners:
  - `node --experimental-strip-types` for scripts whose imports end in `.ts`.
  - `npx vite-node` for scripts that import the engine.
  - `node` with the preinstalled Playwright for the `shot*.cjs` capture scripts, which need a dev server on `127.0.0.1:5179` (`npx vite --host 127.0.0.1 --port 5179`).
- The R1B sweep can be reproduced from the repository itself with `npx tsx scripts/triad-cc-r1b-sweep.ts`. Its output should match `cc-r1b/outputs/sweep.md` except the elapsed-time figures.

## Notes on individual artifacts

- `cc-r1b/outputs/h2.out` is an *intermediate* run from before the R1B performance fixes and before the sweep was cut down to one fixture. The final tables are `sweep.md`.
- `cc-r1b/captures/*` were regenerated after the `65a00e2` holds-test fix, so they show `65a00e2` text.
- `cc-r1b/outputs/perf-browser.txt` and `perf-node.txt` were measured at `daf1585`. The only change in `65a00e2` is a string in the spectroscopy card plus a test.
- `cc-r1a/captures-superseded/` is kept for completeness. It is not evidence for any claim in the R1A report.
- The D0 report's ν_m ≈ 5×10⁹ p[Torr] s⁻¹ collision-frequency scaling came from non-peer-reviewed patent text. CC-R2-A carries it only as a provisional, illustrative assumption.

## Historical artifacts that are not accessible

| Artifact | Status |
|---|---|
| Screenshots supplied with the CC-R0 and CC-R1A briefs (social-media posts quoted as motivating claims) | Not on disk in the session that built this archive; not recoverable from here. Their content is described in the R0 and R1A reports. |
| Screenshot supplied with the long-horizon addendum (a public post about the Natário warp metric) | Present only in the session upload area. Not archived because it is third-party content; its text is quoted in the session. |
| Raw stdout of the CC-R0 probes (`c3*.ts`) | Never saved to files; the key numbers are quoted in the R0 report. Re-runnable against `6c4909d`. |
| Raw stdout of CC-R1A `probe*.ts`, `engine-default.ts`, `cost.ts` | Never saved to files; numbers quoted in the R1A report. `beforeafter.md` is the saved before/after table. |
| Raw stdout of CC-R1B `h1.ts` (synthetic modes) | Never saved; numbers quoted in the R1B report and asserted in `harmonics.test.ts`. |
| CC-R1B abandoned second dev server on an R1A worktree | Abandoned (duplicate React through a symlinked `node_modules`); left no artifact. The same-page A/B in `perf-browser.txt` replaced it. |
| Dev-server logs | Omitted (not evidence). |
| Session transcripts | Not archived (they contain account context). |
| LXCat cross-section values (CC-R2-B) | Never retrieved: the output page requires human verification, which was not bypassed. Even if retrieved, LXCat terms forbid redistribution. Only process metadata is archived. |
| Milloy, Reid & Crompton (1975) full text (CC-R2-B) | Not accessible from this environment (publisher challenge page); abstract and Crossref metadata only. |
| Saved LXCat HTML pages used by `cc-r2-b/scripts/lxcat-inventory.py` | Not archived (LXCat site content); the derived inventory is. |
