# Parting the Waters: prescribed-metric laboratory (R6), implementation contract

**Status: design. Not implemented in this checkpoint. No numerical-relativity engine is added.**

- This is an independent L-S wing. It **prescribes** metrics and computes their geometric consequences.
- It never takes TRIAD fields, materials or sources as input.
- It extends `cc-r2-c3/lanes/parting-the-waters-natario.md`.

## 1. Conventions

**Signature and sign conventions**
- Signature (−, +, +, +).
- Riemann, Ricci and Einstein tensors follow Misner–Thorne–Wheeler: R^ρ_σμν = ∂_μΓ^ρ_νσ − …, R_μν = R^ρ_μρν, G_μν = R_μν − ½Rg_μν.
- Einstein equations: G_μν = (8πG/c⁴) T_μν.

**Units**
- Internally, geometric units G = c = 1 with a declared length scale L (m).
- Every output is converted to SI:

| Quantity | SI unit |
|---|---|
| Lengths | m |
| Times | s |
| Curvature | m⁻² |
| Energy density | J/m³ (multiply the geometric value by c⁴/(8πG) = 4.815e42 J/m³ per m⁻²) |
| Accelerations | m/s² |
| Tidal tensors | s⁻² |

- Velocities are reported as v/c.

**3+1 form, used for every family:**
ds² = −α² c²dt² + γ_ij (dx^i + β^i c dt)(dx^j + β^j c dt).
- α is the lapse.
- β^i is the shift. The sign convention is stated per family. Alcubierre writes the metric with dx − v_s f dt, so β^x = −v_s f/c.
- γ_ij is the spatial metric.

**Eulerian observers.** n^μ is normal to the t = const slices. Their extrinsic curvature is K_ij = −(1/2α)(∂_t γ_ij − D_iβ_j − D_jβ_i), and their expansion is θ = −K.

**Coordinates.** Cartesian (t, x, y, z), with bubble centre x_s(t) = v_s t on the x axis. Spherical (t, r, θ, φ) is used for Schwarzschild and wormholes; wormholes also use the proper radial distance l.

## 2. Coordinate-dependent vs invariant quantities

Every lab output carries one of these labels, and presentation must show it.

| Quantity | Depends on | Label |
|---|---|---|
| Lapse α, shift β^i, spatial metric γ_ij, coordinate speed | coordinates and slicing | COORDINATE |
| Expansion θ, shear σ_ij, vorticity ω_ij of the Eulerian congruence | the chosen observer family | OBSERVER (Eulerian) |
| Eulerian energy density ρ_E = T_μν n^μ n^ν, momentum density j_i | observer family | OBSERVER (Eulerian) |
| Ricci scalar R, Kretschmann K = R_abcd R^abcd, Weyl square C_abcd C^abcd | none | INVARIANT |
| Eigenvalues of T^μ_ν, Hawking–Ellis type | none | INVARIANT |
| Energy conditions checked over **all** timelike or null vectors | none | INVARIANT |
| Energy conditions checked for Eulerian observers only | observer family | OBSERVER (insufficient on its own: Santiago, Schuster & Visser 2022; Le 2026) |
| Proper time along a specified worldline | the worldline | INVARIANT for that worldline |
| Proper acceleration magnitude of a specified worldline | the worldline | INVARIANT for that worldline |
| Tidal tensor E_ij = R_{0i0j} in an observer's frame | the observer | OBSERVER; its eigenvalues are physical stretch and squeeze rates for that observer |
| Horizons, causal structure | none | INVARIANT (their coordinate location is not) |

All the families here use **hypersurface-orthogonal** Eulerian observers, so their vorticity is zero. The vorticity diagnostic is kept for families that are not of this kind.

## 3. Reference metrics

For each family: the line element, the 3+1 quantities, analytic benchmarks (the lab's acceptance references) and the expected diagnostics.

### 3.1 Minkowski: the null test

- **Metric:** α = 1, β = 0, γ = δ.
- **Benchmark:** every curvature component and every T^μν is zero to round-off. Geodesics are straight lines, and τ = t/γ_Lorentz for moving observers.
- **Use:** pipeline sanity check. Any non-zero output is a bug.

### 3.2 Schwarzschild: the static curvature reference

- **Metric:** ds² = −(1 − r_s/r)c²dt² + dr²/(1 − r_s/r) + r²dΩ², with r_s = 2GM/c².
- **3+1 form:** α = √(1 − r_s/r), β = 0. Use Painlevé–Gullstrand coordinates to test a non-zero shift: α = 1, β^r = √(r_s/r), flat slices. That is a good analytic test of the same shift machinery used by warp metrics.
- **Benchmarks:**

  | Quantity | Exact value |
  |---|---|
  | Kretschmann | K = 12 r_s²/r⁶ |
  | Ricci | R_μν = 0 (vacuum, so T^μν = 0) |
  | Static-observer proper acceleration | a = GM/(r²√(1 − r_s/r)) |
  | Tidal eigenvalues, static observer (Newtonian-exact form) | radial −2GM/r³ (stretch), transverse +GM/r³ (squeeze) |
  | Event horizon | at r = r_s |

### 3.3 Alcubierre (1994)

- **Metric:** ds² = −c²dt² + (dx − v_s f(r_s) dt)² + dy² + dz².
  - r_s = √((x − x_s)² + y² + z²).
  - f(r_s) = [tanh(σ(r_s + R)) − tanh(σ(r_s − R))] / (2 tanh(σR)).
- **3+1:** α = 1, β^x = −v_s f/c, flat γ.
- **Expansion of Eulerian observers:** θ = (v_s/c) ((x − x_s)/r_s) df/dr_s. It is negative ahead of the bubble and positive behind, in Alcubierre's convention. The sign must be reproduced, not asserted.
- **Eulerian energy density (exact):** ρ_E c² = −(c⁴/8πG)(v_s/c)² (y² + z²)/(4r_s²) (df/dr_s)² ≤ 0. It is symmetric fore and aft, and peaks near r_s ≈ R at about (c⁴/8πG)(v_s/c)²σ²/16 (`outputs/gap-scales.md`).
- **Ship worldline** (the bubble centre):
  - It is a geodesic.
  - Proper time equals coordinate time (dτ = dt).
  - Proper acceleration is zero.
  - Tidal tensor is zero where f = 1 (the flat interior).
- **Energy conditions:** WEC violated wherever ρ_E < 0. NEC violation must be checked over null directions (generic warp result).
- **Causal limits:**
  - For v_s > c, the front wall is outside the future light cone of the interior. The ship cannot create, steer or stop the bubble (horizon problem).
  - The lab restricts default presets to v_s < c and labels any v_s ≥ c preset "SUPERLUMINAL: horizon present; outside the observer-robust checker's validity".

### 3.4 Natário (2002): zero expansion

- **Metric:** ds² = −c²dt² + Σ_i (dx^i − X^i dt)². The shift X is **divergence-free**, so θ = −K = −∂_iX^i/c = 0 exactly.
  - Construction: X = ∇ × A. Natário's field uses a profile n(r) equal to ½ inside the bubble and 0 far away, which gives X = v_s x̂ in the interior.
- **Diagnostics:**
  - θ ≡ 0. This is a pre-registered test to machine precision.
  - Shear σ_ij = K_ij.
  - ρ_E = −(c⁴/16πG) K_ij K^ij ≤ 0.
  - Momentum density 8πG j_i/c⁴ = ½∇²X_i.
- **Use:** this is the "parting" geometry. Space ahead is not compressed (θ = 0). It is sheared aside, and it closes behind. See `pressure-differential.md`.
- **Energy conditions:** WEC violated wherever K_ij ≠ 0. NEC is checked as in §3.3.

### 3.5 Traversable wormhole reference: Ellis–Bronnikov (Morris–Thorne class)

- **Metric:** ds² = −c²dt² + dl² + (l² + r₀²) dΩ².
  - The same thing in Morris–Thorne form: Φ = 0 and b(r) = r₀²/r, with areal radius r = √(l² + r₀²).
- **Benchmarks** (G = c = 1, then converted):
  - ρ = −r₀²/(8π r⁴);
  - p_r = −r₀²/(8π r⁴);
  - p_t = +r₀²/(8π r⁴);
  - ρ + p_r = −r₀²/(4π r⁴) < 0, so the **NEC is violated everywhere**, maximally at the throat r = r₀.
- **Geodesics:** radial geodesics cross the throat in finite proper time. Proper time equals coordinate time for a static traveller at rest, because Φ = 0.
- **Tidal acceleration:** compute E_ij for a radially moving traveller with speed v. Morris & Thorne's traversability constraint keeps it ≲ g⊕ over a body length. That is reported as a requirement, not assumed satisfied.
- **Topology:** non-trivial. The lab does **not** model formation of a wormhole, only a prescribed static one.

## 4. Diagnostics: definitions and outputs

| Diagnostic | Definition | Output (presentation contract) | Label |
|---|---|---|---|
| Lapse, shift, spatial metric | from the 3+1 form | `FieldSample` on a slice | COORDINATE |
| Expansion θ, shear σ² = σ_ijσ^ij, vorticity ω² | Eulerian congruence | `FieldSample` | OBSERVER |
| Curvature invariants: R, K, C² | full 4-metric | `FieldSample` | INVARIANT |
| Required T^μν | (c⁴/8πG) G^μν | ρ_E, j^i and principal stresses as `FieldSample`s | OBSERVER / INVARIANT (eigenvalues) |
| Energy conditions: NEC, WEC, SEC, DEC | (a) Eulerian; (b) optimized over the observer manifold (warpax-style); (c) Hawking–Ellis type | margin fields; violation fraction (scalar) | (a) OBSERVER (insufficient); (b), (c) INVARIANT |
| Geodesics | integrate the geodesic equation (RK4/RK45 with step control; conservation of g_μν u^μ u^ν monitored) | `PointSet` worldlines with τ channel | INVARIANT along the worldline |
| Proper time | ∫ dτ along a worldline | scalar | INVARIANT |
| Proper acceleration | \|a\| = √(a_μ a^μ), with a^μ = u^ν∇_ν u^μ | scalar per worldline | INVARIANT |
| Tidal acceleration | E_ij = R_{μiνj}u^μu^ν; ΔA = −E·ξ for body length ξ | eigenvalues (s⁻²), and m/s² over a declared body length | OBSERVER |
| Causal and horizon status | sign of g_tt and of the null-cone tilt along the axis; v_s vs c | flags; refusal of v_s ≥ c by default | INVARIANT |

## 5. Numerical method (when implemented)

- **Closed forms first.** Every family above has analytic metric derivatives. Christoffels and curvature are evaluated from analytic first and second derivatives (hand-derived, symbolic-checked).
- **Fourth-order central differences** are used only as an independent cross-check, and for user-defined profiles.
- **No time evolution.** Constant-velocity or static metrics only. No Einstein-equation solving, no gauge evolution, no numerical-relativity engine.
- Every benchmark has its tolerance **pre-registered** in `PREREGISTRATION.md` of the implementing checkpoint, before the first run (the C4 holdout practice).
- Grids: a bubble or throat-centred box, with ≥ 8 points across the wall thickness 1/σ and a wall-resolution check.
- **Pre-registered benchmarks:**
  - Minkowski is identically zero.
  - Schwarzschild Kretschmann and tidal eigenvalues hold to 1e-10 relative (analytic derivatives) and 1e-6 (FD).
  - Painlevé–Gullstrand curvature equals Schwarzschild curvature.
  - Alcubierre ρ_E and θ match the closed forms.
  - Natário θ = 0 to machine precision.
  - Ellis ρ, p_r, p_t match the closed forms.
  - Geodesic norm drift stays below 1e-10 over the integration.

## 6. Independent cross-validation: review of existing GR implementations

| Tool | Facts checked in this checkpoint | Suitability for TRIAD R6 |
|---|---|---|
| **warpax** (An T. Le; arXiv 2602.18023; *Class. Quantum Grav.* 43, 215013 (2026), doi 10.1088/1361-6382/aeb25a) | PyPI 1.6.1; MIT licence; Python ≥ 3.12; JAX, Optimistix, Diffrax. Autodiff Einstein tensor. Energy conditions checked by optimizing over observer directions, with Hawking–Ellis classification. Metrics: Alcubierre, Lentz, Van Den Broeck, Natário, Rodal, a warp shell. Curvature tutorial checks Minkowski and Schwarzschild against analytic results. G = c = 1, signature (−,+,+,+). The paper states its results are subluminal only. | **Best independent cross-check** for the warp families and for observer-robust energy conditions: same signature, no finite-difference truncation, and it catches Eulerian-only blind spots. Use it **offline** in research scripts (pinned version, recorded hash), never as a runtime dependency (Python/JAX, not browser). Limits: new (2026) and single-author, so cross-check it too, against analytic benchmarks and Warp Factory. No built-in wormhole metric is listed; custom metrics are accepted. Superluminal regimes are out of its stated scope. |
| **Warp Factory** (Helmerich, Fuchs, Bobrick et al.; *Class. Quantum Grav.* 41, 095009 (2024), doi 10.1088/1361-6382/ad2e42) | MIT licence; MATLAB with Parallel Computing Toolbox; finite-difference solver for T^μν; point-wise NEC, WEC, DEC and SEC; shear, expansion and vorticity scalars; momentum flow; optimizer. | A second independent reference, built on a different method (finite differences). Usable **only if** a MATLAB licence is available. Proprietary runtime, so it is not reproducible in this container. Good for momentum-flow diagnostics. |
| **SymPy** (BSD) | Symbolic tensor algebra. | Exact symbolic derivation of Christoffels, Riemann and Kretschmann for the analytic families, to generate and check the hand-derived closed forms. |
| Other packages (for example EinsteinPy) | Not checked in this session. | Check licence and maintenance before use. |

**Cross-validation plan (R6-D):**
1. Export the lab's grids (metric parameters, sample points) as JSON.
2. Run warpax (pinned) on the same metrics and points in a research script.
3. Compare θ, ρ_E, Kretschmann and energy-condition margins with pre-registered tolerances.
4. Archive the inputs, outputs, versions and hashes.

The comparison script runs where Python 3.12 and JAX are available. The browser lab never depends on it.

## 7. Software contract (for the implementing checkpoint)

**Location:** `src/instruments/triad/metric/`. It is new, imports nothing from `sim/` except physical constants, and joins the module-isolation test in the reverse direction: no `sim/` module may import `metric/`.

```ts
type MetricFamily = "minkowski" | "schwarzschild" | "painleve-gullstrand" | "alcubierre" | "natario" | "ellis";
type MetricParams = { family: MetricFamily; L: number /* m */; vOverC?: number; R?: number; sigma?: number; M?: number; r0?: number };
interface Metric3p1 { alpha(x: V4): number; beta(x: V4): V3; gamma(x: V4): M3; /* + analytic derivatives */ }
evaluateDiagnostics(p: MetricParams, grid: Grid, which: Diagnostic[]): MetricResult; // pure, deterministic
integrateGeodesic(p: MetricParams, x0: V4, u0: V4, opts): Worldline;                 // τ, proper acceleration, tidal along it
```

**Presentation.** The `parting-the-waters` experiment moves from `run: "none"` to `run: "async"` when R6-A passes. Its outputs are `FieldSample`s and `PointSet`s, each with its COORDINATE / OBSERVER / INVARIANT label in `FieldSample.label`. The must-label stays: "Prescribed geometry. Independent wing. No link from TRIAD fields or materials to spacetime geometry is computed or implied."

**Refusals:**
- v_s ≥ c unless an explicit research flag is set, and then labelled;
- an under-resolved wall (fewer than 8 points per 1/σ);
- a throat radius below the grid spacing;
- any request that names a TRIAD source as input.

## 8. Phasing

| Stage | Content | Gate |
|---|---|---|
| R6-A | Minkowski, Schwarzschild, Painlevé–Gullstrand: curvature, tidal, proper acceleration | analytic benchmarks (pre-registered) |
| R6-B | Alcubierre and Natário, constant v_s < c: θ, σ, ρ_E, required T^μν, energy conditions (Eulerian plus optimized) | closed forms; Natário θ ≡ 0 |
| R6-C | Ellis–Bronnikov wormhole; geodesics, proper time, tidal along worldlines | closed forms; geodesic norm conservation |
| R6-D | Cross-validation with warpax (and Warp Factory if available) | pre-registered agreement |
| R6-E | Presentation: `parting-the-waters` becomes runnable | contract tests |
