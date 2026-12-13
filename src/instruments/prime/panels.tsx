import baseUrl from "./hand/base.webp";
import thumbUrl from "./hand/thumb.webp";
import padsUrl from "./hand/pads.webp";
import manuscriptUrl from "./hand/manuscript.webp";
import {
  STAGE_CAPTION,
  STAGE_IDS,
  dominantStage,
  fingertipGapPx,
  padClose,
  pipAmount,
  stageWeights,
  surfaceZoom,
  thumbDegrees,
  type StageId,
} from "./stages";
import type { ReceptorId } from "./model";

function Hand({ angle }: { angle: number }) {
  return (
    <div
      className="prime-sculpture"
      role="img"
      aria-label="Shuni mudra in teal marble. Thumb and middle finger almost meet. Index, ring, and little finger stay extended."
    >
      <img src={baseUrl} alt="" />
      <img
        className="prime-thumb"
        data-testid="prime-thumb"
        data-angle={angle.toFixed(2)}
        src={thumbUrl}
        alt=""
        style={{ transform: `rotate(${angle}deg)` }}
      />
    </div>
  );
}

function BoundaryDiagram() {
  return (
    <svg className="prime-diagram" viewBox="0 0 640 800" role="img" aria-label="Two membranes with electron clouds that do not cross">
      <path d="M40 250 C 180 210 280 300 400 240 C 500 200 580 230 620 200" className="prime-membrane" />
      <path d="M20 470 C 160 430 280 520 420 450 C 520 400 590 440 640 410" className="prime-membrane" />
      {Array.from({ length: 18 }, (_, i) => (
        <circle key={i} cx={70 + i * 32} cy={250 + Math.sin(i) * 28 - 36} r={i % 3 === 0 ? 7 : 4} className="prime-cloud" />
      ))}
      {Array.from({ length: 16 }, (_, i) => (
        <circle key={`b${i}`} cx={80 + i * 34} cy={470 + Math.cos(i) * 24 + 36} r={i % 3 === 0 ? 7 : 4} className="prime-cloud" />
      ))}
      <path d="M300 300 C 330 340 310 380 340 420" className="prime-repel" />
      <text x="200" y="120" className="prime-diagram-kicker">ELECTROMAGNETIC BOUNDARY</text>
      <text x="200" y="168" className="prime-diagram-title">They never classically touch</text>
    </svg>
  );
}

function SectionDiagram() {
  const layers = [
    { y: 180, label: "stratum corneum" },
    { y: 280, label: "living epidermis" },
    { y: 420, label: "dermis" },
    { y: 620, label: "deeper tissue" },
  ];
  return (
    <svg className="prime-diagram" viewBox="0 0 640 800" role="img" aria-label="Skin in cross-section, indented from above">
      <path d="M0 150 C 180 150 240 210 320 210 C 400 210 460 150 640 150 L 640 800 L 0 800 Z" className="prime-cut" />
      {layers.map((layer) => (
        <g key={layer.label}>
          <path d={`M0 ${layer.y} C 200 ${layer.y} 260 ${layer.y + 40} 320 ${layer.y + 40} C 380 ${layer.y + 40} 440 ${layer.y} 640 ${layer.y}`} className="prime-stratum" />
          <text x="220" y={layer.y + 28} className="prime-diagram-note">{layer.label}</text>
        </g>
      ))}
      <text x="200" y="78" className="prime-diagram-kicker">CROSS-SECTION</text>
      <text x="200" y="118" className="prime-diagram-title">The surface gives</text>
    </svg>
  );
}

const RECEPTOR_MARKS: { id: ReceptorId; cx: number; cy: number; label: string }[] = [
  { id: "merkel", cx: 250, cy: 280, label: "Merkel" },
  { id: "meissner", cx: 430, cy: 230, label: "Meissner" },
  { id: "ruffini", cx: 250, cy: 430, label: "Ruffini" },
  { id: "pacinian", cx: 460, cy: 600, label: "Pacinian" },
];

function ReceptorDiagram({ receptor }: { receptor: ReceptorId }) {
  return (
    <svg className="prime-diagram" viewBox="0 0 640 800" role="img" aria-label="Mechanoreceptors seated in skin">
      <path d="M0 160 C 200 160 260 220 320 220 C 400 220 460 160 640 160 L 640 800 L 0 800 Z" className="prime-cut" />
      <path d="M0 300 C 220 300 280 350 640 340" className="prime-stratum" />
      {RECEPTOR_MARKS.map((mark) => (
        <g key={mark.id} data-on={String(mark.id === receptor)}>
          <circle cx={mark.cx} cy={mark.cy} r={mark.id === "pacinian" ? 46 : 28} className="prime-ending" />
          <text x={mark.cx + 40} y={mark.cy + 6} className="prime-diagram-note">{mark.label}</text>
        </g>
      ))}
      <text x="200" y="78" className="prime-diagram-kicker">IN THE TISSUE</text>
      <text x="200" y="118" className="prime-diagram-title">Force can become a spike</text>
    </svg>
  );
}

function SignalDiagram({ rate }: { rate: number }) {
  const spikes = Math.min(16, Math.round(rate / 8));
  const width = 560;
  const points = Array.from({ length: spikes }, (_, i) => {
    const x = 50 + ((i + 0.5) * width) / Math.max(spikes, 1);
    return `M ${x} 470 L ${x} 330 L ${x + 10} 470`;
  }).join(" ");
  return (
    <svg className="prime-diagram" viewBox="0 0 640 800" role="img" aria-label="Stylized spike train">
      <text x="200" y="120" className="prime-diagram-kicker">TRANSDUCTION</text>
      <text x="200" y="168" className="prime-diagram-title">{rate.toFixed(0)} spikes / s</text>
      <path d="M40 470 H 600" className="prime-axis" />
      <path d={spikes ? points : "M50 470 H 590"} className="prime-spike" />
      <text x="48" y="560" className="prime-diagram-note">A change in rate. Not a touch.</text>
    </svg>
  );
}

function PerceptionDiagram() {
  return (
    <svg className="prime-diagram" viewBox="0 0 640 800" role="img" aria-label="A nerve path ending in awareness">
      <path d="M60 620 C 180 620 200 360 340 340 C 460 320 480 180 560 160" className="prime-nerve" />
      <circle cx="560" cy="160" r="28" className="prime-awareness" />
      <text x="200" y="120" className="prime-diagram-kicker">PERCEPTION</text>
      <text x="200" y="168" className="prime-diagram-title">Lived, not local</text>
      <text x="48" y="720" className="prime-diagram-note">Matter, force, structure, signal, then experience.</text>
    </svg>
  );
}

function Diagram({ id, receptor, rate }: { id: StageId; receptor: ReceptorId; rate: number }) {
  if (id === "boundary") return <BoundaryDiagram />;
  if (id === "section") return <SectionDiagram />;
  if (id === "receptors") return <ReceptorDiagram receptor={receptor} />;
  if (id === "signal") return <SignalDiagram rate={rate} />;
  if (id === "perception") return <PerceptionDiagram />;
  return null;
}

export function Descent({ t, rate, receptor }: { t: number; rate: number; receptor: ReceptorId }) {
  const weights = stageWeights(t);
  const lead = dominantStage(t);
  const pip = pipAmount(t);
  const angle = thumbDegrees(t);
  const zoom = surfaceZoom(t);
  const close = padClose(t);
  const shift = close * 2.4;
  const surface = weights.pads + weights.skin;
  const wash = Math.min(0.38, weights.boundary + weights.section + weights.perception);

  return (
    <div
      className="prime-viewport"
      data-testid="prime-stage-name"
      data-stage={lead}
      data-pip={pip.toFixed(2)}
      data-gap={fingertipGapPx(angle).toFixed(1)}
      data-pad={close.toFixed(2)}
      role="group"
      aria-label={STAGE_CAPTION[lead]}
    >
      <img className="prime-wash" src={manuscriptUrl} alt="" style={{ opacity: wash }} />
      <div
        className="prime-surface"
        style={{ opacity: surface, transform: `scale(${zoom})` }}
        aria-hidden={surface < 0.04}
      >
        <img className="prime-pad" src={padsUrl} alt="" />
        <img
          className="prime-pad prime-pad-left"
          src={padsUrl}
          alt=""
          style={{ transform: `translateX(${shift}%)` }}
        />
        <img
          className="prime-pad prime-pad-right"
          src={padsUrl}
          alt=""
          style={{ transform: `translateX(${-shift}%)` }}
        />
        <div className="prime-ridges" style={{ opacity: weights.skin }} />
      </div>
      {STAGE_IDS.map((id) =>
        id === "sculpture" || id === "pads" || id === "skin" ? null : (
          <div key={id} className="prime-diagram-layer" style={{ opacity: weights[id] }} aria-hidden={weights[id] < 0.04}>
            <Diagram id={id} receptor={receptor} rate={rate} />
          </div>
        ),
      )}
      <div
        className="prime-hand-slot"
        style={{
          transform: `translate(${pip * 3}%, ${pip * 3}%) scale(${1 - pip * 0.76})`,
        }}
      >
        <Hand angle={angle} />
      </div>
      <p className="prime-view-caption">{STAGE_CAPTION[lead]}</p>
    </div>
  );
}
