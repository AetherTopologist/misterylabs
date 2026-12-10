# TRIAD-CC-R2-D0: The Medium Gate

## Constitutive and Regime Architecture: Design Review

**Status: design review only.**
- No repository change, commit, merge or deploy was made.
- Scratch calculations live outside the repository, in `/tmp/claude-0/s/464313787232/scratchpad/r2d0/` (`calc.ts`, `calc.out`, `delivered.ts`).

**How this report labels claims.** It keeps the four MisterY Labs layers apart:
- **OBSERVATION:** a number computed here.
- **MODEL:** what a formula assumes.
- **INTERPRETATION:** what a number does or does not imply.
- **SPECULATION:** kept out.

**Scope.** This report designs a read-only interface between a *prescribed vacuum field solution* and a *prescribed medium description*. It does not assume, and gives no support to, an exotic transport mechanism.

---

## 1. Repository baseline identity

| Item | Value |
|---|---|
| Reviewed working copy | branch `ccr-34f5446e-480y3b-r1b`, HEAD `65a00e2c165bc50faa7c262dc2607a333d82ca62`, tree `af9e45063ecce563f4bcb87c333e33b8656f1318`, working tree clean |
| R1B candidate (remote) | `refs/heads/ccr-34f5446e-480y3b-r1b` = `65a00e2` |
| R1A checkpoint (remote) | `refs/heads/ccr-34f5446e-480y3b` = `b25b9373ec224ca6f2d17ec425f0002218926b9f` (unchanged) |
| `origin/main` | `a8a17cab9ae730c907448fd59a31a1b444ba8b36`. It touches no TRIAD file since merge base `6c4909d` (checked in R1B). |

**Existing code the Medium Gate must coexist with.** All of this was read for this review; none was modified.

**Energy ledger** (`engine.ts` `energyStep`):
- Battery energy = `massKg × specificWh × 3600`.
- Budget power = battery energy / `durationS`.
- Commanded draw = Σ P_rad / `efficiency`.
- When `enforceBudget` is on, the delivered moment is scaled by √(budget / commanded draw).

**OBSERVATION: delivered field at defaults.** After 120 steps:
- Commanded p = 7.600e-8 C·m; delivered `engine.sources()[i].pAmp` = 3.912e-8 C·m, a ratio of **0.515**.
- The default formation is therefore *budget-limited*. Its delivered field is 51.5 % of the field implied by `eRef = 100 V/m at 30 m`.
- At defaults the commanded radiated power is 3 × 100.1 kW = 300 kW, which needs a 1 MW draw at η = 0.3. The budget is 221 kg × 200 Wh/kg / 600 s ≈ 265 kW.

**Name collision: `Params.constitutive: "vacuum" | "e2" | "energy"` with `dnAlpha`.**
- This is an existing **hypothesis** optical index for the ray march only: n = 1 + α(|E|/E_scale)² or n = 1 + α·u/u_scale, clamped to [0.25, 4].
- The UI labels it hypothesis.
- It is unrelated to physical constitutive response. The Medium Gate must not reuse that name, that parameter, or that code path (section 13).

**Other hypothesis and cosmetic switches:** `ashton`/`vacuumGain` (a recorded assumed gain, not applied to |E|) and `plasmaCosmetic` (visual only). They remain as they are.

**No atmospheric state exists in TRIAD.** `snapshot().altitude` is a kinematic coordinate. There is no pressure, temperature, density or composition anywhere in the engine.

**The ledgers L-G, L-Φ, L-F, L-M, L-B, X and H** are names from the R0 report, not code objects. Their existing code counterparts are:
- The energy ledger in `engine.ts`.
- `research.ts` (`ResearchStatus`: Established physics / Published hypothesis / Historical testimony / Unverified claim / Simulation assumption, plus the `MECHANISMS` "what would have to be true" cards).
- The hypothesis toggles.

## 2. Medium Gate mathematical specification

### 2.1 Conventions (inherited, not changed)

- **Phasor:** F(x, t) = Re(F̃(x) e^{+jωt}). F̃ is a **peak** amplitude.
- **Angular frequency:** ω = 2πf. Every quantity is stored with its kind: f in Hz, ω in rad/s. No formula takes f where ω is meant.
- **Cycle averages** come from phasors: ⟨|E|²⟩ = ½ Ẽ·Ẽ*; ⟨S⟩ = ½ Re(Ẽ × H̃*); E_rms = √(½ Ẽ·Ẽ*).
- **Units:** SI internally (m, s, kg, A, K, Pa, m⁻³; temperatures in K, with eV shown as a display conversion). Display units such as cm⁻³, Torr and Td are converted at the edges only.

### 2.2 Species response: cold, collisional, unmagnetized

For each charged species s (electrons, and each ion):
- Equation of motion: m_s(jω + ν_s) ṽ_s = q_s Ẽ.
- Current: J̃ = Σ n_s q_s ṽ_s.
- Plasma frequency: ω_{p,s}² = n_s q_s² / (ε0 m_s). For electrons, ω_pe = 56.41 √n_e rad/s and f_pe = 8.979 √n_e Hz, with n_e in m⁻³.
- Conductivity: σ(ω) = Σ_s ε0 ω_{p,s}² / (ν_s + jω).
- Relative permittivity: ε_r(ω) = ε_bg + σ/(jωε0) = ε_bg − Σ_s ω_{p,s}² / [ω(ω − jν_s)].

**The candidate relation is verified.** With ε_bg = 1 and electrons only, this is exactly the proposed ε_r = 1 − ω_p²/[ω(ω − jν)].

**OBSERVATION:** in `calc.out` §2, the derived and closed forms agree to all printed digits in four cases spanning collisionless, collisional and over-dense media.

**Real and imaginary parts:**
- ε_r′ = ε_bg − Σ ω_p²/(ω² + ν²)
- ε_r″ = −Σ ω_p² ν / [ω(ω² + ν²)] ≤ 0

**Passivity under e^{+jωt}:**
- The rule is Im ε_r ≤ 0, equivalently Re σ = Σ ε0 ω_p² ν/(ν² + ω²) ≥ 0. (Under the physics convention e^{−iωt} the sign of Im ε is the opposite. Any literature formula is converted by conjugation, not copied.)
- A gate test asserts Im ε_r ≤ 0 for every admissible input, and flags any prescribed input with ν < 0 or n < 0 as inadmissible.

### 2.3 Background (neutral) response

- ε_bg is the neutral dielectric response. It is prescribed, or derived from a refractivity model. For dry air at radio frequencies (ITU-R P.453 form): N_ref = 77.6 p_hPa/T, with (n − 1) = N_ref × 10⁻⁶ and ε_bg ≈ 1 + 2(n − 1).
- Water vapour adds a term (+3.73×10⁵ e/T² in the same recommendation). This is to be verified against the current revision.
- Neutral absorption (Im ε_bg) below ~1 GHz is taken as negligible, but **reported** as "neutral absorption: not modelled (ITU-R P.676 lines above 20 GHz)", not hidden.
- Neutral and free-carrier susceptibilities are added (the dilute limit). A gate warning fires if the ionization fraction exceeds 10⁻³: the electron–neutral-only collision model then misses electron–ion (Coulomb) collisions.

### 2.4 Propagation in a homogeneous medium

- For a plane wave e^{j(ωt − k·r)}: k = (ω/c)√ε_r. Take the branch with **Im k ≤ 0** and write k = β − jα, with α ≥ 0.
- Field e-fold length L_E = 1/α. Power e-fold length L_P = 1/(2α). Attenuation = 8.686 α dB/m.
- **Absorption versus reactive decay.** An α > 0 with ν = 0 (collisionless, ε_r′ < 0) is *evanescence*: there is no absorption and Re σ = 0. The Gate reports "evanescent (reactive, no dissipation)", which differs from "absorbing". This separates reflection/cutoff from loss.
- **Weak-medium limit** (|ε_r − ε_bg| ≪ 1): α ≈ (ω/2c)|Im χ| = ω_p² ν / [2c(ω² + ν²)]. When ν ≫ ω this becomes α ≈ ω_p²/(2cν), which does not depend on frequency.

### 2.5 Limits

| Limit | Result | Gate behaviour |
|---|---|---|
| Vacuum (all n = 0, ε_bg = 1) | ε_r = 1 exactly, σ = 0, α = 0 | Exact equality is asserted, with no 0/0 (ν unused when n = 0) |
| Collisionless (ν = 0) | ε_r = ε_bg − ω_p²/ω² (real); cutoff at ω = ω_p/√ε_bg; below cutoff α = (ω/c)√(−ε_r) | Labelled evanescent, not absorbing |
| High collision (ν ≫ ω) | σ → σ_DC = n e²/(m ν); ε_r ≈ ε_bg − ω_p²/ν² − j ω_p²/(ων) | Reports σ_DC and the regime "resistive" |
| Good conductor | α ≈ 1/δ, δ = √(2/(ωμ0 σ_DC)), **only if** \|σ\|/(ωε0) ≫ ε_bg **and** ν ≫ ω | Otherwise δ is not shown; the exact α from 2.4 is always primary |
| Zero frequency (ω = 0) | ε_r undefined (diverges); σ_DC finite | ε_r is "not defined at ω = 0"; σ_DC is reported. TRIAD always has f > 0, but the gate guards it. |
| Zero density | Reduces to ε_bg | Not "no response" when ε_bg ≠ 1 |

**OBSERVATION: the good-conductor formula fails outside its domain.** At 100 MHz with ν = 10¹² s⁻¹ (`calc.out` §4):

| n_e (m⁻³) | Exact 1/α | Formula δ | Ratio \|σ\|/(ωε0) |
|---|---|---|---|
| 10¹⁵ | 188 m | 9.5 m | 5e-3 (formula wrong by 20×) |
| 10¹⁷ | 1.94 m | 0.95 m | 0.5 (wrong by 2×) |
| 10¹⁹ | 0.0957 m | 0.0948 m | 51 (formula valid) |

### 2.6 Magnetized cold-plasma tensor (validity check only in CC-R2)

- Equation of motion: j m_s(ω − jν_s) ṽ = q_s(Ẽ + ṽ × B0), with B0 = B0 b̂.
- In the circular basis about b̂, under e^{+jωt}:
  - R = ε_bg − Σ_s ω_{p,s}² / [ω(ω − jν_s + Ω_s)]
  - L = ε_bg − Σ_s ω_{p,s}² / [ω(ω − jν_s − Ω_s)]
  - P = ε_bg − Σ_s ω_{p,s}² / [ω(ω − jν_s)]
  - The signed gyrofrequency is Ω_s = q_s B0/m_s, which is negative for electrons.
- **Handedness under e^{+jωt}.** R multiplies e_R = (x̂ − jŷ)/√2, with x̂, ŷ ⟂ b̂ forming a right-handed set with b̂. Re(e_R e^{jωt}) rotates in the +φ sense about b̂, which is the sense of electron gyration. Stix writes the same mode as (x̂ + iŷ)/√2 under e^{−iωt}.
- **OBSERVATION** (§3 of `calc.out`; numerical solve for n_e = 10¹⁰ m⁻³, B0 = 50 µT, ν = 10³ s⁻¹):
  - At f = 1 MHz: the e_R response is 3.017, which matches R = 1 + 2.017 from the closed form; the e_L response is 0.664, matching L.
  - At f = f_ce = 1.400 MHz the e_R mode is resonant (ε″ = −3.6×10³).
- **The off-diagonal sign is fixed by this benchmark, not by transcription.** S = (R + L)/2, D = (R − L)/2, and the Cartesian tensor is assembled from the circular basis in code. A test checks the resonance polarization.
- **Scalar validity:** max_s |Ω_s| / |ω − jν_s| < 0.1 gives a warning band, and < 0.01 means the scalar model is used without warning. Otherwise the scalar Drude model is reported as invalid, and the tensor values are shown as the diagnostic.
- **INTERPRETATION.** Earth's field puts f_ce ≈ 1.4 MHz inside TRIAD's sweep. Magnetization only matters where ν_e is not ≫ Ω_ce, which means the ionosphere, not the lower atmosphere (section 7).

### 2.7 When the cold scalar model needs warm-plasma or kinetic corrections

**Triggers.** The Gate evaluates each one and reports it; none is silently ignored.

| # | Condition | Meaning |
|---|---|---|
| W1 | k_eff v_th / \|ω − jν\| not ≪ 1, with k_eff = max(\|k\|, 1/L_∇) and v_th = √(k_B T_e/m_e) | Thermal (warm) corrections needed |
| W2 | λ_mfp / L_∇ not ≪ 1 | Nonlocal electron transport / spatial dispersion |
| W3 | λ_D / L not ≪ 1 (L = region size or L_∇) | No quasi-neutral bulk; sheaths dominate |
| W4 | Field-driven electron heating not negligible | ν(ε) and the EEDF become field-dependent; a constant-ν Drude is then only an effective model |
| W5 | Electron energy relaxation time τ_ε = 1/(δν) not ≫ 2π/ω | Cycle-averaged energy balance invalid (section 8.3) |
| W6 | Ionization fraction > 10⁻³ | Coulomb collisions; ν_ei must be added |

**W4 heating estimate.** The steady-state energy balance from Raizer is ε̄ − (3/2)k_B T = e² E_rms² / [m δ (ω² + ν²)], where δ is the fractional energy loss per collision. For molecular air at low energy δ is roughly 10⁻⁴ to 10⁻² (this must come from literature or BOLSIG+). In the collisional regime this depends only on E/N.

**Constant-ν caveat.** The real air momentum-transfer collision frequency depends on electron energy. Constant-ν Drude is an approximation even when no trigger fires. Its error is not quantified in CC-R2 and is listed as an unresolved model uncertainty.

## 3. Constitutive model selection and validity matrix

| Model | Status in CC-R2 | Required conditions | Failure triggers | TRIAD default regime |
|---|---|---|---|---|
| M0 Vacuum | Implement (identity) | none | none | Current kernel assumption |
| M1 Neutral dielectric ε_bg (refractivity) | Implement | dilute gas, f ≪ molecular resonances | f near absorption lines (> 20 GHz); humidity unspecified | Applies: ε_bg − 1 ≈ 5.5e-4 (sea level), 1.7e-4 (10.7 km) |
| M2 Cold collisional scalar Drude (+ ε_bg) | Implement; the default free-carrier model | W1 to W6 negative; \|Ω\|/\|ω − jν\| < 0.01 | any W trigger; magnetization | Applies to any *prescribed* n_e in the lower atmosphere (ν ≫ Ω) |
| M3 Cold magnetized tensor (R, L, P) | Implement as a **validity diagnostic** only; no propagation solver | as M2, except magnetization allowed | W1 to W6 | Not needed below roughly 60 to 80 km (Ω_e/ν_e ~ 10⁻⁵) |
| M4 Warm fluid (pressure term) | Not implemented; trigger W1 only | | | Not triggered for propagating waves |
| M5 Kinetic / Boltzmann EEDF (BOLSIG+-class) | Not implemented; offline literature tables may supply ν(E/N), δ, rates | | | Needed for any computed n_e or T_e |
| M6 Ionization / attachment / recombination kinetics | Not implemented; n_e is **prescribed only** | | | Required to turn "prescribed n_e" into "calculated n_e" |
| H-constitutive (existing `e2`/`energy` ray index) | Unchanged; remains **hypothesis** | n/a | n/a | Not physics; kept separate |

## 4. Parameter schema with units and provenance

**Provenance classes.** Every value carries exactly one, and it is shown in the UI.
- `PRESCRIBED`: the user or a preset states it.
- `DERIVED(model)`: computed from other inputs by a named model.
- `LITERATURE(ref)`: from a cited table.
- `ENGINE`: read from the TRIAD snapshot.
- `DEFAULT`: a placeholder that must be labelled.

| Parameter | Symbol | SI unit | Default provenance | Consistency rule (warn, never silently correct) |
|---|---|---|---|---|
| Neutral composition | x_k | mole fraction | PRESCRIBED (dry-air preset: N₂ 0.7808, O₂ 0.2095, Ar 0.0093, CO₂ ~0.0004) | Σx = 1 ± 1e-6 |
| Gas temperature | T_g | K | PRESCRIBED or DERIVED(ISA-1976 at altitude h) | T_g > 0 |
| Pressure | p | Pa | PRESCRIBED or DERIVED(ISA-1976) | If p, N, T_g are all prescribed: \|p − N k_B T_g\|/p ≤ 1 % |
| Neutral density | N | m⁻³ | DERIVED(ideal gas) by default | as above |
| Humidity | e_w | Pa | PRESCRIBED (default 0, labelled "dry") | e_w ≤ saturation(T_g) |
| Electron density | n_e | m⁻³ | **PRESCRIBED** (never computed in CC-R2) | 0 ≤ n_e ≤ N; warn if n_e/N > 1e-3 |
| Ion densities | n_i, Z_i, m_i | m⁻³, –, kg | DERIVED(quasi-neutral: Σ Z_i n_i = n_e) by default; PRESCRIBED override | \|n_e − Σ Z_i n_i\|/n_e ≤ 1 % unless "non-neutral" is declared |
| Electron temperature | T_e | K | PRESCRIBED, default = T_g | Warn if T_e < T_g; warn if T_e ≫ T_g without a declared heating source |
| Ion temperature | T_i | K | default T_g | |
| e–neutral collision frequency | ν_en | s⁻¹ | DERIVED(LITERATURE rate table × N, at T_e) by default; PRESCRIBED override | Warn if a prescribed ν_en differs from the table value by more than 3× |
| e–ion collision frequency | ν_ei | s⁻¹ | DERIVED(Spitzer, Coulomb log) when n_e/N > 1e-3 | |
| Ion–neutral collision frequency | ν_in | s⁻¹ | LITERATURE | |
| External magnetic field | **B**0 | T, plus frame | PRESCRIBED (preset 50 µT, direction declared) | A frame must be named |
| Medium velocity relative to craft | **v**_m | m/s, plus frame | DERIVED(ENGINE TAS) with PRESCRIBED wind | A frame must be named |
| Lengths | L_body, L_region, L_path, L_∇, Λ | m | L_∇ DERIVED from the field; others PRESCRIBED | Each diagnostic names which L it uses (section 5) |
| Carrier frequency | f (ω = 2πf) | Hz (rad/s) | ENGINE (`params.freqHz`) | f > 0 |
| Delivered field | Ẽ, B̃ at samples | V/m, T (peak phasors) | ENGINE (`engine.sources()` → `fieldAt`) | **never** `eRef`; the budget scale is included |
| Background permittivity | ε_bg | – | DERIVED(refractivity) or PRESCRIBED | Re ε_bg ≥ 1 for a passive gas; Im ε_bg ≤ 0 |

**Inadmissible inputs, which are refused with a message:** negative densities, temperatures or collision frequencies; f ≤ 0 for ε; composition fractions outside [0, 1].

**Physically inconsistent but admissible inputs** are evaluated and flagged in a warnings list. Examples: n_e/N > 1; T_e < T_g; ν inconsistent with N; a "plasma" preset with N_D < 1.

## 5. Dimensionless regime definitions

| Quantity | Definition | Length / time used | Bands | Dominant uncertainty |
|---|---|---|---|---|
| kR (source electrical size) **[L-F, not L-M]** | k0 R, k0 = ω/c | orbit radius R (array); also k0 r for an observation point | < 0.3 small; ≥ 3 large | none (exact) |
| Medium electrical phase | \|n − 1\| k0 L_path | path length source → point | ≪ 0.1: vacuum field adequate in phase | ε_bg (humidity), n_e |
| Medium optical depth | α L_path | path length | ≪ 0.1: vacuum field adequate in amplitude | ν, n_e |
| Knudsen | Kn = λ_mfp / L, λ_mfp = k_B T/(√2 π d² p), d ≈ 3.7e-10 m (air) | L = min(L_body, L_∇) | < 0.01 continuum | d (±20 %) |
| Debye ratio | λ_D / L, λ_D = √(ε0 k_B T_e/(n_e e²)) | L = min(L_region, L_∇) | ≪ 1 for a quasi-neutral bulk | T_e |
| Plasma parameter | N_D = (4π/3) n_e λ_D³ | – | ≫ 1 for weak coupling | T_e^{3/2} |
| Collision ratio | ν/ω | carrier period | > 1 collisional | ν (factor ~2 to 4) |
| Plasma-frequency ratio | ω_p/ω | – | > 1 over-dense (reference only) | n_e |
| **Collectivity** (added) | ω_p/ν | – | > 1 for collective (plasma) behaviour; ≪ 1 for a resistive weakly ionized gas | ν, n_e |
| Magnetization (e, i) | \|Ω_s\|/ν_s and \|Ω_s\|/\|ω − jν_s\|; r_L/L, r_L = v_th/\|Ω\| | L_∇ | < 0.01 unmagnetized | ν |
| Reduced field | E_eff/N, E_eff = E_rms ν/√(ν² + ω²), E_rms = √(½ Ẽ·Ẽ*); 1 Td = 10⁻²¹ V m² | local sample | a heating similarity parameter (section 8.4) | ν/ω, N |
| Relative medium velocity | β = \|v_m\|/c (EM); Mach M = \|v_m\|/c_s (fluid lane only) | – | β ≪ 1 | – |
| Attenuation lengths | 1/α (field), 1/(2α) (power); evanescent 1/α; δ only under its condition | compared with L_path | – | ν, n_e |
| Ionization fraction (added) | n_e / N | – | > 1e-3 adds Coulomb collisions | – |
| Timescale ratios | ω/ν; ωτ_ε (τ_ε = 1/(δν)); ωτ_a (τ_a = 1/ν_a, attachment); ω τ_D (τ_D = Λ²/D); Ω_orbit/ω; v/(L f) | carrier period 2π/ω, orbit period 2π/Ω | ≫ 1: cycle-averaged response is valid for that process | δ, ν_a |

**Rule:** the ring radius R is used only for kR, the array/source descriptor. Every medium diagnostic names its own length, and the UI prints that length beside the value.

## 6. Proposed benchmark calculations

**Tolerances:**
- Analytic identities: 1e-12 relative.
- Literature-derived values: stated band only, with no pass/fail on the literature constant itself.
- The expected values below are from `calc.out` and were independently derived (derived equation of motion vs closed form).

| ID | Fixture | Expected |
|---|---|---|
| B1 | Vacuum, f = 100 MHz | ε_r = 1 exactly; α = 0; p_abs = 0; no NaN |
| B2 | Dry air at sea level (ISA), no free electrons | N = 2.547e25 m⁻³; ε_bg − 1 = 5.457e-4; α = 0 (neutral absorption not modelled, and labelled); response **nonzero** while field-driven ionization is negligible |
| B3 | Collisionless, n_e = 1e12 m⁻³, 100 MHz (below n_c = 1.240e14) | ε_r = 0.99194 (real); α = 0; ω_p/ω = 0.0898 |
| B4 | Collisionless, n_e = 1e15, 100 MHz (above n_c) | ε_r = −7.0616; β ≈ 0; α = 5.569 m⁻¹; **evanescent**, Re σ = 0, p_abs = 0 |
| B5 | Collisional (air-like) n_e = 1e15, ν = 1e12, 100 MHz | ε_r = 1.0005 − 5.065e-3 j; 1/α = 188.4 m; n_e = 8 n_c **and still transmitting**, which shows n_c is not an opacity threshold |
| B6 | n_e = 1e17, ν = 1e12 | ε_r = 1.0002 − 0.5065 j; 1/α = 1.940 m; good-conductor δ = 0.948 m is flagged invalid |
| B7 | n_e = 1e19, ν = 1e12, 100 MHz and 10 kHz | 100 MHz: 1/α = 0.0957 m vs δ = 0.0948 m (valid). 10 kHz: 1/α = 9.48 m = δ (valid) |
| B8 | Passive absorption | for random admissible inputs (fuzz): Im ε_r ≤ 0; Re σ ≥ 0; p_abs = ½ Re σ \|Ẽ\|² ≥ 0. For B5 at \|Ẽ\| = 100 V/m: p_abs = 0.1409 W/m³ |
| B9 | Magnetization | n_e = 1e10, ν = 1e3, B0 = 50 µT: e_R response at 1 MHz = 3.017, e_L = 0.664; resonance of e_R at f_ce = 1.400 MHz. Scalar Drude reported invalid there. Sea-level ν: Ω_e/ν_e = 8.8e-6, no warning |
| B10 | Edge cases | n = 0 → ε_bg exactly; f = 0 → ε "not defined", σ_DC reported; ν = 0 with n_e > 0 → evanescent or transparent, no division by zero |
| B11 | Units | f vs ω (2π factor) asserted by a test that runs both forms; Torr↔Pa; cm⁻³↔m⁻³; eV↔K (11604.518 K/eV); Td. Dimensional assertions such as [ω_p²] = s⁻² use a unit-tagged helper in tests |
| B12 | Gas consistency | (p, T, N) with a 5 % mismatch → warning. Supplying two derives the third exactly. ISA at 10.7 km: p = 23 842 Pa, T = 218.81 K, N = 7.892e24 |
| B13 | Independent attenuation | α from √ε_r compared with the weak-medium formula ω_p²ν/(2c(ω² + ν²)) for B5 (agree within 1e-3 relative); with the exact evanescent formula for B4; and with δ for B7 |
| B14 | TRIAD operating point | section 7 table reproduced by a script from the live engine (delivered sources) |
| B15 | No write-back | engine snapshot, params and `sources()` deep-equal before and after any Gate call; the module imports no engine setters (static test) |

**Additional rate data needed** before any *computed* ionization or heating:
- ν_m(E/N) and the energy-loss factor δ(E/N) for air (Phelps / LXCat cross sections via BOLSIG+).
- Attachment: three-body O₂ and dissociative.
- Ionization coefficient α_T(E/N).
- Recombination coefficients.
- The W value (33.97 eV per ion pair in dry air).
- Fair-weather ion conductivity.
- Humid-air corrections.

## 7. Default TRIAD operating-point assessment

**Engine defaults:**
- f = 100 MHz (ω = 6.283e8 rad/s), R = 48 m, Ω_orbit = 1.2 rad/s, TAS 80 m/s.
- Phases 0/120/240, vertical orientation, bore frame.
- Delivered moment 0.515 × commanded (budget-limited).
- TRIAD has no atmosphere. The two reference atmospheres below are design presets, not defaults.

**OBSERVATION: kernel |Ẽ| (peak, commanded normalization)**, 3 normal-polarized sources, 0/120/240. At the default 100 MHz the delivered values are 0.515× these.

| f | Ring 0.7R | 7 m from source (halo edge) | 7 m above source | 30 m outside | 500 m |
|---|---|---|---|---|---|
| 10 kHz | 174 | 7.9e3 | 1.6e4 | 98 | 0.011 |
| 1 MHz | 171 | 8.9e3 | 1.8e4 | 89 | 3.9 |
| 10 MHz | 169 | 367 | 725 | 118 | 12 |
| 100 MHz | 124 | 459 | 71 | 107 | 12 |
| 1 GHz | 105 | 390 | 35 | 116 | 11 |

(Values are |Ẽ| in V/m. The orbit centre is ~1e-14, an exact symmetry zero.)

At low frequency the reference-field normalization (100 V/m at 30 m, inside the near field) implies kV/m near the halo but only µW to mW of radiated power. At ≥ 10 MHz the radiated power is about 100 kW per source.

| Quantity | Sea level (ISA) | 10.7 km (ISA) | Basis |
|---|---|---|---|
| N | 2.547e25 m⁻³ | 7.892e24 m⁻³ | DERIVED(ideal gas, ISA) |
| λ_mfp; Kn at L = 1 m | 6.5e-8 m; 6.5e-8 | 2.1e-7 m; 2.1e-7 | hard sphere; continuum everywhere |
| ε_bg − 1 (dry) | 5.46e-4 | 1.69e-4 | refractivity; humidity raises sea level |
| Medium phase \|n − 1\|k0L, L = 96 m | 0.054 rad (100 MHz); 0.54 rad (1 GHz) | 0.018 / 0.18 rad | **not negligible at 1 GHz** |
| ν_e,m (if electrons existed) | ~1e12 to 4e12 s⁻¹ | ~3e11 to 1.2e12 s⁻¹ | 5e9 p_Torr scaling, a factor-4 bracket; LITERATURE needed |
| ν/ω at 100 MHz | ~1.6e3 to 6e3 | ~500 to 2e3 | strongly collisional |
| Ω_e/ν_e; Ω_i/ν_i (50 µT) | 8.8e-6; 1.5e-7 | 2.9e-5; 5e-7 | unmagnetized (scalar OK) |
| E_rms/N at 100 V/m; at the worst sampled point (1.8e4 V/m, 1 MHz, commanded) | 2.8e-3 Td; 0.50 Td | 9.0e-3 Td; 1.6 Td | air ionization ≈ attachment near ~10² Td (DC-like; RF threshold depends on ν/ω, diffusion, duration) |
| Natural free n_e | negligible (attachment ~10 ns); ion conductivity ~1e-14 S/m → \|ε″\| ~ 2e-15 | similar order | LITERATURE needed |
| β; Minkowski term β\|ε − 1\| | 4.6e-7; 2.5e-10 | same | negligible |
| Mach (node speed 137.6 m/s) | 0.40 | 0.46 | fluid lane only |
| Radiated momentum bound P/c | 1.0 mN commanded (300 kW); ≈ 0.27 mN delivered (≈ 80 kW) | same | far-field bound; no medium force implied |

**INTERPRETATION**
1. **Field-driven ionization is negligible, but the medium response is not zero.** At every sampled point outside the halo, E/N is at least two orders below ionization-relevant values. Meanwhile the neutral gas response is present (ε_bg − 1 ≈ 5×10⁻⁴), and over the 96 m aperture it produces a 0.05 rad (100 MHz) to 0.5 rad (1 GHz) phase relative to the vacuum kernel. It is a uniform rescaling of k, so the R1B q classes are unaffected, but absolute phase is not.
2. **A medium only matters if ionization is supplied externally,** and the amounts are enormous. Collisional air at 100 MHz needs n_e ~ 2×10¹⁵ m⁻³ for a 100 m attenuation length. That density is set by ν, not by n_c. Holding it against attachment (ν_a ~ 10⁸ s⁻¹, an order-of-magnitude literature value) needs about 10²³ ion pairs m⁻³ s⁻¹, or about 5×10⁵ W/m³ at 34 eV per pair. That is ~5×10¹¹ W for a 10⁶ m³ region. The B5 absorbed power at 100 V/m is only 0.14 W/m³.
   **Status: ESTIMATE.** The rates must come from literature before this becomes a computed result. Also, no plausible n_e in the lower atmosphere gives ω_p/ν ≳ 1. The medium is a *collisional, weakly ionized, resistive gas*, not a collective plasma.
3. **If electrons were present, heating near the halo could be non-negligible.** In the low-frequency near-field cases the crude estimate gives ΔT_e ~ 10² K at 1.8×10⁴ V/m for δ = 10⁻³, and it scales as E²/(δN²). The energy relaxation time τ_ε ≈ 1/(δν) ≈ 1 ns is comparable to the 100 MHz period. The cycle-averaged energy balance is therefore marginal at 100 MHz and invalid at ≤ 10 MHz (section 8.3). **Status: ESTIMATE, needs BOLSIG+-class data.**

## 8. Field-to-medium interface contract

### 8.1 What the Gate reads (read-only)

```ts
type FieldConvention = { phasor: "exp(+jωt)"; amplitude: "peak"; units: "SI" };
type GateSnapshot = {
  convention: FieldConvention;
  freqHz: number;              // ENGINE
  omega: number;               // derived, 2π·freqHz, stored separately
  sources: ReadonlyArray<Dipole>; // ENGINE delivered (budget-scaled), not eRef
  axes: Axes; frame: string;   // L-G metadata
  motion: { craftVelocity: Vec; orbitRate: number; frozenPosition: true }; // the kernel is frozen-position
  kernel: { id: "hertzian-dipole/fields.ts"; rMin: number; halo: number };
};
type FieldSample = { p: Vec; E: CV; B: CV; valid: boolean };   // peak complex phasors from fieldAt
```

- **Consumed:** local complex Ẽ and B̃ phasors, f/ω, delivered sources, frame and motion metadata.
- **Derived inside the Gate:**
  - Cycle averages (½Ẽ·Ẽ*, ½Re Ẽ×H̃*).
  - E_rms.
  - L_∇ = |Ẽ| / |∇|Ẽ||, from a declared central-difference stencil of read-only kernel calls (step min(λ/20, L/10), recorded in the readout).
- **Not consumed:** angular spectra, q weights, null lists and Three Clocks results. These may be displayed beside the medium card, but they are **excluded from the computational contract**. That prevents any causal path from phase ordering or spectra to medium state.
- **Samples inside the halo** (`valid = false`) give "not evaluated", never a value.

### 8.2 What the Gate returns

```ts
type QStatus = "COMPUTED" | "ESTIMATED" | "NOT_EVALUATED" | "OUT_OF_DOMAIN";
type MediumPoint = {
  epsR: C1; sigma: C1; k: { beta: number; alpha: number }; regime: "absorbing" | "evanescent" | "transparent" | "resistive" | "not-defined";
  pAbs: number; eEffOverN: number; lGrad: number; status: Record<string, QStatus>;
};
type MediumReadout = {
  spec: MediumSpecWithProvenance; warnings: string[]; refusals: string[];
  regime: RegimeNumbers;                 // section 5, each with the length it used
  points: MediumPoint[];
  prescribedFieldValidity: { phase: number; opticalDepth: number; verdict: "vacuum field adequate" | "medium would modify the field" | "not evaluated" };
  modelValidity: { scalarOK: boolean; triggers: string[] };   // W1..W6, magnetization
  text: string;
};
```

**Key verdict: `prescribedFieldValidity`.** The TRIAD field is a vacuum solution. If |n − 1|k0L_path ≥ 0.1 or αL_path ≥ 0.1, the Gate says the medium would modify the field, and that **every downstream number is first-order inconsistent**. Interface reflection |(n − 1)/(n + 1)| is reported for a declared medium boundary. The Gate does not correct the field: there is no write-back and no iteration.

### 8.3 When cycle averaging is justified

- **Linear response (ε, σ, k):** the phasor treatment is exact in steady state for a linear, time-invariant medium. It needs the medium parameters to change slowly compared with max(1/ν, 2π/ω), and the source amplitude to be steady. TRIAD's budget scaling and orbit (Ω/ω ~ 2×10⁻⁹) satisfy this.
- **Nonlinear quantities** (heating, ionization rates, ponderomotive effects): a cycle average is valid only for a process whose response time is ≫ 2π/ω.
  - With τ_ε ≫ 2π/ω, electrons see ⟨E²⟩, and E_eff/N applies.
  - With τ_ε ≪ 2π/ω, the EEDF follows the instantaneous field. Rates must be averaged over the instantaneous E(t)/N, which is the quasi-DC approach. That is an **explicit temporal response**, deferred.
  - At sea level τ_ε ~ 1 ns (ESTIMATE). So: averaged at ≥ 1 GHz, marginal at 100 MHz, instantaneous at ≤ 10 MHz.
- **Material transport** (mass, momentum of neutrals): deferred entirely.

### 8.4 Prohibited inferences (enforced in text and tests)

- No material rotation, torque, transport or confinement from phase ordering, q, angular spectra or Three Clocks.
- A prescribed n_e is never shown as "calculated ionization".
- E/N is never a hard breakdown switch. It is reported as "E_eff/N = … Td (electron-heating similarity parameter). Breakdown threshold depends on ν/ω, diffusion length Λ, attachment, pulse duration and pre-ionization: not evaluated".
- Collisionless n_c is reported as "reference density n_c(ω) = ε0 m_e ω²/e²". It never carries a transparency or opacity label.

### 8.5 Motion and rest frame

- The constitutive relation is defined in the medium rest frame.
- The Gate reports the frame field transformation magnitude: |v_m × B̃|/|Ẽ| ~ β for radiative fields. It also reports the Doppler factor and the Minkowski correction β|ε − 1|.
- At TRIAD speeds these are 4.6×10⁻⁷ and 2.5×10⁻¹⁰, so they are reported and then neglected.
- The frozen-position kernel flag is passed through unchanged.

## 9. Exchange ledger interface design

```ts
type LedgerStatus = "COMPUTED" | "ESTIMATED" | "UNIMPLEMENTED" | "NOT_EVALUABLE" | "NOT_MODELLED";
type LedgerTerm = { ledger: "charge" | "mass" | "energy" | "momentum" | "angularMomentum";
  domain: "L-G" | "L-Φ" | "L-F" | "L-M" | "L-B"; term: string; value: number | null; unit: string;
  status: LedgerStatus; provenance: string; validity?: string };
type LedgerReport = { terms: LedgerTerm[]; residual: { value: number | null; status: "NOT_EVALUABLE" | "COMPUTED"; reason: string } };
```

**Residual rule.** A residual is COMPUTED only if every term in its balance is COMPUTED. Otherwise it is NOT_EVALUABLE and the UI says "not closed". It never shows a number that looks like closure.

| Ledger | Term | Domain | Status in CC-R2 |
|---|---|---|---|
| Energy | Battery energy, draw, η loss, budget scaling | L-G/controller | COMPUTED (exists) |
| Energy | Radiated power P_rad (dipole formula, per live source) | L-F | COMPUTED (exists). Mutual impedance between sources is absent, so the array total is the incoherent sum (limitation) |
| Energy | Absorbed in medium ∫ p_abs dV (prescribed field) | L-M | ESTIMATED, valid only if the optical depth ≪ 1; **not subtracted** from the field |
| Energy | Reactive stored energy | L-F | UNIMPLEMENTED |
| Energy | Ionization / heating / chemistry | L-M | UNIMPLEMENTED |
| Energy | Balance residual | X | NOT_EVALUABLE |
| Charge | Ionization, attachment, recombination sources | L-M | UNIMPLEMENTED (n_e prescribed) |
| Charge | Charge balance | X | NOT_EVALUABLE |
| Mass | Species transport | L-M | NOT_MODELLED. "Zero by construction", which is different from "computed zero" |
| Momentum | Radiated momentum flux (far-field Maxwell stress; P/c bound) | L-F | COMPUTED as a bound; the directional integral is implementable later |
| Momentum | Absorption force on medium (p_abs/c along the local Poynting direction) | L-M | ESTIMATED, plane-wave-like regions only |
| Momentum | Ponderomotive force (collisional form) | L-M | UNIMPLEMENTED; magnitude only, as a diagnostic, if authorized |
| Momentum | Reaction on sources / airframe | L-B | NOT_EVALUABLE (no back-reaction, no airframe EM boundary) |
| Angular momentum | EM angular-momentum flux | L-F | UNIMPLEMENTED (R1B excluded OAM) |
| Angular momentum | Transfer to medium; reaction torque | L-M / L-B | NOT_EVALUABLE |

**The hypothesis register H** is unchanged. Each hypothesis toggle (`constitutive` e2/energy, `ashton`/`vacuumGain`, `plasmaCosmetic`) appears in the ledger panel as "hypothesis, not in ledger". Medium Gate outputs carry `ResearchStatus = "Established physics"` (Drude model) or "Simulation assumption" (prescribed state), never "Published hypothesis".

## 10. Proposed UI layout and mobile presentation

**Placement and naming**
- The card is "Medium (prescribed, physical)" in the Field Bureau. It is **off by default** and collapsed.
- It is visually and verbally distinct from "Ray-march index (hypothesis)".

**Rows**
1. **Preset chips:** Vacuum · Dry air SL · Dry air 10.7 km · Externally ionized air (n_e input) · Collisionless reference plasma · Magnetized reference (ionosphere-like). Each preset shows its provenance badges.
2. **Regime chips:** for example "neutral dielectric", "resistive weakly ionized", "collisional", "unmagnetized", "vacuum field adequate", and "scalar model valid" or "invalid". Validity chips use amber for warnings and the hypothesis colour for invalid.
3. **Quantity table** with columns Quantity | Value | Length or time used | Status | Provenance. On mobile each row becomes two lines (label/value, then length/status), with no horizontal scroll and ≥ 2.4 rem touch targets, matching R1B.
4. **Warnings and refusals list,** with plain language for each.
5. **"Not computed here" line:** ionization kinetics, EEDF, transport, back-reaction, metric.

**Inputs:** numeric fields with a unit selector (SI shown by default) and a provenance toggle (prescribed vs derived) for each field.

**Constraints:** no animation or cosmetic effects. Cost is O(samples) closed-form evaluation plus a small L_∇ stencil, so it is expected to stay well under the R1B spectroscopy cost.

## 11. Ride-to-domain architecture map

**Domains:** L-G geometry, L-Φ source phase, L-F fields, L-M medium, L-B boundary/material, plus two **proposed** new domains:
- **L-S:** prescribed spacetime geometry.
- **L-T:** temporal oscillator models.

Transitions between rides are presentation changes. A ride's readout header always names the domains it is showing.

| Ride | Reads | Calculated | Diagnostic | Prescribed model | Illustration only | Unimplemented couplings it must label |
|---|---|---|---|---|---|---|
| Parting the Continuum (flagship) | L-G, L-Φ, L-F, L-M (Gate), L-B (none) | fields, P_rad, ε, α, p_abs | regime numbers, field-validity verdict, ledgers | medium state (n_e, ν, p, T) | material flow, "parting" visuals | ionization, transport, ponderomotive motion, back-reaction, metric |
| The Three Clocks | L-G, L-Φ, L-F | spectra, rotation law | q, pattern rate | orbit kinematics | – | torque, material rotation |
| The Broken Triangle | L-G, L-Φ, L-F | residuals, q weights | sensitivity vs kR | geometry defects | – | – |
| The Harmonic Cathedral | L-F (+L-G) | a_m, class power | convergence, m95 | – | – | OAM flux |
| The Silent Null | L-F | null searches | verifier A/B | – | – | topology change, reconnection |
| The Schwinger Threshold | L-F + QED series | ε vs \|E\|, series | constant-field caveat | – | – | pair production in a medium |
| The Destination | L-G | frames, anchor | – | anchor bearing | – | transport law ("alignment is not a transport law", existing) |
| Parting the Waters | **L-S only** | shift field, expansion, shear, required T_μν | energy-condition check | Natário metric | streamlines | any link to L-F or L-M (forbidden without a separate justified model) |
| The Temporal Crystal | **L-T only** | oscillator-network dynamics | taxonomy class | coupled-oscillator models | – | any claim about TRIAD or biological matter being a time crystal |

## 12. Literature verification and unresolved references

**Verified in this review** (bibliographic existence and summary claims, by web search):
- J. Natário, "Warp drive with zero expansion", *Class. Quantum Grav.* 19 (2002) 1157–1166, [arXiv:gr-qc/0110086](https://arxiv.org/abs/gr-qc/0110086). Divergence-free shift field; horizons and blueshift discussed.
- Santiago, Schuster, Visser, "Generic warp drives violate the null energy condition", [arXiv:2105.03079](https://arxiv.org/pdf/2105.03079). States that the Natário drive violates the WEC. The journal reference was not checked.
- Rodal, curvature-invariant analysis of the Natário drive, [arXiv:2512.19837](https://arxiv.org/abs/2512.19837v1). Not read in full.
- Watanabe & Oshikawa, PRL 114, 251603 (2015), [arXiv:1410.2143](https://arxiv.org/pdf/1410.2143): no equilibrium time crystals.
- Else, Bauer, Nayak, PRL 117, 090402 (2016) (Floquet time crystals), as cited in the [discrete time crystals review](https://ar5iv.arxiv.org/html/1905.13232).
- Zhang et al., Nature 543, 217 (2017) and Choi et al., Nature 543, 221 (2017), per [Physics APS](https://physics.aps.org/articles/v10/5).
- Saxena, Singh, …, Bandyopadhyay, "Polyatomic time crystals of the brain neuron extracted microtubule are projected like a hologram meters away", *J. Appl. Phys.* (2022), [record](https://ouci.dntb.gov.ua/en/works/96VYO8W9/). Volume and pages not checked.
- Hameroff, Bandyopadhyay, Lauretta, "Microtubules are 'Fractal Time Crystals'", *J. Consciousness Studies* 33 (2026), [PhilPapers](https://philpapers.org/rec/HAMMAF-7).
- **No independent replication** of the Bandyopadhyay time-crystal claims was found in this search. Secondary commentary overstates them.
- Electron momentum-transfer scaling ν_m ≈ 5×10⁹ p[Torr] s⁻¹ and E_eff² = E_rms² ν²/(ν² + ω²). Found only in non-peer-reviewed patent text ([example](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8887683)). A peer-reviewed air-breakdown parameter source exists ([Laser and Particle Beams](https://resolve.cambridge.org/core/journals/laser-and-particle-beams/article/nanosecond-air-breakdown-parameters-for-electron-and-microwave-beam-propagation/E91EC2CFF44B95B34E3F7D2603E7BB82)), but its authors and values were not retrieved.

**Standard references cited from memory** (must be checked before any value is hard-coded):
- Stix, *Waves in Plasmas* (1992): R/L/P, convention e^{−iωt}.
- Ginzburg, *Propagation of Electromagnetic Waves in Plasmas*.
- Raizer, *Gas Discharge Physics* (1991): energy balance, δ, E/N.
- MacDonald, *Microwave Breakdown in Gases* (1966).
- Hagelaar & Pitchford, *Plasma Sources Sci. Technol.* 14, 722 (2005) (BOLSIG+), and LXCat/Phelps cross sections.
- Kossyi et al., *PSST* 1, 207 (1992) (air kinetics).
- ITU-R P.453 (refractivity), ITU-R P.676 (gaseous attenuation).
- U.S. Standard Atmosphere 1976.
- W_air = 33.97 eV (ICRU).
- Fair-weather conductivity ~10⁻¹⁴ S/m.
- Alcubierre, *CQG* 11, L73 (1994); Pfenning & Ford (1997) quantum-inequality limits.
- Wilczek, PRL 109, 160401 (2012).

**Unresolved:**
- A quantitative ν_m(T_e) and δ for air at thermal and slightly heated energies.
- The attachment frequency at 1 atm, which is only an order-of-magnitude 10⁸ s⁻¹ here.
- The current ITU-R P.453 coefficients.
- Whether the Bandyopadhyay papers report controls that would separate driven resonance from spontaneous time-translation symmetry breaking. They must be read in full.

## 13. Risks and limitations

1. **Name collision.** The existing hypothesis `constitutive` ray index could be confused with the Medium Gate. Mitigation: a separate module (proposed `sim/medium.ts`), separate settings, and the UI terms "physical/prescribed" vs "hypothesis". `Params.constitutive` stays untouched.
2. **Vacuum field in a medium.** Every Gate number assumes the vacuum field is still valid. The `prescribedFieldValidity` verdict must be shown with any medium output. At 1 GHz even neutral air shifts phase by about 0.5 rad over the aperture.
3. **Prescribed vs calculated n_e.** The biggest misreading risk. n_e is always badged PRESCRIBED, and no ionization is computed.
4. **Constant-ν Drude and an unknown EEDF.** This is a model error with no quantified bound in CC-R2.
5. **Commanded vs delivered amplitude.** The default is budget-limited (0.515×). Reading eRef would overstate fields by 1.94×.
6. **Near-field normalization at low frequency.** It produces kV/m near the halo. The 7 m halo and 4 m R_MIN remain: no point-dipole value inside them is physical.
7. **Unit errors** (Hz/rad s⁻¹, Torr/Pa, cm⁻³/m⁻³, eV/K, peak/rms): covered by B11 tests and SI-only internals.
8. **Literature constants with factor-2 to 4 uncertainty** (ν, δ, ν_a) are shown as bands, not single numbers.
9. **No airframe EM boundary (L-B is empty).** The airframe model is used only for node clearance, so scattering by the airframe is absent.
10. **Cinematic risk.** A "parting" visual implies a computed effect. Any depicted medium displacement must carry its computed magnitude or "not computed".

## 14. Proposed bounded CC-R2 implementation scope

**CC-R2-A (proposed for authorization).** All of it is diagnostic and read-only.

1. **`sim/medium.ts`:**
   - Schema with provenance, validation, warnings and refusals.
   - M0, M1 and M2 response; M3 R/L/P as a validity diagnostic.
   - Regime numbers with named lengths, triggers W1 to W6, and the `prescribedFieldValidity` verdict.
   - L_∇ stencil.
2. **`sim/medium.test.ts`:** benchmarks B1 to B13 and B15, plus fuzzed passivity.
3. **`sim/ledger.ts`:** `LedgerTerm`/`LedgerReport` types, populated from existing computed terms (battery, P_rad) and the Gate's ESTIMATED p_abs. Residuals are NOT_EVALUABLE. Display only.
4. **Bureau "Medium" card,** off by default, with the presets from section 10.
5. **`scripts/triad-cc-r2-operating-point.ts`:** benchmark B14, reproducing section 7 from the live engine.
6. **AUDIT.md section.**

**Acceptance criteria:**
- All R1A and R1B tests are unchanged and passing.
- Engine, kernel, controller, defaults and `Params.constitutive` are untouched.
- No write-back (B15).
- Default survey cost unchanged when the card is off.
- No "ionization", "breakdown", "opacity", "transport" or "confinement" verdicts.
- Every number shows a status and provenance.

**Excluded from CC-R2-A:**
- Ionization, attachment and recombination kinetics, and Boltzmann solvers.
- Explicit temporal response, fluid transport and ponderomotive dynamics.
- Field modification by the medium (no iteration, no write-back).
- Airframe boundary.
- L-S (Natário) and L-T (temporal crystal) implementation.

**Possible later steps,** each needing its own authorization:
- CC-R2-B: literature rate tables (ν, δ) for an E/N heating *estimate*.
- CC-R2-C: a medium-modified field solver (homogeneous ε in the Green's function).
- CC-R3: kinetics.

## 15. Explicit disagreements with ChatGPT's proposed design

1. **kR is not a medium regime number.** It describes the source array (L-F). I keep it on the card but labelled L-F. The medium analogues are |n − 1|k0L_path and αL_path.
2. **A missing first-class gate: prescribed-field self-consistency.** The brief lists many regime numbers but not the test that decides whether the vacuum field remains a valid input at all. I make `prescribedFieldValidity` mandatory beside every medium output.
3. **"Plasma benchmark" needs a collectivity criterion.** I add ω_p/ν and the ionization fraction. In the lower atmosphere any plausible n_e gives ω_p/ν ≪ 1, so the right label is "resistive weakly ionized gas", not "plasma". "Plasma" is used only when λ_D ≪ L, N_D ≫ 1 and ω_p/ν ≳ 1.
4. **The interface should consume raw peak phasors and ω only,** and derive cycle averages itself. The brief offers cycle-averaged inputs, which invites peak/rms mismatches. I also exclude angular spectra from the computational contract entirely. The brief allows them as "supplementary diagnostics"; I allow them on screen but not as inputs.
5. **Collision frequency and ion density should not default to independent inputs.** By default ν is derived from N and T_e via literature tables, and n_i from quasi-neutrality. Prescribed overrides are allowed but checked against the derived values, with warnings.
6. **Magnetized tensor scope.** I propose it only as a validity diagnostic in CC-R2, with no propagation solver. Its off-diagonal sign should be fixed by a resonance benchmark, because Stix's e^{−iωt} sign does not carry over to e^{+jωt}.
7. **"Delivered field amplitude" must be the engine-delivered, budget-scaled value.** At defaults it is 0.515× the eRef-implied field. The brief's wording ("relevant carrier frequency and delivered field amplitude") is correct, but the existing R1B sweeps use the commanded normalization. The Gate must not inherit that.
8. **E/N.** Agreed that it is not a hard switch. I would go further: the Gate should report E_eff/N (rms, with the ν/ω correction) as an electron-heating similarity parameter. Near the sources at ≤ 10 MHz it is only meaningful instantaneously (τ_ε ≪ period), so a cycle-averaged E/N there is itself an approximation to flag.
9. **"Default TRIAD flight-regime estimates."** TRIAD has no atmospheric state. Adding altitude or atmosphere as an engine parameter would be a default change. I propose atmosphere presets inside the Medium Card only, as DERIVED(ISA-1976), with the engine unchanged.
10. **Knudsen number is informational for EM response.** Continuum holds everywhere at these altitudes (Kn ~ 10⁻⁷ at 1 m). It matters for the future fluid lane and for spatial dispersion (W2), not as a gate.
11. **Add domains L-S and L-T** for Parting the Waters and The Temporal Crystal. Then those lanes cannot share variables with L-F or L-M by construction. The brief's domain list has no place for them.
12. **Stronger rule for the flagship.** The brief says cinematic transitions are not causal links. I would add that any depicted medium "parting" must display its computed magnitude (absorbed power density, momentum bound ≤ 1 mN, required ionization power), or say "not computed". At the default operating point every computed medium-response term is very small, and the ride should not visually contradict its own ledger.

---

*Design review only. No repository change was made. R1A `b25b937` and R1B `65a00e2` are preserved.*
