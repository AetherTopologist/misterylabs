import type { DialogueTopic, NpcDef } from "./types";

export function DialoguePanel({
  npc,
  line,
  typing,
  hint,
  onAdvance,
  topics,
  onTopic,
  onLeave,
}: {
  npc: NpcDef;
  line: string;
  typing: boolean;
  hint: string;
  onAdvance: () => void;
  topics?: DialogueTopic[];
  onTopic?: (id: string) => void;
  onLeave?: () => void;
}) {
  const choosing = Boolean(topics?.length);
  return (
    <div className="npc-dock" role="dialog" aria-label={`${npc.name}, ${npc.title}`}>
      <button type="button" className={npc.id === "penrose" ? "npc-portrait npc-portrait-frame" : "npc-portrait"} onClick={choosing ? undefined : onAdvance}>
        <img
          src={typing ? npc.talkAnimation : npc.idlePortrait}
          alt=""
          onError={(event) => {
            const img = event.currentTarget;
            if (img.dataset.fallback === "idle") return;
            if (img.dataset.fallback === "gif") {
              img.dataset.fallback = "idle";
              img.src = npc.idlePortrait;
              return;
            }
            img.dataset.fallback = "gif";
            img.src = npc.talkFallback;
          }}
        />
      </button>
      <div className="npc-box">
        <p className="npc-name">
          {npc.name}
          <span>{npc.title}</span>
        </p>
        <p className="npc-attrib">{npc.attribution}</p>
        <button type="button" className="npc-body" onClick={choosing ? undefined : onAdvance}>
          {line}
          {typing ? <i className="npc-caret" /> : null}
        </button>
        {choosing ? (
          <div className="npc-topics">
            {topics?.map((topic) => (
              <button key={topic.id} type="button" onClick={() => onTopic?.(topic.id)}>
                {topic.label}
              </button>
            ))}
            <button type="button" onClick={onLeave}>
              Leave
            </button>
          </div>
        ) : null}
        <p className="npc-foot">{hint}</p>
      </div>
    </div>
  );
}

export function TalkPrompt({ name, label, onOpen }: { name: string; label?: string; onOpen: () => void }) {
  return (
    <button type="button" className="npc-prompt" onClick={onOpen}>
      {label ?? `Speak with ${name}`}
    </button>
  );
}
