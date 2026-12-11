# CC-R2-C1 source normalization contract

- A · Fixed impressed dipole moment p̃ (prescribed). The medium changes the field and the power drawn; p̃ does not change.
- C · Engine-delivered VACUUM moments (engine.sources() after the vacuum energy budget) reused unchanged as a prescribed fixture. NOT a power-qualified operating point in the medium: the budget was computed for vacuum radiation, and source impedance, mutual loading and the power the sources would actually deliver into the medium are NOT COMPUTED.
- B · Fixed outward power through a declared reference sphere. NOT IMPLEMENTED in CC-R2-C1 (investigated only): the required |p| depends on the chosen radius in a lossy medium, diverges as r_ref → 0, and is undefined in a lossless negative-ε medium where the outward power is identically zero.

Engine at defaults: commanded |p| = 7.600e-8 C·m (E_ref 100 V/m at 30 m, vacuum), delivered |p| = 3.912e-8 C·m (ratio 0.514732), vacuum P_rad per source 2.652e+4 W; engine snapshot pRad 7.956e+4 W, pBudget 2.652e+5 W, scale 0.514732.

## Model A/C: outward power through a sphere around ONE delivered moment, by medium

| medium | P(1 m) (W) | P(4 m = exclusion) (W) | P(10 m) (W) | P(30 m) (W) | P(4 m)/P_vac |
|---|---|---|---|---|---|
| Vacuum | 2.65e+4 | 2.65e+4 | 2.65e+4 | 2.65e+4 | 1.000 |
| Neutral dry air (SL) | 2.65e+4 | 2.65e+4 | 2.65e+4 | 2.65e+4 | 1.000 |
| Lossless dielectric ε_r = 4 | 5.30e+4 | 5.30e+4 | 5.30e+4 | 5.30e+4 | 2.000 |
| Absorbing ε_r = 2.25 − 0.25j | 2.92e+4 | 9.96e+3 | 1.22e+3 | 1.14e+0 | 0.3756 |
| Dry-air Drude, n_e = 1.0e+15 m⁻³ | 2.45e+4 | 1.71e+4 | 8.74e+3 | 9.41e+2 | 0.6450 |
| Humid-air Drude, n_e = 1.0e+15 m⁻³ | 2.61e+4 | 2.45e+4 | 2.18e+4 | 1.46e+4 | 0.9248 |

With the moment fixed, the power that crosses a given sphere depends on the medium and, in a lossy medium, on the sphere radius. None of these is the power the physical source would deliver: that needs the source's internal impedance and the near-field loading inside the exclusion radius, which are NOT COMPUTED.

## Model B (investigation only): |p| that would put the engine's per-source vacuum power through a sphere of radius r_ref

Target P_ref = 2.652e+4 W (vacuum per-source radiated power at the delivered moment).

| medium | r_ref = 0.1 m | 1 m | 4 m | 10 m | 30 m | 100 m |
|---|---|---|---|---|---|---|
| Vacuum | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 |
| Neutral dry air (SL) | 0.9999 | 0.9999 | 0.9999 | 0.9999 | 0.9999 | 0.9999 |
| Lossless dielectric ε_r = 4 | 0.7071 | 0.7071 | 0.7071 | 0.7071 | 0.7071 | 0.7071 |
| Absorbing ε_r = 2.25 − 0.25j | 0.3713 | 0.9525 | 1.632 | 4.658 | 152.5 | 3.055e+7 |
| Dry-air Drude, n_e = 1.0e+15 m⁻³ | 0.3781 | 1.041 | 1.245 | 1.742 | 5.308 | 261.4 |
| Humid-air Drude, n_e = 1.0e+15 m⁻³ | 0.6944 | 1.007 | 1.040 | 1.104 | 1.348 | 2.704 |
| Collisionless reference ε_r = −3 (lossless) | undefined (P ≤ 0) | undefined (P ≤ 0) | undefined (P ≤ 0) | undefined (P ≤ 0) | undefined (P ≤ 0) | undefined (P ≤ 0) |

Entries are |p_B| / |p_delivered|. Findings: (1) in vacuum and lossless dielectrics the ratio is radius-independent (flux is conserved); (2) in a lossy medium it depends on the declared radius, growing as e^{αr} far out and shrinking toward 0 as r_ref → 0 because near-field absorption diverges; (3) in a lossless negative-ε medium the outward power is identically zero, so no moment satisfies the condition. Model B therefore needs a declared reference surface AND a source model with finite size before it can be implemented; it is not implemented in CC-R2-C1.

