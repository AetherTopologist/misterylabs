# CC-SEAL-R1: scientific baseline seal and handoff

Start with `TRIAD-CC-SEAL-R1_report.md`.

| File | Brief section |
|---|---|
| `scientific-baseline-inventory.md` | §2 inventory, tiers, terminology changes |
| `qualification-matrix.md` | §2 per-observable qualification |
| `presentation-contract.md`; `contract/examples/` | §3 contract and example payloads |
| `ownership-map.md` | §4 ownership classes A–E, extension rules |
| `metric/dmah-register.md` | §5 Distributed Metric Actuator Hypothesis register |
| `metric/hard-problem-of-wormholes.md` | §6 forward and inverse paths |
| `metric/metric-laboratory-design.md` | §7 metric laboratory contract; warpax review |
| `metric/pressure-differential.md` | §8 pressure and friction analogies, transport-axis differentials |
| `metric/engineering-gap-instrument.md`; `metric/outputs/gap-scales.md` | §9 Engineering Gap instrument and scales |
| `metric/references.md` | references with verification status |
| `grok-handoff.md` | §10 experience architecture |
| `master-roadmap.md` | §11 roadmap R1–R8, gates, blockers |
| `SEAL-MANIFEST.json` | §12 protected files and evidence hashes |
| `regression/` | §12 regression evidence |
| `scripts/` | `examples.ts`, `seal-manifest.ts` |

**Running the scripts.** Every script uses repository-relative imports. Run from the repository root:

```
npx tsx research/triad/cc-seal-r1/scripts/examples.ts
npx tsx research/triad/cc-seal-r1/scripts/seal-manifest.ts --verify
npx tsx research/triad/cc-seal-r1/metric/scripts/gap-scales.ts
```

`seal-manifest.ts` without `--verify` rewrites the manifest. Do that only at a new seal.
