# Metric Engineering Gap instrument (R7/R8): design

**Status: design.**
- The registry entry is `metric-engineering-gap` (tier `conceptual`, `run: "none"`).
- The order-of-magnitude scales are already computed in `outputs/gap-scales.md`, by `scripts/gap-scales.ts`.

## 1. Purpose

Compare, in **conventional general relativity**:
- (A) the stress-energy **available** from declared physical sources (forward path); with
- (B) the stress-energy **required** by a prescribed transport geometry (inverse path, `hard-problem-of-wormholes.md`).

The comparison is per component, per region and in sign. The instrument measures a gap. It never certifies a device.

## 2. Inputs

| Side | Input | Source | Completeness flag |
|---|---|---|---|
| A: available | T_EM^μν from solved fields | TRIAD finite-region / immersed results (phasor → cycle-averaged T^μν) | **INCOMPLETE SOURCE**: EM only |
| A | Material T^μν (rest-mass energy, pressure, elastic stress) | future R4 (material evolution) | absent until R4 |
| A | Support and confinement stresses, device mass-energy | declared engineering model (future) | absent |
| A | Conservation residual ∇_μT^μν of the declared total | computed | required for any "support" verdict |
| B: required | (c⁴/8πG) G^μν of the prescribed metric | R6 metric lab | complete by construction |
| Shared | Observer family, slicing, grid, units | instrument | — |

## 3. The completeness rule

**An electromagnetic-only stress-energy tensor is not a complete source model** wherever currents, supports, confinement or material forces are present.
- Reason: ∂_μ T_EM^μν = −F^νλ J_λ ≠ 0 where charges move. The momentum goes into the material and its supports.
- The instrument therefore labels any EM-only comparison **INCOMPLETE SOURCE: magnitude and sign scale only**, and refuses the verdict "source supports geometry".

**To make a source claim, all of the following are required:**
1. a declared total T^μν = T_EM + T_matter + T_supports + …;
2. ∇_μ T^μν = 0 within a stated tolerance over the comparison region;
3. a forward geometry prediction from that total (linearized GR is enough for laboratory sources);
4. the comparison in §4 passing pre-registered tolerances.

## 4. Outputs

All outputs are on a shared grid and slicing. Each carries its label: OBSERVER or INVARIANT, as in the metric lab.

| Output | Definition |
|---|---|
| Energy density | ρ_A, ρ_B (J/m³). Ratio map log₁₀\|ρ_B/ρ_A\|. Sign-mismatch mask. |
| Directional stresses | Principal stresses of T^ij for A and B (Pa). Principal-axis alignment. |
| Energy and momentum flux | S_A^i/c, j_B^i (kg/(m²·s)). Flux through the bubble wall or throat surface. |
| Energy-condition status | B: NEC, WEC, SEC, DEC (Eulerian and observer-optimized), with violation fraction and depth. A: classical EM satisfies the WEC and DEC, which is checked as a consistency test. |
| Magnitude discrepancy | peak \|ρ_B\| / peak ρ_A; integrated \|E_B,neg\| / E_A; per component. |
| Spatial-distribution discrepancy | normalized overlap ∫\|ρ_A\|\|ρ_B\| / (‖ρ_A‖‖ρ_B‖); centroid offset; support-region mismatch. |
| Conservation requirement | ∇_μT_A^μν residual (must be ≈ 0 for a complete source); ∇_μT_B^μν ≡ 0 (Bianchi identity check of the lab). |
| Verdict | One of: **SIGN GAP**; **MAGNITUDE GAP of N orders**; **DISTRIBUTION GAP**; **INCOMPLETE SOURCE**; **CONSISTENT WITHIN TOLERANCE** (requires §3 rules 1–4). |

## 5. Expected first verdict (from `outputs/gap-scales.md`)

| Case | Verdict |
|---|---|
| Alcubierre, v_s = 0.01c, R = 50 m, σ = 1 m⁻¹, against classical EM at the Schwinger limit | **SIGN GAP** (required ρ < 0; EM ρ ≥ 0), plus **MAGNITUDE GAP ≈ 12.6 orders** |
| Same geometry, at 1 MV/m | ≈ 36.8 orders |
| Ellis wormhole against classical EM | **SIGN GAP** at every point (NEC violated everywhere for B, satisfied for A) |

These follow from established physics. The instrument's job is to make them inspectable, not to soften them.

## 6. Speculative modifications

Any comparison that uses a theory other than GR must name the hypothesis (`H-DMA-5.x`, see `dmah-register.md` §3) and its field equation. The instrument then runs the comparison twice, once with GR and once with the alternative, and shows both. It never replaces GR silently.

## 7. Phasing

| Stage | Content | Depends on |
|---|---|---|
| G-0 | Scale table (done: `outputs/gap-scales.md`) | — |
| G-1 | EM-only comparison against R6-B / R6-C geometries, labelled INCOMPLETE SOURCE | R6-B, R6-C; an EM stress-energy adapter for TRIAD results |
| G-2 | Complete-system comparison with declared supports and matter; conservation residual | R4 (material mechanics), declared engineering model |
| G-3 | Forward linearized-GR prediction from the complete A; compared with B | G-2 |
| G-4 | Alternative-theory runs (optional), each with its own hypothesis ID | G-3 + DMAH §3 |
