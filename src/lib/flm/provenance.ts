/** Provenance for ISS031-E-123071. Classes are not upgraded by a useful picture. */
export type EvidenceClass = "documented" | "inferred" | "experimental" | "unknown" | "assumed";

export type Evidence = {
  id: string;
  label: string;
  value: string;
  klass: EvidenceClass;
  source: string;
};

export const RESEARCH_SEAL = "Atmospheric refraction produces measurable curved-light transport. The tested atmospheric profiles produce subpixel image displacements. Those displacements do not explain the approximately 200 px historical camera-model discrepancy. Historical raster registration and camera calibration remain unresolved. No physical concavity or anomalous gravitational transport has been established.";

export const FRAME_ID = "ISS031-E-123071";

export const HISTORICAL_RASTER = { width: 1440, height: 960 } as const;
export const NASA_EOL_LARGE = { width: 4288, height: 2848 } as const;

/** Archived algebraic circle. Image-plane fit, not a physical radius. */
export const HISTORICAL_CIRCLE = {
  cx: 37.594406776602845,
  cy: 8078.971882235848,
  r: 8022.75828772462,
  residMeanPx: 0.4900678720217512,
  mode: "circle" as const,
};

/**
 * Leave-one-out regularization that reproduces the archived error table.
 * warp_graticule_overlay.py defaults --lam to 1e-2. The limb script's in-sample summary uses 1e-3 and a different point count.
 */
export const HISTORICAL_LOO_LAMBDA = 0.01;

export const PLATE_SHA256 = "f5c4ba805013c9f38e99c98fdfe1c5fa45e701f78e82809176c938d8906046a8";
export const NASA_SHA256 = "787d501ab4a2a5b6638917a0a727ae9995374a505162abf1be710672e7599b9c";
export const LOO_SHA256 = "6c4277d9796fef5fc6d51d25fd30d86bde90c9ea2f4cd48a0b19b7c8eb967afa";
export const FIT_SHA256 = "3a626fc4902bae5e1711bc51037e6e3e7259670c267f94536d81c9970103fe60";
export const TPS_SUMMARY_SHA256 = "a4a788e141dc88b8096f11e31fb4aa3bfd88b3896231bf9a31e19fb1a3bb28ff";
export const LIMB_SCRIPT_SHA256 = "2361e6412e6760d2256e7a16229e8a1c195d23140e9ed1589dfd01ec3239e7f0";

export const PLATE_URL = "/observatory/finger-lakes/historical/ISS031-E-123071_lrg.jpg";
export const NASA_URL = "/observatory/finger-lakes/nasa/ISS031-E-123071_EOL_large.jpg";

export const EVIDENCE: readonly Evidence[] = [
  {
    id: "frame",
    label: "Frame",
    value: "ISS031-E-123071",
    klass: "documented",
    source: "NASA EOL photo.pl, mission ISS031, roll E, frame 123071.",
  },
  {
    id: "when",
    label: "Time",
    value: "2012-06-14 22:52:34 GMT",
    klass: "documented",
    source: "EOL catalog: date taken 2012.06.14, time taken 22:52:34 GMT.",
  },
  {
    id: "camera",
    label: "Camera",
    value: "Nikon D2Xs Electronic Still Camera",
    klass: "documented",
    source: "EOL catalog camera field. Sensor note: 4288 × 2848 CMOS, RGBG.",
  },
  {
    id: "focal",
    label: "Focal length",
    value: "45 mm",
    klass: "documented",
    source: "EOL catalog focal length. The lens name is not given.",
  },
  {
    id: "lens",
    label: "Lens identity",
    value: "Not stated",
    klass: "unknown",
    source: "The catalog records 45 mm and does not name the lens.",
  },
  {
    id: "altitude",
    label: "Spacecraft altitude",
    value: "385 km (208 nautical miles)",
    klass: "documented",
    source: "EOL catalog altitude. This is not a camera-to-lake range.",
  },
  {
    id: "tilt",
    label: "Tilt",
    value: "High oblique",
    klass: "documented",
    source: "EOL catalog tilt.",
  },
  {
    id: "nadir",
    label: "Nadir",
    value: "43.9° N, 64.0° W",
    klass: "documented",
    source: "EOL catalog nadir.",
  },
  {
    id: "center",
    label: "Photo center",
    value: "43.0° N, 78.5° W",
    klass: "documented",
    source: "EOL catalog photo center.",
  },
  {
    id: "west",
    label: "Look direction",
    value: "Westward, high oblique",
    klass: "inferred",
    source: "Photo-center longitude is west of the nadir longitude. The catalog itself says high oblique, not the word westward.",
  },
  {
    id: "sun",
    label: "Sun elevation",
    value: "10°",
    klass: "documented",
    source: "EOL catalog.",
  },
  {
    id: "port",
    label: "Window",
    value: "Handheld through an ISS viewing port. Port identity and transmission are not given.",
    klass: "documented",
    source: "EOL caption. No window serial, wedge, or distortion curve is published with the frame.",
  },
  {
    id: "nasa-size",
    label: "EOL large JPEG",
    value: "4288 × 2848",
    klass: "documented",
    source: "Downloaded DatabaseImages/ESC/large/ISS031/ISS031-E-123071.JPG. This is a publication JPEG, not a raw NEF.",
  },
  {
    id: "work-size",
    label: "Historical working raster",
    value: "1440 × 960",
    klass: "documented",
    source: "The supplied ISS031-E-123071_lrg.jpg and the archived fit_summary.json.",
  },
  {
    id: "transfer",
    label: "Point transfer",
    value: "Not applied",
    klass: "experimental",
    source: "A uniform height scale of the EOL JPEG is 1445 × 960. Cropping 4 px from the left gives luminance correlation about 0.71 against the working raster, and a linear tone match still leaves about 52 DN RMS. High-pass correlation is about zero. Landmarks stay on the 1440 × 960 raster.",
  },
  {
    id: "circle",
    label: "Historical limb circle",
    value: "cx 37.5944068 px, cy 8078.9718822 px, R 8022.7582877 px, mean residual 0.4900679 px",
    klass: "documented",
    source: "Archived fit_summary.json from process_iss_limb.py. The detector samples that produced the residual were not archived.",
  },
  {
    id: "principal",
    label: "Principal point",
    value: "Assumed at the working-raster center until a calibration exists",
    klass: "assumed",
    source: "No Nikon or window calibration is in the catalog. The limb-circle center is not a principal point.",
  },
  {
    id: "distortion",
    label: "Lens distortion",
    value: "Unknown",
    klass: "unknown",
    source: "45 mm is not a distortion model. Demonstration coefficients are not a calibration.",
  },
];

export const UNRESOLVED = [
  "Lens name, serial, and distortion coefficients for the 45 mm exposure.",
  "Which ISS window, and any wedge or birefringence.",
  "Camera attitude as a rotation, beyond catalog nadir and photo center.",
  "The exact resample, crop, and tone curve from the 4288 × 2848 JPEG to the 1440 × 960 working raster.",
  "Whether the EOL large JPEG has prior sharpening or geometric correction.",
  "The limb-detector samples behind the archived 0.490 px residual.",
  "Lake and terrain elevations for a later ray.",
  "A vacuum or atmospheric ray that has not been run.",
] as const;
