import { describe, expect, it } from "vitest";
import { brownZero } from "./kernel";
import { geographicGrid } from "./fabric";
import { computePlate } from "./field";
import { HISTORICAL_POINTS } from "./presets";
import {
  DEFAULT_EXPERIMENT,
  DEFORMATION_REFERENCE_KM,
  EXPERIMENTS,
  OPENING_VISUAL,
  REVERSAL_GLYPH_COLOR,
  applyRecipe,
  enabledOverlays,
  experimentById,
  glyphGain,
  glyphStroke,
  matchesRecipe,
  matchingExperiment,
  spacingDisclosure,
  stageLegendKind,
  type ExperimentVisual,
} from "./experiments";

const base: ExperimentVisual = {
  plateMode: "both",
  showGraticule: true,
  showChecker: true,
  showDots: true,
  showEllipses: true,
  showAxes: true,
  ellipseFill: false,
  showField: true,
  contours: false,
  showHull: true,
  showDeform: false,
  showGlyphs: false,
  glyphScale: "absolute",
  glyphSize: 16,
  glyphRadius: 100,
  glyphOpacity: 0.92,
  glyphColor: "#d1242f",
  glyphOutline: true,
  glyphAxes: false,
  lonStep: 2,
  latStep: 2,
  fabricOpacity: 0.48,
  lineWeight: 1.4,
  dotSize: 48,
  tissotMetric: "wgs84",
  tissotScale: "absolute",
  tissotRadius: 600,
  ellipseOpacity: 0.9,
  ellipseColor: "#e6c36a",
  fieldOpacity: 0.62,
  surface: "residual",
  quantity: "H",
};

function historicalSpan() {
  const lons = HISTORICAL_POINTS.map((p) => p.lon);
  const lats = HISTORICAL_POINTS.map((p) => p.lat);
  return {
    lon0: Math.min(...lons) - 1,
    lon1: Math.max(...lons) + 1,
    lat0: Math.min(...lats) - 0.8,
    lat1: Math.max(...lats) + 0.8,
  };
}

describe("quick experiments", () => {
  it("gives each preset one picture and turns the others off", () => {
    expect(EXPERIMENTS.map((item) => item.id)).toEqual([
      "deformation",
      "photograph",
      "graticule",
      "checkerboard",
      "dots",
      "tissot",
      "curvature",
    ]);
    expect(enabledOverlays(experimentById("deformation").recipe)).toEqual(["showChecker", "showGlyphs"]);
    expect(enabledOverlays(experimentById("photograph").recipe)).toEqual([]);
    expect(enabledOverlays(experimentById("graticule").recipe)).toEqual(["showGraticule"]);
    expect(enabledOverlays(experimentById("checkerboard").recipe)).toEqual(["showGraticule", "showChecker"]);
    expect(enabledOverlays(experimentById("dots").recipe)).toEqual(["showDots"]);
    expect(enabledOverlays(experimentById("tissot").recipe)).toEqual(["showEllipses"]);
    expect(enabledOverlays(experimentById("curvature").recipe)).toEqual(["showField"]);
    for (const item of EXPERIMENTS) {
      expect(item.recipe.showAxes).toBe(false);
      expect(item.recipe.showDeform).toBe(false);
      expect(item.recipe.contours).toBe(false);
      expect(item.recipe.showHull).toBe(false);
      expect(item.recipe.showEllipses === true).toBe(item.id === "tissot");
      expect(item.recipe.showGlyphs === true).toBe(item.id === "deformation");
    }
  });

  it("opens on the deformation picture and keeps glyphs off the other presets", () => {
    const recipe = experimentById("deformation").recipe;
    expect(DEFAULT_EXPERIMENT).toBe("deformation");
    expect(matchesRecipe(OPENING_VISUAL, recipe)).toBe(true);
    expect(matchingExperiment(OPENING_VISUAL)).toBe("deformation");
    expect(recipe.plateMode).toBe("both");
    expect(recipe.showChecker).toBe(true);
    expect(recipe.showDots).toBe(false);
    expect(recipe.showGraticule).toBe(false);
    expect(recipe.showField).toBe(false);
    expect(recipe.contours).toBe(false);
    expect(recipe.showEllipses).toBe(false);
    expect(recipe.ellipseFill).toBe(false);
    expect(recipe.glyphAxes).toBe(true);
    expect(recipe.glyphOutline).toBe(true);
    expect(recipe.glyphScale).toBe("normalized");
    expect(recipe.glyphSize).toBe(6);
    expect(recipe.glyphRadius).toBe(DEFORMATION_REFERENCE_KM);
    expect(recipe.tissotMetric).toBe("wgs84");
    expect(recipe.lonStep).toBe(5);
    expect(recipe.latStep).toBe(5);
    expect(recipe.fabricOpacity).toBeGreaterThanOrEqual(0.55);
    expect(recipe.fabricOpacity).toBeLessThanOrEqual(0.6);
    expect(stageLegendKind(OPENING_VISUAL)).toBe("deformation");
    const forbidden = ["lambda", "k1", "k2", "cx", "points", "sha256", "zoom", "panX"];
    for (const item of EXPERIMENTS) {
      for (const key of forbidden) expect(item.recipe).not.toHaveProperty(key);
    }
  });

  it("draws a normalized glyph without changing the anisotropy it was given", () => {
    const wide = { sigmaMax: 4, sigmaMin: 2, anisotropy: 2 };
    const narrow = { sigmaMax: 8, sigmaMin: 2, anisotropy: 4 };
    const opts = { scale: "normalized" as const, sizePx: 6, radius: 100, metric: "wgs84" as const, platePerScreen: 0.25 };
    expect(wide.sigmaMax * glyphGain(wide, opts) * opts.platePerScreen).toBeCloseTo(6, 6);
    expect(narrow.sigmaMax * glyphGain(narrow, opts) * opts.platePerScreen).toBeCloseTo(6, 6);
    const absolute = glyphGain(wide, { ...opts, scale: "absolute", radius: 100 });
    expect(absolute).toBe(100_000);
    expect(glyphGain(narrow, { ...opts, scale: "absolute", radius: 100 })).toBe(absolute);
    expect(wide.anisotropy).toBe(2);
    const ordinary = glyphStroke("expected", "#d1242f");
    const reversed = glyphStroke("reversed", "#d1242f");
    expect(ordinary.color).toBe("#d1242f");
    expect(ordinary.dash).toEqual([]);
    expect(reversed.warning).toBe(true);
    expect(reversed.color).toBe(REVERSAL_GLYPH_COLOR);
    expect(reversed.color).not.toBe(ordinary.color);
    expect(reversed.dash.length).toBeGreaterThan(0);
    expect(glyphStroke("singular", "#d1242f").color).not.toBe("#d1242f");
  });

  it("starts the checkerboard at 3° and about 65% opacity, with a thin boundary", () => {
    const recipe = experimentById("checkerboard").recipe;
    expect(recipe.plateMode).toBe("both");
    expect(recipe.showChecker).toBe(true);
    expect(recipe.showDots).toBe(false);
    expect(recipe.showEllipses).toBe(false);
    expect(recipe.showField).toBe(false);
    expect(recipe.lonStep).toBe(3);
    expect(recipe.latStep).toBe(3);
    expect(recipe.fabricOpacity).toBeCloseTo(0.65);
    expect(recipe.lineWeight).toBeLessThan(1.2);
    const grid = geographicGrid({ ...historicalSpan(), lonStep: 3, latStep: 3 });
    expect(grid.coarsened).toBe(false);
    expect(grid.lonStep).toBe(3);
    expect(grid.latStep).toBe(3);
  });

  it("starts Tissot on WGS84, absolute scale, 150 km, 5°, and 80% opacity", () => {
    const recipe = experimentById("tissot").recipe;
    expect(recipe.plateMode).toBe("both");
    expect(recipe.tissotMetric).toBe("wgs84");
    expect(recipe.tissotScale).toBe("absolute");
    expect(recipe.tissotRadius).toBe(150);
    expect(recipe.lonStep).toBe(5);
    expect(recipe.latStep).toBe(5);
    expect(recipe.ellipseOpacity).toBeCloseTo(0.8);
    expect(recipe.showAxes).toBe(false);
    expect(recipe.showChecker).toBe(false);
    expect(recipe.showDots).toBe(false);
    expect(recipe.showField).toBe(false);
    const grid = geographicGrid({ ...historicalSpan(), lonStep: 5, latStep: 5 });
    expect(grid.coarsened).toBe(false);
    expect(grid.lonStep).toBe(5);
  });

  it("switches, diverges, resets, and restores without touching the fit", () => {
    const untouched = { lambda: 0.01, zoom: 1.4, panX: 12, selected: "hist-0" };
    let state = base;
    const before = state;
    state = applyRecipe(state, experimentById("checkerboard").recipe);
    expect(matchesRecipe(state, experimentById("checkerboard").recipe)).toBe(true);
    expect(matchingExperiment(state)).toBe("checkerboard");
    expect(state.showDots).toBe(false);
    expect(state.showField).toBe(false);
    expect(before.showChecker).toBe(true);
    const checker = state;
    state = applyRecipe(state, experimentById("tissot").recipe);
    expect(matchingExperiment(state)).toBe("tissot");
    expect(state.showChecker).toBe(false);
    expect(state.showEllipses).toBe(true);
    expect(state.tissotRadius).toBe(150);
    state = checker;
    state = { ...state, fabricOpacity: 0.2 };
    expect(matchesRecipe(state, experimentById("checkerboard").recipe)).toBe(false);
    expect(matchingExperiment(state)).toBeNull();
    state = applyRecipe(state, experimentById("checkerboard").recipe);
    expect(state.fabricOpacity).toBeCloseTo(0.65);
    expect(state.lonStep).toBe(3);
    state = before;
    expect(state.lonStep).toBe(2);
    expect(state.showHull).toBe(true);
    expect(untouched).toEqual({ lambda: 0.01, zoom: 1.4, panX: 12, selected: "hist-0" });
    expect("lambda" in experimentById("curvature").recipe).toBe(false);
    const curved = applyRecipe({ ...base, surface: "sphere", quantity: "K" }, experimentById("curvature").recipe);
    expect(curved.surface).toBe("residual");
    expect(curved.quantity).toBe("H");
    expect(curved.plateMode).toBe("photo");
    expect(stageLegendKind(curved)).toBe("curvature");
    expect(stageLegendKind(applyRecipe(base, experimentById("tissot").recipe))).toBe("tissot");
    expect(stageLegendKind(applyRecipe(base, experimentById("photograph").recipe))).toBe("none");
    expect(stageLegendKind(applyRecipe(base, experimentById("dots").recipe))).toBe("fabric");
  });

  it("states requested and effective spacing, including a coarsened grid", () => {
    expect(spacingDisclosure(3, 3, { lonStep: 3, latStep: 3 })).toBe("Requested 3° by 3°. Effective 3° by 3°.");
    expect(spacingDisclosure(0.25, 0.25, { lonStep: 1, latStep: 1 })).toMatch(/Effective 1° by 1°/);
    expect(spacingDisclosure(0.25, 0.25, { lonStep: 1, latStep: 1 })).toMatch(/1600/);
    expect(spacingDisclosure(5, 5, null)).toMatch(/once the plate is fitted/);
    const span = historicalSpan();
    const fine = geographicGrid({ ...span, lonStep: 0.25, latStep: 0.25 });
    expect(fine.coarsened).toBe(true);
    expect(fine.lonStep).toBeGreaterThan(0.25);
  });

  it("reports the fitted plate's effective step for the checkerboard recipe", () => {
    const points = HISTORICAL_POINTS.map((p, index) => ({
      id: `h${index}`,
      name: p.name,
      x: p.x,
      y: p.y,
      homeX: p.x,
      homeY: p.y,
      lon: p.lon,
      lat: p.lat,
      fit: true,
      withhold: false,
      vertex: false,
      source: "historical" as const,
      ready: true,
    }));
    const stage = computePlate({
      points,
      allowHistorical: true,
      ghosts: [],
      lambda: 0.01,
      lonStep: 3,
      latStep: 3,
      showGraticule: true,
      showDeform: false,
      showField: false,
      weave: true,
      tissotMetric: null,
      surface: "residual",
      quantity: "H",
      normal: 1,
      sigma: 0,
      percentile: 95,
      resolution: 8,
      probeDeg: 2,
      sphereRkm: 6371,
      plateW: 3600,
      plateH: 3600,
      doLoo: false,
      brown: brownZero(1800, 1800, 1800),
      compare: null,
    });
    expect(stage.spacing).toEqual({ requestedLonStep: 3, requestedLatStep: 3, lonStep: 3, latStep: 3 });
    expect(spacingDisclosure(3, 3, stage.spacing)).toBe("Requested 3° by 3°. Effective 3° by 3°.");
  });
});
