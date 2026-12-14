# Distributed Metric Actuator Hypothesis (DMAH): register

**Status: hypothesis register. Nothing here is established technology, and nothing here is implemented.**

The working hypothesis is Mister Y's interpretation of the TMBSpaceships architecture:

> Three or four distributed energetic devices surrounding a vehicle might hypothetically create and control a localized transport geometry.

**What this checkpoint did and did not do**
- The source account itself was **not provided to or reviewed in this checkpoint**. It is not treated as evidence that any device exists, works, contains a fusion source or affects spacetime.
- The register breaks the hypothesis into independently assessable parts, so each can fail on its own without being rescued by the others.

**Hypothesis ID scheme:** `H-DMA-n`. These IDs extend the TRIAD hypothesis register (`H` domain in `sim/domains.ts`). None is wired into any solver.

## 0. The claim decomposed

```
H-DMA-1 energy generation ─┐
H-DMA-2 confinement/storage ┤→ H-DMA-3 distributed EM source organization → H-DMA-4 material/plasma response
                            │                                                         │
                            └──────────────→ H-DMA-5 METRIC ACTUATION (source → geometry) ←┘
                                                      │
                     H-DMA-6 interior tidal isolation · H-DMA-7 transport-axis control · H-DMA-8 initiation / termination
```

**H-DMA-5 is the keystone.** H-DMA-6 to H-DMA-8 are properties of a geometry, and they are meaningful only if H-DMA-5 holds. H-DMA-1 to H-DMA-4 can be true or false with no bearing on H-DMA-5. Powerful, well-organized electromagnetic sources that drive a plasma are ordinary physics. They do not by themselves imply any metric effect beyond the standard gravitational field of their stress-energy, which `metric/outputs/gap-scales.md` shows is negligible.

**H-DMA-0 (meta):** "The source account demonstrates working technology."
- Status: **not assumed**.
- Assessable only with primary evidence (provenance, instrumentation, reproducibility). None has been provided.
- The other entries do not depend on H-DMA-0. They are physics questions.

## 1. Entries

| ID | Hypothesis | What it would require | Independent, falsifiable test | TRIAD capability today | Status |
|---|---|---|---|---|---|
| **H-DMA-1** | Each device carries an energy source. "Fusion" is one candidate, **not assumed**. | A declared power P and duration; mass, heat rejection and fuel budgets that close. | Energy and heat-rejection ledger against declared hardware. Any thermal or radiative signature must scale with P. | None. The engine has a declared power budget (W) only. | conceptual |
| **H-DMA-2** | Energy is confined and stored (fields, plasma or another reservoir) and released on demand. | Stored energy U, confinement pressure, a stability margin; supports that carry the reaction stresses. | Confinement pressure vs material or field limits. Complete-system stress-energy (supports included) must satisfy ∇_μT^μν = 0. | None. | conceptual |
| **H-DMA-3** | The devices organize their electromagnetic emission coherently: phase, geometry, rotation. | Source currents and phases; mutual impedance; radiated power. | TRIAD R1/R2: fields, symmetry (C3), harmonics and interference for **prescribed** phases. Prediction: the field pattern follows from the source currents alone. | **Yes, partially.** Vacuum fields, C3 tests, harmonics, immersed and boundary fields. No source loading or back-reaction. | implemented / internally-consistent (R1); reference-qualified (R2-C1, C2) |
| **H-DMA-4** | The organized field modifies the surrounding medium: ionization, plasma redistribution, heating, refractive change. | A medium model with rate coefficients and an evolving state (R4). | Absorption and heating are computable now (R3-A, stationary). Ionization and motion need qualified collision data and a solved electron energy distribution. Prediction: optical distortion follows from ε(x, t) via ordinary refraction. | **Stationary only.** Prescribed ε, finite-region absorption, conduction. No ionization or motion. | partly implemented; R4 not implemented |
| **H-DMA-5** | **The device array produces a non-negligible change of spacetime geometry (metric actuation).** | A complete stress-energy source T^μν that, through the Einstein equations (or a stated alternative theory), yields the required metric, **with the right magnitude and sign**. | Forward path vs inverse path (`hard-problem-of-wormholes.md`). Conventional GR predicts curvature ≈ 8πG u/c⁴ ≈ 9e-43 m⁻² for u from a 1 MV/m field: unmeasurable. Any claim of a larger effect is a claim of new physics, needing its own hypothesis ID and predictions (§3). | **None.** No source-to-metric coupling is computed anywhere, by design. | **no demonstrated mechanism** |
| **H-DMA-6** | The interior of the geometry is tidally isolated: occupants feel no proper acceleration or tidal stress. | A prescribed metric with a flat interior (e.g. Alcubierre f = 1 region). | Geodesic deviation / tidal tensor in the metric lab (R6). For Alcubierre and Natário, the interior Eulerian observers are geodesic (proper acceleration 0), and tidal terms vanish where the shape function is flat. A geometry property only. | None (R6 design). | conceptual |
| **H-DMA-7** | The transport axis and speed are controllable by the array: which device leads, phase ordering, power balance. | A map from source parameters to the shift vector β(x). | Requires H-DMA-5 first. Without it there is no map to test. **Source orbital rotation, EM phase winding, metric shift direction and vehicle transport direction are independent quantities** (`pressure-differential.md` §4). No equality between them is assumed. | None. | conceptual |
| **H-DMA-8** | The geometry can be initiated and terminated safely. | A time-dependent metric family; causal structure; energy released or required at the transitions. | In GR, a superluminal bubble's front is causally disconnected from the interior: the interior cannot create or steer it (horizon problem). Subluminal families avoid this. Termination of a bubble carrying radiation is a known hazard in the literature. Needs R6 time-dependent metrics. | None. | conceptual |

## 2. What would count as evidence, per entry

- **H-DMA-1, 2:** published hardware specifications, independent power measurement, and a heat-rejection budget that closes.
- **H-DMA-3:** measured near- and far-field patterns from the declared currents. TRIAD already predicts these patterns for prescribed sources, so a measurement could falsify the source model.
- **H-DMA-4:** spectroscopy, electron density or temperature measurements, and refractive measurements consistent with a computed ε(x, t).
- **H-DMA-5:** a measured metric effect. Candidates: clock-rate differences, light-deflection or time-delay differences, or gravimetric or tidal signals not explained by the device's ordinary mass and stress-energy. The size and sign must be consistent with a stated theory. **Electromagnetic field-line appearance, phase coherence, optical distortion or plasma redistribution are not evidence of curvature.** Each has an ordinary electromagnetic or material explanation, which must be excluded first.
- **H-DMA-6 to 8:** none possible until H-DMA-5 is supported.

## 3. Rules for any modified-physics variant of H-DMA-5

Any variant that goes beyond general relativity (an EM–gravity coupling, a vacuum-engineering term, or the existing `Params.ashton` / `vacuumGain` toggles in the H register) must:

1. carry its own ID (`H-DMA-5.x`) and a written action or field equation;
2. reduce to GR plus Maxwell where those are tested;
3. state at least one prediction that differs from GR, with a magnitude, observable by an independent experiment; and
4. respect conservation of the complete system's energy-momentum, or state exactly which conservation law it gives up, and why.

Until then, the metric lab (R6) and the Engineering Gap (R7/R8) use **conventional GR only**.
