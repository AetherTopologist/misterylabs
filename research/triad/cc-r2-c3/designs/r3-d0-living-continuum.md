# CC-R3-D0 — The Living Continuum (design only; NOT IMPLEMENTED)

**Status: design.** Nothing in this document is computed by the repository. No rate coefficient is given a value here. "Requires data" marks every process whose coefficients must come from qualified sources (cross sections → solved EEDF → rates; or measured rates), which CC-R2-B found to be unavailable for redistribution (LXCat terms) and not retrieved.

Hierarchy: **Observation** (none: there are no TRIAD measurements) / **Model** (equations below) / **Interpretation** (what a solved model would mean) / **Speculation** (none admitted).

## 1. Conservation laws and ledgers

Time-averaged over the RF period T = 1/f (100 MHz → 10 ns) wherever the material timescale ≫ T.

| Ledger | Equation (per unit volume) | Terms that must be closed independently |
|---|---|---|
| Mass (neutral) | ∂ρ/∂t + ∇·(ρu) = 0 (+ ionization/recombination exchange with ions, negligible mass) | inflow/outflow through the domain boundary |
| Momentum (neutral) | ρ(∂u/∂t + u·∇u) = −∇p + ∇·τ + ρg + f_EHD + f_in | f_EHD from the charged species, f_in = ion–neutral drag; viscous stress τ |
| Energy (neutral) | ρc_v DT/Dt = −p∇·u + ∇·(k∇T) + Φ_visc + Q_J,heavy + Q_e→h − Q_rad | Q_J = ½Re(σ)\|E\|² (time-averaged Joule heating, peak phasors, exp(+jωt)), split into electron and heavy-species channels |
| Electron energy | ∂(3/2 n_e k T_e)/∂t + ∇·q_e = ½Re(σ_e)\|E\|² − Σ losses (elastic, vibrational, electronic, ionization) | every loss term **requires data** |
| Charge | ∂ρ_q/∂t + ∇·J = 0, ∇·(εE) = ρ_q | |
| EM energy | Poynting theorem; the absorbed ½Re(σ)\|E\|² must equal the source-side input minus radiation | already available for a prescribed region (C3-B cell-field absorption ledger) |
| EM momentum | Maxwell stress in vacuum outside the region (C3-E); force on the material is the stress flux through a vacuum surface enclosing it | no stress tensor inside a dispersive material without a separate formulation |

A ledger term is reported as computed, estimated, unavailable or not evaluable (the existing `ledger.ts` convention). No closure is claimed unless every term is computed independently.

## 2. Processes

| Process | Model | Requires data? | Validity / notes |
|---|---|---|---|
| Gas dynamics | compressible Navier–Stokes; Boussinesq/low-Mach for slow heating | no (air properties are tabulated standard data, cited when used) | low-Mach valid while \|u\| ≪ c_s |
| Conduction | Fourier, k(T) | standard tables | |
| Viscosity | Newtonian, Sutherland μ(T) | standard | |
| Heating | Q_J from the solved field in the region (C3-B) | σ(ω) of the material: **requires data** for any ionized state | the 100 MHz ε of a medium must not be reused at other frequencies |
| EHD body force | f = ρ_q E (DC/slow part) + ponderomotive f_p = −(ε0/4)(ω_p²/(ω² + ν²))∇\|E\|² on the electron fluid (transferred to neutrals by collisions) | ν_m(T_e) **requires data** | the RF-averaged force at 100 MHz on neutral air with no charge is ~0 |
| Ion–neutral exchange | f_in = ρ_i ν_in (u_i − u) | ν_in **requires data** | |
| Ambipolar diffusion | D_a ≈ D_i (1 + T_e/T_i) | D_i, mobility **requires data** | valid when the Debye length ≪ L |
| Ionization / attachment / recombination | ∂n_e/∂t = (ν_i − ν_a) n_e − α_r n_e n_+ + S_ext − ∇·Γ_e | ν_i, ν_a, α_r: **requires data** (all) | CC-R2-B: no qualified set retrieved; nothing is invented |
| Species transport | advection–diffusion–reaction for N₂, O₂, O, NO, O₃, e, ions | reaction rates **require data** | |
| MHD | single-fluid MHD only if Hall parameter ω_c/ν ≫ 1 and quasi-neutral | **not applicable** to TRIAD in air at 1 atm: no static B, ν_m ~ 10¹² s⁻¹ ≫ ω | stated so that it is not used |
| Continuum vs kinetic | Knudsen Kn = λ_mfp/L; λ_mfp ≈ 70 nm at 1 atm | no | continuum valid for gas flow at all TRIAD scales; electrons need kinetic (Boltzmann/EEDF) treatment for rates |

## 3. Boundary conditions

Far-field: non-reflecting outflow for the gas, radiation condition for the field (already satisfied by the free-space Green tensor in C3-B). Solid surfaces (airframes): no-slip, isothermal or adiabatic declared per run. Free-stream / atmospheric profile prescribed (L-M), not evolved, unless stage C is active.

## 4. Timescales (order of magnitude, air at 1 atm, L ~ 10–100 m)

| Scale | Value | Consequence |
|---|---|---|
| RF period | 10 ns (100 MHz) | average the EM forcing |
| Electron momentum transfer | ~1 ps | quasi-static electron response; Drude ε = 1 − ω_p²/(ω(ω − jν)) (exp(+jωt), passive) |
| Electron energy relaxation | ns – µs | needs data |
| Acoustic crossing L/c_s | 30 ms – 0.3 s | low-Mach splitting possible |
| Viscous/thermal diffusion L²/ν | 10⁶ s and more | conduction negligible at region scale except in thin layers |
| Buoyancy | √(L/(g ΔT/T)) | depends on heating, computed only from a qualified Q_J |

## 5. Constitutive feedback

Loop: field (C3-B solver, region ε(x)) → Q_J, f → material state (T, ρ, n_e) → ε(x; ω) → field. Feedback is closed only when n_e is computed from qualified rates. With a neutral-gas-only model, ε of air changes with ρ by (n − 1) ∝ ρ (≈ 2.7·10⁻⁴ at STP at radio frequencies); the field change is then tiny and is the only feedback allowed before data exist.

## 6. Staged progression

| Stage | Content | Exit test | Data needed |
|---|---|---|---|
| A | prescribed heat source → linear conduction (heat equation) on the region grid | analytic sphere/slab transients | none |
| B | linear acoustic response to modulated heating | analytic point-source acoustics | none |
| C | low-Mach buoyant flow from a prescribed Q_J; mass/momentum/energy ledgers | Rayleigh–Bénard onset, plume scaling | air tables |
| D | Q_J from the solved C3-B field for a neutral dielectric region (no ionization) | energy ledger: EM absorbed = heat deposited ± 1e-6 | ε of the declared material |
| E | electron and ion species with ionization/attachment/recombination | swarm benchmarks against published measurements | **cross sections / rates (blocked)** |
| F | constitutive feedback into the field solver; coupled ledgers | convergence of the coupled loop; all ledgers closed independently | E + data |

No stage animates material flow before it passes its exit test. No visual shows flow labelled as a simulation unless it is the output of a qualified stage.
