# The Finite Region — Bureau card design (§8; NOT BUILT in CC-R2-C3)

The card was not built in this checkpoint; the time went to the qualification gates (§13 places visualization after the solver, geometries, integration and momentum). This is the design for the next checkpoint.

- Off by default; reached from Field Bureau → "The Finite Region", like The Boundary.
- Inputs: shape (sphere, ellipsoid, cylinder, box, shell), semi-axes, orientation, ε (prescribed, labelled), cells across, frequency **reduced reference only** (feasibility check runs first and refuses anything over budget, including the default 96 m / 100 MHz).
- Solve runs on demand in a Web Worker (`volumeIntegral.ts` is pure TS with typed arrays and transfers cleanly); the engine frame loop is never blocked; the card shows "solving… N cells, iteration k, residual r".
- Views: a 3D voxel mask (solved cells only); slices through the solved cell fields (|E|, absorption density); incident / scattered / total toggles evaluated by direct sums at displayed points only (no interpolated volume presented as solved).
- Ledgers: C_ext, far-field C_sca, cell-field C_abs, energy-balance residual, true linear residual, absorbed power in W for the TRIAD fixture.
- Status line: qualification domain (|m| ≤ 1.6, |m|kd ≤ 0.5 → "qualified ~2 %"; otherwise "outside qualified domain").
- Mandatory label: "PRESCRIBED FINITE REGION; REDUCED ELECTRICAL SIZE; NO MATERIAL MOTION COMPUTED".
