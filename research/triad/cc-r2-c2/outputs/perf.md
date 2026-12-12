# CC-R2-C2 performance (Node, median of repeated runs)

| operation | median ms | min ms | runs |
|---|---|---|---|
| solveStack (1 layer) | 0.004 | 0.002 | 2000 |
| solveStack (50 layers) | 0.028 | 0.026 | 500 |
| energyLedger (1 layer, 16 panels × 12 nodes) | 0.033 | 0.030 | 500 |
| boundaryResiduals (1 layer) | 0.006 | 0.004 | 2000 |
| boundaryView absorbing, n = 150 | 26.278 | 24.549 | 20 |
| boundaryView drude-dry, n = 150 | 20.958 | 20.612 | 20 |
| vedField (reflected, 1 point, 16 nodes) | 0.722 | 0.529 | 50 |
| vedPower | 0.532 | 0.378 | 50 |
| vedSurfaceClosure (Rs = 3 m, 24 × 24) | 36.870 | 36.637 | 3 |
| engine.step(1/60) (reference; unchanged module) | 0.105 | 0.087 | 2000 |
