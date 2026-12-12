# CC-R2-C2 dipole interaction with a planar boundary

f = 100 MHz, λ = 2.9979 m, |p| = 1e-8 C·m (prescribed, fixed moment). Interface z = 0, source medium (vacuum unless stated) above, ground below. Every power below is the power DRAWN BY A FIXED-MOMENT POINT DIPOLE, computed explicitly; no source impedance or finite source size is modelled.

## 1. PEC (exact images)

| orientation | h (m) | h/λ | closed-form P/P0 | sphere flux of dipole + image / 2P0 | difference |
|---|---|---|---|---|---|
| vertical | 0.05 | 0.017 | 1.9956143190 | 1.9956143190 | -1.46e-13 |
| vertical | 0.2 | 0.067 | 1.9314602424 | 1.9314602424 | 1.01e-13 |
| vertical | 0.75 | 0.250 | 1.3033324175 | 1.3033324175 | 2.84e-14 |
| vertical | 1.9 | 0.634 | 1.0111056753 | 1.0111056753 | -3.89e-14 |
| vertical | 4 | 1.334 | 1.0046733163 | 1.0046733163 | 2.82e-14 |
| vertical | 10 | 3.336 | 1.0007746308 | 1.0007746308 | 2.22e-13 |
| horizontal | 0.05 | 0.017 | 0.0087644823 | 0.0087644823 | -1.18e-15 |
| horizontal | 0.2 | 0.067 | 0.1353608067 | 0.1353608067 | -7.22e-16 |
| horizontal | 0.75 | 0.250 | 1.1527039179 | 1.1527039179 | 1.11e-14 |
| horizontal | 1.9 | 0.634 | 0.8183533386 | 0.8183533386 | 4.22e-15 |
| horizontal | 4 | 1.334 | 1.0803272792 | 1.0803272792 | 8.22e-15 |
| horizontal | 10 | 3.336 | 1.0318838643 | 1.0318838643 | 1.20e-14 |

Image rule p_img = 2(p·n̂)n̂ − p (perpendicular kept, parallel reversed). Tangential Ẽ and normal B̃ on the plane vanish to < 1e-13 of the incident field (unit test, arbitrary plane and orientations).

## 2. Sommerfeld vertical electric dipole — quadrature qualification

Sommerfeld identity (R = 1) against the C1 closed-form dipole, relative error:

| ρ (m) | z (m) | E_ρ | E_z | H_φ |
|---|---|---|---|---|
| 0.3 | 1.2 | 1.41e-15 | 1.61e-15 | 3.43e-15 |
| 2 | 0.1 | 9.15e-16 | 2.14e-15 | 4.42e-16 |
| 5 | 3 | 6.36e-16 | 1.83e-15 | 3.40e-15 |
| 11 | 0.9 | 2.84e-15 | 3.10e-15 | 2.38e-15 |
| 30 | 2 | 6.19e-16 | 3.00e-15 | 2.80e-15 |

Gauss–Legendre nodes per panel (absorbing ground, reflected E_z at ρ = 3 m, z = 1 m; reference 32 nodes):

| nodes | relative change |
|---|---|
| 4 | 7.50e-5 |
| 6 | 4.72e-7 |
| 8 | 3.06e-9 |
| 12 | 1.30e-13 |
| 16 | 3.10e-15 |
| 24 | 3.76e-16 |

## 3. PEC limit and identical-medium limit

| h (m) | P/P0, ε2 = 1 − 1e8 j | P/P0, ε2 = 1 − 1e12 j | closed-form PEC | |error| (1e12) |
|---|---|---|---|---|
| 0.1 | 1.98368086 | 1.98255078 | 1.98253963 | 1.11e-5 |
| 0.5 | 1.62385970 | 1.62431315 | 1.62431800 | 4.85e-6 |
| 2 | 1.02541919 | 1.02594602 | 1.02595162 | 5.61e-6 |

The residual falls as |ε2|^−½ (the surface impedance of a good conductor), as expected; R(k_ρ) = 0 identically when ε2 = ε1 (reflected field below 1e-12 of the direct field; transmitted field equals the direct field to < 1e-12).

## 4. Boundary conditions at z = 0 from independently integrated reflected and transmitted spectra

| ground | ρ (m) | |ΔE_ρ| / |E| | |ΔH_φ| / |H| | |ΔD_z| / |D| |
|---|---|---|---|---|
| lossless dielectric ε2 = 4 | 0.05 | 1.53e-13 | 4.47e-12 | 4.42e-12 |
| lossless dielectric ε2 = 4 | 0.6 | 1.40e-12 | 2.81e-12 | 1.70e-12 |
| lossless dielectric ε2 = 4 | 2.5 | 1.53e-12 | 3.85e-12 | 3.70e-12 |
| lossless dielectric ε2 = 4 | 7 | 1.40e-12 | 3.54e-12 | 3.19e-12 |
| absorbing ε2 = 4 − 1j | 0.05 | 1.63e-13 | 4.90e-12 | 4.85e-12 |
| absorbing ε2 = 4 − 1j | 0.6 | 1.56e-12 | 3.25e-12 | 1.57e-12 |
| absorbing ε2 = 4 − 1j | 2.5 | 1.47e-12 | 3.76e-12 | 3.51e-12 |
| absorbing ε2 = 4 − 1j | 7 | 1.43e-12 | 3.69e-12 | 3.40e-12 |
| provisional dry-air Drude 1.000195 − 0.0531j (n_e PRESCRIBED) | 0.05 | 8.92e-13 | 5.05e-12 | 4.96e-12 |
| provisional dry-air Drude 1.000195 − 0.0531j (n_e PRESCRIBED) | 0.6 | 1.16e-12 | 2.14e-12 | 6.42e-13 |
| provisional dry-air Drude 1.000195 − 0.0531j (n_e PRESCRIBED) | 2.5 | 3.23e-13 | 5.01e-13 | 4.68e-13 |
| provisional dry-air Drude 1.000195 − 0.0531j (n_e PRESCRIBED) | 7 | 8.04e-14 | 2.68e-13 | 2.68e-13 |
| wet-ground-like reference 80 − 300j (illustrative, not measured) | 0.05 | 1.11e-13 | 3.69e-11 | 3.69e-11 |
| wet-ground-like reference 80 − 300j (illustrative, not measured) | 0.6 | 2.68e-12 | 3.69e-11 | 3.67e-11 |
| wet-ground-like reference 80 − 300j (illustrative, not measured) | 2.5 | 2.17e-12 | 3.69e-11 | 3.68e-11 |
| wet-ground-like reference 80 − 300j (illustrative, not measured) | 7 | 2.09e-12 | 3.69e-11 | 3.68e-11 |

## 5. Quasi-static image limit (absorbing ground 4 − 1j, h = 0.5 m, observation ρ = 0.4 m, z = 0.8 m)

| f (Hz) | k1·2h | flagged valid | |E_Sommerfeld − E_image| / |E_image| |
|---|---|---|---|
| 1.00e+8 | 2.10e+0 | false | 3.02e+0 |
| 1.00e+7 | 2.10e-1 | false | 6.93e-2 |
| 1.00e+6 | 2.10e-2 | true | 7.47e-4 |
| 1.00e+5 | 2.10e-3 | true | 7.49e-6 |
| 1.00e+4 | 2.10e-4 | true | 7.46e-8 |

The image is a solution only in the electrostatic limit; at 100 MHz (k·2h ≈ 2) it is wrong by O(1) and is flagged invalid. It is NEVER used as a substitute for the full solution.

## 6. Energy closure: closed-surface Poynting flux vs fixed-moment power drawn at the source

| ground | h (m) | R_s (m) | P drawn at source (W) | hemisphere flux (W) | disk flux into ground (W) | residual |
|---|---|---|---|---|---|---|
| lossless dielectric ε2 = 4 | 0.5 | 1.2 | 2390.255720 | 1669.6067 | 720.64905 | -1.14e-15 |
| lossless dielectric ε2 = 4 | 0.5 | 3 | 2390.255720 | 991.66049 | 1398.5952 | -1.71e-15 |
| absorbing ε2 = 4 − 1j | 0.5 | 1.2 | 2434.942439 | 1635.6137 | 799.32869 | -1.12e-15 |
| absorbing ε2 = 4 − 1j | 0.5 | 3 | 2434.942439 | 969.49499 | 1465.4474 | -1.31e-15 |
| provisional dry-air Drude 1.000195 − 0.0531j (n_e PRESCRIBED) | 0.5 | 1.2 | 1744.482612 | 1310.7573 | 433.72527 | -7.82e-16 |
| provisional dry-air Drude 1.000195 − 0.0531j (n_e PRESCRIBED) | 0.5 | 3 | 1744.482612 | 1031.0863 | 713.39628 | -1.30e-15 |

The source power comes from the reaction field at the source point (one spectral integral at ρ = 0); the surface flux from fields on ~130 surface points. Their agreement is an independent closure of the reflected spectrum. It is single-source closure for a fixed point moment; it is not a source-power (impedance) qualification.

## 7. Source–interface separation: fixed-moment power and evanescent share

| ground | h (m) | h/λ | P/P0 | |E_z,refl| propagating part (V/m) | |E_z,refl| evanescent part (V/m) | evanescent fraction |E_ev|/(|E_prop| + |E_ev|) | cancellation (|E_prop| + |E_ev|)/|E_total| |
|---|---|---|---|---|---|---|---|
| lossless dielectric ε2 = 4 | 0.02 | 0.0067 | 3.262626 | 1.05e+2 | 1.70e+6 | 0.9999 | 1.00 |
| lossless dielectric ε2 = 4 | 0.1 | 0.0334 | 2.662984 | 1.06e+2 | 1.52e+4 | 0.9930 | 1.01 |
| lossless dielectric ε2 = 4 | 0.5 | 0.1668 | 1.379326 | 1.27e+2 | 3.41e+2 | 0.7285 | 2.15 |
| lossless dielectric ε2 = 4 | 2 | 0.6671 | 1.011696 | 9.37e+1 | 9.15e+1 | 0.4942 | 21.70 |
| lossless dielectric ε2 = 4 | 6 | 2.0014 | 0.998417 | 3.28e+1 | 3.25e+1 | 0.4978 | 74.06 |
| absorbing ε2 = 4 − 1j | 0.02 | 0.0067 | 397.803395 | 1.07e+2 | 1.75e+6 | 0.9999 | 1.00 |
| absorbing ε2 = 4 − 1j | 0.1 | 0.0334 | 6.232295 | 1.11e+2 | 1.57e+4 | 0.9929 | 1.01 |
| absorbing ε2 = 4 − 1j | 0.5 | 0.1668 | 1.405113 | 1.42e+2 | 3.68e+2 | 0.7216 | 2.25 |
| absorbing ε2 = 4 − 1j | 2 | 0.6671 | 1.013737 | 9.56e+1 | 9.47e+1 | 0.4975 | 21.11 |
| absorbing ε2 = 4 − 1j | 6 | 2.0014 | 0.998399 | 3.34e+1 | 3.30e+1 | 0.4968 | 72.02 |
| provisional dry-air Drude 1.000195 − 0.0531j (n_e PRESCRIBED) | 0.02 | 0.0067 | 136.769838 | 1.03e+2 | 7.50e+4 | 0.9986 | 1.00 |
| provisional dry-air Drude 1.000195 − 0.0531j (n_e PRESCRIBED) | 0.1 | 0.0334 | 2.204608 | 1.02e+2 | 7.50e+2 | 0.8808 | 1.28 |
| provisional dry-air Drude 1.000195 − 0.0531j (n_e PRESCRIBED) | 0.5 | 0.1668 | 1.006675 | 9.21e+1 | 1.02e+2 | 0.5249 | 18.59 |
| provisional dry-air Drude 1.000195 − 0.0531j (n_e PRESCRIBED) | 2 | 0.6671 | 1.000422 | 5.45e+1 | 5.48e+1 | 0.5017 | 280.81 |
| provisional dry-air Drude 1.000195 − 0.0531j (n_e PRESCRIBED) | 6 | 2.0014 | 1.000011 | 2.63e+1 | 2.62e+1 | 0.4997 | 1453.86 |
| wet-ground-like reference 80 − 300j (illustrative, not measured) | 0.02 | 0.0067 | 38.307366 | 3.50e+2 | 2.82e+6 | 0.9999 | 1.00 |
| wet-ground-like reference 80 − 300j (illustrative, not measured) | 0.1 | 0.0334 | 3.031597 | 3.55e+2 | 2.48e+4 | 0.9859 | 1.02 |
| wet-ground-like reference 80 − 300j (illustrative, not measured) | 0.5 | 0.1668 | 1.645258 | 3.54e+2 | 5.89e+2 | 0.6245 | 2.30 |
| wet-ground-like reference 80 − 300j (illustrative, not measured) | 2 | 0.6671 | 1.026926 | 9.20e+1 | 1.10e+2 | 0.5449 | 9.13 |
| wet-ground-like reference 80 − 300j (illustrative, not measured) | 6 | 2.0014 | 0.995675 | 4.19e+1 | 3.96e+1 | 0.4862 | 33.87 |

Branch points: k_ρ = k1 (k_z1 = 0, removed by the sin/cosh maps) and k_ρ = k2 (k_z2 = 0; off-axis for a lossy ground, on-axis for a lossless one, handled with geometrically graded panels). Surface-wave poles: for Re ε2 > 0 the TM pole lies off the proper sheet's real axis, so the real-axis path is valid; Re ε2 ≤ 0 (plasmonic ground, e.g. a dense collisionless plasma) is refused. The split at k_ρ = k1 is a property of the integration path, not a physical decomposition: each part carries an endpoint (branch-point) contribution that the other cancels. It is meaningful only where the cancellation column is ≈ 1. Where it is ≫ 1 (h ≳ λ/4 here) the two parts are each much larger than the total and the 'evanescent fraction' near 0.5 carries no physical meaning. As h → 0 the cancellation column → 1 and the evanescent (k_ρ > k1) part genuinely dominates the reaction field; over a lossy ground the fixed-moment power then grows without bound (near-field dissipation ∝ ε″/h³, the planar analogue of the C1 near-source divergence) and the cut-off k_max ≈ 46/(2h) and the work grow ∝ 1/h; the point dipole itself is singular at h = 0.
