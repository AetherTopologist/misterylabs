# CC-R3-A The Living Continuum, stage A — evidence

Model: ρc ∂T/∂t = ∇·(k∇T) + q in a stationary material (finite volume on cubic voxels, θ-scheme, Jacobi-PCG). Benchmarks use the declared synthetic fixture ρ = 1000 kg/m³, c = 1000 J/(kg·K), k = 1 W/(m·K) (α = 1e-6 m²/s). Acceptance criteria were declared in thermal.test.ts before the solver was run; they are repeated in each section.

## 1. Uniform heating of an insulated body (exact: T = T0 + q t/(ρc))

- θ = 1: max relative error 3.375e-13; deposited 2.400e+5 J, ΔU 2.400e+5 J, boundary 0.000e+0 J, closure -2.910e-10 J → PASS
- θ = 0.5: max relative error 1.569e-12; deposited 2.400e+5 J, ΔU 2.400e+5 J, boundary 0.000e+0 J, closure 1.749e-8 J → PASS

## 2. One-dimensional sinusoidal decay (exact: T = e^{−απ²t/L²} sin(πx/L), Dirichlet 0 at both faces), t = one e-folding

| spatial (CN, 4000 steps) cells | L∞ error | observed order |
|---|---|---|
| 10 | 2.991e-3 | — |
| 20 | 7.542e-4 | 1.99 |
| 40 | 1.890e-4 | 2.00 |
| 80 | 4.727e-5 | 2.00 |

Spatial order ≥ 1.8: PASS

| temporal steps (200 cells) | BE L∞ error | BE order | CN L∞ error | CN order |
|---|---|---|---|---|
| 10 | 1.767e-2 | — | 2.993e-4 | — |
| 20 | 9.017e-3 | 0.97 | 6.909e-5 | 2.12 |
| 40 | 4.559e-3 | 0.98 | 1.160e-5 | 2.57 |
| 80 | 2.295e-3 | 0.99 | 2.774e-6 | 2.06 |

BE order ≥ 0.9: PASS; CN order ≥ 1.8: PASS (CN at many steps reaches the spatial-error floor of 200 cells, so the order is read at the coarse end).

## 3. Gaussian heat diffusion in 3D (free-space solution, insulated box ≥ 3.7 σ0 from the centre)

| σ0 / h | cells | L∞ error / initial peak | energy drift ΔU / U0 |
|---|---|---|---|
| 2 | 4913 | 1.165e-2 | 2.615e-13 |
| 3 | 12167 | 5.110e-3 | 8.541e-13 |
| 4 | 29791 | 2.846e-3 | 8.141e-13 |

σ0 = 4h within 2 %: PASS; the error falls roughly as h² with σ0/h.

## 4. Steady conduction through a slab

- Linear profile (T = 0 and 100 K faces): max deviation 1.421e-14 K → PASS; face heat flow 1.953e-1 W vs k ΔT A / L = 1.953e-1 W (rel 0.000e+0) → PASS

| uniform source, cold faces: cells | L∞ error vs q x (L − x)/(2k) | order |
|---|---|---|
| 8 | 1.953e+0 | — |
| 16 | 4.883e-1 | 2.00 |
| 32 | 1.221e-1 | 2.00 |
| 64 | 3.052e-2 | 2.00 |

Parabola order ≥ 1.8: PASS

## 5. Energy conservation (mixed Dirichlet / convective / insulated faces, time-dependent heating)

- θ = 1: deposited 4.500e+6 J, ΔU 3.138e+6 J, boundary out 1.363e+6 J, closure -1.839e-7 J (relative -4.087e-14) → PASS
- θ = 0.5: deposited 4.500e+6 J, ΔU 3.148e+6 J, boundary out 1.352e+6 J, closure -5.509e-7 J (relative -1.224e-13) → PASS

## Thermal qualification: PASS (all criteria)

## 6. One-way electromagnetic → thermal coupling (permitted only after §1–5 pass)

EM snapshot: mode B sphere a = 1 m, x = 1 (f = 47.7 MHz), ε = 2.25 − 0.1j (prescribed), 16 cells across, N = 2176; qualification **QUALIFIED**.
Declared field scale E0 = 1000 V/m (|E0| scales q as E0²; the EM solution is linear). Imported power E0² Σ q d³ = 3.966e+2 W; EM ledger E0² C_abs(cell-field) I = 3.966e+2 W (rel 9.992e-15).
Thermal fixture (declared, synthetic): ρ = 1000 kg/m³, c = 1000 J/(kg·K), k = 0.5 W/(m·K); exposed faces convect to 300 K with h = 10 W/(m²·K). Initial T = 300 K. No feedback of T into ε.

| time | steps | max ΔT (K) | mean ΔT (K) | deposited EM energy (J) | thermal energy change (J) | boundary heat out (J) | closure (J) |
|---|---|---|---|---|---|---|---|
| 1 h | 12 | 4.404e-1 | 3.306e-1 | 1.428e+6 | 1.385e+6 | 4.328e+4 | 1.026e-6 |
| 24 h | 48 | 9.941e+0 | 5.553e+0 | 3.427e+7 | 2.326e+7 | 1.101e+7 | -9.567e-5 |
| 24 h | 96 | 9.941e+0 | 5.553e+0 | 3.427e+7 | 2.326e+7 | 1.101e+7 | -4.417e-5 |
| 720 h | 120 | 3.647e+1 | 1.523e+1 | 1.028e+9 | 6.378e+7 | 9.643e+8 | 4.370e-5 |

Reading (MODEL): the deposited electromagnetic energy, the stored thermal energy and the boundary heat flow are computed separately; their difference is the numerical closure. The 24 h row at 48 vs 96 steps measures time-step sensitivity. Temperatures are those of the declared synthetic fixture under a declared E0; they are not predictions for air, for the TRIAD operating point or for any real material. Nothing moves; nothing ionizes; ε is unchanged.
