/**
 * CC-R3-A The Living Continuum, stage A — heat conduction in a STATIONARY material with prescribed volumetric heating.
 *
 * MODEL. ρ c_p ∂T/∂t = ∇·(k ∇T) + q(x, t), with declared ρ, c_p, k (per cell) and declared boundary conditions on the
 * body surface. No material motion, no convection inside the body, no ionization, no phase change, and NO feedback of
 * temperature into permittivity (one-way electromagnetic → thermal coupling only).
 *
 * DISCRETIZATION (finite volume on a cubic voxel set of spacing h; the same voxels as the finite-region solver):
 *   C_i dT_i/dt = Σ_{j∈nb(i)} G_ij (T_j − T_i) + Σ_{faces b} G_b (T_b − T_i) + q_i V,    C_i = ρ_i c_i h³, V = h³
 *   interior face: G_ij = k_f h with k_f the harmonic mean of k_i, k_j (series conduction through the two half cells);
 *   boundary face: insulated G_b = 0; Dirichlet (T_b on the face) G_b = 2 k_i h; convective (h_c, T_∞) G_b = 1/(1/(2 k_i h) + 1/(h_c h²)).
 *   θ-scheme in time (θ = 1 backward Euler, θ = ½ Crank–Nicolson), symmetric positive-definite system solved by
 *   Jacobi-preconditioned conjugate gradients.
 * LEDGER (discretely exact): with the boundary flux evaluated at the same θ-weighted temperatures as the update,
 *   Σ C_i (T_i^{n+1} − T_i^n) = Δt [Σ q_i V − Σ_b G_b (T_θ,i − T_b)]
 * holds to the linear-solver tolerance, so deposited energy, thermal-energy change and boundary heat flow are
 * reported separately and the closure is a numerical residual, not an assumption.
 */

export type ThermalBC = { kind: "insulated" } | { kind: "dirichlet"; T: number } | { kind: "convective"; h: number; Tinf: number };

export type ThermalGrid = {
  /** voxel spacing (m) */
  h: number;
  /** integer voxel indices (3 per cell) */
  idx: Int32Array;
  rho: Float64Array;
  cp: Float64Array;
  k: Float64Array;
  /** boundary condition for every face that has no neighbouring cell; a function of the face position may select per face */
  bc: ThermalBC | ((cell: number, axis: number, side: -1 | 1) => ThermalBC);
};

export type ThermalState = { t: number; T: Float64Array; ledger: ThermalLedger };
export type ThermalLedger = {
  /** ∫ Σ q V dt (J) */
  deposited: number;
  /** Σ C (T − T0) (J) */
  thermalChange: number;
  /** ∫ Σ_b G_b (T − T_b) dt, heat leaving through the boundary (J) */
  boundaryOut: number;
  /** thermalChange − (deposited − boundaryOut), J */
  closure: number;
  steps: number;
  maxCgIterations: number;
};

type Sys = { N: number; C: Float64Array; nbr: Int32Array[]; g: Float64Array[]; Gb: Float64Array; GbT: Float64Array; diagA: Float64Array };

/** Assemble conductances once. */
function assemble(G: ThermalGrid): Sys {
  const N = G.rho.length;
  const key = (a: number, b: number, c: number) => `${a},${b},${c}`;
  const at = new Map<string, number>();
  for (let i = 0; i < N; i++) at.set(key(G.idx[3 * i], G.idx[3 * i + 1], G.idx[3 * i + 2]), i);
  const C = new Float64Array(N), Gb = new Float64Array(N), GbT = new Float64Array(N), diagA = new Float64Array(N);
  const nbr: Int32Array[] = [], g: Float64Array[] = [];
  const V = G.h ** 3;
  for (let i = 0; i < N; i++) {
    if (!(G.rho[i] > 0 && G.cp[i] > 0 && G.k[i] > 0)) throw new Error(`cell ${i}: ρ, c_p and k must be declared and positive`);
    C[i] = G.rho[i] * G.cp[i] * V;
    const ns: number[] = [], gs: number[] = [];
    for (let axis = 0; axis < 3; axis++)
      for (const side of [-1, 1] as const) {
        const q = [G.idx[3 * i], G.idx[3 * i + 1], G.idx[3 * i + 2]];
        q[axis] += side;
        const j = at.get(key(q[0], q[1], q[2]));
        if (j !== undefined) {
          const kf = (2 * G.k[i] * G.k[j]) / (G.k[i] + G.k[j]);
          ns.push(j);
          gs.push(kf * G.h);
          diagA[i] += kf * G.h;
        } else {
          const bc = typeof G.bc === "function" ? G.bc(i, axis, side) : G.bc;
          let gb = 0, Tb = 0;
          if (bc.kind === "dirichlet") { gb = 2 * G.k[i] * G.h; Tb = bc.T; }
          else if (bc.kind === "convective") { gb = 1 / (1 / (2 * G.k[i] * G.h) + 1 / (bc.h * G.h * G.h)); Tb = bc.Tinf; }
          Gb[i] += gb;
          GbT[i] += gb * Tb;
          diagA[i] += gb;
        }
      }
    nbr.push(Int32Array.from(ns));
    g.push(Float64Array.from(gs));
  }
  return { N, C, nbr, g, Gb, GbT, diagA };
}

/** y = A x with A the conduction operator (Laplacian incl. boundary conductances, without the GbT source). */
function applyA(S: Sys, x: Float64Array, y: Float64Array) {
  for (let i = 0; i < S.N; i++) {
    let s = S.diagA[i] * x[i];
    const n = S.nbr[i], g = S.g[i];
    for (let q = 0; q < n.length; q++) s -= g[q] * x[n[q]];
    y[i] = s;
  }
}

export type ThermalRun = {
  grid: ThermalGrid;
  T0: Float64Array | number;
  /** volumetric heating (W/m³) per cell; constant or a function of time */
  q?: Float64Array | ((t: number) => Float64Array);
  dt: number;
  steps: number;
  theta?: number;
  tol?: number;
  /** optional callback after every step */
  onStep?: (s: ThermalState) => void;
};

export function runThermal(run: ThermalRun): ThermalState {
  const S = assemble(run.grid);
  const N = S.N;
  const th = run.theta ?? 1;
  if (!(th >= 0.5 && th <= 1)) throw new Error("θ must lie in [½, 1] (unconditionally stable range)");
  const tol = run.tol ?? 1e-13;
  const T = typeof run.T0 === "number" ? new Float64Array(N).fill(run.T0) : Float64Array.from(run.T0);
  const Tinit = Float64Array.from(T);
  const V = run.grid.h ** 3;
  const AT = new Float64Array(N), rhs = new Float64Array(N);
  const L: ThermalLedger = { deposited: 0, thermalChange: 0, boundaryOut: 0, closure: 0, steps: 0, maxCgIterations: 0 };
  let t = 0;
  const qAt = (tt: number) => (run.q === undefined ? null : typeof run.q === "function" ? run.q(tt) : run.q);
  // M = C/dt + θ A  (SPD); Jacobi preconditioner
  const Mdiag = new Float64Array(N);
  for (let i = 0; i < N; i++) Mdiag[i] = S.C[i] / run.dt + th * S.diagA[i];
  const applyM = (x: Float64Array, y: Float64Array) => {
    applyA(S, x, y);
    for (let i = 0; i < N; i++) y[i] = S.C[i] / run.dt * x[i] + th * y[i];
  };
  const r = new Float64Array(N), z = new Float64Array(N), p = new Float64Array(N), Ap = new Float64Array(N);
  for (let n = 0; n < run.steps; n++) {
    // θ-weighted source: q at t + θ dt (exact for constant q)
    const q = qAt(t + th * run.dt);
    applyA(S, T, AT);
    let rn = 0, bn = 0;
    for (let i = 0; i < N; i++) {
      rhs[i] = (S.C[i] / run.dt) * T[i] - (1 - th) * AT[i] + S.GbT[i] + (q ? q[i] * V : 0);
      bn += rhs[i] * rhs[i];
    }
    // CG with initial guess T
    const X = Float64Array.from(T);
    applyM(X, Ap);
    for (let i = 0; i < N; i++) { r[i] = rhs[i] - Ap[i]; z[i] = r[i] / Mdiag[i]; p[i] = z[i]; rn += r[i] * r[i]; }
    let rz = 0;
    for (let i = 0; i < N; i++) rz += r[i] * z[i];
    let it = 0;
    const stop = tol * tol * Math.max(bn, 1e-300);
    while (rn > stop && it < 10 * N + 100) {
      applyM(p, Ap);
      let pAp = 0;
      for (let i = 0; i < N; i++) pAp += p[i] * Ap[i];
      const a = rz / pAp;
      rn = 0;
      for (let i = 0; i < N; i++) { X[i] += a * p[i]; r[i] -= a * Ap[i]; rn += r[i] * r[i]; }
      let rz1 = 0;
      for (let i = 0; i < N; i++) { z[i] = r[i] / Mdiag[i]; rz1 += r[i] * z[i]; }
      const b = rz1 / rz;
      rz = rz1;
      for (let i = 0; i < N; i++) p[i] = z[i] + b * p[i];
      it++;
    }
    L.maxCgIterations = Math.max(L.maxCgIterations, it);
    // ledger with θ-weighted temperatures (discretely exact)
    let dep = 0, out = 0;
    for (let i = 0; i < N; i++) {
      const Tth = th * X[i] + (1 - th) * T[i];
      out += S.Gb[i] * Tth - S.GbT[i];
      if (q) dep += q[i] * V;
    }
    L.deposited += dep * run.dt;
    L.boundaryOut += out * run.dt;
    T.set(X);
    t += run.dt;
    L.steps++;
    if (run.onStep) {
      let U = 0;
      for (let i = 0; i < N; i++) U += S.C[i] * (T[i] - Tinit[i]);
      run.onStep({ t, T, ledger: { ...L, thermalChange: U, closure: U - (L.deposited - L.boundaryOut) } });
    }
  }
  let U = 0;
  for (let i = 0; i < N; i++) U += S.C[i] * (T[i] - Tinit[i]);
  L.thermalChange = U;
  L.closure = U - (L.deposited - L.boundaryOut);
  return { t, T, ledger: L };
}

/** Steady state of the same discrete operator: A T = GbT + q V (direct CG solve). */
export function steadyThermal(grid: ThermalGrid, q?: Float64Array, tol = 1e-13): Float64Array {
  const r = runThermal({ grid, T0: 0, q, dt: 1e30, steps: 1, theta: 1, tol });
  return r.T;
}

/** Regular box of nx × ny × nz voxels with uniform properties (benchmark helper). */
export function boxGrid(n: [number, number, number], h: number, mat: { rho: number; cp: number; k: number }, bc: ThermalGrid["bc"]): ThermalGrid {
  const N = n[0] * n[1] * n[2];
  const idx = new Int32Array(3 * N);
  let c = 0;
  for (let iz = 0; iz < n[2]; iz++) for (let iy = 0; iy < n[1]; iy++) for (let ix = 0; ix < n[0]; ix++) { idx[3 * c] = ix; idx[3 * c + 1] = iy; idx[3 * c + 2] = iz; c++; }
  return { h, idx, rho: new Float64Array(N).fill(mat.rho), cp: new Float64Array(N).fill(mat.cp), k: new Float64Array(N).fill(mat.k), bc };
}

/**
 * One-way electromagnetic → thermal import. Takes a finite-region snapshot (cell indices, spacing, absorption
 * density for |E0| = 1 V/m) and a declared field scale E0; returns the volumetric heating q = E0² × density.
 * Refuses snapshots whose qualification status is REFUSED and records the status it was given.
 */
export function importAbsorption(snap: { status: string; d: number; idx: Int32Array; absDensity: Float64Array }, E0: number): { q: Float64Array; powerW: number; status: string } {
  if (snap.status === "REFUSED") throw new Error("refused snapshot cannot be imported");
  if (!(E0 > 0)) throw new Error("declare a positive field scale E0 (V/m)");
  const q = Float64Array.from(snap.absDensity, (v) => v * E0 * E0);
  let P = 0;
  for (const v of q) P += v * snap.d ** 3;
  return { q, powerW: P, status: snap.status };
}

/** Declared synthetic fixtures (NOT real materials). */
export const THERMAL_FIXTURES = {
  /** benchmark fixture: round numbers, thermal diffusivity α = 1e-6 m²/s */
  unit: { rho: 1000, cp: 1000, k: 1 },
  /** synthetic lossy solid paired with the prescribed ε = 2.25 − 0.1j region; not a catalogued material */
  syntheticDielectric: { rho: 1000, cp: 1000, k: 0.5 },
} as const;
