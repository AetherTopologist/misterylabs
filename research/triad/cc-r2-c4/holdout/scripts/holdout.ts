/**
 * CC-R2-C4 holdout run, exactly the matrix of ../PREREGISTRATION.md (committed before this script existed).
 *   npx tsx research/triad/cc-r2-c4/holdout/scripts/holdout.ts
 */
import { writeFileSync } from "node:fs";
import { voxelize, type Shape } from "../../../../../src/instruments/triad/sim/finiteRegion";
import { ddaSolve, ddaCsca, ddaCellField, ddaScattered, type Incident, type V3, type Polarizability } from "../../../../../src/instruments/triad/sim/volumeIntegral";
import { mieSolve } from "../../../../../src/instruments/triad/sim/mie";
import { mieCartesian, cdiff, cnorm } from "../../../../../src/instruments/triad/sim/finiteRegionCompare";
import { C_, type Cx } from "../../../../../src/instruments/triad/sim/interface";

const cx = C_.cx;
const sq = (m: [number, number]) => C_.mul(cx(m[0], m[1]), cx(m[0], m[1]));
const s2 = 1 / Math.sqrt(2);
type Variant = { factor: string; label: string; dir: V3; pol: Cx[]; offset: V3 };
const BASE: Variant = { factor: "base", label: "+z, x-pol, offset 0", dir: [0, 0, 1], pol: [cx(1), cx(0), cx(0)], offset: [0, 0, 0] };
const VARIANTS: Variant[] = [
  BASE,
  { ...BASE, factor: "placement", label: "offset (0.5,0,0)d", offset: [0.5, 0, 0] },
  { ...BASE, factor: "placement", label: "offset (0.27,0.41,0.13)d", offset: [0.27, 0.41, 0.13] },
  { ...BASE, factor: "orientation", label: "dir (1,1,0)/√2, pol z", dir: [s2, s2, 0], pol: [cx(0), cx(0), cx(1)] },
  { ...BASE, factor: "orientation", label: "dir (1,2,2)/3, pol (2,1,−2)/3", dir: [1 / 3, 2 / 3, 2 / 3], pol: [cx(2 / 3), cx(1 / 3), cx(-2 / 3)] },
  { ...BASE, factor: "polarization", label: "y-pol", pol: [cx(0), cx(1), cx(0)] },
  { ...BASE, factor: "polarization", label: "circular (x + jy)/√2", pol: [cx(s2), cx(0, s2), cx(0)] },
];
const SPHERES: { id: string; m: [number, number]; x: number }[] = [
  { id: "H1", m: [1.2, 0], x: 1.5 },
  { id: "H2", m: [1.45, -0.05], x: 0.8 },
  { id: "H3", m: [1.6, -0.3], x: 1.2 },
  { id: "H4", m: [1.1, -0.02], x: 3.0 },
  { id: "H5", m: [1.55, 0], x: 2.5 },
  { id: "H6", m: [1.3, -0.15], x: 0.3 },
];
// 26 directions for the near field
const DIRS: V3[] = [];
for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) if (a || b || c) { const n = Math.hypot(a, b, c); DIRS.push([a / n, b / n, c / n]); }

const rows: Record<string, unknown>[] = [];
const t0 = Date.now();
for (const H of SPHERES) {
  const eps = sq(H.m);
  const mie = mieSolve({ a: 1, k0: H.x, epsS: eps });
  const absM = Math.hypot(...H.m);
  for (const n of [12, 16, 24]) {
    for (const v of n === 12 ? [BASE] : VARIANTS) {
      const L = voxelize({ shape: { kind: "sphere", r: 1 }, eps, nAcross: n, gridOffset: v.offset });
      // surface cells: any of the 6 face neighbours missing
      const key = (i: number, j: number, k: number) => `${i},${j},${k}`;
      const occ = new Set<string>();
      for (let q = 0; q < L.eps.length; q++) occ.add(key(L.idx[3 * q], L.idx[3 * q + 1], L.idx[3 * q + 2]));
      const surf = L.eps.map((_, q) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => !occ.has(key(L.idx[3 * q] + a, L.idx[3 * q + 1] + b, L.idx[3 * q + 2] + c))));
      for (const pol of ["cm-rr", "ldr"] as Polarizability[]) {
        const inc: Incident = { kind: "plane", dir: v.dir, pol: v.pol };
        const s = ddaSolve({ lattice: L, k0: H.x, incident: inc, polarizability: pol, tol: 1e-11 });
        const kd = H.x * L.d;
        // local interior field
        let sAll = 0, sSurf = 0, sIn = 0, nS = 0, nI = 0, worst = 0, worstSurf = false;
        for (let j = 0; j < s.N; j++) {
          const r: V3 = [s.pos[3 * j], s.pos[3 * j + 1], s.pos[3 * j + 2]];
          const e = cdiff(ddaCellField(s, j), mieCartesian(mie, r, v.dir, v.pol, "total"));
          sAll += e * e;
          if (surf[j]) { sSurf += e * e; nS++; } else { sIn += e * e; nI++; }
          if (e > worst) { worst = e; worstSurf = surf[j]; }
        }
        // near field outside
        let nfMax = 0;
        for (const R of [1.5, 2]) for (const u of DIRS) {
          const r: V3 = [R * u[0], R * u[1], R * u[2]];
          const ref = mieCartesian(mie, r, v.dir, v.pol, "scattered");
          nfMax = Math.max(nfMax, cdiff(ddaScattered(s, r), ref) / cnorm(ref));
        }
        const Csca = ddaCsca(s, 32, 48);
        const Qext = s.Cext / Math.PI, Qsca = Csca / Math.PI, Qabs = s.CabsDipole / Math.PI;
        const inDomain = absM <= 1.6 && absM * kd <= 0.5;
        rows.push({
          kind: "sphere", id: H.id, m: H.m, x: H.x, n, N: s.N, factor: v.factor, variant: v.label, polarizability: pol,
          absMkd: absM * kd, inDomain, iterations: s.iterations, trueResidual: s.trueResidual,
          dQext: Qext / mie.Qext - 1, dQsca: Qsca / mie.Qsca - 1, dQabs: mie.QabsIdentity / mie.Qext >= 0.05 ? Qabs / mie.QabsIdentity - 1 : null,
          absFrac: mie.QabsIdentity / mie.Qext,
          rmsInterior: Math.sqrt(sAll / s.N), rmsSurface: Math.sqrt(sSurf / Math.max(nS, 1)), rmsBulk: Math.sqrt(sIn / Math.max(nI, 1)), surfaceCells: nS,
          worstCell: worst, worstIsSurface: worstSurf, nearFieldMax: nfMax, ms: s.elapsedMs,
        });
        process.stdout.write(`${H.id} n${n} ${v.label} ${pol} dQext=${(Qext / mie.Qext - 1).toExponential(2)} rms=${Math.sqrt(sAll / s.N).toFixed(3)} [${((Date.now() - t0) / 1000).toFixed(0)} s]\n`);
      }
    }
  }
}

/* ------------------------------------------------------------------ spheroids: Rayleigh with numerical L_i */
function depol(a: number, b: number, c: number): [number, number, number] {
  // L_i = (abc/2) ∫_0^∞ ds / ((s + a_i²) √((s+a²)(s+b²)(s+c²))); substitution s = t²/(1−t)² … use s = u/(1−u), u ∈ [0,1)
  const f = (ai: number) => {
    const n = 20000; let acc = 0;
    for (let q = 0; q < n; q++) {
      const u = (q + 0.5) / n, s = u / (1 - u), ds = 1 / (1 - u) ** 2;
      acc += ds / ((s + ai * ai) * Math.sqrt((s + a * a) * (s + b * b) * (s + c * c)));
    }
    return (a * b * c / 2) * acc / n;
  };
  return [f(a), f(b), f(c)];
}
const SPH: { id: string; ax: V3; tilt: number }[] = [
  { id: "S1", ax: [1, 1, 2], tilt: 0 },
  { id: "S2", ax: [2, 2, 1], tilt: 0 },
  { id: "S3", ax: [1, 1, 5], tilt: 0 },
  { id: "S4", ax: [1, 1, 2], tilt: 35 },
];
const epsS = cx(2.0, -0.3);
for (const S of SPH) {
  const Ls = depol(S.ax[0], S.ax[1], S.ax[2]);
  const V = (4 / 3) * Math.PI * S.ax[0] * S.ax[1] * S.ax[2];
  const k = 0.05 / Math.max(...S.ax);
  const cext = (L: number) => {
    const al = C_.scl(C_.div(C_.sub(epsS, cx(1)), C_.add(cx(1), C_.scl(C_.sub(epsS, cx(1)), L))), V);
    const rr = C_.div(al, C_.add(cx(1), C_.mul(cx(0, 1), C_.scl(al, k ** 3 / (6 * Math.PI)))));
    return -k * rr.im;
  };
  const t = (S.tilt * Math.PI) / 180;
  const orient: [V3, V3, V3] = [[1, 0, 0], [0, Math.cos(t), -Math.sin(t)], [0, Math.sin(t), Math.cos(t)]];
  const bodyZ: V3 = [0, Math.sin(t), Math.cos(t)];
  const cases: { pl: string; inc: Incident; L: number }[] = S.tilt
    ? [{ pl: "E ∥ body axis (tilted 35°), k ∥ x", inc: { kind: "plane", dir: [1, 0, 0], pol: bodyZ.map((v) => cx(v)) }, L: Ls[2] }]
    : [
        { pl: "E ∥ symmetry axis", inc: { kind: "plane", dir: [1, 0, 0], pol: [cx(0), cx(0), cx(1)] }, L: Ls[2] },
        { pl: "E ⟂ symmetry axis", inc: { kind: "plane", dir: [0, 0, 1], pol: [cx(1), cx(0), cx(0)] }, L: Ls[0] },
      ];
  for (const n of [16, 24, 32]) {
    const shape: Shape = { kind: "ellipsoid", a: S.ax[0], b: S.ax[1], c: S.ax[2] };
    const Lt = voxelize({ shape, eps: epsS, nAcross: n, orient: S.tilt ? orient : undefined });
    const thin = (n * Math.min(...S.ax)) / Math.max(...S.ax);
    for (const c of cases) for (const pol of ["cm-rr", "ldr"] as Polarizability[]) {
      const s = ddaSolve({ lattice: Lt, k0: k, incident: c.inc, polarizability: pol, tol: 1e-11 });
      rows.push({ kind: "spheroid", id: S.id, axes: S.ax, tilt: S.tilt, n, N: s.N, thinCells: thin, polarization: c.pl, polarizability: pol, L: c.L, Lsum: Ls[0] + Ls[1] + Ls[2], dCext: s.Cext / cext(c.L) - 1, judged: thin >= 8, iterations: s.iterations, trueResidual: s.trueResidual });
      process.stdout.write(`${S.id} n${n} ${c.pl} ${pol} dCext=${(s.Cext / cext(c.L) - 1).toExponential(2)}\n`);
    }
  }
}
writeFileSync(new URL("../outputs/holdout.json", import.meta.url), JSON.stringify({ generated: "CC-R2-C4 holdout", rows }, null, 1));
console.log("done", (Date.now() - t0) / 1000, "s");
