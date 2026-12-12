# CC-R2-C2 display resolution convergence (Immersed Field)

Fixture C at engine t = 2.000 s (120 steps of 1/60 s), f = 1.000e+8 Hz, λ_vac = 2.998 m, slice 148.8 m square in the orbit plane, 4000 seeded off-grid points more than 6 m from every source. Errors are relative to the exact kernel at each point: |Ẽ| and |⟨S⟩| as |display − exact|/exact; phase arg(Ẽ·n̂) and the in-plane ⟨S⟩ direction as absolute angles. Phase statistics use only points where the exact |Ẽ·n̂| exceeds 1e-3 of the local |Ẽ| (the phaseQuality low-amplitude criterion: where the phase is defined).


## Vacuum

| cells per side | cell (m) | cells per λ | phase cells flagged (low / unresolved) | |Ẽ| nearest p50 / p95 | |Ẽ| bilinear p50 / p95 | phase nearest p50 / p95 (°) | phase bilinear-complex p50 / p95 (°) | |⟨S⟩| bilinear p50 / p95 | ⟨S⟩ direction bilinear p50 / p95 (°) | ms |
|---|---|---|---|---|---|---|---|---|---|---|
| 51 | 2.976 | 1.0 | 0.8 % / 81.6 % | 1.2e-1 / 5.8e-1 | 9.7e-2 / 4.9e-1 | 82.2 / 171.2 | 92.4 / 172.0 | 2.5e-1 / 2.4e+0 | 8.4 / 52.7 | 7 |
| 76 | 1.984 | 1.5 | 0.8 % / 98.5 % | 8.7e-2 / 5.4e-1 | 7.3e-2 / 4.6e-1 | 51.9 / 135.6 | 60.8 / 165.5 | 1.9e-1 / 1.9e+0 | 6.5 / 50.7 | 13 |
| 101 | 1.488 | 2.0 | 1.0 % / 98.4 % | 7.0e-2 / 4.9e-1 | 5.4e-2 / 4.0e-1 | 38.0 / 104.3 | 21.5 / 67.8 | 1.4e-1 / 1.5e+0 | 5.3 / 46.6 | 17 |
| 151 | 0.992 | 3.0 | 1.0 % / 93.4 % | 4.7e-2 / 3.9e-1 | 3.0e-2 / 3.1e-1 | 25.5 / 68.5 | 4.6 / 12.7 | 8.2e-2 / 8.4e-1 | 3.0 / 31.6 | 30 |
| 201 | 0.744 | 4.0 | 0.9 % / 39.7 % | 3.5e-2 / 2.9e-1 | 1.8e-2 / 2.0e-1 | 19.1 / 50.9 | 1.9 / 5.3 | 5.1e-2 / 5.4e-1 | 1.8 / 22.4 | 58 |
| 251 | 0.595 | 5.0 | 0.9 % / 17.8 % | 2.8e-2 / 2.4e-1 | 1.2e-2 / 1.4e-1 | 14.7 / 40.9 | 0.9 / 2.9 | 3.5e-2 / 3.4e-1 | 1.3 / 16.6 | 82 |
| 301 | 0.496 | 6.0 | 0.9 % / 11.3 % | 2.3e-2 / 1.9e-1 | 8.5e-3 / 9.9e-2 | 12.1 / 33.4 | 0.6 / 1.8 | 2.6e-2 / 2.5e-1 | 0.9 / 11.9 | 119 |
| 401 | 0.372 | 8.1 | 0.9 % / 5.8 % | 1.9e-2 / 1.6e-1 | 5.0e-3 / 5.5e-2 | 9.4 / 24.2 | 0.3 / 1.0 | 1.5e-2 / 1.4e-1 | 0.5 / 7.5 | 212 |

## Dry-air Drude, n_e = 1.0e+15 m⁻³

| cells per side | cell (m) | cells per λ | phase cells flagged (low / unresolved) | |Ẽ| nearest p50 / p95 | |Ẽ| bilinear p50 / p95 | phase nearest p50 / p95 (°) | phase bilinear-complex p50 / p95 (°) | |⟨S⟩| bilinear p50 / p95 | ⟨S⟩ direction bilinear p50 / p95 (°) | ms |
|---|---|---|---|---|---|---|---|---|---|---|
| 51 | 2.976 | 1.0 | 2.5 % / 77.9 % | 8.6e-2 / 4.1e-1 | 1.6e-2 / 3.1e-1 | 83.7 / 169.7 | 92.4 / 171.2 | 4.7e-2 / 9.6e-1 | 1.7 / 28.1 | 6 |
| 76 | 1.984 | 1.5 | 2.5 % / 96.8 % | 5.7e-2 / 3.6e-1 | 1.1e-2 / 2.8e-1 | 52.1 / 128.5 | 61.0 / 165.1 | 3.0e-2 / 6.7e-1 | 1.4 / 27.2 | 9 |
| 101 | 1.488 | 2.0 | 2.8 % / 96.6 % | 4.6e-2 / 3.1e-1 | 9.3e-3 / 2.6e-1 | 39.6 / 97.6 | 22.9 / 64.8 | 2.3e-2 / 5.6e-1 | 1.1 / 25.0 | 14 |
| 151 | 0.992 | 3.0 | 2.5 % / 91.4 % | 3.0e-2 / 2.3e-1 | 5.5e-3 / 1.8e-1 | 26.5 / 64.0 | 5.0 / 12.5 | 1.2e-2 / 3.5e-1 | 0.6 / 16.6 | 33 |
| 201 | 0.744 | 4.0 | 2.6 % / 21.9 % | 2.3e-2 / 1.9e-1 | 3.5e-3 / 1.3e-1 | 19.8 / 48.0 | 1.9 / 5.1 | 8.0e-3 / 2.4e-1 | 0.4 / 11.1 | 51 |
| 251 | 0.595 | 5.0 | 2.5 % / 8.0 % | 1.8e-2 / 1.5e-1 | 2.3e-3 / 8.9e-2 | 15.8 / 37.6 | 1.1 / 2.8 | 5.1e-3 / 1.6e-1 | 0.3 / 8.2 | 79 |
| 301 | 0.496 | 6.0 | 2.5 % / 4.9 % | 1.5e-2 / 1.2e-1 | 1.6e-3 / 6.0e-2 | 13.0 / 31.5 | 0.6 / 1.8 | 3.8e-3 / 1.2e-1 | 0.2 / 5.8 | 119 |
| 401 | 0.372 | 8.1 | 2.5 % / 2.4 % | 1.2e-2 / 9.3e-2 | 1.0e-3 / 3.6e-2 | 9.8 / 23.0 | 0.3 / 0.8 | 2.2e-3 / 6.7e-2 | 0.1 / 3.5 | 222 |

Reading: the kernel itself is exact at every node (C1 benchmarks); these tables measure how well a finite grid represents the field BETWEEN nodes. Nearest-cell display error falls only as O(cell) and stays large for the phase until ≈ 10 cells per λ; bilinear reconstruction converges as O(cell²). The C1 default (≈ 3 cells per λ) satisfied Nyquist but not display convergence for phase. CC-R2-C2 raises the Bureau grid to ≥ 5 cells per λ (≤ 256 per side) and masks phase where it is undefined or locally unresolved.
