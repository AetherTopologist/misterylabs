# CC-R2-B collision-rate comparison

Reference densities: N(SL, 288.15 K) = 2.5469e+25 m⁻³; N(294 K, 1 atm) = 2.4962e+25; N(FL350 ISA) = 7.8921e+24.

## 1. Momentum-transfer rate at sea level

| quantity | value | basis | uncertainty class |
|---|---|---|---|
| ν_m, dry air, thermal (Nμ = 4.7e25 m⁻¹V⁻¹s⁻¹) | 9.53e+10 s⁻¹ | Milloy et al. 1975 drift-tube Nμ, 294 K, Drude ν = eN/(m Nμ) | measurement ±4 % → 9.14e+10 – 9.95e+10; temperature extrapolation from 294 K to 288.15 K NOT quantified (separate) |
| ν_m, humid air 1.5 % H₂O | 5.33e+11 s⁻¹ (5.60× dry) | Milloy et al. 1975, Nμ = 8.4e24 | measurement ±2.4 %; only one humidity point; not interpolated |
| ν, patent-derived 5e9·p[Torr] | 3.80e+12 s⁻¹ (39.9× dry thermal) | provisional benchmark (heated-electron regime) | no primary measurement located; not a thermal value |
| implied constant σ_m | 2.98e-20 m² | inverts Nμ assuming energy-independent σ (ν_DC = (3π/8)Nσ⟨v⟩) | MODEL-DEPENDENT: the real σ_m(ε) is energy-dependent (not evaluated here, no data retrieved); not a cross-section measurement |
| thermal mean speed ⟨v⟩ at 294 K | 1.07e+5 m/s | √(8kT/πm) | exact |
| ⟨v⟩ needed for patent ν with the implied σ | 4.25e+6 m/s ≈ T_e 4.67e+5 K | ILLUSTRATIVE: assumes constant σ = implied σ | the true σ_m(ε) is not constant, so this is not a temperature estimate |

## 2. Averaging-definition dependence (Maxwellian, constant σ = implied σ)

For constant ν all three definitions coincide (Drude exact). For constant σ they do not: ν_DC/⟨ν⟩ = 3π/8.

| T_e (K) | EEDF class | ⟨ν⟩ = N⟨σv⟩ | ν_DC (mobility-equivalent) | ν_DC/⟨ν⟩ |
|---|---|---|---|---|
| 294 | thermal-maxwellian | 8.09e+10 | 9.53e+10 | 1.178097 |
| 1000 | prescribed-Te-maxwellian | 1.49e+11 | 1.76e+11 | 1.178097 |
| 3000 | prescribed-Te-maxwellian | 2.58e+11 | 3.04e+11 | 1.178097 |
| 11604 | prescribed-Te-maxwellian | 5.08e+11 | 5.99e+11 | 1.178097 |

3π/8 = 1.178097. A prescribed-T_e Maxwellian is a declared distribution, not a solved non-equilibrium EEDF.

## 3. Cross-section-based averages

UNAVAILABLE. No cross-section values were retrieved (LXCat output page requires human verification; LXCat terms forbid third-party redistribution). No value is substituted. Re-run with user-downloaded LXCat text files to evaluate.

## 4. Energy-loss lower bound (elastic recoil)

δ_min = 2m/M = 2.493e-5 (CO2). Inelastic channels only increase δ when T_e > T_g, so δ ≥ δ_min strictly; τ_ε ≤ 1/(δ_min ν) = 4.21e-7 s at sea level (thermal ν). This is an upper bound on τ_ε, not an estimate.
- N2: 2m/M = 3.917e-5
- O2: 2m/M = 3.429e-5
