/**
 * MisterY Labs layers. A visitor should be able to see which one they are in.
 * The attraction does not collapse these into a single claim.
 */

export const EPISTEMIC = {
  observation: {
    id: "observation",
    label: "Observation",
    summary: "Measured phenomena and empirical evidence.",
  },
  model: {
    id: "model",
    label: "Model",
    summary: "Explicit mathematical constructions.",
  },
  interpretation: {
    id: "interpretation",
    label: "Interpretation",
    summary: "What a measurement or a construction may suggest.",
  },
  speculation: {
    id: "speculation",
    label: "Speculation",
    summary: "Unverified hypotheses, fictional cosmology, and LARP.",
  },
} as const;

export type EpistemicId = keyof typeof EPISTEMIC;
