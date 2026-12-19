/** EVERT-R0 identity. The attraction is a sealed record, not a ride. */

export const EVERT = {
  slug: "evert",
  code: "EVERT-R0",
  name: "EVERT",
  title: "The Other Side of Everywhere",
  motto: "GET INSIDe.",
  inscription: "The boundary is measurable. The interior is negotiable.",
  status: "sealed",
  development: "coming-soon",
  department: "Department of Conformal Geometry and Causal Structure",
  monument: "The Conformal Gate",
  route: "/observatory/evert",
  ride: false,
  npcId: "penrose",
  npcName: "Jedi Penrose",
  npcTitle: "Guardian of the Secrets of the Light Side",
} as const;

export type EvertStatus = typeof EVERT.status;
