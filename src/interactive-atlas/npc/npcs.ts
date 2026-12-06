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

export const ATLAS_NPCS: NpcDef[] = [halpatine];

export function pickSequence(npc: NpcDef, save: AtlasSave) {
  return npc.sequences.find((seq) => seq.when(save)) ?? npc.sequences[npc.sequences.length - 1];
}
