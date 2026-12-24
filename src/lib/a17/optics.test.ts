import { describe, expect, it } from "vitest";
import { brownForward, brownZero } from "./kernel";
import { familyModel, assembleModel, opticalForward, opticalInverse, mappingReport, warpRaster, scaleModel, panToPlace, centersFor, convexityCue, transformationChain, radialTangential, IDENTITY_AFFINE, isIdentityModel, type OpticalModel } from "./optics";
import { HISTORICAL_LOO_KM, MEASURED_LIMB, OPTICAL_EVIDENCE } from "./provenance";
import { NASA_ARCHIVAL, NASA_SVS } from "./plates";
import { fitCamera } from "./viewport";

const W = 3600;
const H = 3600;

function model(family: Parameters<typeof familyModel>[0], w = W, h = H): OpticalModel {
  return familyModel(family, w, h);
}

describe("optical families", () => {
  it("matches brownForward when the extra terms are idle", () => {
    const m = model("barrel");
    const p = { x: 2400, y: 1900 };
    expect(opticalForward(p, m)).toEqual(brownForward(p, m.brown));
  });

  it("keeps a rectilinear plate identical", () => {
    const m = model("rectilinear");
    expect(isIdentityModel(m)).toBe(true);
    expect(opticalForward({ x: 10, y: 20 }, m)).toEqual({ x: 10, y: 20 });
    const report = mappingReport(m, W, H);
    expect(report.maxDisplacementPx).toBe(0);
    expect(report.checkerRms).toBe(0);
    expect(report.invertible).toBe(true);
  });

  it("pulls a barrel inward and pushes a pincushion outward", () => {
    const p = { x: 2800, y: 1800 };
    const barrel = opticalForward(p, model("barrel"));
    const pinch = opticalForward(p, model("pincushion"));
    const c = 1800;
    const r = (q: { x: number; y: number }) => Math.hypot(q.x - c, q.y - c);
    expect(r(barrel)).toBeLessThan(r(p));
    expect(r(pinch)).toBeGreaterThan(r(p));
    const edge = radialTangential(p, model("barrel"));
    expect(edge!.radial).toBeLessThan(1);
  });

  it("changes the sign of a mustache warp inside the frame", () => {
    const m = model("mustache");
    const inner = opticalForward({ x: 1800 + 400, y: 1800 }, m);
    const outer = opticalForward({ x: 1800 + 1700, y: 1800 }, m);
    const pull = Math.hypot(inner.x - 1800, inner.y - 1800) - 400;
    const push = Math.hypot(outer.x - 1800, outer.y - 1800) - 1700;
    expect(pull * push).toBeLessThan(0);
    expect(mappingReport(m, W, H).invertible).toBe(true);
  });

  it("moves a tangential point off the radius", () => {
    const m = model("tangential");
    const q = opticalForward({ x: 2600, y: 1800 }, m);
    expect(Math.abs(q.y - 1800)).toBeGreaterThan(1);
    expect(mappingReport(m, W, H).invertible).toBe(true);
  });

  it("shears a film-and-scan grid without a lens term", () => {
    const m = model("film-scan");
    expect(m.brown.k1).toBe(0);
    expect(m.brown.p1).toBe(0);
    const q = opticalForward({ x: 2000, y: 2000 }, m);
    expect(q.x).not.toBe(2000);
    expect(mappingReport(m, W, H).invertible).toBe(true);
  });

  it("round-trips every demonstration and rejects a fold", () => {
    for (const family of ["rectilinear", "barrel", "pincushion", "mustache", "tangential", "film-scan"] as const) {
      const m = model(family);
      const p = { x: 2300, y: 1400 };
      const back = opticalInverse(opticalForward(p, m), m);
      expect(back, family).not.toBeNull();
      expect(Math.hypot(back!.x - p.x, back!.y - p.y)).toBeLessThan(1e-3);
      expect(mappingReport(m, W, H).invertible, family).toBe(true);
    }
    const folded = assembleModel({
      family: "experimental",
      brown: { ...brownZero(1800, 1800, 1800), k1: -3 },
      fx: 1800,
      fy: 1800,
      affine: IDENTITY_AFFINE,
      width: W,
      height: H,
    });
    expect(mappingReport(folded, W, H).invertible).toBe(false);
    expect(folded.authority).not.toBe("rectilinear-assumption");
  });
});

describe("raster and landmarks", () => {
  it("does not touch the source buffer or its dimensions", () => {
    const data = new Uint8ClampedArray(16 * 16 * 4);
    data[0] = 9;
    const before = data.slice();
    const warped = warpRaster({ width: 16, height: 16, data }, model("barrel", 16, 16));
    expect(Array.from(data)).toEqual(Array.from(before));
    expect(warped.width).toBe(16);
    expect(warped.height).toBe(16);
    expect(warped.rejected).toBe(false);
  });

  it("copies an identity raster exactly", () => {
    const data = new Uint8ClampedArray(8 * 8 * 4);
    data[5] = 40;
    const warped = warpRaster({ width: 8, height: 8, data }, model("rectilinear", 8, 8));
    expect(Array.from(warped.data)).toEqual(Array.from(data));
    expect(warped.invalid).toBe(0);
  });

  it("keeps a translated landmark on the same source pixel", () => {
    const width = 12;
    const height = 8;
    const data = new Uint8ClampedArray(width * height * 4).fill(255);
    const paint = (x: number, y: number) => {
      const o = (y * width + x) * 4;
      data[o] = 200;
      data[o + 1] = 10;
      data[o + 2] = 10;
      data[o + 3] = 255;
    };
    paint(7, 4);
    const m = assembleModel({
      family: "experimental",
      brown: brownZero(width / 2, height / 2, 4),
      fx: 4,
      fy: 4,
      affine: { ...IDENTITY_AFFINE, tx: 2 },
      width,
      height,
    });
    const warped = warpRaster({ width, height, data }, m);
    const native = { x: 7.5, y: 4.5 };
    const ideal = opticalInverse(native, m)!;
    const ix = Math.round(ideal.x - 0.5);
    const iy = Math.round(ideal.y - 0.5);
    const o = (iy * width + ix) * 4;
    expect(warped.data[o]).toBe(200);
    expect(warped.data[o + 1]).toBe(10);
  });

  it("refuses a non-invertible raster instead of inventing one", () => {
    const data = new Uint8ClampedArray(32 * 32 * 4).fill(255);
    const m = assembleModel({
      family: "experimental",
      brown: { ...brownZero(16, 16, 16), k1: -3 },
      fx: 16,
      fy: 16,
      affine: IDENTITY_AFFINE,
      width: 32,
      height: 32,
    });
    const warped = warpRaster({ width: 32, height: 32, data }, m);
    expect(warped.rejected).toBe(true);
    expect(warped.data.every((v) => v === 0)).toBe(true);
  });

  it("scales the model the way a preview raster scales the plate", () => {
    const m = model("barrel");
    const p = { x: 2500, y: 1600 };
    const full = opticalForward(p, m);
    const s = 0.25;
    const small = opticalForward({ x: p.x * s, y: p.y * s }, scaleModel(m, s));
    expect(small.x).toBeCloseTo(full.x * s, 6);
    expect(small.y).toBeCloseTo(full.y * s, 6);
  });
});

describe("native frame", () => {
  it("keeps the principal point on the scan center and off the Earth", () => {
    const archival = centersFor("nasa-archival", 4579, 4579, { x: 2289.5, y: 2289.5 });
    expect(archival.principal).toEqual(archival.scan);
    expect(archival.film).toBeNull();
    expect(Math.hypot(archival.principal.x - archival.earth!.x, archival.principal.y - archival.earth!.y)).toBeGreaterThan(20);
    const svs = centersFor("nasa-svs-30613", 3600, 3600, { x: 1800, y: 1800 });
    const offset = Math.hypot(svs.scan.x - svs.earth!.x, svs.scan.y - svs.earth!.y);
    expect(offset).toBeGreaterThan(1);
    expect(offset).toBeLessThan(15);
  });

  it("does not invent an Earth center for a strange size", () => {
    expect(centersFor("nasa-svs-30613", 1920, 1920, { x: 960, y: 960 }).earth).toBeNull();
  });

  it("pans the display onto the limb without changing zoom", () => {
    const domain = { minX: 0, minY: 0, maxX: 3600, maxY: 3600, yDown: true as const };
    const camera = fitCamera();
    const earth = { x: MEASURED_LIMB["nasa-svs-30613"].cx, y: MEASURED_LIMB["nasa-svs-30613"].cy };
    const next = panToPlace(domain, 800, 600, camera, earth, { x: 400, y: 300 });
    expect(next.zoom).toBe(camera.zoom);
    expect(next.panX).not.toBe(0);
    const framed = panToPlace(domain, 800, 600, next, earth, { x: 400, y: 300 });
    expect(framed.panX).toBeCloseTo(next.panX, 6);
  });

  it("records an unknown crop and refuses a historical calibration", () => {
    const m = model("barrel");
    const chain = transformationChain({
      kind: "nasa-svs-30613",
      sha256: NASA_SVS.sha256,
      width: 3600,
      height: 3600,
      model: m,
      analyticalFrame: "corrected",
      correctionApplied: true,
      earthDisplay: true,
      zoom: 1.4,
      panX: 12,
      panY: -4,
    });
    expect(chain.publicationCrop.known).toBe(false);
    expect(chain.publicationCrop.applied).toBe(false);
    expect(chain.optical.historicallyCalibrated).toBe(false);
    expect(chain.optical.authority).toBe("experimental-demonstration");
    expect(chain.display.analytical).toBe(false);
    expect(chain.display.earthCentered).toBe(true);
    expect(chain.centers.earth && chain.centers.earth.analytical).toBe(false);
    expect(chain.centers.principal.role).toBe("assumed-scan-center");
    expect(chain.source.sha256).toBe(NASA_SVS.sha256);
    expect(chain.historicalLooKm).toBe(418.8);
    expect(chain.source.bytesModified).toBe(false);
  });
});

describe("what a warp is not", () => {
  it("does not treat lens distortion as a convexity result", () => {
    const cue = convexityCue(model("barrel"));
    expect(cue.rows.map((row) => row.cap)).toEqual(["convex", "concave", "plane"]);
    expect(cue.rows[0]!.H).toBeCloseTo(0.5, 6);
    expect(cue.rows[1]!.H).toBeCloseTo(-0.5, 6);
    expect(cue.rows[2]!.H).toBeCloseTo(0, 6);
    expect(cue.rows.every((row) => row.radiusRatio < 1)).toBe(true);
    expect(cue.sameDirection).toBe(true);
    expect(cue.statement.toLowerCase()).not.toContain("enhances convexity");
    expect(cue.statement).toContain("Hollow Genius");
    expect(cue.statement).toContain("Sagan");
  });

  it("keeps the evidence ledger from calling a demonstration a calibration", () => {
    expect(OPTICAL_EVIDENCE.find((item) => item.id === "distortion-coefficients")!.klass).toBe("unknown");
    expect(OPTICAL_EVIDENCE.find((item) => item.id === "full-gate")!.klass).toBe("unknown");
    expect(OPTICAL_EVIDENCE.find((item) => item.id === "not-biogon")!.value).toContain("Not used");
    expect(HISTORICAL_LOO_KM).toBe(418.8);
    expect(NASA_ARCHIVAL.sha256).toBe("cb4c3d2da98ee72130ebfd2ea472fc84ede6726002c2a8c9cabd86e4deea9f0f");
    expect(NASA_SVS.sha256).toBe("366c491fe1731be3f5dd2f511e2cb96a7eb9f61a0c34d69c1f4721cbd6f980fd");
  });
});
