# CC-R2-B sensitivity sweeps

Engine operating points use engine.sources() after the energy budget (100 MHz unless stated; ring sample 0.7R). Fixture rows are marked.

## 1. Collision-rate model × prescribed n_e (sea level, 100 MHz, engine delivered, ring)

| n_e (m⁻³) | ν model | ν (s⁻¹) | σ_re (S/m) | ε_r | phase | 1/α (m) | 1/(2α) (m) | p_abs (W/m³) | αL | adequacy | completeness | constitutive |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1e+12 | mobility, dry (Milloy 1975) −1σ | 9.14e+10 | 3.08e-7 | 5.45e-4+1 − 5.54e-5j | 4.29e-2 | 1.72e+4 | 8.61e+3 | 1.17e-3 | 4.36e-3 | ADEQUATE | COMPLETE | VALID |
| 1e+12 | mobility, dry (Milloy 1975) | 9.53e+10 | 2.96e-7 | 5.45e-4+1 − 5.31e-5j | 4.29e-2 | 1.80e+4 | 8.98e+3 | 1.12e-3 | 4.18e-3 | ADEQUATE | COMPLETE | VALID |
| 1e+12 | mobility, dry (Milloy 1975) +1σ | 9.95e+10 | 2.83e-7 | 5.45e-4+1 − 5.09e-5j | 4.29e-2 | 1.88e+4 | 9.38e+3 | 1.08e-3 | 4.01e-3 | ADEQUATE | COMPLETE | VALID |
| 1e+12 | mobility, 1.5 % H₂O (Milloy 1975) | 5.33e+11 | 5.28e-8 | 5.46e-4+1 − 9.50e-6j | 4.30e-2 | 1.00e+5 | 5.02e+4 | 2.01e-4 | 7.48e-4 | ADEQUATE | COMPLETE | VALID |
| 1e+12 | patent-derived 5e9·p[Torr] (provisional) | 3.80e+12 | 7.42e-9 | 5.46e-4+1 − 1.33e-6j | 4.30e-2 | 7.16e+5 | 3.58e+5 | 2.82e-5 | 1.05e-4 | ADEQUATE | COMPLETE | VALID |
| 1e+14 | mobility, dry (Milloy 1975) −1σ | 9.14e+10 | 3.08e-5 | 5.08e-4+1 − 5.54e-3j | 4.06e-2 | 1.72e+2 | 8.61e+1 | 1.17e-1 | 4.36e-1 | MARGINAL | COMPLETE | VALID |
| 1e+14 | mobility, dry (Milloy 1975) | 9.53e+10 | 2.96e-5 | 5.11e-4+1 − 5.31e-3j | 4.08e-2 | 1.80e+2 | 8.98e+1 | 1.12e-1 | 4.18e-1 | MARGINAL | COMPLETE | VALID |
| 1e+14 | mobility, dry (Milloy 1975) +1σ | 9.95e+10 | 2.83e-5 | 5.14e-4+1 − 5.09e-3j | 4.10e-2 | 1.88e+2 | 9.38e+1 | 1.08e-1 | 4.01e-1 | MARGINAL | COMPLETE | VALID |
| 1e+14 | mobility, 1.5 % H₂O (Milloy 1975) | 5.33e+11 | 5.28e-6 | 5.45e-4+1 − 9.50e-4j | 4.29e-2 | 1.00e+3 | 5.02e+2 | 2.01e-2 | 7.48e-2 | ADEQUATE | COMPLETE | VALID |
| 1e+14 | patent-derived 5e9·p[Torr] (provisional) | 3.80e+12 | 7.42e-7 | 5.46e-4+1 − 1.33e-4j | 4.30e-2 | 7.16e+3 | 3.58e+3 | 2.82e-3 | 1.05e-2 | ADEQUATE | COMPLETE | VALID |
| 1e+15 | mobility, dry (Milloy 1975) −1σ | 9.14e+10 | 3.08e-4 | 1.65e-4+1 − 5.54e-2j | 7.33e-2 | 1.72e+1 | 8.62e+0 | 1.17e+0 | 4.36e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 1e+15 | mobility, dry (Milloy 1975) | 9.53e+10 | 2.96e-4 | 1.95e-4+1 − 5.31e-2j | 7.09e-2 | 1.80e+1 | 8.98e+0 | 1.12e+0 | 4.18e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 1e+15 | mobility, dry (Milloy 1975) +1σ | 9.95e+10 | 2.83e-4 | 2.25e-4+1 − 5.09e-2j | 6.86e-2 | 1.88e+1 | 9.38e+0 | 1.08e+0 | 4.00e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 1e+15 | mobility, 1.5 % H₂O (Milloy 1975) | 5.33e+11 | 5.28e-5 | 5.35e-4+1 − 9.50e-3j | 4.39e-2 | 1.00e+2 | 5.02e+1 | 2.01e-1 | 7.48e-1 | MARGINAL | COMPLETE | VALID |
| 1e+15 | patent-derived 5e9·p[Torr] (provisional) | 3.80e+12 | 7.42e-6 | 5.46e-4+1 − 1.33e-3j | 4.30e-2 | 7.16e+2 | 3.58e+2 | 2.82e-2 | 1.05e-1 | MARGINAL | COMPLETE | VALID |
| 1e+16 | mobility, dry (Milloy 1975) −1σ | 9.14e+10 | 3.08e-3 | -3.26e-3+1 − 5.54e-1j | 5.31e+0 | 1.78e+0 | 8.90e-1 | 1.17e+1 | 4.22e+1 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 1e+16 | mobility, dry (Milloy 1975) | 9.53e+10 | 2.96e-3 | -2.96e-3+1 − 5.31e-1j | 4.92e+0 | 1.85e+0 | 9.26e-1 | 1.12e+1 | 4.06e+1 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 1e+16 | mobility, dry (Milloy 1975) +1σ | 9.95e+10 | 2.83e-3 | -2.67e-3+1 − 5.09e-1j | 4.54e+0 | 1.93e+0 | 9.65e-1 | 1.08e+1 | 3.89e+1 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 1e+16 | mobility, 1.5 % H₂O (Milloy 1975) | 5.33e+11 | 5.28e-4 | 4.34e-4+1 − 9.50e-2j | 2.11e-1 | 1.01e+1 | 5.03e+0 | 2.01e+0 | 7.47e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 1e+16 | patent-derived 5e9·p[Torr] (provisional) | 3.80e+12 | 7.42e-5 | 5.44e-4+1 − 1.33e-2j | 4.63e-2 | 7.16e+1 | 3.58e+1 | 2.82e-1 | 1.05e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |

## 2. Frequency (engine delivered at each f; n_e = 1e14, thermal ν, sea level, ring)

| f (Hz) | delivered ratio | |Ẽ| (V/m) | σ_re (S/m) | ε_r | phase | 1/α (m) | 1/(2α) (m) | p_abs (W/m³) | αL | adequacy | completeness | constitutive |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1e+4 | 1.0000 | 6.96e+2 | 2.96e-5 | 5.11e-4+1 − 5.31e+1j | 6.62e-2 | 9.34e+2 | 4.67e+2 | 7.15e+0 | 8.04e-2 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID WITH WARNINGS |
| 1e+5 | 1.0000 | 6.97e+2 | 2.96e-5 | 5.11e-4+1 − 5.31e+0j | 1.24e-1 | 3.21e+2 | 1.61e+2 | 7.18e+0 | 2.34e-1 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID WITH WARNINGS |
| 1e+6 | 1.0000 | 7.98e+2 | 2.96e-5 | 5.11e-4+1 − 5.31e-1j | 5.17e-2 | 1.85e+2 | 9.27e+1 | 9.41e+0 | 4.05e-1 | MARGINAL | COMPLETE | VALID WITH WARNINGS |
| 1e+7 | 0.5084 | 9.31e+1 | 2.96e-5 | 5.11e-4+1 − 5.31e-2j | 9.57e-3 | 1.80e+2 | 8.98e+1 | 1.28e-1 | 4.18e-1 | MARGINAL | COMPLETE | VALID |
| 1e+8 | 0.5147 | 8.72e+1 | 2.96e-5 | 5.11e-4+1 − 5.31e-3j | 4.08e-2 | 1.80e+2 | 8.98e+1 | 1.12e-1 | 4.18e-1 | MARGINAL | COMPLETE | VALID |
| 1e+9 | 0.5148 | 9.57e+1 | 2.94e-5 | 5.11e-4+1 − 5.29e-4j | 4.02e-1 | 1.80e+2 | 9.02e+1 | 1.35e-1 | 4.17e-1 | MARGINAL | COMPLETE | VALID |

Same frequencies, commanded-amplitude FIXTURE (not an engine operating point):

| f (Hz) | |Ẽ| (V/m) | p_abs (W/m³) |
|---|---|---|
| 1e+4 | 6.96e+2 | 7.15e+0 |
| 1e+6 | 7.98e+2 | 9.41e+0 |
| 1e+8 | 1.69e+2 | 4.25e-1 |
| 1e+9 | 1.86e+2 | 5.09e-1 |

## 3. Electron energy (declared Maxwellian T_e; n_e = 1e15, sea level, 100 MHz, engine delivered, ring)

Two ILLUSTRATIVE σ_m(ε) models calibrated to the 294 K mobility: constant ν (ν independent of T_e) and constant σ (ν_DC ∝ √T_e). Neither is cross-section data; they bracket the shape dependence only.

| T_e (K) | model | ν_DC (s⁻¹) | ⟨ν⟩ (s⁻¹) | σ_re (S/m) | ε_r | phase | 1/α (m) | 1/(2α) (m) | p_abs (W/m³) | αL | adequacy | completeness | constitutive |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 294 | constant ν | 9.53e+10 | 9.53e+10 | 2.96e-4 | 1.95e-4+1 − 5.31e-2j | 7.09e-2 | 1.80e+1 | 8.98e+0 | 1.12e+0 | 4.18e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 294 | constant σ = 2.98e-20 m² | 9.53e+10 | 8.09e+10 | 2.96e-4 | 1.95e-4+1 − 5.31e-2j | 7.09e-2 | 1.80e+1 | 8.98e+0 | 1.12e+0 | 4.18e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 1000 | constant ν | 9.53e+10 | 9.53e+10 | 2.96e-4 | 1.95e-4+1 − 5.31e-2j | 7.09e-2 | 1.80e+1 | 8.98e+0 | 1.12e+0 | 4.18e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 1000 | constant σ = 2.98e-20 m² | 1.76e+11 | 1.49e+11 | 1.60e-4 | 4.43e-4+1 − 2.88e-2j | 5.12e-2 | 3.31e+1 | 1.66e+1 | 6.10e-1 | 2.27e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 3000 | constant ν | 9.53e+10 | 9.53e+10 | 2.96e-4 | 1.95e-4+1 − 5.31e-2j | 7.09e-2 | 1.80e+1 | 8.98e+0 | 1.12e+0 | 4.18e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 3000 | constant σ = 2.98e-20 m² | 3.04e+11 | 2.58e+11 | 9.26e-5 | 5.11e-4+1 − 1.66e-2j | 4.57e-2 | 5.74e+1 | 2.87e+1 | 3.52e-1 | 1.31e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 11604 | constant ν | 9.53e+10 | 9.53e+10 | 2.96e-4 | 1.95e-4+1 − 5.31e-2j | 7.09e-2 | 1.80e+1 | 8.98e+0 | 1.12e+0 | 4.18e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 11604 | constant σ = 2.98e-20 m² | 5.99e+11 | 5.08e+11 | 4.71e-5 | 5.37e-4+1 − 8.46e-3j | 4.37e-2 | 1.13e+2 | 5.64e+1 | 1.79e-1 | 6.66e-1 | MARGINAL | COMPLETE | VALID |

## 4. Gas temperature and neutral density (ISA altitudes; n_e = 1e15; ν ∝ N from the 294 K mobility; 100 MHz, engine delivered, ring)

| h (m) | T (K) | N (m⁻³) | ν (s⁻¹) | T-extrapolation flagged | σ_re (S/m) | ε_r | phase | 1/α (m) | 1/(2α) (m) | p_abs (W/m³) | αL | adequacy | completeness | constitutive |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0 | 288.15 | 2.547e+25 | 9.53e+10 | false | 2.96e-4 | 1.95e-4+1 − 5.31e-2j | 7.09e-2 | 1.80e+1 | 8.98e+0 | 1.12e+0 | 4.18e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID |
| 3000 | 268.65 | 1.890e+25 | 7.07e+10 | true | 3.98e-4 | -2.31e-4+1 − 7.16e-2j | 8.26e-2 | 1.33e+1 | 6.67e+0 | 1.52e+0 | 5.64e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID WITH WARNINGS |
| 6000 | 249.15 | 1.372e+25 | 5.13e+10 | true | 5.49e-4 | -9.14e-4+1 − 9.87e-2j | 1.19e-1 | 9.68e+0 | 4.84e+0 | 2.09e+0 | 7.76e+0 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID WITH WARNINGS |
| 10668 | 218.81 | 7.892e+24 | 2.95e+10 | true | 9.54e-4 | -3.48e-3+1 − 1.71e-1j | 3.02e-1 | 5.58e+0 | 2.79e+0 | 3.63e+0 | 1.35e+1 | REQUIRES SELF-CONSISTENT FIELD SOLUTION | COMPLETE | VALID WITH WARNINGS |

Neutral-only (class A) phase over the ring path vs altitude, 100 MHz and 1 GHz:

| h (m) | phase 100 MHz | phase 1 GHz | adequacy 1 GHz |
|---|---|---|---|
| 0 | 4.30e-2 | 4.30e-1 | MARGINAL |
| 3000 | 3.19e-2 | 3.19e-1 | MARGINAL |
| 6000 | 2.31e-2 | 2.31e-1 | MARGINAL |
| 10668 | 1.33e-2 | 1.33e-1 | MARGINAL |

## 5. Electron heating and energy-relaxation bounds (thermal ν, sea level, engine delivered)

| f (Hz) | sample | E_rms (V/m) | ΔT_e upper bound (K) | τ_ε upper bound (s) | W5 |
|---|---|---|---|---|---|
| 1e+6 | ring | 5.64e+2 | 1.91e+3 | 4.21e-7 | W5: ωτ_ε ≤ 2.64 → undetermined (bound insufficient) |
| 1e+6 | halo | 1.08e+4 | 6.95e+5 | 4.21e-7 | W5: ωτ_ε ≤ 2.64 → undetermined (bound insufficient) |
| 1e+6 | outside | 8.22e+1 | 4.06e+1 | 4.21e-7 | W5: ωτ_ε ≤ 2.64 → undetermined (bound insufficient) |
| 1e+8 | ring | 6.17e+1 | 2.29e+1 | 4.21e-7 | W5: ωτ_ε ≤ 264 → undetermined (bound insufficient) |
| 1e+8 | halo | 9.19e+1 | 5.08e+1 | 4.21e-7 | W5: ωτ_ε ≤ 264 → undetermined (bound insufficient) |
| 1e+8 | outside | 4.06e+1 | 9.91e+0 | 4.21e-7 | W5: ωτ_ε ≤ 264 → undetermined (bound insufficient) |
