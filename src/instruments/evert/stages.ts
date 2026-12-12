/** Future rooms. Defined so the seal has a direction. None of them are built in R0. */

export type EvertStage = {
  index: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  name: string;
  built: false;
  summary: string;
};

export const STAGES: EvertStage[] = [
  {
    index: 0,
    name: "The Chamber of the Lost Meter",
    built: false,
    summary:
      "Penrose poses physical scale, mass-dependent clocks and rulers, and causal structure. Losing a mass scale is not the same thing as losing space or time.",
  },
  {
    index: 1,
    name: "The Perfect Limb",
    built: false,
    summary: "A conventional celestial body, and a measurement of its optical silhouette. A limb is a silhouette, not a complete metric.",
  },
  {
    index: 2,
    name: "Thurston's Machine",
    built: false,
    summary:
      "An interactive, mathematically valid sphere eversion. Regular homotopy: self-intersection is allowed; tearing and singular tangent planes are not. R0 does not ship this demonstration.",
  },
  {
    index: 3,
    name: "The Forbidden Rotation",
    built: false,
    summary:
      "Orientation reversal by rotating through an extra Euclidean spatial dimension. That coordinate is not relativistic time. An immersion in three-space is not an embedding in four-space.",
  },
  {
    index: 4,
    name: "The Ligature",
    built: false,
    summary:
      "Compare complementary geometries that can share a boundary area while enclosing very different volumes. Inspiration includes regions of a three-sphere, areal radius versus proper radius, and Wheeler's bag-of-gold geometries. Comparison is not a planet.",
  },
  {
    index: 5,
    name: "The Vacuum Beneath the Vacuum",
    built: false,
    summary:
      "Ordinary vacuum language first: true and false vacua, metastability, symmetry breaking, mass generation. Only then the speculative question of whether a vacuum could select an effective metric. Metastability is not established by the existence of space.",
  },
  {
    index: 6,
    name: "GET INSIDe",
    built: false,
    summary:
      "A fictional descent through a celestial interior whose proper extent exceeds what the exterior boundary suggested. Fictional. Not a claim that any world is everted.",
  },
  {
    index: 7,
    name: "The Parent Horizon",
    built: false,
    summary:
      "Conformal cosmology, then a clearly labeled fictional recursive black-hole story. A planetary limb is not an event horizon. The CMB is not an established parent horizon.",
  },
  {
    index: 8,
    name: "The Recursive Exterior",
    built: false,
    summary: "Another celestial boundary inside the speculative interior. The question that remains: which side of reality are you observing?",
  },
];
