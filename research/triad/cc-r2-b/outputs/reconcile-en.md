# CC-R2-B reduced-field reconciliation (D0 ↔ R2-A)

N: sea level 2.5469e+25 m⁻³; FL350 7.8923e+24 m⁻³ (ISA, ideal gas; identical in D0 and R2-A).
Both phases use E_rms = |Ẽ|/√2 (peak phasor → RMS) and the ordinary reduced field E_rms/N.

| step | change from previous | f | source | point | |Ẽ| peak (V/m) | delivered ratio | E_rms/N SL (Td) | E_rms/N FL350 (Td) |
|---|---|---|---|---|---|---|---|---|
| A | D0 point reproduced | 1e+6 | R1B ring fixture, commanded | 7 m above source 1 (on dipole axis) | 1.825e+4 | 1 (fixture) | 5.067e-1 | 1.635e+0 |
| B | sample: on-axis → in-plane radial outward (equatorial), 7.01 m | 1e+6 | R1B ring fixture, commanded | 7.01 m radially outward of source 1 | 8879 | 1 (fixture) | 2.465e-1 | 7.955e-1 |
| C | frequency 1 MHz → 100 MHz | 1e+8 | R1B ring fixture, commanded | 7 m above source 1 (on dipole axis) | 71.46 | 1 (fixture) | 1.984e-3 | 6.402e-3 |
| D | sample: on-axis → in-plane radial outward (equatorial), 7.01 m | 1e+8 | R1B ring fixture, commanded | 7.01 m radially outward of source 1 | 457.8 | 1 (fixture) | 1.271e-2 | 4.102e-2 |
| E1 | geometry: fixture → engine formation (vertical dipoles, bore frame), commanded | 1e+6 | engine geometry, commanded moment | 7.01 m radially outward of source 1 | 1.521e+4 | 1.0000 | 4.221e-1 | 1.362e+0 |
| F1 | moment: commanded → delivered (energy budget) | 1e+6 | engine.sources(), delivered | 7.01 m radially outward of source 1 (R2-A halo sample) | 1.521e+4 | 1.0000 | 4.221e-1 | 1.362e+0 |
| G1 | engine delivered, on-axis point | 1e+6 | engine.sources(), delivered | 7 m along the dipole axis from source 1 | 1.824e+4 | 1.0000 | 5.064e-1 | 1.634e+0 |
| E | geometry: fixture → engine formation (vertical dipoles, bore frame), commanded | 1e+8 | engine geometry, commanded moment | 7.01 m radially outward of source 1 | 252.5 | 1.0000 | 7.011e-3 | 2.263e-2 |
| F | moment: commanded → delivered (energy budget) | 1e+8 | engine.sources(), delivered | 7.01 m radially outward of source 1 (R2-A halo sample) | 130.0 | 0.5147 | 3.609e-3 | 1.165e-2 |
| G | engine delivered, on-axis point | 1e+8 | engine.sources(), delivered | 7 m along the dipole axis from source 1 | 28.47 | 0.5147 | 7.904e-4 | 2.551e-3 |

Effective vs ordinary reduced field, E_eff/E_rms = ν/√(ν² + ω²), thermal ν (mobility, sea level) = 9.531e+10 s⁻¹:
- f = 1e+6 Hz: 1.000000
- f = 1e+8 Hz: 0.999978
- f = 1e+9 Hz: 0.997834

Halo: D0 used 7.00 m (on the 7 m boundary); R2-A uses 7.01 m. Near-field factor (7.01/7)³ = 1.00429.
