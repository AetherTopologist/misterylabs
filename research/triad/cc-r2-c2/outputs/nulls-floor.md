# CC-R2-C2 null classification with the cancellation floor

Floor = max(absFloor = 0, 0.000001 × max |B̃| on the 9³ search grid). Same fixtures, box and search as cc-r2-c1/outputs/compare.md §5 (t = 2.000 s).

| fixture | medium | kind | floor (T) | hits | CC-R1A verified | below floor | interference (C2) | smallest denominator / floor |
|---|---|---|---|---|---|---|---|---|
| engine | Vacuum | amplitude | 6.48e-13 | 1 | 1 | 0 | 1 | 3.36e+5 |
| engine | Vacuum | instantaneous | 6.48e-13 | 13 | 12 | 0 | 13 | 2.10e+5 |
| engine | Neutral dry air (SL) | amplitude | 6.50e-13 | 1 | 1 | 0 | 1 | 3.35e+5 |
| engine | Neutral dry air (SL) | instantaneous | 6.50e-13 | 13 | 13 | 0 | 13 | 1.56e+5 |
| engine | Lossless dielectric ε_r = 4 | amplitude | 1.26e-12 | 2 | 0 | 0 | 0 | 2.46e+5 |
| engine | Lossless dielectric ε_r = 4 | instantaneous | 1.26e-12 | 11 | 10 | 0 | 11 | 1.85e+5 |
| engine | Absorbing ε_r = 2.25 − 0.25j | amplitude | 2.65e-13 | 3 | 3 | 1 | 1 | 4.56e-1 |
| engine | Absorbing ε_r = 2.25 − 0.25j | instantaneous | 2.65e-13 | 14 | 14 | 0 | 14 | 9.28e+1 |
| engine | Dry-air Drude, n_e = 1.0e+15 m⁻³ | amplitude | 4.26e-13 | 6 | 6 | 0 | 5 | 7.68e+3 |
| engine | Dry-air Drude, n_e = 1.0e+15 m⁻³ | instantaneous | 4.26e-13 | 17 | 17 | 0 | 17 | 1.03e+4 |
| engine | Humid-air Drude, n_e = 1.0e+15 m⁻³ | amplitude | 6.00e-13 | 3 | 2 | 0 | 3 | 1.23e+5 |
| engine | Humid-air Drude, n_e = 1.0e+15 m⁻³ | instantaneous | 6.00e-13 | 13 | 12 | 0 | 13 | 1.10e+5 |
| asymmetric (+40°) | Vacuum | amplitude | 6.66e-13 | 2 | 0 | 0 | 0 | 1.73e+5 |
| asymmetric (+40°) | Vacuum | instantaneous | 6.66e-13 | 18 | 18 | 0 | 18 | 1.74e+5 |
| asymmetric (+40°) | Neutral dry air (SL) | amplitude | 6.67e-13 | 2 | 0 | 0 | 0 | 1.73e+5 |
| asymmetric (+40°) | Neutral dry air (SL) | instantaneous | 6.67e-13 | 17 | 17 | 0 | 17 | 1.74e+5 |
| asymmetric (+40°) | Lossless dielectric ε_r = 4 | amplitude | 1.25e-12 | 1 | 1 | 0 | 1 | 3.06e+5 |
| asymmetric (+40°) | Lossless dielectric ε_r = 4 | instantaneous | 1.25e-12 | 10 | 10 | 0 | 10 | 1.65e+5 |
| asymmetric (+40°) | Absorbing ε_r = 2.25 − 0.25j | amplitude | 2.65e-13 | 3 | 3 | 1 | 1 | 4.56e-1 |
| asymmetric (+40°) | Absorbing ε_r = 2.25 − 0.25j | instantaneous | 2.65e-13 | 17 | 17 | 0 | 17 | 5.77e+0 |
| asymmetric (+40°) | Dry-air Drude, n_e = 1.0e+15 m⁻³ | amplitude | 4.26e-13 | 5 | 3 | 0 | 1 | 1.05e+4 |
| asymmetric (+40°) | Dry-air Drude, n_e = 1.0e+15 m⁻³ | instantaneous | 4.26e-13 | 25 | 24 | 0 | 25 | 8.25e+3 |
| asymmetric (+40°) | Humid-air Drude, n_e = 1.0e+15 m⁻³ | amplitude | 6.08e-13 | 2 | 1 | 0 | 1 | 1.09e+5 |
| asymmetric (+40°) | Humid-air Drude, n_e = 1.0e+15 m⁻³ | instantaneous | 6.08e-13 | 19 | 19 | 0 | 19 | 1.11e+5 |

Hits below the floor (2):

- engine / Absorbing ε_r = 2.25 − 0.25j / amplitude: cancellation 5.59e-3, denominator 4.56e-1 × floor, distance to nearest source 49.1 m
- asymmetric (+40°) / Absorbing ε_r = 2.25 − 0.25j / amplitude: cancellation 5.59e-3, denominator 4.56e-1 × floor, distance to nearest source 49.1 m

Interpretation: these hits were counted as interference nulls in CC-R2-C1 (cancellation < 0.02) but every source contribution there is more than 120 dB below the strongest field in the search box, deep in the attenuated region of the absorbing medium (field e-fold 5.7 m). They are now 'unresolvable', not interference. All other C1 classifications stand: every other denominator exceeds the floor by ≥ 5.8×.
