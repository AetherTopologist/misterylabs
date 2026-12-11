# CC-R2-C1 energy-flux and absorption closure

Repository constants: μ0 ε0 c² − 1 = 4.74e-10 (fields.ts). Exclusion radius of the point-dipole kernel: 4 m (same as fields.ts). f = 100 MHz.

## 1. Single dipole (|p| = 1e-8 C·m), sphere flux: Gauss–Legendre cos θ × trapezoid φ vs closed form

| medium | r (m) | closed-form P (W) | nθ×nφ = 4×8 | 8×8 | 16×16 | 24×32 |
|---|---|---|---|---|---|---|
| Absorbing ε_r = 2.25 − 0.25j | 5 | 4.58414e+2 | 4.96e-16 | 9.92e-16 | 2.48e-15 | 3.72e-16 |
| Absorbing ε_r = 2.25 − 0.25j | 25 | 4.25999e-1 | 1.30e-16 | 3.91e-16 | 2.61e-16 | 2.08e-15 |
| Dry-air Drude, n_e = 1.0e+15 m⁻³ | 5 | 9.98729e+2 | 5.69e-16 | 3.41e-16 | 1.25e-15 | 1.48e-15 |
| Dry-air Drude, n_e = 1.0e+15 m⁻³ | 25 | 1.07317e+2 | 6.62e-16 | 0.00e+0 | 1.32e-16 | 3.97e-15 |
| Humid-air Drude, n_e = 1.0e+15 m⁻³ | 5 | 1.57065e+3 | 1.45e-16 | 1.45e-16 | 1.45e-15 | 2.90e-16 |
| Humid-air Drude, n_e = 1.0e+15 m⁻³ | 25 | 1.05414e+3 | 6.47e-16 | 4.31e-16 | 2.37e-15 | 1.73e-15 |
| Strongly absorbing ε_r = 4 − 4j | 5 | 2.04010e-5 | 1.66e-15 | 9.96e-16 | 4.98e-16 | 1.16e-15 |
| Strongly absorbing ε_r = 4 − 4j | 25 | 1.44691e-38 | 1.80e-16 | 1.62e-15 | 2.35e-15 | 4.33e-15 |

Entries are |quadrature − closed form| / |closed form|. The single-dipole angular integrand is a degree-2 polynomial in cos θ, so 2-point GL is already exact up to rounding; the table shows the rounding floor.

## 2. Single dipole shell r1 = 5 m → r2 = 25 m: flux difference vs absorbed power

| medium | P(r1) − P(r2) closed form (W) | ∫p_abs, 1D closed-form angular, GL radial (W) | ∫p_abs, 3D quadrature 24 panels × 12 × 12 × 8 (W) | normalized residual 1D | normalized residual 3D | absolute residual 3D (W) |
|---|---|---|---|---|---|---|
| Absorbing ε_r = 2.25 − 0.25j | 4.57987854e+2 | 4.57987854e+2 | 4.57987854e+2 | 2.36e-15 | 2.05e-14 | 9.38e-12 |
| Dry-air Drude, n_e = 1.0e+15 m⁻³ | 8.91411836e+2 | 8.91411836e+2 | 8.91411836e+2 | 2.68e-15 | 9.57e-15 | 8.53e-12 |
| Humid-air Drude, n_e = 1.0e+15 m⁻³ | 5.16507817e+2 | 5.16507817e+2 | 5.16507817e+2 | 3.74e-15 | 7.26e-15 | 3.75e-12 |
| Strongly absorbing ε_r = 4 − 4j | 2.04009981e-5 | 2.04009981e-5 | 2.04009981e-5 | 1.99e-15 | 1.23e-14 | 2.51e-19 |

Volume quadrature convergence (dry-air Drude, 3D, angular 12 × 8 fixed):

| radial panels × nodes | ∫p_abs (W) | normalized residual vs flux difference |
|---|---|---|
| 1 × 2 | 8.86187902e+2 | 5.86e-3 |
| 1 × 4 | 8.91372398e+2 | 4.42e-5 |
| 2 × 4 | 8.91411577e+2 | 2.91e-7 |
| 4 × 4 | 8.91411835e+2 | 1.33e-9 |
| 8 × 8 | 8.91411836e+2 | 4.21e-15 |
| 24 × 12 | 8.91411836e+2 | 9.57e-15 |

## 3. Near-source limitation: absorbed power between r1 and 25 m as r1 → 0 (dry-air Drude)

| r1 (m) | ∫_{r1}^{25} p_abs dV (W) | × r1³ | P_out(r1) (W) |
|---|---|---|---|
| 4 | 1.01e+3 | 6.47e+4 | 1.12e+3 |
| 1 | 1.49e+3 | 1.49e+3 | 1.60e+3 |
| 0.3 | 2.08e+3 | 5.62e+1 | 2.19e+3 |
| 0.1 | 1.20e+4 | 1.20e+1 | 1.21e+4 |
| 0.03 | 3.72e+5 | 1.01e+1 | 3.72e+5 |
| 0.01 | 9.98e+6 | 9.98e+0 | 9.98e+6 |

The absorbed power grows as 1/r1³ (column × r1³ tends to a constant): p_abs ∝ ε″/r⁶ near a point dipole, so the power a point source would deliver into a lossy medium is infinite. Only shells with a finite inner exclusion surface close. Source impedance and delivered power are NOT computed.

## 4. Engine source geometry (three delivered vacuum moments, fixture C), 100 MHz, interference included

Sources: 3 live, |p| = 3.912e-8, 3.912e-8, 3.912e-8 C·m, ring radius R = 48 m. Spheres centred on the formation origin, axis = orbit normal. r1 = R + 10 m (nearest source 10 m from the surface), r2 = R + 30 m.

### Absorbing ε_r = 2.25 − 0.25j

| nθ × nφ | P(r1) (W) | P(r2) (W) | P(r1) − P(r2) (W) |
|---|---|---|---|
| 64 × 128 | 6.77621484e+2 | 3.17209312e-1 | 6.77304275e+2 |
| 128 × 256 | 6.77621051e+2 | 3.17209312e-1 | 6.77303842e+2 |
| 192 × 384 | 6.77621047e+2 | 3.17209281e-1 | 6.77303838e+2 |
| 256 × 512 | 6.77621047e+2 | 3.17209281e-1 | 6.77303838e+2 |

| shell quadrature (panels × nr × nθ × nφ) | ∫p_abs (W) | normalized residual vs finest flux difference |
|---|---|---|
| 4 × 6 × 128 × 256 | 6.77303837e+2 | 1.83e-9 |
| 6 × 8 × 192 × 384 | 6.77303838e+2 | 5.29e-12 |
| 8 × 8 × 256 × 512 | 6.77303838e+2 | 1.44e-11 |

Sum of single-source outward powers through r1: 6.77621e+2 W vs total 6.77621e+2 W (ratio 1.00000). The difference is interference between sources. Each source's mutual loading (the change in its own delivered power caused by the others) is NOT computed.

### Dry-air Drude, n_e = 1.0e+15 m⁻³

| nθ × nφ | P(r1) (W) | P(r2) (W) | P(r1) − P(r2) (W) |
|---|---|---|---|
| 64 × 128 | 7.78119714e+3 | 5.33762526e+2 | 7.24743461e+3 |
| 128 × 256 | 7.78158161e+3 | 5.33689863e+2 | 7.24789175e+3 |
| 192 × 384 | 7.78158161e+3 | 5.33689863e+2 | 7.24789175e+3 |
| 256 × 512 | 7.78158161e+3 | 5.33689863e+2 | 7.24789175e+3 |

| shell quadrature (panels × nr × nθ × nφ) | ∫p_abs (W) | normalized residual vs finest flux difference |
|---|---|---|
| 4 × 6 × 128 × 256 | 7.24789175e+3 | 6.87e-13 |
| 6 × 8 × 192 × 384 | 7.24789175e+3 | 8.62e-14 |
| 8 × 8 × 256 × 512 | 7.24789175e+3 | 3.86e-14 |

Sum of single-source outward powers through r1: 7.78134e+3 W vs total 7.78158e+3 W (ratio 1.00003). The difference is interference between sources. Each source's mutual loading (the change in its own delivered power caused by the others) is NOT computed.

