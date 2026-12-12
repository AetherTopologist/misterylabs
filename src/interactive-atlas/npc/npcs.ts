import type { AtlasSave, NpcDef } from "./types";

const base = import.meta.env.BASE_URL || "/";

export const halpatine: NpcDef = {
  id: "halpatine",
  name: "Emperor Halpatine",
  title: "Keeper of the Hidden Hemisphere",
  radius: 8,
  idlePortrait: `${base}npc/halpatine-idle.png`,
  talkAnimation: `${base}npc/halpatine-talk.webp`,
  talkFallback: `${base}npc/halpatine-talk.gif`,
  chatter: { baseHz: 210, variance: 0.55, gain: 0.035 },
  attribution: "Fictional parody inspired by the ZPE community. Not Hal Puthoff, and not his words or footage.",
  realityUnlock: {
    id: "optical-headset",
    level: 3,
    implemented: false,
    note: "Level III is an architecture hook. Nothing transitions.",
  },
  sequences: [
    {
      id: "survey",
      when: (save) => save.milestones.distanceSurveyCompleted,
      lines: [
        "Unlimited power!",
        "...within numerical tolerance, of course.",
        "Heh heh heh...",
        "Never mistake what an instrument allows you to see for proof of what nature actually does.",
      ],
    },
    {
      id: "discovered",
      when: (save) => save.milestones.flatMoonDiscovered,
      lines: [
        "Impressive. Most impressive.",
        "You need not travel to the other side. Perhaps the light can do the traveling for you.",
        "But can you reveal the hidden hemisphere without changing the apparent diameter?",
        "Now THAT is an interesting problem.",
      ],
    },
    {
      id: "return",
      when: (save) => Boolean(save.npcs.halpatine?.introCompleted),
      lines: [
        "Still looking at the front, are we?",
        "Some mysteries are hidden in plain sight. Others are hidden just around the corner.",
        "Perhaps you should speak with the guardian inside the cenotaph. He is considerably less impressed by conjecture than I am.",
      ],
    },
    {
      id: "intro",
      when: () => true,
      lines: [
        "Well, well... another curious observer.",
        "Tell me, young observer. How much of the Moon can you see without moving a single step?",
        "You have spent your entire life trusting your eyes. But have you ever questioned the path the light took to reach them?",
        "Heh heh heh...",
        "Perhaps the far side is not as far as you think.",
        "Walk around the cenotaph. I have something to show you.",
      ],
    },
  ],
};

const plate = `${base}babel/pauli-exclusioner.jpg`;

export const pauli: NpcDef = {
  id: "pauli",
  name: "Pauli the Exclusioner",
  title: "Fictional guardian of the sealed threshold",
  radius: 2.6,
  idlePortrait: plate,
  talkAnimation: plate,
  talkFallback: plate,
  billboard: `${base}npc/pauli-exclusioner.webp`,
  billboardAspect: 1130 / 720,
  billboardHeight: 2.35,
  chatter: { baseHz: 168, variance: 0.22, gain: 0.02 },
  attribution: "Fictional guardian. Not Wolfgang Pauli, and not his words.",
  realityUnlock: {
    id: "sealed-threshold",
    level: 3,
    implemented: false,
    note: "The floor ring is a seal. Nothing descends.",
  },
  sequences: [
    {
      id: "return",
      when: (save) => Boolean(save.npcs.pauli?.introCompleted),
      lines: ["Have you found another bridge, observer? Or merely another resemblance?"],
    },
    {
      id: "intro",
      when: () => true,
      lines: [
        "Welcome, observer.",
        "Halpatine has shown you what might be possible.",
        "Here, we concern ourselves with what can be distinguished.",
        "The unknown is not forbidden here. Only the indistinguishable masquerading as the distinct.",
        "Before you lies the Grimoire of Enigmatic Mysteries.",
        "Within it, the microcosm and macrocosm approach one another through the Liminal Grey.",
        "Not every resemblance is a relationship. Not every relationship is a mechanism.",
        "The tower beneath us remains sealed. Our work is not yet complete.",
      ],
    },
  ],
};

const penrosePlate = `${base}npc/jedi-penrose-portrait.webp`;

export const penrose: NpcDef = {
  id: "penrose",
  name: "Jedi Penrose",
  title: "Guardian of the Secrets of the Light Side",
  radius: 2.55,
  idlePortrait: penrosePlate,
  talkAnimation: penrosePlate,
  talkFallback: penrosePlate,
  chatter: { baseHz: 142, variance: 0.16, gain: 0.016 },
  attribution:
    "Fictional parody inspired by Roger Penrose’s scientific work. Not Roger Penrose, and not his words, views, or endorsement.",
  realityUnlock: {
    id: "conformal-gate",
    level: 3,
    implemented: false,
    note: "The Conformal Gate is a seal. Nothing opens.",
  },
  topics: [
    {
      id: "light",
      label: "The Light Side",
      lines: [
        "Light reveals the causal architecture of spacetime. It does not necessarily reveal every property of the metric responsible for that architecture.",
        "A silhouette is a measurement, not a complete description of reality.",
      ],
    },
    {
      id: "evert",
      label: "EVERT",
      lines: [
        "Our colleagues propose that what appears to be a planetary exterior might conceal a radically different interior geometry.",
        "The mathematical constructions are interesting. The physical hypothesis is unproven.",
        "I have therefore sealed the entrance until their instruments can distinguish an extraordinary possibility from an extraordinary mistake.",
      ],
    },
    {
      id: "vacuum",
      label: "The vacuum",
      lines: [
        "A vacuum is not necessarily nothing.",
        "But the existence of space does not establish that our vacuum occupies a metastable state.",
        "If our colleagues wish to connect vacuum structure with geometry, they must supply a mechanism.",
      ],
    },
    {
      id: "enter",
      label: "The entrance",
      lines: [
        "Not yet.",
        "The Department of Interior Exterior Affairs has encountered some difficulties determining which direction the entrance should face.",
      ],
    },
  ],
  sequences: [
    {
      id: "return",
      when: (save) => Boolean(save.npcs.penrose?.introCompleted),
      lines: [
        "The gate remains sealed.",
        "I am told the engineers are making progress.",
        "Curiously, they claim the construction site is getting larger on the inside.",
      ],
    },
    {
      id: "intro",
      when: () => true,
      lines: [
        "Ah. Another traveler attempting to determine which side of reality they inhabit.",
        "You have probably encountered our rather enthusiastic colleague, Emperor Halpatine.",
        "He appears to believe that every sufficiently mysterious phenomenon requires an additional dimension.",
        "Mathematics permits many extraordinary things. Nature is under no obligation to realize them.",
        "Nevertheless, there is a question that troubles even the most disciplined geometer.",
        "What remains of a universe when it loses its clocks, its rulers and its physical scale?",
      ],
    },
  ],
};

export const ATLAS_NPCS: NpcDef[] = [halpatine, pauli, penrose];

export function pickSequence(npc: NpcDef, save: AtlasSave) {
  return npc.sequences.find((seq) => seq.when(save)) ?? npc.sequences[npc.sequences.length - 1];
}
