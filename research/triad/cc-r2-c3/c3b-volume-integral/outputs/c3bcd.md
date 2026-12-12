# CC-R2-C3 Gates C3-B / C3-C / C3-D evidence

## C3-B.1 Sphere convergence against Mie (equal-volume lattice, CM + radiation-reaction polarizability)

Columns separate the error sources: linear system (true residual), energy balance (far-field C_sca vs C_ext − C_abs), reference discrepancy vs Mie, and geometry (same lattice with the equal-volume rescale switched off).

| m | x | cells across | N | d/a | |m|kd | iterations | true residual | energy balance | ΔQ_ext vs Mie | ΔQ_abs vs Mie | ΔQ_ext, no equal-volume rescale | time (ms) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1.33 − 0j | 1 | 8 | 280 | 0.2464 | 0.328 | 8 | 7.34e-12 | 1.58e-12 | 1.25e-3 | — | 8.36e-2 | 72 |
| 1.33 − 0j | 1 | 12 | 912 | 0.1662 | 0.221 | 8 | 8.93e-12 | 1.96e-12 | 3.18e-3 | — | 1.78e-2 | 346 |
| 1.33 − 0j | 1 | 16 | 2176 | 0.1244 | 0.165 | 8 | 9.28e-12 | 2.38e-12 | 3.75e-3 | — | 3.07e-2 | 394 |
| 1.33 − 0j | 1 | 20 | 4224 | 0.0997 | 0.133 | 9 | 1.46e-12 | — | 3.53e-3 | — | 1.90e-2 | 3535 |
| 1.33 − 0j | 1 | 24 | 7208 | 0.0834 | 0.111 | 8 | 8.32e-12 | — | 3.22e-3 | — | -4.42e-3 | 3540 |
| 1.5 − 0.1j | 1 | 8 | 280 | 0.2464 | 0.370 | 10 | 5.78e-12 | -4.76e-13 | -2.99e-3 | -8.04e-3 | 5.88e-2 | 47 |
| 1.5 − 0.1j | 1 | 12 | 912 | 0.1662 | 0.250 | 11 | 2.52e-12 | -3.81e-13 | 2.97e-3 | 2.71e-4 | 1.41e-2 | 400 |
| 1.5 − 0.1j | 1 | 16 | 2176 | 0.1244 | 0.187 | 11 | 5.25e-12 | -7.35e-13 | 4.73e-3 | 2.82e-3 | 2.52e-2 | 436 |
| 1.5 − 0.1j | 1 | 20 | 4224 | 0.0997 | 0.150 | 11 | 5.64e-12 | — | 4.41e-3 | 2.88e-3 | 1.62e-2 | 3920 |
| 1.5 − 0.1j | 1 | 24 | 7208 | 0.0834 | 0.125 | 11 | 4.65e-12 | — | 4.27e-3 | 3.09e-3 | -1.58e-3 | 4039 |
| 1.33 − 0j | 2 | 8 | 280 | 0.2464 | 0.655 | 10 | 4.32e-12 | 3.16e-13 | -6.10e-2 | — | 6.66e-3 | 53 |
| 1.33 − 0j | 2 | 12 | 912 | 0.1662 | 0.442 | 10 | 4.47e-12 | 6.14e-13 | -3.10e-2 | — | -1.84e-2 | 361 |
| 1.33 − 0j | 2 | 16 | 2176 | 0.1244 | 0.331 | 10 | 2.19e-12 | 3.33e-13 | -1.92e-2 | — | 4.36e-3 | 405 |
| 1.33 − 0j | 2 | 20 | 4224 | 0.0997 | 0.265 | 10 | 2.75e-12 | — | -1.34e-2 | — | 2.79e-4 | 3845 |
| 1.33 − 0j | 2 | 24 | 7208 | 0.0834 | 0.222 | 10 | 8.33e-12 | — | -9.70e-3 | — | -1.65e-2 | 3898 |
| 2 − 0.5j | 0.5 | 8 | 280 | 0.2464 | 0.254 | 17 | 6.74e-12 | -2.30e-15 | 3.55e-2 | 3.60e-2 | 9.25e-2 | 84 |
| 2 − 0.5j | 0.5 | 12 | 912 | 0.1662 | 0.171 | 20 | 9.46e-12 | -9.54e-15 | 3.10e-2 | 3.14e-2 | 4.11e-2 | 734 |
| 2 − 0.5j | 0.5 | 16 | 2176 | 0.1244 | 0.128 | 21 | 7.45e-12 | -3.78e-14 | 2.91e-2 | 2.97e-2 | 4.77e-2 | 822 |
| 2 − 0.5j | 0.5 | 20 | 4224 | 0.0997 | 0.103 | 21 | 5.96e-12 | — | 2.23e-2 | 2.28e-2 | 3.29e-2 | 7634 |
| 2 − 0.5j | 0.5 | 24 | 7208 | 0.0834 | 0.086 | 21 | 8.28e-12 | — | 1.96e-2 | 2.00e-2 | 1.44e-2 | 7560 |

Reading: the linear system converges to ~1e-11 in ≈ 10 BiCGSTAB iterations and the far-field energy balance closes to ≤ 1e-6 (quadrature-limited), so the remaining discrepancy is discretization (self-term and staircase surface), which is NOT monotone in n (surface-cell count fluctuates). The equal-volume rescale removes a first-order volume error. For |m| ≈ 2 with loss the error stays near 3 % at 16 cells across: outside the qualified domain.

## C3-C.1 Geometry benchmark: Rayleigh spheroid vs analytic depolarization factors (independent closed form)

Prolate spheroid semi-axes (a, a, c) = (0.5, 0.5, 1.5), ε = 2.25 − 0.5j, k0 = 0.05 (Rayleigh). Analytic: α_i = V(ε−1)/(1 + L_i(ε−1)), L_z = (1−e²)/e³ (atanh e − e), L_x = (1 − L_z)/2; C_ext = k⁴|α|²/(6π) − k Im α (e^{+jωt}).

| polarization | cells across (long axis) | N | C_ext DDA | C_ext analytic | rel. error |
|---|---|---|---|---|---|
| E ∥ short axis (x) | 12 | 112 | 1.62753e-2 | 1.58732e-2 | 2.53e-2 |
| E ∥ long axis (z) | 12 | 112 | 3.08748e-2 | 3.03678e-2 | 1.67e-2 |
| E ∥ short axis (x) | 18 | 360 | 1.63370e-2 | 1.58732e-2 | 2.92e-2 |
| E ∥ long axis (z) | 18 | 360 | 3.02948e-2 | 3.03678e-2 | -2.40e-3 |
| E ∥ short axis (x) | 24 | 832 | 1.62368e-2 | 1.58732e-2 | 2.29e-2 |
| E ∥ long axis (z) | 24 | 832 | 3.02093e-2 | 3.03678e-2 | -5.22e-3 |

## C3-C.2 Shapes at matched volume and matched incidence (ε = 2.25 − 0.25j, prescribed reference material; volume = sphere of radius 1; k0 = 1; x-polarized, +z incidence)

| shape | orientation | N | Q_ext (per πa_eff²) | Q_sca (far field) | Q_abs (cell fields) | absorbed / extinguished |
|---|---|---|---|---|---|---|
| sphere | — | 2176 | 0.44265 | 0.21203 | 0.23061 | 0.5210 |
| prolate ellipsoid 1:1:3 | long axis ∥ k | 232 | 0.31003 | 0.11367 | 0.19636 | 0.6333 |
| finite cylinder h = 2r | axis ∥ k | 3328 | 0.42733 | 0.19733 | 0.23000 | 0.5382 |
| slab-like box 3:3:0.5 | thin axis ∥ k | 512 | 0.56497 | 0.26254 | 0.30243 | 0.5353 |
| hollow shell r_in = 0.6 r_out | — | 1696 | 0.39827 | 0.17227 | 0.22600 | 0.5674 |
| graded sphere ε = 1 + 1.25(1 − r/a) − 0.25(1 − r/a)j | — | 2176 | 0.09082 | 0.01948 | 0.07134 | 0.7855 |

The graded sphere and the non-spherical shapes have no closed-form reference here; their numbers are qualified only through the sphere/spheroid benchmarks, the energy balance and the residual. Interference terms are carried implicitly by the coupled solution: Q_ext of the pair test (unit tests) shows the coupling term explicitly.

## C3-D.1 Computational feasibility (spherical region; cell = λ_material/10; FFT-accelerated coupled-dipole solver)

| f (MHz) | region diameter (m) | |m| | λ (m) | λ_material (m) | electrical size πD/λ | cell (m) | unknowns | FFT points | memory (GB) | verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| 100 | 96 | 1 | 3.00 | 3.00 | 100.6 | 0.300 | 5.20e+7 | 1.07e+9 | 213 | REFUSED: 213 GB exceeds the 2 GB browser budget |
| 100 | 96 | 1.5 | 3.00 | 2.00 | 100.6 | 0.200 | 1.75e+8 | 1.07e+9 | 229 | REFUSED: 229 GB exceeds the 2 GB browser budget |
| 100 | 20 | 1.5 | 3.00 | 2.00 | 21.0 | 0.200 | 1.62e+6 | 1.68e+7 | 3.43 | REFUSED: 3 GB exceeds the 2 GB browser budget |
| 10 | 96 | 1.5 | 29.98 | 19.99 | 10.1 | 1.999 | 1.85e+5 | 2.10e+6 | 0.426 | within the 2 GB browser budget |
| 3 | 96 | 1.5 | 99.93 | 66.62 | 3.0 | 6.662 | 5.30e+3 | 3.28e+4 | 0.00697 | within the 2 GB browser budget |
| 3 | 30 | 1.5 | 99.93 | 66.62 | 0.9 | 6.662 | 1.95e+2 | 4.10e+3 | 0.000811 | within the 2 GB browser budget |
| 1 | 96 | 1.5 | 299.79 | 199.86 | 1.0 | 19.986 | 1.95e+2 | 4.10e+3 | 0.000811 | within the 2 GB browser budget |

Measured Node timings for the sphere matrix above give the achieved scale (≈ 7 000 cells in ~5 s). The default formation (96 m, 100 MHz) needs ≈ 10⁷–10⁸ unknowns and terabyte-class FFT grids: REFUSED. Reduced electrical-size references follow.

## C3-D.2 TRIAD sources with a prescribed region — reduced electrical-size reference (NOT the engine operating point)

Adapter check: Green-tensor field of the adapted engine dipoles vs fields.ts fieldAt at 3 MHz, one off-plane point: relative difference 2.37e-10 (phasor and sign conventions agree; residual = repository constants floor).

Configuration: engine geometry and phases at t = 2.000 s (R = 48 m), frequency overridden to 3 MHz (λ = 99.9 m) with the engine's impressed moments kept (fixed-moment semantics; not power-qualified). Region: prescribed ellipsoid centred on the formation origin, ε = 2 − 0.2j (reference dielectric, NOT air), semi-axes (14, 14, 7) m about (e₁, e₂, n̂) unless stated; 14 cells across. Sample plan: rings 0.45R/0.7R/1.3R, lifts ±0.25R (all outside the region; halo 7 m about sources).

| fixture | region | N | clearance to sources (m) | iterations / residual | absorbed power (W) | q weights E (0 / +1 / −1) | q weights B (0 / +1 / −1) |
|---|---|---|---|---|---|---|---|
| exact C3 | none (vacuum) | 0 | — | — | 0 | 0.00000 / 1.00000 / 0.00000 | 0.00000 / 1.00000 / 0.00000 |
| exact C3 | sphere r = 11.3 m (same volume) | 1472 | 38.4 | 9 / 2.56e-11 | 2.589e-4 | 0.00000 / 1.00000 / 0.00000 | 0.00000 / 1.00000 / 0.00000 |
| exact C3 | oblate ellipsoid, axis ∥ n̂ | 688 | 35.9 | 8 / 3.68e-11 | 2.968e-4 | 0.00000 / 1.00000 / 0.00000 | 0.00000 / 1.00000 / 0.00000 |
| exact C3 | oblate ellipsoid tilted 30° about e₁ | 740 | 36.2 | 8 / 9.05e-11 | 2.819e-4 | 0.00002 / 0.99997 / 0.00001 | 0.00002 / 0.99997 / 0.00001 |
| exact C3 | prolate ellipsoid in the orbit plane (a = 18 along e₁) | 344 | 32.8 | 8 / 3.72e-11 | 2.870e-4 | 0.00011 / 0.99981 / 0.00007 | 0.00002 / 0.99996 / 0.00002 |
| engine | none (vacuum) | 0 | — | — | 0 | 0.52092 / 0.00000 / 0.47908 | 0.41306 / 0.00000 / 0.58694 |
| engine | sphere r = 11.3 m (same volume) | 1472 | 38.4 | 9 / 2.53e-11 | 8.682e-5 | 0.51956 / 0.00000 / 0.48044 | 0.40756 / 0.00000 / 0.59244 |
| engine | oblate ellipsoid, axis ∥ n̂ | 688 | 35.9 | 8 / 6.94e-11 | 1.071e-4 | 0.51898 / 0.00000 / 0.48102 | 0.40622 / 0.00000 / 0.59378 |
| engine | oblate ellipsoid tilted 30° about e₁ | 740 | 36.2 | 9 / 3.75e-11 | 9.840e-5 | 0.51931 / 0.00000 / 0.48068 | 0.40679 / 0.00000 / 0.59321 |
| engine | prolate ellipsoid in the orbit plane (a = 18 along e₁) | 344 | 32.8 | 9 / 2.62e-11 | 1.001e-4 | 0.51900 / 0.00002 / 0.48097 | 0.40608 / 0.00001 / 0.59392 |

Reading (MODEL / INTERPRETATION): q weights are squared-field-norm fractions over the orbit-closed sample set (not power fractions). For the exact C3 fixture, regions invariant under the 120° rotation about n̂ (sphere, oblate ellipsoid with axis ∥ n̂) keep the field in the source class; the tilted and in-plane prolate ellipsoids break the rotation and populate other classes — region-induced breaking, separable from the engine fixture's source-induced mixing. Absorbed power is the power dissipated in the prescribed region by fixed impressed moments; source loading is not computed. None of these changes is transport.
