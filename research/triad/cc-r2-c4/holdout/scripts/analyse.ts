/** CC-R2-C4: judge ../outputs/holdout.json against the pre-registered criteria; writes ../outputs/holdout.md. */
import { readFileSync, writeFileSync } from "node:fs";
type Row = Record<string, any>;
const { rows } = JSON.parse(readFileSync(new URL("../outputs/holdout.json", import.meta.url), "utf8")) as { rows: Row[] };
const out: string[] = [];
const L = (s = "") => out.push(s);
const pct = (v: number | null) => (v === null || v === undefined || !Number.isFinite(v) ? "—" : `${(100 * v).toFixed(2)} %`);
const sph = rows.filter((r) => r.kind === "sphere");
const spd = rows.filter((r) => r.kind === "spheroid");
L("# CC-R2-C4 holdout results (judged against PREREGISTRATION.md)\n");
L("## 1. Sphere matrix, every variant\n");
L("Columns: in-domain flag uses |m| ≤ 1.6 and |m|kd ≤ 0.5 (C3 domain, unchanged); criteria apply at ≥ 16 cells. RMS interior = RMS over cells of |E_DDA − E_Mie|/|E0| (macroscopic cell field vs Mie internal field at the cell centre); bulk = cells with all 6 neighbours occupied; surface = the rest.\n");
L("| case | m | x | n | variant | self term | N | |m|kd | in domain | ΔQ_ext | ΔQ_sca | ΔQ_abs | RMS interior | RMS bulk | RMS surface | worst cell (surface?) | near field max |");
L("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const r of sph) L(`| ${r.id} | ${r.m[0]}${r.m[1] ? ` − ${-r.m[1]}j` : ""} | ${r.x} | ${r.n} | ${r.variant} | ${r.polarizability} | ${r.N} | ${r.absMkd.toFixed(3)} | ${r.inDomain ? "yes" : "no"} | ${pct(r.dQext)} | ${pct(r.dQsca)} | ${pct(r.dQabs)} | ${pct(r.rmsInterior)} | ${pct(r.rmsBulk)} | ${pct(r.rmsSurface)} | ${pct(r.worstCell)} (${r.worstIsSurface ? "S" : "B"}) | ${pct(r.nearFieldMax)} |`);

L("\n## 2. Verdicts, CM + radiation reaction (the C3 baseline)\n");
const judged = sph.filter((r) => r.polarizability === "cm-rr" && r.n >= 16 && r.inDomain);
const fails: string[] = [];
const crit = (name: string, ok: (r: Row) => boolean, val: (r: Row) => string) => {
  const bad = judged.filter((r) => !ok(r));
  L(`- **${name}**: ${judged.length - bad.length}/${judged.length} pass.` + (bad.length ? ` FAIL: ${bad.map((r) => `${r.id} n${r.n} [${r.variant}] ${val(r)}`).join("; ")}` : ""));
  if (bad.length) fails.push(name);
};
crit("Q_ext within 2 %", (r) => Math.abs(r.dQext) <= 0.02, (r) => pct(r.dQext));
crit("Q_abs within 3 % (where Q_abs/Q_ext ≥ 0.05)", (r) => r.dQabs === null || Math.abs(r.dQabs) <= 0.03, (r) => pct(r.dQabs));
crit("Q_sca within 3 %", (r) => Math.abs(r.dQsca) <= 0.03, (r) => pct(r.dQsca));
crit("interior RMS local field ≤ 10 %", (r) => r.rmsInterior <= 0.1, (r) => pct(r.rmsInterior));
crit("near field (r = 1.5a, 2a) pointwise ≤ 3 %", (r) => r.nearFieldMax <= 0.03, (r) => pct(r.nearFieldMax));
// invariance
L("\n### Invariance (spread of Q_ext over the 7 variants, per case and resolution; criterion ≤ 1 %)\n");
L("| case | n | in domain | spread CM-RR | spread LDR |");
L("|---|---|---|---|---|");
let invFail = 0, invN = 0;
for (const id of [...new Set(sph.map((r) => r.id))]) for (const n of [16, 24]) {
  const g = (p: string) => sph.filter((r) => r.id === id && r.n === n && r.polarizability === p).map((r) => r.dQext);
  const spread = (a: number[]) => Math.max(...a) - Math.min(...a);
  const dom = sph.find((r) => r.id === id && r.n === n)!.inDomain;
  const s = spread(g("cm-rr"));
  if (dom) { invN++; if (s > 0.01) invFail++; }
  L(`| ${id} | ${n} | ${dom ? "yes" : "no"} | ${pct(s)} | ${pct(spread(g("ldr")))} |`);
}
L(`\n- **Invariance ≤ 1 %**: ${invN - invFail}/${invN} in-domain (case, n) groups pass.`);
if (invFail) fails.push("invariance");
L("\n### Out-of-domain probes (reported, not judged)\n");
for (const r of sph.filter((r) => r.polarizability === "cm-rr" && r.n >= 16 && !r.inDomain)) L(`- ${r.id} n${r.n} [${r.variant}]: |m|kd ${r.absMkd.toFixed(3)}, ΔQ_ext ${pct(r.dQext)}, RMS ${pct(r.rmsInterior)}`);

L("\n## 3. Worst cells (the C3 \"30 % surface cell\")\n");
const worst = sph.filter((r) => r.polarizability === "cm-rr");
const surfShare = worst.filter((r) => r.worstIsSurface).length / worst.length;
L(`- The worst cell is a surface cell in ${(100 * surfShare).toFixed(0)} % of ${worst.length} CM-RR runs.`);
L(`- Worst-cell error: min ${pct(Math.min(...worst.map((r) => r.worstCell)))}, median ${pct(worst.map((r) => r.worstCell).sort((a, b) => a - b)[Math.floor(worst.length / 2)])}, max ${pct(Math.max(...worst.map((r) => r.worstCell)))}.`);
const ratio = worst.map((r) => r.rmsSurface / r.rmsBulk);
L(`- RMS surface / RMS bulk: median ${ratio.sort((a, b) => a - b)[Math.floor(ratio.length / 2)].toFixed(2)}.`);
L("- By resolution (base variant, CM-RR): " + [...new Set(worst.map((r) => r.id))].map((id) => `${id}: ` + [12, 16, 24].map((n) => { const r = worst.find((q) => q.id === id && q.n === n && q.factor === "base")!; return `n${n} worst ${pct(r.worstCell)} / surface RMS ${pct(r.rmsSurface)} / bulk RMS ${pct(r.rmsBulk)}`; }).join(", ")).join("; "));

L("\n## 4. Spheroids (Rayleigh, analytic depolarization factors by numerical quadrature; criterion ≤ 3 % with ≥ 8 thin-axis cells)\n");
L("| case | axes | tilt | n | thin-axis cells | polarization | self term | L | ΣL | ΔC_ext | judged | pass |");
L("|---|---|---|---|---|---|---|---|---|---|---|---|");
let sF = 0, sN = 0;
for (const r of spd) {
  const pass = Math.abs(r.dCext) <= 0.03;
  if (r.judged && r.polarizability === "cm-rr") { sN++; if (!pass) sF++; }
  L(`| ${r.id} | ${r.axes.join(":")} | ${r.tilt}° | ${r.n} | ${r.thinCells.toFixed(1)} | ${r.polarization} | ${r.polarizability} | ${r.L.toFixed(5)} | ${r.Lsum.toFixed(6)} | ${pct(r.dCext)} | ${r.judged ? "yes" : "report only"} | ${r.judged ? (pass ? "PASS" : "FAIL") : "—"} |`);
}
L(`\n- **Spheroid C_ext ≤ 3 % (judged, CM-RR)**: ${sN - sF}/${sN} pass.`);
if (sF) fails.push("spheroid");

L("\n## 5. LDR vs CM-RR (decision rule 2)\n");
const pairs = sph.filter((r) => r.polarizability === "cm-rr" && r.n >= 16 && r.inDomain).map((a) => [a, sph.find((b) => b.polarizability === "ldr" && b.id === a.id && b.n === a.n && b.variant === a.variant)!]);
const better = pairs.filter(([a, b]) => Math.abs(b.dQext) < Math.abs(a.dQext)).length;
const maxA = Math.max(...pairs.map(([a]) => Math.abs(a.dQext))), maxB = Math.max(...pairs.map(([, b]) => Math.abs(b.dQext)));
const rmsA = Math.max(...pairs.map(([a]) => a.rmsInterior)), rmsB = Math.max(...pairs.map(([, b]) => b.rmsInterior));
const sp = spd.filter((r) => r.polarizability === "cm-rr").map((a) => [a, spd.find((b) => b.polarizability === "ldr" && b.id === a.id && b.n === a.n && b.polarization === a.polarization)!]);
const spBetter = sp.filter(([a, b]) => Math.abs(b.dCext) < Math.abs(a.dCext)).length;
L(`- Sphere variants (in domain, ≥ 16 cells): LDR reduces |ΔQ_ext| in ${better}/${pairs.length} (${((100 * better) / pairs.length).toFixed(0)} %).`);
L(`- Largest |ΔQ_ext|: CM-RR ${pct(maxA)}, LDR ${pct(maxB)}. Largest interior RMS: CM-RR ${pct(rmsA)}, LDR ${pct(rmsB)}.`);
L(`- Spheroids: LDR reduces |ΔC_ext| in ${spBetter}/${sp.length}.`);
const consistent = better / pairs.length >= 0.8 && maxB <= maxA && rmsB <= rmsA;
L(`- **Verdict: ${consistent ? "consistent improvement (rule 2 met)" : "NOT a consistent improvement: it improves selected cases only (rule 2 not met). CM-RR stays the default."}**`);

L("\n## 6. Overall\n");
L(fails.length ? `Pre-registered criteria failed: ${fails.join(", ")}. See the FAIL entries above.` : "All pre-registered criteria passed for in-domain cases. The domain is NOT expanded (pre-registration).");
writeFileSync(new URL("../outputs/holdout.md", import.meta.url), out.join("\n") + "\n");
console.log(out.filter((l) => !l.startsWith("|")).join("\n"));
