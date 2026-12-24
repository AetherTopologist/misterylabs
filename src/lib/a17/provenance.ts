/**
 * Optical provenance for AS17-148-22727.
 * Classes are documented, inferred, experimental, assumed, or unknown.
 * Nothing here is a distortion coefficient.
 */

export type EvidenceClass = "documented" | "inferred" | "experimental" | "unknown" | "assumed";

export type Evidence = {
  id: string;
  parameter: string;
  value: string;
  klass: EvidenceClass;
  source: string;
};

export const HISTORICAL_LOO_KM = 418.8;

/** Ray-limb fit on the hosted bytes. Not a principal point. */
export const MEASURED_LIMB = {
  "nasa-svs-30613": {
    width: 3600,
    height: 3600,
    cx: 1802.36,
    cy: 1796.42,
    r: 1397.58,
    rmsPx: 4.03,
  },
  "nasa-archival": {
    width: 4579,
    height: 4579,
    cx: 2302.72,
    cy: 2319.24,
    r: 1528.48,
    rmsPx: 5.87,
  },
} as const;

export type KnownPlate = keyof typeof MEASURED_LIMB;

export const OPTICAL_EVIDENCE: Evidence[] = [
  {
    id: "frame",
    parameter: "Frame",
    value: "AS17-148-22727, 7 December 1972, translunar coast.",
    klass: "documented",
    source: "NASA SVS 30613 reprints the original caption. Apollo 17 Index of Photography, May 1974, NTRS 20160014413, lists the frame.",
  },
  {
    id: "lens-column",
    parameter: "Lens listed for the frame",
    value: "80 mm, magazine NN. No serial number.",
    klass: "documented",
    source: "Apollo 17 Index of Photography, NTRS 20160014413. The index does not give a principal distance, a principal point, or a distortion polynomial.",
  },
  {
    id: "camera-class",
    parameter: "Command-module camera class",
    value: "Hasselblad 70 mm, 80 mm f/2.8, image area 52×52 mm. Not a measurement of this exposure.",
    klass: "documented",
    source: "NSSDC Data Catalog description of the Apollo Hasselblad cameras, NTRS 19750006600. The 60 mm and 500 mm lunar cameras are the rows marked with a reseau. The 80 mm command-module row is not.",
  },
  {
    id: "not-biogon",
    parameter: "60 mm Biogon",
    value: "Not used. That is the lunar-surface camera.",
    klass: "documented",
    source: "The lunar 60 mm calibration does not transfer to magazine NN.",
  },
  {
    id: "serials",
    parameter: "Body serial, lens serial, focus, aperture, shutter of 22727",
    value: "Not in the index entry and not in either hosted file.",
    klass: "unknown",
    source: "The recovery-package line “500EL Data Camera, 1/250 s” is not an exposure record for this frame.",
  },
  {
    id: "distortion-coefficients",
    parameter: "Brown–Conrady coefficients of this lens",
    value: "Not recovered.",
    klass: "unknown",
    source: "Borgeson and Batson, Photogrammetric Calibration of Apollo Film Cameras, USGS Astrogeology 15 (1969), publish the procedure. They do not publish an 80 mm solution for this magazine.",
  },
  {
    id: "reseau",
    parameter: "Reseau on the command-module 80 mm frame",
    value: "Not documented. Not visible in either hosted raster.",
    klass: "unknown",
    source: "NTRS 19750006600 marks a reseau on the lunar 60 mm and 500 mm cameras, not on the 80 mm command-module camera. Absence from a derivative is not proof the film had none.",
  },
  {
    id: "svs",
    parameter: "Hosted 3600×3600 PNG",
    value: "SVS 30613 hyperwall preparation, released 20 July 2015. SHA-256 366c491f…f980fd. DPI tag 300. No camera EXIF.",
    klass: "documented",
    source: "SVS 30613: “a version of the image prepared for use on the hyperwall.” The instrument does not crop it on load. That is not a claim that NASA’s preparation left the film gate untouched.",
  },
  {
    id: "archival-file",
    parameter: "Hosted 4579×4579 JPEG",
    value: "Images Library file marked ~orig.jpg. SHA-256 cb4c3d2d…ea9f0f. Photoshop 7.0 document, saved from TIFF to JPEG by Photoshop CS6 on 17 May 2013. sRGB. Document resolution 457.9 dpi, which is a 10 inch square, not a 52 mm film scan.",
    klass: "documented",
    source: "XMP and EXIF embedded in the hosted JPEG. The filename resource reads “as17-148-22727 copy”.",
  },
  {
    id: "full-gate",
    parameter: "Complete exposed film aperture",
    value: "Not preserved in either hosted file. Both are square derivatives with black off the limb and no rebate, edge code, or fiducial.",
    klass: "unknown",
    source: "Off-limb pixels in both hosted rasters are black. A 52×52 mm gate would show the rebate if the scan included it. No such scan is hosted here.",
  },
  {
    id: "publication-crop",
    parameter: "Publication crop, rotation, and resampling",
    value: "Unknown as a pixel mapping. Both stored rasters put Antarctica toward the bottom. Limb-centered agreement prefers that shared orientation over a quarter-turn or a mirror. The angle back to the film is not known, so no rotation is inserted before the optical model.",
    klass: "unknown",
    source: "SVS 30613 is a hyperwall version. The JPEG is a 2013 Photoshop derivative. An experimental limb alignment is not a calibration of the crop.",
  },
  {
    id: "svs-limb",
    parameter: "Earth limb on the 3600 plate",
    value: "Center (1802.36, 1796.42), radius 1397.58 px, RMS 4.03 px. File center is (1800, 1800). Offset 4.29 px. Clearance to the frame is about 400 px on every side.",
    klass: "experimental",
    source: "Ray from the disc interior to the drop into the black margin, on the hosted PNG. Not a principal point.",
  },
  {
    id: "archival-limb",
    parameter: "Earth limb on the 4579 scan",
    value: "Center (2302.72, 2319.24), radius 1528.48 px, RMS 5.87 px. File center is (2289.5, 2289.5). Offset 32.54 px, low and to the right. Clearances differ: left 774, right 748, top 791, bottom 731.",
    klass: "experimental",
    source: "Same ray measurement on the hosted JPEG. The disc is not the scan center.",
  },
  {
    id: "centers",
    parameter: "Four centers",
    value: "Scan center is the raster midpoint. Earth center is the measured limb. Principal point defaults to the scan center and is labeled assumed. Film-frame center is not in the file.",
    klass: "assumed",
    source: "These four are stored separately. Centering the view on the Earth does not move the principal point.",
  },
  {
    id: "prior-correction",
    parameter: "Prior lens correction",
    value: "Not disclosed for either derivative.",
    klass: "unknown",
    source: "No calibration record is embedded in the PNG or the JPEG.",
  },
];
