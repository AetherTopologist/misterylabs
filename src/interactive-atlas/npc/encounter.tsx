import { useEffect, useRef, useState } from "react";
import type { WalkerPose } from "../destinations";
import { createChatter } from "./chatter";
import { DialoguePanel, TalkPrompt } from "./dialogue";
import { halpatine, pickSequence } from "./npcs";
import { commitTalk, loadSave, npcMemory, saveMute } from "./persist";
import { HALPATINE } from "./place";
import type { AtlasSave } from "./types";
import "./npc.css";

const TYPE_MS = 28;

export function HalpatineEncounter({ walker, walking }: { walker: WalkerPose | null; walking: boolean }) {
  const [save, setSave] = useState<AtlasSave>(() => loadSave());
  const [open, setOpen] = useState(false);
  const [lineIndex, setLineIndex] = useState(0);
  const [shown, setShown] = useState("");
  const [typing, setTyping] = useState(false);
  const reduced = useRef(false);
  const chatter = useRef<ReturnType<typeof createChatter> | null>(null);
  const guard = useRef(0);
  const sequence = pickSequence(halpatine, save);
  const memory = npcMemory(save, halpatine.id);
  const dist = walker ? Math.hypot(walker.x - HALPATINE.x, walker.z - HALPATINE.z) : Infinity;
  const near = walking && walker != null && dist <= halpatine.radius;

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    chatter.current = createChatter({ ...halpatine.chatter, muted: () => loadSave().mute });
  }, []);

  useEffect(() => {
    const refresh = () => setSave(loadSave());
    window.addEventListener("atlas-milestone", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("atlas-milestone", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  useEffect(() => {
    if (!walking || dist > halpatine.radius * 1.7) {
      setOpen(false);
      return;
    }
    if (near && !memory.introCompleted && !open) {
      setLineIndex(0);
      setOpen(true);
    }
  }, [walking, dist, near, memory.introCompleted, open]);

  useEffect(() => {
    if (!open) return;
    const full = sequence.lines[lineIndex] ?? "";
    if (reduced.current) {
      setShown(full);
      setTyping(false);
      return;
    }
    setShown("");
    setTyping(true);
    let i = 0;
    const timer = window.setInterval(() => {
      i += 1;
      setShown(full.slice(0, i));
      if (i % 2 === 0) chatter.current?.blip();
      if (i >= full.length) {
        setTyping(false);
        window.clearInterval(timer);
      }
    }, TYPE_MS);
    return () => window.clearInterval(timer);
  }, [open, lineIndex, sequence]);

  function advance() {
    const now = performance.now();
    if (now - guard.current < 40) return;
    guard.current = now;
    const full = sequence.lines[lineIndex] ?? "";
    if (typing && !reduced.current) {
      setShown(full);
      setTyping(false);
      return;
    }
    if (lineIndex < sequence.lines.length - 1) {
      setLineIndex((n) => n + 1);
      return;
    }
    setSave(commitTalk(halpatine.id));
    setOpen(false);
    setLineIndex(0);
  }

  useEffect(() => {
    if (!walking) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "KeyE" && event.code !== "Enter" && event.code !== "Space") return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (!open && !near) return;
      event.preventDefault();
      event.stopPropagation();
      chatter.current?.start();
      if (open) advance();
      else {
        setLineIndex(0);
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  if (!walking || !walker || (!near && !open)) return null;

  return (
    <>
      <button
        type="button"
        className="npc-mute"
        aria-pressed={save.mute}
        onClick={() => {
          chatter.current?.start();
          setSave(saveMute(!save.mute));
        }}
      >
        {save.mute ? "Sound off" : "Sound on"}
      </button>
      {open ? (
        <DialoguePanel
          npc={halpatine}
          line={shown}
          typing={typing}
          hint={lineIndex === sequence.lines.length - 1 && !typing ? "Dismiss" : "Continue"}
          onAdvance={() => {
            chatter.current?.start();
            advance();
          }}
        />
      ) : (
        <TalkPrompt
          name={halpatine.name}
          onOpen={() => {
            chatter.current?.start();
            setLineIndex(0);
            setOpen(true);
          }}
        />
      )}
    </>
  );
}
