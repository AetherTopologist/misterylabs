# The spacetime pressure differential: from analogy to candidate observables

**Status: design.**
- Mister Y describes transport in terms of "pressure" (space compressed ahead, expanded behind) and "friction".
- This document translates those analogies into quantities that general relativity and electromagnetism actually define.
- It states which ones exist in a prescribed Alcubierre or Natário geometry, and how a nose-to-tail differential could be measured in the metric lab.
- **No literal spacetime friction coefficient is introduced.**

## 1. Eight distinct quantities that "pressure" can mean

| Quantity | Defined by | Units | Exists in vacuum spacetime? | In TRIAD today |
|---|---|---|---|---|
| **Material pressure** p | Isotropic part of a material's stress tensor | Pa | No (requires matter) | No (stationary solids only; no mechanics) |
| **Electromagnetic stress** | Maxwell stress tensor T_ij = ε0(E_iE_j − ½δE²) + (1/μ0)(B_iB_j − ½δB²) | Pa | Yes, wherever fields are present | Yes: vacuum-exterior stress (C4 force and torque) |
| **Effective optical geometry** | Refractive index n(x) acting on light like an effective (Gordon) metric | dimensionless | No. It is a property of a **medium**; light bends, spacetime does not | Prescribed ε only; optical (R5) not implemented |
| **Spacetime expansion** θ | Volume rate of change of an observer family (−K) | s⁻¹ (θc in m⁻¹ units) | Yes (geometric) | No (R6) |
| **Geometric shear** σ_ij | Trace-free part of the extrinsic curvature: shape change without volume change | s⁻¹ | Yes | No (R6) |
| **Directional stress-energy** T^ij, j^i | Stress and momentum density that the geometry *requires* of matter (inverse path) | Pa, kg/(m²·s) | Only as a requirement | No (R7) |
| **Proper acceleration** | Acceleration felt by an observer (accelerometer reading) | m/s² | Yes, observer-dependent | No (R6) |
| **Tidal acceleration** | Relative acceleration of nearby free particles, −R^i_{0j0}ξ^j | m/s² per m (s⁻²) | Yes | No (R6) |

The analogy "space is compressed in front and expanded behind" refers to **θ**. "The ship is pushed" would require **proper acceleration** or a **force**. In Alcubierre and Natário geometries those vanish for the ship: it is in free fall with α = 1. "Pressure in the walls" refers to the **required stress-energy T^ij** of whatever matter would source the geometry.

These are different quantities with different units and different observer dependence. The lab keeps them separate.

## 2. Friction

- There is **no dissipative term** in a vacuum metric. Geodesic motion through a prescribed geometry has no drag.
- Dissipation enters only through a material stress-energy with a viscous or other dissipative part: T^ij ⊃ −2ηθ^ij − ζθδ^ij for a fluid. That needs a matter model and its transport coefficients (η, ζ), with their own governing theory.
- Electromagnetic absorption in TRIAD materials is real dissipation, ½ωε0ε″|E|², and it is already computed (R2-C4, R3-A). It heats matter. It is not friction acting on spacetime.

**Rule:** "spacetime friction" may appear only as a hypothesis entry with an explicit governing equation (DMAH §3 rules). Until then the lab reports no friction coefficient.

## 3. A nose-to-tail transport-axis differential in prescribed geometries

**Setup**
- Bubble centre x_s; transport axis x̂.
- A nose point x_n = x_s + s x̂ and a tail point x_t = x_s − s x̂, for a declared offset s (for example s = R, on the wall).
- For a diagnostic Q, define:
  - Δ_axis[Q] = Q(x_n) − Q(x_t);
  - its odd part along the axis, O[Q](s) = ½(Q(x_s + s x̂) − Q(x_s − s x̂)).

**Results by quantity**

| Q | Alcubierre | Natário | Label |
|---|---|---|---|
| Expansion θ | Odd in (x − x_s): contraction at the nose, expansion at the tail. **Δ_axis[θ] ≠ 0.** This is the mathematical content of "compression ahead, expansion behind". | θ ≡ 0, so Δ_axis[θ] = 0. The "parting" is pure shear. | OBSERVER (Eulerian) |
| Shear σ² | Even along the axis | Non-zero in the walls; the transverse shear pattern is the parting. Measure O[σ_xy], O[σ_xz] off-axis. | OBSERVER |
| Eulerian energy density ρ_E | ∝ (y² + z²)(f′)²: **zero on the axis**, symmetric nose/tail, so Δ_axis[ρ_E] = 0 | ∝ −K_ijK^ij; symmetry to be computed | OBSERVER |
| Required momentum density j^x | Computed from the momentum constraint; its axial asymmetry is a candidate "push" diagnostic of the *required matter* | Same | OBSERVER |
| Shift β^x | Coordinate quantity. Its nose-to-tail difference depends on the slicing. | Same | COORDINATE (not a physical differential) |
| Proper acceleration of the ship | 0 (geodesic) | 0 | INVARIANT |
| Tidal eigenvalues over a ship length ℓ | ≈ 0 in a flat interior (ℓ < R − 1/σ); non-zero if the ship reaches the wall | Same | OBSERVER |
| Curvature invariants (Kretschmann) | Concentrated in the wall. Fore-aft symmetry to be computed. | Same | INVARIANT |

**Proposed canonical "transport-axis differential" set** (R6-B outputs):
1. Δ_axis[θ] for Eulerian observers. The Alcubierre-type differential.
2. Odd-part shear profile O[σ](s) off-axis. The Natário-type differential.
3. Axial asymmetry of the **required** momentum density, Δ_axis[j^x]. A statement about the matter a geometry would need, not about any source TRIAD has.
4. Ship proper acceleration and tidal eigenvalues. Expected 0 and ≈ 0: the occupants feel no "pressure".

Each is reported with its label from the table above. None is called a pressure unless it has units of Pa. Only T^ij and the EM stress do.

## 4. Four directions that must stay independent

| Direction | Domain | Source of its value |
|---|---|---|
| Source orbital rotation (axis and sense of the orbs' motion) | L-G | engine kinematics |
| Electromagnetic phase winding (q-class, sense of phase progression around the formation) | L-Φ / L-F | prescribed phases; R1A/R1B diagnostics |
| Metric shift direction (direction of β or X) | L-S | a **parameter** of the prescribed metric |
| Vehicle transport direction (velocity of the craft) | L-G / L-S | engine kinematics (TRIAD) or v_s (lab) |

**Requirements**
- No code path sets any one of these from another. The future lab test suite must include a test that changing the orbit sense or the phase winding leaves the metric parameters unchanged, and the reverse.
- Presentation may show them on the same scene, but must label each with its domain. It must not animate them in lock-step unless they were set equal by the user, and then the label says "set equal by the user", not "caused".
- Equality of the first two with the last two is exactly the content of H-DMA-7. That hypothesis is not supported, because H-DMA-5 is not.
