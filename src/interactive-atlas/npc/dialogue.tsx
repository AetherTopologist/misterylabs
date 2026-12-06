import type { NpcDef } from "./types";

export function DialoguePanel({
  npc,
  line,
  typing,
  hint,
  onAdvance,
}: {
  npc: NpcDef;
  line: string;
  typing: boolean;
  hint: string;
  onAdvance: () => void;
}) {
  return (
    <div className="npc-dock" role="dialog" aria-label={`${npc.name}, ${npc.title}`}>
      <button type="button" className="npc-portrait" onClick={onAdvance}>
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
        <button type="button" className="npc-body" onClick={onAdvance}>
          {line}
          {typing ? <i className="npc-caret" /> : null}
        </button>
        <p className="npc-foot">{hint}</p>
      </div>
    </div>
  );
}

export function TalkPrompt({ name, onOpen }: { name: string; onOpen: () => void }) {
  return (
    <button type="button" className="npc-prompt" onClick={onOpen}>
      Speak with {name}
    </button>
  );
}
