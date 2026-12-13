/** CC-R2-C4 POST-HOC subset: holdout sphere rows with |m| ≤ 1.6 and |m|kd ≤ 0.3, n ≥ 16, CM-RR.
 *  This is NOT a holdout validation: the threshold 0.3 was chosen AFTER seeing holdout.json, to label the UI
 *  domain honestly. It must be re-tested on fresh cases before it is called qualified.
 *   npx tsx research/triad/cc-r2-c4/holdout/scripts/posthoc.ts */
import { readFileSync, writeFileSync } from "node:fs";
const { rows } = JSON.parse(readFileSync(new URL("../outputs/holdout.json", import.meta.url), "utf8"));
const absm = (m: any) => (typeof m === "number" ? Math.abs(m) : Math.hypot(m.re ?? m[0], m.im ?? m[1]));
const s = rows.filter((r: any) => r.kind === "sphere" && r.polarizability === "cm-rr" && r.n >= 16 && r.absMkd <= 0.3 && r.inDomain);
const mx = (f: (r: any) => number) => Math.max(...s.map(f));
const pct = (v: number) => (100 * v).toFixed(2) + " %";
const ids = [...new Set(s.map((r: any) => `${r.id} n${r.n}`))];
const out = [
  "# CC-R2-C4 post-hoc subset |m|kd ≤ 0.3 (NOT holdout-validated)\n",
  "The pre-registered C4 holdout FAILED (see holdout.md §6). After seeing those results the Bureau's qualified label was narrowed from |m|kd ≤ 0.5 to |m|kd ≤ 0.3. This file reports how the already-run holdout rows behave inside that narrower label. Because the threshold was chosen with knowledge of these rows, this is a description, not a validation.\n",
  `Rows: ${s.length} CM-RR sphere variants, n ≥ 16 (groups: ${ids.join(", ")}).\n`,
  "| quantity | max over subset | pre-registered criterion | met within subset? |", "|---|---|---|---|",
  `| abs ΔQ_ext | ${pct(mx((r) => Math.abs(r.dQext)))} | 2 % | ${mx((r) => Math.abs(r.dQext)) <= 0.02 ? "yes" : "no"} |`,
  `| abs ΔQ_sca | ${pct(mx((r) => Math.abs(r.dQsca ?? 0)))} | 3 % | ${mx((r) => Math.abs(r.dQsca ?? 0)) <= 0.03 ? "yes" : "no"} |`,
  `| interior RMS local field | ${pct(mx((r) => r.rmsInterior))} | 10 % | ${mx((r) => r.rmsInterior) <= 0.1 ? "yes" : "no"} |`,
  `| near field pointwise (1.5a, 2a) | ${pct(mx((r) => r.nearFieldMax))} | 3 % | ${mx((r) => r.nearFieldMax) <= 0.03 ? "yes" : "no"} |`,
  `| worst cell (surface) | ${pct(mx((r) => r.worstCell))} | not a criterion | — |`,
  "\nConsequence for the UI: inside the label, cross sections and interior RMS are reported as qualified for |m| ≤ 1.6, |m|kd ≤ 0.3, ≥ 16 cells; near fields and individual surface cells are explicitly NOT qualified. A fresh holdout is required (recommended next checkpoint).",
];
writeFileSync(new URL("../outputs/posthoc.md", import.meta.url), out.join("\n") + "\n");
console.log(out.join("\n"));
