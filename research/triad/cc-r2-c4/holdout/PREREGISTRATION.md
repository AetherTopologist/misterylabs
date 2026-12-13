# CC-R2-C4 holdout benchmark matrix — pre-registration

**Committed before any holdout case is run.** The git commit that adds this file precedes the commits that add the
holdout script and its outputs; the order can be checked with `git log`. No case below was used in CC-R2-C3 to choose
the C3-B tolerance or qualified domain.

C3 disclosure preserved: the C3-B tolerance (Q_ext within 2 % for |m| ≤ 1.6, |m|kd ≤ 0.5) was chosen after a
4-case trial run. This holdout tests that choice on fresh cases. **The qualified domain is not expanded in this
checkpoint, whatever the outcome.**

## Cases previously used (excluded)

Spheres (m, x): (1.5, 0.1), (1.5 − 0.1j, 1), (1.33, 1), (1.33, 2), (2 − 0.5j, 0.5). Spheroid 1:1:3, ε = 2.25 − 0.5j.
Electrostatic sphere ε = 4 (unit test). Matched-volume shapes at ε = 2.25 − 0.25j.

## Sphere matrix (reference: Mie, `mie.ts`, itself qualified against miepython in C3-A)

| id | m | x | in declared domain at 16/24 cells? |
|---|---|---|---|
| H1 | 1.2 | 1.5 | yes |
| H2 | 1.45 − 0.05j | 0.8 | yes |
| H3 | 1.6 − 0.3j | 1.2 | yes (|m| = 1.63 marginally above 1.6 → **out**; kept as a boundary probe) |
| H4 | 1.1 − 0.02j | 3.0 | yes at 24 (|m|kd = 0.275) |
| H5 | 1.55 | 2.5 | yes at 24 (|m|kd = 0.32), 16 (0.48) |
| H6 | 1.3 − 0.15j | 0.3 | yes |

Factors, each varied one at a time about the base (16 and 24 cells across, sphere centred on the lattice
convention of C3, incidence +z, x-polarized):

- resolution: 12, 16, 24 cells across;
- placement: lattice offset (0,0,0), (0.5,0,0) d, (0.27,0.41,0.13) d;
- grid orientation (equivalently: incidence direction relative to the lattice): +z; (1,1,0)/√2; (1,2,2)/3;
- polarization: x, y, circular (x + jy)/√2.

## Spheroid matrix (reference: Rayleigh spheroid with analytic depolarization factors; k0 small, k·c ≤ 0.05)

| id | semi-axes (a, a, c) | ε | polarizations |
|---|---|---|---|
| S1 | 1 : 1 : 2 (prolate) | 2.0 − 0.3j | ∥ and ⊥ axis |
| S2 | 2 : 2 : 1 (oblate) | 2.0 − 0.3j | ∥ and ⊥ axis |
| S3 | 1 : 1 : 5 (prolate) | 2.0 − 0.3j | ∥ and ⊥ axis |
| S4 | 1 : 1 : 2, axis tilted 35° from the lattice z axis | 2.0 − 0.3j | E along the body axis |

Resolution: long axis 16, 24, 32 cells.

## Acceptance criteria (declared now)

| Quantity | Criterion | Scope |
|---|---|---|
| Q_ext vs Mie | \|Δ\| ≤ 2 % | every in-domain sphere variant at ≥ 16 cells |
| Q_abs vs Mie | \|Δ\| ≤ 3 % where Q_abs/Q_ext ≥ 0.05 | as above |
| Q_sca (far field) vs Mie | \|Δ\| ≤ 3 % | as above |
| Invariance | spread of Q_ext over placement / orientation / polarization ≤ 1 % | per case and resolution |
| Local interior field | RMS over cells of \|E − E_Mie\| / \|E_inc\| ≤ 10 % → "local field qualified in the RMS sense" | in-domain spheres |
| Worst cell | reported, **not** qualified | all |
| Near field outside | pointwise \|ΔE\|/\|E_Mie\| ≤ 3 % at r = 1.5a and 2a (26 directions) | in-domain spheres |
| Spheroid C_ext | \|Δ\| ≤ 3 % when ≥ 8 cells span the thinnest axis; otherwise report only | S1–S4 |

**Global vs local:** a passing Q_ext does not qualify local fields. The local criterion is judged separately.

**Decision rules.**

1. Any in-domain failure is reported as a FAIL for that case, with the failing factor named. The C3-B global claim
   is then restated with the failing condition excluded. The domain is not widened if everything passes.
2. Alternative polarizability (LDR, Draine & Goodman 1993) is compared on the same matrix. It is called a
   *consistent* improvement only if it reduces |ΔQ_ext| in ≥ 80 % of variants AND does not increase the
   largest |ΔQ_ext| or the interior RMS error. Otherwise it is "improves selected cases".
3. The CM + radiation-reaction implementation is kept as the baseline and stays the default unless rule 2 holds.
