# CC-R2-C4 post-hoc subset |m|kd ≤ 0.3 (NOT holdout-validated)

The pre-registered C4 holdout FAILED (see holdout.md §6). After seeing those results the Bureau's qualified label was narrowed from |m|kd ≤ 0.5 to |m|kd ≤ 0.3. This file reports how the already-run holdout rows behave inside that narrower label. Because the threshold was chosen with knowledge of these rows, this is a description, not a validation.

Rows: 49 CM-RR sphere variants, n ≥ 16 (groups: H1 n16, H1 n24, H2 n16, H2 n24, H4 n24, H6 n16, H6 n24).

| quantity | max over subset | pre-registered criterion | met within subset? |
|---|---|---|---|
| abs ΔQ_ext | 0.94 % | 2 % | yes |
| abs ΔQ_sca | 0.94 % | 3 % | yes |
| interior RMS local field | 4.50 % | 10 % | yes |
| near field pointwise (1.5a, 2a) | 6.94 % | 3 % | no |
| worst cell (surface) | 43.23 % | not a criterion | — |

Consequence for the UI: inside the label, cross sections and interior RMS are reported as qualified for |m| ≤ 1.6, |m|kd ≤ 0.3, ≥ 16 cells; near fields and individual surface cells are explicitly NOT qualified. A fresh holdout is required (recommended next checkpoint).
