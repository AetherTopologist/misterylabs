import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "react-router-dom";
import "./xtrinsic.css";
import { CURVATURE_STOPS, applyPlateTransform, brownZero, type Brown } from "@/lib/a17/kernel";
import { ARCHIVE, CAMERA_NOMINAL, CSV_SHA256, FRAMES, HISTORICAL_POINTS, SOLVER_SHA256, type FrameId } from "@/lib/a17/presets";
import { RHYME, keeperLine } from "@/lib/a17/copy";
import { publicUrl } from "@/lib/a17/public-url";
import { Cenotaph } from "@/components/observatory/Cenotaph";
import { GUARDIANS, guardianLine, type GuardianId } from "@/lib/a17/quartet";
import {
  ARCHIVAL_REGISTRATION_NOTE,
  NASA_ARCHIVAL,
  NASA_SVS,
  SVS_REGISTRATION_NOTE,
  sha256Hex,
  type PlateKind,
  type RegistrationStatus,
} from "@/lib/a17/plates";
import {
  IDENTITY_TRANSFORM, bakeBrown, computeBench, computePlate, fromCsv, paintField, toCsv, transformedGhosts,
  type BenchId, type Landmark, type PlateTransform, type QuantityId, type StageModel, type SurfaceId,
} from "@/lib/a17/field";
import { legendEnds } from "@/lib/a17/legend";
import { paintFabric } from "@/lib/a17/fabric";
import { ellipsePoint, type TissotMetric, type TissotSample } from "@/lib/a17/tissot";
import {
  DEFAULT_EXPERIMENT, EXPERIMENTS, OPENING_VISUAL, STAGE_LEGEND, applyRecipe, experimentById, glyphGain, glyphStroke, matchesRecipe, matchingExperiment, spacingDisclosure, stageLegendKind,
  type ExperimentId, type ExperimentVisual,
} from "@/lib/a17/experiments";
import {
  CALIBRATION_DEFAULTS, CALIBRATION_LIMIT, HILL_BRUCE_1993, HILL_JOHNSTON_2007, TODD_2007,
  focalFromFov, fovFromFocal, paintCalibration, probeCalibration, summarize,
  type CalibrationSpec, type IndicatrixScale, type ShadeKind,
} from "@/lib/a17/calibration";
import {
  OBSERVER_LIMIT, LEDGER_NOTE, buildBlock, exportTrials, imageClassUnique, scoreBlock, trialsToCsv,
  type Choice, type Stimulus, type TrialResponse,
} from "@/lib/a17/observer";
import {
  fitCamera, frameOf, gestureIntent, isoSegments, nudgePlate, screenToWorld, zoomAbout,
  type Camera, type Domain, type Frame, type NavTool,
} from "@/lib/a17/viewport";
import {
  IDENTITY_AFFINE, JACOBIAN_SAMPLE_NOTE, OPTICAL_FAMILIES, REFERENCE_RADIUS_FRACTION, SENSITIVITY_PERCENTS, analyticalLandmarks, assembleModel, authorityLine, centersFor, convexityCue,
  familyModel, gridLines, isIdentityModel, mappingReport, opticalForward, opticalInverse, panToPlace, radialDisplacementPercent, registrationDelta,
  scaleModel, sensitivityModel, surveyDomain, transformationChain, warpRaster, type Affine2, type OpticalFamily, type RegistrationSnapshot,
} from "@/lib/a17/optics";
import { HISTORICAL_LOO_KM, OPTICAL_EVIDENCE } from "@/lib/a17/provenance";

type View = "plate" | "bench" | "archive" | "calibrate";
type TabId = "points" | "layers" | "calibrate" | "optics" | "metrics" | "data" | "quartet";
type Qual = {
  loo_rmse_km: number;
  tps_condition: number;
  pca_center: number;
  pca_minus_H_over_2: number;
  judgements: { id: string; pass: boolean }[];
  failures_and_limits: string[];
};
type Drag = { kind: "pan" | "point"; id?: string; lx: number; ly: number; snapshot?: Landmark[]; moved?: boolean };
type Pinch = { dist: number; cx: number; cy: number; panX: number; panY: number; zoom: number };

const TABS: { id: TabId; label: string }[] = [
  { id: "points", label: "Points" },
  { id: "layers", label: "Layers" },
  { id: "calibrate", label: "Calibrate" },
  { id: "optics", label: "Optics" },
  { id: "metrics", label: "Metrics" },
  { id: "data", label: "Data" },
  { id: "quartet", label: "Quartet" },
];

function historical(): Landmark[] {
  return HISTORICAL_POINTS.map((p, i) => ({
    id: `hist-${i}`, name: p.name, x: p.x, y: p.y, homeX: p.x, homeY: p.y, lon: p.lon, lat: p.lat,
    fit: true, withhold: false, vertex: false, source: "historical" as const, ready: true,
  }));
}

function fmt(v: number | null | undefined, digits = 3): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-3 || a >= 1e4)) return v.toExponential(digits);
  const p = 10 ** digits;
  return String(Math.round(v * p) / p);
}

function tissotLine(label: string, sample: TissotSample | null, unit: string): string {
  if (!sample) return `${label}: none`;
  if (!sample.valid) return `${label}: outside the hull or singular`;
  const ratio = Number.isFinite(sample.anisotropy) ? sample.anisotropy.toFixed(3) : "unbounded";
  return `${label}: σmax ${sample.sigmaMax.toExponential(2)} ${unit}, σmin ${sample.sigmaMin.toExponential(2)}, anisotropy ${ratio}, area ${sample.areaScale.toExponential(2)}, principal ${sample.principalDeg.toFixed(1)}°, ${sample.orientation}`;
}

function tissotReadout(
  stage: StageModel,
  hover: { x: number; y: number } | null,
  selected: Landmark | null,
): string {
  const field = stage.tissot;
  if (!field) return "No indicatrix until the plate is fitted.";
  const pointer = hover ? field.probe(hover.x, hover.y) : null;
  const mark = selected ? field.at(selected.lon, selected.lat) : null;
  const chart = field.chart === "reflected" ? "Chart reflected, not a local reversal. " : "";
  return `${chart}${tissotLine("Pointer", pointer, field.unit)}. ${tissotLine("Selected", mark, field.unit)}.`;
}

export function Instrument({ returnTo = null }: { returnTo?: string | null }) {
  const frameIds = Object.keys(FRAMES) as FrameId[];
  const [frameId, setFrameId] = useState<FrameId>("readme-3600");
  const frame = FRAMES[frameId];
  const [virtual, setVirtual] = useState(false);
  const [declared, setDeclared] = useState(false);
  const [plateKind, setPlateKind] = useState<PlateKind>("nasa-svs-30613");
  const [registration, setRegistration] = useState<RegistrationStatus>("loading");
  const [plateNote, setPlateNote] = useState("Loading the NASA hyperwall plate.");
  const [orientationNote, setOrientationNote] = useState(NASA_SVS.orientation);
  const [cropNote, setCropNote] = useState(NASA_SVS.crop);
  const [remoteUsed, setRemoteUsed] = useState<string | null>(null);
  const [plateW, setPlateW] = useState(NASA_SVS.width);
  const [plateH, setPlateH] = useState(NASA_SVS.height);
  const [fileName, setFileName] = useState<string | null>(NASA_SVS.fileName);
  const [fileSha, setFileSha] = useState<string | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [points, setPoints] = useState<Landmark[]>(historical);
  const [draft, setDraft] = useState<PlateTransform>(IDENTITY_TRANSFORM);
  const [selected, setSelected] = useState<string | null>("hist-0");
  const [tool, setTool] = useState<NavTool>("navigate");
  const [view, setView] = useState<View>("plate");
  const [tab, setTab] = useState<TabId>("points");
  const [expanded, setExpanded] = useState(false);
  const [navOpen, setNavOpen] = useState(true);
  const [directTouch, setDirectTouch] = useState(false);
  const [loupe, setLoupe] = useState(true);
  const [pointDrag, setPointDrag] = useState(false);
  const [contours, setContours] = useState(OPENING_VISUAL.contours);
  const [fieldOpacity, setFieldOpacity] = useState(OPENING_VISUAL.fieldOpacity);
  const [coarse, setCoarse] = useState(false);
  const [spaceDown, setSpaceDown] = useState(false);
  const [layoutTick, setLayoutTick] = useState(0);
  const [archiveId, setArchiveId] = useState<string>(ARCHIVE[0].id);
  const [lambda, setLambda] = useState(0.01);
  const [lonStep, setLonStep] = useState(OPENING_VISUAL.lonStep);
  const [latStep, setLatStep] = useState(OPENING_VISUAL.latStep);
  const [showGraticule, setShowGraticule] = useState(OPENING_VISUAL.showGraticule);
  const [showChecker, setShowChecker] = useState(OPENING_VISUAL.showChecker);
  const [showDots, setShowDots] = useState(OPENING_VISUAL.showDots);
  const [plateMode, setPlateMode] = useState<"photo" | "texture" | "both">(OPENING_VISUAL.plateMode);
  const [fabricOpacity, setFabricOpacity] = useState(OPENING_VISUAL.fabricOpacity);
  const [lineWeight, setLineWeight] = useState(OPENING_VISUAL.lineWeight);
  const [dotSize, setDotSize] = useState(OPENING_VISUAL.dotSize);
  const [showEllipses, setShowEllipses] = useState(OPENING_VISUAL.showEllipses);
  const [tissotMetric, setTissotMetric] = useState<TissotMetric>(OPENING_VISUAL.tissotMetric);
  const [tissotScale, setTissotScale] = useState<"absolute" | "normalized">(OPENING_VISUAL.tissotScale);
  const [tissotRadius, setTissotRadius] = useState(OPENING_VISUAL.tissotRadius);
  const [ellipseOpacity, setEllipseOpacity] = useState(OPENING_VISUAL.ellipseOpacity);
  const [ellipseColor, setEllipseColor] = useState(OPENING_VISUAL.ellipseColor);
  const [ellipseFill, setEllipseFill] = useState(OPENING_VISUAL.ellipseFill);
  const [showAxes, setShowAxes] = useState(OPENING_VISUAL.showAxes);
  const [showHull, setShowHull] = useState(OPENING_VISUAL.showHull);
  const [showDeform, setShowDeform] = useState(OPENING_VISUAL.showDeform);
  const [showGlyphs, setShowGlyphs] = useState(OPENING_VISUAL.showGlyphs);
  const [glyphScale, setGlyphScale] = useState(OPENING_VISUAL.glyphScale);
  const [glyphSize, setGlyphSize] = useState(OPENING_VISUAL.glyphSize);
  const [glyphRadius, setGlyphRadius] = useState(OPENING_VISUAL.glyphRadius);
  const [glyphOpacity, setGlyphOpacity] = useState(OPENING_VISUAL.glyphOpacity);
  const [glyphColor, setGlyphColor] = useState(OPENING_VISUAL.glyphColor);
  const [glyphOutline, setGlyphOutline] = useState(OPENING_VISUAL.glyphOutline);
  const [glyphAxes, setGlyphAxes] = useState(OPENING_VISUAL.glyphAxes);
  const [showField, setShowField] = useState(OPENING_VISUAL.showField);
  const [experimentId, setExperimentId] = useState<ExperimentId | null>(DEFAULT_EXPERIMENT);
  const [experimentUndo, setExperimentUndo] = useState<ExperimentVisual | null>(null);
  const [surface, setSurface] = useState<SurfaceId>("residual");
  const [quantity, setQuantity] = useState<QuantityId>("H");
  const [normal, setNormal] = useState<1 | -1>(1);
  const [sigma, setSigma] = useState(0);
  const [percentile, setPercentile] = useState(95);
  const [resolution, setResolution] = useState(64);
  const [probeDeg, setProbeDeg] = useState(0.35);
  const [sphereR, setSphereR] = useState(6371);
  const [bench, setBench] = useState<BenchId>("dome");
  const [benchR, setBenchR] = useState(10);
  const [cal, setCal] = useState<CalibrationSpec>(CALIBRATION_DEFAULTS);
  const [calPointer, setCalPointer] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [observerOn, setObserverOn] = useState(false);
  const [block, setBlock] = useState<Stimulus[] | null>(null);
  const [trialIndex, setTrialIndex] = useState(0);
  const [trialResponses, setTrialResponses] = useState<TrialResponse[]>([]);
  const [deferReveal, setDeferReveal] = useState(false);
  const [trialRevealed, setTrialRevealed] = useState(false);
  const [confidence, setConfidence] = useState(70);
  const trialOnset = useRef(0);
  const answeredId = useRef<string | null>(null);
  const calibration = useMemo(() => summarize(cal), [cal]);
  const activeStimulus = observerOn && block && block.length
    ? block[Math.min(trialIndex, Math.max(0, block.length - 1))] ?? null
    : null;
  const observerDone = Boolean(observerOn && block && trialResponses.length >= block.length);
  const hideTruth = Boolean(observerOn && activeStimulus && !trialRevealed && !observerDone);
  const shown = useMemo(
    () => summarize(activeStimulus ? activeStimulus.spec : cal),
    [activeStimulus, cal],
  );
  const face = observerOn && activeStimulus ? shown : calibration;
  const ledger = observerOn && block && !hideTruth && trialResponses.length > 0 && (trialRevealed || observerDone)
    ? scoreBlock(block, trialResponses)
    : null;
  const exportAllowed = Boolean(block && trialResponses.length > 0 && (observerDone || (!deferReveal && trialRevealed)));
  const calibrationProbe = useMemo(
    () => (calPointer && !hideTruth
      ? probeCalibration(activeStimulus ? activeStimulus.spec : cal, calPointer.w, calPointer.h, calPointer.x, calPointer.y)
      : null),
    [cal, calPointer, activeStimulus, hideTruth],
  );
  const visual = useMemo<ExperimentVisual>(() => ({
    plateMode, showGraticule, showChecker, showDots, showEllipses, showAxes, ellipseFill,
    showField, contours, showHull, showDeform, showGlyphs, glyphScale, glyphSize, glyphRadius,
    glyphOpacity, glyphColor, glyphOutline, glyphAxes, lonStep, latStep, fabricOpacity, lineWeight, dotSize,
    tissotMetric, tissotScale, tissotRadius, ellipseOpacity, ellipseColor, fieldOpacity, surface, quantity,
  }), [
    plateMode, showGraticule, showChecker, showDots, showEllipses, showAxes, ellipseFill,
    showField, contours, showHull, showDeform, showGlyphs, glyphScale, glyphSize, glyphRadius,
    glyphOpacity, glyphColor, glyphOutline, glyphAxes, lonStep, latStep, fabricOpacity, lineWeight, dotSize,
    tissotMetric, tissotScale, tissotRadius, ellipseOpacity, ellipseColor, fieldOpacity, surface, quantity,
  ]);
  const experimentCustom = experimentId != null && !matchesRecipe(visual, experimentById(experimentId).recipe);
  const legendKind = stageLegendKind(visual);
  const [doLoo, setDoLoo] = useState(true);
  const [brown, setBrown] = useState<Brown>(brownZero(1800, 1800, 1800));
  const [fx, setFx] = useState(1800);
  const [fy, setFy] = useState(1800);
  const [affine, setAffine] = useState<Affine2>(IDENTITY_AFFINE);
  const [showCorrection, setShowCorrection] = useState(false);
  const [fitFrame, setFitFrame] = useState<"observed" | "corrected">("observed");
  const [wipe, setWipe] = useState(1);
  const [earthDisplay, setEarthDisplay] = useState(false);
  const [showPrincipal, setShowPrincipal] = useState(false);
  const [showScanCenter, setShowScanCenter] = useState(false);
  const [showEarthCenter, setShowEarthCenter] = useState(false);
  const [showFilmCenter, setShowFilmCenter] = useState(false);
  const [regDelta, setRegDelta] = useState<ReturnType<typeof registrationDelta> | null>(null);
  const [comparison, setComparison] = useState<"archival" | "nasa" | "native" | "earth-display" | null>(null);
  const [opticsNote, setOpticsNote] = useState("Coefficients are zero. This is an ideal pinhole, not a lens calibration.");
  const [compareOn, setCompareOn] = useState(false);
  const [lambdaB, setLambdaB] = useState(0.1);
  const [undistortB, setUndistortB] = useState(false);
  const [locked, setLocked] = useState(false);
  const [bounds, setBounds] = useState({ k1: 0, k2: 0, k3: 0, p1: 0, p2: 0 });
  const [hover, setHover] = useState<{ x: number; y: number; value: number | null; lon: number | null; lat: number | null } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [qual, setQual] = useState<Qual | null>(null);
  const [guardian, setGuardian] = useState<GuardianId>("apollo");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const opticGridRef = useRef<HTMLCanvasElement | null>(null);
  const warpRef = useRef<{ key: string; canvas: HTMLCanvasElement | null } | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const loupeRef = useRef<HTMLCanvasElement | null>(null);
  const paintLoupeRef = useRef<() => void>(() => {});
  const fabricLayer = useRef<{ canvas: HTMLCanvasElement; fabric: StageModel["fabric"]; extra: string } | null>(null);
  const drag = useRef<Drag | null>(null);
  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinch = useRef<Pinch | null>(null);
  const loadGen = useRef(0);
  const undoRef = useRef<Landmark[][]>([]);
  const redoRef = useRef<Landmark[][]>([]);
  const pointsRef = useRef(points);
  const hoverRef = useRef(hover);
  const selectedRef = useRef(selected);
  const viewRef = useRef({ zoom, panX: pan.x, panY: pan.y });
  const zoomHold = useRef<number | null>(null);
  const hoverClock = useRef(0);
  const allowHistorical = virtual || declared;
  const sizeMismatch = !virtual && (plateW !== frame.width || plateH !== frame.height);
  pointsRef.current = points;
  hoverRef.current = hover;
  selectedRef.current = selected;
  viewRef.current.zoom = zoom;
  viewRef.current.panX = pan.x;
  viewRef.current.panY = pan.y;
  const opticModel = useMemo(
    () => assembleModel({ family: "experimental", brown, fx, fy, affine, width: plateW, height: plateH }),
    [brown, fx, fy, affine, plateW, plateH],
  );
  const opticIdentity = isIdentityModel(opticModel);
  const opticLive = showCorrection && fitFrame === "corrected" && !opticIdentity;
  const opticPreview = showCorrection && !opticIdentity;
  const plateCenters = useMemo(
    () => centersFor(plateKind, plateW, plateH, { x: brown.cx, y: brown.cy }),
    [plateKind, plateW, plateH, brown.cx, brown.cy],
  );
  const opticReport = useMemo(
    () => (opticIdentity ? null : mappingReport(opticModel, plateW, plateH)),
    [opticIdentity, opticModel, plateW, plateH],
  );
  const opticSurvey = useMemo(
    () => surveyDomain(opticModel, plateW, plateH, 6),
    [opticModel, plateW, plateH],
  );
  const radialPercent = radialDisplacementPercent(opticModel);
  const opticCue = useMemo(
    () => (opticIdentity ? null : convexityCue(opticModel)),
    [opticIdentity, opticModel],
  );
  const opticalRef = useRef({ live: opticLive, model: opticModel });
  opticalRef.current = { live: opticLive, model: opticModel };

  function adoptNativeFrame(w: number, h: number) {
    const scale = Math.min(w, h) / 2;
    setBrown(brownZero(w / 2, h / 2, scale));
    setFx(scale);
    setFy(scale);
    setAffine(IDENTITY_AFFINE);
    setShowCorrection(false);
    setFitFrame("observed");
    setEarthDisplay(false);
    setWipe(1);
    setRegDelta(null);
    setOpticsNote("Rectilinear reference. The principal point is the scan center, assumed. It is not the Earth, and it is not a calibration.");
  }
  function useFamily(family: OpticalFamily) {
    const next = familyModel(family, plateW, plateH);
    setBrown(next.brown);
    setFx(next.fx);
    setFy(next.fy);
    setAffine(next.affine);
    setRegDelta(null);
    setOpticsNote(authorityLine(next));
  }
  function useSensitivity(percent: number) {
    const next = sensitivityModel(percent, plateW, plateH);
    setBrown(next.brown);
    setFx(next.fx);
    setFy(next.fy);
    setAffine(next.affine);
    setRegDelta(null);
    const signed = `${percent > 0 ? "+" : ""}${percent}%`;
    setOpticsNote(`Sensitivity experiment, ${signed} radial displacement at ${REFERENCE_RADIUS_FRACTION} of the normalization radius. Not a documented lens tolerance. The Brown–Conrady coefficients stay editable. historicallyCalibrated remains false.`);
  }
  function editBrown(next: Brown) {
    setBrown(next);
    setRegDelta(null);
  }
  function shownPoint(p: { x: number; y: number }) {
    const current = opticalRef.current;
    if (!current.live) return p;
    return opticalInverse(p, current.model) ?? p;
  }
  function storedPoint(p: { x: number; y: number }) {
    const current = opticalRef.current;
    if (!current.live) return p;
    return opticalForward(p, current.model);
  }

  function forgetHistory() {
    undoRef.current = [];
    redoRef.current = [];
  }
  function commitPoints(next: Landmark[]) {
    undoRef.current.push(pointsRef.current.map((p) => ({ ...p })));
    if (undoRef.current.length > 80) undoRef.current.shift();
    redoRef.current = [];
    pointsRef.current = next;
    setPoints(next);
  }
  function undoPoints() {
    const prev = undoRef.current.pop();
    if (!prev) return;
    redoRef.current.push(pointsRef.current.map((p) => ({ ...p })));
    pointsRef.current = prev;
    setPoints(prev);
  }
  function redoPoints() {
    const next = redoRef.current.pop();
    if (!next) return;
    undoRef.current.push(pointsRef.current.map((p) => ({ ...p })));
    pointsRef.current = next;
    setPoints(next);
  }
  function applyCamera(cam: Camera) {
    viewRef.current.zoom = cam.zoom;
    viewRef.current.panX = cam.panX;
    viewRef.current.panY = cam.panY;
    setZoom(cam.zoom);
    setPan({ x: cam.panX, y: cam.panY });
  }
  function resetView() {
    applyCamera(fitCamera());
  }
  function readScene(canvas: HTMLCanvasElement): { fr: Frame; domain: Domain } | null {
    const s = Number(canvas.dataset.s);
    const dw = Number(canvas.dataset.dw);
    const dh = Number(canvas.dataset.dh);
    if (!(s > 0) || !(dw > 0) || !(dh > 0)) return null;
    return {
      fr: {
        s, ox: Number(canvas.dataset.ox), oy: Number(canvas.dataset.oy), dw, dh,
        base: Number(canvas.dataset.base) || s,
      },
      domain: {
        minX: Number(canvas.dataset.minx), minY: Number(canvas.dataset.miny),
        maxX: Number(canvas.dataset.maxx), maxY: Number(canvas.dataset.maxy),
        yDown: canvas.dataset.ydown === "1",
      },
    };
  }
  function worldFromClient(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const scene = readScene(canvas);
    if (!scene) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const cssw = Number(canvas.dataset.cssw) || rect.width;
    const cssh = Number(canvas.dataset.cssh) || rect.height;
    const sx = ((clientX - rect.left) / rect.width) * cssw;
    const sy = ((clientY - rect.top) / rect.height) * cssh;
    return screenToWorld(scene.fr, sx, sy, scene.domain);
  }
  function worldAtCenter() {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const scene = readScene(canvas);
    if (!scene) return null;
    return screenToWorld(scene.fr, Number(canvas.dataset.cssw) / 2, Number(canvas.dataset.cssh) / 2, scene.domain);
  }
  function zoomAt(sx: number, sy: number, factor: number) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scene = readScene(canvas);
    if (!scene) return;
    const cssw = Number(canvas.dataset.cssw);
    const cssh = Number(canvas.dataset.cssh);
    if (!(cssw > 0) || !(cssh > 0)) return;
    const cam = viewRef.current;
    applyCamera(zoomAbout(scene.domain, cssw, cssh, { zoom: cam.zoom, panX: cam.panX, panY: cam.panY }, sx, sy, factor));
  }
  function placeAt(wpt: { x: number; y: number }) {
    const native = storedPoint(wpt);
    const suggested = stage.sampleAt(wpt.x, wpt.y);
    const id = `v-${Date.now().toString(36)}-${pointsRef.current.length}`;
    commitPoints([...pointsRef.current, {
      id, name: "New landmark", x: native.x, y: native.y, homeX: native.x, homeY: native.y,
      lon: suggested?.lon ?? 0, lat: suggested?.lat ?? 0,
      fit: true, withhold: false, vertex: false, source: "visitor", ready: suggested?.lon != null,
    }]);
    setSelected(id);
  }
  function placeAtCenter() {
    const wpt = worldAtCenter();
    if (wpt) placeAt(wpt);
  }
  function moveSelectedToCenter() {
    const id = selectedRef.current;
    const wpt = worldAtCenter();
    if (!id || !wpt) return;
    const native = storedPoint(wpt);
    commitPoints(pointsRef.current.map((p) => (p.id === id ? { ...p, x: native.x, y: native.y } : p)));
  }

  useEffect(() => {
    fetch(publicUrl("/observatory/qualification.json")).then((r) => r.json()).then((j) => setQual(j as Qual)).catch(() => setQual(null));
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const apply = () => setCoarse(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLayoutTick((n) => n + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [expanded]);

  async function decodePlate(buf: ArrayBuffer) {
    const sha = await sha256Hex(buf);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([buf]));
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("The plate could not be decoded."));
      el.src = url;
    });
    return { sha, img };
  }

  async function loadCatalog(which: "nasa-svs-30613" | "nasa-archival", remote: boolean) {
    const gen = ++loadGen.current;
    const spec = which === "nasa-svs-30613" ? NASA_SVS : NASA_ARCHIVAL;
    setPlateNote(remote ? `Fetching ${spec.remoteUrl}` : `Loading ${spec.fileName}`);
    setRegistration("loading");
    try {
      const res = await fetch(remote ? spec.remoteUrl : publicUrl(spec.localUrl));
      if (!res.ok) throw new Error(String(res.status));
      const { sha, img } = await decodePlate(await res.arrayBuffer());
      if (gen !== loadGen.current) return;
      const hashOk = sha === spec.sha256;
      const sizeOk = img.naturalWidth === spec.width && img.naturalHeight === spec.height;
      forgetHistory();
      setImage(img);
      setVirtual(false);
      setDeclared(false);
      setPlateKind(spec.kind);
      setFileName(spec.fileName);
      setFileSha(sha);
      setPlateW(img.naturalWidth);
      setPlateH(img.naturalHeight);
      setFrameId("readme-3600");
      setOrientationNote(spec.orientation);
      setCropNote(spec.crop);
      setRemoteUsed(remote ? spec.remoteUrl : publicUrl(spec.localUrl));
      setDraft(IDENTITY_TRANSFORM);
      setPoints(historical());
      pointsRef.current = historical();
      adoptNativeFrame(img.naturalWidth, img.naturalHeight);
      applyCamera(fitCamera());
      setView("plate");
      if (!hashOk || !sizeOk) {
        setRegistration("hash-mismatch");
        setPlateNote(`${spec.title} decoded at ${img.naturalWidth}×${img.naturalHeight}, but the bytes do not match the recorded file ${spec.sha256}. The historical preset stays out.`);
        return;
      }
      if (which === "nasa-svs-30613") {
        setRegistration("checked-not-surveyed");
        setPlateNote(SVS_REGISTRATION_NOTE);
      } else {
        setRegistration("unregistered");
        setPlateNote(ARCHIVAL_REGISTRATION_NOTE);
      }
    } catch {
      if (gen !== loadGen.current) return;
      setRegistration(remote ? "unregistered" : "hash-mismatch");
      setPlateNote(
        remote
          ? "That NASA URL did not load from this page. The hosted copy is the reliable plate. Nothing was substituted."
          : "The hosted NASA plate did not load. Use an upload, or the empty plate.",
      );
    }
  }

  function loadFile(file: File) {
    const gen = ++loadGen.current;
    const reader = new FileReader();
    reader.onload = () => {
      const buf = reader.result as ArrayBuffer;
      decodePlate(buf).then(({ sha, img }) => {
        if (gen !== loadGen.current) return;
        forgetHistory();
        setImage(img); setFileName(file.name); setFileSha(sha); setVirtual(false); setDeclared(false);
        setPlateKind("upload"); setRegistration("unregistered"); setRemoteUsed(null);
        setPlateW(img.naturalWidth); setPlateH(img.naturalHeight);
        setOrientationNote("Orientation is the decoded raster (naturalWidth × naturalHeight). The EXIF tag is not read on an upload.");
        setCropNote("None applied. The file is the plate until you declare a transform.");
        setPlateNote("Custom photograph. The historical preset is refused until you declare a registration you have checked. A matching side length is not a registration.");
        const reset = pointsRef.current.map((p) => (p.source === "historical" ? { ...p, x: p.homeX, y: p.homeY } : p));
        pointsRef.current = reset;
        setPoints(reset);
        setDraft(IDENTITY_TRANSFORM);
        adoptNativeFrame(img.naturalWidth, img.naturalHeight);
        setView("plate");
        applyCamera(fitCamera());
      }).catch(() => setPlateNote("That file did not decode as an image."));
    };
    reader.readAsArrayBuffer(file);
  }

  function emptyPlate() {
    loadGen.current += 1;
    forgetHistory();
    setImage(null); setVirtual(true); setDeclared(false); setPlateKind("virtual");
    setRegistration("empty"); setFileName(null); setFileSha(null); setRemoteUsed(null);
    setPlateW(frame.width); setPlateH(frame.height); setDraft(IDENTITY_TRANSFORM);
    pointsRef.current = [];
    setPoints([]);
    setSelected(null);
    setOrientationNote("No photograph.");
    setCropNote("None.");
    setPlateNote("Empty experimental plate. No photograph and no historical landmarks. Points you add are yours.");
    adoptNativeFrame(frame.width, frame.height);
    applyCamera(fitCamera());
  }

  function virtualFilm() {
    loadGen.current += 1;
    forgetHistory();
    setImage(null); setVirtual(true); setDeclared(false); setPlateKind("virtual");
    setRegistration("virtual-film"); setFileName(null); setFileSha(null); setRemoteUsed(null);
    setPlateW(frame.width); setPlateH(frame.height); setDraft(IDENTITY_TRANSFORM);
    const next = historical();
    pointsRef.current = next;
    setPoints(next);
    setOrientationNote("No photograph. Pixel frame is the declared registration frame, not a scan.");
    setCropNote("None.");
    setPlateNote("Virtual film. The 17 landmarks are in their historical pixels because there is no photograph to disagree with.");
    adoptNativeFrame(frame.width, frame.height);
    setSelected("hist-0");
    applyCamera(fitCamera());
  }

  function exportJson() {
    const payload = {
      instrument: "MrYLabs Observatory A17-R1",
      exportedAt: new Date().toISOString(),
      caveat: "Synthetic TPS residual height is not a measured depth. Zero distortion coefficients are an ideal pinhole, not a calibration of AS17-148-22727. WGS84 curvature and spherical excess belong to the ellipsoid model, not to this photograph.",
      legacySolverSha256: SOLVER_SHA256,
      historicalCsvSha256: CSV_SHA256,
      plate: {
        virtual, declared, kind: plateKind, registration, fileName, sha256: fileSha,
        width: plateW, height: plateH, orientation: orientationNote, crop: cropNote,
        source: remoteUsed, declaredFrame: frame, transform: draft, sizeMismatch,
        note: plateNote,
      },
      cameraNominal: CAMERA_NOMINAL,
      optics: transformationChain({
        kind: plateKind,
        sha256: fileSha,
        width: plateW,
        height: plateH,
        model: opticModel,
        analyticalFrame: opticLive ? "corrected" : "observed",
        correctionApplied: opticPreview,
        earthDisplay,
        zoom,
        panX: pan.x,
        panY: pan.y,
      }),
      note: opticsNote,
      fit: { lambda, lonStep, latStep, surface, quantity, normal, sigma, percentile, resolution, probeDeg, sphereRkm: sphereR },
      points,
      results: {
        errors: stage.errors, trainFwdRmsDeg: stage.trainFwdRmsDeg, trainInvRmsPx: stage.trainInvRmsPx,
        roundtripOnMarksPx: stage.roundtripOnMarksPx, roundtripOffMarksPx: stage.roundtripOffMarksPx,
        foldNeg: stage.foldNeg, localReversals: stage.localReversals, foldSamples: stage.foldSamples, minDet: stage.minDet,
        loo: stage.loo, looRmseKm: stage.looRmseKm, withheld: stage.withheld, withheldRmseKm: stage.withheldRmseKm,
        compare: stage.compare, excess: stage.excess,
        fabric: stage.fabric ? { cells: stage.fabric.cells, lonStep: stage.fabric.lonStep, latStep: stage.fabric.latStep, requestedLonStep: stage.fabric.requestedLonStep, requestedLatStep: stage.fabric.requestedLatStep, orientation: stage.fabric.orientation, subdiv: stage.fabric.subdiv, mode: plateMode, note: stage.fabric.note } : null,
        tissot: stage.tissot ? { metric: stage.tissot.metric, unit: stage.tissot.unit, ellipses: stage.tissot.samples.length, scale: tissotScale, radius: tissotRadius, note: stage.tissot.note } : null,
        field: stage.grid ? { label: stage.grid.label, unit: stage.grid.unit, caveat: stage.grid.caveat, vlim: stage.grid.vlim, clip: stage.grid.clip } : null,
      },
    };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    a.download = "a17-r1-experiment.json";
    a.click();
  }

  useEffect(() => {
    void loadCatalog("nasa-svs-30613", false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const analyticPoints = useMemo(
    () => analyticalLandmarks(points, opticModel, opticLive),
    [points, opticLive, opticModel],
  );

  const stage: StageModel = useMemo(() => {
    if (view === "bench") return computeBench({ bench, quantity, normal, R: benchR, resolution });
    if (view === "calibrate") return computeBench({ bench: "plane", quantity: "H", normal: 1, R: 1, resolution: 24 });
    const ghostPts = !allowHistorical ? analyticalLandmarks(transformedGhosts(points, draft), opticModel, opticLive) : [];
    const quiet = brownZero(plateW / 2, plateH / 2, Math.min(plateW, plateH) / 2);
    const wantTissot = view === "plate" && (showEllipses || showGlyphs || plateMode !== "photo");
    return computePlate({
      points: view === "archive" ? [] : analyticPoints,
      allowHistorical: view !== "archive" && allowHistorical,
      ghosts: view === "plate" ? ghostPts : [],
      lambda, lonStep, latStep,
      showGraticule: view === "plate" && showGraticule,
      showDeform: view === "plate" && showDeform,
      showField: view === "plate" && (showField || contours),
      weave: view === "plate" && plateMode !== "photo" && (showChecker || showDots),
      tissotMetric: wantTissot ? tissotMetric : null,
      surface, quantity, normal, sigma, percentile, resolution, probeDeg, sphereRkm: sphereR,
      plateW, plateH, doLoo: view === "plate" && doLoo, brown: opticLive ? quiet : brown,
      compare: view === "plate" && compareOn ? { lambdaB, undistortB: opticLive ? false : undistortB, locked, maxAbs: bounds } : null,
    });
  }, [view, bench, quantity, normal, benchR, resolution, points, analyticPoints, allowHistorical, draft, lambda, lonStep, latStep, showGraticule, showDeform, showField, contours, surface, sigma, percentile, probeDeg, sphereR, plateW, plateH, doLoo, brown, compareOn, lambdaB, undistortB, locked, bounds, plateMode, showChecker, showDots, showEllipses, showGlyphs, tissotMetric, opticLive, opticModel]);

  const opticStamp = `${opticPreview}|${fitFrame}|${wipe}|${showPrincipal}|${showScanCenter}|${showEarthCenter}|${showFilmCenter}|${brown.cx}|${brown.cy}|${brown.k1}|${brown.k2}|${brown.k3}|${brown.p1}|${brown.p2}|${brown.scale}|${fx}|${fy}|${affine.a}|${affine.b}|${affine.c}|${affine.d}|${affine.tx}|${affine.ty}`;

  useEffect(() => {
    const canvas = canvasRef.current;
    const holder = frameRef.current;
    if (!canvas || !holder || view === "archive" || view === "calibrate") return;
    const w = holder.clientWidth;
    const h = holder.clientHeight;
    if (w < 40 || h < 40) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#07090c";
    ctx.fillRect(0, 0, w, h);
    const domain = stage.domain;
    const fr = frameOf(domain, w, h, { zoom, panX: pan.x, panY: pan.y });
    const toS = (x: number, y: number) => {
      const nx = (x - domain.minX) / fr.dw;
      const ny = domain.yDown ? (y - domain.minY) / fr.dh : (domain.maxY - y) / fr.dh;
      return { x: fr.ox + nx * fr.dw * fr.s, y: fr.oy + ny * fr.dh * fr.s };
    };
    const a = toS(domain.minX, domain.yDown ? domain.minY : domain.maxY);
    const b = toS(domain.maxX, domain.yDown ? domain.maxY : domain.minY);
    ctx.strokeStyle = "#2c3844";
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    if (image && view === "plate" && plateMode !== "texture") {
      let warpCanvas: HTMLCanvasElement | null = null;
      if (opticPreview && fitFrame === "corrected") {
        const key = `${image.src}|${image.naturalWidth}|${image.naturalHeight}|${opticStamp}`;
        if (!warpRef.current || warpRef.current.key !== key) {
          const maxSide = 720;
          const s = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
          const sw = Math.max(2, Math.round(image.naturalWidth * s));
          const sh = Math.max(2, Math.round(image.naturalHeight * s));
          const srcCanvas = document.createElement("canvas");
          srcCanvas.width = sw;
          srcCanvas.height = sh;
          const sctx = srcCanvas.getContext("2d", { willReadFrequently: true });
          if (sctx) {
            sctx.drawImage(image, 0, 0, sw, sh);
            const src = sctx.getImageData(0, 0, sw, sh);
            const warped = warpRaster({ width: sw, height: sh, data: src.data }, scaleModel(opticModel, s));
            if (!warped.rejected) {
              const out = document.createElement("canvas");
              out.width = sw;
              out.height = sh;
              out.getContext("2d")?.putImageData(new ImageData(warped.data, sw, sh), 0, 0);
              warpRef.current = { key, canvas: out };
            } else {
              warpRef.current = { key, canvas: null };
            }
          }
        }
        warpCanvas = warpRef.current?.key === key ? warpRef.current.canvas : null;
      }
      if (warpCanvas && opticPreview && fitFrame === "corrected") {
        ctx.drawImage(warpCanvas, a.x, a.y, b.x - a.x, b.y - a.y);
        if (wipe < 0.999) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(a.x + (b.x - a.x) * wipe, a.y, (b.x - a.x) * (1 - wipe), Math.abs(b.y - a.y));
          ctx.clip();
          ctx.drawImage(image, a.x, a.y, b.x - a.x, b.y - a.y);
          ctx.restore();
        }
      } else {
        ctx.drawImage(image, a.x, a.y, b.x - a.x, b.y - a.y);
      }
    }
    if (stage.grid && showField) {
      ctx.save();
      ctx.globalAlpha = fieldOpacity;
      const paint = paintField(stage.grid);
      const g0 = toS(stage.grid.minX, domain.yDown ? stage.grid.minY : stage.grid.maxY);
      const g1 = toS(stage.grid.maxX, domain.yDown ? stage.grid.maxY : stage.grid.minY);
      ctx.drawImage(paint, g0.x, g0.y, g1.x - g0.x, g1.y - g0.y);
      ctx.restore();
    }
    if (plateMode !== "photo" && stage.fabric && (showChecker || showDots)) {
      const extra = `${showChecker}|${showDots}|${dotSize}|${plateW}|${plateH}`;
      let layer = fabricLayer.current;
      if (!layer || layer.fabric !== stage.fabric || layer.extra !== extra) {
        const canvas = layer?.canvas ?? document.createElement("canvas");
        const side = Math.min(1400, Math.max(32, plateW));
        canvas.width = Math.round(side);
        canvas.height = Math.max(1, Math.round(side * (plateH / Math.max(plateW, 1))));
        const fctx = canvas.getContext("2d");
        if (fctx) paintFabric(fctx, canvas.width, canvas.height, plateW, plateH, stage.fabric, { checker: showChecker, dots: showDots, dotR: dotSize });
        layer = { canvas, fabric: stage.fabric, extra };
        fabricLayer.current = layer;
      }
      ctx.save();
      ctx.globalAlpha = fabricOpacity;
      ctx.drawImage(layer.canvas, a.x, a.y, b.x - a.x, b.y - a.y);
      ctx.restore();
    }
    if (contours && stage.grid) {
      const grid = stage.grid;
      ctx.lineWidth = 1;
      for (const level of [0, grid.vlim * 0.66, -grid.vlim * 0.66]) {
        ctx.strokeStyle = level === 0 ? "rgba(255,255,255,0.9)" : "rgba(230,225,214,0.55)";
        ctx.beginPath();
        for (const [c0, r0, c1, r1] of isoSegments(grid.values, grid.cols, grid.rows, level)) {
          const x0 = grid.minX + (c0 / Math.max(1, grid.cols - 1)) * (grid.maxX - grid.minX);
          const y0 = grid.minY + (r0 / Math.max(1, grid.rows - 1)) * (grid.maxY - grid.minY);
          const x1 = grid.minX + (c1 / Math.max(1, grid.cols - 1)) * (grid.maxX - grid.minX);
          const y1 = grid.minY + (r1 / Math.max(1, grid.rows - 1)) * (grid.maxY - grid.minY);
          const p0 = toS(x0, y0);
          const p1 = toS(x1, y1);
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
        }
        ctx.stroke();
      }
    }
    if (showHull && stage.safeHull.length) {
      ctx.beginPath();
      stage.safeHull.forEach((p, i) => {
        const q = toS(p.x, p.y);
        if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
      });
      ctx.closePath();
      ctx.strokeStyle = "rgba(196,164,106,0.85)";
      ctx.stroke();
    }
    if (showGraticule && plateMode !== "photo") {
      ctx.lineWidth = lineWeight;
      ctx.lineJoin = "round";
      for (const lineOf of stage.graticule) {
        ctx.beginPath();
        lineOf.pts.forEach((p, i) => {
          const q = toS(p.x, p.y);
          if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
        });
        ctx.strokeStyle = lineOf.folded ? "rgba(183,28,28,0.95)" : "rgba(230,225,214,0.88)";
        ctx.stroke();
      }
      ctx.lineWidth = 1;
    }
    if (showEllipses && stage.tissot && plateMode !== "photo") {
      const platePerScreen = Math.max(fr.s, 1e-6);
      const gain = tissotScale === "absolute" ? (stage.tissot.metric === "raw" ? tissotRadius : tissotRadius * 1000) : 0;
      ctx.save();
      ctx.globalAlpha = ellipseOpacity;
      ctx.lineWidth = 1.6;
      for (const sample of stage.tissot.samples) {
        const scale = tissotScale === "normalized" ? tissotRadius / (Math.max(sample.sigmaMax, 1e-12) * platePerScreen) : gain;
        ctx.beginPath();
        for (let i = 0; i <= 36; i++) {
          const offset = ellipsePoint(sample, scale, (2 * Math.PI * i) / 36);
          const q = toS(sample.x + offset.x, sample.y + offset.y);
          if (i === 0) ctx.moveTo(q.x, q.y);
          else ctx.lineTo(q.x, q.y);
        }
        ctx.closePath();
        ctx.fillStyle = ellipseColor;
        ctx.strokeStyle = sample.orientation === "reversed" ? "#b71c1c" : ellipseColor;
        if (ellipseFill) ctx.fill();
        ctx.stroke();
        if (showAxes) {
          const major = ellipsePoint(sample, scale, 0);
          const minor = ellipsePoint(sample, scale, Math.PI / 2);
          const west = toS(sample.x - major.x, sample.y - major.y);
          const east = toS(sample.x + major.x, sample.y + major.y);
          const south = toS(sample.x - minor.x, sample.y - minor.y);
          const north = toS(sample.x + minor.x, sample.y + minor.y);
          ctx.beginPath();
          ctx.moveTo(west.x, west.y);
          ctx.lineTo(east.x, east.y);
          ctx.moveTo(south.x, south.y);
          ctx.lineTo(north.x, north.y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    if (showGlyphs && stage.tissot && (plateMode !== "photo" || showGlyphs)) {
      const platePerScreen = Math.max(fr.s, 1e-6);
      ctx.save();
      ctx.globalAlpha = glyphOpacity;
      ctx.lineWidth = 1.35;
      for (const sample of stage.tissot.samples) {
        const gain = glyphGain(sample, {
          scale: glyphScale,
          sizePx: glyphSize,
          radius: glyphRadius,
          metric: stage.tissot.metric,
          platePerScreen,
        });
        const stroke = glyphStroke(sample.orientation, glyphColor);
        ctx.setLineDash(stroke.dash);
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.warning ? 1.8 : 1.35;
        if (glyphOutline) {
          ctx.beginPath();
          for (let i = 0; i <= 32; i++) {
            const offset = ellipsePoint(sample, gain, (2 * Math.PI * i) / 32);
            const q = toS(sample.x + offset.x, sample.y + offset.y);
            if (i === 0) ctx.moveTo(q.x, q.y);
            else ctx.lineTo(q.x, q.y);
          }
          ctx.closePath();
          ctx.stroke();
        }
        if (glyphAxes) {
          const major = ellipsePoint(sample, gain, 0);
          const minor = ellipsePoint(sample, gain, Math.PI / 2);
          const west = toS(sample.x - major.x, sample.y - major.y);
          const east = toS(sample.x + major.x, sample.y + major.y);
          const south = toS(sample.x - minor.x, sample.y - minor.y);
          const north = toS(sample.x + minor.x, sample.y + minor.y);
          ctx.beginPath();
          ctx.moveTo(west.x, west.y);
          ctx.lineTo(east.x, east.y);
          ctx.moveTo(south.x, south.y);
          ctx.lineTo(north.x, north.y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.strokeStyle = "rgba(196,164,106,0.9)";
    for (const qv of stage.quiver) {
      const p = toS(qv.x, qv.y);
      const t = toS(qv.x + qv.dx, qv.y + qv.dy);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(t.x, t.y); ctx.stroke();
    }
    const compact = coarse || w < 900;
    const editingPoints = tool === "move" || tool === "place";
    if (editingPoints) {
      for (const g of stage.ghosts) {
        const q = toS(g.x, g.y);
        ctx.beginPath(); ctx.arc(q.x, q.y, compact ? 3 : 4, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(183,28,28,0.95)"; ctx.stroke();
      }
      const mark = compact ? 2.4 : 3.4;
      for (const p of points.filter((pt) => pt.source === "visitor" || allowHistorical)) {
        const shown = shownPoint(p);
        const q = toS(shown.x, shown.y);
        const rad = p.id === selected ? mark + 1.4 : mark;
        ctx.beginPath(); ctx.arc(q.x, q.y, rad, 0, Math.PI * 2);
        ctx.fillStyle = p.withhold ? "#8e98a3" : "#c4a46a";
        ctx.fill();
        if (p.id === selected) {
          ctx.strokeStyle = "#e6e1d6";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(q.x - 9, q.y); ctx.lineTo(q.x + 9, q.y);
          ctx.moveTo(q.x, q.y - 9); ctx.lineTo(q.x, q.y + 9);
          ctx.stroke();
        }
      }
    }
    if (compact && view === "plate") {
      ctx.strokeStyle = "rgba(196,164,106,0.95)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 11, h / 2); ctx.lineTo(w / 2 + 11, h / 2);
      ctx.moveTo(w / 2, h / 2 - 11); ctx.lineTo(w / 2, h / 2 + 11);
      ctx.stroke();
    }
    if (view === "plate") {
      const markCenter = (at: { x: number; y: number } | null, color: string, label: string) => {
        if (!at) return;
        const shown = shownPoint(at);
        const q = toS(shown.x, shown.y);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(q.x - 11, q.y); ctx.lineTo(q.x + 11, q.y);
        ctx.moveTo(q.x, q.y - 11); ctx.lineTo(q.x, q.y + 11);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.font = "11px sans-serif";
        ctx.fillText(label, q.x + 8, q.y - 6);
      };
      if (showScanCenter) markCenter(plateCenters.scan, "#8e98a3", "scan");
      if (showEarthCenter) markCenter(plateCenters.earth, "#7aa2c4", "earth");
      if (showPrincipal) markCenter({ x: plateCenters.principal.x, y: plateCenters.principal.y }, "#c4a46a", "principal");
      if (showFilmCenter) {
        ctx.fillStyle = "#c4a46a";
        ctx.font = "12px sans-serif";
        ctx.fillText("Film frame center is not in this file.", 14, 20);
      }
    }
    Object.assign(canvas.dataset, {
      cssw: String(w), cssh: String(h),
      ox: String(fr.ox), oy: String(fr.oy), s: String(fr.s), base: String(fr.base),
      dw: String(fr.dw), dh: String(fr.dh),
      minx: String(domain.minX), miny: String(domain.minY), maxx: String(domain.maxX), maxy: String(domain.maxY),
      ydown: domain.yDown ? "1" : "0",
    });
    paintLoupeRef.current();
  }, [stage, image, view, zoom, pan, showHull, showField, contours, fieldOpacity, points, selected, allowHistorical, layoutTick, coarse, loupe, plateMode, showChecker, showDots, fabricOpacity, dotSize, lineWeight, plateW, plateH, showEllipses, tissotScale, tissotRadius, ellipseOpacity, ellipseColor, ellipseFill, showAxes, showGlyphs, glyphScale, glyphSize, glyphRadius, glyphOpacity, glyphColor, glyphOutline, glyphAxes, tool, opticStamp, opticPreview, opticModel, fitFrame, wipe, showPrincipal, showScanCenter, showEarthCenter, showFilmCenter, plateCenters]);

  useEffect(() => {
    const canvas = opticGridRef.current;
    if (!canvas || tab !== "optics") return;
    const w = Math.max(160, canvas.clientWidth || 280);
    const h = 168;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#07090c";
    ctx.fillRect(0, 0, w, h);
    const map = (p: { x: number; y: number }) => ({ x: (p.x / Math.max(plateW, 1)) * w, y: (p.y / Math.max(plateH, 1)) * h });
    ctx.lineWidth = 1;
    for (const line of gridLines(opticModel, plateW, plateH, 8)) {
      ctx.beginPath();
      line.observed.forEach((p, i) => {
        const q = map(p);
        if (i === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      });
      ctx.strokeStyle = opticIdentity ? "rgba(142,152,163,0.85)" : "rgba(196,164,106,0.92)";
      ctx.stroke();
    }
  }, [tab, opticModel, plateW, plateH, opticIdentity, layoutTick]);

  useEffect(() => {
    if (view !== "calibrate") return;
    const canvas = canvasRef.current;
    const holder = frameRef.current;
    if (!canvas || !holder) return;
    const w = holder.clientWidth;
    const h = holder.clientHeight;
    if (w < 40 || h < 40) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const stimulus = observerOn && block ? block[Math.min(trialIndex, Math.max(0, block.length - 1))] ?? null : null;
    const done = Boolean(observerOn && block && trialResponses.length >= block.length);
    const blind = Boolean(observerOn && stimulus && !trialRevealed && !done);
    paintCalibration(ctx, w, h, stimulus ? stimulus.spec : cal, blind);
    canvas.dataset.cssw = String(w);
    canvas.dataset.cssh = String(h);
    canvas.dataset.view = "calibrate";
  }, [view, cal, layoutTick, observerOn, block, trialIndex, trialRevealed, trialResponses.length]);

  useEffect(() => {
    if (view === "calibrate" && observerOn && hideTruth) trialOnset.current = performance.now();
  }, [view, observerOn, hideTruth, trialIndex]);

  function onPointerDown(ev: ReactPointerEvent<HTMLCanvasElement>) {
    if (view !== "plate") return;
    if (ev.button === 1) ev.preventDefault();
    const canvas = ev.currentTarget;
    canvas.setPointerCapture(ev.pointerId);
    pointers.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const wpt = worldFromClient(ev.clientX, ev.clientY);
    const s = Number(canvas.dataset.s) || 1;
    const drawable = pointsRef.current.filter((p) => p.source === "visitor" || allowHistorical);
    const hit = wpt ? drawable.find((p) => {
      const shown = shownPoint(p);
      return Math.hypot(shown.x - wpt.x, shown.y - wpt.y) < ((coarse ? 28 : 16) / s);
    }) : undefined;
    const intent = gestureIntent({
      coarse, directTouch, pointers: pointers.current.size, button: ev.button, space: spaceDown, tool, hit: Boolean(hit),
    });
    if (intent === "pinch") {
      const pts = [...pointers.current.values()];
      if (pts.length >= 2) {
        pinch.current = {
          dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1,
          cx: (pts[0].x + pts[1].x) / 2,
          cy: (pts[0].y + pts[1].y) / 2,
          panX: viewRef.current.panX,
          panY: viewRef.current.panY,
          zoom: viewRef.current.zoom,
        };
      }
      drag.current = null;
      setPointDrag(false);
      return;
    }
    if (intent === "none") {
      drag.current = null;
      setPointDrag(false);
      return;
    }
    if (intent === "select" && hit) {
      setSelected(hit.id);
      drag.current = null;
      setPointDrag(false);
      return;
    }
    if (intent === "place" && wpt) {
      placeAt(wpt);
      drag.current = null;
      setPointDrag(false);
      return;
    }
    if (intent === "move" && hit && wpt) {
      setSelected(hit.id);
      drag.current = { kind: "point", id: hit.id, lx: ev.clientX, ly: ev.clientY, snapshot: pointsRef.current.map((p) => ({ ...p })), moved: false };
      setPointDrag(true);
      return;
    }
    if (intent === "pan") {
      drag.current = { kind: "pan", lx: ev.clientX, ly: ev.clientY };
      setPointDrag(false);
    }
  }

  function onPointerMove(ev: ReactPointerEvent<HTMLCanvasElement>) {
    if (view === "calibrate") {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const cssw = Number(canvas.dataset.cssw) || rect.width;
      const cssh = Number(canvas.dataset.cssh) || rect.height;
      const now = performance.now();
      if (now - hoverClock.current > 40) {
        hoverClock.current = now;
        setCalPointer({
          x: ((ev.clientX - rect.left) / rect.width) * cssw,
          y: ((ev.clientY - rect.top) / rect.height) * cssh,
          w: cssw,
          h: cssh,
        });
      }
      return;
    }
    if (pointers.current.has(ev.pointerId)) pointers.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const wpt = worldFromClient(ev.clientX, ev.clientY);
    if (wpt && view !== "archive") {
      const sample = stage.sampleAt(wpt.x, wpt.y);
      const next = { x: wpt.x, y: wpt.y, value: sample && Number.isFinite(sample.value) ? sample.value : null, lon: sample?.lon ?? null, lat: sample?.lat ?? null };
      hoverRef.current = next;
      paintLoupeRef.current();
      const now = performance.now();
      if (now - hoverClock.current > 40) {
        hoverClock.current = now;
        setHover(next);
      }
    }
    const activePinch = pinch.current;
    if (activePinch && pointers.current.size >= 2 && (directTouch || !coarse)) {
      const pts = [...pointers.current.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      const cx = (pts[0].x + pts[1].x) / 2;
      const cy = (pts[0].y + pts[1].y) / 2;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cssw = Number(canvas.dataset.cssw) || rect.width;
      const cssh = Number(canvas.dataset.cssh) || rect.height;
      const factor = dist / activePinch.dist;
      if (Math.abs(factor - 1) > 0.02) {
        const sx = ((cx - rect.left) / rect.width) * cssw;
        const sy = ((cy - rect.top) / rect.height) * cssh;
        const scene = readScene(canvas);
        if (!scene) return;
        applyCamera(zoomAbout(scene.domain, cssw, cssh, { zoom: activePinch.zoom, panX: activePinch.panX, panY: activePinch.panY }, sx, sy, factor));
      } else {
        applyCamera({ zoom: activePinch.zoom, panX: activePinch.panX + (cx - activePinch.cx), panY: activePinch.panY + (cy - activePinch.cy) });
      }
      return;
    }
    if (!drag.current) return;
    if (drag.current.kind === "pan") {
      const dx = ev.clientX - drag.current.lx;
      const dy = ev.clientY - drag.current.ly;
      drag.current.lx = ev.clientX;
      drag.current.ly = ev.clientY;
      applyCamera({ zoom: viewRef.current.zoom, panX: viewRef.current.panX + dx, panY: viewRef.current.panY + dy });
      return;
    }
    if (drag.current.kind === "point" && drag.current.id && wpt) {
      const id = drag.current.id;
      drag.current.moved = true;
      const native = storedPoint(wpt);
      setPoints((ps) => {
        const next = ps.map((p) => (p.id === id ? { ...p, x: native.x, y: native.y } : p));
        pointsRef.current = next;
        return next;
      });
    }
  }

  function endPointer(ev: ReactPointerEvent<HTMLCanvasElement>) {
    pointers.current.delete(ev.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (drag.current?.kind === "point" && drag.current.snapshot && drag.current.moved) {
      undoRef.current.push(drag.current.snapshot);
      if (undoRef.current.length > 80) undoRef.current.shift();
      redoRef.current = [];
    }
    drag.current = null;
    setPointDrag(false);
  }

  useEffect(() => {
    const down = (ev: KeyboardEvent) => {
      const el = ev.target as HTMLElement | null;
      const typing = !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
      if (ev.key === "Escape") { setExpanded(false); return; }
      if (ev.code === "Space") {
        if (!typing) { ev.preventDefault(); setSpaceDown(true); }
        return;
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") {
        if (typing) return;
        ev.preventDefault();
        if (ev.shiftKey) redoPoints(); else undoPoints();
        return;
      }
      if (typing) return;
      const step = ev.shiftKey ? 10 : 1;
      const delta = ev.key === "ArrowLeft" ? [-step, 0] : ev.key === "ArrowRight" ? [step, 0] : ev.key === "ArrowUp" ? [0, -step] : ev.key === "ArrowDown" ? [0, step] : null;
      if (!delta || !selectedRef.current) return;
      ev.preventDefault();
      const id = selectedRef.current;
      commitPoints(pointsRef.current.map((p) => (p.id === id ? { ...p, ...nudgePlate(p, delta[0], delta[1]) } : p)));
    };
    const up = (ev: KeyboardEvent) => { if (ev.code === "Space") setSpaceDown(false); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  });

  paintLoupeRef.current = () => {
    const node = loupeRef.current;
    if (!node) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = 104;
    const bw = Math.round(size * dpr);
    if (node.width !== bw) { node.width = bw; node.height = bw; }
    const ctx = node.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const hv = hoverRef.current;
    if (!loupe || !pointDrag || !hv || !image || view !== "plate") return;
    const src = 72;
    ctx.drawImage(image, hv.x - src / 2, hv.y - src / 2, src, src, 0, 0, size, size);
    ctx.strokeStyle = "#e6e1d6";
    ctx.beginPath();
    ctx.moveTo(size / 2 - 8, size / 2); ctx.lineTo(size / 2 + 8, size / 2);
    ctx.moveTo(size / 2, size / 2 - 8); ctx.lineTo(size / 2, size / 2 + 8);
    ctx.stroke();
  };

  const selectedPoint = points.find((p) => p.id === selected) ?? null;
  const archive = ARCHIVE.find((item) => item.id === archiveId) ?? ARCHIVE[0];
  const line = keeperLine({ view, surface, quantity, normal, bench, looRmseKm: stage.looRmseKm, withheld: stage.withheld.length });
  const ward = guardian === "apollo" ? null : GUARDIANS.find((g) => g.id === guardian) ?? null;
  const wardLine = guardian === "monge" ? line : guardianLine(guardian, qual?.loo_rmse_km ?? stage.looRmseKm);
  const statusText = view === "calibrate"
    ? hideTruth
      ? "Unlabeled stimulus. The picture is the only evidence."
      : observerOn
        ? "Observer session. A revealed surface is the calibration geometry, not a perception and not the image distortion."
        : "Calibration bench. Ground-truth curvature is not the image-plane distortion."
    : registration === "loading"
    ? plateNote
    : sizeMismatch
      ? `Preset refused. Plate ${plateW}×${plateH}, declared frame ${frame.width}×${frame.height}.`
      : (registration === "declared" || registration === "virtual-film" || registration === "empty") && stage.errors && view === "plate"
        ? stage.errors
        : plateNote;
  const statusClass = (registration === "hash-mismatch" || registration === "unregistered" || (stage.errors && view === "plate"))
    ? "obs-warn obs-oneline"
    : "obs-status obs-oneline";

  const ramp = `linear-gradient(to right, ${CURVATURE_STOPS.map((s) => `rgb(${s.rgb.join(",")}) ${s.t * 100}%`).join(", ")})`;
  const legend = legendEnds(quantity, surface, normal);
  const stickVec = useRef({ x: 0, y: 0, on: false });
  const [stickUi, setStickUi] = useState({ x: 0, y: 0 });
  const [inspectorOpen, setInspectorOpen] = useState(true);

  useEffect(() => {
    let frameId = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stickVec.current;
      if (s.on) {
        setPan((p) => {
          const next = { x: p.x - s.x * 460 * dt, y: p.y - s.y * 460 * dt };
          viewRef.current.panX = next.x;
          viewRef.current.panY = next.y;
          return next;
        });
      }
      frameId = requestAnimationFrame(loop);
    };
    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const cssw = Number(canvas.dataset.cssw) || rect.width;
      const cssh = Number(canvas.dataset.cssh) || rect.height;
      zoomAt(((ev.clientX - rect.left) / rect.width) * cssw, ((ev.clientY - rect.top) / rect.height) * cssh, ev.deltaY > 0 ? 0.92 : 1.08);
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  });

  function startZoom(dir: 1 | -1) {
    const step = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      zoomAt(Number(canvas.dataset.cssw) / 2, Number(canvas.dataset.cssh) / 2, dir > 0 ? 1.08 : 1 / 1.08);
    };
    step();
    if (zoomHold.current) window.clearInterval(zoomHold.current);
    zoomHold.current = window.setInterval(step, 90);
  }
  function stopZoom() {
    if (zoomHold.current) window.clearInterval(zoomHold.current);
    zoomHold.current = null;
  }
  function stickFrom(el: HTMLDivElement, clientX: number, clientY: number) {
    const r = el.getBoundingClientRect();
    let x = (clientX - (r.left + r.width / 2)) / (r.width / 2);
    let y = (clientY - (r.top + r.height / 2)) / (r.height / 2);
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    const on = m > 0.14;
    stickVec.current = { x: on ? x : 0, y: on ? y : 0, on };
    setStickUi({ x: on ? x : 0, y: on ? y : 0 });
  }
  function stickEnd() {
    stickVec.current = { x: 0, y: 0, on: false };
    setStickUi({ x: 0, y: 0 });
  }
  function startBlock() {
    const seed = (Math.floor(Math.random() * 0x7fffffff) ^ (Date.now() >>> 0)) >>> 0;
    answeredId.current = null;
    setBlock(buildBlock(seed, 10));
    setTrialIndex(0);
    setTrialResponses([]);
    setTrialRevealed(false);
    setObserverOn(true);
    setView("calibrate");
    setTab("calibrate");
  }
  function classify(choice: Choice) {
    if (!observerOn || !block || !activeStimulus || observerDone || trialRevealed) return;
    if (answeredId.current === activeStimulus.id) return;
    answeredId.current = activeStimulus.id;
    const rtMs = trialOnset.current ? Math.round(performance.now() - trialOnset.current) : null;
    const next = [...trialResponses, {
      stimulusId: activeStimulus.id,
      choice,
      confidence: Math.min(1, Math.max(0, confidence / 100)),
      rtMs,
    }];
    setTrialResponses(next);
    if (deferReveal) {
      if (trialIndex + 1 < block.length) setTrialIndex(trialIndex + 1);
      setTrialRevealed(false);
    } else {
      setTrialRevealed(true);
    }
  }
  function nextStimulus() {
    if (!block || trialIndex + 1 >= block.length) return;
    setTrialIndex(trialIndex + 1);
    setTrialRevealed(false);
  }
  function leaveObserver() {
    setObserverOn(false);
    setTrialRevealed(false);
  }
  function downloadSession(kind: "csv" | "json") {
    if (!block || !exportAllowed) return;
    const rows = exportTrials(block, trialResponses);
    const text = kind === "csv" ? trialsToCsv(rows) : JSON.stringify(rows, null, 2);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: kind === "csv" ? "text/csv" : "application/json" }));
    a.download = kind === "csv" ? "observer-session.csv" : "observer-session.json";
    a.click();
  }
  const answerChoices: { id: Choice; label: string }[] = [
    { id: "convex", label: "Convex" },
    { id: "concave", label: "Concave" },
    { id: "plane", label: "Planar" },
    { id: "indeterminate", label: "Indeterminate" },
  ];
  function deleteSelected() {
    if (!selected) return;
    commitPoints(pointsRef.current.filter((p) => p.id !== selected));
    setSelected(null);
  }
  function patchSelected(partial: Partial<Landmark>) {
    if (!selected) return;
    commitPoints(pointsRef.current.map((p) => (p.id === selected ? { ...p, ...partial } : p)));
  }

  function writeVisual(next: ExperimentVisual) {
    setPlateMode(next.plateMode);
    setShowGraticule(next.showGraticule);
    setShowChecker(next.showChecker);
    setShowDots(next.showDots);
    setShowEllipses(next.showEllipses);
    setShowAxes(next.showAxes);
    setEllipseFill(next.ellipseFill);
    setShowField(next.showField);
    setContours(next.contours);
    setShowHull(next.showHull);
    setShowDeform(next.showDeform);
    setShowGlyphs(next.showGlyphs);
    setGlyphScale(next.glyphScale);
    setGlyphSize(next.glyphSize);
    setGlyphRadius(next.glyphRadius);
    setGlyphOpacity(next.glyphOpacity);
    setGlyphColor(next.glyphColor);
    setGlyphOutline(next.glyphOutline);
    setGlyphAxes(next.glyphAxes);
    setLonStep(next.lonStep);
    setLatStep(next.latStep);
    setFabricOpacity(next.fabricOpacity);
    setLineWeight(next.lineWeight);
    setDotSize(next.dotSize);
    setTissotMetric(next.tissotMetric);
    setTissotScale(next.tissotScale);
    setTissotRadius(next.tissotRadius);
    setEllipseOpacity(next.ellipseOpacity);
    setEllipseColor(next.ellipseColor);
    setFieldOpacity(next.fieldOpacity);
    setSurface(next.surface);
    setQuantity(next.quantity);
  }
  function chooseExperiment(id: ExperimentId) {
    if (experimentId === id) {
      writeVisual(applyRecipe(visual, experimentById(id).recipe));
      return;
    }
    setExperimentUndo(visual);
    writeVisual(applyRecipe(visual, experimentById(id).recipe));
    setExperimentId(id);
    setView("plate");
  }
  function resetExperiment() {
    if (!experimentId) return;
    writeVisual(applyRecipe(visual, experimentById(experimentId).recipe));
    setView("plate");
  }
  function restoreExperiment() {
    if (!experimentUndo) return;
    writeVisual(experimentUndo);
    setExperimentId(matchingExperiment(experimentUndo));
    setView("plate");
  }

  return (
    <main className="obs" data-expanded={expanded} data-inspector={inspectorOpen} data-nav={navOpen} data-coarse={coarse} data-tool={tool} data-space={spaceDown} data-observer={observerOn ? (hideTruth ? "blind" : "open") : "off"} data-experiment={experimentId ?? "none"} data-custom={experimentCustom ? "true" : "false"} data-optic={opticModel.family} data-optic-frame={opticLive ? "corrected" : "observed"} data-earth-display={earthDisplay ? "true" : "false"} data-correction={opticPreview ? "true" : "false"} data-glyphs={showGlyphs ? glyphScale : "off"}>
      <header className="obs-bar">
        <div>
          <p className="obs-kicker">MrYLabs Observatory · A17-R1</p>
          <h1 className="obs-title">X-TRINSIC</h1>
          <p className="obs-sub">The Cartographer's Frontier. Map the curvature yourself.</p>
        </div>
        <div className="obs-row">
          {returnTo ? <Link to={returnTo} className="obs-btn">Return to Interactive Atlas</Link> : null}
          <button className="obs-btn" data-on={view === "plate"} onClick={() => setView("plate")}>Plate</button>
          <button className="obs-btn" data-on={view === "calibrate"} onClick={() => { setView("calibrate"); setTab("calibrate"); }}>Calibrate</button>
          <button className="obs-btn" data-on={view === "bench"} onClick={() => setView("bench")}>Known surfaces</button>
          <button className="obs-btn" data-on={view === "archive"} onClick={() => setView("archive")}>Pictures</button>
          <button className="obs-btn" data-on={expanded} onClick={() => setExpanded((v) => !v)}>{expanded ? "Leave bench" : "Expand"}</button>
        </div>
      </header>
      <div className="obs-body">
        <section className="obs-stage">
          <p className={statusClass} title={`${plateNote}${stage.errors ? ` ${stage.errors}` : ""}`}>
            {statusText}
          </p>
          {earthDisplay ? <p className="obs-status">Display only. The view sits on the measured Earth disc. The fit and the principal point stay in native pixels.</p> : null}
          {opticPreview && fitFrame === "corrected" ? <p className="obs-status">Experimental correction in the native frame. The principal point is not the Earth disc. {opticReport && !opticReport.invertible ? "This map folds, so the photograph was not rewritten." : "Blank margin stays in the frame."}</p> : null}
          {showCorrection && fitFrame === "observed" && !opticIdentity ? <p className="obs-status">The model is armed. The picture and the fit are still the native frame.</p> : null}
          <div className="obs-frame" ref={frameRef}>
            {view === "archive" ? <img className="obs-archive" src={publicUrl(archive.file)} alt={archive.title} /> : (
              <>
              <canvas
                ref={canvasRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endPointer}
                onPointerCancel={endPointer}
                onContextMenu={(ev) => ev.preventDefault()}
              />
              {loupe && pointDrag && view === "plate" ? <canvas ref={loupeRef} className="obs-loupe" aria-hidden="true" /> : null}
              </>
            )}
            <div className="obs-pads" hidden={!navOpen || view !== "plate"}>
              <div
                className="obs-stick"
                onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); stickFrom(ev.currentTarget, ev.clientX, ev.clientY); }}
                onPointerMove={(ev) => { if (ev.currentTarget.hasPointerCapture(ev.pointerId)) stickFrom(ev.currentTarget, ev.clientX, ev.clientY); }}
                onPointerUp={stickEnd}
                onPointerCancel={stickEnd}
                role="slider"
                aria-label="Pan the plate"
                aria-valuetext="Joystick. Returns to center when released."
              >
                <span style={{ transform: `translate(${stickUi.x * 28}px, ${stickUi.y * 28}px)` }} />
              </div>
              <div className="obs-zoompad">
                <button className="obs-btn" onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); startZoom(1); }} onPointerUp={stopZoom} onPointerCancel={stopZoom}>+</button>
                <button className="obs-btn" onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); startZoom(-1); }} onPointerUp={stopZoom} onPointerCancel={stopZoom}>−</button>
              </div>
            </div>
          </div>
          <div className="obs-legend">
            {view === "calibrate" ? (
              hideTruth ? (
                <p className="obs-fine">Unlabeled stimulus. Answer from the picture. Curvature stays hidden until you respond.</p>
              ) : (
              <>
                <p className="obs-fine">Ground truth at the apex: H {fmt(face.truth.H, 4)}, K {fmt(face.truth.K, 4)}, k1 {fmt(face.truth.k1, 4)}, k2 {fmt(face.truth.k2, 4)}.</p>
                <p className="obs-fine">Image plane at the apex: anisotropy {face.image ? fmt(face.image.anisotropy, 3) : "—"}, σmax {face.image ? fmt(face.image.sigmaMax, 4) : "—"}, σmin {face.image ? fmt(face.image.sigmaMin, 4) : "—"}. Not the curvature.</p>
              </>
              )
            ) : legendKind === "curvature" ? (
              <>
            <div className="obs-ramp" style={{ background: ramp }} />
            <div className="obs-legend-scale">
              <span>{stage.grid ? `−${fmt(stage.grid.vlim)}` : "—"}</span>
              <span>0</span>
              <span>{stage.grid ? `+${fmt(stage.grid.vlim)} ${stage.grid.unit}` : ""}</span>
            </div>
            <p className="obs-fine">{legend.low} · {legend.mid} · {legend.high}</p>
            <p className="obs-fine" title={legend.caution}>{legend.normal} {stage.grid ? `Clipped ${(stage.grid.clip * 100).toFixed(1)}%.` : ""} {legend.caution}</p>
              </>
            ) : (
              <p className="obs-fine">{STAGE_LEGEND[legendKind]}</p>
            )}
          </div>
          <div className="obs-readout">
            {view === "calibrate" ? (
              hideTruth ? (
                <>
                  <div><span>Stimulus</span><strong>{block ? `${Math.min(trialIndex + 1, block.length)} of ${block.length}` : "—"}</strong></div>
                  <div><span>Task</span><strong>Unlabeled</strong></div>
                  <div><span>Confidence</span><strong>{confidence}</strong></div>
                </>
              ) : (
              <>
                <div><span>Pointer H</span><strong>{calibrationProbe ? fmt(calibrationProbe.truth.H, 4) : fmt(face.truth.H, 4)}</strong></div>
                <div><span>Pointer K</span><strong>{calibrationProbe ? fmt(calibrationProbe.truth.K, 4) : fmt(face.truth.K, 4)}</strong></div>
                <div><span>Image anisotropy</span><strong>{fmt((calibrationProbe?.image ?? face.image)?.anisotropy ?? null, 3)}</strong></div>
              </>
              )
            ) : (
              <>
            <div><span>Pointer</span><strong>{hover ? `${fmt(hover.x, 1)}, ${fmt(hover.y, 1)}` : "—"}</strong></div>
            <div><span>Lon / lat</span><strong>{hover?.lon != null ? `${fmt(hover.lon, 3)}°, ${fmt(hover.lat, 3)}°` : "—"}</strong></div>
            <div><span>{legendKind === "curvature" ? (stage.grid?.unit ?? "Value") : "Field"}</span><strong>{legendKind === "curvature" ? fmt(hover?.value ?? null, 4) : "off"}</strong></div>
              </>
            )}
          </div>
          <div className="obs-row obs-stage-tools" data-answers={hideTruth ? "true" : "false"}>
            {hideTruth ? (
              <>
                {answerChoices.map((item) => (
                  <button key={item.id} type="button" className="obs-btn obs-answer" data-choice={item.id} onClick={() => classify(item.id)}>{item.label}</button>
                ))}
                <label className="obs-confidence">Confidence {confidence}
                  <input aria-label="Confidence" type="range" min={0} max={100} value={confidence} onChange={(e) => setConfidence(Number(e.target.value))} />
                </label>
              </>
            ) : (
              <>
            {observerOn && trialRevealed && !observerDone ? (
              <button type="button" className="obs-btn obs-answer" onClick={nextStimulus}>Next stimulus</button>
            ) : null}
            <button className="obs-btn" onClick={resetView}>Fit image</button>
            <button className="obs-btn" onClick={resetView}>Reset view</button>
            <button className="obs-btn" onClick={() => setNavOpen((v) => !v)}>{navOpen ? "Hide controls" : "Show controls"}</button>
            <button className="obs-btn" onClick={() => setInspectorOpen((v) => !v)}>{inspectorOpen ? "Hide inspector" : "Show inspector"}</button>
            <button className="obs-btn" onClick={undoPoints}>Undo</button>
            <button className="obs-btn" onClick={redoPoints}>Redo</button>
              </>
            )}
          </div>
        </section>
        <aside className="obs-rail">
          <div className="obs-rail-head">
            <div className="obs-experiments" role="region" aria-label="Quick experiments">
              <p className="obs-kicker">Quick experiments</p>
              <div className="obs-row" role="group" aria-label="Quick experiments">
                {EXPERIMENTS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="obs-btn"
                    data-on={experimentId === item.id && !experimentCustom}
                    data-experiment={item.id}
                    aria-pressed={experimentId === item.id && !experimentCustom}
                    onClick={() => chooseExperiment(item.id)}
                  >{item.label}</button>
                ))}
              </div>
              <p className="obs-fine">
                {experimentCustom ? "Custom. " : experimentId ? "" : "No preset. "}
                {experimentId ? experimentById(experimentId).blurb : "Pick a starting picture. Landmarks, registration, λ, and the camera stay put."}
              </p>
              <p className="obs-fine" data-spacing="true">{visual.showChecker || visual.showDots || visual.showGraticule || visual.showEllipses || visual.showGlyphs
                ? spacingDisclosure(lonStep, latStep, stage.spacing)
                : "No geographic texture is drawn. The step controls stay in Layers."}</p>
              <div className="obs-row">
                <button type="button" className="obs-btn" disabled={!experimentId} onClick={resetExperiment}>Reset to preset</button>
                <button type="button" className="obs-btn" disabled={!experimentUndo} onClick={restoreExperiment}>Restore previous</button>
              </div>
            </div>
            <div className="obs-tabs" role="tablist">
            {TABS.map((item) => (
              <button key={item.id} className="obs-btn" role="tab" aria-selected={tab === item.id} data-on={tab === item.id} onClick={() => { setTab(item.id); if (item.id === "calibrate") setView("calibrate"); }}>{item.label}</button>
            ))}
            </div>
          </div>
          {tab === "points" ? (
            <section className="obs-module">
              <h2>Points</h2>
              <div className="obs-row">
                <button className="obs-tool" data-on={tool === "navigate"} onClick={() => setTool("navigate")}>Navigate</button>
                <button className="obs-tool" data-on={tool === "move"} onClick={() => setTool("move")}>Move</button>
                <button className="obs-tool" data-on={tool === "place"} onClick={() => setTool("place")}>Place</button>
              </div>
              <p className="obs-fine">Desktop: wheel zooms at the cursor. Space-drag or the middle button pans. Arrows nudge the selected landmark by one plate pixel. Mobile: the joystick pans and +/− zoom about the center. One finger does not move the photograph unless direct touch is on. Registered landmarks stay hidden until Move or Place.</p>
              <div className="obs-row">
                <button className="obs-btn" onClick={placeAtCenter}>Place point</button>
                <button className="obs-btn" onClick={moveSelectedToCenter} disabled={!selected}>Move selected point</button>
                <button className="obs-btn" onClick={deleteSelected} disabled={!selected}>Delete</button>
              </div>
              <label className="obs-checks"><input type="checkbox" checked={directTouch} onChange={(e) => setDirectTouch(e.target.checked)} /> Direct touch, including pinch</label>
              {registration === "checked-not-surveyed" ? (
                <button className="obs-btn" data-on="true" onClick={() => {
                  commitPoints(historical());
                  setDeclared(true);
                  setRegistration("declared");
                  setPlateNote("You placed the 17 on the SVS 30613 plate after the visual check. That check is not a survey, and these points remain editable.");
                  setSelected("hist-0");
                }}>Place the checked 17</button>
              ) : null}
              <div className="obs-row">
                <button className="obs-btn" onClick={() => { commitPoints(historical()); setSelected("hist-0"); }}>Restore the 17</button>
                <button className="obs-btn" onClick={virtualFilm}>Virtual film</button>
                <button className="obs-btn" onClick={emptyPlate}>Empty plate</button>
              </div>
              <div className="obs-points">
                {points.map((p) => (
                  <button key={p.id} className="obs-btn obs-point" data-on={p.id === selected} onClick={() => setSelected(p.id)}>
                    <span>{p.name}</span><span className="obs-fine">{p.withhold ? "held" : p.fit ? "fit" : "off"}</span>
                  </button>
                ))}
              </div>
              {selectedPoint ? (
                <>
                  <label className="obs-field">Name
                    <input value={selectedPoint.name} onChange={(e) => patchSelected({ name: e.target.value })} />
                  </label>
                  <div className="obs-row">
                    {(["x", "y", "lon", "lat"] as const).map((key) => (
                      <label className="obs-field" key={key}>{key}
                        <input type="number" step={0.0001} value={selectedPoint[key]} onChange={(e) => patchSelected({ [key]: Number(e.target.value), ready: true })} />
                      </label>
                    ))}
                  </div>
                  <div className="obs-checks">
                    <label><input type="checkbox" checked={selectedPoint.fit} onChange={(e) => patchSelected({ fit: e.target.checked })} /> In the fit</label>
                    <label><input type="checkbox" checked={selectedPoint.withhold} onChange={(e) => patchSelected({ withhold: e.target.checked, fit: e.target.checked ? false : selectedPoint.fit })} /> Withhold</label>
                    <label><input type="checkbox" checked={selectedPoint.vertex} onChange={(e) => patchSelected({ vertex: e.target.checked })} /> Excess vertex</label>
                  </div>
                </>
              ) : <p className="obs-fine">No landmark selected.</p>}
            </section>
          ) : null}
          {tab === "layers" ? (
            <section className="obs-module">
              <h2>Layers</h2>
              <label className="obs-field">Surface
                <select value={surface} onChange={(e) => setSurface(e.target.value as SurfaceId)}>
                  <option value="plane">Film plane</option>
                  <option value="residual">Synthetic residual height</option>
                  <option value="sphere">Sphere of a chosen radius</option>
                  <option value="ellipsoid">WGS84 at inferred latitude</option>
                </select>
              </label>
              <label className="obs-field">Diagnostic
                <select value={quantity} onChange={(e) => setQuantity(e.target.value as QuantityId)}>
                  <option value="kappa_parallel">Planar κ, parallels</option>
                  <option value="kappa_meridian">Planar κ, meridians</option>
                  <option value="legacy_pca">Legacy PCA proxy</option>
                  <option value="H">Signed mean H</option>
                  <option value="K">Gaussian K</option>
                  <option value="k1">Principal κ1</option>
                  <option value="k2">Principal κ2</option>
                </select>
              </label>
              {surface === "sphere" ? <label className="obs-field">Radius (km)<input type="number" value={sphereR} min={1} onChange={(e) => setSphereR(Number(e.target.value))} /></label> : null}
              <div className="obs-row">
                <button className="obs-btn" data-on={normal === 1} onClick={() => setNormal(1)}>Normal toward the camera</button>
                <button className="obs-btn" data-on={normal === -1} onClick={() => setNormal(-1)}>Flip the normal</button>
              </div>
              <label className="obs-field">Field opacity
                <input type="range" min={0} max={1} step={0.02} value={fieldOpacity} onChange={(e) => setFieldOpacity(Number(e.target.value))} />
              </label>
              <label className="obs-field">Color percentile<input type="number" value={percentile} min={50} max={100} onChange={(e) => setPercentile(Number(e.target.value))} /></label>
              <label className="obs-field">Mask-limited σ<input type="number" value={sigma} min={0} step={0.25} onChange={(e) => setSigma(Number(e.target.value))} /></label>
              <div className="obs-checks">
                <label><input type="checkbox" checked={showGraticule} onChange={(e) => setShowGraticule(e.target.checked)} /> Graticule</label>
                <label><input type="checkbox" checked={showField} onChange={(e) => setShowField(e.target.checked)} /> Field</label>
                <label><input type="checkbox" checked={contours} onChange={(e) => setContours(e.target.checked)} /> Contours</label>
                <label><input type="checkbox" checked={showHull} onChange={(e) => setShowHull(e.target.checked)} /> Hull</label>
                <label><input type="checkbox" checked={showDeform} onChange={(e) => setShowDeform(e.target.checked)} /> TPS − affine</label>
                <label><input type="checkbox" checked={loupe} onChange={(e) => setLoupe(e.target.checked)} /> Loupe while editing</label>
              </div>
              <label className="obs-field">Regularization λ<input type="number" value={lambda} min={0} step={0.01} onChange={(e) => setLambda(Number(e.target.value))} /></label>
              <div className="obs-row">
                <label className="obs-field">Lon step<input type="number" value={lonStep} min={0.25} step={0.5} onChange={(e) => setLonStep(Number(e.target.value))} /></label>
                <label className="obs-field">Lat step<input type="number" value={latStep} min={0.25} step={0.5} onChange={(e) => setLatStep(Number(e.target.value))} /></label>
              </div>
              <p className="obs-fine" data-spacing="layers">{spacingDisclosure(lonStep, latStep, stage.spacing)}</p>
              <p className="obs-kicker">Cartographer's fabric</p>
              <label className="obs-field">Display
                <select value={plateMode} onChange={(e) => setPlateMode(e.target.value as "photo" | "texture" | "both")}>
                  <option value="both">Photograph and texture</option>
                  <option value="photo">Photograph only</option>
                  <option value="texture">Texture only</option>
                </select>
              </label>
              <div className="obs-checks">
                <label><input type="checkbox" checked={showChecker} onChange={(e) => setShowChecker(e.target.checked)} /> Checkerboard</label>
                <label><input type="checkbox" checked={showDots} onChange={(e) => setShowDots(e.target.checked)} /> Texture dots</label>
              </div>
              <label className="obs-field">Texture opacity
                <input type="range" min={0.05} max={1} step={0.02} value={fabricOpacity} onChange={(e) => setFabricOpacity(Number(e.target.value))} />
              </label>
              <label className="obs-field">Line weight
                <input type="range" min={0.6} max={4} step={0.1} value={lineWeight} onChange={(e) => setLineWeight(Number(e.target.value))} />
              </label>
              <label className="obs-field">Texture size
                <input type="range" min={12} max={140} step={2} value={dotSize} onChange={(e) => setDotSize(Number(e.target.value))} />
              </label>
              <p className="obs-fine">{stage.fabric ? `${stage.fabric.cells} cells, ${stage.fabric.subdiv}×${stage.fabric.subdiv} samples. ${stage.fabric.note}` : "The weave appears once the landmarks are in the fit. Longitude and latitude step set the graticule and the checkerboard."}</p>
              <p className="obs-kicker">Tissot laboratory</p>
              <div className="obs-checks">
                <label><input type="checkbox" checked={showEllipses} onChange={(e) => setShowEllipses(e.target.checked)} /> Deformation ellipses</label>
                <label><input type="checkbox" checked={ellipseFill} onChange={(e) => setEllipseFill(e.target.checked)} /> Filled</label>
                <label><input type="checkbox" checked={showAxes} onChange={(e) => setShowAxes(e.target.checked)} /> Principal axes</label>
              </div>
              <label className="obs-field">Ellipse metric
                <select value={tissotMetric} onChange={(e) => {
                  const next = e.target.value as TissotMetric;
                  setTissotMetric(next);
                  if (tissotScale === "absolute") setTissotRadius(next === "raw" ? 2 : 600);
                }}>
                  <option value="wgs84">WGS84, metric</option>
                  <option value="sphere">Sphere, metric</option>
                  <option value="raw">Raw degrees</option>
                </select>
              </label>
              <label className="obs-field">Scale drawing
                <select value={tissotScale} onChange={(e) => {
                  const next = e.target.value as "absolute" | "normalized";
                  setTissotScale(next);
                  setTissotRadius(next === "normalized" ? 28 : tissotMetric === "raw" ? 2 : 600);
                }}>
                  <option value="absolute">Absolute scale</option>
                  <option value="normalized">Normalized shape</option>
                </select>
              </label>
              <label className="obs-field">{tissotScale === "normalized" ? "Major axis (screen px)" : tissotMetric === "raw" ? "Circle radius (degrees)" : "Circle radius (km)"}
                <input type="number" value={tissotRadius} min={0.05} step={tissotMetric === "raw" && tissotScale === "absolute" ? 0.25 : 10} onChange={(e) => setTissotRadius(Number(e.target.value))} />
              </label>
              <label className="obs-field">Ellipse opacity
                <input type="range" min={0.15} max={1} step={0.05} value={ellipseOpacity} onChange={(e) => setEllipseOpacity(Number(e.target.value))} />
              </label>
              <label className="obs-field">Ellipse color
                <input type="color" value={ellipseColor} onChange={(e) => setEllipseColor(e.target.value)} />
              </label>
              <p className="obs-fine">{tissotScale === "normalized" ? "Normalized shape is on. Absolute scale is removed from the drawing only. The readout below still reports scale." : "Absolute scale is on. Ellipse size is the image of the reference circle."} {stage.tissot ? stage.tissot.note : "The ellipses appear once the landmarks are in the fit."}</p>
              <p className="obs-fine">{tissotReadout(stage, hover, points.find((p) => p.id === selected) ?? null)}</p>
              <p className="obs-kicker">Principal deformation axes</p>
              <div className="obs-checks">
                <label><input type="checkbox" checked={showGlyphs} onChange={(e) => setShowGlyphs(e.target.checked)} /> Glyphs</label>
                <label><input type="checkbox" checked={glyphOutline} onChange={(e) => setGlyphOutline(e.target.checked)} /> Ellipse outline</label>
                <label><input type="checkbox" checked={glyphAxes} onChange={(e) => setGlyphAxes(e.target.checked)} /> Principal axes</label>
              </div>
              <label className="obs-field">Glyph drawing
                <select value={glyphScale} onChange={(e) => setGlyphScale(e.target.value as "absolute" | "normalized")}>
                  <option value="absolute">Absolute reference circle</option>
                  <option value="normalized">Normalized major axis</option>
                </select>
              </label>
              {glyphScale === "normalized" ? (
                <label className="obs-field">Major radius (screen px)
                  <input type="number" min={6} max={80} step={1} value={glyphSize} onChange={(e) => setGlyphSize(Number(e.target.value))} />
                </label>
              ) : (
                <label className="obs-field">{tissotMetric === "raw" ? "Reference circle (degrees)" : "Reference circle (km)"}
                  <input type="number" min={1} step={tissotMetric === "raw" ? 0.25 : 10} value={glyphRadius} onChange={(e) => setGlyphRadius(Number(e.target.value))} />
                </label>
              )}
              <label className="obs-field">Glyph opacity
                <input type="range" min={0.2} max={1} step={0.02} value={glyphOpacity} onChange={(e) => setGlyphOpacity(Number(e.target.value))} />
              </label>
              <label className="obs-field">Glyph color
                <input type="color" value={glyphColor} onChange={(e) => setGlyphColor(e.target.value)} />
              </label>
              <p className="obs-fine">These are principal deformation axes of the geographic map. They reuse the Tissot singular values above. They are not principal curvatures and not stress axes. {glyphScale === "normalized" ? `Normalized to ${glyphSize} px. The reference circle stays ${glyphRadius} ${tissotMetric === "raw" ? "degrees" : "km"} and is not the drawing size.` : `Absolute size is the image of a ${glyphRadius} ${tissotMetric === "raw" ? "degree" : "km"} circle.`} A dashed gold glyph is a local orientation reversal, including when the ordinary glyphs are red. Fill stays off.</p>
              <label className="obs-field">Grid<input type="number" value={resolution} min={24} max={120} step={4} onChange={(e) => setResolution(Number(e.target.value))} /></label>
              {view === "bench" ? (
                <>
                  <label className="obs-field">Bench surface
                    <select value={bench} onChange={(e) => setBench(e.target.value as BenchId)}>
                      <option value="plane">Plane</option>
                      <option value="dome">Dome toward you</option>
                      <option value="bowl">Bowl</option>
                      <option value="cylinder">Cylinder</option>
                      <option value="saddle">Saddle</option>
                    </select>
                  </label>
                  <label className="obs-field">Radius in graph units<input type="number" value={benchR} min={0.1} step={0.5} onChange={(e) => setBenchR(Number(e.target.value))} /></label>
                  <p className="obs-fine">A camera-facing dome has H = +1/R and K = 1/R². The saddle has H = 0 and K negative. Legacy PCA on the dome is near −H/2.</p>
                </>
              ) : null}
              <p className="obs-fine">{stage.grid ? `${stage.grid.label}. ${stage.grid.caveat}` : "The field is off."}</p>
            </section>
          ) : null}
          {tab === "optics" ? (
            <section className="obs-module">
              <h2>Optics</h2>
              <div className="obs-row">
                <button className="obs-btn" data-on={plateKind === "nasa-svs-30613"} onClick={() => void loadCatalog("nasa-svs-30613", false)}>NASA Blue Marble</button>
                <button className="obs-btn" data-on={plateKind === "nasa-archival"} onClick={() => void loadCatalog("nasa-archival", false)}>Archival frame</button>
                <button className="obs-btn" onClick={() => void loadCatalog("nasa-svs-30613", true)}>Fetch NASA URL</button>
              </div>
              <label className="obs-field">Upload a scan
                <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) loadFile(f); }} />
              </label>
              <p className="obs-fine">{fileName ?? "No file"} · {plateW}×{plateH}</p>
              <p className="obs-fine">{fileSha ?? "hash pending"}</p>
              <p className="obs-fine">{orientationNote}</p>
              <p className="obs-fine">{cropNote}</p>
              <label className="obs-field">Declared frame
                <select value={frameId} onChange={(e) => {
                  const id = e.target.value as FrameId;
                  setFrameId(id);
                  if (virtual) {
                    setPlateW(FRAMES[id].width);
                    setPlateH(FRAMES[id].height);
                    adoptNativeFrame(FRAMES[id].width, FRAMES[id].height);
                  }
                }}>
                  {frameIds.map((id) => <option key={id} value={id}>{FRAMES[id].label}</option>)}
                </select>
              </label>
              <details className="obs-advanced">
                <summary>Registration transform</summary>
                <div className="obs-row">
                  {(["scale", "rotationDeg", "tx", "ty", "cropX", "cropY"] as const).map((key) => (
                    <label className="obs-field" key={key}>{key}
                      <input type="number" value={draft[key]} step={0.01} disabled={declared || virtual} onChange={(e) => setDraft({ ...draft, [key]: Number(e.target.value) })} />
                    </label>
                  ))}
                </div>
                <p className="obs-fine">Crop, then rotate about the origin, then scale, then translate. Ghosts are not in the fit. Collapsed until you open it.</p>
                <button className="obs-btn" disabled={declared || virtual || registration === "hash-mismatch"} onClick={() => {
                  commitPoints(pointsRef.current.map((p) => p.source === "historical" ? { ...p, ...applyPlateTransform({ x: p.homeX, y: p.homeY }, draft) } : p));
                  setDeclared(true);
                  setRegistration("declared");
                  setPlateNote("You declared this transform. The instrument recorded it. It did not certify it.");
                }}>Declare this registration</button>
              </details>
              <p className="obs-fine">{CAMERA_NOMINAL.body}, {CAMERA_NOMINAL.lens}, {CAMERA_NOMINAL.shutter}. {CAMERA_NOMINAL.frame}, {CAMERA_NOMINAL.when}. That recovery-package line is not an exposure record for 22727.</p>
              <h2>Frames</h2>
              <div className="obs-row">
                <button type="button" className="obs-btn" data-on={comparison === "archival"} onClick={() => { setComparison("archival"); setEarthDisplay(false); void loadCatalog("nasa-archival", false); }}>Archival scan</button>
                <button type="button" className="obs-btn" data-on={comparison === "nasa"} onClick={() => { setComparison("nasa"); setEarthDisplay(false); void loadCatalog("nasa-svs-30613", false); }}>NASA plate</button>
                <button type="button" className="obs-btn" data-on={comparison === "native"} onClick={() => { setComparison("native"); setEarthDisplay(false); setShowCorrection(true); setFitFrame("corrected"); setWipe(1); }}>Native correction</button>
                <button type="button" className="obs-btn" data-on={earthDisplay} onClick={() => {
                  if (earthDisplay) { setEarthDisplay(false); setComparison(null); applyCamera(fitCamera()); return; }
                  if (!plateCenters.earth || !frameRef.current) { setOpticsNote(plateCenters.earthNote); return; }
                  const holder = frameRef.current;
                  setComparison("earth-display");
                  setEarthDisplay(true);
                  applyCamera(panToPlace(
                    { minX: 0, minY: 0, maxX: plateW, maxY: plateH, yDown: true },
                    holder.clientWidth, holder.clientHeight,
                    { zoom, panX: pan.x, panY: pan.y },
                    plateCenters.earth,
                    { x: holder.clientWidth / 2, y: holder.clientHeight / 2 },
                  ));
                }}>Earth-centered view</button>
              </div>
              <p className="obs-fine">The first three are the file. The fourth only pans. It never becomes the coordinate frame. Opening a plate returns the model to rectilinear, because a coefficient does not survive an unknown crop.</p>
              <p className="obs-fine">Scan {fmt(plateCenters.scan.x, 1)}, {fmt(plateCenters.scan.y, 1)}. Principal {fmt(brown.cx, 1)}, {fmt(brown.cy, 1)}, {opticModel.principalRole === "assumed-scan-center" ? "assumed at the scan center" : "an assumption, not the scan center"}. {plateCenters.earth ? `Earth limb ${fmt(plateCenters.earth.x, 1)}, ${fmt(plateCenters.earth.y, 1)}, radius ${fmt(plateCenters.earth.r, 1)}, ${fmt(Math.hypot(plateCenters.earth.x - plateCenters.scan.x, plateCenters.earth.y - plateCenters.scan.y), 1)} px off the scan center.` : plateCenters.earthNote} Film frame center is unknown.</p>
              <div className="obs-checks">
                <label><input type="checkbox" checked={showPrincipal} onChange={(e) => setShowPrincipal(e.target.checked)} /> Principal point</label>
                <label><input type="checkbox" checked={showScanCenter} onChange={(e) => setShowScanCenter(e.target.checked)} /> Scan center</label>
                <label><input type="checkbox" checked={showEarthCenter} onChange={(e) => setShowEarthCenter(e.target.checked)} /> Earth disc</label>
                <label><input type="checkbox" checked={showFilmCenter} onChange={(e) => setShowFilmCenter(e.target.checked)} /> Film frame</label>
              </div>
              <h2>Distortion</h2>
              <p className="obs-fine">{authorityLine(opticModel)} {opticModel.family === "experimental" ? "Custom." : opticModel.family}</p>
              <div className="obs-row">
                {OPTICAL_FAMILIES.map((item) => (
                  <button key={item.id} type="button" className="obs-btn" data-on={opticModel.family === item.id} data-family={item.id} onClick={() => useFamily(item.id)}>{item.label}</button>
                ))}
              </div>
              <p className="obs-fine">{OPTICAL_FAMILIES.find((item) => item.id === opticModel.family)?.detail ?? "The numbers no longer match a demonstration."}</p>
              <p className="obs-fine" data-radial="true">Radial displacement {radialPercent == null ? "—" : `${radialPercent.toFixed(2)}%`} at {Math.round(REFERENCE_RADIUS_FRACTION * 100)}% of the normalization radius ({fmt(REFERENCE_RADIUS_FRACTION * brown.scale, 1)} px). Positive is outward. This is not a historical tolerance.</p>
              <div className="obs-row" role="group" aria-label="Radial sensitivity experiments">
                {SENSITIVITY_PERCENTS.flatMap((magnitude) => [-magnitude, magnitude]).map((percent) => (
                  <button key={percent} type="button" className="obs-btn" data-sensitivity={percent} onClick={() => useSensitivity(percent)}>
                    {percent > 0 ? "+" : ""}{percent}%
                  </button>
                ))}
              </div>
              <p className="obs-fine">Sensitivity experiments. Each button sets k1 so the radial displacement at the declared radius matches the label, and clears k2, k3, p1, and p2. Not a Zeiss tolerance. The coefficients below stay editable.</p>
              <canvas ref={opticGridRef} className="obs-optic-grid" aria-label="Synthetic calibration grid" />
              <p className="obs-fine">Synthetic grid in the plate's own pixels. It is not the NASA photograph. Brass is the distorted grid. A rectilinear model leaves it straight.</p>
              <div className="obs-row">
                <button type="button" className="obs-btn" data-on={showCorrection} onClick={() => { setShowCorrection((v) => !v); setFitFrame("corrected"); setComparison(showCorrection ? null : "native"); }}>Apply to the photograph</button>
                <button type="button" className="obs-btn" data-on={fitFrame === "observed"} onClick={() => setFitFrame("observed")}>Fit the native frame</button>
                <button type="button" className="obs-btn" data-on={fitFrame === "corrected"} onClick={() => setFitFrame("corrected")}>Fit the corrected frame</button>
              </div>
              <label className="obs-field">Picture wipe, corrected to original
                <input type="range" min={0} max={1} step={0.01} value={wipe} disabled={!opticPreview || fitFrame !== "corrected"} onChange={(e) => setWipe(Number(e.target.value))} />
              </label>
              <p className="obs-fine">The wipe is a picture. The fit follows the selected frame. Landmarks stay stored in native pixels. {opticLive ? "This fit is the inverse." : "This fit is the native raster."} {opticReport && !opticReport.invertible ? "The map is not invertible, so the raster is left alone." : ""}</p>
              <details className="obs-advanced">
                <summary>Brown–Conrady coefficients</summary>
                <div className="obs-row">
                  {(["cx", "cy", "scale", "k1", "k2", "k3", "p1", "p2"] as const).map((key) => (
                    <label className="obs-field" key={key}>{key}
                      <input type="number" value={brown[key]} step={key === "cx" || key === "cy" || key === "scale" ? 1 : 0.001} onChange={(e) => editBrown({ ...brown, [key]: Number(e.target.value) })} />
                    </label>
                  ))}
                  <label className="obs-field">fx<input type="number" value={fx} step={1} onChange={(e) => { setFx(Number(e.target.value)); setRegDelta(null); }} /></label>
                  <label className="obs-field">fy<input type="number" value={fy} step={1} onChange={(e) => { setFy(Number(e.target.value)); setRegDelta(null); }} /></label>
                  {(["a", "b", "tx", "c", "d", "ty"] as const).map((key) => (
                    <label className="obs-field" key={key}>affine {key}
                      <input type="number" value={affine[key]} step={0.001} onChange={(e) => { setAffine({ ...affine, [key]: Number(e.target.value) }); setRegDelta(null); }} />
                    </label>
                  ))}
                </div>
                <p className="obs-fine">k1 negative is barrel in this forward map. cx, cy are the principal point in native pixels. They are not moved onto the Earth.</p>
              </details>
              <p className="obs-fine">{opticsNote}</p>
              {opticReport ? (
                <div className="obs-stat">
                  <span>Optical sensitivity, this model against the identity</span>
                  <strong>Displacement max {fmt(opticReport.maxDisplacementPx, 2)} px · RMS {fmt(opticReport.rmsDisplacementPx, 2)} px</strong>
                  <strong>Checker edges RMS {fmt(opticReport.checkerRms * 100, 2)}% · invalid {fmt(opticReport.invalidFraction * 100, 1)}%</strong>
                  <strong>Jacobian det {fmt(opticReport.minDet, 3)} to {fmt(opticReport.maxDet, 3)}{opticReport.folded ? " · folded" : ""}</strong>
                  {opticReport.radial.map((row) => <p key={row.at} className="obs-fine">{row.at}: radial {fmt(row.radial, 3)}, tangential {fmt(row.tangential, 3)}</p>)}
                  <p className="obs-fine" data-domain-survey={opticSurvey.invertibleOnSamples ? "pass" : "fail"}>Sampled domain {opticSurvey.invertibleOnSamples ? "recovers" : "does not recover"} every one of {opticSurvey.samples} points ({opticSurvey.cornerSamples} corners, {opticSurvey.boundarySamples} boundary). Unfolded round trip {fmt(opticSurvey.maxRoundtripOnUnfoldedPx, 4)} px. Non-positive Jacobian samples {opticSurvey.foldedSamples}. {opticModel.family === "barrel" && opticSurvey.foldedSamples > 0 ? "The barrel demonstration folds at the extreme corners of a square frame. Those corners are not inverted. The coefficient was not changed to hide that." : ""} {JACOBIAN_SAMPLE_NOTE}</p>
                  <p className="obs-fine">Radial and tangential scale are the optical map. They are not geographic Tissot indicatrices.</p>
                </div>
              ) : <p className="obs-fine" data-domain-survey={opticSurvey.invertibleOnSamples ? "pass" : "fail"}>Rectilinear reference. Displacement is zero. The checker is square. Sampled domain recovers {opticSurvey.samples} points. {JACOBIAN_SAMPLE_NOTE}</p>}
              <button type="button" className="obs-btn" disabled={opticIdentity} onClick={() => {
                const quiet = brownZero(plateW / 2, plateH / 2, Math.min(plateW, plateH) / 2);
                const shared = {
                  allowHistorical, ghosts: [] as { x: number; y: number }[], lambda, lonStep, latStep,
                  showGraticule: false, showDeform: false, showField: true, weave: false, tissotMetric: "wgs84" as const,
                  surface, quantity, normal, sigma, percentile, resolution: Math.min(resolution, 48), probeDeg, sphereRkm: sphereR,
                  plateW, plateH, doLoo: true, brown: quiet, compare: null,
                };
                const placed = points.filter((p) => p.fit && (p.source === "visitor" || allowHistorical));
                if (placed.length < 4) { setOpticsNote("Place at least four landmarks before comparing the registration. The optical grid above does not need them."); return; }
                const original = computePlate({ ...shared, points });
                const correctedPts = points.map((p) => { const q = opticalInverse(p, opticModel); return q ? { ...p, x: q.x, y: q.y } : p; });
                const corrected = computePlate({ ...shared, points: correctedPts });
                const snap = (sample: StageModel): RegistrationSnapshot => {
                  let meanAbsH: number | null = null;
                  if (sample.grid) {
                    let sum = 0; let n = 0;
                    for (const v of sample.grid.values) if (Number.isFinite(v)) { sum += Math.abs(v); n++; }
                    meanAbsH = n ? sum / n : null;
                  }
                  const ellipses = sample.tissot?.samples ?? [];
                  const finite = ellipses.filter((item) => Number.isFinite(item.anisotropy));
                  return {
                    looKm: sample.looRmseKm,
                    meanAbsH,
                    tissotAnisotropy: finite.length ? finite.reduce((sum, item) => sum + item.anisotropy, 0) / finite.length : null,
                    tissotArea: ellipses.length ? ellipses.reduce((sum, item) => sum + item.areaScale, 0) / ellipses.length : null,
                    landmarkRmsPx: sample.trainInvRmsPx,
                  };
                };
                setRegDelta(registrationDelta(snap(original), snap(corrected)));
              }}>Compare original and corrected registration</button>
              {regDelta ? (
                <div className="obs-stat">
                  <span>Corrected minus original. Not a target.</span>
                  <strong>LOO {fmt(regDelta.looKm, 2)} km · landmark RMS {fmt(regDelta.landmarkRmsPx, 3)} px</strong>
                  <strong>Mean |H| {fmt(regDelta.meanAbsH, 5)} · Tissot anisotropy {fmt(regDelta.tissotAnisotropy, 4)}</strong>
                  <strong>Tissot area {fmt(regDelta.tissotArea, 4)} · historical baseline {HISTORICAL_LOO_KM} km, unchanged</strong>
                  <p className="obs-fine">{regDelta.note}</p>
                </div>
              ) : null}
              {opticCue ? (
                <div className="obs-stat">
                  <span>Known surfaces, same warp</span>
                  {opticCue.rows.map((row) => <strong key={row.cap}>{row.cap} H {fmt(row.H, 3)} · outline {fmt(row.radiusRatio, 3)}</strong>)}
                  <p className="obs-fine">{opticCue.statement} <Link to="/observatory/higher-dimensional/hollow-genius">Hollow Genius</Link> is the face. The observer session is on Calibrate.</p>
                </div>
              ) : null}
              <details className="obs-advanced">
                <summary>Provenance</summary>
                {OPTICAL_EVIDENCE.map((item) => <p key={item.id} className="obs-fine"><strong>{item.klass}</strong> · {item.parameter}: {item.value} {item.source}</p>)}
              </details>
              <div className="obs-row">
                <button type="button" className="obs-btn" disabled={showCorrection} onClick={() => {
                  const baked = bakeBrown(points, brown, "apply");
                  commitPoints(baked.points);
                  setOpticsNote(`Stored coordinates rewritten. Inverse round-trip ${baked.roundtrip.toExponential(2)} px. Experimental, not a Zeiss calibration.`);
                }}>Rewrite stored coordinates</button>
                <button type="button" className="obs-btn" disabled={showCorrection} onClick={() => {
                  const baked = bakeBrown(points, brown, "remove");
                  commitPoints(baked.points);
                  setOpticsNote(`Stored coordinates rewritten back. Forward round-trip ${baked.roundtrip.toExponential(2)} px.`);
                }}>Rewrite them back</button>
                <button type="button" className="obs-btn" onClick={() => {
                  const scale = Math.min(plateW, plateH) / 2;
                  setBrown(brownZero(plateW / 2, plateH / 2, scale));
                  setFx(scale);
                  setFy(scale);
                  setAffine(IDENTITY_AFFINE);
                  setRegDelta(null);
                  setOpticsNote("Rectilinear reference restored. Landmarks and the view were not moved.");
                }}>Reset coefficients</button>
              </div>
              <p className="obs-fine">{showCorrection ? "Rewriting is off while the live correction is on, so the warp is not applied twice." : "Rewriting changes stored pixels. The live correction does not."}</p>
            </section>
          ) : null}
          {tab === "metrics" ? (
            <section className="obs-module">
              <h2>Metrics</h2>
              <p className="obs-fine">Train {fmt(stage.trainFwdRmsDeg)}° forward, {fmt(stage.trainInvRmsPx)} px inverse. Round-trip on marks {fmt(stage.roundtripOnMarksPx)} px; off marks {fmt(stage.roundtripOffMarksPx)} px. Local reversals {stage.localReversals}/{stage.foldSamples}. Raw negative determinants {stage.foldNeg}/{stage.foldSamples}, the expected north-up sign on a downward-positive plate, not a fold. Min det {fmt(stage.minDet)}.</p>
              <label className="obs-checks"><input type="checkbox" checked={doLoo} onChange={(e) => setDoLoo(e.target.checked)} /> Leave-one-out</label>
              <p className="obs-fine">Leave-one-out RMSE {fmt(stage.looRmseKm)} km. The historical run of these 17 points is 418.8 km, dominated by the edge. Residual height is not a depth.</p>
              {stage.loo.slice().sort((a, b) => b.km - a.km).slice(0, 4).map((e) => <p key={e.id} className="obs-fine">{e.name}: {fmt(e.km)} km, {fmt(e.px)} px</p>)}
              {stage.withheld.map((e) => <p key={e.id} className="obs-fine">Withheld {e.name}: {fmt(e.km)} km, {fmt(e.px)} px</p>)}
              {stage.excess ? <p className="obs-fine">Angle sum {fmt(stage.excess.sum, 4)}°. Excess {fmt(stage.excess.excess, 4)}°. {stage.excess.note}</p> : <p className="obs-fine">Three excess vertices show the historical ellipsoid excess, labeled as not evidence.</p>}
              <div className="obs-checks">
                <label><input type="checkbox" checked={compareOn} onChange={(e) => setCompareOn(e.target.checked)} /> Compare</label>
                <label><input type="checkbox" checked={undistortB} disabled={opticLive} onChange={(e) => setUndistortB(e.target.checked)} /> Undistort B</label>
              </div>
              <label className="obs-field">λ of model B<input type="number" value={lambdaB} step={0.01} onChange={(e) => setLambdaB(Number(e.target.value))} /></label>
              <div className="obs-row">
                {(["k1", "k2", "k3", "p1", "p2"] as const).map((key) => (
                  <label className="obs-field" key={key}>|{key}| max
                    <input type="number" value={bounds[key]} step={0.001} disabled={locked} onChange={(e) => setBounds({ ...bounds, [key]: Number(e.target.value) })} />
                  </label>
                ))}
              </div>
              <button className="obs-btn" data-on={locked} onClick={() => setLocked((v) => !v)}>{locked ? "Bounds locked" : "Lock bounds"}</button>
              {stage.compare ? (
                <div className="obs-stat">
                  <span>{stage.compare.exploratory ? "Exploratory — bounds not locked" : stage.compare.outsideBounds ? "Outside the locked bounds. Not confirmatory." : "Inside the locked bounds"}</span>
                  <strong>A {fmt(stage.compare.aKm)} km · {fmt(stage.compare.aPx)} px</strong>
                  <strong>B {fmt(stage.compare.bKm)} km · {fmt(stage.compare.bPx)} px</strong>
                  <p className="obs-fine">{stage.compare.note}</p>
                </div>
              ) : <p className="obs-fine">Withhold landmarks, then compare. Scores on points that entered the fit are not a test.</p>}
              <label className="obs-field">Probe step (°)<input type="number" value={probeDeg} min={0.05} step={0.05} onChange={(e) => setProbeDeg(Number(e.target.value))} /></label>
            </section>
          ) : null}
          {tab === "data" ? (
            <section className="obs-module">
              <h2>Data</h2>
              <div className="obs-row">
                <button className="obs-btn" onClick={() => {
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(new Blob([toCsv(points)], { type: "text/csv" }));
                  a.download = "landmarks.csv";
                  a.click();
                }}>Export CSV</button>
                <button className="obs-btn" onClick={exportJson}>Export JSON</button>
              </div>
              <label className="obs-field">Import CSV
                <input type="file" accept=".csv,text/csv" onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  f.text().then((text) => { commitPoints(fromCsv(text)); setSelected(null); });
                }} />
              </label>
              {view === "archive" ? (
                <div className="obs-archive-grid">
                  {ARCHIVE.map((item) => <button key={item.id} className="obs-btn" data-on={item.id === archiveId} onClick={() => setArchiveId(item.id)}>{item.title}</button>)}
                </div>
              ) : <p className="obs-fine">Historical pictures stay on the plate stage when that view is selected. Switching this tab does not clear the fit.</p>}
              <p className="obs-fine">Solver {SOLVER_SHA256.slice(0, 16)}… CSV {CSV_SHA256.slice(0, 16)}… {qual ? `Python LOO RMSE ${qual.loo_rmse_km.toFixed(1)} km. Condition ${qual.tps_condition.toExponential(2)}. Legacy PCA on a unit dome ${qual.pca_center.toFixed(5)} against −H/2 ${qual.pca_minus_H_over_2.toFixed(5)}. ${qual.judgements.filter((j) => j.pass).length}/${qual.judgements.length} judgements passed.` : "Qualification record is loading."}</p>
              <ul className="obs-fine">
                {(qual?.failures_and_limits ?? ["Single-view depth is not identifiable. Residual height is not a range."]).map((t) => <li key={t}>{t}</li>)}
              </ul>
              <p className="obs-fine">{remoteUsed ? `Source ${remoteUsed}. ` : ""}Gauss for K, Monge for the graph. This plate uses analytic Monge derivatives and the historical local PCA, not a mesh operator on the scan.</p>
            </section>
          ) : null}
          {tab === "calibrate" ? (
            <section className="obs-module">
              <h2>Calibrate</h2>
              <p className="obs-fine">Convex cap, concave cap, and a plane. Same aperture, same curvature magnitude, same camera. The picture is the projection of the graph. It is not a drawing of a checkerboard.</p>
              <div className="obs-module" data-observer-panel="true">
                <h2>Observer</h2>
                <p className="obs-fine">{OBSERVER_LIMIT}</p>
                {!observerOn ? (
                  <button type="button" className="obs-btn" onClick={startBlock}>Start an unlabeled block</button>
                ) : (
                  <>
                    <p className="obs-fine">{observerDone ? "Block complete." : `Stimulus ${Math.min(trialIndex + 1, block?.length ?? 0)} of ${block?.length ?? 0}.`} {hideTruth ? "What is the surface? The picture is the only evidence." : trialRevealed ? "Revealed after the response." : ""}</p>
                    <label className="obs-checks"><input type="checkbox" checked={deferReveal} disabled={trialResponses.length > 0} onChange={(e) => setDeferReveal(e.target.checked)} /> Defer reveals until the end of the block</label>
                    {hideTruth ? (
                      <div className="obs-row">
                        {answerChoices.map((item) => (
                          <button key={item.id} type="button" className="obs-btn obs-answer" data-choice={item.id} onClick={() => classify(item.id)}>{item.label}</button>
                        ))}
                        <label className="obs-confidence">Confidence {confidence}
                          <input aria-label="Confidence" type="range" min={0} max={100} value={confidence} onChange={(e) => setConfidence(Number(e.target.value))} />
                        </label>
                      </div>
                    ) : null}
                    {trialRevealed && !observerDone ? (
                      <button type="button" className="obs-btn" onClick={nextStimulus}>Next stimulus</button>
                    ) : null}
                    {observerOn && !hideTruth && activeStimulus ? (
                      <>
                        <p className="obs-fine">True surface: {activeStimulus.truth}. Condition: {activeStimulus.factor}. Projection {activeStimulus.spec.projection}, distance {fmt(activeStimulus.spec.distance, 2)}, focal {fmt(activeStimulus.spec.focal, 2)}, angle {fmt(activeStimulus.spec.angleDeg, 1)}°, radius {fmt(activeStimulus.spec.radius, 2)}, texture {activeStimulus.spec.texture}, {activeStimulus.spec.shade}.</p>
                        <div className="obs-stat">
                          <span>Known geometry, apex</span>
                          <strong>H {fmt(face.truth.H, 4)} · K {fmt(face.truth.K, 4)}</strong>
                          <strong>k1 {fmt(face.truth.k1, 4)} · k2 {fmt(face.truth.k2, 4)}</strong>
                        </div>
                        <div className="obs-stat">
                          <span>Image plane, apex</span>
                          <strong>anisotropy {fmt(face.image?.anisotropy ?? null, 3)} · σmax {fmt(face.image?.sigmaMax ?? null, 4)} · σmin {fmt(face.image?.sigmaMin ?? null, 4)}</strong>
                        </div>
                        <p className="obs-fine">{face.equivalenceNote}</p>
                        <p className="obs-fine">{imageClassUnique(activeStimulus.spec)
                          ? "This picture separates the surfaces. The response can be compared with the hidden geometry."
                          : "This picture does not uniquely support one class. Convex, concave, and planar are the same image. Whether the choice matches the hidden geometry is a separate record."}</p>
                        <p className="obs-fine">The block always includes an on-axis orthographic texture-only checker pair. Under that camera the convex cap, the concave cap, and the plane project to the same pixels. That fact is stated after a response, not before it.</p>
                      </>
                    ) : null}
                    {ledger ? (
                      <div className="obs-stat">
                        <span>Session ledger</span>
                        <strong>Hidden geometry {ledger.accuracy == null ? "—" : `${Math.round(ledger.accuracy * 100)}%`} · {ledger.correct} matched of {ledger.n - ledger.indeterminate} decided</strong>
                        <strong>Identifiable pictures {ledger.identifiableCorrect} of {ledger.identifiable}. Ambiguous pictures {ledger.ambiguous}, of which {ledger.ambiguousMatchedGeometry} also matched the hidden geometry.</strong>
                        <strong>Indeterminate {ledger.indeterminate} of {ledger.n}. Concave called convex {ledger.concaveCalledConvex}. A tally of this block, not a characterization of the visitor.</strong>
                        <strong>Mean confidence when an identifiable picture matched {ledger.confidenceWhenCorrect == null ? "—" : ledger.confidenceWhenCorrect.toFixed(2)} · when it was missed {ledger.confidenceWhenWrong == null ? "—" : ledger.confidenceWhenWrong.toFixed(2)}</strong>
                        {ledger.byFactor.map((row) => (
                          <strong key={row.factor}>{row.factor}: {row.correct}/{row.n}</strong>
                        ))}
                        <p className="obs-fine">Confusion, rows are the known surface and columns are the response. {LEDGER_NOTE}</p>
                        {(["convex", "concave", "plane"] as const).map((truth) => (
                          <p key={truth} className="obs-fine">{truth}: convex {ledger.matrix[truth].convex}, concave {ledger.matrix[truth].concave}, planar {ledger.matrix[truth].plane}, indeterminate {ledger.matrix[truth].indeterminate}</p>
                        ))}
                      </div>
                    ) : null}
                    <div className="obs-row">
                      <button type="button" className="obs-btn" disabled={!exportAllowed} onClick={() => downloadSession("csv")}>Export CSV</button>
                      <button type="button" className="obs-btn" disabled={!exportAllowed} onClick={() => downloadSession("json")}>Export JSON</button>
                      <button type="button" className="obs-btn" onClick={leaveObserver}>Leave observer</button>
                      {observerDone ? <button type="button" className="obs-btn" onClick={startBlock}>Start another block</button> : null}
                    </div>
                  </>
                )}
              </div>
              {observerOn ? null : (
              <>
              <div className="obs-row">
                <button className="obs-btn" onClick={() => setCal((c) => ({ ...c, projection: "orthographic", angleDeg: 0, compare: true, shade: "texture" }))}>Matched orthographic pair</button>
                <button className="obs-btn" onClick={() => setCal((c) => ({ ...c, projection: "perspective", angleDeg: 0, compare: true, shade: "texture" }))}>Matched perspective pair</button>
              </div>
              <label className="obs-field">Surface
                <select value={cal.cap} onChange={(e) => setCal((c) => ({ ...c, cap: e.target.value as CalibrationSpec["cap"] }))}>
                  <option value="convex">Convex spherical cap</option>
                  <option value="concave">Concave spherical cap</option>
                  <option value="plane">Plane</option>
                </select>
              </label>
              <label className="obs-field">Projection
                <select value={cal.projection} onChange={(e) => setCal((c) => ({ ...c, projection: e.target.value as CalibrationSpec["projection"] }))}>
                  <option value="perspective">Perspective</option>
                  <option value="orthographic">Orthographic</option>
                </select>
              </label>
              <div className="obs-row">
                <label className="obs-field">Camera distance
                  <input type="number" min={0.2} step={0.1} value={cal.distance} onChange={(e) => setCal((c) => ({ ...c, distance: Number(e.target.value) }))} />
                </label>
                <label className="obs-field">Focal length
                  <input type="number" min={0.05} step={0.1} value={cal.focal} onChange={(e) => setCal((c) => ({ ...c, focal: Number(e.target.value) }))} />
                </label>
              </div>
              <label className="obs-field">Field of view (°), sensor half-width 1
                <input type="number" min={2} max={170} step={0.5} value={Number(fovFromFocal(cal.focal).toFixed(2))} onChange={(e) => setCal((c) => ({ ...c, focal: focalFromFov(Number(e.target.value)) }))} />
              </label>
              <div className="obs-row">
                <label className="obs-field">Orthographic magnification
                  <input type="number" min={0.01} step={0.01} value={cal.magnification} onChange={(e) => setCal((c) => ({ ...c, magnification: Number(e.target.value) }))} />
                </label>
                <label className="obs-field">Viewing angle (°)
                  <input type="number" min={-75} max={75} step={1} value={cal.angleDeg} onChange={(e) => setCal((c) => ({ ...c, angleDeg: Number(e.target.value) }))} />
                </label>
              </div>
              <div className="obs-row">
                <label className="obs-field">Curvature radius
                  <input type="number" min={0.05} step={0.1} value={cal.radius} onChange={(e) => setCal((c) => ({ ...c, radius: Number(e.target.value) }))} />
                </label>
                <label className="obs-field">Aperture
                  <input type="number" min={0.05} step={0.05} value={cal.aperture} onChange={(e) => setCal((c) => ({ ...c, aperture: Number(e.target.value) }))} />
                </label>
              </div>
              <label className="obs-field">Compare with
                <select value={cal.compareWith} onChange={(e) => setCal((c) => ({ ...c, compareWith: e.target.value as CalibrationSpec["compareWith"], compare: true }))}>
                  <option value="opposing">Opposing depth</option>
                  <option value="plane">Plane</option>
                  <option value="convex">Convex cap</option>
                  <option value="concave">Concave cap</option>
                </select>
              </label>
              <label className="obs-field">Texture
                <select value={cal.texture} onChange={(e) => setCal((c) => ({ ...c, texture: e.target.value as CalibrationSpec["texture"] }))}>
                  <option value="checker">Coordinate checkerboard</option>
                  <option value="dots">Equal-distance dots</option>
                  <option value="graticule">Graticule</option>
                </select>
              </label>
              <div className="obs-row">
                <label className="obs-field">Texture density
                  <input type="number" min={2} max={24} step={1} value={cal.density} onChange={(e) => setCal((c) => ({ ...c, density: Number(e.target.value) }))} />
                </label>
                <label className="obs-field">Appearance
                  <select value={cal.shade} onChange={(e) => setCal((c) => ({ ...c, shade: e.target.value as ShadeKind }))}>
                    <option value="shaded">Shaded surface</option>
                    <option value="texture">Texture only</option>
                  </select>
                </label>
              </div>
              <div className="obs-checks">
                <label><input type="checkbox" checked={cal.compare} onChange={(e) => setCal((c) => ({ ...c, compare: e.target.checked }))} /> Side-by-side</label>
                <label><input type="checkbox" checked={cal.wireframe} onChange={(e) => setCal((c) => ({ ...c, wireframe: e.target.checked }))} /> Wireframe</label>
                <label><input type="checkbox" checked={cal.normals} onChange={(e) => setCal((c) => ({ ...c, normals: e.target.checked }))} /> Normals</label>
                <label><input type="checkbox" checked={cal.indicatrices} onChange={(e) => setCal((c) => ({ ...c, indicatrices: e.target.checked }))} /> Indicatrices</label>
                <label><input type="checkbox" checked={cal.axes} onChange={(e) => setCal((c) => ({ ...c, axes: e.target.checked }))} /> Principal axes</label>
              </div>
              <label className="obs-field">Indicatrix drawing
                <select value={cal.indicatrixScale} onChange={(e) => {
                  const next = e.target.value as IndicatrixScale;
                  setCal((c) => ({ ...c, indicatrixScale: next, indicatrixRadius: next === "normalized" ? 22 : 0.18 }));
                }}>
                  <option value="absolute">Absolute scale</option>
                  <option value="normalized">Normalized shape</option>
                </select>
              </label>
              <label className="obs-field">{cal.indicatrixScale === "normalized" ? "Major axis (screen px)" : "Reference circle (object length)"}
                <input type="number" min={cal.indicatrixScale === "normalized" ? 6 : 0.01} step={cal.indicatrixScale === "normalized" ? 1 : 0.01} value={cal.indicatrixRadius} onChange={(e) => setCal((c) => ({ ...c, indicatrixRadius: Number(e.target.value) }))} />
              </label>
              <label className="obs-field">Display gain (px per image unit)
                <input type="number" min={20} max={600} step={10} value={cal.displayGain} onChange={(e) => setCal((c) => ({ ...c, displayGain: Number(e.target.value) }))} />
              </label>
              <p className="obs-fine">{calibration.cameraNote}</p>
              {calibration.resolved.radiusNote ? <p className="obs-fine">{calibration.resolved.radiusNote}</p> : null}
              <p className="obs-fine">{calibration.textureNote}</p>
              <div className="obs-stat">
                <span>Ground truth, apex</span>
                <strong>H {fmt(calibration.truth.H, 4)} · K {fmt(calibration.truth.K, 4)}</strong>
                <strong>k1 {fmt(calibration.truth.k1, 4)} · k2 {fmt(calibration.truth.k2, 4)} · height {fmt(calibration.truth.h, 4)}</strong>
              </div>
              <div className="obs-stat">
                <span>Image plane, apex</span>
                <strong>σmax {fmt(calibration.image?.sigmaMax ?? null, 4)} · σmin {fmt(calibration.image?.sigmaMin ?? null, 4)}</strong>
                <strong>anisotropy {fmt(calibration.image?.anisotropy ?? null, 3)} · area {fmt(calibration.image?.areaScale ?? null, 4)} · principal {fmt(calibration.image?.principalDeg ?? null, 1)}°</strong>
              </div>
              <p className="obs-fine">{calibrationProbe ? `Pointer on the ${calibrationProbe.cap} cap at (${fmt(calibrationProbe.x, 3)}, ${fmt(calibrationProbe.y, 3)}). Ground truth H ${fmt(calibrationProbe.truth.H, 4)}, K ${fmt(calibrationProbe.truth.K, 4)}. Image anisotropy ${fmt(calibrationProbe.image?.anisotropy ?? null, 3)}. The two readings are not interchangeable.` : "Move over a surface. The pointer reports curvature and image distortion separately."}</p>
              <p className="obs-fine">{calibration.renderNote}</p>
              <p className="obs-fine">{calibration.equivalenceNote}</p>
              <p className="obs-fine">{calibration.ambiguityNote}</p>
              <p className="obs-fine">On-axis orthographic separation {fmt(calibration.ambiguity.axisOrthographic, 4)}. On-axis perspective separation {fmt(calibration.ambiguity.axisPerspective, 4)}. Far perspective, distance 80, separation {fmt(calibration.ambiguity.farPerspective, 4)}. Orthographic at 40° separation {fmt(calibration.ambiguity.tiltedOrthographic, 4)}. Current camera {fmt(calibration.ambiguity.current, 4)}.</p>
              <p className="obs-fine">{cal.indicatrixScale === "normalized" ? "Normalized shape changes the drawing only. The σ numbers above keep their scale." : "Absolute scale draws the image of a circle of the stated object length."} {calibration.resolved.projection === "orthographic" ? "Orthographic magnification is not focal length." : "Focal length scales the perspective image. Distance changes the relief."}</p>
              </>
              )}
              {hideTruth ? null : (
              <>
              <p className="obs-fine">
                <a href={TODD_2007.url}>{TODD_2007.authors} ({TODD_2007.year})</a>, {TODD_2007.journal} {TODD_2007.volume}, DOI {TODD_2007.doi}.
                {" "}<a href={HILL_BRUCE_1993.url}>Hill and Bruce ({HILL_BRUCE_1993.year})</a> and <a href={HILL_JOHNSTON_2007.url}>Hill and Johnston ({HILL_JOHNSTON_2007.year})</a> are the hollow-face connection: a convexity preference when depth is ambiguous. Hollow Genius asks that question of a face. This bench only shows the matched caps.
              </p>
              <p className="obs-fine">{CALIBRATION_LIMIT}</p>
              </>
              )}
            </section>
          ) : null}
          {tab === "quartet" ? (
            <section className="obs-module" data-focus="true">
              <Cenotaph image={image} active={guardian} onSelect={(id) => { setGuardian(id); setView("plate"); }} />
              <div className="obs-keeper">
                {guardian === "monge" ? (
                  <img src={publicUrl("/observatory/keeper.jpg")} alt="Fictional Keeper of the Normal. Not a portrait of Gaspard Monge." />
                ) : (
                  <span className="obs-sigil" data-guardian={guardian} aria-hidden="true" />
                )}
                <div>
                  <p className="obs-kicker">{ward?.quadrant ?? "Known / unknown"}</p>
                  <h2>{ward ? ward.name : "Apollo 17"}</h2>
                  <p className="obs-fine">{ward ? `${ward.office}. ${ward.domain}.` : "The flipping point between the four."} Fictional dialogue. Not a historical quotation.</p>
                </div>
              </div>
              <p className="obs-rhyme">{(ward?.stanza ?? ["Turn the arrow, not the stone,", "What has changed, and what is known?"]).join(" ")}</p>
              <p className="obs-note">{wardLine}</p>
              {guardian === "monge" ? (
                <details className="obs-fine">
                  <summary>The Keeper's earlier verse, still fictional</summary>
                  <p className="obs-rhyme">{RHYME.join(" ")}</p>
                </details>
              ) : null}
              {guardian === "sagan" ? (
                <section className="obs-research">
                  <h3>Shape from texture</h3>
                  <p className="obs-fine">The checkerboard is a registered geographic texture. It is not a range image. Three papers stay separate from what this plate can prove.</p>
                  <ul className="obs-fine">
                    <li><a href="https://pubmed.ncbi.nlm.nih.gov/17997651/">Todd, Thaler, Dijkstra, Koenderink, and Kappers (2007)</a> measured how viewing angle, camera angle, and the sign of surface curvature change the perception of shape from texture.</li>
                    <li><a href="https://doi.org/10.1068/p220887">Hill and Bruce (1993)</a> separated lighting, orientation, and stereopsis in the hollow-face illusion.</li>
                    <li><a href="https://doi.org/10.1068/p5523">Hill and Johnston (2007)</a> asked whether that illusion is object knowledge, a general assumption, or a property of the stimulus.</li>
                  </ul>
                  <p className="obs-fine">A preference for convex faces is not image-plane distortion. Image-plane distortion is not the signed curvature of a synthetic residual or a chosen sphere. None of those is a reconstruction of the Earth's surface. Stretch in this weave is the thin-plate warp of the landmarks you placed.</p>
                  <h3>The Court of Perception</h3>
                  <p className="obs-fine">Seated, not a new hall. Hollow Genius, shape from shading, stays on the western spur near (−238, 26), and its entrance from the north remains open. The Court of Perception stands just east of that hall, near (−185, 26): a sign for this instrument, shape from texture, and a reserved Holy Grail plinth farther east. The plinth is not an attraction. The Cenotaph quartet is still the north station at (42, 214). Mother Hearth's stele carries a dedication to Mary Ann.</p>
                </section>
              ) : null}
              {guardian === "mary" ? (
                <ul className="obs-fine">
                  {(qual?.failures_and_limits ?? ["Single-view depth is not identifiable. Residual height is not a range."]).map((t) => <li key={t}>{t}</li>)}
                </ul>
              ) : null}
            </section>
          ) : null}
        </aside>
      </div>
    </main>
  );
}