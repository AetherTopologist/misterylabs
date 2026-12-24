/**
 * Registration between the historical working raster and the EOL large JPEG.
 * A moderate luminance correlation is not a license to move landmarks.
 */
import { HISTORICAL_RASTER, NASA_EOL_LARGE } from "./provenance";

export type RegistrationVerdict = {
  transfer: false;
  historical: { width: number; height: number };
  nasa: { width: number; height: number };
  aspectHistorical: number;
  aspectNasa: number;
  heightScaleWidthPx: number;
  bestCropXPx: number;
  luminanceNcc: number;
  toneResidualRms: number;
  statement: string;
};

const HEIGHT_SCALE_WIDTH = 1445;
const BEST_CROP_X = 4;

export function registrationVerdict(): RegistrationVerdict {
  const aspectHistorical = HISTORICAL_RASTER.width / HISTORICAL_RASTER.height;
  const aspectNasa = NASA_EOL_LARGE.width / NASA_EOL_LARGE.height;
  return {
    transfer: false,
    historical: { ...HISTORICAL_RASTER },
    nasa: { ...NASA_EOL_LARGE },
    aspectHistorical,
    aspectNasa,
    heightScaleWidthPx: HEIGHT_SCALE_WIDTH,
    bestCropXPx: BEST_CROP_X,
    luminanceNcc: 0.706,
    toneResidualRms: 52,
    statement:
      "The two files show the same lakes in the same orientation. They are not a pure scale of one another: 4288/1440 and 2848/960 differ, and the aspects are 1.500 and 1.506. The closest rigid trial scales the EOL JPEG to 1445 × 960 and crops 4 px from the left. Luminance correlation is about 0.71, and a linear tone match still leaves about 52 DN RMS. Edge correlation does not support a pixel-accurate mapping. Control points stay in the 1440 × 960 working raster.",
  };
}

/** Refuses to invent a homography. Callers must keep historical pixel coordinates. */
export function canTransferLandmarks(): false {
  return false;
}
