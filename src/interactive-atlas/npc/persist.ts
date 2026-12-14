import type { AtlasSave, NpcMemory } from "./types";

export const SAVE_KEY = "mistery-atlas-v1";

const EMPTY_NPC: NpcMemory = { introCompleted: false, timesTalked: 0 };

export function emptySave(): AtlasSave {
  return {
    version: 1,
    mute: false,
    milestones: { flatMoonDiscovered: false, distanceSurveyCompleted: false },
    npcs: {},
  };
}

function writeSave(save: AtlasSave) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  if (typeof window !== "undefined") window.dispatchEvent(new Event("mistery-atlas-save"));
}

export function loadSave(): AtlasSave {
  if (typeof localStorage === "undefined") return emptySave();
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return emptySave();
  try {
    const parsed = JSON.parse(raw) as Partial<AtlasSave>;
    if (parsed.version !== 1) return emptySave();
    return {
      version: 1,
      mute: Boolean(parsed.mute),
      milestones: {
        flatMoonDiscovered: Boolean(parsed.milestones?.flatMoonDiscovered),
        distanceSurveyCompleted: Boolean(parsed.milestones?.distanceSurveyCompleted),
      },
      npcs: parsed.npcs && typeof parsed.npcs === "object" ? parsed.npcs : {},
    };
  } catch {
    return emptySave();
  }
}

export function saveMute(mute: boolean) {
  const save = loadSave();
  const next = { ...save, mute };
  writeSave(next);
  return next;
}

export function npcMemory(save: AtlasSave, id: string): NpcMemory {
  return save.npcs[id] ?? EMPTY_NPC;
}

export function commitTalk(id: string) {
  const save = loadSave();
  const prev = npcMemory(save, id);
  const next: AtlasSave = {
    ...save,
    npcs: {
      ...save.npcs,
      [id]: { introCompleted: true, timesTalked: prev.timesTalked + 1 },
    },
  };
  writeSave(next);
  return next;
}

export function noteMilestone(id: "flat-moon" | "distance-survey"): AtlasSave {
  const save = loadSave();
  if (id === "flat-moon") {
    if (save.milestones.flatMoonDiscovered) return save;
    const next = { ...save, milestones: { ...save.milestones, flatMoonDiscovered: true } };
    writeSave(next);
    return next;
  }
  if (save.milestones.distanceSurveyCompleted) return save;
  const next = { ...save, milestones: { ...save.milestones, distanceSurveyCompleted: true } };
  writeSave(next);
  return next;
}
