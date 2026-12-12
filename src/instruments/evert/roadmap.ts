/** What R0 keeps, and what a later pass would have to earn. */

export type RoadmapItem = {
  id: string;
  when: "R0" | "later";
  title: string;
  note: string;
};

export const ROADMAP: RoadmapItem[] = [
  {
    id: "seed",
    when: "R0",
    title: "Architectural seed",
    note: "Jedi Penrose, the sealed Conformal Gate, this record, and the epistemic boundaries. No ride.",
  },
  {
    id: "eversion",
    when: "later",
    title: "A valid eversion, or nothing",
    note: "Stage 2 may ship only if the homotopy is actually an immersion. Decorative wireframes do not count.",
  },
  {
    id: "rotation",
    when: "later",
    title: "Euclidean fourth direction",
    note: "Stage 3 stays a spatial rotation. It must not be drawn as a time axis.",
  },
  {
    id: "toy",
    when: "later",
    title: "Conformal optical-degeneracy bench",
    note: "Extend the toy metric: curvature, clocks, massive particles, stress-energy, and energy conditions. Still not a planetary model until someone shows that it is.",
  },
  {
    id: "rays",
    when: "later",
    title: "xPRIMEray, by the door",
    note: "Optical-reach comparison stays a separate repository. Couple it by an explicit interface, not by editing that project from here.",
  },
  {
    id: "voice",
    when: "later",
    title: "Portrait motion",
    note: "Lip movement and a generated voice are out of R0. The present voice is a quiet square-wave blip, the same family as the other Atlas guardians, and it can be muted.",
  },
  {
    id: "threshold",
    when: "later",
    title: "Unsealing",
    note: "Stage 6 opens only after the seal's own standard is met: an instrument that can tell an extraordinary possibility from an extraordinary mistake.",
  },
];
