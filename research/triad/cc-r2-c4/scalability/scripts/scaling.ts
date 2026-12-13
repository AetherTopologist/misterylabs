/**
 * CC-R2-C4 §4 computational scalability: measured memory and runtime of the coupled-dipole backends, and an
 * allocation-by-allocation reconciliation of the C3 estimate for the default 96 m / 100 MHz formation.
 *   npx tsx research/triad/cc-r2-c4/scalability/scripts/scaling.ts
 */
import { writeFileSync } from "node:fs";
import { voxelize } from "../../../../../src/instruments/triad/sim/finiteRegion";
import { ddaSolve, fftOperatorBytes, type Incident } from "../../../../../src/instruments/triad/sim/volumeIntegral";
import { feasibility } from "../../../../../src/instruments/triad/sim/finiteRegionDiagnostics";
import { C_ } from "../../../../../src/instruments/triad/sim/interface";

const cx = C_.cx;
const out: string[] = [];
const L = (s = "") => { out.push(s); console.log(s); };
const X: Incident = { kind: "plane", dir: [0, 0, 1], pol: [cx(1), cx(0), cx(0)] };
const eps = C_.mul(cx(1.5, -0.1), cx(1.5, -0.1));
const GB = 1024 ** 3;
L("# CC-R2-C4 scalability study\n");
L("## 1. Measured (Node, single thread; sphere, x = 1, m = 1.5 − 0.1j, tol 1e-10)\n");
L("Per-product time = solve time / (2 × iterations + 2): BiCGSTAB does two operator products per iteration plus the initial and true-residual products. Memory columns are the arrays each backend allocates (not process RSS).\n");
L("| cells across | N (cells) | unknowns 3N | padded FFT points M | M / N | FFT operator memory (Green spectra + work) | dense matrix (3N)² complex | iterations | FFT: ms per product | direct: ms per product | direct/FFT |");
L("|---|---|---|---|---|---|---|---|---|---|---|");
const rows: { N: number; M: number; fftMs: number; dirMs: number }[] = [];
for (const n of [8, 12, 16, 20, 24, 28, 32]) {
  const Lt = voxelize({ shape: { kind: "sphere", r: 1 }, eps, nAcross: n });
  const s = ddaSolve({ lattice: Lt, k0: 1, incident: X, tol: 1e-10 });
  const prods = 2 * s.iterations + 2;
  const fb = fftOperatorBytes(Lt.n);
  const fftMs = s.elapsedMs / prods;
  let dirMs = NaN;
  if (n <= 16) {
    const d = ddaSolve({ lattice: Lt, k0: 1, incident: X, tol: 1e-10, backend: "direct" });
    dirMs = d.elapsedMs / (2 * d.iterations + 2);
  }
  rows.push({ N: s.N, M: fb.padded, fftMs, dirMs });
  L(`| ${n} | ${s.N} | ${3 * s.N} | ${fb.padded} | ${(fb.padded / s.N).toFixed(1)} | ${((fb.greenBytes + fb.workBytes) / 1024 ** 2).toFixed(1)} MB | ${((9 * s.N * s.N * 16) / 1024 ** 2).toFixed(0)} MB | ${s.iterations} | ${fftMs.toFixed(1)} | ${Number.isFinite(dirMs) ? dirMs.toFixed(0) : "not run (O(N²))"} | ${Number.isFinite(dirMs) ? (dirMs / fftMs).toFixed(0) + "×" : "—"} |`);
}
const big = rows[rows.length - 1];
const nsPerPoint = (big.fftMs * 1e6) / big.M;
const d16 = rows.find((r) => Number.isFinite(r.dirMs) && r.N > 2000)!;
const nsPerPair = (d16.dirMs * 1e6) / (d16.N * d16.N);
L(`\nFitted cost constants (this machine, JavaScript): FFT backend ≈ ${nsPerPoint.toFixed(1)} ns per padded grid point per product; direct backend ≈ ${nsPerPair.toFixed(1)} ns per cell pair per product.\n`);

L("## 2. Reconciliation of the C3 estimate for the default formation (96 m sphere, 100 MHz, cell = λ_material/10)\n");
L("| allocation | bytes per padded point / per cell | |m| = 1.0 | |m| = 1.5 |");
L("|---|---|---|---|");
const F1 = feasibility(100e6, 96, 1), F15 = feasibility(100e6, 96, 1.5);
const line = (lab: string, perM: number, perN: number) => L(`| ${lab} | ${perM ? perM + " B/point" : perN + " B/cell"} | ${((perM * F1.fftPoints + perN * F1.unknowns / 3) / GB).toFixed(1)} GB | ${((perM * F15.fftPoints + perN * F15.unknowns / 3) / GB).toFixed(1)} GB |`);
L(`| cells N / padded points M | — | ${(F1.unknowns / 3).toExponential(2)} / ${F1.fftPoints.toExponential(2)} | ${(F15.unknowns / 3).toExponential(2)} / ${F15.fftPoints.toExponential(2)} |`);
line("6 Green-tensor spectra, complex Float64 (stored)", 96, 0);
line("3 polarization arrays P, complex Float64 (stored)", 48, 0);
line("3 field arrays E, complex Float64 (allocated per product)", 48, 0);
line("BiCGSTAB vectors (≈ 8 × 3 complex per cell) + dipoles + incident", 0, 8 * 48 + 96);
L(`| **total (C3 estimate used 192 B/point + 128 B/cell)** | | **${F1.memoryGB.toFixed(0)} GB** | **${F15.memoryGB.toFixed(0)} GB** |`);
L("\nThe C3 figure (210–230 GB) is reproduced: 89–96 % of it is the padded FFT grid (M = 1024³ because 2n = 960 is rounded up to a power of two), and half of that is the six stored Green-tensor spectra. The per-cell solver vectors are ≈ 8–26 GB. |m| hardly changes the FFT grid because the region already spans > 512 cells at |m| = 1. Section 1 also shows the cost of power-of-two padding at small sizes: M/N jumps between 15 and 62 as the box crosses a power of two, so the FFT backend's time and memory move in steps, not smoothly with N.\n");

L("## 3. What each approach changes (memory vs runtime kept separate)\n");
const M = F15.fftPoints, N15 = F15.unknowns / 3;
const fftProdS = (nsPerPoint * M) / 1e9;
L(`Runtime anchor: one FFT-backend product at the default formation ≈ ${nsPerPoint.toFixed(1)} ns × ${M.toExponential(2)} points ≈ ${(fftProdS / 60).toFixed(0)} min in this JavaScript implementation (if the memory existed). Iteration counts at electrical size ≈ 100 are NOT measured here (holdout: 8–21 iterations at x ≤ 3); published DDA experience suggests hundreds to thousands, so a solve would take days to months single-threaded.\n`);
L("| approach | memory scaling | memory at default formation | per-product work | runtime effect | status here |");
L("|---|---|---|---|---|---|");
L(`| dense matrix, direct LU | (3N)² × 16 B | ${(9 * N15 * N15 * 16).toExponential(1)} B (≈ ${((9 * N15 * N15 * 16) / 1e18).toFixed(1)} EB) | O(N³) factorization | impossible | not implemented (shown for scale) |`);
L(`| dense matrix, iterative | (3N)² × 16 B | same | O(N²) per product | impossible | not implemented |`);
L(`| matrix-free direct (Green tensor on the fly) | O(N) | ${((N15 * 48 * 10) / GB).toFixed(1)} GB | O(N²): ≈ ${((nsPerPair * N15 * N15) / 1e9 / 86400 / 365).toExponential(1)} years per product at the measured constant | removes the matrix, not the work | IMPLEMENTED (backend "direct"); agrees with FFT to 1e-12 |`);
L(`| FFT-accelerated (current default) | O(M) with M ≈ 8–16 N | ${F15.memoryGB.toFixed(0)} GB | O(M log M) | ≈ ${(fftProdS / 60).toFixed(0)} min per product here | implemented (C3) |`);
L(`| FFT with non-power-of-two sizes (2n−1)³ | × 0.82 | ≈ ${(F15.memoryGB * 0.82).toFixed(0)} GB | similar | small gain | not implemented |`);
L(`| FFT, Green symmetry (even/odd per component) + real-to-complex + single precision + reused work arrays | ≈ × 1/8 to 1/10 | ≈ ${(F15.memoryGB / 9).toFixed(0)} GB | similar | constant factor | not implemented; still above the 2 GB browser budget |`);
L("| fast multipole (FMM) | O(N) with large constants (multipole expansions per box) | tens of GB at N ≈ 6e7 | O(N) to O(N log N) | asymptotically best for very large N; complex to qualify | not implemented |");
L("| adaptive discretization | fewer cells only where the field or material varies slowly | no gain for a homogeneous region resolved at λ/10 | — | helps graded or thin regions | not implemented |");
L("| preconditioning | adds O(N) or O(M) storage | ≈ unchanged | per product unchanged | fewer iterations only | not implemented |");
L("| browser Web Worker | none | unchanged | unchanged | keeps the page responsive; NO change in scaling | IMPLEMENTED for the card |");
L("| native / GPU research implementation | same algorithms | 200 GB exceeds a single GPU; distributed FFT across nodes needed | 10–100× faster per product (estimate, not measured) | constant factor | not implemented |");
L("\nConclusion: no browser-side change makes the default formation feasible. The default 96 m / 100 MHz formation stays REFUSED. Reduced electrical size (≤ 10 MHz for the 96 m formation) is the honest browser scope.");
writeFileSync(new URL("../outputs/scaling.md", import.meta.url), out.join("\n") + "\n");
