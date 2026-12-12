# CC-R2-C2 planar interface and layered-continuum evidence

f = 100 MHz (λ0 = 2.9979 m), μ_r = 1, exp(+jωt) peak phasors, passive branch Im k_z ≤ 0. All coefficients in the tangential-E basis unless stated.

## 1. Gate C2-A benchmark matrix (maximum error over the listed sweep)

| benchmark | reference | sweep | max error |
|---|---|---|---|
| identical media | Γ = 0 | TE/TM, 0–89.9° | 0.00e+0 |
| normal incidence | (n1 − n2)/(n1 + n2) = −0.2 | TE/TM | 5.55e-17 |
| oblique incidence | Hecht r_s, t_s, r_p, t_p (p in field-amplitude basis) | 3 index pairs × 4 angles | 8.88e-16 |
| Brewster | R_TM(θ_B = 56.3099°) = 0 | vacuum → n = 1.5 | 4.62e-33 |
| total internal reflection | |Γ| = 1, arg Γ_TE = 2 atan(κ/k_z1), arg Γ_TM = π + 2 atan(κ ε1/(k_z1 ε2)) | n 1.5 → 1, 45/60/80° | 1.78e-15 |
| PEC | Γ = −1, K_f = 2E0/η0 (normal) | TE/TM | 5.09e-10 (constants floor 4.7e-10) |
| good-conductor limit | ε = 1 − 1e14 j → Γ → −1 | TE 30° | 1.73e-7 |
| negative ε = −3 | R = 1, T = 0 | TE/TM 0–70° | 2.22e-16 |

### Lossy half-space ledger (power entering at z = 0 vs absorbed within 20 intensity decay lengths by quadrature)

| medium | pol | θ | R | T = flux entering | absorbed to depth (quadrature) | flux remaining at depth | residual |
|---|---|---|---|---|---|---|---|
| absorbing 2.25 − 0.25j | TE | 0° | 0.041355 | 9.586446e-1 | 9.586446e-1 | 1.98e-9 | -4.55e-10 |
| absorbing 2.25 − 0.25j | TE | 40° | 0.079475 | 9.205248e-1 | 9.205248e-1 | 1.90e-9 | -4.37e-10 |
| absorbing 2.25 − 0.25j | TE | 80° | 0.543400 | 4.565999e-1 | 4.565999e-1 | 9.41e-10 | -2.17e-10 |
| absorbing 2.25 − 0.25j | TM | 0° | 0.041355 | 9.586446e-1 | 9.586446e-1 | 1.98e-9 | 1.36e-15 |
| absorbing 2.25 − 0.25j | TM | 40° | 0.014955 | 9.850448e-1 | 9.850448e-1 | 2.03e-9 | 7.96e-15 |
| absorbing 2.25 − 0.25j | TM | 80° | 0.238059 | 7.619412e-1 | 7.619412e-1 | 1.57e-9 | -1.07e-15 |
| provisional dry-air Drude (n_e = 1e15, PRESCRIBED) | TE | 0° | 0.000176 | 9.998240e-1 | 9.998240e-1 | 2.06e-9 | -4.74e-10 |
| provisional dry-air Drude (n_e = 1e15, PRESCRIBED) | TE | 40° | 0.000510 | 9.994900e-1 | 9.994900e-1 | 2.06e-9 | -4.74e-10 |
| provisional dry-air Drude (n_e = 1e15, PRESCRIBED) | TE | 80° | 0.102816 | 8.971839e-1 | 8.971839e-1 | 1.85e-9 | -4.26e-10 |
| provisional dry-air Drude (n_e = 1e15, PRESCRIBED) | TM | 0° | 0.000176 | 9.998240e-1 | 9.998240e-1 | 2.06e-9 | 4.80e-15 |
| provisional dry-air Drude (n_e = 1e15, PRESCRIBED) | TM | 40° | 0.000016 | 9.999842e-1 | 9.999842e-1 | 2.06e-9 | -2.83e-15 |
| provisional dry-air Drude (n_e = 1e15, PRESCRIBED) | TM | 80° | 0.088212 | 9.117876e-1 | 9.117876e-1 | 1.88e-9 | 2.73e-15 |
| strong 4 − 4j | TE | 0° | 0.204687 | 7.953129e-1 | 7.953129e-1 | 1.64e-9 | -3.77e-10 |
| strong 4 − 4j | TE | 40° | 0.295228 | 7.047722e-1 | 7.047722e-1 | 1.45e-9 | -3.34e-10 |
| strong 4 − 4j | TE | 80° | 0.757463 | 2.425371e-1 | 2.425371e-1 | 5.00e-10 | -1.15e-10 |
| strong 4 − 4j | TM | 0° | 0.204687 | 7.953129e-1 | 7.953129e-1 | 1.64e-9 | -5.31e-17 |
| strong 4 − 4j | TM | 40° | 0.125585 | 8.744154e-1 | 8.744154e-1 | 1.80e-9 | 2.00e-15 |
| strong 4 − 4j | TM | 80° | 0.178370 | 8.216304e-1 | 8.216304e-1 | 1.69e-9 | 2.03e-15 |

### Grazing conditioning (absorbing 2.25 − 0.25j)

| pol | 90° − θ (rad) | R | T | BC residual |ΔE_t| / local |E| | ledger residual / T |
|---|---|---|---|---|---|
| TE | 1.00e-3 | 0.996480650048 | 3.52e-3 | 1.07e-14 | -4.74e-10 |
| TE | 1.00e-6 | 0.999996474448 | 3.53e-6 | 3.50e-11 | -4.74e-10 |
| TE | 1.00e-9 | 0.999999996474 | 3.53e-9 | 1.76e-8 | -4.74e-10 |
| TE | 1.00e-12 | 0.999999999996 | 3.53e-12 | 4.86e-5 | -4.74e-10 |
| TM | 1.00e-3 | 0.992012285074 | 7.99e-3 | 6.86e-17 | 3.36e-15 |
| TM | 1.00e-6 | 0.999991980251 | 8.02e-6 | 1.06e-16 | 6.25e-15 |
| TM | 1.00e-9 | 0.999999991980 | 8.02e-9 | 4.61e-17 | 3.08e-15 |
| TM | 1.00e-12 | 0.999999999992 | 8.02e-12 | 4.51e-17 | 1.34e-15 |

## 2. Gate C2-B slab and multilayer benchmarks

| benchmark | reference | max error |
|---|---|---|
| quarter-wave AR (normal) | R = 0 | 6.70e-32 |
| Fabry–Pérot (n = 2 in vacuum) | Airy T = 1/(1 + F sin² k_z d) | 3.66e-15 |
| frustrated TIR (n 1.5 | gap | 1.5, 60°) | closed form, relative | 2.54e-15 |
| lossless ε = −3 layer | tunnelling closed form, relative | 4.39e-16 |

### Independent energy closure (4-layer lossy stack incl. a lossy negative-ε layer; absorption by quadrature)

Stack: vacuum | 4 − 1j, 0.35 m | dry-Drude 1.000195 − 0.0531j, 2.2 m | −3 − 0.2j, 0.2 m | 2.25 − 0.01j, 1.1 m | glass 2.25.

| pol | θ | R | T | A1 | A2 | A3 | A4 | max |A_j − ΔS_j| | 1 − R − T − ΣA |
|---|---|---|---|---|---|---|---|---|---|
| TE | 0° | 0.525013 | 1.3482e-1 | 2.1948e-1 | 1.0831e-1 | 1.0288e-2 | 2.0880e-3 | 1.04e-10 | -1.61e-10 |
| TE | 30° | 0.513421 | 8.8603e-2 | 3.0372e-1 | 8.5603e-2 | 7.1955e-3 | 1.4562e-3 | 1.44e-10 | -1.89e-10 |
| TE | 65° | 0.734363 | 1.6488e-2 | 1.5942e-1 | 8.7809e-2 | 1.6013e-3 | 3.2105e-4 | 7.56e-11 | -1.18e-10 |
| TM | 0° | 0.525013 | 1.3482e-1 | 2.1948e-1 | 1.0831e-1 | 1.0288e-2 | 2.0880e-3 | 2.10e-14 | -2.05e-14 |
| TM | 30° | 0.408463 | 1.3814e-1 | 3.2412e-1 | 1.1575e-1 | 1.1263e-2 | 2.2703e-3 | 1.48e-15 | 3.39e-15 |
| TM | 65° | 0.141550 | 2.0262e-1 | 3.0673e-1 | 3.2546e-1 | 1.9696e-2 | 3.9460e-3 | 5.46e-15 | -4.44e-15 |

TE closures sit at the repository-constants floor μ0 ε0 c² − 1 = 4.7e-10 (TE pairs μ0 in the flux with ε0 in the dissipation); TM closures reach rounding.

### Quadrature convergence of the absorption integral (TM, 30°, same stack)

| panels × nodes per layer | 1 − R − T − ΣA |
|---|---|
| 1 × 2 | -9.32e-3 |
| 1 × 4 | -1.30e-4 |
| 2 × 4 | 2.86e-7 |
| 4 × 6 | 5.50e-15 |
| 8 × 8 | 1.89e-15 |
| 16 × 12 | 3.89e-15 |
| 24 × 16 | 3.39e-15 |

### Boundary-condition residuals (σ_f = 0, K_f = 0 declared at dielectric interfaces; PEC reports induced σ_f, K_f)

| stack | pol | θ | interface z (m) | |ΔE_t| | |ΔH_t| | |ΔD_n| | |ΔB_n| | PEC |σ_f| (C/m²) | PEC |K_f| (A/m) |
|---|---|---|---|---|---|---|---|---|---|
| 4-layer lossy (above) | TE | 0° | 0.000 | 1.90e-16 | 1.96e-16 | 0.00e+0 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TE | 0° | 0.350 | 1.64e-16 | 7.55e-16 | 0.00e+0 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TE | 0° | 2.550 | 1.41e-16 | 2.97e-16 | 0.00e+0 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TE | 0° | 2.750 | 5.36e-16 | 5.77e-16 | 0.00e+0 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TE | 0° | 3.850 | 4.63e-17 | 3.63e-16 | 0.00e+0 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TE | 70° | 0.000 | 2.36e-16 | 2.79e-16 | 0.00e+0 | 9.86e-17 | — | — |
| 4-layer lossy (above) | TE | 70° | 0.350 | 7.93e-17 | 3.07e-16 | 0.00e+0 | 6.10e-17 | — | — |
| 4-layer lossy (above) | TE | 70° | 2.550 | 3.25e-16 | 8.38e-16 | 0.00e+0 | 2.61e-16 | — | — |
| 4-layer lossy (above) | TE | 70° | 2.750 | 5.53e-16 | 1.08e-15 | 0.00e+0 | 3.54e-16 | — | — |
| 4-layer lossy (above) | TE | 70° | 3.850 | 0.00e+0 | 0.00e+0 | 0.00e+0 | 3.71e-17 | — | — |
| 4-layer lossy (above) | TM | 0° | 0.000 | 3.68e-16 | 2.37e-17 | 0.00e+0 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TM | 0° | 0.350 | 1.49e-16 | 1.32e-16 | 0.00e+0 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TM | 0° | 2.550 | 1.79e-16 | 1.96e-16 | 0.00e+0 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TM | 0° | 2.750 | 4.11e-16 | 6.56e-16 | 0.00e+0 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TM | 0° | 3.850 | 4.63e-17 | 1.87e-16 | 0.00e+0 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TM | 70° | 0.000 | 6.56e-17 | 2.05e-16 | 5.59e-17 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TM | 70° | 0.350 | 1.12e-16 | 2.24e-16 | 9.90e-17 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TM | 70° | 2.550 | 1.31e-16 | 3.80e-17 | 2.55e-17 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TM | 70° | 2.750 | 9.26e-16 | 6.80e-16 | 2.24e-16 | 0.00e+0 | — | — |
| 4-layer lossy (above) | TM | 70° | 3.850 | 2.23e-16 | 6.07e-17 | 1.98e-16 | 0.00e+0 | — | — |
| FTIR 1.5 | 0.5 m vacuum | 1.5 | TE | 0° | 0.000 | 2.12e-17 | 3.06e-16 | 0.00e+0 | 0.00e+0 | — | — |
| FTIR 1.5 | 0.5 m vacuum | 1.5 | TE | 0° | 0.500 | 5.90e-17 | 1.16e-16 | 0.00e+0 | 0.00e+0 | — | — |
| FTIR 1.5 | 0.5 m vacuum | 1.5 | TE | 70° | 0.000 | 1.47e-16 | 1.39e-16 | 0.00e+0 | 2.11e-16 | — | — |
| FTIR 1.5 | 0.5 m vacuum | 1.5 | TE | 70° | 0.500 | 1.43e-16 | 5.54e-17 | 0.00e+0 | 0.00e+0 | — | — |
| FTIR 1.5 | 0.5 m vacuum | 1.5 | TM | 0° | 0.000 | 1.71e-16 | 3.79e-17 | 0.00e+0 | 0.00e+0 | — | — |
| FTIR 1.5 | 0.5 m vacuum | 1.5 | TM | 0° | 0.500 | 0.00e+0 | 0.00e+0 | 0.00e+0 | 0.00e+0 | — | — |
| FTIR 1.5 | 0.5 m vacuum | 1.5 | TM | 70° | 0.000 | 1.76e-16 | 4.06e-16 | 3.12e-16 | 0.00e+0 | — | — |
| FTIR 1.5 | 0.5 m vacuum | 1.5 | TM | 70° | 0.500 | 3.52e-17 | 6.15e-17 | 3.01e-16 | 0.00e+0 | — | — |
| vacuum | 2.25 − 0.1j, 0.6 m | PEC | TE | 0° | 0.000 | 2.94e-16 | 2.77e-16 | 0.00e+0 | 0.00e+0 | — | — |
| vacuum | 2.25 − 0.1j, 0.6 m | PEC | TE | 0° | 0.600 | 0.00e+0 | NaN | NaN | 0.00e+0 | 0.00e+0 | 7.06e-3 |
| vacuum | 2.25 − 0.1j, 0.6 m | PEC | TE | 70° | 0.000 | 3.04e-16 | 2.43e-16 | 0.00e+0 | 2.35e-16 | — | — |
| vacuum | 2.25 − 0.1j, 0.6 m | PEC | TE | 70° | 0.600 | 0.00e+0 | NaN | NaN | 0.00e+0 | 0.00e+0 | 5.10e-3 |
| vacuum | 2.25 − 0.1j, 0.6 m | PEC | TM | 0° | 0.000 | 1.32e-16 | 2.77e-16 | 0.00e+0 | 0.00e+0 | — | — |
| vacuum | 2.25 − 0.1j, 0.6 m | PEC | TM | 0° | 0.600 | 0.00e+0 | NaN | NaN | 0.00e+0 | 0.00e+0 | 7.06e-3 |
| vacuum | 2.25 − 0.1j, 0.6 m | PEC | TM | 70° | 0.000 | 8.25e-17 | 1.82e-15 | 1.60e-16 | 0.00e+0 | — | — |
| vacuum | 2.25 − 0.1j, 0.6 m | PEC | TM | 70° | 0.600 | 0.00e+0 | NaN | NaN | 0.00e+0 | 1.06e-11 | 3.38e-3 |

Residuals are normalized by the larger field magnitude on the two sides (for ΔE_t: |E|; ΔH_t: |H|; ΔD_n: |εE|; ΔB_n: |μH|). At a PEC face only |E_t| (must vanish) and |B_n| (must vanish) are tested; σ_f and K_f are reported, not assumed.

### Stable recursion versus naive transfer matrix (vacuum | 2.25 − 0.25j slab of thickness d | vacuum, TE 30°)

| d (m) | 2 Im(k_z) d | stable T | stable log10 T | naive TMM T |
|---|---|---|---|---|
| 3.00e-1 | 1.11e-1 | 7.57e-1 | -0.121 | 7.57e-1 |
| 3.00e+0 | 1.11e+0 | 3.01e-1 | -0.521 | 3.01e-1 |
| 3.00e+1 | 1.11e+1 | 1.35e-5 | -4.870 | 1.35e-5 |
| 3.00e+2 | 1.11e+2 | 5.90e-49 | -48.229 | 5.90e-49 |
| 3.00e+3 | 1.11e+3 | 0.00e+0 | -481.829 | 0.00e+0 |
| 3.00e+4 | 1.11e+4 | 0.00e+0 | -4817.826 | NaN |
| 3.00e+5 | 1.11e+5 | 0.00e+0 | -48177.793 | NaN |

The naive product of characteristic matrices overflows once |e^{±jk_z d}| exceeds the double range (NaN or a spurious 0 from Inf/Inf); the recursion only multiplies by factors of modulus ≤ 1 and carries log|a| separately, so log10 T stays exact.
