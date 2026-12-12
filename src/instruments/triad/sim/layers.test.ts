/**
 * CC-R2-C2 Gate C2-B: finite slabs and layered continua (interface.ts reflection-coefficient recursion).
 * Independent references: Airy (Fabry–Pérot) closed form, quarter-wave antireflection, frustrated-TIR closed form,
 * negative-ε tunnelling closed form, single-pass thick-slab limit, a naive transfer-matrix reference (moderate
 * thickness only), reciprocity, and absorption by volumetric QUADRATURE compared with flux differences.
 */
import assert from "node:assert/strict";
import { C } from "./fields";
import { boundaryResiduals, energyLedger, planarField, solveStack, C_, type PlanarMedium, type Pol, type Stack } from "./interface";

const F = 1e8;
const K0 = (2 * Math.PI * F) / C;
const LAM = C / F;
const diel = (re: number, im = 0, label = ""): PlanarMedium => ({ epsR: { re, im }, muR: 1, label });
const VAC = diel(1);
const deg = (d: number) => (d * Math.PI) / 180;
const close = (a: number, b: number, tol: number, msg = "") => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-300, Math.abs(b)) || Math.abs(a - b) < 1e-300, `${msg}: ${a} vs ${b}`);
const run = (stack: Stack, th: number, pol: Pol) => solveStack(stack, { freqHz: F, thetaRad: deg(th), pol });
const slab = (eps: PlanarMedium, d: number, amb = VAC, sub = VAC): Stack => ({ ambient: amb, layers: [{ medium: eps as never, d }], substrate: sub });

/** Naive 2×2 characteristic (Abelès) matrix in tangential (V, I) form — the textbook method, NOT overflow-safe. */
function naiveTMM(stack: Stack, th: number, pol: Pol): number {
  const w = 2 * Math.PI * F;
  const n0 = Math.sqrt((stack.ambient as { epsR: { re: number } }).epsR.re);
  const kx = K0 * n0 * Math.sin(deg(th));
  const Y = (eps: { re: number; im: number }) => {
    const kz = C_.csqrt(C_.sub(C_.scl(eps, K0 * K0), C_.cx(kx * kx)));
    const kzP = kz.im > 0 ? C_.scl(kz, -1) : kz;
    return { kz: kzP, y: pol === "TE" ? C_.scl(kzP, 1 / (w * 4e-7 * Math.PI)) : C_.div(C_.scl(eps, w * 8.854187817e-12), kzP) };
  };
  let M = [C_.cx(1), C_.cx(0), C_.cx(0), C_.cx(1)];
  for (const l of stack.layers) {
    const { kz, y } = Y((l.medium as { epsR: { re: number; im: number } }).epsR);
    const ph = C_.scl(kz, l.d);
    // cos and j sin of complex argument via exponentials (this is what overflows)
    const ep = { re: Math.exp(-ph.im) * Math.cos(ph.re), im: Math.exp(-ph.im) * Math.sin(ph.re) }; // e^{+jφ}
    const em = { re: Math.exp(ph.im) * Math.cos(ph.re), im: -Math.exp(ph.im) * Math.sin(ph.re) }; // e^{−jφ}
    const cs = C_.scl(C_.add(ep, em), 0.5);
    const jsn = C_.scl(C_.sub(ep, em), 0.5); // j sin φ
    const L = [cs, C_.div(jsn, y), C_.mul(jsn, y), cs];
    M = [C_.add(C_.mul(M[0], L[0]), C_.mul(M[1], L[2])), C_.add(C_.mul(M[0], L[1]), C_.mul(M[1], L[3])), C_.add(C_.mul(M[2], L[0]), C_.mul(M[3], L[2])), C_.add(C_.mul(M[2], L[1]), C_.mul(M[3], L[3]))];
  }
  const y0 = Y((stack.ambient as { epsR: { re: number; im: number } }).epsR).y;
  const ys = Y((stack.substrate as { epsR: { re: number; im: number } }).epsR).y;
  const B = C_.add(M[0], C_.mul(M[1], ys));
  const Cc = C_.add(M[2], C_.mul(M[3], ys));
  const den = C_.add(C_.mul(y0, B), Cc);
  const t = C_.div(C_.scl(y0, 2), den);
  return (C_.abs2(t) * ys.re) / y0.re;
}

describe("CC-R2-C2 C2-B slab and multilayer benchmarks", () => {
  it("zero-thickness and identical-layer limits reproduce the bare interface exactly", () => {
    for (const pol of ["TE", "TM"] as const) for (const th of [0, 40]) {
      const bare = run({ ambient: VAC, layers: [], substrate: diel(2.25) }, th, pol);
      const zero = run(slab(diel(7, -2), 0, VAC, diel(2.25)), th, pol);
      const same = run(slab(diel(2.25), 0.37 * LAM, VAC, diel(2.25)), th, pol);
      const amb = run(slab(VAC, 0.37 * LAM, VAC, diel(2.25)), th, pol);
      for (const s of [zero, same]) {
        assert.ok(Math.hypot(s.gamma.re - bare.gamma.re, s.gamma.im - bare.gamma.im) < 1e-14);
        close(s.T, bare.T, 1e-13);
      }
      // a layer identical to the AMBIENT moves the reflecting plane down by d: Γ(z=0) = Γ_bare e^{−2jk_z d}
      const kz = K0 * Math.cos(deg(th));
      const ph = C_.expmj(C_.cx(2 * kz * 0.37 * LAM));
      const g = C_.mul(bare.gamma, ph);
      assert.ok(Math.hypot(amb.gamma.re - g.re, amb.gamma.im - g.im) < 1e-14);
      close(amb.T, bare.T, 1e-13);
    }
  });
  it("quarter-wave antireflection: n_layer = √(n0 n_s), d = λ/(4 n_layer) gives R = 0 at normal incidence", () => {
    const ns = 1.5;
    const nl = Math.sqrt(ns);
    for (const pol of ["TE", "TM"] as const) {
      const s = run(slab(diel(nl * nl), LAM / (4 * nl), VAC, diel(ns * ns)), 0, pol);
      assert.ok(s.R < 1e-30, `R = ${s.R}`);
      close(s.T, 1, 1e-14);
    }
  });
  it("Fabry–Pérot lossless slab matches the Airy closed form T = 1/(1 + F sin²(k_z d)) for TE and TM", () => {
    const n = 2;
    for (const pol of ["TE", "TM"] as const) for (const th of [0, 25, 55]) for (const dl of [0.1, 0.25, 0.5, 0.73, 1.0, 3.3]) {
      const d = dl * LAM;
      const ci = Math.cos(deg(th));
      const st = Math.sin(deg(th)) / n;
      const ct = Math.sqrt(1 - st * st);
      const r1 = pol === "TE" ? (ci - n * ct) / (ci + n * ct) : (n * ci - ct) / (n * ci + ct);
      const R1 = r1 * r1;
      const Fc = (4 * R1) / (1 - R1) ** 2;
      const kz = K0 * n * ct;
      const Tref = 1 / (1 + Fc * Math.sin(kz * d) ** 2);
      const s = run(slab(diel(n * n), d), th, pol);
      close(s.T, Tref, 1e-12, `${pol} ${th}° d=${dl}λ`);
      close(s.R + s.T, 1, 1e-13);
    }
    // resonance: k_z d = mπ ⇒ T = 1
    const kz = K0 * 2;
    close(run(slab(diel(4), (3 * Math.PI) / kz), 0, "TE").T, 1, 1e-13);
  });
  it("thick absorbing slab approaches the single-pass limit T → |t01 t10|² e^{−2α d}, R → R1", () => {
    const eps = diel(2.25, -0.05) as PlanarMedium & { epsR: ReturnType<typeof C_.cx> };
    const kz = C_.csqrt(C_.scl(eps.epsR, K0 * K0));
    const alpha = -kz.im;
    const n = C_.csqrt(eps.epsR);
    const r1 = C_.div(C_.sub(C_.cx(1), n), C_.add(C_.cx(1), n));
    const R1 = C_.abs2(r1);
    for (const nd of [6, 10, 14]) {
      const d = nd / (2 * alpha);
      const s = run(slab(eps, d), 0, "TE");
      // single pass through two interfaces (vacuum both sides, normal incidence): T ≈ |t01 t10|² e^{−2αd},
      // t01 = 2/(1+n), t10 = 2n/(1+n); the multiple-pass correction is O(R1 e^{−2αd}) relative.
      const ratio = s.T / Math.exp(-2 * alpha * d);
      const onePass = (16 * C_.abs2(n)) / C_.abs2(C_.add(C_.cx(1), n)) ** 2;
      close(ratio, onePass, 1e-12 + 3 * R1 * Math.exp(-2 * alpha * d), `single-pass ${nd}`);
      // the back-face echo is an AMPLITUDE correction ~ 2|r1|(1 − R1) e^{−2αd}
      assert.ok(Math.abs(s.R - R1) <= 3 * Math.sqrt(R1) * Math.exp(-2 * alpha * d), `R ${s.R} vs ${R1}`);
    }
  });
  it("frustrated total internal reflection matches the closed form for TE and TM", () => {
    const n1 = 1.5;
    const th = 60;
    const kz1 = K0 * n1 * Math.cos(deg(th));
    const kap = K0 * Math.sqrt(n1 * n1 * Math.sin(deg(th)) ** 2 - 1);
    for (const pol of ["TE", "TM"] as const) for (const d of [0.01, 0.1, 0.3, 1, 3]) {
      const p = pol === "TE" ? kz1 : kz1 / (n1 * n1);
      const q = pol === "TE" ? kap : kap / 1;
      const Tref = 1 / (1 + ((p * p + q * q) / (2 * p * q)) ** 2 * Math.sinh(kap * d) ** 2);
      const s = run(slab(VAC, d, diel(n1 * n1), diel(n1 * n1)), th, pol);
      close(s.T, Tref, 1e-11, `FTIR ${pol} d=${d}`);
      close(s.R + s.T, 1, 1e-13);
    }
  });
  it("lossless negative-ε layer: evanescent tunnelling closed form, R + T = 1, no absorption", () => {
    const eps2 = -3;
    const kap = K0 * Math.sqrt(3);
    for (const pol of ["TE", "TM"] as const) for (const d of [0.05, 0.3, 1.2]) {
      const p = K0;
      const q = pol === "TE" ? kap : kap / eps2;
      const Tref = 1 / (1 + ((p * p + q * q) / (2 * p * q)) ** 2 * Math.sinh(kap * d) ** 2);
      const s = run(slab(diel(eps2), d), 0, pol);
      close(s.T, Tref, 1e-11, `neg-ε ${pol} d=${d}`);
      close(s.R + s.T, 1, 1e-13);
      const L = energyLedger(s);
      assert.ok(Math.abs(L.sumA) < 1e-15);
    }
  });
  it("reciprocity and passivity: asymmetric lossy stack has T_forward = T_backward but R_forward ≠ R_backward", () => {
    const glass = diel(2.25);
    const layers = [
      { medium: diel(2.25, -0.3) as never, d: 0.4 },
      { medium: diel(6) as never, d: 0.9 },
      { medium: diel(1.000195, -0.0531) as never, d: 1.7 },
    ];
    for (const pol of ["TE", "TM"] as const) for (const th of [0, 20, 35]) {
      const f = run({ ambient: VAC, layers, substrate: glass }, th, pol);
      const th2 = (Math.asin(Math.sin(deg(th)) / 1.5) * 180) / Math.PI;
      const b = run({ ambient: glass, layers: [...layers].reverse(), substrate: VAC }, th2, pol);
      close(f.T, b.T, 1e-12, `${pol} ${th}`);
      assert.ok(Math.abs(f.R - b.R) > 1e-3, "lossy asymmetric stack reflects differently from each side");
      for (const s of [f, b]) {
        assert.ok(s.R >= 0 && s.T >= 0 && s.R + s.T <= 1 + 1e-14);
        const L = energyLedger(s);
        for (const l of L.layers) assert.ok(l.A >= -1e-15);
      }
    }
  });
  it("independent closure: R + T + Σ A(quadrature) = 1 and per-layer A = flux difference", () => {
    const layers = [
      { medium: diel(4, -1) as never, d: 0.35 },
      { medium: diel(1.000195, -0.0531) as never, d: 2.2 },
      { medium: diel(-3, -0.2) as never, d: 0.2 },
      { medium: diel(2.25, -0.01) as never, d: 1.1 },
    ];
    for (const pol of ["TE", "TM"] as const) for (const th of [0, 30, 65]) {
      const s = run({ ambient: VAC, layers, substrate: diel(2.25) }, th, pol);
      const L = energyLedger(s, 24, 16);
      const tol = pol === "TE" ? 2e-9 : 1e-12; // TE pairs μ0 with ε0: constants floor 4.7e-10
      assert.ok(Math.abs(L.closure) < tol, `${pol} ${th}: closure ${L.closure}`);
      for (const l of L.layers) assert.ok(Math.abs(l.residual) < tol, `layer residual ${l.residual}`);
    }
  });
  it("boundary conditions hold at every interface of a multilayer, including evanescent and PEC-backed stacks", () => {
    const cases: Stack[] = [
      { ambient: VAC, layers: [{ medium: diel(4, -1) as never, d: 0.35 }, { medium: diel(-3) as never, d: 0.4 }, { medium: diel(2.25) as never, d: 1.3 }], substrate: diel(1.5, -0.1) },
      { ambient: diel(2.25), layers: [{ medium: VAC as never, d: 0.5 }], substrate: diel(2.25) },
      { ambient: VAC, layers: [{ medium: diel(2.25, -0.1) as never, d: 0.6 }], substrate: { kind: "pec" } },
    ];
    for (const st of cases) for (const pol of ["TE", "TM"] as const) for (const th of [0, 45, 70]) {
      const s = run(st, th, pol);
      for (const r of boundaryResiduals(s)) {
        assert.ok(r.eT < 1e-12, `eT ${r.eT}`);
        if (Number.isFinite(r.hT)) assert.ok(r.hT < 1e-12 && r.dN < 1e-12 && r.bN < 1e-12, JSON.stringify(r));
      }
    }
  });
  it("internal standing wave: forward/backward parts give the standing-wave ratio (1 + |Γ|)/(1 − |Γ|) inside a lossless slab", () => {
    const s = run(slab(diel(4), 1.37 * LAM, VAC, diel(9)), 0, "TE");
    const j = 1;
    const g = Math.hypot(s.gammaBot[j].re, s.gammaBot[j].im);
    let mx = 0;
    let mn = Infinity;
    for (let i = 0; i <= 4000; i++) {
      const e = Math.sqrt(C_.abs2(planarField(s, 0, (1.37 * LAM * i) / 4000).E.y));
      mx = Math.max(mx, e);
      mn = Math.min(mn, e);
    }
    close(mx / mn, (1 + g) / (1 - g), 1e-5);
  });
  it("extreme thickness and attenuation: no overflow; log10 T follows the asymptote while the naive transfer matrix fails", () => {
    // naive TMM agrees at moderate thickness
    const mod = slab(diel(2.25, -0.25), 3);
    close(run(mod, 30, "TE").T, naiveTMM(mod, 30, "TE"), 1e-9);
    // evanescent barrier κd = 1e5 (FTIR geometry)
    const n1 = 1.5;
    const th = 60;
    const kz1 = K0 * n1 * Math.cos(deg(th));
    const kap = K0 * Math.sqrt(n1 * n1 * Math.sin(deg(th)) ** 2 - 1);
    const d = 1e5 / kap;
    const s = run(slab(VAC, d, diel(2.25), diel(2.25)), th, "TE");
    assert.ok(Number.isFinite(s.R) && s.T === 0 && Number.isFinite(s.log10T));
    const asym = (Math.log(16 * ((kz1 * kap) / (kz1 * kz1 + kap * kap)) ** 2) - 2 * kap * d) / Math.LN10;
    close(s.log10T, asym, 1e-12, "log10 T asymptote");
    close(s.R, 1, 1e-15);
    const naive = naiveTMM(slab(VAC, d, diel(2.25), diel(2.25)), th, "TE");
    assert.ok(Number.isNaN(naive) || !Number.isFinite(naive), `naive TMM overflows (${naive})`);
    // 1000 km of provisional dry-air Drude
    const deep = run(slab(diel(1.000195, -0.0531), 1e6), 10, "TM");
    assert.ok(Number.isFinite(deep.R) && Number.isFinite(deep.log10T) && deep.log10T < -1e4);
    const bare = run({ ambient: VAC, layers: [], substrate: diel(1.000195, -0.0531) }, 10, "TM");
    close(deep.R, bare.R, 1e-12, "thick slab reflects like the half-space");
    for (const r of boundaryResiduals(deep)) assert.ok(Number.isFinite(r.eT));
  });
});
