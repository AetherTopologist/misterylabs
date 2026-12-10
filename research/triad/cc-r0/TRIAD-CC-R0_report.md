# TRIAD-CC-R0 — Independent Continuum Coupling Research Review

MisterY Labs · read-only investigation · prepared 2026-12-08

**Baseline:** `AetherTopologist/misterylabs` `main` @ `6c4909dca19ce04e8d2bdb913a5bd0412135a116` (2026-12-06, "Merge pull request #51 … atlas-npc-001-1-avatar"). No source file was modified, nothing was committed. Three throwaway numerical probe scripts were run against the unmodified solver from a scratch directory (§1.4).

**Central question:** Can independently coordinated electromagnetic sources produce measurable collective behaviour in a surrounding material continuum, and can TRIAD characterise that behaviour without assuming an unsupported exotic transport mechanism?

**Short answer.** Yes to the second part. The first part is an ordinary question in plasma physics. Its answer is regime-dependent and mostly computable. At TRIAD's default operating point (10.7 km altitude, 100 MHz, 48 m ring, ~100 V/m), the surrounding air does not respond at all: the reduced field is about five orders of magnitude below ionisation. When a medium does respond, its response at that altitude is **local** (collision- and attachment-dominated, sub-microsecond lifetimes, micrometre diffusion lengths), not a macroscopic coherent continuum. A Medium Response layer is still worth building. It turns "does the medium do something collective?" into a computed, falsifiable readout with a conservation ledger.

---

## 0. Material received, and two scope corrections

1. **Only two screenshots were attached, not four.** Image 1 is the 12 Jan 2026 post by the account shown as "ELECTRIC PROPULSIVE SP… @TMBSPACESHIPS", with a field-line diagram. Image 2 is the reply thread: @th_stath's question, the author's reply with a boundary-layer diagram, @doctacoe, and @Combustion_Engineer. The claim extraction below covers everything in those two images.
2. **Hypothesis A (coordinate-frame-dependent transport, destination orientation, three-source synchronisation, and the Davis/Cramer attribution) does not appear in either image.** I assess A from the brief's description only. I cannot check the source's specific attribution, because I do not have the passage that makes it. What I could verify about the book itself is in §4.4.
3. I did not receive ChatGPT's initial assessment beyond the C1–C5 taxonomy and the framing in the brief. §11 disagrees only with what is visible to me.

---

## 1. Current TRIAD architecture audit

### 1.1 Pipeline (confirmed against code and `src/instruments/triad/AUDIT.md`)

```
CONTROL         ui/Instrument.tsx, sim/store.ts, sim/experimentHost.ts, sim/presets.ts, sim/experimentRun.ts
GEOMETRY        sim/engine.ts  integrateCraft, moveNodes, seek, delayed, commandAngles, enforceClearance
                sim/airframe.ts skinDistance, minimumClearRadius, B777
SOURCES         sim/engine.ts  dipoles(), emPhase, updatePhase, energyStep, fieldScale
MAXWELL         sim/fields.ts  fieldAt/addDipole (Hertzian phasor), poynting, energyDensity, radiatedPower
STRONG FIELD    sim/qed.ts     invariantsOf, pairRate, sampleStrongField, sweepCommanded
FIELD BUREAU    sim/topology.ts survey, traceStreamlines, searchNulls, symmetryScore, divResidual, energySketch
                sim/bureau.ts  zustand store, Freeze A/B dipole copies, compareShots
HYPOTHESIS (forward-only, never read by solver)
                params.vacuumBore, ashton, plasmaCosmetic, vacuumGain, anchor*, rayMode; engine syncBore/syncPose; ui/Viewport.tsx
```

### 1.2 Capability classification

| # | Capability | Where (path · symbol) | Class |
|---|---|---|---|
| 1 | Oscillating electric-dipole fields, full near/intermediate/far zones, retarded phase e^{-jkr} | `sim/fields.ts` · `addDipole`, `fieldAt` | **Physically calculated**: exact linear Maxwell for prescribed point dipoles in vacuum |
| 2 | Radiated power of each dipole μ0p²ω⁴/(12πc) | `fields.ts` · `radiatedPower` | Physically calculated |
| 3 | Cycle-average energy density, ⟨S⟩ = ½Re(E×H*) | `fields.ts` · `energyDensity`, `poynting` | Physically calculated |
| 4 | Field invariants F, G, ε, β | `qed.ts` · `invariantsOf` | Physically calculated (exact algebra) |
| 5 | Schwinger pair rate | `qed.ts` · `pairRate` (n=1…4, constant field) | **Numerical approximation** outside its validity (RF, 1/r³ gradients). The code says so |
| 6 | Peak-field sampling | `fields.ts` `cyclePeakNearDipoles`; `qed.ts` `sampleStrongField` (8 azimuths × 8 phases on r = 4 m) | Approximation (coarse sampling) |
| 7 | Streamlines of instantaneous B | `topology.ts` · `traceStreamlines` (RK2) | **Diagnostic visualisation** (snapshot integral curves, not material lines) |
| 8 | Magnetic-null search | `topology.ts` · `searchNulls` (5³/7³ grid + descent + second start) | Numerical approximation and diagnostic |
| 9 | ∇·B residual | `topology.ts` · `divResidual` | Diagnostic (finite-difference sanity check) |
| 10 | C3 rotational-symmetry residual | `topology.ts` · `symmetryScore` | Diagnostic. **Has a definitional gap and a numerical defect (§1.4)** |
| 11 | Energy sketch (box flux vs analytic radiated power) | `topology.ts` · `energySketch` (3×3 per face, 3³ cells) | Approximation. Correctly labelled NOT EVALUATED |
| 12 | Chemical reservoir and delivered-amplitude scaling | `engine.ts` · `energyStep`, `fieldScale` | Calculated bookkeeping (0D ledger) |
| 13 | Aircraft flight | `engine.ts` · `integrateCraft` (coordinated-turn kinematics, rate limits, OU perturbation) | **Kinematic** |
| 14 | Node control (PD seek, latency buffer, a_max clip, ω²R feed-forward) | `engine.ts` · `moveNodes`, `seek`, `delayed`, `commandAngles` | Kinematic control model (no aerodynamics or propulsion of the nodes) |
| 15 | Emitter phase dynamics, "phase-lock" | `engine.ts` · `updatePhase` (slip relaxes at rate 10q) | **Scripted** first-order relaxation, not an oscillator or PLL model |
| 16 | Orbital frames world/body/velocity/bore | `engine.ts` · `orbitPlane`, `borePlane`; `types.ts` · `GeoFrame` | Kinematic geometry |
| 17 | Swept-locus metrics Δz120, Csweep | `engine.ts` · `boreKinematics` | Geometry only |
| 18 | Ray march through n(E²) or n(u) | `engine.ts` · `marchRays` (`constitutive`, `dnAlpha`) | **Speculative representation**: a toy Kerr-like index with arbitrary α, clamped to [0.25, 4] |
| 19 | Plasma shell, vacuum bore, anchor ghost, vacuum gain | `engine.ts` · `syncPose`, `syncBore`, `snapshot` (`gain`); `ui/Viewport.tsx` | **Cosmetic or speculative**. Gated by `ashton`, never read by the solver |
| 20 | Axis telemetry (bore/body/velocity vs destination) | `engine.ts` · `axisTelemetry` | Geometry telemetry only |
| 21 | Experiment presets 01–05 | `sim/presets.ts`, `experimentRun.ts`, `runResult.ts` | Scripted controls over the real solver |
| — | Any material medium (neutral or ionised), conductivity, charge density, current | — | **Absent** |
| — | Field back-reaction, mutual impedance, moving-source (Liénard–Wiechert) fields | — | Absent (the mutual-impedance omission is documented) |
| — | Momentum ledger (field, matter, sources) | — | **Absent** |
| — | Thermal or optical emission, refractive index from matter | — | Absent (`marchRays` is not that) |

### 1.3 What the existing epistemic architecture already does well

- The forward-only hypothesis seam (`?????`) is real in code. `vacuumBore`, `anchor*`, and `vacuumGain` are read only in `syncPose`, `syncBore`, and `snapshot` display paths. `vacuumGain` changes `chiHyp` text and nothing else.
- Validity states (`WITHIN TESTED MODEL / APPROXIMATION CAUTION / OUTSIDE VALIDATED DOMAIN / NOT EVALUATED`) in `topology.ts` are exactly the right pattern to extend to a medium layer.
- `research.ts` `MECHANISMS` already states the need, model, observable, and contradiction for reconnection, metric, and waveguide. A Medium Response layer should add a fourth entry in the same format.

### 1.4 New findings from probing the unmodified solver

I ran `topology.symmetryScore` and `topology.sampleEB` on a 3-dipole ring (R = 48 m, f = 100 MHz, orbit normal = +z), using Node 22 type-stripping from scratch.

| Dipole axis | Emitter phases | Static C3 residual reported |
|---|---|---|
| world-vertical, lying **in** the orbit plane (default `orient: "vertical"` + `frame: "bore"`) | 0/0/0 | **54 %** |
| same | 0/120/240 (default `triad`) | 57 % |
| along orbit normal | 0/0/0 | 0.00 % |
| along orbit normal | 0/120/240 | 45 % |
| radial | 0/0/0 | **16 %** (should be 0) |
| radial | 0/120/240 | 51 % |

**Finding F1 (definitional).** A ring with 0/120/240 phasing does not have static C3 symmetry. It has an exact **spatio-temporal (helical) C3 symmetry**: rotate by 120° *and* shift the observation phase by 2π/3. I checked this directly. Rotate-plus-phase-shift gives a residual of 1.8 × 10⁻¹⁴ (machine zero), while the static comparison reports 38 %. `symmetryScore` compares rotated points at the same `obsPhaseRad`, so it labels TRIAD's flagship configuration "not threefold symmetric". That is true but misleading. The physically relevant symmetry is the one that makes the array a rotating-field or orbital-angular-momentum (OAM, l = ±1) phase mode. It is the bridge to established physics (§5, §6).

**Finding F2 (default geometry).** With the defaults `orient: "vertical"` and `frame: "bore"`, every dipole axis is world-up and lies *in* the orbit plane. The source configuration is not invariant under 120° rotation about the nose axis, so static C3 is broken by construction (54 %) before phase is considered. That may be intended, but it should be stated in the UI.

**Finding F3 (numerical defect).** With radial dipoles and equal phases the configuration is exactly C3-symmetric. Direct sampling confirms |B| repeats to five or more significant figures. Yet `symmetryScore` reports 16 %. The cause is points on mirror lines where |B| is exactly zero by symmetry (~10⁻²² T, round-off). There, `|b0−b1| / max(b0,b1,1e-30)` returns O(1). The floor `1e-30` is absolute. It should scale with the sample median, as `divResidual` already does with `floor * 1e-3`.

**Finding F4 (scale).** At 100 MHz, λ = 3.0 m and the triangle side is 83 m (~28 λ). TRIAD's "near-field geometry" phrasing in `FieldBureau.tsx` fits only near each dipole. At ring scale the array is in the interference or far-field regime. Most "nulls" between sources are interference minima of the instantaneous snapshot that move through the RF cycle (period 10 ns). `searchNulls` is per-phase, so a null at `obsDeg = 0` is not a persistent structure. A cycle-amplitude |B̃| null, where the field vanishes at every phase, is a much stronger and rarer object, and the Bureau should distinguish the two.

---

## 2. Technical claim extraction (both supplied screenshots)

Classification key: **E** established · **A** approximate or partially correct · **S** speculative but expressible · **U** undefined (no operational meaning) · **X** contradicted by conservation laws or measurement.

The source's terms are kept verbatim in the first column.

### 2.1 Image 1 — main post

| # | Original terminology | Apparent intended meaning | Closest established counterpart | Equations | Class | Literature | TRIAD relevance | Falsification or validation |
|---|---|---|---|---|---|---|---|---|
| 1 | "ION Seed Gas mixture seen spewing in the spherical antigravity vehicles path" | A deliberately released, easily ionised gas surrounds the craft | **Seeding** of combustion or MHD plasmas with low-ionisation-potential species (K 4.34 eV, Cs 3.89 eV); chemi-ionisation in hydrocarbon flames | Saha: n_e n_i/n_0 = (2πm_e kT/h²)^{3/2}(2g_i/g_0) e^{−U_i/kT} | E for seeding; **observation not established** (the "spewing" is in unauthenticated video) | Rosa, *Magnetohydrodynamic Energy Conversion* (1968); Lawton & Weinberg, *Electrical Aspects of Combustion* (1969) | Seed fraction and ionisation potential are natural medium-layer parameters | Seeded vs unseeded n_e at fixed field (E3) |
| 2 | "LUBING the NUCLEAR TRANSPORT probability, via Inducted Ambipolar Nuclear Nonequilibrium" | Seed gas makes "transport" easier through a nonequilibrium state | **Ambipolar diffusion** (electrons and ions diffuse together, held by a space-charge field); **two-temperature nonequilibrium** (T_e ≫ T_i). "Nuclear" has no counterpart | D_a = (μ_i D_e + μ_e D_i)/(μ_i + μ_e) ≈ D_i(1 + T_e/T_i) | Ambipolar: E. "Nuclear transport probability": **U** | Schottky (1924); Lieberman & Lichtenberg, *Principles of Plasma Discharges* (2005) ch. 5 | Ambipolar diffusion belongs in the minimal model (§6) | Ambipolar decay time τ = Λ²/D_a matches the computed value |
| 3 | "In an expanding two-phase Combustion of Air and Fuel, the Airside of the combustion wave is very Ambipolar (wanting to Polarize) transporting toward the Polarized Combustion Front. (Big Secret in Stochastic Textbooks)" | Flame fronts carry charge separation | Flames are weakly ionised (n_e ~10¹⁵–10¹⁷ m⁻³ via CH + O → CHO⁺ + e⁻); ion wind and flame response to applied fields are well documented | as row 2 | A (flame ionisation is real). The "secret" claim is not supported: this is standard combustion physics | Lawton & Weinberg (1969); Fialkov, *Prog. Energy Combust. Sci.* 23, 399 (1997) | Optional chemistry source term | — |
| 4 | "Macroscale un-equilibrium of Mesosonic Flow. Inducted/Vectored from Ions, toward Electrons" | A large-scale nonequilibrium flow at an intermediate speed | No standard term "mesosonic". Candidates: the **ion-acoustic or Bohm speed** c_s = √(kT_e/M_i) (~1.9 km/s for T_e = 1 eV, N₂⁺); transonic flow; mesoscale. "From ions toward electrons" matches the direction of the ambipolar field (it points down the density gradient) | c_s = √(kT_e/M_i) | **U** as stated; A for the field-direction reading | Chen, *Introduction to Plasma Physics and Controlled Fusion* 3rd ed. (2016) §4.9, §8.2 | Report Mach number vs c_s in the regime card | — |
| 5 | "The Electrons prefer to steal, from LOCALITY, all the Free and Lightly Bonded Electron's Inertia/Momentum and place it into the Electrons Microscale Lattice of Continua, via heating" | Electrons absorb momentum from surroundings and convert it to heat | **Ohmic or collisional heating**: the field does work on electrons, which lose energy and momentum mostly to neutrals and ions through collisions | P_abs = ½ Re(σ)\|E\|²; momentum source on the medium ≈ ρ_c E + J × B | Energy transfer: E. "Steal momentum from locality … into a lattice of continua": **X**. Electron–electron collisions conserve total momentum; "lattice of continua" is undefined | Lieberman & Lichtenberg ch. 3, 4 | Energy and momentum ledgers (§5.4) | Momentum ledger closes to tolerance (E10) |
| 6 | "when the vehicles coupled Buoyancy System commands transport mode" | A control mode | — | — | U | — | none | — |
| 7 | "Kinetically Couples, (LUBES) the Locality of MACROSCALE IONIC CONTINUA to behave like FAST HOT ELECTRONS in TRANSPORT" | Ions are made to move as fast as electrons | Two-temperature plasma; ambipolar **slaving** of electrons to ion motion (the reverse of the claim). Ions are ≥1836× heavier per nucleon, so thermal speed scales as √(T/M) | v_th = √(8kT/πm) | **X** as stated (ions cannot share electron kinematics at equal energy); S if it means a "hot-ion" regime | Chen §5.6 | — | — |
| 8 | "Electrostatically held Un-EQILIBRIUM of Locality, MH370 itself" | The aircraft is held electrostatically | Aircraft electrostatic charging (precipitation static, triboelectric), discharged through static wicks | Electrostatic pressure p = ε₀E²/2 | Charging: E. **Holding a ~200 t aircraft: X in air.** Supporting ~2×10⁶ N over ~500 m² needs p ≈ 4 kPa, so E ≈ √(2p/ε₀) ≈ 3×10⁷ V/m. That is about 30× the breakdown field of air at 10.7 km (≈1 MV/m, from (E/N)_crit ≈ 120 Td with N ≈ 7.9×10²⁴ m⁻³). Air would arc first | Raizer, *Gas Discharge Physics* (1991) ch. 7 | A "breakdown margin" readout belongs in the regime card | Any proposed field exceeding (E/N)_crit is flagged as breakdown, not transport |
| 9 | "Induces MH370 to behave as a COUPLED/BONDED ELECTRON, to the Master spherical antigravity vehicle" | The aircraft follows the master like a bound particle | Formation or station-keeping control; a tether in a potential well | — | **U** (metaphor). Physical binding needs a stated force law and momentum exchange | — | Already partly in TRIAD (`moveNodes`) as kinematics | A coupling law must predict a measurable force pair |
| 10 | "hard bonded gas-couple to all surrounding interfacial media … with my JAVA code STATION KEEPING, SKEE, PHASE software package" | Software keeps relative position and phase | Formation control; phase-locked loops | — | Control software: plausible. Physical "gas-couple": U. The code is not public and cannot be evaluated | — | TRIAD already models latency-limited station keeping | — |
| 11 | "When the whole mass goes into a NUCLEAR TRANSPORT MODE, there is also a HYDROCARBON mixture in the ION Seed Gas" | Seed composition includes hydrocarbons | Hydrocarbon chemi-ionisation (row 3) | — | Composition: plausible. "Nuclear transport mode": U | — | Chemistry option | — |
| 12 | "establishing a Physical Coupling, prior to a Co-Signaled, Master-Slave Sync of Phase information" | First link physically, then phase-lock | **Master–slave (drive–response) synchronisation**; injection locking; PLLs | Adler: dφ/dt = Δω − K sin φ | **E** (as control or oscillator physics) | Adler, *Proc. IRE* 34, 351 (1946); Pecora & Carroll, *PRL* 64, 821 (1990); Acebrón et al., *RMP* 77, 137 (2005) | Replace the scripted `updatePhase` with an Adler/Kuramoto model (§7) | Lock range Δω < K is measurable |
| 13 | "Vehicle-to-vehicle KINETIC COUPLING, similar in function to a TRACTOR BEAM" | Force at a distance between craft | EM forces between sources (mutual impedance, radiation pressure, near-field forces); optical tractor beams (real at µm scale) | Force between radiators via the Maxwell stress tensor; radiation momentum flux = P/c | S at µm scale (optical traps). **For tonne-scale bodies: X by magnitude.** 1 MW of absorbed RF carries 3.3 mN | Ashkin, *PRL* 24, 156 (1970); Ruffner & Grier, *PRL* 109, 163903 (2012) | Momentum ledger: compute forces on sources from the stress tensor | E10 |
| 14 | "all vehicle, in Locality, fix in space, relative to each other only, not caring about anything outside the Macroscale Vacuum bubble of extreme, moving low pressure" | A co-moving rigid formation decoupled from the environment | A rigid formation is kinematics. A **low-pressure region**: wake or expansion flow, cavitation; magnetic pressure exclusion in a magnetised plasma (B²/2μ₀ = p) | p_mag = B²/2μ₀; momentum conservation ∮T·dA | Formation: E (kinematic). **"Not caring about outside": X.** A body moving through air exchanges momentum with it unless the air is removed. Order of magnitude: holding off p ≈ 24 kPa at 10.7 km needs B ≈ 0.25 T over a ~40 m radius, about 6×10⁹ J of field energy, *and* only works on fully ionised gas. Ionising ~2×10³⁰ molecules costs ≳10¹³ J (~kilotons of TNT) before recombination losses | Chen §3; Raizer | Pressure-balance readout | A bubble requires p_mag ≥ p_ambient and an ionised boundary. The computed ledger must show both |
| 15 | "go into Nuclear Transport mode as a single entity, not teleporting. They move as a single vehicle toward the MASTER's selected Heading" | Continuous motion, not discontinuous | **Continuous transport has to satisfy local conservation laws.** That makes it *more* testable than teleportation, not less (§2.4) | ∂_t ρ + ∇·(ρv) = 0; ∂_t g + ∇·T = f | Continuous framing: testable. Mechanism: U | — | Trajectory continuity is checkable in any footage or simulation | A continuous path implies a finite velocity, a drag/thrust balance, and a wake |
| 16 | "alters interfacial media's physical locality nuclear Stochastic Pressure, engineering a Hot Electron Transport Lubing of the 'Locality of Media Adhesion' to greater spacing of Nuclear Interfacial influence" | Reduces friction or "adhesion" with the medium | **Plasma flow control**: DBD plasma actuators, MHD boundary-layer control, plasma drag reduction in supersonic flow | f_EHD = ρ_c E; plasma actuator thrust ~mN per cm of electrode | A as plasma flow control (real, small effects); "nuclear stochastic pressure": U | Corke, Enloe & Wilkinson, *Annu. Rev. Fluid Mech.* 42, 505 (2010); Moreau, *J. Phys. D* 40, 605 (2007); Bletzinger et al., *J. Phys. D* 38, R33 (2005) | A long-horizon module only (boundary-layer resolution is out of scope) | Measured actuator body-force densities set an upper bound |
| 17 | "The Ion Gas mixture and MH370 are Kinetically Coupled to the Spherical Antigravity Vehicles Internal Buoyancy Command and Control System's inputs" | Control loop includes medium and aircraft | Closed-loop control | — | U | — | — | — |
| 18 | "All of this is in textbooks. look to Macroscale Mesosonic and Magnetospheric Plasma Physics" | Appeal to textbooks | Individual terms appear in textbooks. **The combined mechanism does not** | — | The appeal fails: familiar vocabulary is not a mechanism | — | — | — |
| 19 | Field-line diagram (closed nested loops, central arrow axis, curved red arrow) | Toroidal field or flow around the craft | Field lines of a current loop, or a **vortex ring / compact toroid** (spheromak, FRC) immersed in a uniform axial field | — | Diagram generic (E as a picture of a dipole/toroid in a uniform field) | Bellan, *Spheromaks* (2000) | RMF/FRC context (§5) | — |

### 2.2 Image 2 — thread

| # | Original | Counterpart | Class | Notes |
|---|---|---|---|---|
| 20 | @th_stath asks about hard limits from external media: solid matter, stellar plasma | Good question. Momentum flux ρv², ram pressure, heat flux | — | The one well-posed question in the thread. It implies an **external-media interaction ledger** (§8, E1/E10) |
| 21 | "Linear Divergence of path, then restoration. Vehicle does not change any Field Emission settings." | Elastic deflection, which requires a restoring force | **U.** No force law, no restoration mechanism | — |
| 22 | "universal cosmic thermal background has a ION macroscale of Continua … H+ cloud grain of Hydrogen Continua helps long … Deep Space reach … via hard Maxwell, Boltzmann, Coulomb Debye Green, Soliton electrostatic 'Ass Grab length'" | Pushing on the interstellar or solar-wind plasma | **Magnetic sail** and **electric sail**: real proposals that push on ambient plasma through Debye-shielded fields. Warm ISM: n_e ~0.1 cm⁻³, T ~8000 K, so λ_D ≈ 20 m. Electrostatic solitons: E (ion-acoustic solitons) | E (magsail/E-sail concepts, published); the "grab length" ≈ Debye length or magnetopause standoff | Zubrin & Andrews, *J. Spacecraft Rockets* 28, 197 (1991); Janhunen, *J. Propul. Power* 20, 763 (2004); Washimi & Taniuti, *PRL* 17, 996 (1966) | The legitimate kernel: thrust comes from momentum exchange with an external medium, and is tiny (mN–N) |
| 23 | "will deviate in a linear path … self-correct in the same inertial fashion that causes a aircraft turn to stay in motion until counter Aileron to stop roll" | Inertial persistence | Partly wrong analogy. Roll *rate* is damped; *bank angle* persists until reversed | A | — |
| 24 | "On that flash, a proper Lattice Boltzmann CFD program could stop that." | LBM could eliminate the flash | LBM is an established kinetic-derived CFD method (BGK collision operator). It is a **solver** and cannot "stop" a physical flash | LBM: E. Claim: **U** | Bhatnagar, Gross & Krook, *Phys. Rev.* 94, 511 (1954); Krüger et al., *The Lattice Boltzmann Method* (2017); Dellar, *J. Comput. Phys.* 179, 95 (2002) (LB-MHD) |
| 25 | "model a STL Model in a interfacial multiscale in multi-media field, at the Nuclear Interfacial Macroscale, Mesosonic and the Electrons Microscale of continua of all 5 scales, 3 scales + 2 expanding Interfacial scales in the 4 Media Field" | Multiscale, multiphase simulation around an imported geometry | Multiscale modelling and immersed-boundary meshing are real practice. "5 scales / 4 media" is not defined | Approach: A. Specification: **U** | TRIAD already has a B777 solid (`airframe.ts`) that could serve as the immersed boundary |
| 26 | "CFD should have Vehicle Cockpit Simulator to alter ION Seed Mixture, Fuselage Skin Temperature, Skin Effect Charging, … thermal Plasma spray of metals and semi metals like Amphoras Silicone, Thorium and Zirconia, and Boron and SF^ and High K Dielectrics" | Surface boundary conditions as control inputs | **Surface work function, thermionic emission, secondary-electron emission, dielectric charging, sheath physics.** Thoriated cathodes lower the work function (real); zirconia is a thermal-barrier coating; "Amphoras Silicone" probably means amorphous silicon. **SF₆ is strongly electronegative and *suppresses* ionisation and breakdown**, which works against an ionised seed | Richardson–Dushman J = A_G T² e^{−W/kT}; Bohm criterion u_i ≥ c_s; Child–Langmuir sheath | Individual materials: E. Combined purpose: U. SF₆ inclusion: internally inconsistent | Stangeby, *The Plasma Boundary of Magnetic Fusion Devices* (2000); Christophorou & Olthoff, *J. Phys. Chem. Ref. Data* 29, 267 (2000) (SF₆) | **Most valuable C4 input in the thread.** Surface boundary conditions (work function, SEE yield, permittivity, temperature) are a well-posed material research lane |
| 27 | Boundary-layer diagram (δ at u = 0.99U over a stationary plate) | Prandtl/Blasius boundary layer | δ ≈ 5x/√Re_x | **E** | Schlichting & Gersten, *Boundary-Layer Theory* (2017). At cruise, Re over a 63 m fuselage is ~10⁹, so the boundary layer is turbulent and tens of cm thick |
| 28 | @Combustion_Engineer: "What is causing the flash when they go in transport?" | — | Reported provenance: the flash in the 2014 videos has been matched to a commercial VFX element (§8) | — | Any physical flash (breakdown, recombination emission) would be predicted by the medium model and is computable (§7) |
| 29 | @doctacoe: "What will the video look like when it comes out the other side?" | — | Presupposes the event | — | Not a technical claim |

### 2.3 Hypothesis A (from the brief only; no source image)

| Claim | Counterpart | Class |
|---|---|---|
| Transport depends on coordinate frame | Physical predictions are frame-covariant in SR/GR. Frame choice changes *descriptions*, not outcomes. A **medium rest frame** is physically special for constitutive relations (Minkowski) | Frame-dependent *outcomes*: X under Lorentz invariance unless a medium is present. Medium-frame dependence: E |
| Destination-oriented geometry selects the endpoint | A direction vector. No field equation in Maxwell, GR, or QED takes a destination as input | U as a mechanism. Fine as telemetry (already `axisTelemetry`) |
| Three-source geometric synchronisation | Phased circular array, rotating field, OAM mode l = ±1 (F1) | E as field physics; transport consequence: U |

### 2.4 Continuous transport vs teleportation

The second source explicitly says "not teleporting … move as a single vehicle". That is scientifically **better** for testing:

- Continuous motion of mass M from rest requires an impulse ∫F dt = MΔv delivered through a local interaction: drag, thrust, or field stress. Every candidate interaction leaves local signatures: a wake, momentum deposited in the medium, energy dissipated as heat or radiation, and a pressure field.
- Teleportation-style narratives (Davis-type wormholes; Cramer-type nonlocal correlations) avoid local ledgers by appeal to exotic stress-energy or nonlocality. Neither supports matter transport: wormholes need negative energy density, and quantum nonlocality is no-signalling.
- **TRIAD consequence:** a continuous-transport hypothesis can be tested numerically by demanding that the momentum and energy ledgers close. If the claimed motion requires impulse the computed field and medium cannot supply, the hypothesis is falsified *within the model*. The model then states its own coverage limits.

---

## 3. Scientific validity and literature matrix (condensed)

| Concept | Status | Key primary references | Directly computable in TRIAD? |
|---|---|---|---|
| Hertzian dipole fields | Established | Jackson, *Classical Electrodynamics* 3rd ed. §9.2 | Yes (now) |
| Schwinger constant-field rate | Established; misapplied to RF | Schwinger, *PR* 82, 664 (1951); Dunne, hep-th/0406216 | Yes (with caveat) |
| Rotating-field / OAM radio phase modes | Established | Thidé et al., *PRL* 99, 087701 (2007); Allen et al., *PRA* 45, 8185 (1992) | Yes, after the F1 fix |
| Rotating-magnetic-field (RMF) current drive | Established (FRC, rotamak) | Blevin & Thonemann, *Nucl. Fusion Suppl.* 1, 55 (1962); Hugrass & Grimm, *J. Plasma Phys.* 26, 455 (1981); Jones, *Phys. Plasmas* 6, 1950 (1999) | Regime check only (needs a magnetised plasma with array size ≪ λ) |
| Ambipolar diffusion | Established | Schottky (1924); Lieberman & Lichtenberg §5 | Yes (minimal model) |
| Local-field ionisation (Townsend α(E/N)) | Established | Hagelaar & Pitchford, *PSST* 14, 722 (2005) (BOLSIG+); LXCat database | Yes (tabulated) |
| Electron attachment / recombination in air | Established | Kossyi et al., *PSST* 1, 207 (1992) | Yes (rate table) |
| Ponderomotive force | Established | Gaponov & Miller, *JETP* 7, 168 (1958) | Yes (gradient of ⟨E²⟩) |
| EHD / ionic wind thrust | Established, small | Masuyama & Barrett, *Proc. R. Soc. A* 469, 20120623 (2013); Xu et al., *Nature* 563, 532 (2018) | Bounded estimate |
| Plasma actuators, MHD flow control | Established, small | Corke et al. (2010); Bletzinger et al. (2005) | Out of scope for MVS |
| Magnetic / electric sails | Published concepts | Zubrin & Andrews (1991); Janhunen (2004) | Space-regime card only |
| Lattice Boltzmann (fluid; LB-MHD) | Established numerics | BGK (1954); Chen & Doolen, *Annu. Rev. Fluid Mech.* 30, 329 (1998); Dellar (2002) | Not recommended for MVS (§5) |
| PIC | Established numerics | Birdsall & Langdon, *Plasma Physics via Computer Simulation* (1991) | Not appropriate at 10 km (collisional) |
| Sheath / Bohm criterion | Established | Bohm (1949) in Guthrie & Wakerling; Stangeby (2000) | Boundary condition at the airframe (later) |
| Master–slave sync, injection locking | Established | Adler (1946); Pecora & Carroll (1990) | Yes (replace scripted phase) |
| Warp / wormhole transport | Published, speculative, requires exotic matter | Alcubierre, *CQG* 11, L73 (1994); Morris & Thorne, *AJP* 56, 395 (1988); Davis, ch. 15 in Millis & Davis (2009) | No (must not be) |
| Quantum nonlocality for propulsion | Speculative; standard QM is no-signalling | Cramer, ch. 16 in Millis & Davis (2009), title and author per Millis arXiv:1101.1063; Eberhard & Ross, *Found. Phys. Lett.* 2, 127 (1989) | No |
| "Nuclear transport", "lubing", "mesosonic", "locality of media adhesion" | Undefined | — | No |

**References I could not verify in this session:** exact page numbers of the Cramer chapter (see §4.4); the specific 1990s VFX-library attribution for the flash (secondary Reddit report). All other citations are standard references from my own knowledge, not re-fetched in this session. Volume and page numbers should be spot-checked before publication.

---

## 4. Reference frames

### 4.1 Existing frames (`engine.ts` `orbitPlane`)

`world`, `body`, `velocity`, and `bore` set the **orbit-plane normal** of the node ring, i.e. kinematics. None changes Maxwell; the fields are always solved in the world (lab) frame from instantaneous node positions (`topology.motionState` flags this).

### 4.2 Candidate additions

| Frame | Physical status | Recommendation |
|---|---|---|
| **Ambient medium rest frame** | **Physical.** Constitutive relations (σ, ε, collision rates) are defined in the medium's rest frame; the relative wind v_rel = v_craft − v_wind is what advects plasma; Doppler and Fizeau-type effects depend on it | **Add first.** It is required for the Medium Bureau (advection term, ram pressure, wake). Include the wind vector as a parameter |
| **External field alignment frame** (geomagnetic B₀ ≈ 30–60 µT) | **Physical** for magnetised species: gyration, E × B drift, Hall parameter ω_c/ν. At 10.7 km, ω_ce/ν_en ≈ 10⁻⁴, so electrons are essentially *unmagnetised*. It matters in the ionosphere or space | Add as a **parameter** B₀ and readout (Hall parameter); a selectable orbit frame is optional |
| **Destination-oriented geometric frame** | **Not a physical frame.** A direction to a chosen point; no field equation reads it | Keep as telemetry only (already `axisTelemetry`). Do not add it as a frame that changes physics. A "dest" option for the orbit normal is acceptable as *kinematic* control, labelled as such |
| **Observer / camera frame** | Physical for *observation*: aberration, light-travel time, line-of-sight integration | Add to the optics pipeline (§7), not to dynamics |

**Ordinary frames vs Lorentz violation.** Choosing a frame never changes invariants (F, G already computed in `qed.ts`) or the outcome of a ledger. A claim that transport *outcomes* depend on a frame with no physical object attached (destination, abstract "master heading") is a claim of preferred-frame physics. That is constrained to extreme precision by Lorentz-invariance tests (Kostelecký & Russell, *RMP* 83, 11 (2011), Data Tables). TRIAD should implement frames only as (a) kinematic parameterisations or (b) physical media/fields, and say which.

### 4.3 Independent variables that are currently entangled

| Variable | Current control | Independent? |
|---|---|---|
| Orbital *direction* (sense of node motion) | sign of `orbitRate` | Yes |
| Emitter *phase order* (0/120/240 vs 0/240/120) | `phaseA..C` | Yes |
| Emitter polarisation (dipole axis) | `orient`, `aimYaw/Pitch` | Yes, but coupled to `frame` via the orbit plane (F2) |
| Apparent direction of motion | craft velocity | Yes |

At 100 MHz the node orbit (ωR ≈ 58 m/s, β ≈ 2×10⁻⁷) is quasi-static relative to the RF. The **field's rotation sense is set by phase order, not by orbital direction**. Experiment E5 isolates this.

### 4.4 Davis & Cramer attribution: what could be verified

- *Frontiers of Propulsion Science*, M. G. Millis & E. W. Davis (eds.), AIAA Progress in Astronautics and Aeronautics Vol. 227 (2009).
- **Ch. 15, E. W. Davis, "Faster-than-Light Approaches in General Relativity", pp. 471–507, DOI 10.2514/5.9781563479953.0471.0507** (confirmed via bibliographic listing). The subject is warp metrics, wormholes, and exotic-energy requirements, not electromagnetic or plasma transport.
- **Ch. 16, "Faster-than-Light Implications of Quantum Entanglement and Nonlocality"**: the table of contents places it directly after Ch. 15, and Millis's review (arXiv:1101.1063) cites Ch. 16 for Cramer's retrocausal-signalling experiment. **Page range not verified** (it would start at p. 509 if contiguous; I did not confirm this).
- **The source's specific attribution cannot be verified**, because the screenshot that makes it was not supplied. Neither chapter, as characterised by its title and secondary description, proposes three-source EM synchronisation or destination-oriented transport. Any claim that they do needs a page-cited quotation.

---

## 5. Medium Response / Continuum Bureau

### 5.1 Regime numbers at TRIAD's default operating point

Air at 10.668 km (ISA): T ≈ 219 K, p ≈ 23.9 kPa, N ≈ 7.9×10²⁴ m⁻³. Source: f = 100 MHz, ring R = 48 m, E_ref = 100 V/m at 30 m. These are order-of-magnitude estimates. The regime card should compute them, not hard-code them.

| Quantity | Formula | Value | Meaning |
|---|---|---|---|
| Neutral mean free path | kT/(√2 π d² p) | ~0.2 µm | — |
| Knudsen number | λ_mfp / L (L = 48 m) | ~4×10⁻⁹ | Deep continuum. Kinetic, PIC, and LBM-for-rarefaction are unnecessary |
| e–neutral collision frequency | N σ v_e | ~5×10¹¹ s⁻¹ | ν ≫ ω = 6.3×10⁸ s⁻¹: **collisional** RF absorption, not collective plasma oscillation |
| Reduced field at default E_ref | E/N | ~10⁻² Td | Ionisation needs ≳100 Td. **The default configuration does not ionise air.** At default settings the medium response is identically ~zero |
| Breakdown field at altitude | (E/N)_crit ≈ 120 Td × N | ~1 MV/m | Hard physical ceiling for unseeded air |
| Critical density at 100 MHz | n_c = ε₀ m ω²/e² | 1.2×10¹⁴ m⁻³ | Above this the plasma is overdense to TRIAD's RF (collisionally modified) |
| Debye length (n_e = 10¹⁶ m⁻³, T_e = 1 eV) | √(ε₀kT_e/n_e e²) | ~70 µm | Quasi-neutral at any scale ≥ mm |
| Electron plasma frequency (same) | 8.98√n_e Hz | ~0.9 GHz | — |
| Electron magnetisation (B₀ = 50 µT) | ω_ce/ν_en | ~2×10⁻⁵ | Unmagnetised. Needs B ≳ 3 T for ω_ce ≈ ν at this altitude |
| Electron lifetime (attachment to O₂) | 1/ν_att | ~10 ns–1 µs (T_e-dependent) | Plasma vanishes almost instantly after the source stops |
| Ambipolar diffusion length in that lifetime | √(D_a τ) | ~10–100 µm | **No macroscale diffusive coupling.** The response is local and then advected by the relative wind |
| Conductivity at n_e = 10¹⁶ m⁻³ | n e²/(m ν) | ~6×10⁻⁴ S/m | — |
| Skin depth at 100 MHz (same n_e) | √(2/(ωμ₀σ)) | ~65 m | Comparable to the array: **the prescribed-field approximation fails near n_e ~10¹⁶** |
| Radiation momentum per absorbed MW | P/c | 3.3 mN | Upper scale for RF-mediated "kinetic coupling" |
| OAM torque per absorbed MW (l = 1) | l P/ω | 1.6 mN·m | Same, for the rotating phase mode |
| Ion-acoustic speed (T_e = 1 eV, N₂⁺) | √(kT_e/M_i) | ~1.9 km/s | Candidate meaning of "mesosonic". Cruise Mach vs c_s ≈ 0.13 |

**The main physical conclusion:** in the TRIAD flight regime, a material continuum responds *locally*, *dissipatively*, and *briefly*. Collective macroscale behaviour (waves, shielding, rotating-field current drive) needs low collisionality, i.e. low pressure (ionosphere, space, vacuum chamber) or a long-lived thermal/seeded plasma. This is a measurable, regime-dependent result, not a dismissal. It tells the instrument where to look.

### 5.2 Model families by scale

| Scale | Valid when | Candidate | Verdict for TRIAD |
|---|---|---|---|
| Microscopic (≲ λ_D, ≲ λ_mfp) | Kn ≳ 0.1, or sheath physics | PIC/MCC, Boltzmann/Vlasov | **Not now.** Only for space or vacuum chambers or sheath studies |
| Mesoscopic | Moderate Kn; kinetic closure of fluids | LBM (BGK), DSMC | LBM is a fluid solver with kinetic pedigree. It adds nothing a finite-volume drift–diffusion model lacks at Kn ~10⁻⁹. LB-MHD is real but needs a magnetised conducting fluid TRIAD does not have. **Not recommended for the MVS** |
| Macroscopic, weakly ionised | Kn ≪ 1, n_e ≪ N | **Local-field rate equations + drift–diffusion with ambipolar closure + advection** | **Recommended** |
| Macroscopic, strongly ionised and magnetised | Hall parameter ≫ 1, σ large | Reduced two-fluid, Hall-MHD, resistive MHD | Later, gated by the regime card (space regimes) |
| Boundary | Any | Sheath models (Bohm, Child–Langmuir), surface emission (W, SEE yield), dielectric charging | Later checkpoint. This is where the thread's materials claims (row 26) become testable |

### 5.3 Prescribed field vs self-consistent coupling

- **Prescribed field (one-way):** E, B from `fields.ts` (vacuum) drive the medium; the medium does not alter the fields. Valid when induced currents are small: L/δ_skin ≪ 1, n_e ≪ n_c, and the absorbed power is a small fraction of the radiated power.
- **Weak back-reaction (Born):** treat the induced current J = σE as secondary dipole sources and re-evaluate once; report the correction norm.
- **Self-consistent:** solve Maxwell with J from the medium (FDTD or frequency-domain FEM with σ(x)). This is a large step and should not happen before the regime card shows it is needed.
- The instrument should **compute L/δ and n_e/n_c and flag the prescribed-field mode OUTSIDE VALIDATED DOMAIN when either approaches 1.** That keeps the cheap model honest.

### 5.4 Conservation requirements

| Ledger | Statement | Closure test |
|---|---|---|
| Charge | ∂_t(n_i − n_e) + ∇·(Γ_i − Γ_e) = 0; quasi-neutral closure (Γ_i = Γ_e) | Σ charge ≈ 0 to tolerance; boundary fluxes accounted |
| Particle/mass | ∂_t n + ∇·(n v_rel) + ∇·Γ = S_ion − L_att − L_rec | Global source − sink − outflow = d/dt inventory |
| Energy | Source draw (`energyStep`) = P_rad(to infinity) + P_abs(medium) + losses; P_abs = ∫½σ\|E\|² dV | Residual reported, not hidden. Current `energySketch` stays NOT EVALUATED until mutual impedance or back-reaction exists |
| Momentum | d/dt(P_medium + P_field) = −∮T·dA − F_on_sources | Reported as a vector; the "kinetic coupling" claim must show up here or nowhere |
| Angular momentum | Torque on medium = l P_abs/ω for phase-mode l | Sign flips with phase order (E5) |

---

## 6. Recommended minimal viable simulation (MVS)

**"Local Medium Response, Prescribed Field (LMR-PF)."** The smallest model that is numerically meaningful, conservation-accountable, and able to say *no*.

1. **Domain:** a 2D slice (the existing Bureau slice plane, 22×22 → 64×64) plus optional 3D coarse grid, in the **medium rest frame**, with the craft and ring translating at v_rel.
2. **Drive:** cycle-averaged ⟨E²⟩(x) from `fieldAt` (read-only seam `engine.sources()`), plus E/N.
3. **Local physics per cell:** dn_e/dt = (ν_ion(E/N) − ν_att(E/N)) n_e − β_rec n_e² + S_seed + S_bg, with tabulated rates (BOLSIG+/LXCat dry-air table; optional Ar for a clean test gas). S_seed comes from an optional seed fraction (thermal/photo source with an explicit power cost). S_bg is the cosmic-ray background, ~10⁷ m⁻³ s⁻¹ at altitude.
4. **Transport:** advection by −v_rel (upwind) and ambipolar diffusion D_a (explicit, CFL-checked). Space-charge Poisson is optional and off by default (justified by λ_D ≪ cell).
5. **Outputs:** n_e(x), σ(x), P_abs(x) and the total, heating rate → ΔT(x) (simple), body-force density f = −(ε₀/4)\|E\|²∇(Re ε_r) − ponderomotive term plus absorption momentum, torque, and the ledgers in §5.4.
6. **Validity panel:** Kn, ν/ω, n_e/n_c, L/δ, Hall parameter, E/N vs breakdown, timestep stiffness. Rates are quasi-steady (τ ≪ frame step) and that fact is stated.
7. **Nothing in LMR-PF writes back into dipoles, the controller, or the hypothesis seam.**

Why this and not LBM, MHD, or PIC: at Kn ~10⁻⁹ with ν ≫ ω and unmagnetised electrons, the physics is local chemistry plus advection. Heavier solvers would add cost and the appearance of rigour without adding physics. The regime card decides when to escalate.

---

## 7. Coherence hierarchy (C1–C5): assessment

**Useful instinct, flawed structure.**

| Issue | Detail |
|---|---|
| "Coherence" overloaded | In physics, coherence means first- and second-order correlation functions (g⁽¹⁾, g⁽²⁾). TRIAD's deterministic dipoles are perfectly coherent by construction. "Geometric coherence" and "material coherence" are really *order* or *structure* measures |
| Name collision | "C3" already means the rotational-symmetry diagnostic in code (`symmetryScore`) |
| Ladder implies causation and dominance | Medium response feeds back on fields (dispersion, shielding, skin depth); phase is set by control, not by geometry. It is a coupled graph, not a stack |
| C5 presupposes its phenomenon | "Collective transport coherence" names the contested outcome as a layer. It should be a hypothesis *tested against* the exchange ledgers |
| C4 merges two things | Medium *state* (n_e, T, σ) and medium *order* (collective modes, current drive). In air at altitude the first exists and the second mostly doesn't |

**Proposed replacement: five coupled layers plus a ledger, with a separate hypothesis register.**

| Code | Layer | Observable(s) | TRIAD today |
|---|---|---|---|
| **L-G** | Source geometry | positions, spacing residual, static symmetry group, Δz120, Csweep | Yes |
| **L-Φ** | Source timing/phase | relative phases, frequency, lock error, phase-mode index l | Partly (scripted lock) |
| **L-F** | Field structure | E, B, invariants, **spatio-temporal symmetry**, nulls (instantaneous vs cycle), OAM content | Yes, with fixes F1–F4 |
| **L-M** | Medium response | n_e, σ, T, ε_r, f, regime | Absent → MVS |
| **L-B** | Boundary/material | surface W, SEE yield, permittivity, temperature, charging | Absent → later |
| **X** | Exchange ledgers | charge, mass, energy, momentum, angular momentum between sources, fields, medium, and bodies | Energy partial; rest absent |
| **H** | Hypothesis register | e.g. "collective transport", "vacuum bore", "frame-selected destination"; each must name the ledger entry it predicts | Exists informally (`MECHANISMS`) |

**Can C4 (L-M + L-B) stand alone? Yes.** RF/EM-driven weakly ionised gas, ambipolar decay, rotating-field current drive, plasma flow control, and surface charging are active and established research areas. A small validated instrument for them has value whether or not any exotic C5 claim survives, and whether or not any video is genuine.

---

## 8. Controlled numerical experiments

Universal rules: no threshold switches a transport effect on; breakdown appears only as computed ionisation growth; every run reports ledgers and validity; every metric gets a resolution-convergence pair (N and 2N cells, dt and dt/2).

| ID | Experiment | Vary | Hold | Measured result | Falsification / acceptance |
|---|---|---|---|---|---|
| E1 | Vacuum vs neutral vs seeded medium | medium | all sources | n_e, P_abs, f | Vacuum must give exactly zero medium response. Neutral air at default E_ref must give n_e ≈ background |
| E2 | Ionisation onset | E_ref log sweep | geometry | n_e(E/N) curve | Onset must sit at the tabulated (E/N)_crit. Any onset elsewhere is a bug |
| E3 | Seed fraction | seed % | field | n_e, σ | Response scales with seed source and power cost; zero-cost seeding is rejected by the ledger |
| E4 | 1 vs 2 vs 3 sources | `activeCount` | per-source power | P_abs/P_rad, f, torque | Collective effect = response beyond the incoherent sum. Compute (R₃ − ΣR₁)/R₃; acceptance when it exceeds numerical noise at two resolutions |
| E5 | Phase order vs orbital direction | phase order (l = +1/−1), sign of ω_orbit | geometry | torque sign, field rotation sense | **Prediction: torque follows phase order, not orbital direction** (β ~10⁻⁷). Failure means a bug or new physics, to be checked at 2× resolution |
| E6 | Equal vs broken geometry | `seatBendDeg` | phase | spatio-temporal C3 residual, l-mode purity | Residual rises continuously with bend; no threshold |
| E7 | Equal vs staggered phase | phases | geometry | as E6 | — |
| E8 | Fixed vs moving sources | ω_orbit, speed | field amplitude | wake length, n_e advection | Wake length ≈ v_rel τ, within tolerance |
| E9 | Body vs medium-relative orientation | wind vector | body attitude | n_e distribution | Response depends on v_rel only, not airspeed separately |
| E10 | Momentum and energy balance | all | — | ledger residuals | \|residual\|/scale < 10⁻³ (energy), 10⁻² (momentum) at the finest grid, decreasing with refinement |
| E11 | Relaxation after source removal | source off at t₀ | — | n_e(t) decay constant | Must match 1/ν_att (air) or Λ²/D_a (diffusion-limited test gas). No persistent "bubble" |
| E12 | Diffusion vs confinement | B₀ (0 → space-regime values), pressure | sources | decay rate vs Hall parameter | Confinement appears only when ω_c/ν ≳ 1; otherwise diffusion |
| E13 | Convergence | grid, dt, Bureau sampling | — | all of the above | Richardson-style convergence order reported |
| E14 | Null ≠ effect | configurations with and without verified nulls | power | response at the null location | No special medium response at a null unless gradients predict it |
| E15 | C3 diagnostic regression | configs from §1.4 | — | static and spatio-temporal residuals | Radial/equal → ~0 static; normal/triad → ~0 spatio-temporal |

---

## 9. Optical implications

| Observable | Physics | Relevance at TRIAD parameters |
|---|---|---|
| Refractive index of the plasma at optical λ | Δn ≈ −ω_p²/(2ω²) ≈ −1×10⁻¹⁰ at n_e = 10¹⁸ m⁻³, 500 nm | Negligible vs neutral-air refractivity (~8×10⁻⁵) |
| Index from **heating** (Gladstone–Dale: n − 1 ∝ ρ) | ΔT → Δρ → schlieren / heat shimmer | **Dominant optical signature** of any absorbed RF power |
| RF/microwave index | ε_r = 1 − ω_p²/(ω(ω + iν)) | Large at n_e ≥ n_c; this is radar-observable, not optical |
| Absorption/scattering | Collisional absorption at RF; Thomson negligible optically | Radar return, not camera imagery |
| Emission | N₂ second positive band (337 nm), O I 777 nm, recombination continuum; blackbody if heated | A computed "flash" must come from P_abs → excitation, with a photon budget ≤ absorbed energy |
| Synthetic imagery | Line-of-sight integrated emission plus schlieren deflection, in the **observer frame** | Possible later, from LMR-PF outputs |

**xPRIMEray interface (exploratory, no integration).** Export a one-way file of n(x, λ) and α(x, λ) on a grid, with a provenance header: model version, ledgers, validity states. xPRIMEray's GRIN/Gordon-effective-metric tracer can consume it as an **optical medium**. Three rules apply:

- Optical bending is not material motion.
- A Gordon effective metric is an analogue for light in a medium, not spacetime curvature.
- Nothing flows back from xPRIMEray into TRIAD dynamics.

---

## 10. MH370 footage: epistemic separation

- **OBSERVATION:** Two videos ("satellite" and "thermal/drone") were posted in May 2014 by a YouTube account "RegicideAnon" and recirculated in 2023. There is no chain of custody, no original file metadata, and no authenticated sensor provenance.
- **Credible counterevidence:**
  - In Aug 2023, the cloud background of the "satellite" video was matched to stock photographs by Jonas De Ro, sold on Textures.com and dated 2012 (aerial photos over Japan). The clouds are static, consistent with a still image.
  - The portal flash has been reported as matching a commercial VFX element from a 1990s effects library. That is a secondary report and I have not verified it.
  - Independently, physical MH370 debris has been recovered around the Indian Ocean, including the flaperon found on Réunion in 2015 and confirmed by French authorities. Inmarsat satellite handshake analysis places the end of flight in the southern Indian Ocean (ATSB final report, 2017).
  - Metabunk's moderators classify the videos as hoaxes.
- **Counter-claims:** Ashton Forbes and associated groups maintain the videos are genuine. No authenticated dataset has been produced.
- **MODEL / INTERPRETATION / SPECULATION:** TRIAD must not infer authenticity, classified technology, or that the aircraft was transported. The posts in the screenshots are interpretation and speculation layered on unauthenticated footage. The instrument's value (field topology, phase modes, medium response, ledgers) does not depend on the footage at all.

---

## 11. Risks, blockers, unknowns, limitations

1. **Scope creep toward "make the effect appear."** Mitigation: the hypothesis register H must name a ledger prediction before any visual is added. No thresholds.
2. **False precision.** Tabulated rates for air carry ±20–50 % uncertainty. Report bands, not single numbers.
3. **Stiffness.** RF (10 ns), attachment (≲µs), and flight (s) differ by 10⁹. Quasi-steady closure is required and must be stated.
4. **Prescribed-field breakdown** near n_e ~10¹⁶ m⁻³ at 100 MHz (L/δ ~1). It must be flagged, not ignored.
5. **Browser compute budget:** 64² cells × rate tables is cheap; 3D self-consistent Maxwell is not. Keep heavy solvers out of the live page.
6. **Existing diagnostics:** F1–F4 can mislead users today (C3 "broken" for the flagship configuration).
7. **Mutual impedance omitted:** source power is not conserved under strong coupling between nodes, which blocks an exact energy ledger.
8. **Unknowns:** the composition of the hypothetical "seed", the meaning of the source's undefined terms, and the Hypothesis A material (not supplied).
9. **Reputational:** the instrument page is public. Ensure no UI text implies support for the MH370 narrative.

---

## 12. Prioritised checkpoint roadmap

| CP | Name | Scope | Exit criteria |
|---|---|---|---|
| **CP0** | Diagnostic corrections | Spatio-temporal C3 (rotate + phase shift 2π/3, report both static and helical); median-scaled zero floor in `symmetryScore`; UI note for F2; instantaneous vs cycle-amplitude null label; array-size/λ readout | E15 passes; existing tests unchanged; no solver change |
| **CP1** | Medium Regime Card (read-only) | Altitude/gas/seed/B₀/wind inputs → N, λ_mfp, Kn, ν_en, ω_pe(n_e), n_c, λ_D, Hall parameter, E/N at the field peak, breakdown margin, δ(n_e), c_s, v_rel; regime classification with validity states; a `MECHANISMS` entry for "medium response" | Values match hand calculations within 10 %; default config reports "no ionising response" |
| CP2 | 0D local response | Per-sample rate equation at Bureau sample points; P_abs; energy ledger term | E1, E2, E11 pass |
| CP3 | LMR-PF 2D | Advection + ambipolar diffusion on the slice; momentum/torque ledger | E3–E10, E13 pass |
| CP4 | Back-reaction check | Born correction, L/δ flagging | Correction norm reported; domain flags tested |
| CP5 | Phase physics | Replace scripted `updatePhase` with an Adler/Kuramoto model (coupling K, detuning Δω) | Lock range matches the analytic Δω < K |
| CP6 | Boundary/material lane | Sheath BC, work function, SEE, dielectric charging on the B777 solid | Literature benchmark (Child–Langmuir) reproduced |
| CP7 | Optics export | n(x), α(x), emission → file for xPRIMEray | Round-trip schema test; no back-channel |
| CP8 | Escalation (optional) | Reduced two-fluid / Hall-MHD for space regimes only, if CP1 shows magnetised, low-ν conditions | Gated by the regime card |

---

## 13. Explicit disagreements with ChatGPT's visible framing

1. **Hierarchy → coupled layers plus ledger.** C1–C5 as a ladder implies one-way causation and makes the contested phenomenon (C5) a structural layer. Replace it with L-G/L-Φ/L-F/L-M/L-B, a ledger X, and a hypothesis register H (§7).
2. **"C3" collides** with the existing C3 symmetry diagnostic. Rename now.
3. **"Material coherence" at flight altitude is mostly not coherent.** The computed regime (ν ≫ ω, sub-µs lifetimes, µm diffusion lengths) predicts local, dissipative response. Collective order needs a low-pressure or magnetised regime. The instrument should demonstrate this rather than assume coherence.
4. **Three-source synchronisation is not mysterious.** It is a phased circular array with an exact spatio-temporal C3 symmetry and an l = ±1 phase mode (F1). That gives a quantitative and very small angular-momentum budget (l P/ω).
5. **LBM is not the natural first solver** despite the source's emphasis. At Kn ~10⁻⁹ it offers nothing a drift–diffusion model lacks.
6. **"Destination frame"** should not be a physical frame (§4.2).
7. **Premise check:** the brief refers to four screenshots and a Hypothesis A source with a Davis/Cramer attribution. Neither was in the material I received, so those parts are provisional.

---

## 14. Recommendation: first bounded checkpoint

**CP0 + CP1 together, both strictly read-only with respect to the solver.**

- CP0 fixes diagnostics that currently misreport the flagship configuration (F1, F3) and clarifies F2 and F4. It is small, testable against §1.4's numbers, and changes no physics.
- CP1 adds the **Medium Regime Card**. It answers, from published constants and the existing field solution, whether *any* medium response is physically possible at the current settings, and if so in which regime: local or collective, prescribed field valid or not, below or above breakdown. It introduces no state evolution, no thresholds that drive behaviour, and no new hypothesis visuals. At the default operating point it will report that the medium does not respond, which is itself the first honest data point.

Only after CP1 shows a non-trivial regime (seeded, higher E_ref, lower pressure) should CP2's evolving medium be built.

> We are building instruments for what we do not yet understand — and the first job of such an instrument is to say clearly when nothing is happening.

---

### Sources consulted in this session (web)

- Davis ch. 15 bibliographic record: https://ouci.dntb.gov.ua/works/4M8AL1Y7
- *Frontiers of Propulsion Science* table of contents: https://www.nextbigfuture.com/2009/02/frontiers-of-propulsion-science.html
- Millis, "Progress in revolutionary propulsion physics": https://arxiv.org/abs/1101.1063
- Metabunk MH370 video thread: https://www.metabunk.org/goto/post?id=298607
- View from the Wing summary: https://viewfromthewing.com/?p=259714
- The Quint fact-check: https://www.thequint.com/amp/story/news/webqoof/malaysian-airlines-flight-mh370-missing-new-footage-viral-video-fact-check

### Probe scripts (scratch, not committed)
`c3.ts`, `c3b.ts`, `c3c.ts` in the session scratchpad. They import the unmodified `topology.ts` and `fields.ts`.
