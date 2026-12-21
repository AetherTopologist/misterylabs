/** Bundled public-domain scan. Not a registration of the recovery coordinates. */

export const BUNDLED_PLATE = {
  file: "observatory/apollo17/as17-148-22727.jpg",
  width: 3000,
  height: 3002,
  sha256: "51049ed4e34514880bfbe39d34e2dd2c56e31f55919e7f4f0b34ef1698cb9f50",
  title: "The Earth seen from Apollo 17",
  frame: "AS17-148-22727",
  when: "1972-12-07",
  wikimedia: "https://commons.wikimedia.org/wiki/File:The_Earth_seen_from_Apollo_17.jpg",
  fileUrl: "https://upload.wikimedia.org/wikipedia/commons/9/97/The_Earth_seen_from_Apollo_17.jpg",
  wikipedia: "https://en.wikipedia.org/wiki/The_Blue_Marble",
  nasa: "https://images.nasa.gov/details/as17-148-22727",
  note:
    "Wikimedia JPEG of NASA AS17-148-22727, public domain, 3000×3002. It is not the recovery package's 3600×3600 frame and not the manuscript's 3000×3000 raster. Historical control points are not registered to this file.",
};

export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || "/";
  return `${base}${path.replace(/^\//, "")}`;
}
