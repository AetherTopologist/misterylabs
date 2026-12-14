# The Hard Problem of Wormholes: engineering gap between prescribed geometry and realizable sources

**Status: canonical research design (R8). Nothing here is implemented.**

The hard problem is not writing down a transport metric; that is easy. It is showing that some physically realizable, complete, conserved source produces it. This document defines both directions of that problem and how they could eventually meet.

## 1. Two different objects

**Warp geometries** (Alcubierre 1994; Natário 2002; Van Den Broeck 1999; and later variants)

| Property | Description |
|---|---|
| Topology | Trivial (ℝ⁴) |
| Interior | A localized region whose interior moves relative to distant observers |
| Defining structure | The shift vector field β^i(x, t). The spatial slices can be flat. |
| Speed | Superluminal coordinate speeds are possible on paper, but then the bubble wall is causally disconnected from the interior (horizon problem). |
| Generic requirement | **Negative** Eulerian energy density. Generic warp drives violate the null energy condition (Santiago, Schuster & Visser 2022). |
| Subluminal positive-energy shells | Reported (e.g. Fuchs, Helmerich et al. 2024, with a matter shell). These do not exceed c. |

**Traversable wormholes** (Morris & Thorne 1988; Ellis 1973 "drainhole")

| Property | Description |
|---|---|
| Topology | **Non-trivial**: a throat connecting two asymptotic regions, or two distant parts of one region |
| Defining structure | The shape function b(r) and redshift function Φ(r) |
| Throat condition | The flare-out condition b′(r₀) < 1 at the throat b(r₀) = r₀ |
| Energy condition | The NEC is violated at the throat. For Ellis–Bronnikov (Φ = 0, b = r₀²/r), ρ + p_r = −r₀²/(4πr⁴) < 0 everywhere (G = c = 1). |
| Creation | Classical GR does not allow a topology change to be created smoothly from trivial topology without causality problems (topology-change theorems). Making a wormhole is a separate problem from sustaining one. |

**Why the distinction matters.** A warp geometry moves a region without changing topology. A wormhole changes connectivity. They need different metrics, different diagnostics and different source budgets, and neither implies the other. The metric lab keeps them as separate families.

## 2. Forward physical path (sources → geometry)

```
declared physical sources  →  fields (EM, material)  →  COMPLETE stress-energy T^μν  →  ∇_μT^μν = 0 checked
                           →  Einstein equations G_μν = (8πG/c⁴)T_μν  →  predicted metric g_μν (weak-field or full)
```

**Stages**
1. **Sources.** TRIAD R1–R3 provide parts of this: prescribed dipoles, fields, absorption and heating.
2. **Complete T^μν.** The total must include:
   - electromagnetic stress-energy, T_EM^μν = (1/μ0)[F^μα F^ν_α − ¼ g^μν F²];
   - material stress-energy (density, pressure, elastic stress);
   - the reaction stresses in supports and confinement;
   - the device's own mass-energy.

   An EM-only T^μν is **not** conserved where external currents or material forces act, because ∂_μ T_EM^μν = −F^νλ J_λ.
3. **Conservation.** ∇_μ T^μν = 0 is required for the complete system. It is a consistency condition of the Einstein equations (the Bianchi identity), not an option.
4. **Geometry.**
   - For laboratory sources, linearized GR suffices: □h̄_μν = −(16πG/c⁴) T_μν.
   - The scale is curvature ~ 8πG u/c⁴. For 1 MV/m that is ≈ 9e-43 m⁻², and a metric perturbation over 100 m is ~1e-38 (`outputs/gap-scales.md` §2).
5. **Prediction.** Observable metric effects (clock rates, deflection) follow from the predicted g_μν.

**Status:**
- Stages 1–2 are partly implemented, and stationary only.
- Stages 3–5 are not implemented. A weak-field forward solver is proposed as R7-F.

## 3. Inverse metric path (geometry → required sources)

```
desired transport geometry  →  metric g_μν (prescribed)  →  curvature (Riemann, Ricci, Einstein)
                            →  required T^μν = (c⁴/8πG) G_μν  →  energy conditions, magnitudes, distribution  →  realizability assessment
```

**Stages**
1. **Prescribe the metric.** Use the families in `metric-laboratory-design.md`.
2. **Compute curvature exactly.** Analytic where possible; automatic differentiation or high-order finite differences otherwise.
3. **Required T^μν.** This is pure algebra on G_μν. It always "succeeds", and that is the trap: **an inverse Einstein calculation produces the stress-energy a geometry needs. It does not show that this stress-energy can be built, sourced, confined or stabilized.**
4. **Assess the required T^μν:**
   - the Hawking–Ellis type;
   - NEC, WEC, SEC and DEC over **all** observers, not only Eulerian ones (warpax shows that Eulerian-only checks miss violations);
   - peak and integrated magnitudes;
   - spatial distribution;
   - momentum flux;
   - whether any known matter model has that equation of state.
5. **Realizability verdict.** Each is explicit:

   | Verdict | Meaning |
   |---|---|
   | violates energy conditions | needs exotic matter |
   | satisfies them but exceeds available magnitudes by N orders | — |
   | plausible matter model exists | — |
   | not assessable | — |

**Status:** not implemented. It is proposed as R7-I, after the R6 lab.

## 4. Comparing the two paths

The comparison is made on **stress-energy**, not on pictures of fields or metrics. It is the job of the Engineering Gap instrument (`engineering-gap-instrument.md`).

1. **Common frame and observers.**
   - Express both T^μν on the same slicing: Eulerian observers of the prescribed metric, plus an optimized observer search for energy conditions.
   - Use SI units.
2. **Pointwise components.**
   - Energy density ρ.
   - Momentum density / energy flux S^i/c.
   - Principal stresses (eigenvalues of T^ij).
   - Compare sign and magnitude on a shared grid.
3. **Integrated measures.**
   - Total energy (frame-dependent; state the frame).
   - Total negative energy.
   - Peak |ρ|.
   - Integrated momentum flux through the bubble wall or throat.
4. **Discrepancy metrics.**
   - log₁₀ magnitude ratio.
   - Sign-mismatch fraction of volume.
   - Normalized spatial overlap of |ρ| distributions.
   - Conservation residual of the available (forward) T^μν.
5. **Interpretation rule.**
   - A forward source "supports" a geometry only if the full T^μν (not just ρ) matches within stated tolerances everywhere that matters, **and** is conserved.
   - Matching one component, or matching a field-line shape, is not support.

**Expected first result** (already clear from `outputs/gap-scales.md`):

| Discrepancy | Size |
|---|---|
| Magnitude, Schwinger-limit fields vs a 0.01c, R = 50 m, σ = 1 m⁻¹ Alcubierre geometry | ≥ 10¹² |
| Magnitude, at 1 MV/m | ~10³⁷ |
| Sign | wrong, because classical EM obeys the dominant energy condition |

The instrument's value is to make that gap precise, per component and per region, and to show which proposed modifications would be needed to close it. It does not hide the gap.

## 5. What would change the conclusion

- A conventional-physics source with negative energy density at macroscopic scale. Quantum inequalities (Ford, Roman, Pfenning) severely constrain this; the Casimir effect is the standard small-scale example.
- A positive-energy, subluminal geometry whose required T^μν matches a buildable matter shell (the subject of current literature).
- A modified theory (H-DMA-5.x) with an independently tested prediction.

None is assumed here.
