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

export const ATLAS_NPCS: NpcDef[] = [halpatine, pauli];

export function pickSequence(npc: NpcDef, save: AtlasSave) {
  return npc.sequences.find((seq) => seq.when(save)) ?? npc.sequences[npc.sequences.length - 1];
}
