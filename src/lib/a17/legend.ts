/** Words for the ramp. The numbers still come from the field that was already computed. */

export type LegendEnds = {
  low: string;
  mid: string;
  high: string;
  normal: string;
  caution: string;
};

export function legendEnds(quantity: string, surface: string, normal: 1 | -1): LegendEnds {
  const flipped = normal === -1;
  const normalText = flipped ? "Normal away from the camera" : "Normal toward the camera";
  if (quantity === "legacy_pca") {
    return {
      low: "Legacy red · negative proxy",
      mid: "Legacy zero",
      high: "Legacy blue · positive proxy",
      normal: normalText,
      caution:
        "Legacy PCA keeps its own sign. On a camera-facing dome it is about −H/2, so red is not concave Earth. Residual height is not a depth.",
    };
  }
  if (quantity === "K") {
    return {
      low: "Negative K · saddle-like",
      mid: "K ≈ 0 · parabolic",
      high: "Positive K · elliptic",
      normal: `${normalText}. K does not change when the normal flips.`,
      caution: surface === "residual"
        ? "Gaussian curvature of the synthetic residual-height graph. Not physical Earth curvature."
        : "Gaussian curvature of the selected model. Not a measurement taken from the photograph alone.",
    };
  }
  if (quantity === "kappa_parallel" || quantity === "kappa_meridian") {
    return {
      low: "Turns one way",
      mid: "Straight ink",
      high: "Turns the other way",
      normal: normalText,
      caution: "Curvature of the ink line on the film. Not the curvature of a surface, and not the Earth.",
    };
  }
  const name = quantity === "H" ? "H" : quantity;
  return {
    low: `Negative ${name} · concave-dominant`,
    mid: `${name} ≈ 0`,
    high: `Positive ${name} · convex-dominant`,
    normal: flipped
      ? `${normalText}. H, κ1, and κ2 have changed sign.`
      : `${normalText}. Camera-facing, convex-positive.`,
    caution: surface === "residual"
      ? "Signed mean curvature of a synthetic residual-height graph. A photograph does not identify physical depth."
      : surface === "ellipsoid" || surface === "sphere"
        ? "Model-conditioned curvature. It is not estimated from the shading in this photograph."
        : "The selected surface, not a range map of the Earth.",
  };
}
