# TRIAD CC-R2-A operating point (engine defaults, delivered sources)

## 1. Delivered field provenance

| Quantity | Value |
|---|---|
| f | 1.00e+8 Hz (ω = 6.28e+8 rad/s) |
| E_ref, r_ref | 100 V/m at 30 m (commanded normalization) |
| commanded moment | 7.600e-8 C·m |
| delivered moment (engine.sources) | 3.912e-8, 3.912e-8, 3.912e-8 C·m |
| delivered moment (snapshot.pAmp) | 3.912e-8 C·m |
| budget E₀/T | 265200 W |
| commanded draw Σ P_rad/η | 1000945 W |
| analytic √(budget/draw) | 0.514732 |
| engine scale | 0.514732 (limited true) |
| engine P_rad | 79560 W |
| convention | F = Re(F̃ e^{+jωt}), F̃ peak; E_rms = √(½Ẽ·Ẽ*) |

## 2. Delivered |Ẽ| (peak phasor norm) and E_rms at the card samples, vacuum

| f (Hz) | ratio | limited | sample | dist to source (m) | path (m) | excluded | |Ẽ| V/m | E_rms V/m |
|---|---|---|---|---|---|---|---|---|
| 1e+4 | 1.0000 | false | ring | 16.98 | 75.1 | false | 6.96e+2 | 4.92e+2 |
| 1e+4 | 1.0000 | false | halo | 7.01 | 91.7 | false | 1.32e+4 | 9.31e+3 |
| 1e+4 | 1.0000 | false | outside | 30.18 | 115.5 | false | 1.07e+2 | 7.54e+1 |
| 1e+6 | 1.0000 | false | ring | 16.98 | 75.1 | false | 7.98e+2 | 5.64e+2 |
| 1e+6 | 1.0000 | false | halo | 7.01 | 91.7 | false | 1.52e+4 | 1.08e+4 |
| 1e+6 | 1.0000 | false | outside | 30.18 | 115.5 | false | 1.16e+2 | 8.22e+1 |
| 1e+7 | 0.5084 | true | ring | 16.98 | 75.1 | false | 9.31e+1 | 6.58e+1 |
| 1e+7 | 0.5084 | true | halo | 7.01 | 91.7 | false | 3.10e+2 | 2.19e+2 |
| 1e+7 | 0.5084 | true | outside | 30.18 | 115.5 | false | 4.46e+1 | 3.15e+1 |
| 1e+8 | 0.5147 | true | ring | 16.98 | 75.1 | false | 8.72e+1 | 6.17e+1 |
| 1e+8 | 0.5147 | true | halo | 7.01 | 91.7 | false | 1.30e+2 | 9.19e+1 |
| 1e+8 | 0.5147 | true | outside | 30.18 | 115.5 | false | 5.74e+1 | 4.06e+1 |
| 1e+9 | 0.5148 | true | ring | 16.98 | 75.1 | false | 9.57e+1 | 6.77e+1 |
| 1e+9 | 0.5148 | true | halo | 7.01 | 91.7 | false | 1.35e+2 | 9.56e+1 |
| 1e+9 | 0.5148 | true | outside | 30.18 | 115.5 | false | 3.78e+1 | 2.67e+1 |

## 3. Medium presets at the default operating point (100 MHz)

| preset | sample | ε_r | α (m⁻¹) | 1/α (m) | p_abs (W/m³) | E_rms/N (Td) | phase | αL | field verdict | constitutive |
|---|---|---|---|---|---|---|---|---|---|---|
| vacuum | ring | 1.000000 − 0.00e+0j | 0.00e+0 | — | 0.00e+0 | — | 0.00e+0 | 0.00e+0 | ADEQUATE | VALID |
| vacuum | halo | 1.000000 − 0.00e+0j | 0.00e+0 | — | 0.00e+0 | — | 0.00e+0 | 0.00e+0 | ADEQUATE | VALID |
| vacuum | outside | 1.000000 − 0.00e+0j | 0.00e+0 | — | 0.00e+0 | — | 0.00e+0 | 0.00e+0 | ADEQUATE | VALID |
| dry-air-sl | ring | 1.000546 − 0.00e+0j | 0.00e+0 | — | 0.00e+0 | 2.42e-3 | 4.30e-2 | 0.00e+0 | ADEQUATE | VALID |
| dry-air-sl | halo | 1.000546 − 0.00e+0j | 0.00e+0 | — | 0.00e+0 | 3.61e-3 | 5.24e-2 | 0.00e+0 | ADEQUATE | VALID |
| dry-air-sl | outside | 1.000546 − 0.00e+0j | 0.00e+0 | — | 0.00e+0 | 1.59e-3 | 6.61e-2 | 0.00e+0 | ADEQUATE | VALID |
| dry-air-fl350 | ring | 1.000169 − 0.00e+0j | 0.00e+0 | — | 0.00e+0 | 7.82e-3 | 1.33e-2 | 0.00e+0 | ADEQUATE | VALID |
| dry-air-fl350 | halo | 1.000169 − 0.00e+0j | 0.00e+0 | — | 0.00e+0 | 1.16e-2 | 1.62e-2 | 0.00e+0 | ADEQUATE | VALID |
| dry-air-fl350 | outside | 1.000169 − 0.00e+0j | 0.00e+0 | — | 0.00e+0 | 5.14e-3 | 2.05e-2 | 0.00e+0 | ADEQUATE | VALID |
| ionized-air-sl | ring | 1.000195 − 5.31e-2j | 5.57e-2 | 1.80e+1 | 1.12e+0 | 2.42e-3 | 7.09e-2 | 4.18e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | VALID |
| ionized-air-sl | halo | 1.000195 − 5.31e-2j | 5.57e-2 | 1.80e+1 | 2.50e+0 | 3.61e-3 | 8.65e-2 | 5.10e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | VALID |
| ionized-air-sl | outside | 1.000195 − 5.31e-2j | 5.57e-2 | 1.80e+1 | 4.87e-1 | 1.59e-3 | 1.09e-1 | 6.43e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | VALID |
| collisionless-lab | ring | 0.9919384 − 0.00e+0j | 0.00e+0 | — | 0.00e+0 | — | 6.36e-1 | 0.00e+0 | MARGINAL | VALID |
| collisionless-lab | halo | 0.9919384 − 0.00e+0j | 0.00e+0 | — | 0.00e+0 | — | 7.76e-1 | 0.00e+0 | MARGINAL | VALID |
| collisionless-lab | outside | 0.9919384 − 0.00e+0j | 0.00e+0 | — | 0.00e+0 | — | 9.78e-1 | 0.00e+0 | MARGINAL | VALID |
| ionosphere-like | ring | 0.9999194 − 1.28e-10j | 1.34e-10 | 7.44e+9 | 2.72e-9 | — | 6.35e-3 | 1.01e-8 | MARGINAL | VALID WITH WARNINGS |
| ionosphere-like | halo | 0.9999194 − 1.28e-10j | 1.34e-10 | 7.44e+9 | 6.03e-9 | — | 7.74e-3 | 1.23e-8 | MARGINAL | VALID WITH WARNINGS |
| ionosphere-like | outside | 0.9999194 − 1.28e-10j | 1.34e-10 | 7.44e+9 | 1.18e-9 | — | 9.76e-3 | 1.55e-8 | MARGINAL | VALID WITH WARNINGS |

## 4. Externally ionized sea-level air (class B, prescribed n_e), ring sample, 100 MHz

| n_e (m⁻³) | ν model | ν (s⁻¹) | ε_r | 1/α (m) | 1/(2α) (m) | p_abs (W/m³) | αL_path | field verdict |
|---|---|---|---|---|---|---|---|---|
| 1e+12 | mobility-thermal | 9.53e+10 | 1.000545 − 5.31e-5j | 1.80e+4 | 8.98e+3 | 1.12e-3 | 4.18e-3 | ADEQUATE |
| 1e+12 | patent-provisional | 3.80e+12 | 1.000546 − 1.33e-6j | 7.16e+5 | 3.58e+5 | 2.82e-5 | 1.05e-4 | ADEQUATE |
| 1e+13 | mobility-thermal | 9.53e+10 | 1.000542 − 5.31e-4j | 1.80e+3 | 8.98e+2 | 1.12e-2 | 4.18e-2 | ADEQUATE |
| 1e+13 | patent-provisional | 3.80e+12 | 1.000546 − 1.33e-5j | 7.16e+4 | 3.58e+4 | 2.82e-4 | 1.05e-3 | ADEQUATE |
| 1e+14 | mobility-thermal | 9.53e+10 | 1.000511 − 5.31e-3j | 1.80e+2 | 8.98e+1 | 1.12e-1 | 4.18e-1 | MARGINAL |
| 1e+14 | patent-provisional | 3.80e+12 | 1.000546 − 1.33e-4j | 7.16e+3 | 3.58e+3 | 2.82e-3 | 1.05e-2 | ADEQUATE |
| 1e+15 | mobility-thermal | 9.53e+10 | 1.000195 − 5.31e-2j | 1.80e+1 | 8.98e+0 | 1.12e+0 | 4.18e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION |
| 1e+15 | patent-provisional | 3.80e+12 | 1.000546 − 1.33e-3j | 7.16e+2 | 3.58e+2 | 2.82e-2 | 1.05e-1 | MARGINAL |
| 1e+16 | mobility-thermal | 9.53e+10 | 0.9970424 − 5.31e-1j | 1.85e+0 | 9.26e-1 | 1.12e+1 | 4.06e+1 | REQUIRES SELF-CONSISTENT FIELD SOLUTION |
| 1e+16 | patent-provisional | 3.80e+12 | 1.000544 − 1.33e-2j | 7.16e+1 | 3.58e+1 | 2.82e-1 | 1.05e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION |
| 1e+17 | mobility-thermal | 9.53e+10 | 0.9655120 − 5.31e+0j | 3.20e-1 | 1.60e-1 | 1.12e+2 | 2.35e+2 | REQUIRES SELF-CONSISTENT FIELD SOLUTION |
| 1e+17 | patent-provisional | 3.80e+12 | 1.000524 − 1.33e-1j | 7.18e+0 | 3.59e+0 | 2.82e+0 | 1.05e+1 | REQUIRES SELF-CONSISTENT FIELD SOLUTION |
| 1e+18 | mobility-thermal | 9.53e+10 | 0.6502075 − 5.31e+1j | 9.31e-2 | 4.66e-2 | 1.12e+3 | 8.07e+2 | REQUIRES SELF-CONSISTENT FIELD SOLUTION |
| 1e+18 | patent-provisional | 3.80e+12 | 1.000325 − 1.33e+0j | 8.27e-1 | 4.13e-1 | 2.82e+1 | 9.09e+1 | REQUIRES SELF-CONSISTENT FIELD SOLUTION |

## 5. Ledger availability (ionized-air-sl, ring, 100 MHz)

| term | kind | status | value | unit |
|---|---|---|---|---|
| Stored chemical energy (remaining / initial) | source energy | COMPUTED | 1.586e+8 | J |
| Power budget E₀/duration | source energy | COMPUTED | 2.652e+5 | W |
| Electrical draw | source energy | COMPUTED | 2.652e+5 | W |
| Conversion efficiency η | source energy | COMPUTED | 3.000e-1 | – |
| Radiated power (engine) = draw × η | source energy | COMPUTED | 7.956e+4 | W |
| Σ radiated power of delivered dipoles (isolated, no mutual impedance) | source energy | COMPUTED | 7.956e+4 | W |
| Local absorbed power density at the sample | EM absorption estimate | ESTIMATED | 1.125e+0 | W/m³ |
| Volume-integrated absorbed power | EM absorption estimate | UNIMPLEMENTED | — | W |
| Energy to produce or sustain the prescribed n_e | external ionization energy | UNIMPLEMENTED | — | W/m³ |
| Gas heating | thermal deposition | UNIMPLEMENTED | — | W/m³ |
| Radiated momentum flux bound P_rad/c | momentum | COMPUTED | 2.654e-4 | N |
| Local absorbed momentum density rate p_abs/c | momentum | ESTIMATED | 3.752e-9 | N/m³ |
| Ponderomotive force density | momentum | UNIMPLEMENTED | — | N/m³ |
| Reaction on the sources / airframe | momentum | NOT_EVALUABLE | — | N |
| Field or medium angular momentum transfer | angular momentum | UNIMPLEMENTED | — | N·m |
| Bulk gas or charge transport | material transport | NOT_MODELLED | — | kg/s |
| Energy residual (source − radiated − absorbed − deposited) | source energy | NOT_EVALUABLE | — | W |
| Momentum residual | momentum | NOT_EVALUABLE | — | N |
| Angular momentum residual | angular momentum | NOT_EVALUABLE | — | N·m |

Closure: NOT CLAIMED.

_741 ms total (timing varies)._
