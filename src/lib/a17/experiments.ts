/**
 * Quick experiments. Display recipes only.
 * They do not carry landmarks, registration, camera coefficients, λ, or the photograph.
 */
import type { QuantityId, SurfaceId } from "./field";
import type { TissotMetric } from "./tissot";
import { CELL_CAP } from "./fabric";

export type ExperimentId =
  | "deformation"
  | "photograph"
  | "graticule"
  | "checkerboard"
  | "dots"
  | "tissot"
  | "curvature";

export type GlyphScale = "normalized" | "absolute";

export type ExperimentVisual = {
  plateMode: "photo" | "texture" | "both";
  showGraticule: boolean;
  showChecker: boolean;
  showDots: boolean;
  showEllipses: boolean;
  showAxes: boolean;
  ellipseFill: boolean;
  showField: boolean;
  contours: boolean;
  showHull: boolean;
  showDeform: boolean;
  showGlyphs: boolean;
  glyphScale: GlyphScale;
  /** Major-axis length of a normalized glyph, in screen pixels. Presentation only. */
  glyphSize: number;
  /** Absolute reference-circle radius. Kilometres on a metric indicatrix, degrees when raw. */
  glyphRadius: number;
  glyphOpacity: number;
  glyphColor: string;
  glyphOutline: boolean;
  glyphAxes: boolean;
  lonStep: number;
  latStep: number;
  fabricOpacity: number;
  lineWeight: number;
  dotSize: number;
  tissotMetric: TissotMetric;
  tissotScale: "absolute" | "normalized";
  tissotRadius: number;
  ellipseOpacity: number;
  ellipseColor: string;
  fieldOpacity: number;
  surface: SurfaceId;
  quantity: QuantityId;
};

export type ExperimentRecipe = Partial<ExperimentVisual>;

export type ExperimentSpec = {
  id: ExperimentId;
  label: string;
  blurb: string;
  recipe: ExperimentRecipe;
};

const quiet: ExperimentRecipe = {
  showGraticule: false,
  showChecker: false,
  showDots: false,
  showEllipses: false,
  showAxes: false,
  ellipseFill: false,
  showField: false,
  contours: false,
  showHull: false,
  showDeform: false,
  showGlyphs: false,
  glyphScale: "absolute",
  glyphSize: 6,
  glyphRadius: 100,
  glyphOpacity: 0.92,
  glyphColor: "#d1242f",
  glyphOutline: true,
  glyphAxes: false,
};

/** Opening picture. Absolute 100 km is the reference circle; see the qualification note if the drawing scale changes. */
export const DEFORMATION_REFERENCE_KM = 100;

export const EXPERIMENTS: readonly ExperimentSpec[] = [
  {
    id: "deformation",
    label: "Deformation",
    blurb: "Photograph, a 5° checkerboard, and compact principal-deformation glyphs. The reference circle is 100 km. The opening drawing is normalized so the ratio stays readable. Not curvature, and not the full Tissot drawing.",
    recipe: {
      ...quiet,
      plateMode: "both",
      showChecker: true,
      showGlyphs: true,
      glyphAxes: true,
      glyphScale: "normalized",
      glyphRadius: DEFORMATION_REFERENCE_KM,
      glyphSize: 6,
      glyphOpacity: 0.92,
      glyphColor: "#d1242f",
      glyphOutline: true,
      lonStep: 5,
      latStep: 5,
      fabricOpacity: 0.58,
      lineWeight: 0.8,
      tissotMetric: "wgs84",
      ellipseFill: false,
    },
  },
  {
    id: "photograph",
    label: "Photograph",
    blurb: "The plate alone. Texture, the graticule, indicatrices, and the curvature field are off.",
    recipe: { ...quiet, plateMode: "photo" },
  },
  {
    id: "graticule",
    label: "Graticule",
    blurb: "Geographic lines of the inverse map on the photograph. Not a curvature field.",
    recipe: {
      ...quiet,
      plateMode: "both",
      showGraticule: true,
      lonStep: 5,
      latStep: 5,
      lineWeight: 1.5,
    },
  },
  {
    id: "checkerboard",
    label: "Checkerboard",
    blurb: "Photograph and checkerboard. The thin graticule is the cell boundary, not a second texture.",
    recipe: {
      ...quiet,
      plateMode: "both",
      showChecker: true,
      showGraticule: true,
      lonStep: 3,
      latStep: 3,
      fabricOpacity: 0.65,
      lineWeight: 0.8,
    },
  },
  {
    id: "dots",
    label: "Texture dots",
    blurb: "Geographic dots on the photograph. A moved dot is the warp, not a height.",
    recipe: {
      ...quiet,
      plateMode: "both",
      showDots: true,
      lonStep: 5,
      latStep: 5,
      fabricOpacity: 0.95,
      dotSize: 64,
    },
  },
  {
    id: "tissot",
    label: "Tissot",
    blurb: "WGS84 indicatrices at absolute scale. Anisotropy is the map, not extrinsic curvature.",
    recipe: {
      ...quiet,
      plateMode: "both",
      showEllipses: true,
      lonStep: 5,
      latStep: 5,
      tissotMetric: "wgs84",
      tissotScale: "absolute",
      tissotRadius: 150,
      ellipseOpacity: 0.8,
      ellipseColor: "#e6c36a",
    },
  },
  {
    id: "curvature",
    label: "Curvature",
    blurb: "Synthetic residual mean curvature H over the photograph. This is not physical depth.",
    recipe: {
      ...quiet,
      plateMode: "photo",
      showField: true,
      fieldOpacity: 0.62,
      surface: "residual",
      quantity: "H",
    },
  },
];

const BY_ID = new Map(EXPERIMENTS.map((item) => [item.id, item]));

export function experimentById(id: ExperimentId): ExperimentSpec {
  const found = BY_ID.get(id);
  if (!found) throw new Error(`Unknown experiment ${id}`);
  return found;
}

export function applyRecipe(current: ExperimentVisual, recipe: ExperimentRecipe): ExperimentVisual {
  return { ...current, ...recipe };
}

function same(want: unknown, got: unknown): boolean {
  if (typeof want === "number" && typeof got === "number") return Math.abs(want - got) <= 1e-6;
  return want === got;
}

export function matchesRecipe(current: ExperimentVisual, recipe: ExperimentRecipe): boolean {
  return (Object.keys(recipe) as (keyof ExperimentVisual)[]).every((key) => same(recipe[key], current[key]));
}

export function matchingExperiment(current: ExperimentVisual): ExperimentId | null {
  for (const item of EXPERIMENTS) {
    if (matchesRecipe(current, item.recipe)) return item.id;
  }
  return null;
}

const OVERLAYS = [
  "showGraticule",
  "showChecker",
  "showDots",
  "showEllipses",
  "showGlyphs",
  "showField",
  "contours",
  "showHull",
  "showDeform",
] as const;

export function enabledOverlays(recipe: ExperimentRecipe): string[] {
  return OVERLAYS.filter((key) => recipe[key] === true);
}

export type LegendKind = "curvature" | "tissot" | "deformation" | "fabric" | "graticule" | "none";

export function stageLegendKind(state: Pick<
  ExperimentVisual,
  "showField" | "contours" | "showEllipses" | "showGlyphs" | "showChecker" | "showDots" | "showGraticule"
>): LegendKind {
  if (state.showField || state.contours) return "curvature";
  if (state.showEllipses) return "tissot";
  if (state.showGlyphs) return "deformation";
  if (state.showChecker || state.showDots) return "fabric";
  if (state.showGraticule) return "graticule";
  return "none";
}

export const STAGE_LEGEND: Record<Exclude<LegendKind, "curvature">, string> = {
  tissot: "Tissot indicatrices of the geographic map. Anisotropy here is not extrinsic curvature. A red stroke is a local reversal, not a negative determinant.",
  deformation: "Principal deformation axes of the geographic map. The glyph uses the Tissot ratio and direction. It is not a principal curvature and not a stress axis. A dashed gold stroke is a local orientation reversal, even when the ordinary glyphs are red. Normalized size changes the drawing only.",
  fabric: "The weave is the inverse thin-plate map. A bent boundary is that warp, not physical extrinsic curvature. Red is a local reversal, not a negative determinant.",
  graticule: "Graticule of the inverse map. Red is a local orientation reversal against the north-up plate, not a negative determinant.",
  none: "Photograph only. Overlays are off. The fit is unchanged.",
};

/** Gold, dashed. Distinct from a red ordinary glyph, and not a curvature or stress warning. */
export const REVERSAL_GLYPH_COLOR = "#f3e2a4";

export function glyphStroke(
  orientation: "expected" | "reversed" | "singular",
  color: string,
): { color: string; dash: number[]; warning: boolean } {
  if (orientation === "reversed") return { color: REVERSAL_GLYPH_COLOR, dash: [3.5, 2.5], warning: true };
  if (orientation === "singular") return { color: "#d4a017", dash: [1.5, 2], warning: true };
  return { color, dash: [], warning: false };
}

/**
 * Gain passed to the existing ellipse sampler.
 * Normalized mode fixes the major axis in screen pixels. Absolute mode is the image of the reference circle.
 * Neither mode edits σ.
 */
export function glyphGain(
  sample: { sigmaMax: number },
  opts: { scale: GlyphScale; sizePx: number; radius: number; metric: TissotMetric; platePerScreen: number },
): number {
  if (opts.scale === "normalized") {
    return opts.sizePx / (Math.max(sample.sigmaMax, 1e-12) * Math.max(opts.platePerScreen, 1e-6));
  }
  return opts.metric === "raw" ? opts.radius : opts.radius * 1000;
}

function degrees(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return `${rounded}°`;
}

export function spacingDisclosure(
  requestedLon: number,
  requestedLat: number,
  effective: { lonStep: number; latStep: number } | null,
): string {
  const requested = `${degrees(requestedLon)} by ${degrees(requestedLat)}`;
  if (!effective) return `Requested ${requested}. Effective spacing appears once the plate is fitted.`;
  const shown = `${degrees(effective.lonStep)} by ${degrees(effective.latStep)}`;
  if (Math.abs(requestedLon - effective.lonStep) <= 1e-6 && Math.abs(requestedLat - effective.latStep) <= 1e-6) {
    return `Requested ${requested}. Effective ${shown}.`;
  }
  return `Requested ${requested}. Effective ${shown}. The weave stops at ${CELL_CAP} cells, so the grid was coarsened.`;
}

/** Previous unpreset workbench. Not the opening picture. */
export const VISUAL_BLANK: ExperimentVisual = {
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
  glyphSize: 6,
  glyphRadius: DEFORMATION_REFERENCE_KM,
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

export const DEFAULT_EXPERIMENT: ExperimentId = "deformation";

export function openingVisual(): ExperimentVisual {
  return applyRecipe(VISUAL_BLANK, experimentById(DEFAULT_EXPERIMENT).recipe);
}

export const OPENING_VISUAL: ExperimentVisual = openingVisual();
