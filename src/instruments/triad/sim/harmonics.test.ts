import { solveDipoleMoment, type Dipole, type Vec } from "./fields";
import {
  DELTA,
  dominantHarmonics,
  fft,
  frameOf,
  kernelSampler,
  qDecompose,
  qOfM,
  resolvedRingSpectrum,
  ringPoint,
  ringSpectrum,
  suggestN,
  compOf,
  type Axes,
  type CV,
  type Sampler,
} from "./harmonics";

/**
 * CC-R1B harmonic fixtures. Synthetic samplers are built in the co-rotating frame of `axes`, so the
 * expected q class and harmonic index are known analytically. A left-handed caller frame with an
 * offset origin is used on purpose: frameOf must rebuild a right-handed (u1, u2, n̂).
 */
const LH: Axes = { origin: { x: 1, y: -2, z: 3 }, e1: { x: 1, y: 0, z: 0 }, e2: { x: 0, y: 0, z: 1 }, n: { x: 0, y: 1, z: 0 } };
const RH: Axes = { origin: { x: 0, y: 0, z: 0 }, e1: { x: 1, y: 0, z: 0 }, e2: { x: 0, y: 1, z: 0 }, n: { x: 0, y: 0, z: 1 } };

type Mode = { m: number; c: "rho" | "phi" | "z"; re: number; im: number };

function synthetic(axes: Axes, modes: Mode[], cartesian = false): Sampler {
  const f = frameOf(axes);
  return (p) => {
    const r = { x: p.x - f.o.x, y: p.y - f.o.y, z: p.z - f.o.z };
    const z = r.x * f.n.x + r.y * f.n.y + r.z * f.n.z;
    const a = r.x * f.u1.x + r.y * f.u1.y + r.z * f.u1.z;
    const b = r.x * f.u2.x + r.y * f.u2.y + r.z * f.u2.z;
    const phi = Math.atan2(b, a);
    const rho = Math.hypot(a, b);
    const rh = { x: Math.cos(phi) * f.u1.x + Math.sin(phi) * f.u2.x, y: Math.cos(phi) * f.u1.y + Math.sin(phi) * f.u2.y, z: Math.cos(phi) * f.u1.z + Math.sin(phi) * f.u2.z };
    const ph = { x: -Math.sin(phi) * f.u1.x + Math.cos(phi) * f.u2.x, y: -Math.sin(phi) * f.u1.y + Math.cos(phi) * f.u2.y, z: -Math.sin(phi) * f.u1.z + Math.cos(phi) * f.u2.z };
    const v: CV = { xr: 0, xi: 0, yr: 0, yi: 0, zr: 0, zi: 0 };
    for (const md of modes) {
      const amp = (rho / 10) ** Math.abs(md.m) * Math.exp(-(z * z) / 400);
      const cr = Math.cos(md.m * phi);
      const ci = Math.sin(md.m * phi);
      const re = amp * (md.re * cr - md.im * ci);
      const im = amp * (md.re * ci + md.im * cr);
      const u = cartesian ? (md.c === "rho" ? f.u1 : md.c === "phi" ? f.u2 : f.n) : md.c === "rho" ? rh : md.c === "phi" ? ph : f.n;
      v.xr += re * u.x;
      v.xi += im * u.x;
      v.yr += re * u.y;
      v.yi += im * u.y;
      v.zr += re * u.z;
      v.zi += im * u.z;
    }
    return { E: v, B: v };
  };
}

const R = 48;
const FREQ = 1e8;
const P = solveDipoleMoment(100, FREQ, 30);

function ring(phasesDeg: number[], axes: Axes = RH, pol: "normal" | "inplane" = "normal"): Dipole[] {
  const f = frameOf(axes);
  return [0, 1, 2].map((k) => {
    const a = DELTA * k;
    const r = { x: Math.cos(a) * f.u1.x + Math.sin(a) * f.u2.x, y: Math.cos(a) * f.u1.y + Math.sin(a) * f.u2.y, z: Math.cos(a) * f.u1.z + Math.sin(a) * f.u2.z };
    const u = pol === "normal" ? f.n : f.u1;
    return { x: R * r.x, y: R * r.y, z: R * r.z, ux: u.x, uy: u.y, uz: u.z, pAmp: P, phase: (phasesDeg[k] * Math.PI) / 180, dark: false };
  });
}

describe("q-class decomposition (CC-R1B)", () => {
  it("recovers single synthetic modes in the class m mod 3, with exact projector algebra", () => {
    for (const [mode, q] of [
      [{ m: 1, c: "phi", re: 1, im: 0 }, "1"],
      [{ m: -2, c: "z", re: 0, im: 2 }, "1"],
      [{ m: 3, c: "rho", re: 0.3, im: -1 }, "0"],
      [{ m: -1, c: "phi", re: 1, im: 1 }, "-1"],
      [{ m: 2, c: "z", re: 1, im: 0 }, "-1"],
    ] as const) {
      const d = qDecompose(synthetic(LH, [mode]), LH, 20, null);
      expect(d.evaluated).toBe(true);
      for (const s of [d.E, d.B]) {
        expect(s.weights[q]).toBeGreaterThan(1 - 1e-12);
        expect(s.pure).toBe(true);
        expect(s.reconstruction).toBeLessThan(1e-12);
        expect(s.idempotence).toBeLessThan(1e-12);
        expect(s.orthogonality).toBeLessThan(1e-12);
      }
      expect(qOfM(mode.m)).toBe(Number(q));
      expect(d.disagreement).toBe(false);
    }
  });

  it("projects a mixed field onto all three classes and reconstructs it", () => {
    const s = synthetic(LH, [
      { m: 0, c: "z", re: 1, im: 0 },
      { m: 1, c: "rho", re: 1, im: 1 },
      { m: 2, c: "phi", re: 0.5, im: 0 },
    ]);
    const d = qDecompose(s, LH, 20, null);
    const w = d.B.weights;
    expect(w["0"]).toBeGreaterThan(0.05);
    expect(w["1"]).toBeGreaterThan(0.05);
    expect(w["-1"]).toBeGreaterThan(0.05);
    expect(w["0"] + w["1"] + w["-1"]).toBeCloseTo(1, 12);
    expect(d.B.reconstruction).toBeLessThan(1e-12);
    expect(d.B.orthogonality).toBeLessThan(1e-12);
    expect(d.B.pure).toBe(false);
    expect(d.text).toMatch(/not field energies/);
  });

  it("rotates the vector, not only the point: a uniform Cartesian field is q = ±1, not q = 0", () => {
    const d = qDecompose(synthetic(LH, [{ m: 0, c: "rho", re: 1, im: 0 }], true), LH, 20, null);
    expect(d.B.weights["0"]).toBeLessThan(1e-12);
    expect(d.B.weights["1"]).toBeCloseTo(0.5, 10);
    expect(d.B.weights["-1"]).toBeCloseTo(0.5, 10);
  });

  it("reports nothing for a zero field instead of inventing a class", () => {
    const zero: Sampler = () => ({ E: { xr: 0, xi: 0, yr: 0, yi: 0, zr: 0, zi: 0 }, B: { xr: 0, xi: 0, yr: 0, yi: 0, zr: 0, zi: 0 } });
    const d = qDecompose(zero, RH, 20, null);
    expect(d.evaluated).toBe(false);
    expect(d.B.dominant).toBeNull();
    expect(d.text).toMatch(/not evaluated/);
    const dark = ring([0, 120, 240]).map((x) => ({ ...x, dark: true }));
    expect(qDecompose(kernelSampler(dark, FREQ), RH, R, dark).evaluated).toBe(false);
  });

  it("follows the emitter winding on the kernel: reversal swaps q = +1 and q = −1, E and B agree", () => {
    const fwd = qDecompose(kernelSampler(ring([0, 120, 240]), FREQ), RH, R, ring([0, 120, 240]));
    const rev = qDecompose(kernelSampler(ring([0, 240, 120]), FREQ), RH, R, ring([0, 240, 120]));
    const eq = qDecompose(kernelSampler(ring([0, 0, 0]), FREQ), RH, R, ring([0, 0, 0]));
    expect(fwd.B.weights["1"]).toBeGreaterThan(1 - 1e-9);
    expect(fwd.E.weights["1"]).toBeGreaterThan(1 - 1e-9);
    expect(rev.B.weights["-1"]).toBeGreaterThan(1 - 1e-9);
    expect(rev.E.weights["-1"]).toBeGreaterThan(1 - 1e-9);
    expect(eq.B.weights["0"]).toBeGreaterThan(1 - 1e-9);
    expect(fwd.disagreement || rev.disagreement || eq.disagreement).toBe(false);
  });

  it("flipping the axis direction relabels q → −q for the same sources (handedness is explicit)", () => {
    const d = ring([0, 120, 240]);
    const flipped: Axes = { ...RH, e2: { x: 0, y: -1, z: 0 }, n: { x: 0, y: 0, z: -1 } };
    const a = qDecompose(kernelSampler(d, FREQ), RH, R, d);
    const b = qDecompose(kernelSampler(d, FREQ), flipped, R, d);
    expect(a.B.weights["1"]).toBeGreaterThan(1 - 1e-9);
    expect(b.B.weights["-1"]).toBeGreaterThan(1 - 1e-9);
  });

  it("makes E/B disagreement visible for in-plane polarization", () => {
    const d = ring([0, 120, 240], RH, "inplane");
    const r = qDecompose(kernelSampler(d, 1e4), RH, R, d);
    expect(r.B.weights["1"]).toBeLessThan(1e-9);
    expect(r.disagreement).toBe(true);
    expect(r.disagreementText).toMatch(/E and B disagree/);
  });
});

describe("angular harmonic spectra on rings (CC-R1B)", () => {
  it("recovers single and mixed synthetic coefficients a_m in the co-rotating basis (e^{+jmφ} synthesis)", () => {
    const modes: Mode[] = [
      { m: 0, c: "z", re: 1, im: 0 },
      { m: 1, c: "rho", re: 1, im: 1 },
      { m: -2, c: "phi", re: 0, im: 0.5 },
    ];
    const ringSpec = { rho: 0.5, z: 0 };
    const sp = ringSpectrum(synthetic(LH, modes), LH, 20, ringSpec, { N: 64, halo: 0, dipoles: null });
    expect(sp.method).toBe("fft");
    expect(sp.M).toBe(31);
    const rhoAbs = 0.5 * 20;
    for (const md of modes) {
      const s = sp.B[md.c];
      const i = s.m.indexOf(md.m);
      const amp = (rhoAbs / 10) ** Math.abs(md.m);
      expect(s.re[i]).toBeCloseTo(md.re * amp, 12);
      expect(s.im[i]).toBeCloseTo(md.im * amp, 12);
    }
    let other = 0;
    for (const c of ["rho", "phi", "z"] as const) {
      const s = sp.B[c];
      for (let i = 0; i < s.m.length; i++) if (!modes.some((md) => md.c === c && md.m === s.m[i])) other = Math.max(other, Math.hypot(s.re[i], s.im[i]));
    }
    expect(other).toBeLessThan(1e-14);
    expect(sp.offSample.B).toBeLessThan(1e-12);
  });

  it("puts every resolved kernel harmonic in class m ≡ q (mod 3), and Cartesian components do not obey it", () => {
    const d = ring([0, 120, 240]);
    const s = kernelSampler(d, 1e7);
    const res = resolvedRingSpectrum(s, RH, R, { rho: 0.7, z: 0 }, suggestN(1e7, R, 0.7), 7, d);
    expect(res.converged.B).toBe(true);
    for (const l of res.B) if (l.fraction > 1e-12) expect(qOfM(l.m)).toBe(1);
    expect(res.classPower.B["1"]).toBeGreaterThan(1 - 1e-12);
    // Cartesian x component of B on the same ring: power at m with m mod 3 ≠ 1 appears.
    const N = 256;
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    for (let k = 0; k < N; k++) {
      const g = ringPoint(RH, { rho: 0.7, z: 0 }, R, (k / N) * 2 * Math.PI);
      const v = compOf(s(g.p)!.B, { x: 1, y: 0, z: 0 });
      re[k] = v.re;
      im[k] = v.im;
    }
    fft(re, im);
    let wrong = 0;
    let all = 0;
    for (let k = 0; k < N; k++) {
      const m = k <= N / 2 ? k : k - N;
      const p = re[k] ** 2 + im[k] ** 2;
      all += p;
      if (qOfM(m) !== 1) wrong += p;
    }
    expect(wrong / all).toBeGreaterThan(0.1);
  });

  it("masked rings use least squares on valid samples only; zero filling would manufacture structure", () => {
    const s = synthetic(RH, [{ m: 1, c: "phi", re: 1, im: 0 }]);
    // A fake source on the ring masks a 7 m arc of the ρ = 0.5·20 m ring.
    const blocker: Dipole[] = [{ x: 10, y: 0, z: 0, ux: 0, uy: 0, uz: 1, pAmp: 1, phase: 0, dark: false }];
    const sp = ringSpectrum(s, RH, 20, { rho: 0.5, z: 0 }, { N: 64, halo: 7, dipoles: blocker });
    expect(sp.method).toBe("lsq");
    expect(sp.masked).toBeGreaterThan(0);
    expect(sp.note).toMatch(/not filled/);
    let spurious = 0;
    for (const c of ["rho", "phi", "z"] as const) {
      const t = sp.B[c];
      for (let i = 0; i < t.m.length; i++) if (!(c === "phi" && t.m[i] === 1)) spurious = Math.max(spurious, Math.hypot(t.re[i], t.im[i]));
    }
    // Normal-equation conditioning with a gap costs a few digits; the bound is still far below the zero-fill leakage.
    expect(spurious).toBeLessThan(1e-8);
    // Contrast: zero-fill the masked samples and FFT. Power leaks into every class.
    const N = 64;
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    for (let k = 0; k < N; k++) {
      const g = ringPoint(RH, { rho: 0.5, z: 0 }, 20, (k / N) * 2 * Math.PI);
      if (Math.hypot(g.p.x - 10, g.p.y, g.p.z) < 7) continue;
      const v = compOf(s(g.p)!.B, g.phiHat);
      re[k] = v.re;
      im[k] = v.im;
    }
    fft(re, im);
    let off = 0;
    let all = 0;
    for (let k = 0; k < N; k++) {
      const m = k <= N / 2 ? k : k - N;
      const p = re[k] ** 2 + im[k] ** 2;
      all += p;
      if (qOfM(m) !== 1) off += p;
    }
    expect(off / all).toBeGreaterThan(0.01);
  });

  it("does not present unresolved lines as measured: an undersampled ring is not converged", () => {
    const d = ring([0, 120, 240]);
    const s = kernelSampler(d, 1e8);
    const coarse = resolvedRingSpectrum(s, RH, R, { rho: 0.7, z: 0 }, 32, 7, d);
    expect(coarse.converged.B).toBe(false);
    const fine = resolvedRingSpectrum(s, RH, R, { rho: 0.7, z: 0 }, suggestN(1e8, R, 0.7), 7, d);
    expect(fine.converged.B).toBe(true);
    expect(dominantHarmonics(fine.B).every((l) => l.resolved)).toBe(true);
    expect(fine.m95.B).toBeGreaterThan(40);
  });

  it("returns no spectrum when nearly the whole ring is excluded", () => {
    const d = ring([0, 120, 240]);
    const sp = ringSpectrum(kernelSampler(d, FREQ), RH, R, { rho: 1, z: 0 }, { N: 16, halo: 40, dipoles: d });
    expect(sp.method).toBe("none");
    expect(sp.note).toMatch(/not evaluated/);
  });

  it("keeps every sample point that the spectra use outside the source halo", () => {
    const d = ring([0, 120, 240]);
    const pts: Vec[] = [];
    const sampler: Sampler = (p) => {
      pts.push(p);
      return kernelSampler(d, FREQ)(p);
    };
    ringSpectrum(sampler, RH, R, { rho: 1, z: 0 }, { N: 64, halo: 7, dipoles: d });
    for (const p of pts) for (const s of d) expect(Math.hypot(p.x - s.x, p.y - s.y, p.z - s.z)).toBeGreaterThanOrEqual(7);
  });
});
