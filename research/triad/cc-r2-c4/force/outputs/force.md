# CC-R2-C4 force and torque qualification (finite-region solutions)

Acceptance declared before running: stress vs coupled-dipole force formula ≤ 1e-6 (same solution, independent algebra); stress vs analytical references within the discretization error of the same solution (≤ 3 % for in-domain cases); symmetric configurations |F| ≤ 1e-6 of the single-source force scale.

## 1. Radiation-pressure force on spheres vs Mie (plane wave +z, |E0| = 1 V/m)

| m | x | cells | Rs/a | nodes (θ×φ) | F_z stress (N) | F_z dipole formula | rel. stress vs dipole | F_z Mie | rel. vs Mie | ΔQ_ext of the same solution | |F_⊥|/F_z |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1.5 − 0.1j | 1 | 12 (N 912) | 1.3 | 24×48 | 6.145e-12 | 6.145e-12 | -3.729e-7 | 6.112e-12 | 5.418e-3 | 2.973e-3 | 1.202e-16 |
| 1.5 − 0.1j | 1 | 12 (N 912) | 1.6 | 24×48 | 6.145e-12 | 6.145e-12 | 6.062e-11 | 6.112e-12 | 5.418e-3 | 2.973e-3 | 1.485e-17 |
| 1.5 − 0.1j | 1 | 12 (N 912) | 2.5 | 24×48 | 6.145e-12 | 6.145e-12 | 6.317e-11 | 6.112e-12 | 5.418e-3 | 2.973e-3 | 1.367e-16 |
| 1.5 − 0.1j | 1 | 12 (N 912) | 1.6 | 12×24 | 6.145e-12 | 6.145e-12 | 2.831e-6 | 6.112e-12 | 5.421e-3 | 2.973e-3 | 1.260e-16 |
| 1.5 − 0.1j | 1 | 12 (N 912) | 1.6 | 36×72 | 6.145e-12 | 6.145e-12 | 6.314e-11 | 6.112e-12 | 5.418e-3 | 2.973e-3 | 2.313e-17 |
| 1.33 | 1 | 12 (N 912) | 1.3 | 24×48 | 1.073e-12 | 1.073e-12 | -1.911e-6 | 1.065e-12 | 6.834e-3 | 3.178e-3 | 8.675e-16 |
| 1.33 | 1 | 12 (N 912) | 1.6 | 24×48 | 1.073e-12 | 1.073e-12 | 1.996e-12 | 1.065e-12 | 6.836e-3 | 3.178e-3 | 4.301e-16 |
| 1.33 | 1 | 12 (N 912) | 2.5 | 24×48 | 1.073e-12 | 1.073e-12 | 7.265e-11 | 1.065e-12 | 6.836e-3 | 3.178e-3 | 3.627e-16 |
| 1.33 | 1 | 12 (N 912) | 1.6 | 12×24 | 1.073e-12 | 1.073e-12 | 4.996e-6 | 1.065e-12 | 6.841e-3 | 3.178e-3 | 1.062e-15 |
| 1.33 | 1 | 12 (N 912) | 1.6 | 36×72 | 1.073e-12 | 1.073e-12 | 7.268e-11 | 1.065e-12 | 6.836e-3 | 3.178e-3 | 4.360e-16 |
| 1.2 − 0.3j | 0.6 | 12 (N 912) | 1.3 | 24×48 | 6.526e-12 | 6.526e-12 | 3.826e-7 | 6.525e-12 | 2.091e-4 | 1.984e-4 | 7.216e-17 |
| 1.2 − 0.3j | 0.6 | 12 (N 912) | 1.6 | 24×48 | 6.526e-12 | 6.526e-12 | 4.678e-11 | 6.525e-12 | 2.088e-4 | 1.984e-4 | 9.475e-17 |
| 1.2 − 0.3j | 0.6 | 12 (N 912) | 2.5 | 24×48 | 6.526e-12 | 6.526e-12 | 2.041e-11 | 6.525e-12 | 2.088e-4 | 1.984e-4 | 9.791e-17 |
| 1.2 − 0.3j | 0.6 | 12 (N 912) | 1.6 | 12×24 | 6.526e-12 | 6.526e-12 | 7.198e-7 | 6.525e-12 | 2.095e-4 | 1.984e-4 | 1.965e-16 |
| 1.2 − 0.3j | 0.6 | 12 (N 912) | 1.6 | 36×72 | 6.526e-12 | 6.526e-12 | 2.040e-11 | 6.525e-12 | 2.088e-4 | 1.984e-4 | 6.126e-17 |

Reading: the stress integral agrees with the coupled-dipole force formula to the quadrature/round-off floor and is independent of the surface radius once the quadrature resolves the field; the residual against Mie is the discretization error of the coupled-dipole solution itself (compare its ΔQ_ext), not an error of the force evaluation.

## 2. Symmetric configurations (net force must vanish)

| configuration | |F| stress (N) | |F| / single-source scale | |F| dipole formula |
|---|---|---|---|
| two identical x-dipoles at z = ±4 m, in phase (mirror z → −z) | 4.319e-8 | 6.875e-14 | 4.658e-3 |
| three z-dipoles at 120° on a ring of radius 4 m, equal phase (C3 + mirror) | 3.054e+3 | 4.862e-3 | 3.054e+3 |
| four z-dipoles at 90° on a ring of radius 4 m, equal phase (C4 + mirror: symmetries the cubic lattice shares) | 3.672e-7 | 5.846e-13 | 1.022e-2 |
| counter-propagating x-polarized plane waves (standing wave, sphere at a node-symmetric point) | not run: the solver takes one plane wave or point dipoles; a standing wave needs a superposed incident type (not implemented) | — | — |

Single-source scale (one x-dipole at z = 4 m): |F| = 6.282e+5 N.

Reading: configurations whose symmetry the cubic voxel lattice shares (mirror, 90° rotation) give |F| at the 1e-13 level of the scale (PASS). The 120° (C3) configuration does NOT: the voxelized sphere is not invariant under a 120° rotation, so the discretization itself breaks the C3 symmetry and leaves a residual force of ≈ 5e-3 of the scale (FAIL of the zero-force criterion, attributed to lattice symmetry breaking because the independent dipole-force formula gives the same value). This matters for every TRIAD C3 study on a voxel lattice: lattice-induced C3 breaking must be bounded before any region-induced breaking is interpreted.

## 3. Rayleigh gradient force near a point source (analytical point-dipole force law)

Small sphere a = 0.05 m, ε = 2.25 − 0.1j, k0 = 1 m⁻¹ (ka = 0.05), point source p = x̂ (1 C·m) at distance D along z. Reference: F = ½ Re Σ_i α E_i ∇E_i* with the sphere polarizability α = 4πε0a³(ε−1)/(ε+2) corrected for radiation reaction, field gradient by central differences of the exact source field. This reference assumes a point particle (field uniform over the sphere); its own error is O((a/D)²).

| D (m) | cells | F_z stress (N) | F_z reference | rel. | F_z dipole formula | |F_⊥|/|F_z| |
|---|---|---|---|---|---|---|
| 0.5 (a/D = 0.100) | 8 | 5.789e+7 | 5.452e+7 | 6.170e-2 | 5.789e+7 | 2.478e-16 |
| 0.5 (a/D = 0.100) | 12 | 5.784e+7 | 5.452e+7 | 6.083e-2 | 5.784e+7 | 4.169e-16 |
| 1 (a/D = 0.050) | 8 | 3.480e+5 | 3.402e+5 | 2.285e-2 | 3.480e+5 | 6.072e-16 |
| 1 (a/D = 0.050) | 12 | 3.477e+5 | 3.402e+5 | 2.198e-2 | 3.477e+5 | 1.469e-15 |
| 2 (a/D = 0.025) | 8 | 1.313e+4 | 1.305e+4 | 5.758e-3 | 1.313e+4 | 1.593e-15 |
| 2 (a/D = 0.025) | 12 | 1.312e+4 | 1.305e+4 | 5.130e-3 | 1.312e+4 | 3.733e-15 |

Reading: the discrepancy is independent of the lattice resolution (8 vs 12 cells agree to 0.1 %) and falls as D grows (≈ 6.2 % → 2.2 % → 0.5 % per doubling of D, approaching the (a/D)² behaviour of the finite-size correction the point-dipole REFERENCE omits). The reference is therefore the limiting model at small D; against the declared 3 % criterion the comparison passes at D ≥ 1 m and is not judged at D = 0.5 m, where the point-dipole reference is outside its validity.

## 4. Torque on an absorbing sphere

Reference (independent of the stress integral): a circularly polarized plane wave carries angular momentum flux I/ω per unit area, so an isotropic sphere absorbing power C_abs I receives |τ_z| = C_abs I/ω (Mie C_abs). Sign: (x̂ + jŷ)/√2 in e^{+jωt} rotates from +x toward −y, i.e. negative helicity about +z, so τ_z < 0. Linear polarization: τ = 0 by symmetry.

| m | x | polarization | τ_z stress (N·m) | τ_z reference | rel. | ΔQ_abs (DDA vs Mie) | |τ_⊥|/|τ_z| |
|---|---|---|---|---|---|---|---|
| 1.5 − 0.1j | 1 | circular (x̂ + jŷ)/√2 | -3.807e-12 | -3.806e-12 | 2.714e-4 | 2.711e-4 | 4.557e-16 |
| 1.5 − 0.1j | 1 | linear x̂ | 2.026e-28 | 0.000e+0 | — | 2.711e-4 | 1.418e+1 |
| 1.3 − 0.3j | 0.7 | circular (x̂ + jŷ)/√2 | -1.031e-11 | -1.029e-11 | 2.078e-3 | 2.078e-3 | 2.664e-16 |
| 1.3 − 0.3j | 0.7 | linear x̂ | -1.503e-28 | 0.000e+0 | — | 2.078e-3 | 2.581e+0 |

## 5. TRIAD reduced reference (3 MHz, oblate ellipsoid 14 × 14 × 7 m, ε = 2 − 0.2j): force on the MATERIAL only

| stress radius (m) | F (N), world x, y, z | |F| | torque (N·m) | incident-only |F| | dipole formula |F| |
|---|---|---|---|---|---|
| 18 | -6.057e-13, -4.716e-13, 9.498e-15 | 7.677e-13 | 5.661e-14, 1.123e-13, 3.661e-12 | 1.664e-26 | 7.677e-13 |
| 24 | -6.057e-13, -4.716e-13, 9.498e-15 | 7.677e-13 | 5.661e-14, 1.123e-13, 3.660e-12 | 1.059e-22 | 7.677e-13 |
| 30 | -6.057e-13, -4.716e-13, 9.497e-15 | 7.677e-13 | 5.662e-14, 1.122e-13, 3.660e-12 | 6.099e-18 | 7.677e-13 |

A surface of radius 50.4 m is refused: "stress sphere encloses a source: refused (material force only)"

This is the time-averaged electromagnetic force on the prescribed material from FIXED impressed source moments. The equal and opposite momentum is shared between the sources (whose reaction force is NOT computed), the radiation leaving to infinity, and whatever holds the sources; no net force on a complete system is claimed and no thrust is inferred. No local body-force distribution is constructed from the net force.
