/**
 * Quick experiments. Display recipes only.
 * They do not carry landmarks, registration, camera coefficients, λ, or the photograph.
 */
import type { QuantityId, SurfaceId } from "./field";
import type { TissotMetric } from "./tissot";
import { CELL_CAP } from "./fabric";

export type ExperimentId =
  | "photograph"
  | "graticule"
  | "checkerboard"
  | "dots"
  | "tissot"
  | "curvature";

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
};

export const EXPERIMENTS: readonly ExperimentSpec[] = [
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
  "showField",
  "contours",
  "showHull",
  "showDeform",
] as const;

export function enabledOverlays(recipe: ExperimentRecipe): string[] {
  return OVERLAYS.filter((key) => recipe[key] === true);
}

export type LegendKind = "curvature" | "tissot" | "fabric" | "graticule" | "none";

export function stageLegendKind(state: Pick<
  ExperimentVisual,
  "showField" | "contours" | "showEllipses" | "showChecker" | "showDots" | "showGraticule"
>): LegendKind {
  if (state.showField || state.contours) return "curvature";
  if (state.showEllipses) return "tissot";
  if (state.showChecker || state.showDots) return "fabric";
  if (state.showGraticule) return "graticule";
  return "none";
}

export const STAGE_LEGEND: Record<Exclude<LegendKind, "curvature">, string> = {
  tissot: "Tissot indicatrices of the geographic map. Anisotropy here is not extrinsic curvature. A red stroke is a local reversal, not a negative determinant.",
  fabric: "The weave is the inverse thin-plate map. A bent boundary is that warp, not physical extrinsic curvature. Red is a local reversal, not a negative determinant.",
  graticule: "Graticule of the inverse map. Red is a local orientation reversal against the north-up plate, not a negative determinant.",
  none: "Photograph only. Overlays are off. The fit is unchanged.",
};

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
