/** CC-SEAL-R1 seal manifest: protected solver files, qualification tests, presentation contracts and archived evidence,
 *  each with SHA-256 at the seal. Run from the repository root:
 *    npx tsx research/triad/cc-seal-r1/scripts/seal-manifest.ts            (write SEAL-MANIFEST.json)
 *    npx tsx research/triad/cc-seal-r1/scripts/seal-manifest.ts --verify   (exit 1 if any protected file changed)  */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const T = "src/instruments/triad";
const sha = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");
const sim = (f: string[]) => f.map((x) => `${T}/sim/${x}`);
const groups: Record<string, string[]> = {
  "A.solvers": [
    ...sim(["engine.ts", "fields.ts", "qed.ts", "airframe.ts", "types.ts", "store.ts", "intent.ts", "topology.ts", "symmetry.ts", "harmonics.ts", "qualify.ts", "sampling.ts",
      "presets.ts", "experimentRun.ts", "experimentHost.ts", "runResult.ts", "medium.ts", "collisions.ts", "phys.ts", "immersed.ts", "immersedCompare.ts", "interface.ts",
      "dipoleBoundary.ts", "boundaryView.ts", "mie.ts", "volumeIntegral.ts", "finiteRegion.ts", "finiteRegionCompare.ts", "finiteRegionDiagnostics.ts", "finiteRegionView.ts",
      "thermal.ts", "livingContinuum.ts", "constitutiveSnapshot.ts", "bureau.ts", "ledger.ts", "domains.ts", "research.ts"]),
    `${T}/ui/finiteRegion.worker.ts`,
  ],
  "B.qualification-tests": [...readdirSync(`${T}/sim`).filter((f) => f.endsWith(".test.ts")).sort().map((f) => `${T}/sim/${f}`), `${T}/presentation/contract.test.ts`],
  "C.presentation-contract": ["contract.ts", "registry.ts", "adapters.ts", "runner.ts", "validate.ts", "index.ts"].map((f) => `${T}/presentation/${f}`),
  "E.coordinated": ["FieldBureau.tsx", "FiniteRegionCard.tsx", "BoundaryCard.tsx", "ImmersedCard.tsx", "rideControl.test.ts"].map((f) => `${T}/ui/${f}`),
};
const evidence = readdirSync("research/triad").filter((d) => d.startsWith("cc-") && d !== "cc-seal-r1").sort();
const listDir = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listDir(join(d, e.name)) : [join(d, e.name)]));
const dirHash = (d: string) => { const h = createHash("sha256"); for (const f of listDir(d).sort()) h.update(`${f}\0${sha(f)}\n`); return h.digest("hex"); };

const build = () => ({
  seal: "triad.seal/CC-SEAL-R1",
  presentationContract: "triad.presentation/1.0.0",
  snapshotSchema: "triad.constitutive-region/0.2",
  baseline: { parentEvidenceTip: "798b10a", implementationCommit: "d748e9e", branch: "ccr-34f5446e-480y3b-seal-r1", defaultEngineUnchangedSince: "8820c3f" },
  rule: "A and B: scientific owner only; C: owned by science, consumed by presentation; E: coordinated changes; evidence: append-only (research/triad/MANIFEST.sha256)",
  groups: Object.fromEntries(Object.entries(groups).map(([g, files]) => [g, files.map((f) => { if (!existsSync(f)) throw new Error(`missing ${f}`); return { path: f, sha256: sha(f) }; })])),
  evidence: evidence.map((d) => ({ folder: `research/triad/${d}`, files: listDir(`research/triad/${d}`).length, treeSha256: dirHash(`research/triad/${d}`) })),
});

const out = "research/triad/cc-seal-r1/SEAL-MANIFEST.json";
if (process.argv.includes("--verify")) {
  const old = JSON.parse(readFileSync(out, "utf8"));
  const now = build();
  const bad: string[] = [];
  for (const [g, files] of Object.entries(old.groups as Record<string, { path: string; sha256: string }[]>))
    for (const f of files) { const n = (now.groups as Record<string, { path: string; sha256: string }[]>)[g]?.find((x) => x.path === f.path); if (!n || n.sha256 !== f.sha256) bad.push(`${g}: ${f.path}`); }
  for (const e of old.evidence) { const n = now.evidence.find((x) => x.folder === e.folder); if (!n || n.treeSha256 !== e.treeSha256) bad.push(`evidence: ${e.folder}`); }
  console.log(bad.length ? `CHANGED since the seal:\n${bad.join("\n")}` : "seal verified: no protected file or evidence folder changed");
  process.exit(bad.length ? 1 : 0);
} else {
  const m = build();
  writeFileSync(out, JSON.stringify(m, null, 1) + "\n");
  console.log(Object.entries(m.groups).map(([g, f]) => `${g}: ${f.length} files`).join("\n") + `\nevidence folders: ${m.evidence.length}`);
}
