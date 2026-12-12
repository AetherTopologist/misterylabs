export type AtlasMilestones = {
  flatMoonDiscovered: boolean;
  distanceSurveyCompleted: boolean;
};

export type NpcMemory = {
  introCompleted: boolean;
  timesTalked: number;
};

export type AtlasSave = {
  version: 1;
  mute: boolean;
  milestones: AtlasMilestones;
  npcs: Record<string, NpcMemory>;
};

export type DialogueTopic = {
  id: string;
  label: string;
  lines: string[];
};

export type DialogueSequence = {
  id: string;
  when: (save: AtlasSave) => boolean;
  lines: string[];
};

export type RealityUnlock = {
  id: string;
  level: 3;
  implemented: false;
  note: string;
};

export type NpcDef = {
  id: string;
  name: string;
  title: string;
  radius: number;
  idlePortrait: string;
  talkAnimation: string;
  talkFallback: string;
  chatter: { baseHz: number; variance: number; gain: number };
  sequences: DialogueSequence[];
  realityUnlock: RealityUnlock;
  attribution: string;
  /** Optional questions. Linear NPCs omit them and dismiss at the last line. */
  topics?: DialogueTopic[];
  /** World billboard. Dialogue keeps idlePortrait when this is set. */
  billboard?: string;
  billboardAspect?: number;
  billboardHeight?: number;
};
