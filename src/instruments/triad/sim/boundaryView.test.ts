/**
 * CC-R2-C2 The Boundary — view-model checks: the presets reproduce their defining physics, the ledger closes
 * independently, the display mask behaves, and the Boundary modules stay isolated from the engine.
 */
import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { BOUNDARY_PRESETS, boundaryView, phaseQualityGrid, presetState, DEFAULT_BOUNDARY_STATE } from "./boundaryView";

const close = (a: number, b: number, tol: number, msg = "") => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} vs ${b} (tol ${tol})`);

describe("The Boundary presets", () => {
  it("1 invisible boundary: R = 0, T = 1", () => {
    const v = boundaryView(presetState("invisible"), 24);
    close(v.sol.R, 0, 1e-28);
    close(v.sol.T, 1, 1e-13);
  });
  it("2 Brewster window (TM, slab): R ≈ 0 at both faces", () => {
    const v = boundaryView(presetState("brewster"), 24);
    assert.ok(v.sol.R < 1e-28, `R = ${v.sol.R}`);
    close(v.sol.T, 1, 1e-12);
  });
  it("3 TIR: R = 1, T = 0, finite evanescent field", () => {
    const v = boundaryView(presetState("tir"), 40);
    close(v.sol.R, 1, 1e-13);
    close(v.sol.T, 0, 1e-13);
    const g = v.grid!;
    // the transmitted panel holds a non-zero (evanescent) field
    assert.ok(Math.max(...g.eTra) > 0.1);
  });
  it("4 resonant slab: T = 1", () => {
    const v = boundaryView(presetState("resonant"), 24);
    close(v.sol.T, 1, 1e-12);
  });
  it("5 absorbing slab: R + T + A closes with A from volumetric quadrature", () => {
    const v = boundaryView(presetState("absorbing"), 24);
    const L = v.ledger!;
    assert.ok(L.sumA > 0.05);
    assert.ok(Math.abs(L.closure) < 1e-12, `closure ${L.closure}`);
    assert.ok(Math.abs(L.layers[0].residual) < 1e-12);
  });
  it("6 evanescent barrier: 0 < T < 1 although the gap supports no propagating wave", () => {
    const v = boundaryView(presetState("evanescent"), 24);
    assert.ok(v.sol.T > 0.01 && v.sol.T < 1);
    close(v.sol.R + v.sol.T, 1, 1e-12);
  });
  it("7 provisional Drude presets: ε filled from the provisional model, lossy, ledger closes; humid < dry loss", () => {
    const dry = presetState("drude-dry");
    const hum = presetState("drude-humid");
    for (const s of [dry, hum]) {
      assert.ok(Number.isFinite(s.epsRe) && s.epsIm > 0);
      const v = boundaryView(s, 16);
      assert.ok(v.ok);
      assert.ok(Math.abs(v.ledger!.closure) < 2e-9, `closure ${v.ledger!.closure}`);
      assert.match(v.provenance, /PROVISIONAL/);
    }
    assert.ok(hum.epsIm < dry.epsIm);
  });
  it("every preset is labelled as a reference, not the engine operating point; the banner is carried", () => {
    for (const p of BOUNDARY_PRESETS) {
      const v = boundaryView(presetState(p.id), 12);
      assert.match(v.provenance, /not the engine operating point/);
      assert.equal(v.banner.length, 3);
      for (const r of v.residuals) assert.ok(r.eT < 1e-12 && r.hT < 1e-12, `${p.id} BC residual`);
    }
    assert.equal(DEFAULT_BOUNDARY_STATE.preset, "absorbing");
  });
  it("refusals propagate (active medium) without throwing", () => {
    const v = boundaryView({ ...presetState("absorbing"), preset: "custom", epsIm: -0.1 }, 12);
    // stackOf forces passivity: |ε″| is used, so a negative loss input is coerced, not refused
    assert.ok(v.ok);
    const w = boundaryView({ ...presetState("absorbing"), preset: "custom", thetaDeg: 95 }, 12);
    assert.equal(w.ok, false);
    assert.ok(w.refused);
    assert.equal(w.grid, null);
  });
});

describe("Boundary display mask", () => {
  it("standing-wave nodes are masked as low amplitude, a travelling wave is not", () => {
    const nx = 64, nz = 64;
    const re = new Float64Array(nx * nz), im = new Float64Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = 0.25 * j; re[j * nx + i] = Math.cos(k); im[j * nx + i] = Math.sin(k); }
    const q = phaseQualityGrid(re, im, nx, nz);
    assert.equal(q.reduce((a, b) => a + (b ? 1 : 0), 0), 0);
    // exact node: standing wave sin(kz) with nodes on grid rows
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { re[j * nx + i] = Math.sin((Math.PI * j) / 8); im[j * nx + i] = 0; }
    const q2 = phaseQualityGrid(re, im, nx, nz);
    assert.equal(q2[8 * nx + 10], 1);
    assert.equal(q2[4 * nx + 10], 0);
  });
  it("evanescent decay over many decades is not masked (the floor is local)", () => {
    const nx = 40, nz = 200;
    const re = new Float64Array(nx * nz), im = new Float64Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = Math.exp(-0.3 * j); re[j * nx + i] = a * Math.cos(0.2 * i); im[j * nx + i] = a * Math.sin(0.2 * i); }
    const q = phaseQualityGrid(re, im, nx, nz);
    assert.equal(q.reduce((a, b) => a + (b ? 1 : 0), 0), 0);
  });
});

describe("Boundary isolation", () => {
  it("the engine, field and topology modules do not import the boundary modules", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    // CC-R2-C3: the finite-region modules are L-B material modules and join the isolated set
    const boundary = /from\s+["']\.\/(interface|dipoleBoundary|boundaryView|mie|volumeIntegral|finiteRegion|finiteRegionDiagnostics|finiteRegionCompare|finiteRegionView|thermal|constitutiveSnapshot|livingContinuum)["']/;
    const offenders: string[] = [];
    for (const f of readdirSync(here)) {
      if (!f.endsWith(".ts") || f.endsWith(".test.ts")) continue;
      if (["interface.ts", "dipoleBoundary.ts", "boundaryView.ts", "bureau.ts", "domains.ts", "mie.ts", "volumeIntegral.ts", "finiteRegion.ts", "finiteRegionDiagnostics.ts", "finiteRegionCompare.ts", "finiteRegionView.ts", "thermal.ts", "constitutiveSnapshot.ts", "livingContinuum.ts"].includes(f)) continue;
      if (boundary.test(readFileSync(join(here, f), "utf8"))) offenders.push(f);
    }
    assert.deepEqual(offenders, []);
    // the boundary modules themselves never import the engine
    for (const f of ["interface.ts", "dipoleBoundary.ts", "boundaryView.ts", "mie.ts", "volumeIntegral.ts", "finiteRegion.ts", "finiteRegionDiagnostics.ts", "finiteRegionCompare.ts", "finiteRegionView.ts", "thermal.ts", "constitutiveSnapshot.ts", "livingContinuum.ts"]) assert.doesNotMatch(readFileSync(join(here, f), "utf8"), /from\s+["']\.\/engine["']/);
  });
});

describe("Boundary ride registration", () => {
  it("The Boundary is a supporting experiment reading L-F, L-M, L-B; all rides keep an access route; no L-S/L-T coupling", async () => {
    const { RIDE_DOMAINS, RIDE_ACCESS, DOMAINS } = await import("./domains");
    const b = RIDE_DOMAINS.find((r) => r.id === "the-boundary")!;
    assert.equal(b.role, "supporting experiment");
    assert.deepEqual(b.reads, ["L-F", "L-M", "L-B"]);
    assert.match(b.mustLabel, /PLANAR INTERFACES ONLY/);
    for (const r of RIDE_DOMAINS) assert.ok(RIDE_ACCESS[r.id], r.id);
    for (const id of ["parting-the-waters", "temporal-crystal"] as const) {
      const r = RIDE_DOMAINS.find((x) => x.id === id)!;
      assert.ok(!r.reads.includes("L-B") && !r.reads.includes("L-F") && !r.reads.includes("L-M"));
    }
    const lb = DOMAINS.find((d) => d.id === "L-B")!;
    assert.ok(lb.modules.some((m) => m.startsWith("interface.ts")));
    assert.match(lb.note, /no boundary enters the engine/);
  });
});
