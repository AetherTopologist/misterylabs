# CC-R2-C4 scalability study

## 1. Measured (Node, single thread; sphere, x = 1, m = 1.5 − 0.1j, tol 1e-10)

Per-product time = solve time / (2 × iterations + 2): BiCGSTAB does two operator products per iteration plus the initial and true-residual products. Memory columns are the arrays each backend allocates (not process RSS).

| cells across | N (cells) | unknowns 3N | padded FFT points M | M / N | FFT operator memory (Green spectra + work) | dense matrix (3N)² complex | iterations | FFT: ms per product | direct: ms per product | direct/FFT |
|---|---|---|---|---|---|---|---|---|---|---|
| 8 | 280 | 840 | 4096 | 14.6 | 0.8 MB | 11 MB | 10 | 2.7 | 44 | 16× |
| 12 | 912 | 2736 | 32768 | 35.9 | 6.0 MB | 114 MB | 10 | 12.5 | 458 | 37× |
| 16 | 2176 | 6528 | 32768 | 15.1 | 6.0 MB | 650 MB | 10 | 12.7 | 2654 | 208× |
| 20 | 4224 | 12672 | 262144 | 62.1 | 48.0 MB | 2450 MB | 10 | 133.7 | not run (O(N²)) | — |
| 24 | 7208 | 21624 | 262144 | 36.4 | 48.0 MB | 7135 MB | 10 | 134.5 | not run (O(N²)) | — |
| 28 | 11536 | 34608 | 262144 | 22.7 | 48.0 MB | 18276 MB | 10 | 127.3 | not run (O(N²)) | — |
| 32 | 17256 | 51768 | 262144 | 15.2 | 48.0 MB | 40892 MB | 10 | 133.0 | not run (O(N²)) | — |

Fitted cost constants (this machine, JavaScript): FFT backend ≈ 507.4 ns per padded grid point per product; direct backend ≈ 560.4 ns per cell pair per product.

## 2. Reconciliation of the C3 estimate for the default formation (96 m sphere, 100 MHz, cell = λ_material/10)

| allocation | bytes per padded point / per cell | |m| = 1.0 | |m| = 1.5 |
|---|---|---|---|
| cells N / padded points M | — | 1.73e+7 / 1.07e+9 | 5.83e+7 / 1.07e+9 |
| 6 Green-tensor spectra, complex Float64 (stored) | 96 B/point | 96.0 GB | 96.0 GB |
| 3 polarization arrays P, complex Float64 (stored) | 48 B/point | 48.0 GB | 48.0 GB |
| 3 field arrays E, complex Float64 (allocated per product) | 48 B/point | 48.0 GB | 48.0 GB |
| BiCGSTAB vectors (≈ 8 × 3 complex per cell) + dipoles + incident | 480 B/cell | 7.7 GB | 26.0 GB |
| **total (C3 estimate used 192 B/point + 128 B/cell)** | | **213 GB** | **229 GB** |

The C3 figure (210–230 GB) is reproduced: 89–96 % of it is the padded FFT grid (M = 1024³ because 2n = 960 is rounded up to a power of two), and half of that is the six stored Green-tensor spectra. The per-cell solver vectors are ≈ 8–26 GB. |m| hardly changes the FFT grid because the region already spans > 512 cells at |m| = 1. Section 1 also shows the cost of power-of-two padding at small sizes: M/N jumps between 15 and 62 as the box crosses a power of two, so the FFT backend's time and memory move in steps, not smoothly with N.

## 3. What each approach changes (memory vs runtime kept separate)

Runtime anchor: one FFT-backend product at the default formation ≈ 507.4 ns × 1.07e+9 points ≈ 9 min in this JavaScript implementation (if the memory existed). Iteration counts at electrical size ≈ 100 are NOT measured here (holdout: 8–21 iterations at x ≤ 3); published DDA experience suggests hundreds to thousands, so a solve would take days to months single-threaded.

| approach | memory scaling | memory at default formation | per-product work | runtime effect | status here |
|---|---|---|---|---|---|
| dense matrix, direct LU | (3N)² × 16 B | 4.9e+17 B (≈ 0.5 EB) | O(N³) factorization | impossible | not implemented (shown for scale) |
| dense matrix, iterative | (3N)² × 16 B | same | O(N²) per product | impossible | not implemented |
| matrix-free direct (Green tensor on the fly) | O(N) | 26.0 GB | O(N²): ≈ 6.0e+1 years per product at the measured constant | removes the matrix, not the work | IMPLEMENTED (backend "direct"); agrees with FFT to 1e-12 |
| FFT-accelerated (current default) | O(M) with M ≈ 8–16 N | 229 GB | O(M log M) | ≈ 9 min per product here | implemented (C3) |
| FFT with non-power-of-two sizes (2n−1)³ | × 0.82 | ≈ 187 GB | similar | small gain | not implemented |
| FFT, Green symmetry (even/odd per component) + real-to-complex + single precision + reused work arrays | ≈ × 1/8 to 1/10 | ≈ 25 GB | similar | constant factor | not implemented; still above the 2 GB browser budget |
| fast multipole (FMM) | O(N) with large constants (multipole expansions per box) | tens of GB at N ≈ 6e7 | O(N) to O(N log N) | asymptotically best for very large N; complex to qualify | not implemented |
| adaptive discretization | fewer cells only where the field or material varies slowly | no gain for a homogeneous region resolved at λ/10 | — | helps graded or thin regions | not implemented |
| preconditioning | adds O(N) or O(M) storage | ≈ unchanged | per product unchanged | fewer iterations only | not implemented |
| browser Web Worker | none | unchanged | unchanged | keeps the page responsive; NO change in scaling | IMPLEMENTED for the card |
| native / GPU research implementation | same algorithms | 200 GB exceeds a single GPU; distributed FFT across nodes needed | 10–100× faster per product (estimate, not measured) | constant factor | not implemented |

Conclusion: no browser-side change makes the default formation feasible. The default 96 m / 100 MHz formation stays REFUSED. Reduced electrical size (≤ 10 MHz for the 96 m formation) is the honest browser scope.
