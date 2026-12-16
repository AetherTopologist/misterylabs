/** Visitor-journey map. Words and routes only — no solver quantities. */

export const DEPTHS = ["visitor", "explorer", "engineer", "bureau"] as const;
export type Depth = (typeof DEPTHS)[number];

export type SealedKey = "boundary" | "finite" | "holdout" | "thermal";

export type StageMode =
  | "craft"
  | "orbit"
  | "carrier"
  | "relative"
  | "transport"
  | "triangle"
  | "null"
  | "field"
  | "cells"
  | "thermal"
  | "metric"
  | "empty";

/** What the picture is allowed to claim. */
export type PictureState = "computed" | "prescribed" | "conceptual" | "unavailable";

export type Scene = {
  id: string;
  title: string;
  kicker: string;
  question: string;
  visitor: string;
  more: string;
  experimentId: string | null;
  sealed: SealedKey | null;
  /** bureau: do not call runExperiment; the live engine stays in the Bureau */
  access: "bureau" | "sealed" | "none";
  mode: StageMode;
  /** field or cell channel to draw when a sealed payload is on screen */
  plate?: string;
  domain: string;
  state: PictureState;
  /** metric sketches are a second clock; they never share the electromagnetic phase */
  metric?: "alcubierre" | "natario";
};

export type Chapter = {
  id: string;
  roman: string;
  title: string;
  scenes: Scene[];
};

export const CHAPTERS: Chapter[] = [
  {
    id: "formation",
    roman: "I",
    title: "The Formation",
    scenes: [
      {
        id: "sources",
        title: "Three sources, one vehicle",
        kicker: "Source geometry",
        question: "What if the interesting object is not the aircraft, but the arrangement around it?",
        visitor:
          "A schematic vehicle sits inside three hypothetical energetic devices. This drawing is the formation you can point at. It is not a flight, and it is not yet a field.",
        more: "The sealed field survey of this arrangement reads the live engine. That survey is Bureau-only until a presentation adapter exists. The picture does not invent its numbers.",
        experimentId: "vacuum-field-survey",
        sealed: null,
        access: "bureau",
        mode: "craft",
        domain: "L-G · source geometry",
        state: "conceptual",
      },
      {
        id: "orbit",
        title: "Orbital rotation",
        kicker: "Clock one",
        question: "What would it mean for the devices to revolve?",
        visitor:
          "The marker on the ring is a diagram of orbital rotation: the sources would be changing place. Watch the ring, not the glow. Nothing in this frame is a computed trajectory.",
        more: "Rotation of matter is not the electromagnetic carrier, not the relative phase between emitters, and not the direction the vehicle might travel.",
        experimentId: "vacuum-field-survey",
        sealed: null,
        access: "bureau",
        mode: "orbit",
        domain: "L-G · diagram of motion, not a solve",
        state: "conceptual",
      },
      {
        id: "carrier",
        title: "Carrier phase",
        kicker: "Clock two",
        question: "What changes if the devices stay put and only the wave’s clock turns?",
        visitor:
          "The glow breathes in place. That is an illustrative carrier phase, a colour, not a displacement. The devices are not orbiting.",
        more: "Imposed phase is not material rotation and not a time crystal. The sentence is the survey’s own must-label.",
        experimentId: "vacuum-field-survey",
        sealed: null,
        access: "bureau",
        mode: "carrier",
        domain: "L-Φ · illustrative phase, not a solve",
        state: "conceptual",
      },
      {
        id: "relative",
        title: "Relative emitter phase",
        kicker: "Clock three",
        question: "What if each device keeps its own offset on that same clock?",
        visitor:
          "The three glows are held a third of a cycle apart: 0°, 120°, 240° as a diagram of relative phase. Their places do not move.",
        more: "A tidy triangle of phases is a setting, not a proof that the fields cancel or that a lattice of material cells will respect the same symmetry.",
        experimentId: "vacuum-field-survey",
        sealed: null,
        access: "bureau",
        mode: "relative",
        domain: "L-Φ · relative phase diagram",
        state: "conceptual",
      },
      {
        id: "transport",
        title: "Transport direction",
        kicker: "Clock four",
        question: "Which way would the vehicle be asked to go?",
        visitor:
          "The arrow is only a direction you can name. It is not a velocity from the solver, and it is not a warp.",
        more: "Vehicle transport is a different question from phase, from orbital motion, and from a prescribed spacetime geometry. Those last drawings live in another room, on another clock.",
        experimentId: "vacuum-field-survey",
        sealed: null,
        access: "bureau",
        mode: "transport",
        domain: "diagram · transport direction, not L-S",
        state: "conceptual",
      },
    ],
  },
  {
    id: "orchestra",
    roman: "II",
    title: "The Invisible Orchestra",
    scenes: [
      {
        id: "clocks",
        title: "The Three Clocks",
        kicker: "Organization",
        question: "Which clock is the field actually using?",
        visitor:
          "Carrier phase, relative phase, and any story about moving matter are three different claims. Only the phase claims belong to the electromagnetic survey, and that survey is still in the Bureau.",
        more: "Fixed impressed moments. No mutual impedance or back-reaction is in that survey’s label.",
        experimentId: "vacuum-field-survey",
        sealed: null,
        access: "bureau",
        mode: "relative",
        domain: "L-Φ · L-F · Bureau survey",
        state: "conceptual",
      },
      {
        id: "triangle",
        title: "The Broken Triangle",
        kicker: "Symmetry",
        question: "Does a threefold setting guarantee a threefold field?",
        visitor:
          "Equal phases draw a perfect triangle. A perfect triangle on the page is not a measured null, and a cubic lattice of cells has already failed a 120° force test.",
        more: "Vacuum symmetry verdicts are internally consistent on the engine fixtures. Separately, the finite-region zero-force benchmark for a 120° arrangement failed: the cubic lattice breaks C3. Both sentences stay on screen.",
        experimentId: "vacuum-field-survey",
        sealed: null,
        access: "bureau",
        mode: "triangle",
        domain: "L-F · symmetry, two different claims",
        state: "conceptual",
      },
      {
        id: "cathedral",
        title: "The Harmonic Cathedral",
        kicker: "Angular order",
        question: "If the sources are evenly placed, which angular voices survive?",
        visitor:
          "Harmonics are how a ring of samples can be uneven even when the drawing looks symmetric. The spectra live in the Bureau. This frame does not invent a spectrum.",
        more: "The electrical-size sweep is archived and reproduced byte for byte except timing. It is internally consistent, not an independent laboratory reference for a device.",
        experimentId: "vacuum-field-survey",
        sealed: null,
        access: "bureau",
        mode: "craft",
        domain: "L-F · angular harmonics · Bureau",
        state: "conceptual",
      },
      {
        id: "null",
        title: "The Silent Null",
        kicker: "A |B| minimum",
        question: "Where would the magnetic field go quiet?",
        visitor:
          "A silent null would be a place where |B| is smallest. This frame does not mark one. The search, if you want it, is in the Bureau — and it is not the Null A/B control experiment.",
        more: "Null A/B changes one control between two runs. A magnetic-null mark is a different question. Neither is reconnection, and neither is drawn here as a result.",
        experimentId: "vacuum-field-survey",
        sealed: null,
        access: "bureau",
        mode: "null",
        domain: "L-F · null search not run on this page",
        state: "conceptual",
      },
      {
        id: "immersed",
        title: "The Immersed Field",
        kicker: "A prescribed medium",
        question: "What if the same sources sat in an infinite homogeneous medium?",
        visitor:
          "That is a different kernel from vacuum, and it is not a bubble around the craft. The drawing stays a schematic. The qualified flux accounting stays in the Bureau.",
        more: "Infinite homogeneous prescribed medium; not air unless stated; no finite region. Those words are the experiment’s own must-label.",
        experimentId: "immersed-field",
        sealed: null,
        access: "bureau",
        mode: "craft",
        domain: "L-M · homogeneous medium · Bureau",
        state: "conceptual",
      },
      {
        id: "boundary",
        title: "The Boundary",
        kicker: "A planar stack",
        question: "What does a sealed stack of layers do with a wave?",
        visitor:
          "This plate is an archived planar-interface result, not the aircraft. Layers are prescribed. Nothing here is a vehicle skin.",
        more: "Planar interfaces only. The reference-qualified tier belongs to those benchmarks, not to a craft.",
        experimentId: "boundary",
        sealed: "boundary",
        access: "sealed",
        mode: "field",
        plate: "Etot",
        domain: "L-B · planar stack · sealed example",
        state: "computed",
      },
    ],
  },
  {
    id: "continuum",
    roman: "III",
    title: "The Living Continuum",
    scenes: [
      {
        id: "region",
        title: "The Finite Region",
        kicker: "A prescribed sphere",
        question: "What does a prescribed region do with a wave?",
        visitor:
          "A stationary material region, prescribed, in a plane wave. The cells are discretized elements. They are not a bubble the craft grew, and they are not molecules.",
        more: "The overall tier is candidate-domain. That word stays. A fresher holdout has already failed; it has its own scene.",
        experimentId: "finite-region",
        sealed: "finite",
        access: "sealed",
        mode: "field",
        plate: "Etot",
        domain: "L-M · candidate domain · prescribed sphere",
        state: "computed",
      },
      {
        id: "holdout",
        title: "The holdout that failed",
        kicker: "Outside the candidate domain",
        question: "What happens when the same method is asked to work where it was not tuned?",
        visitor:
          "This archived run is outside the candidate domain. The solver says it is not qualified. The picture is allowed to be unconvincing.",
        more: "C4 holdout gates stay listed. Hiding a failed gate would be a false exhibit.",
        experimentId: "finite-region",
        sealed: "holdout",
        access: "sealed",
        mode: "field",
        plate: "Ediff",
        domain: "L-M · outside the candidate domain",
        state: "computed",
      },
      {
        id: "choir",
        title: "The Element Choir",
        kicker: "Effective elements",
        question: "If the region is a crowd of elements, what are they?",
        visitor:
          "These points are the effective-dipole cells of a finite-region archive. The collision-resolved Molecular Choir is a later room. It is not this picture.",
        more: "Cells are discretized material elements, not molecules, atoms, or nuclei. That sentence is already on the finite-region banner.",
        experimentId: "molecular-choir",
        sealed: "finite",
        access: "sealed",
        mode: "cells",
        plate: "p",
        domain: "L-M · effective elements, not molecules",
        state: "computed",
      },
      {
        id: "absorption",
        title: "Energy absorption",
        kicker: "Where the wave leaves energy",
        question: "Where, in this prescribed region, is electromagnetic energy absorbed?",
        visitor:
          "Absorption here is a channel on the archived cells. It is not heat yet, and it is not thrust.",
        more: "The energy ledger is an internal check. It does not promote the candidate domain.",
        experimentId: "finite-region",
        sealed: "finite",
        access: "sealed",
        mode: "cells",
        plate: "absDensity",
        domain: "L-M · absorption channel · sealed example",
        state: "computed",
      },
      {
        id: "thermal",
        title: "One day of heat",
        kicker: "A synthetic thermal fixture",
        question: "If absorbed power were handed to a heat model, what would a day look like?",
        visitor:
          "One way, from the electromagnetic ledger into a synthetic thermal fixture. The material does not move. This is not a measured temperature of a vehicle.",
        more: "Living Continuum A is candidate-domain. The handoff is one-way. There is no back-reaction onto the field in this result.",
        experimentId: "living-continuum-a",
        sealed: "thermal",
        access: "sealed",
        mode: "thermal",
        plate: "dT",
        domain: "L-M · synthetic thermal fixture",
        state: "computed",
      },
      {
        id: "lattice",
        title: "The Hidden Lattice",
        kicker: "Not on this page",
        question: "Is there a material lattice we are allowed to draw?",
        visitor:
          "No. Collision-resolved structure and a generated medium are not implemented here. Declared medium diagnostics live in the Bureau, and they do not ionize anything.",
        more: "The medium state is declared, never computed. R4 and R5 stay unavailable. An empty stage is the honest picture.",
        experimentId: "medium-gate",
        sealed: null,
        access: "bureau",
        mode: "empty",
        domain: "L-M · lattice unavailable",
        state: "unavailable",
      },
    ],
  },
  {
    id: "waters",
    roman: "IV",
    title: "Parting the Waters",
    scenes: [
      {
        id: "alcubierre",
        title: "Alcubierre — a pinch",
        kicker: "Prescribed geometry",
        question: "What does an Alcubierre-type sketch look like, if nobody pretends we solved it?",
        visitor:
          "A pinch drawn on its own clock. Expansion behind, contraction ahead, as a cartoon of a prescribed metric. The sources in the other rooms did not make this.",
        more: "Parting the Waters is not implemented as a solver. The tier is not-implemented. The electromagnetic phase is held.",
        experimentId: "parting-the-waters",
        sealed: null,
        access: "none",
        mode: "metric",
        metric: "alcubierre",
        domain: "L-S · independent laboratory",
        state: "conceptual",
      },
      {
        id: "natario",
        title: "Natário — a slide",
        kicker: "A different prescription",
        question: "How is a Natário-type sketch different, without borrowing the field’s clock?",
        visitor:
          "The bubble slides instead of pinching. Still a prescription. Still not a result. Still not caused by the three devices.",
        more: "Warp sketches and wormhole sketches are different geometries. Neither is computed on this site.",
        experimentId: "parting-the-waters",
        sealed: null,
        access: "none",
        mode: "metric",
        metric: "natario",
        domain: "L-S · independent laboratory",
        state: "conceptual",
      },
    ],
  },
  {
    id: "gap",
    roman: "V",
    title: "The Missing Link",
    scenes: [
      {
        id: "compare",
        title: "The engineering gap",
        kicker: "Source, stress-energy, and a missing coupling",
        question: "Can the sources we know how to write down pay for the geometry we know how to prescribe?",
        visitor:
          "Not with the numbers already sealed. Classical electromagnetic energy is the wrong sign, and far too small. A hypothetical compact source is still a hypothesis.",
        more: "No source-to-metric coupling mechanism is demonstrated. An inverse Einstein calculation does not show that a source can be built.",
        experimentId: "metric-engineering-gap",
        sealed: null,
        access: "none",
        mode: "metric",
        metric: "alcubierre",
        domain: "H · quoted scales, not a new solve",
        state: "conceptual",
      },
      {
        id: "question",
        title: "The open question",
        kicker: "Where the exhibit stops",
        question: "What would it take to connect a real source to a transport geometry — and who would have to show that the connection exists?",
        visitor:
          "The observatory ends on that question. The orbs remain a hypothesis about fields. The geometry remains a separate prescription. The Bureau remains the place where a number can be tied to a run.",
        more: "An inverse Einstein calculation does not show that a source can be built. Warp geometries and wormhole geometries are different prescriptions, and neither is solved here.",
        experimentId: "metric-engineering-gap",
        sealed: null,
        access: "none",
        mode: "empty",
        domain: "H · the hard problem, still open",
        state: "conceptual",
      },
    ],
  },
];

export const WINGS = [
  { id: "continuum", title: "Parting the Continuum", status: "You are here", soon: false, blurb: "The flagship question: distributed sources around a vehicle. A hypothesis, walked one constraint at a time." },
  { id: "waters", title: "Parting the Waters", status: "Design only", soon: false, blurb: "Prescribed metric geometries. An independent room. No field on this site generates them." },
  { id: "captive-star", title: "The Captive Star", status: "Coming soon", soon: true, blurb: "A future reading room for compact-energy literature. No working fusion device is shown, and none is claimed." },
  { id: "schwinger", title: "The Schwinger Threshold", status: "Bureau", soon: false, blurb: "Strong-field quantum electrodynamics, as a constant-field readout on a snapshot. It lives in the Bureau. It is not a transport." },
  { id: "temporal", title: "The Temporal Crystal", status: "Conceptual", soon: false, blurb: "A separate wing for temporal organization. TRIAD’s imposed phases are not a time crystal." },
  { id: "hard-problem", title: "The Hard Problem of Wormholes", status: "Open", soon: false, blurb: "The realization problem: distinct warp and wormhole geometries, and the missing source. Comparison only." },
  { id: "wobbelwerk", title: "Das Wobbelwerk", status: "Coming soon", soon: true, blurb: "A future fictional exhibit about rotation, gyros, and control instability, with Dr. Ottom von Wobble. No historical apparatus is claimed." },
] as const;

export function chapterById(id: string | null): Chapter {
  return CHAPTERS.find((c) => c.id === id) ?? CHAPTERS[0];
}

export function sceneById(chapter: Chapter, id: string | null): Scene {
  return chapter.scenes.find((s) => s.id === id) ?? chapter.scenes[0];
}
