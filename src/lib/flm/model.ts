/**
 * Reserved physical-model inputs.
 * FLM-R0 stores them and does not integrate a ray.
 * Nothing here infers concavity from a thin-plate map.
 */

export type ReservedModel = {
  camera: {
    body: string;
    focalLengthMm: number | null;
    principalXPx: number | null;
    principalYPx: number | null;
    distortion: "unknown";
  };
  window: {
    port: string;
    wedge: "unknown";
    transmission: "unknown";
  };
  pose: {
    altitudeKm: number | null;
    nadirLat: number | null;
    nadirLon: number | null;
    photoCenterLat: number | null;
    photoCenterLon: number | null;
    rotation: "unknown";
  };
  wgs84: { ellipsoid: "WGS84"; usedFor: "Tissot metric of the geographic map only" };
  terrain: { lakeElevationM: null; terrain: "unknown" };
  vacuum: { status: "reserved" };
  atmosphericGrin: { status: "reserved" };
  xprimeray: { status: "reserved"; predicted: [] };
};

export const RESERVED_MODEL: ReservedModel = {
  camera: {
    body: "Nikon D2Xs",
    focalLengthMm: 45,
    principalXPx: null,
    principalYPx: null,
    distortion: "unknown",
  },
  window: { port: "ISS viewing port, unidentified", wedge: "unknown", transmission: "unknown" },
  pose: {
    altitudeKm: 385,
    nadirLat: 43.9,
    nadirLon: -64.0,
    photoCenterLat: 43.0,
    photoCenterLon: -78.5,
    rotation: "unknown",
  },
  wgs84: { ellipsoid: "WGS84", usedFor: "Tissot metric of the geographic map only" },
  terrain: { lakeElevationM: null, terrain: "unknown" },
  vacuum: { status: "reserved" },
  atmosphericGrin: { status: "reserved" },
  xprimeray: { status: "reserved", predicted: [] },
};

export type DeformationColumn = "observed" | "predicted" | "residual";

export const DEFORMATION_COLUMNS: { id: DeformationColumn; title: string; body: string }[] = [
  {
    id: "observed",
    title: "Observed",
    body: "The photograph, the landmark table, and the thin-plate map fitted to those landmarks. Tissot anisotropy here is a property of that map.",
  },
  {
    id: "predicted",
    title: "Predicted",
    body: "A later vacuum or atmospheric ray could place landmarks here. FLM-R0 does not run that ray. The column stays empty.",
  },
  {
    id: "residual",
    title: "Residual",
    body: "Observed minus predicted. With no prediction, there is no residual field and no concavity to infer.",
  },
];

export const MODEL_BOUNDARY =
  "FLM-R0 does not estimate anomalous atmospheric or gravitational transport. A bent checkerboard is the landmark map. It is not a measurement of the lake surface.";
