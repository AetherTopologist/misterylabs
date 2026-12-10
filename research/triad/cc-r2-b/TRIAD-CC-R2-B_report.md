# TRIAD-CC-R2-B — Material Data Qualification: From Microscopic Collisions to Macroscopic Response

Status: diagnostics and research evidence only. Not merged, not deployed, no pull request.
Retrieval and computation date: 2026-12-10.

Labels used throughout: **OBSERVATION** (measured or retrieved), **MODEL** (what the code computes and under which assumptions), **INTERPRETATION** (what follows), **SPECULATION** (marked where it occurs; there is very little of it).

---

## 1. Identities

| Item | Value |
|---|---|
| Baseline (CC-R2-A evidence) | `08983c8` on `ccr-34f5446e-480y3b-r2a` (unchanged) |
| CC-R2-A implementation / archive | `471fc63` / `c0a6e5f` (unchanged) |
| Earlier checkpoints | R1A `b25b937` (`ccr-34f5446e-480y3b`), R1B `65a00e2` (`ccr-34f5446e-480y3b-r1b`), unchanged |
| CC-R2-B branch | `ccr-34f5446e-480y3b-r2b`, created from `08983c8` |
| CC-R2-B implementation commit | `8643e9a` (code, tests, AUDIT.md, `.gitignore`) |
| CC-R2-B evidence commit | the commit that adds this folder and updates `research/triad/README.md` and `MANIFEST.sha256` |

The two commits are separately reviewable: the implementation commit touches nothing under `research/`, and the evidence commit touches nothing under `src/`.

---

## 2. Primary literature verification of the mobility source

### 2.1 What was verified

**OBSERVATION.** The CC-R2-A default ν for air came from a zero-field dry-air reduced mobility Nμ = (4.7 ± 0.2)×10⁶ cm s⁻¹ Td⁻¹ (= 4.7×10²⁵ m⁻¹ V⁻¹ s⁻¹). Its primary source is identified as:

> J. Milloy, I. D. Reid, R. W. Crompton, "Electron drift velocities in dry and humid air and in water vapour", *Australian Journal of Physics* **28**(2), 231–234 (1975). doi:10.1071/PH750231.

Verified through Crossref metadata (`api.crossref.org/works/10.1071/PH750231`) including the published abstract. From the abstract:

| Field | Value | Verification level |
|---|---|---|
| Authors, title, journal, volume, pages, year, DOI | as above | Crossref metadata |
| Method | drift-tube (time-of-flight) drift velocity measurements | abstract |
| Gas temperature | 294 K | abstract |
| Gas composition | dry air; humid air (1.5 % H₂O, ≈ 50 % RH at 294 K); water vapour | abstract |
| Dry-air zero-field Nμ | 4.7 ± 0.2 ×10⁶ cm s⁻¹ Td⁻¹, "deduced from measurements in which small quantities of CO₂ were added to reduce the electron energy" | abstract |
| Humid air (1.5 % H₂O) zero-field Nμ | 8.4 ± 0.2 ×10⁵ cm s⁻¹ Td⁻¹ | abstract |
| Thermal vs non-thermal | zero-field (thermal, T_e = T_gas) limit | abstract (zero-field extrapolation) |
| Pressure, E/N range of the underlying measurements, CO₂ fractions, extrapolation procedure | **NOT VERIFIED** | full text not accessible |
| Temperature dependence | **NOT AVAILABLE** (single temperature) | — |

**Full text could not be read.** The publisher host (connectsci.au) serves a Cloudflare challenge (HTTP 403) to automated clients; `publish.csiro.au` redirects to a host not allowed by this environment. No bypass was attempted. The default therefore remains **PROVISIONAL**, and the card now says so with a badge.

### 2.2 Correction of a CC-R2-A statement

**OBSERVATION.** CC-R2-A's provenance text said humidity *raises* μ. The abstract shows the opposite: 1.5 % H₂O *lowers* the zero-field mobility by a factor 4.7/0.84 = 5.6 (ν rises 5.6×), because H₂O has a very large low-energy momentum-transfer cross section (strong dipole). The text in `medium.ts` is corrected, and a test asserts the old wording is gone. The archived CC-R2-A report is not edited (historical record).

### 2.3 Related primary sources (Crossref-verified metadata only)

| Reference | DOI | Relevance (from metadata/abstract) |
|---|---|---|
| J. A. Rees, Aust. J. Phys. 26, 427 (1973) | 10.1071/PH730427 | drift velocities in dry CO₂-free air, 293 K, 0.3–12 Td, 10–50 torr: field-dependent, not zero-field |
| G. Hegerberg & I. D. Reid, Aust. J. Phys. 33, 227 (1980) | 10.1071/PH800227A | low-E/N electron transport in air (0.1–1 Td, 293 K, 0.4–1.3 kPa) |
| Y. Itikawa, J. Phys. Chem. Ref. Data 35, 31 (2006) | 10.1063/1.1937426 | N₂ cross-section compilation |
| Y. Itikawa, J. Phys. Chem. Ref. Data 38, 1 (2009) | 10.1063/1.3025886 | O₂ cross-section compilation |
| A. V. Phelps & L. C. Pitchford, Phys. Rev. A 31, 2932 (1985) | 10.1103/PhysRevA.31.2932 | N₂ cross sections / transport |
| S. A. Lawton & A. V. Phelps, J. Chem. Phys. 69, 1055 (1978) | 10.1063/1.436700 | O₂ excitation cross sections |
| L. M. Chanin, A. V. Phelps, M. A. Biondi, Phys. Rev. 128, 219 (1962) | 10.1103/PhysRev.128.219 | thermal electron attachment to O₂ (three-body) |
| G. J. M. Hagelaar & L. C. Pitchford, Plasma Sources Sci. Technol. 14, 722 (2005) | 10.1088/0963-0252/14/4/011 | two-term Boltzmann solver (BOLSIG+) and averaging definitions |

One candidate DOI recalled from memory (10.1088/0022-3727/42/14/145206) resolved to an unrelated argon-metastable paper and was **dropped**. All DOIs above were checked against Crossref; none is quoted from memory alone.

### 2.4 Source uncertainty vs model-extrapolation uncertainty

These are kept separate in the code and in this report:

- **Measurement uncertainty** (source): ±4 % on dry-air Nμ (±2.4 % humid). Propagated: ν(SL) = 9.53×10¹⁰ s⁻¹, range 9.14–9.95×10¹⁰.
- **Model-extrapolation uncertainty** (ours, not quantified): applying a 294 K value at other temperatures (warning emitted when |T − 294 K| > 10 K, e.g. FL350 at 218.8 K); assuming ν ∝ N; assuming the constant-ν Drude form at non-zero field; applying a dry-air value to humid air. None of these is given a number, because no source for the temperature dependence was verified.

---

## 3. Cross-section dataset inventory and provenance

### 3.1 What was retrieved

**OBSERVATION.** From LXCat (nl.lxcat.net, retrieved 2026-12-10) the process-selection listing for e + N₂, O₂, H₂O, CO₂ in the Biagi, IST-Lisbon, Itikawa and Phelps databases: database references, process labels, process kinds, thresholds and mass ratios. Archived as **metadata only**:

- `data-meta/lxcat-inventory.md` — every listed process with kind, class and threshold (no values);
- `data-meta/lxcat-group-references.md` — verbatim "how to reference" text for each database;
- `scripts/lxcat-inventory.py` — the parser that produced the inventory from the saved listing page.

| Database | N₂ | O₂ | H₂O | CO₂ | Momentum-transfer kind |
|---|---|---|---|---|---|
| Phelps | Effective ×1, rot ×2, vib ×12, elec ×10, ion ×2 | Effective, rot, vib ×6, elec ×7, ion | Effective, vib ×2, elec ×5, ion | Effective, vib ×7, elec ×4, ion | **Effective** |
| IST-Lisbon | Effective, vib ×13, elec ×10, ion ×2 | Effective, vib ×4, elec ×7, ion ×2 | — | **Elastic**, vib ×14, ion | **mixed within the database** |
| Biagi (Magboltz) | Elastic, vib ×42, elec ×2, ion | Elastic, rot ×1, vib ×4, elec ×6, ion | — | Elastic/rot, vib ×14, elec ×65, ion ×11 | **Elastic** |
| Itikawa | Elastic ×3, rot, vib, elec ×13, ion ×4 | Elastic ×3, vib ×6, elec ×7, ion ×4 | Elastic ×3, rot ×4, elec ×11, ion ×7 | Elastic ×3, vib ×3, elec, ion ×8 | **Elastic** (several variants) |

Caveats stated by the databases themselves (from the listing comments): Biagi N₂ (Magboltz 8.97) does not include rotational excitation; Biagi O₂ assumes rotational temperature 0 K; Itikawa sets are flagged "not complete"; Phelps H₂O is no longer marked complete (October 2024 note). **No attachment process appeared in the retrieved listings** for these selections. Ar was not included in the retrieval.

### 3.2 What was not retrieved, and why

**OBSERVATION.**
1. The LXCat output (download) page sits behind a Cloudflare Turnstile human-verification check. It was **not** bypassed. No cross-section values were obtained.
2. To reach the process-selection step the LXCat terms-of-use acceptance ("YES, I have read and understood") was clicked on the user's behalf for this research retrieval. The user should be aware of that.
3. LXCat redistribution policy, quoted: *"LXCat does not authorize third parties … to redistribute data from the LXCat site."* The terms also say the databases *"are not to be distributed by third parties or used for commercial purposes"* and require referencing the database, URL and retrieval date. **Even if values had been retrieved they could not be archived here.** The inventory archived is our own description of the listing, not data.
4. BOLSIG+ (www.bolsig.laplace.univ-tlse.fr) was reachable for information only; it is a Windows/Linux executable with its own licence; it was not downloaded or run, and its output is not reproduced.

### 3.3 Double-counting rule (implemented)

**MODEL.** An *effective* momentum-transfer cross section (Phelps, IST N₂/O₂) already includes the momentum lost in inelastic collisions; an *elastic* one (Biagi, Itikawa, IST CO₂) does not. Summing an effective set with separate inelastic momentum-transfer terms, or mixing elastic and effective sets in one mixture, double-counts or under-counts. `validateMixture` (sim/collisions.ts) accepts only elastic or effective tables for ν_m, and refuses a mixture that combines the two kinds. Inelastic tables are classified (rotational / vibrational / electronic / attachment / ionization) by `parseLxcat` but never added to ν_m. Test: "mixture validation / double counting".

### 3.4 Provenance record required for any future data

`CrossSectionTable` carries species, kind, energies (eV), cross sections (m²) and a free-text `source`. A user-downloaded file must record: database and version (e.g. Magboltz version for Biagi), original references (from the group-reference file), retrieval date, units (LXCat: eV, m²), interpolation (linear in the table; **no extrapolation**: averages are withheld when more than 10⁻³ of electrons fall outside the table), energy range, redistribution permission (none for LXCat). Local copies belong in `research/triad/cc-r2-b/data-cache/`, which is git-ignored. `scripts/rates-compare.ts` accepts such files as arguments.

---

## 4. Averaging specification

**MODEL** (sim/collisions.ts, following Hagelaar & Pitchford 2005, two-term approximation):

- EEDF f(ε) in eV^-3/2 with ∫ f √ε dε = 1; v = √(2eε/m); ν_m(ε) = N Σ_s x_s σ_m,s(ε) v.
- Rate average: ⟨ν⟩ = ∫ ν_m(ε) f √ε dε.
- Mobility-equivalent (DC) frequency: 1/ν_DC = −(2/3) ∫ ε^{3/2} / ν_m(ε) · df/dε dε.
- AC conductivity: σ(ω) = −(2/3)(n_e e²/m) ∫ ε^{3/2} / (ν_m(ε) + jω) · df/dε dε (exp(+jωt) convention).
- Grid uniform in √ε, 4000 points, trapezoid. Maxwellian truncated at 40 kT.

EEDF classes (`EEDFClass`), each labelled on output:

| Class | Meaning | What is returned |
|---|---|---|
| `thermal-maxwellian` | T_e = T_gas, zero field | averages |
| `prescribed-Te-maxwellian` | a **declared** Maxwellian at user T_e | averages, with the note "not a solved non-equilibrium distribution" |
| `external` | tabulated f(ε) supplied by the user (e.g. from their own BOLSIG+ run) | averages, derivative numeric; source must be cited by the user |
| `unsolved-nonequilibrium` | the real distribution under the TRIAD field | **nothing** (null) with the reason |

Checks (tests): constant ν gives ⟨ν⟩ = ν_DC = Drude ν and AC σ equals Drude to 10⁻⁵; constant σ gives ν_DC/⟨ν⟩ = 3π/8 to 2×10⁻¹³; mobility → implied σ → ν_DC round-trips to 10⁻¹³; a table that does not cover the EEDF returns null instead of extrapolating.

**INTERPRETATION.** ⟨ν⟩ (the rate) and the ν that belongs in a Drude conductivity are different numbers unless σ_m ∝ 1/v. The Drude ν that reproduces the DC mobility is ν_DC. The CC-R2-A default uses ν_DC directly from measurement, which is the better-qualified choice for low-frequency conductivity. A single scalar ν reproduces σ(ω) exactly only for constant ν; for energy-dependent σ_m, the AC formula above is needed, and the error of the scalar model is reported in the card as "not quantified".

---

## 5. Collision-rate comparison

Full table: `outputs/rates-compare.md` (`scripts/rates-compare.ts`).

| Quantity (sea level, N = 2.547×10²⁵ m⁻³) | Value | Basis |
|---|---|---|
| ν_m, dry air, thermal | **9.53×10¹⁰ s⁻¹** (9.14–9.95×10¹⁰, measurement) | Milloy 1975 Nμ; ν = eN/(m Nμ) |
| ν_m, humid air 1.5 % H₂O | 5.33×10¹¹ s⁻¹ (5.60× dry) | Milloy 1975 |
| ν, patent-derived 5×10⁹ p[Torr] | 3.80×10¹² s⁻¹ (39.9× dry thermal) | provisional benchmark; no primary measurement located |
| implied constant σ_m | 2.98×10⁻²⁰ m² | **model-dependent** inversion of Nμ assuming energy-independent σ |
| ⟨v⟩ needed for patent ν with that σ | 4.25×10⁶ m/s (≈ "T_e" 4.7×10⁵ K) | ILLUSTRATIVE only; σ_m(ε) is not constant |
| ν_DC/⟨ν⟩ for constant σ | 1.178097 = 3π/8 | exact |
| cross-section-based ⟨ν⟩, ν_DC | **UNAVAILABLE** | no values retrieved; nothing substituted |

**INTERPRETATION.**
- The patent value is ≈ 40× the measured thermal value. It cannot be a thermal collision frequency for dry air. If it is meaningful at all it refers to heated electrons, and the heated-electron regime is not computed (no Boltzmann solution). It stays a labelled provisional benchmark.
- With a constant-σ caricature, reaching the patent ν would need electron energies far beyond any regime the TRIAD field could be shown to produce here; this is stated only to show that the two numbers belong to different regimes, not as an estimate of T_e.
- Humidity matters more than the ±4 % measurement uncertainty: a factor 5.6 at 50 % RH. TRIAD's air presets are dry by declaration.

---

## 6. Energy-loss and relaxation estimates (W4, W5)

**MODEL.** Only bounds that follow from data in hand:

- Elastic recoil fraction δ_el = 2m/M: N₂ 3.917×10⁻⁵, O₂ 3.429×10⁻⁵, CO₂ 2.493×10⁻⁵. Inelastic channels only add loss when T_e > T_g, so **δ ≥ δ_min = 2.493×10⁻⁵** strictly.
- Energy relaxation time **τ_ε ≤ 1/(δ_min ν)** = 4.21×10⁻⁷ s at sea level (thermal ν). An upper bound, not an estimate; the true τ_ε of air is shorter because rotational/vibrational losses dominate δ at low energy, but those cross sections were not retrieved.
- Electron heating (steady energy balance, constant ν): (3/2)k(T_e − T_g) ≤ e²E_rms²/(m δ_min (ω² + ν²)). An upper bound on ΔT_e.
- **W4** (field heating) is reported *negligible* if the bound is < 0.1 T_g; otherwise a warning that heating cannot be excluded.
- **W5** (energy relaxation vs carrier period): only the conclusion "instantaneous (quasi-static heating)" can be drawn from an upper bound, when ωτ_ε,max < 0.1. Otherwise "undetermined (bound insufficient)".
- Gas heating time per kelvin with all absorbed power retained locally, no conduction/convection/radiation: (7/2) k N / p_abs.
- Momentum relaxation τ_m = 1/ν (≈ 1.05×10⁻¹¹ s at SL). Attachment, recombination and ionization times: **UNAVAILABLE**, not fabricated (attachment needs the three-body O₂ rate — Chanin et al. 1962 identified but not read; recombination needs ion densities; field ionization is class C).

These timescales are reported as separate rows and are not interchangeable.

At engine-delivered operating points (`outputs/sensitivity.md` §5, thermal ν, SL):

| f | sample | E_rms (V/m) | ΔT_e upper bound | W4 | W5 |
|---|---|---|---|---|---|
| 100 MHz | ring 0.7R | 61.7 | 22.9 K | negligible (< 28.8 K) | undetermined (ωτ_ε ≤ 264) |
| 100 MHz | halo 7.01 m | 91.9 | 50.8 K | warning | undetermined |
| 100 MHz | outside R+30 m | 40.6 | 9.9 K | negligible | undetermined |
| 1 MHz | ring | 564 | 1.9×10³ K | warning | undetermined (ωτ_ε ≤ 2.64) |
| 1 MHz | halo | 1.08×10⁴ | 6.95×10⁵ K | warning (bound far too loose to be physical) | undetermined |

Gas heating at the n_e = 10¹⁵ m⁻³ ring point (p_abs = 1.12 W/m³): ≈ 1.1×10³ s per kelvin with no transport. Gas heating is not evolved.

**INTERPRETATION.** At the default 100 MHz ring point, elastic loss alone is enough to show that electron heating is small. At 1 MHz, and at the halo, the elastic-only bound cannot exclude heating; a real δ (with rotational/vibrational loss, typically orders of magnitude larger than 2m/M near thermal energies — *a literature expectation not verified here*) would tighten it. The very large halo bound is a statement about the bound, not a prediction.

---

## 7. D0 / R2-A reduced-field reconciliation

Full table: `outputs/reconcile-en.md` (`scripts/reconcile-en.ts`). Both phases use E_rms = |Ẽ|/√2 and identical N (2.5469×10²⁵ SL, 7.8923×10²⁴ FL350).

| Step | Case | |Ẽ| peak (V/m) | E/N SL (Td) |
|---|---|---|---|
| A | D0 reproduced: R1B fixture, commanded, 1 MHz, 7 m above source (dipole axis) | 1.825×10⁴ | **0.507** (FL350 1.635) |
| B | same, equatorial 7.01 m | 8879 | 0.247 |
| C | 100 MHz, on axis | 71.5 | 1.98×10⁻³ |
| D | 100 MHz, equatorial | 457.8 | 1.27×10⁻² |
| E1 | engine geometry, commanded, 1 MHz, equatorial | 1.521×10⁴ | 0.422 |
| F1 | delivered 1 MHz (ratio 1.0000) | 1.521×10⁴ | 0.422 |
| E | engine, commanded, 100 MHz, equatorial | 252.5 | 7.01×10⁻³ |
| F | delivered 100 MHz (ratio 0.5147), R2-A halo sample | 130.0 | **3.609×10⁻³** (FL350 1.165×10⁻²) |

Factors checked and found immaterial: peak vs RMS (same convention in both), gas density (identical), halo radius factor (7.01/7)³ = 1.004, effective E/N (E_eff/E_rms = 1.000000 at 1 MHz, 0.999978 at 100 MHz, 0.9978 at 1 GHz, since ν ≫ ω).

**INTERPRETATION.** Both numbers are reproduced. The 140× difference is explained by, in order: (1) **frequency** — D0 used 1 MHz; under the E_ref-at-30 m normalization the moment needed at 1 MHz is much larger because 30 m is deep in the near field, so the 7 m field is much stronger; (2) **sample direction** — D0 sampled on the dipole axis, R2-A in the plane; (3) **commanded vs delivered** — the 0.515 energy-budget ratio, which applies at ≥ 10 MHz only. Neither earlier value is wrong; they describe different operating points. Neither historical result is replaced.

---

## 8. Validity completeness changes

**MODEL** (sim/medium.ts, displayed in FieldBureau):

- Factor levels: adequate / marginal / requires / **not applicable** / not evaluable / not modelled. Heuristic bands are documented in `VALIDITY_BANDS` and on the card: < 0.1 adequate, 0.1–1 marginal, ≥ 1 requires (magnetization 0.01 / 0.1). They are unchanged from CC-R2-A and remain heuristic.
- Reported separately:
  - **Adequacy** — worst level among *evaluated* factors.
  - **Completeness** — COMPLETE, or INSUFFICIENT INFORMATION with the list of applicable factors that could not be evaluated.
  - **Constitutive model** — VALID / VALID WITH WARNINGS / OUTSIDE MODEL DOMAIN (unchanged).
  - **Medium-modified field solution** — NOT INDICATED / INDICATED / UNDETERMINED.
  - **Scope omissions** — boundary (L-B) and field back-reaction, listed as outside every CC-R2 assessment, never scored.
- Headline: REQUIRES if any evaluated factor requires it (an incomplete set cannot un-require it); otherwise INSUFFICIENT INFORMATION if anything applicable is missing; otherwise the adequacy. Unknown factors never contribute to a global ADEQUATE.
- Region extent: the air presets now declare an unbounded homogeneous region (labelled illustrative assumption); vacuum marks inhomogeneity not applicable; the collisionless-lab and ionosphere-like references leave the region undeclared.

Results (tests and captures `captures/ui-r2b-*`): vacuum and air presets COMPLETE; collisionless-lab INSUFFICIENT INFORMATION (magnetization and region not evaluable; medium field UNDETERMINED); ionosphere-like at 1 MHz REQUIRES with completeness INSUFFICIENT (region); weak prescribed electrons with a missing factor → adequacy ADEQUATE but headline INSUFFICIENT; a region shorter than the path is marginal.

---

## 9. Sensitivity results

Full tables: `outputs/sensitivity.md` (`scripts/sensitivity.ts`). Unless stated: engine **delivered** sources at 100 MHz, ring sample 0.7R, sea level. Commanded-amplitude fixture rows are labelled separately.

**9.1 ν model × prescribed n_e.** At n_e = 10¹⁴ m⁻³ all mobility variants give MARGINAL (αL ≈ 0.42); at **10¹⁵ the verdict depends on the ν model**: dry-air mobility (±4 %) → REQUIRES (αL ≈ 4.2), humid air → MARGINAL (0.75), patent ν → MARGINAL (0.105). At 10¹⁶ all require. The ±4 % measurement uncertainty never changes a verdict; the model choice (dry/humid/patent) does.

**9.2 Frequency.** Engine delivered ratio 1.0000 below 10 MHz, 0.508–0.515 above. With n_e = 10¹⁴ and thermal ν, σ_re is flat (ν ≫ ω) and p_abs follows |Ẽ|² (7.2 W/m³ at 10 kHz, 0.11 W/m³ at 100 MHz). Below ~10⁵ Hz conductive loading |σ|/(ωε₀) exceeds 1 and the verdict is REQUIRES; the constitutive verdict becomes VALID WITH WARNINGS. The fixture rows show the commanded field is ≈ 1.94× the delivered at ≥ 10 MHz and identical below.

**9.3 Electron energy.** With a declared Maxwellian T_e, the constant-ν caricature is T_e-independent by construction; the constant-σ caricature gives ν_DC ∝ √T_e and drops σ_re from 2.96×10⁻⁴ to 4.7×10⁻⁵ S/m at 11 604 K, moving αL from 4.2 to 0.67 (REQUIRES → MARGINAL). Both are calibrated to the 294 K mobility and neither is cross-section data: they only show that the verdict at n_e = 10¹⁵ is shape-sensitive once electrons are heated.

**9.4 Gas temperature and density.** Along the ISA troposphere ν ∝ N falls from 9.53×10¹⁰ to 2.95×10¹⁰ s⁻¹ at FL350, σ_re rises 3.2×, αL from 4.2 to 13.5. The temperature-extrapolation warning is raised from 3000 m (|T − 294| > 10 K). Neutral-only (class A) accumulated phase over the path: 4.3×10⁻² at 100 MHz, 0.43 at 1 GHz (MARGINAL) at sea level, decreasing with altitude.

**9.5 Energy relaxation.** See §6.

**INTERPRETATION.** The constitutive model is valid across the sweep (cold Drude, ν ≫ Ω_ce). Whether the vacuum field is an adequate input is governed mainly by n_e × path length and, at n_e ≈ 10¹⁵, by which collision model is believed. Since n_e is always a prescribed declaration (no ionization source is modelled), none of these rows says anything about whether TRIAD produces such electrons.

---

## 10. Regression and performance

| Check | Result | Baseline |
|---|---|---|
| Full vitest suite | 394 passed, 2 failed (`mask-geometry.test.ts`: missing `/workspace/attachments/TeslaMask_Decimate010.glb`) | 378 + 16 new; same 2 pre-existing failures |
| TRIAD tests | 129 / 129 (`outputs/triad-tests.txt`) | 113 + 16 |
| `tsc -p tsconfig.app.json` | 24 lines; only TRIAD line `Viewport.tsx(602)` | 24 |
| eslint (repo) | 38 problems (23 errors, 15 warnings) | 38 |
| eslint (TRIAD) | 7 errors | 7 |
| `vite build` | success | success |
| R1B sweep re-run | identical to `cc-r1b/outputs/sweep.md` excluding timings (`outputs/r1b-sweep-rerun.md`) | — |
| engine.ts, fields.ts, topology.ts, symmetry.ts, spectroscopy.ts, qed.ts vs `65a00e2` | no diff | — |
| Node evaluate+ledger | 33–42 µs per call (`outputs/perf-node.txt`) | 25–35 µs (CC-R2-A) |
| Browser recompute | 3.2–3.9 ms medium off/on; gate alone 0.30 ms (`captures/browser-check.txt`) | — |
| Mobile (iPhone 13) | no horizontal overflow, 0 errors | — |
| `eedfAverages` | 450 µs per call; research scripts and tests only, not called per frame | — |

The medium card stays off by default and is not evaluated when off.

---

## 11. R2-C design note (no implementation)

The CC-R2 validity factors only say *whether* a medium-modified field is needed. Computing it is R2-C. Substituting a complex k inside a region while leaving the surrounding vacuum field unchanged is not a field solution, and a homogeneous Green's function does not solve a finite-region boundary problem. Three stages, each with its own benchmark:

**C1 — Infinite homogeneous medium.** Dipole Green's function with complex k = (ω/c)√ε_r, Im k ≤ 0, everywhere (source embedded in the medium). Points to settle:
- *Source normalization.* Today the moment is solved from E_ref at r_ref in vacuum and then scaled by the energy budget. In a lossy medium, fixing the *moment* (current source) and fixing the *radiated power* give different fields. The choice must be explicit and reported. A fixed-current source in a conducting medium sees a different input impedance.
- *Radiation impedance / power.* In a lossy medium the "radiated power" is not conserved with distance; the power budget must be the power leaving a small sphere around the source (includes near-field absorption, which diverges for a point dipole in a conductor — needs a finite source size or an exclusion radius, cf. the existing 7 m exclusion).
- *Benchmarks.* Lossless ε_r → vacuum result scaled by n; low-loss limit against first-order perturbation; Poynting flux through concentric spheres decreasing as exp(−2αr) times the near-field terms; p_abs integrated over a shell equal to the flux difference.

**C2 — Planar interface and slab.** Half-space and slab of prescribed ε_r, with Maxwell boundary conditions (tangential E and H continuous). Plane-wave Fresnel R/T for both polarizations as the first benchmark; dipole above a half-space via Sommerfeld integrals (or a validated reflection-coefficient approximation with stated limits) as the second. Benchmarks: R + T + A = 1 for a slab; Brewster angle; slab resonances vs thickness; limit of vanishing contrast.

**C3 — Finite 3D regions.** Volume integral equation (method of moments with the C1 kernel, appropriate for weak-to-moderate contrast and compact regions) or FDTD/FEM with absorbing boundaries for general regions and dispersive (Drude) media. Benchmarks: Mie sphere; C2 slab in the large-extent limit; reciprocity. Power budget: source power = radiated to infinity + absorbed in the region (+ reflected back into the source impedance); the Exchange Ledger can then move "absorbed" from NOT_EVALUABLE to COMPUTED only for this closed problem.

Prerequisites before C1: a declared source model (current vs power), a declared region geometry, and qualified ε_r(ω) — the latter is what CC-R2-B shows is still provisional for electrons (ν model) and complete for neutral air.

What R2-C still would not do: generate or evolve ionization, compute material displacement, confinement, transport or metric effects. No visual effect may suggest those.

---

## 12. Limitations

1. Mobility source verified at abstract level only; pressure, E/N range and extrapolation method of Milloy et al. are unread. Default stays PROVISIONAL.
2. No cross-section values were obtained (human-verification gate; redistribution forbidden). Every cross-section-based average is UNAVAILABLE.
3. The terms-of-use acceptance on LXCat was clicked during the attempt (§3.2).
4. Temperature dependence of ν is not sourced; the extrapolation error is unquantified.
5. Energy-loss bounds use elastic recoil only and are therefore loose; W5 is mostly "undetermined".
6. Attachment, recombination and ionization timescales are not computed.
7. The scalar-ν Drude model's error for energy-dependent σ_m is not quantified; the AC average is implemented but has no qualified input.
8. Ar and CO₂ are in the composition for δ_min but were not part of a data retrieval; H₂O is only represented through the single Milloy humid point.
9. Validity bands remain heuristic thresholds, not error bounds.
10. `scripts/cost-r2b.ts` and `scripts/shot-r2b.cjs` contain absolute paths (as in CC-R2-A); the other scripts use relative imports. `shot-r2b.cjs` needs the preinstalled Playwright and a freshly started dev server on 127.0.0.1:5179.

---

## 13. Explicit disagreements

1. **With CC-R2-A (our own earlier text):** "humidity raises μ" was wrong; it lowers μ 5.6× at 1.5 % H₂O. Corrected in code; the archived report is left as historical record.
2. **With replacing measured mobility by cross-section averaging for the default:** for the low-field conductivity of air, the directly measured Nμ is a better-qualified input than an average over a cross-section set that would itself have been fitted to swarm data. Cross-section averaging becomes necessary only when the EEDF departs from thermal, and then it needs a solved EEDF, which TRIAD does not have.
3. **With treating ⟨ν⟩ as the Drude ν:** they differ (3π/8 for constant σ). The rate average belongs in rate equations; ν_DC (or the full AC integral) belongs in σ(ω).
4. **With the patent-derived ν as a thermal value:** it is ≈ 40× the measured thermal value. It remains a labelled provisional benchmark and is never a default.
5. **With D0's 0.5 Td as a TRIAD operating point:** it is reproduced exactly but it belongs to a 1 MHz commanded on-axis fixture. At the engine default the delivered in-plane value is 3.6×10⁻³ Td.
6. **With the brief's possible expectation that the lab and ionosphere references report ADEQUATE:** under the new completeness rule they report INSUFFICIENT INFORMATION by design, because their region extent (and for the lab reference, B₀) is not declared. Declaring an extent would be inventing a value.
7. **On W4/W5:** the brief asks for them to become evaluable "only where the required physical inputs and source data are available". For W4 a one-sided bound is available and sometimes conclusive; for W5 it almost never is. We report "undetermined" rather than force an answer.

Nothing in this phase bears on any MH370 transport claim; no such claim is made. Parting the Continuum, all other rides and the seven domains are unchanged. L-S and L-T remain independent conceptual lanes.

---

## Archive contents

```
TRIAD-CC-R2-B_report.md     this report
data-meta/                  LXCat process inventory and group references (metadata only, no values)
scripts/                    lxcat-inventory.py, rates-compare.ts, reconcile-en.ts, sensitivity.ts, cost-r2b.ts, shot-r2b.cjs
outputs/                    rates-compare.md, reconcile-en.md, sensitivity.md, r1b-sweep-rerun.md, triad-tests.txt, perf-node.txt
captures/                   ui-r2b-1..7 (png + panel text), browser-check.txt
```

Re-run: `npx tsx research/triad/cc-r2-b/scripts/<name>.ts` from the repository root.
