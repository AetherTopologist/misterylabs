import type { EpistemicId } from "./epistemic";

export type FoundationClaim = {
  id: string;
  section: "A" | "B" | "C" | "D" | "E" | "F";
  sectionTitle: string;
  epistemic: EpistemicId;
  text: string;
};

export const FOUNDATIONS: FoundationClaim[] = [
  {
    id: "smale",
    section: "A",
    sectionTitle: "Sphere eversion",
    epistemic: "model",
    text: "Stephen Smale proved that a two-sphere immersed in three-dimensional Euclidean space can be turned inside out by a regular homotopy. The surface may pass through itself. It may not tear, and it may not develop a singular tangent plane.",
  },
  {
    id: "thurston",
    section: "A",
    sectionTitle: "Sphere eversion",
    epistemic: "model",
    text: "William Thurston's corrugation construction is one explicit route, presented in the Geometry Center film Outside In. Bernard Morin's halfway surfaces belong to the earlier history of explicit eversions. R0 draws neither of them. The rings on the Conformal Gate are decoration, not an immersion.",
  },
  {
    id: "immersion",
    section: "A",
    sectionTitle: "Sphere eversion",
    epistemic: "model",
    text: "An immersed two-sphere in three-space is not the same object as a sphere embedded in a higher-dimensional Euclidean space. A fourth Euclidean coordinate used to reverse orientation is a spatial direction. It is not relativistic time.",
  },
  {
    id: "photons",
    section: "B",
    sectionTitle: "The origin of physical scale",
    epistemic: "observation",
    text: "Photons carry energy. Massless does not mean nonexistent. The absence of rest mass does not establish the absence of spacetime.",
  },
  {
    id: "compton",
    section: "B",
    sectionTitle: "The origin of physical scale",
    epistemic: "model",
    text: "Rest energy and the Compton scale are related by E₀ = mc², ν_C = mc²/h, and λ_C = h/(mc). The Compton frequency is a characteristic quantum phase scale. It is not automatically a clock someone can read.",
  },
  {
    id: "scale-loss",
    section: "B",
    sectionTitle: "The origin of physical scale",
    epistemic: "interpretation",
    text: "Penrose's conformal reasoning asks what remains of geometry when mass-dependent clocks, rulers, and physical scale fall away. Losing those scales is not a literal claim that space or time has vanished.",
  },
  {
    id: "ccc",
    section: "B",
    sectionTitle: "The origin of physical scale",
    epistemic: "speculation",
    text: "Conformal Cyclic Cosmology is a speculative cosmological theory. This attraction does not treat it as established, and it does not attribute any line of Jedi Penrose's dialogue to Roger Penrose.",
  },
  {
    id: "conformal",
    section: "C",
    sectionTitle: "Conformal geometry",
    epistemic: "model",
    text: "A conformal rescaling is g̃_μν = Ω² g_μν with Ω smooth and positive. It preserves light-cone structure and unparameterized null geodesics. Proper distances, proper times, and spatial volumes may change.",
  },
  {
    id: "not-physical",
    section: "C",
    sectionTitle: "Conformal geometry",
    epistemic: "interpretation",
    text: "Conformal equivalence does not imply physical equivalence. Two metrics can share a causal skeleton and still disagree about clocks, rulers, and volume.",
  },
  {
    id: "vacuum-language",
    section: "D",
    sectionTitle: "Vacuum-selected metric geometry",
    epistemic: "model",
    text: "Quantum field theory has a vocabulary for vacua: true and false vacuum states, metastability, tunneling, symmetry breaking, and the generation of mass. Those are models of fields. They are not, by themselves, a map of a planet.",
  },
  {
    id: "vacuum-hypothesis",
    section: "D",
    sectionTitle: "Vacuum-selected metric geometry",
    epistemic: "speculation",
    text: "MisterY Labs working hypothesis, unverified: could different vacuum configurations select different effective geometries? The existence of space does not establish that our vacuum is metastable, and false-vacuum physics does not supply an established mechanism for planetary eversion.",
  },
  {
    id: "ligature",
    section: "E",
    sectionTitle: "The planetary ligature",
    epistemic: "speculation",
    text: "The EVERT hypothesis asks whether radically different interior geometries could share a similar exterior optical boundary. Mathematical inspiration includes complementary regions of a three-sphere, intrinsic versus extrinsic curvature, areal radius versus proper radial distance, Wheeler bag-of-gold geometries, conformal rescalings, and optical inverse problems. The hypothesis is not a result.",
  },
  {
    id: "limb",
    section: "E",
    sectionTitle: "The planetary ligature",
    epistemic: "interpretation",
    text: "A planetary limb is not an established event horizon. The cosmic microwave background is not an established parent black-hole boundary. Any story that welds those together is speculative fiction unless a separate argument earns the identification.",
  },
  {
    id: "ctc",
    section: "F",
    sectionTitle: "Local versus global structure",
    epistemic: "model",
    text: "Closed timelike curves are a separate mathematical example: a spacetime can be locally future-directed and still have an extraordinary global structure. Gödel's 1949 cosmological solution is the classical illustration. Sphere eversion does not produce them. Conformal rescaling does not produce them.",
  },
];

export const FOUNDATION_SECTIONS = ["A", "B", "C", "D", "E", "F"] as const;
