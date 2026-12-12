# CC-R2-C2 symmetry under a PEC boundary (sources + exact images, vacuum)

Engine fixture at t = 2.000 s: f = 1.000e+8 Hz, R = 48 m, 3 live sources, phases -0.00°, 120.00°, 240.00°, |p| 3.9120e-8, 3.9120e-8, 3.9120e-8 C·m.
Exact C3 fixture: source 0 of the engine fixture rotated by 0/120/240° about n through the origin, phase step 120°, equal moments.
q classes: orbit-closed sample set (DEFAULT_ORBIT_PLAN, rings 0.35/0.7/1.3R, lifts -0.25/0.25R). Ring harmonics: ρ = 0.7R in the orbit plane, N = 1024 (doubled for the resolution check).

Every source and sample point lies on the vacuum side of each plane. Images are exact for a perfect conductor (Gate C2-C: tangential E and normal B vanish on the plane to < 1e-13).

## exact C3 fixture

| boundary | what it preserves | q weights B (0 / +1 / −1) | dominant | pure | ring class power B (0 / +1 / −1) | off-class ring power B | top resolved B harmonics m (fraction) |
|---|---|---|---|---|---|---|---|
| no boundary (vacuum) | — | 0.000000 / 1.000000 / 0.000000 | 1 | true | 0.000000 / 1.000000 / 0.000000 | 0.00e+0 | 67 (0.1607), 70 (0.0864), 55 (0.0727), 61 (0.0624), 43 (0.0516) |
| PEC plane parallel to the orbit plane, 1.6R below | rotation about n through the origin maps the plane to itself | 0.000000 / 1.000000 / 0.000000 | 1 | true | 0.000000 / 1.000000 / 0.000000 | 0.00e+0 | 67 (0.1488), 70 (0.0800), 55 (0.0673), 61 (0.0577), 43 (0.0478) |
| PEC plane tilted 30°, 1.6R away | no rotation about n preserves it | 0.030018 / 0.940342 / 0.029641 | 1 | false | 0.032067 / 0.940525 / 0.027407 | 5.95e-2 | 67 (0.1480), 70 (0.0796), 55 (0.0669), 61 (0.0575), 46 (0.0515) |
| PEC plane perpendicular to the orbit plane (normal e1), 1.6R from the origin | no rotation about n preserves it | 0.017751 / 0.952876 / 0.029373 | 1 | false | 0.028495 / 0.945181 / 0.026324 | 5.48e-2 | 67 (0.1517), 70 (0.1053), 55 (0.0612), 61 (0.0587), 40 (0.0520) |
| PEC plane perpendicular, 4R from the origin | no rotation about n preserves it (far) | 0.003707 / 0.992078 / 0.004215 | 1 | false | 0.002917 / 0.994264 / 0.002818 | 5.74e-3 | 67 (0.1629), 70 (0.0868), 55 (0.0733), 61 (0.0563), 43 (0.0521) |
| PEC plane perpendicular, 10R from the origin | no rotation about n preserves it (farther) | 0.000669 / 0.998665 / 0.000666 | 1 | false | 0.000517 / 0.998892 / 0.000591 | 1.11e-3 | 67 (0.1594), 70 (0.0862), 55 (0.0720), 61 (0.0622), 43 (0.0521) |

## engine fixture

| boundary | what it preserves | q weights B (0 / +1 / −1) | dominant | pure | ring class power B (0 / +1 / −1) | off-class ring power B | top resolved B harmonics m (fraction) |
|---|---|---|---|---|---|---|---|
| no boundary (vacuum) | — | 0.518413 / 0.000000 / 0.481587 | 0 | false | 0.490707 / 0.000000 / 0.509293 | 5.09e-1 | -67 (0.0409), 68 (0.0364), 66 (0.0362), -66 (0.0346), 69 (0.0306) |
| PEC plane parallel to the orbit plane, 1.6R below | rotation about n through the origin maps the plane to itself | 0.515528 / 0.000000 / 0.484472 | 0 | false | 0.498961 / 0.000000 / 0.501039 | 5.01e-1 | -67 (0.0371), 68 (0.0330), 66 (0.0328), -66 (0.0314), 69 (0.0278) |
| PEC plane tilted 30°, 1.6R away | no rotation about n preserves it | 0.495066 / 0.035120 / 0.469814 | 0 | false | 0.479869 / 0.029316 / 0.490815 | 5.20e-1 | -67 (0.0394), 68 (0.0350), 66 (0.0348), -66 (0.0333), 69 (0.0294) |
| PEC plane perpendicular to the orbit plane (normal e1), 1.6R from the origin | no rotation about n preserves it | 0.482402 / 0.046300 / 0.471298 | 0 | false | 0.449148 / 0.032827 / 0.518025 | 5.51e-1 | -67 (0.0556), 66 (0.0523), 68 (0.0429), 65 (0.0331), -69 (0.0302) |
| PEC plane perpendicular, 4R from the origin | no rotation about n preserves it (far) | 0.510228 / 0.009089 / 0.480684 | 0 | false | 0.488180 / 0.005843 / 0.505977 | 5.12e-1 | -67 (0.0403), 68 (0.0351), 66 (0.0349), 69 (0.0337), -69 (0.0299) |
| PEC plane perpendicular, 10R from the origin | no rotation about n preserves it (farther) | 0.519318 / 0.001109 / 0.479573 | 0 | false | 0.490612 / 0.001357 / 0.508031 | 5.09e-1 | 68 (0.0407), 66 (0.0405), -67 (0.0371), 69 (0.0347), -66 (0.0318) |

## Reading

OBSERVATION: the table above. 'Off-class ring power' is the fraction of ring spectral power outside the vacuum dominant class.

MODEL: a boundary that is invariant under the rotation R(120°) about n through the origin (the parallel plane) commutes with the combined rotation–phase operation, so the image system inherits the source system's class; any off-class content then comes from the sources. A boundary that is not invariant (tilted, perpendicular) can populate other classes even for an exact C3 source system; that content is boundary-induced and decreases as the plane recedes (image fields fall with distance).

INTERPRETATION limits: harmonic redistribution on a ring is not orbital angular momentum; no angular-momentum flux is computed here. Imposed source phases are not a time crystal.

