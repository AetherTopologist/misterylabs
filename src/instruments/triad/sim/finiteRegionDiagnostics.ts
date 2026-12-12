/**
 * CC-R2-C3 Gates C3-C/C3-D — diagnostics and the READ-ONLY TRIAD adapter for the finite-region solver.
 * The engine is never written. Sources are the engine's fixed-moment point dipoles (p̃ = pAmp e^{jφ} û, the
 * fields.ts phasor convention); the material region is prescribed, stationary and excludes every source.
 * Source loading, mutual impedance and delivered power are NOT computed: the sources are impressed moments.
 */
import type { Dipole } from "./fields";
import { EPS0, MU0 } from "./fields";
import type { Lattice, PointDipoles, V3, DdaSolution } from "./volumeIntegral";
import { C_ } from "./interface";

/** Engine dipoles → impressed point dipoles for the volume-integral solver (dark sources omitted). */
export function triadIncident(dipoles: Dipole[]): PointDipoles {
  return {
    kind: "dipoles",
    dipoles: dipoles.filter((d) => !d.dark && d.pAmp > 0).map((d) => {
      const c = C_.cx(d.pAmp * Math.cos(d.phase), d.pAmp * Math.sin(d.phase));
      return { r: [d.x, d.y, d.z] as V3, p: [C_.scl(c, d.ux), C_.scl(c, d.uy), C_.scl(c, d.uz)] };
    }),
  };
}

/** Minimum distance from any source to any occupied cell centre (source-exclusion check). */
export function sourceClearance(L: Lattice, inc: PointDipoles): number {
  let best = Infinity;
  const N = L.eps.length;
  for (const s of inc.dipoles) for (let j = 0; j < N; j++) {
    const x = L.origin[0] + L.idx[3 * j] * L.d, y = L.origin[1] + L.idx[3 * j + 1] * L.d, z = L.origin[2] + L.idx[3 * j + 2] * L.d;
    best = Math.min(best, Math.hypot(x - s.r[0], y - s.r[1], z - s.r[2]));
  }
  return best;
}

/** Absorbed power (W) in the region from the macroscopic cell fields: ½ωε0ε″Σ|Ẽ_j|² d³. */
export function absorbedPowerW(s: DdaSolution): number {
  const L = s.problem.lattice;
  const epsB = s.problem.epsB ?? 1;
  const w = s.problem.k0 / Math.sqrt(MU0 * EPS0);
  let acc = 0;
  for (let j = 0; j < s.N; j++) {
    const epsI = -L.eps[j].im;
    if (!(epsI > 0)) continue;
    const chi = C_.scl(C_.sub(L.eps[j], C_.cx(epsB)), EPS0 * L.d ** 3);
    let e2 = 0;
    for (let a = 0; a < 3; a++) e2 += C_.abs2(C_.div(C_.cx(s.p[6 * j + 2 * a], s.p[6 * j + 2 * a + 1]), chi));
    acc += 0.5 * w * EPS0 * epsI * e2 * L.d ** 3;
  }
  return acc;
}

export type Feasibility = { freqHz: number; diameterM: number; absM: number; lambdaM: number; lambdaMatM: number; electricalSize: number; cellM: number; unknowns: number; fftPoints: number; memoryGB: number; feasible: boolean; reason: string };

/**
 * Resource estimate for a spherical region of diameter D: cell = λ_material/10 (|m| k d ≈ 0.63), FFT grid (2n)³
 * padded to powers of two, memory ≈ 6 Green + 6 work complex arrays of that size (16 B each) plus Krylov vectors.
 * Browser limit taken as 2 GB of typed arrays; feasibility is a resource statement, not an accuracy statement.
 */
export function feasibility(freqHz: number, diameterM: number, absM: number): Feasibility {
  const lambda = 299792458 / freqHz;
  const lam = lambda / absM;
  const cell = lam / 10;
  const n = Math.ceil(diameterM / cell);
  const unknowns = 3 * Math.round((Math.PI / 6) * n ** 3);
  let p = 1;
  while (p < 2 * n) p <<= 1;
  const fft = p ** 3;
  const memoryGB = (fft * 12 * 16 + unknowns * 8 * 16) / 1e9;
  const feasible = memoryGB < 2;
  return { freqHz, diameterM, absM, lambdaM: lambda, lambdaMatM: lam, electricalSize: (Math.PI * diameterM) / lambda, cellM: cell, unknowns, fftPoints: fft, memoryGB, feasible, reason: feasible ? "within the 2 GB browser budget" : `REFUSED: ${memoryGB.toFixed(0)} GB exceeds the 2 GB browser budget` };
}
