# CC-R2-C4 surface-cell study

## 1. Electrostatic sphere ε = 4 (the C3 case): exact interior field 3/(ε+2) = 0.5 E0, uniform

k0 = 1e-3 (quasi-static). Per-cell error |E_cell − 0.5 x̂|/0.5. Surface cell = any face neighbour missing. Corner class = number of missing face neighbours.

| cells across | self term | N | mean field / exact − 1 | bulk RMS | surface RMS | worst cell | worst cell's missing faces | cells with ≥ 3 missing faces |
|---|---|---|---|---|---|---|---|---|
| 8 | cm-rr | 280 | 1.57e-2 | 5.80 % | 17.67 % | 26.6 % | 3 | 72 |
| 8 | ldr | 280 | 1.57e-2 | 5.80 % | 17.67 % | 26.6 % | 3 | 72 |
| 12 | cm-rr | 912 | 1.27e-2 | 4.56 % | 17.60 % | 36.4 % | 3 | 120 |
| 12 | ldr | 912 | 1.27e-2 | 4.56 % | 17.60 % | 36.4 % | 3 | 120 |
| 16 | cm-rr | 2176 | 1.10e-2 | 3.73 % | 19.38 % | 36.3 % | 3 | 248 |
| 16 | ldr | 2176 | 1.10e-2 | 3.73 % | 19.38 % | 36.3 % | 3 | 248 |
| 24 | cm-rr | 7208 | 7.29e-3 | 2.92 % | 18.69 % | 40.8 % | 3 | 408 |
| 24 | ldr | 7208 | 7.29e-3 | 2.92 % | 18.69 % | 40.8 % | 3 | 408 |
| 32 | cm-rr | 17256 | 5.60e-3 | 2.34 % | 19.08 % | 42.4 % | 3 | 768 |
| 32 | ldr | 17256 | 5.60e-3 | 2.34 % | 19.08 % | 42.4 % | 3 | 768 |

## 2. Holdout spheres: worst cell, CM-RR vs LDR (same lattices)

LDR lowers the worst-cell error in 25/90 sphere variants.

## Reading

The worst cell is always a surface cell, usually one at a staircase corner (several missing faces). Its error does NOT fall with resolution: refining the lattice makes the staircase finer but every refinement still has corner cells whose cubic self term sees a local geometry unlike the smooth surface. The bulk error falls with resolution; the surface RMS stays roughly constant; the worst cell stays at tens of per cent. This is a property of the point-collocated cubic-cell discretization (not of the linear solver and not a bug), and it is why the C4 local-field claim is an RMS claim over the interior, with surface cells reported separately and never qualified pointwise. In section 1 the LDR and CM-RR rows are identical by construction: at k0 = 1e-3 the LDR correction terms scale as (kd)² ≈ 1e-8, so a self-term correction of the LDR kind cannot address a static staircase error.
