# CC-R2-C1 vacuum versus homogeneous-medium comparison

Fixture C: engine.sources() after the vacuum energy budget, f = 1.00e+8 Hz, ring R = 48 m, 3 live sources, |p| = 3.912e-8, 3.912e-8, 3.912e-8 C·m, phases -0.0°, 120.0°, 240.0°. The SAME impressed moments are used in every medium (fixed-moment semantics, model A); they are not power-qualified in any medium other than vacuum.

## 1. Media and propagation constants

| medium | ε_r | k (m⁻¹) | η (Ω) | 1/α field (m) | 1/(2α) intensity (m) | kind | provenance |
|---|---|---|---|---|---|---|---|
| Vacuum | 1.000000 + 0.00e+0j | 2.0958 − 0.00e+0j | 376.73 + 0.00j | ∞ | ∞ | lossless propagating | exact |
| Neutral dry air (SL) | 1.000546 + 0.00e+0j | 2.0964 − 0.00e+0j | 376.63 + 0.00j | ∞ | ∞ | lossless propagating | ITU-R P.453 dry term at 288.15 K, 101 325 Pa: ε_r = 1.000546. Neutral absorption not modelled. |
| Lossless dielectric ε_r = 4 | 4.000000 + 0.00e+0j | 4.1917 − 0.00e+0j | 188.37 + 0.00j | ∞ | ∞ | lossless propagating | Prescribed analytic reference (not air). |
| Absorbing ε_r = 2.25 − 0.25j | 2.250000 − 2.50e-1j | 3.1486 − 1.74e-1j | 250.00 + 13.85j | 5.73e+0 | 2.87e+0 | absorbing | Prescribed analytic reference (not air). |
| Dry-air Drude, n_e = 1.0e+15 m⁻³ | 1.000195 − 5.31e-2j | 2.0968 − 5.57e-2j | 376.30 + 9.99j | 1.80e+1 | 8.98e+0 | absorbing | PROVISIONAL: ν from Milloy, Reid & Crompton, Aust. J. Phys. 28, 231 (1975), doi:10.1071/PH750231 (dry, 294 K, abstract-level verification); n_e PRESCRIBED, not generated; ε_bg ITU-R P.453. |
| Humid-air Drude, n_e = 1.0e+15 m⁻³ | 1.000535 − 9.50e-3j | 2.0964 − 9.95e-3j | 376.62 + 1.79j | 1.00e+2 | 5.02e+1 | absorbing | PROVISIONAL: ν from Milloy, Reid & Crompton, Aust. J. Phys. 28, 231 (1975), doi:10.1071/PH750231 (1.5 % H₂O point); n_e PRESCRIBED, not generated; ε_bg = dry ITU term (water-vapour refractivity omitted). |

## 2. Point comparison (same fixture, same points)

Phase is arg(Ẽ·n̂), n̂ = orbit normal. Linear = |Ẽ·Ẽ|/|Ẽ|² (1 linear, 0 circular). S_r = ⟨S⟩ · (p − origin)/|p − origin|.

| sample | medium | |Ẽ| (V/m) | |Ẽ|/|Ẽ_vac| | |H̃| (A/m) | phase (°) | Δphase vs vacuum (°) | linear | |⟨S⟩| (W/m²) | S_r (W/m²) | p_abs (W/m³) |
|---|---|---|---|---|---|---|---|---|---|---|
| ring interior, 0.7R along e₁ | Vacuum | 8.72e+1 | 1.000 | 1.90e-1 | 171.1 | 0.0 | 0.9751 | 7.99e+0 | -7.68e+0 | 0.00e+0 |
| ring interior, 0.7R along e₁ | Neutral dry air (SL) | 8.75e+1 | 1.003 | 1.89e-1 | 170.4 | -0.7 | 0.9732 | 7.99e+0 | -7.68e+0 | 0.00e+0 |
| ring interior, 0.7R along e₁ | Lossless dielectric ε_r = 4 | 8.92e+1 | 1.023 | 4.46e-1 | -58.1 | 130.8 | 0.9993 | 1.95e+1 | -1.52e+1 | 0.00e+0 |
| ring interior, 0.7R along e₁ | Absorbing ε_r = 2.25 − 0.25j | 4.22e+0 | 0.04842 | 1.69e-2 | -125.7 | 63.2 | 0.9993 | 3.56e-2 | -3.18e-2 | 1.24e-2 |
| ring interior, 0.7R along e₁ | Dry-air Drude, n_e = 1.0e+15 m⁻³ | 3.17e+1 | 0.3635 | 8.38e-2 | 175.4 | 4.3 | 0.9991 | 1.33e+0 | -1.19e+0 | 1.49e-1 |
| ring interior, 0.7R along e₁ | Humid-air Drude, n_e = 1.0e+15 m⁻³ | 7.10e+1 | 0.8144 | 1.70e-1 | 172.6 | 1.5 | 0.9942 | 5.96e+0 | -5.57e+0 | 1.33e-1 |
| halo edge, 7.01 m radially outward of source 1 | Vacuum | 1.30e+2 | 1.000 | 3.36e-1 | 46.9 | 0.0 | 0.9235 | 2.14e+1 | 2.14e+1 | 0.00e+0 |
| halo edge, 7.01 m radially outward of source 1 | Neutral dry air (SL) | 1.30e+2 | 1.003 | 3.37e-1 | 46.6 | -0.2 | 0.9216 | 2.16e+1 | 2.15e+1 | 0.00e+0 |
| halo edge, 7.01 m radially outward of source 1 | Lossless dielectric ε_r = 4 | 1.46e+2 | 1.121 | 7.71e-1 | -69.5 | -116.4 | 0.9637 | 5.57e+1 | 5.57e+1 | 0.00e+0 |
| halo edge, 7.01 m radially outward of source 1 | Absorbing ε_r = 2.25 − 0.25j | 4.10e+1 | 0.3153 | 1.63e-1 | -12.4 | -59.2 | 0.9750 | 3.31e+0 | 3.31e+0 | 1.17e+0 |
| halo edge, 7.01 m radially outward of source 1 | Dry-air Drude, n_e = 1.0e+15 m⁻³ | 9.47e+1 | 0.7286 | 2.49e-1 | 46.2 | -0.7 | 0.9438 | 1.16e+1 | 1.16e+1 | 1.33e+0 |
| halo edge, 7.01 m radially outward of source 1 | Humid-air Drude, n_e = 1.0e+15 m⁻³ | 1.27e+2 | 0.9733 | 3.31e-1 | 46.4 | -0.4 | 0.9355 | 2.06e+1 | 2.06e+1 | 4.23e-1 |
| outside the ring, R + 30 m along e₁ | Vacuum | 5.74e+1 | 1.000 | 1.50e-1 | 22.7 | 0.0 | 0.9433 | 4.23e+0 | 4.08e+0 | 0.00e+0 |
| outside the ring, R + 30 m along e₁ | Neutral dry air (SL) | 5.74e+1 | 0.9993 | 1.50e-1 | 21.4 | -1.3 | 0.9426 | 4.24e+0 | 4.09e+0 | 0.00e+0 |
| outside the ring, R + 30 m along e₁ | Lossless dielectric ε_r = 4 | 4.75e+1 | 0.8271 | 2.58e-1 | 21.9 | -0.7 | 0.9577 | 6.06e+0 | 6.02e+0 | 0.00e+0 |
| outside the ring, R + 30 m along e₁ | Absorbing ε_r = 2.25 − 0.25j | 2.57e-1 | 0.004474 | 1.03e-3 | 14.1 | -8.5 | 0.9999 | 1.32e-4 | 1.27e-4 | 4.59e-5 |
| outside the ring, R + 30 m along e₁ | Dry-air Drude, n_e = 1.0e+15 m⁻³ | 9.25e+0 | 0.1611 | 2.46e-2 | 31.7 | 9.0 | 0.9998 | 1.14e-1 | 1.10e-1 | 1.26e-2 |
| outside the ring, R + 30 m along e₁ | Humid-air Drude, n_e = 1.0e+15 m⁻³ | 3.91e+1 | 0.6800 | 1.03e-1 | 27.2 | 4.5 | 0.9838 | 2.01e+0 | 1.94e+0 | 4.03e-2 |

## 3. Total outward power and absorption (spheres about the formation origin)

Vacuum radiated power of the three fixed moments (fields.ts radiatedPower, mutual impedance omitted): 7.95600e+4 W.

Angular quadrature is chosen from the field bandwidth: nθ = ⌈2 Re(k) R⌉ + 48, nφ = 2 nθ (sources sit R from the sphere centre, so the integrand carries angular harmonics up to ≈ 2 Re(k) R). The closure script shows convergence.

| medium | nθ × nφ | P_out(R+10) (W) | P_out(R+30) (W) | ∫p_abs shell (W) | normalized closure residual |
|---|---|---|---|---|---|
| Vacuum | 250 × 500 | 7.96098e+4 | 7.96098e+4 | 0 (lossless) | 1.44e-14 (flux conservation) |
| Neutral dry air (SL) | 250 × 500 | 7.96476e+4 | 7.96476e+4 | 0 (lossless) | 1.59e-14 (flux conservation) |
| Lossless dielectric ε_r = 4 | 451 × 902 | 1.59019e+5 | 1.59019e+5 | 0 (lossless) | 4.47e-14 (flux conservation) |
| Absorbing ε_r = 2.25 − 0.25j | 351 × 702 | 6.77621e+2 | 3.17209e-1 | 6.77304e+2 | 2.01e-11 |
| Dry-air Drude, n_e = 1.0e+15 m⁻³ | 250 × 500 | 7.78158e+3 | 5.33690e+2 | 7.24789e+3 | 4.03e-14 |
| Humid-air Drude, n_e = 1.0e+15 m⁻³ | 250 × 500 | 4.11964e+4 | 2.44944e+4 | 1.67020e+4 | 4.66e-14 |

## 4. Static and combined rotation–phase symmetry (q classes) and angular harmonics

### engine fixture (phases 0/120/240°)

| medium | q weights B (orbit sample) | dominant | pure | ring 0.7R class power B (q0/q+1/q−1) | M95 B | converged | top resolved B harmonics m (fraction) |
|---|---|---|---|---|---|---|---|
| Vacuum | 0.518413 / 0.000000 / 0.481587 | 0 | false | 0.490707 / 0.000000 / 0.509293 | 70 | true | -67 (0.041), 68 (0.036), 66 (0.036), -66 (0.035), 69 (0.031) |
| Neutral dry air (SL) | 0.518417 / 0.000000 / 0.481583 | 0 | false | 0.489327 / 0.000000 / 0.510673 | 70 | true | -67 (0.041), 68 (0.037), 66 (0.036), -66 (0.034), 69 (0.031) |
| Lossless dielectric ε_r = 4 | 0.485592 / 0.000000 / 0.514408 | -1 | false | 0.489914 / 0.000000 / 0.510086 | 140 | true | -136 (0.025), 137 (0.025), 138 (0.023), -138 (0.023), 135 (0.021) |
| Absorbing ε_r = 2.25 − 0.25j | 0.500000 / 0.000000 / 0.500000 | 0 | false | 0.500002 / 0.000000 / 0.499998 | 81 | true | 3 (0.012), -4 (0.012), -1 (0.012), 6 (0.012), 0 (0.012) |
| Dry-air Drude, n_e = 1.0e+15 m⁻³ | 0.500739 / 0.000000 / 0.499261 | 0 | false | 0.499200 / 0.000000 / 0.500800 | 67 | true | -67 (0.012), -13 (0.012), 18 (0.012), 9 (0.012), -28 (0.012) |
| Humid-air Drude, n_e = 1.0e+15 m⁻³ | 0.510725 / 0.000000 / 0.489275 | 0 | false | 0.492540 / 0.000000 / 0.507460 | 70 | true | -67 (0.035), 66 (0.031), 68 (0.031), -66 (0.029), 69 (0.027) |

### asymmetric fixture: engine geometry, source 2 phase +40°

| medium | q weights B (orbit sample) | dominant | pure | ring 0.7R class power B (q0/q+1/q−1) | M95 B | converged | top resolved B harmonics m (fraction) |
|---|---|---|---|---|---|---|---|
| Vacuum | 0.451119 / 0.040362 / 0.508520 | -1 | false | 0.395665 / 0.029418 / 0.574917 | 70 | true | -67 (0.051), 66 (0.044), 69 (0.038), 60 (0.029), -70 (0.027) |
| Neutral dry air (SL) | 0.451211 / 0.040582 / 0.508207 | -1 | false | 0.394415 / 0.029485 / 0.576100 | 70 | true | -67 (0.051), 66 (0.044), 69 (0.038), 60 (0.029), -70 (0.027) |
| Lossless dielectric ε_r = 4 | 0.407127 / 0.037503 / 0.555370 | -1 | false | 0.399249 / 0.033361 / 0.567390 | 140 | true | -136 (0.032), 138 (0.029), 135 (0.027), -139 (0.024), -127 (0.019) |
| Absorbing ε_r = 2.25 − 0.25j | 0.365515 / 0.035074 / 0.599412 | -1 | false | 0.368608 / 0.019667 / 0.611725 | 81 | true | -10 (0.016), -13 (0.016), -7 (0.015), -16 (0.015), -4 (0.015) |
| Dry-air Drude, n_e = 1.0e+15 m⁻³ | 0.409430 / 0.035923 / 0.554647 | -1 | false | 0.384317 / 0.024641 / 0.591043 | 67 | true | -28 (0.016), -25 (0.016), -31 (0.016), -13 (0.016), -34 (0.016) |
| Humid-air Drude, n_e = 1.0e+15 m⁻³ | 0.440058 / 0.039761 / 0.520181 | -1 | false | 0.394293 / 0.028891 / 0.576816 | 70 | true | -67 (0.044), 66 (0.038), 69 (0.033), 60 (0.025), -70 (0.023) |

## 5. Nulls

Generic search (immersedCompare.nullSearchC1): same box as topology.searchNulls (half-width 1.2R, half-thickness 0.45R), 9³ grid, pattern-search refinement confined to the box, halo 7 m. Each hit reports the CC-R1A median ratio |B|/median|B| (verified < 0.02) and the cancellation ratio |ΣB_i|/Σ|B̃_i| (interference null < 0.02, interior hits only). Coordinates (e1, e2, n) in metres from the formation origin.

Vacuum reference from the unmodified topology.searchNulls (refine, scaled verifier). It uses a 7³ grid and a different refinement and verifier, so hit lists are not expected to coincide; the cancellation ratio of the immersed vacuum field is evaluated at each of its hits:

- amplitude: 2 hit(s): (-2.54, -3.27, -0.00) under-resolved, cancellation 1.84e-2; (38.46, 38.47, 0.02) under-resolved, cancellation 4.26e-2
- instantaneous: 7 hit(s): (-19.10, -0.14, -7.19) verified, cancellation 3.95e-3; (38.43, -38.40, -7.20) verified, cancellation 7.27e-3; (38.42, 38.38, 0.00) verified, cancellation 7.47e-3; (-38.45, 19.25, 7.20) verified, cancellation 7.98e-3; (19.18, -38.40, 0.00) under-resolved, cancellation 1.11e-2; (1.04, 0.53, 0.09) under-resolved, cancellation 1.26e-2; (-19.30, -19.20, 0.01) under-resolved, cancellation 3.31e-2

### engine fixture

| medium | kind | hits | CC-R1A verified | interference nulls (cancellation < 0.02, interior) | best cancellation, position, median ratio |
|---|---|---|---|---|---|
| Vacuum | amplitude | 1 | 1 | 1 | 1.61e-3 at (0.06, 7.49, 0.53), 2.52e-3 |
| Vacuum | instantaneous (φ = 0) | 13 | 12 | 13 | 4.07e-5 at (0.00, -0.02, -16.20), 1.05e-4 |
| Neutral dry air (SL) | amplitude | 1 | 1 | 1 | 1.55e-3 at (0.06, 7.49, 0.53), 2.43e-3 |
| Neutral dry air (SL) | instantaneous (φ = 0) | 13 | 13 | 13 | 1.94e-5 at (-39.35, -3.60, 0.53), 3.07e-5 |
| Lossless dielectric ε_r = 4 | amplitude | 2 | 0 | 0 | 3.87e-2 at (-42.93, -14.40, -5.16), 4.34e-2 |
| Lossless dielectric ε_r = 4 | instantaneous (φ = 0) | 11 | 10 | 11 | 7.15e-5 at (42.95, -14.88, 0.53), 1.41e-4 |
| Absorbing ε_r = 2.25 − 0.25j | amplitude | 3 | 3 | 2 | 5.30e-3 at (-32.68, -0.11, 0.53), 2.59e-4 |
| Absorbing ε_r = 2.25 − 0.25j | instantaneous (φ = 0) | 14 | 14 | 14 | 2.49e-4 at (-28.61, 0.00, 0.53), 3.05e-5 |
| Dry-air Drude, n_e = 1.0e+15 m⁻³ | amplitude | 6 | 6 | 5 | 4.36e-4 at (-29.14, 3.77, 0.53), 8.00e-5 |
| Dry-air Drude, n_e = 1.0e+15 m⁻³ | instantaneous (φ = 0) | 17 | 17 | 17 | 2.62e-5 at (-0.22, -14.40, 1.67), 4.37e-5 |
| Humid-air Drude, n_e = 1.0e+15 m⁻³ | amplitude | 3 | 2 | 3 | 4.12e-4 at (-41.67, 0.02, 0.53), 3.36e-4 |
| Humid-air Drude, n_e = 1.0e+15 m⁻³ | instantaneous (φ = 0) | 13 | 12 | 13 | 8.86e-6 at (-44.62, -7.20, 0.53), 1.32e-5 |

### asymmetric fixture (source 2 +40°)

| medium | kind | hits | CC-R1A verified | interference nulls (cancellation < 0.02, interior) | best cancellation, position, median ratio |
|---|---|---|---|---|---|
| Vacuum | amplitude | 2 | 0 | 0 | 3.57e-2 at (-7.19, -0.38, 0.53), 4.58e-2 |
| Vacuum | instantaneous (φ = 0) | 18 | 18 | 18 | 2.01e-5 at (14.40, 45.02, 0.53), 4.55e-5 |
| Neutral dry air (SL) | amplitude | 2 | 0 | 0 | 3.57e-2 at (-7.18, -0.38, 0.53), 4.57e-2 |
| Neutral dry air (SL) | instantaneous (φ = 0) | 17 | 17 | 17 | 1.78e-6 at (39.60, 46.72, 0.53), 2.59e-6 |
| Lossless dielectric ε_r = 4 | amplitude | 1 | 1 | 1 | 8.34e-3 at (-3.52, -0.18, 0.53), 1.20e-2 |
| Lossless dielectric ε_r = 4 | instantaneous (φ = 0) | 10 | 10 | 10 | 6.71e-5 at (43.29, -14.40, 0.53), 1.29e-4 |
| Absorbing ε_r = 2.25 − 0.25j | amplitude | 3 | 3 | 2 | 3.10e-3 at (-32.62, 0.02, 0.53), 1.48e-4 |
| Absorbing ε_r = 2.25 − 0.25j | instantaneous (φ = 0) | 17 | 17 | 17 | 2.45e-5 at (51.31, -44.10, 0.53), 1.86e-7 |
| Dry-air Drude, n_e = 1.0e+15 m⁻³ | amplitude | 5 | 3 | 1 | 8.28e-3 at (-44.61, -3.67, 0.53), 3.16e-3 |
| Dry-air Drude, n_e = 1.0e+15 m⁻³ | instantaneous (φ = 0) | 25 | 24 | 25 | 4.25e-5 at (14.40, 39.59, 0.53), 7.07e-5 |
| Humid-air Drude, n_e = 1.0e+15 m⁻³ | amplitude | 2 | 1 | 1 | 1.22e-3 at (-7.20, -0.53, 0.53), 1.40e-3 |
| Humid-air Drude, n_e = 1.0e+15 m⁻³ | instantaneous (φ = 0) | 19 | 19 | 19 | 2.14e-5 at (14.44, 39.57, 0.53), 4.95e-5 |

