# TRIAD CC-R1B electrical-size sweep

Weights are sampled q-class weights (q = 0 / +1 / −1) over the R1A orbit set, not energies. Ring spectra: ρ = 0.7R, z = 0, co-rotating (ρ̂, φ̂, ẑ), a_m with e^{+jmφ} synthesis.

## Electrical size

| f | λ (m) | kR | separation/λ | diameter/λ | ring-to-source/λ | ring ρ / aperture | 2D²/λ (m) | note |
|---|---|---|---|---|---|---|---|---|
| 1e+4 | 3.00e+4 | 0.010 | 2.77e-3 | 3.20e-3 | 4.80e-4 | 0.35 | 6.15e-1 | 2D²/λ is below the aperture; the Fraunhofer estimate does not apply to an electrically small array (use r ≫ λ and r ≫ D instead). |
| 1e+5 | 3.00e+3 | 0.101 | 2.77e-2 | 3.20e-2 | 4.80e-3 | 0.35 | 6.15e+0 | 2D²/λ is below the aperture; the Fraunhofer estimate does not apply to an electrically small array (use r ≫ λ and r ≫ D instead). |
| 1e+6 | 3.00e+2 | 1.006 | 2.77e-1 | 3.20e-1 | 4.80e-2 | 0.35 | 6.15e+1 | 2D²/λ is below the aperture; the Fraunhofer estimate does not apply to an electrically small array (use r ≫ λ and r ≫ D instead). |
| 1e+7 | 3.00e+1 | 10.060 | 2.77e+0 | 3.20e+0 | 4.80e-1 | 0.35 | 6.15e+2 | Order-of-magnitude far-field onset for D > λ. |
| 1e+8 | 3.00e+0 | 100.601 | 2.77e+1 | 3.20e+1 | 4.80e+0 | 0.35 | 6.15e+3 | Order-of-magnitude far-field onset for D > λ. |
| 1e+9 | 3.00e-1 | 1006.006 | 2.77e+2 | 3.20e+2 | 4.80e+1 | 0.35 | 6.15e+4 | Order-of-magnitude far-field onset for D > λ. |

## normal-polarized, phases 0/120/240 (normalization: reference-field; 449 ms)

| f | q weights B | q weights E | E/B | ring N | converged | m95 B / E | dominant resolved B harmonics m:fraction | ring class power B | off-sample residual B | edge fraction B | best-q residual |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1e+4 | 0.0000 / 1.0000 / 0.0000 | 0.0000 / 1.0000 / 0.0000 | agree | 256 | true | 7 / 5 | 1:0.370 -2:0.331 4:0.151 -5:0.092 7:0.030 | 0.0000 / 1.0000 / 0.0000 | 6.1e-15 | 1.5e-29 | 1.8e-15 (q 1) |
| 1e+5 | 0.0000 / 1.0000 / 0.0000 | 0.0000 / 1.0000 / 0.0000 | agree | 256 | true | 7 / 5 | 1:0.371 -2:0.331 4:0.151 -5:0.091 7:0.030 | 0.0000 / 1.0000 / 0.0000 | 6.2e-15 | 1.5e-29 | 1.8e-15 (q 1) |
| 1e+6 | 0.0000 / 1.0000 / 0.0000 | 0.0000 / 1.0000 / 0.0000 | agree | 256 | true | 5 / 5 | 1:0.411 -2:0.328 4:0.133 -5:0.080 7:0.026 | 0.0000 / 1.0000 / 0.0000 | 6.1e-15 | 1.4e-29 | 1.6e-15 (q 1) |
| 1e+7 | 0.0000 / 1.0000 / 0.0000 | 0.0000 / 1.0000 / 0.0000 | agree | 256 | true | 8 / 8 | 1:0.219 7:0.214 4:0.190 -5:0.180 -8:0.115 | 0.0000 / 1.0000 / 0.0000 | 5.8e-15 | 1.2e-29 | 2.8e-15 (q 1) |
| 1e+8 | 0.0000 / 1.0000 / 0.0000 | 0.0000 / 1.0000 / 0.0000 | agree | 1024 | true | 70 / 70 | 67:0.072 -68:0.070 -65:0.044 70:0.044 -59:0.031 | 0.0000 / 1.0000 / 0.0000 | 2.2e-14 | 8.4e-29 | 2.6e-14 (q 1) |
| 1e+9 | 0.0000 / 1.0000 / 0.0000 | 0.0000 / 1.0000 / 0.0000 | agree | 8192 | true | 700 / 700 | 697:0.017 -698:0.016 -695:0.015 700:0.014 694:0.013 | 0.0000 / 1.0000 / 0.0000 | 2.5e-13 | 1.6e-26 | 2.7e-13 (q 1) |

## in-plane (u1) polarized, phases 0/120/240 (normalization: reference-field; 404 ms)

| f | q weights B | q weights E | E/B | ring N | converged | m95 B / E | dominant resolved B harmonics m:fraction | ring class power B | off-sample residual B | edge fraction B | best-q residual |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1e+4 | 0.5428 / 0.0000 / 0.4572 | 0.4925 / 0.0000 / 0.5075 | disagree | 256 | true | 6 / 10 | 0:0.348 -1:0.323 3:0.150 -4:0.091 6:0.030 | 0.5429 / 0.0000 / 0.4571 | 5.8e-15 | 1.4e-29 | 1.2e+0 (q 0) |
| 1e+5 | 0.5433 / 0.0000 / 0.4567 | 0.4924 / 0.0000 / 0.5076 | disagree | 256 | true | 6 / 10 | 0:0.349 -1:0.323 3:0.150 -4:0.091 6:0.030 | 0.5434 / 0.0000 / 0.4566 | 5.8e-15 | 1.4e-29 | 1.2e+0 (q 0) |
| 1e+6 | 0.5685 / 0.0000 / 0.4315 | 0.4891 / 0.0000 / 0.5109 | disagree | 256 | true | 4 / 10 | 0:0.397 -1:0.323 3:0.133 -4:0.079 6:0.026 | 0.5666 / 0.0000 / 0.4334 | 5.7e-15 | 1.3e-29 | 1.1e+0 (q 0) |
| 1e+7 | 0.5224 / 0.0000 / 0.4776 | 0.4960 / 0.0000 / 0.5040 | disagree | 256 | true | 7 / 9 | 6:0.194 5:0.134 -6:0.126 0:0.112 -7:0.110 | 0.5489 / 0.0000 / 0.4511 | 5.6e-15 | 1.2e-29 | 1.2e+0 (q 0) |
| 1e+8 | 0.4663 / 0.0000 / 0.5337 | 0.5037 / 0.0000 / 0.4963 | disagree | 1024 | true | 70 / 70 | -67:0.041 68:0.036 66:0.036 -66:0.034 69:0.031 | 0.4904 / 0.0000 / 0.5096 | 2.2e-14 | 7.7e-29 | 1.2e+0 (q 0) |
| 1e+9 | 0.5354 / 0.0000 / 0.4646 | 0.5113 / 0.0000 / 0.4887 | agree | 8192 | true | 700 / 700 | -697:0.009 696:0.008 698:0.008 -696:0.008 699:0.008 | 0.5129 / 0.0000 / 0.4871 | 2.8e-13 | 1.6e-26 | 1.2e+0 (q 0) |

## normal-polarized, 0/120/240, node 3 bent 1° (normalization: reference-field; 379 ms)

| f | q weights B | q weights E | E/B | ring N | converged | m95 B / E | dominant resolved B harmonics m:fraction | ring class power B | off-sample residual B | edge fraction B | best-q residual |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1e+4 | 0.0003 / 0.9994 / 0.0003 | 0.0004 / 0.9992 / 0.0004 | agree | 256 | true | 7 / 5 | 1:0.370 -2:0.331 4:0.151 -5:0.091 7:0.030 | 0.0003 / 0.9993 / 0.0003 | 6.0e-15 | 1.5e-29 | 4.3e-2 (q 1) |
| 1e+5 | 0.0003 / 0.9994 / 0.0003 | 0.0004 / 0.9992 / 0.0004 | agree | 256 | true | 7 / 5 | 1:0.370 -2:0.331 4:0.151 -5:0.091 7:0.030 | 0.0003 / 0.9993 / 0.0003 | 6.2e-15 | 1.4e-29 | 4.3e-2 (q 1) |
| 1e+6 | 0.0003 / 0.9995 / 0.0003 | 0.0004 / 0.9992 / 0.0004 | agree | 256 | true | 5 / 5 | 1:0.410 -2:0.328 4:0.133 -5:0.079 7:0.026 | 0.0003 / 0.9994 / 0.0003 | 6.1e-15 | 1.4e-29 | 4.0e-2 (q 1) |
| 1e+7 | 0.0010 / 0.9980 / 0.0010 | 0.0009 / 0.9982 / 0.0009 | agree | 256 | true | 8 / 8 | 1:0.219 7:0.213 4:0.189 -5:0.179 -8:0.114 | 0.0010 / 0.9981 / 0.0009 | 5.7e-15 | 1.2e-29 | 7.1e-2 (q 1) |
| 1e+8 | 0.0811 / 0.8402 / 0.0787 | 0.0676 / 0.8413 / 0.0911 | agree | 1024 | true | 70 / 70 | 67:0.053 -68:0.051 -65:0.033 70:0.031 -59:0.024 | 0.0771 / 0.8462 / 0.0766 | 2.4e-14 | 8.4e-29 | 6.3e-1 (q 1) |
| 1e+9 | 0.1875 / 0.5674 / 0.2451 | 0.2254 / 0.5674 / 0.2072 | agree | 8192 | true | 700 / 700 | 697:0.016 -698:0.016 -695:0.015 700:0.014 694:0.013 | 0.1963 / 0.6074 / 0.1963 | 2.5e-13 | 1.6e-26 | 9.0e-1 (q 1) |

## Normalization invariance (in-plane fixture, 10 MHz)

| normalization | p (C·m) | peak B line power | q weights B | dominant B harmonics |
|---|---|---|---|---|
| moment | 7.600e-8 | 2.665e-18 | 0.5224 / 0.0000 / 0.4776 | 6:0.193957 5:0.134224 -6:0.125621 0:0.111816 -7:0.110052 |
| reference-field | 7.695e-6 | 2.731e-14 | 0.5224 / 0.0000 / 0.4776 | 6:0.193957 5:0.134224 -6:0.125621 0:0.111816 -7:0.110052 |
| power | 7.600e-6 | 2.665e-14 | 0.5224 / 0.0000 / 0.4776 | 6:0.193957 5:0.134224 -6:0.125621 0:0.111816 -7:0.110052 |

## Three Clocks (100 MHz, Ω = 1.2 rad/s, t = 0.5 s)

- stationary, w+: geometry rotated by α = 0.00e+0 rad; q = 1; dominant B harmonic m = 67; rigid-rotation law residual 0.0e+0; pattern rate of m = 67: Ω − ω/m = -9.378e+6 rad/s, of which Ω = 0.00 rad/s.
- stationary, w−: geometry rotated by α = 0.00e+0 rad; q = -1; dominant B harmonic m = -67; rigid-rotation law residual 0.0e+0; pattern rate of m = -67: Ω − ω/m = 9.378e+6 rad/s, of which Ω = 0.00 rad/s.
- Ω+, w+: geometry rotated by α = 6.00e-1 rad; q = 1; dominant B harmonic m = 67; rigid-rotation law residual 1.0e-14; pattern rate of m = 67: Ω − ω/m = -9.378e+6 rad/s, of which Ω = 1.20 rad/s.
- Ω−, w+: geometry rotated by α = -6.00e-1 rad; q = 1; dominant B harmonic m = 67; rigid-rotation law residual 1.1e-14; pattern rate of m = 67: Ω − ω/m = -9.378e+6 rad/s, of which Ω = -1.20 rad/s.
- Ω+, w−: geometry rotated by α = 6.00e-1 rad; q = -1; dominant B harmonic m = -67; rigid-rotation law residual 1.2e-14; pattern rate of m = -67: Ω − ω/m = 9.378e+6 rad/s, of which Ω = 1.20 rad/s.
- Ω−, w−: geometry rotated by α = -6.00e-1 rad; q = -1; dominant B harmonic m = -67; rigid-rotation law residual 1.1e-14; pattern rate of m = -67: Ω − ω/m = 9.378e+6 rad/s, of which Ω = -1.20 rad/s.

## Frozen-position heuristics

Heuristic only. Largest source speed 137.6 m/s (β 4.59e-7), Ω/ω 1.91e-9. During the light time across the aperture a source moves 4.41e-5 m (k·shift 9.23e-5 rad); to 6148 m it moves 2.82e-3 m (k·shift 5.91e-3 rad). These indicate the size of the frozen-position approximation. They are not proven error bounds.
