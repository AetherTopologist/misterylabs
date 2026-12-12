# Parting the Waters — Natário zero-expansion shift (independent L-S lane; design only)

**Status: design; NOT IMPLEMENTED; no link to L-F, L-M or TRIAD.** A prescribed metric is a geometry statement. Nothing computed in L-F or L-M sources it. No transport claim is made.

## Conventions

Signature (−,+,+,+), G = c = 1 in the derivation, SI on output. 3+1 split with lapse N = 1 and flat spatial slices:
ds² = −dt² + δ_ij (dx^i − X^i dt)(dx^j − X^j dt), shift β^i = −X^i.
Eulerian observers n^μ = (1, X^i). Extrinsic curvature (sign convention K_ij = −∇_i n_j, so that K = −θ):
K_ij = ½(∂_i X_j + ∂_j X_i).

## Zero expansion

θ = −K = −∂_i X^i. Natário's class (Class. Quantum Grav. 19 (2002) 1157) takes ∇·X = 0, so Eulerian volume elements neither expand nor contract. A divergence-free X is built as X = ∇×A (e.g. A built from a smooth profile f(r) along the motion axis). θ = 0 exactly; the shear K_ij is not zero.

## Shear, curvature, stress–energy

- Shear: σ_ij = K_ij − ⅓Kδ_ij = K_ij (since K = 0).
- Spatial slices are flat: ³R = 0.
- Hamiltonian constraint: 16πρ = ³R + K² − K_ij K^ij ⇒ **ρ = −(1/16π) K_ij K^ij ≤ 0**, the energy density seen by Eulerian observers.
- Momentum constraint: 8π j_i = ∂^j K_ij − ∂_i K = ½∇²X_i (with ∇·X = 0).
- Spatial stresses follow from the evolution equations; computed numerically from the prescribed X(t, x), never fitted.

## Energy conditions

Wherever K_ij ≠ 0, ρ < 0 for Eulerian observers: the **weak energy condition is violated**; the null energy condition is then violated as well along suitable null directions (to be checked numerically per profile). This is a property of the prescribed geometry, not a prediction that any field configuration produces it.

## Implementation plan (future)

1. `metric/natario.ts`: X(x) = ∇×A from an analytic profile; finite-difference K_ij; ρ, j_i maps; check ∇·X = 0 to machine precision and ρ ≤ 0 pointwise.
2. Benchmarks: Alcubierre limit comparison of ρ sign structure; integrated negative energy vs wall thickness scaling (reproduced, not asserted).
3. Labels: "prescribed metric", "Eulerian energy density", "energy conditions violated".
