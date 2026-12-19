import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { WalkerPose } from "../destinations";
import { SealPanel } from "../../instruments/evert/seal-panel";
import { createChatter } from "./chatter";
import { DialoguePanel, TalkPrompt } from "./dialogue";
import { ATLAS_NPCS, pickSequence } from "./npcs";
import { commitTalk, loadSave, npcMemory, saveMute } from "./persist";
import { CONFORMAL_GATE, NPC_PLACES, PAULI_ALTAR } from "./place";
import type { AtlasSave, NpcDef } from "./types";
import "./npc.css";
import "../../instruments/liminal-grey/liminal-grey.css";

const GrimoirePanel = lazy(() =>
  import("../../instruments/liminal-grey/grimoire-panel").then((mod) => ({ default: mod.GrimoirePanel })),
);

const TYPE_MS = 28;

function distTo(walker: WalkerPose, x: number, z: number) {
  return Math.hypot(walker.x - x, walker.z - z);
}

export function AtlasPresence({
  walker,
  walking,
  hold,
  onDepart,
}: {
  walker: WalkerPose | null;
  walking: boolean;
  hold: (held: boolean) => void;
  onDepart?: () => void;
}) {
  const [save, setSave] = useState<AtlasSave>(() => loadSave());
  const [talkId, setTalkId] = useState<string | null>(null);
  const [book, setBook] = useState(false);
  const [seal, setSeal] = useState(false);
  const [phase, setPhase] = useState<"lines" | "topics">("lines");
  const [topicId, setTopicId] = useState<string | null>(null);
  const [lineIndex, setLineIndex] = useState(0);
  const [shown, setShown] = useState("");
  const [typing, setTyping] = useState(false);
  const reduced = useRef(false);
  const chatters = useRef<Map<string, ReturnType<typeof createChatter>>>(new Map());
  const guard = useRef(0);

  const npc = ATLAS_NPCS.find((item) => item.id === talkId) ?? null;
  const sequence = npc ? pickSequence(npc, save) : null;
  const topic = npc?.topics?.find((item) => item.id === topicId) ?? null;
  const active = topic ?? sequence;

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const item of ATLAS_NPCS) {
      chatters.current.set(item.id, createChatter({ ...item.chatter, muted: () => loadSave().mute }));
    }
  }, []);

  useEffect(() => {
    hold(book || seal);
    return () => hold(false);
  }, [book, seal, hold]);

  useEffect(() => {
    const refresh = () => setSave(loadSave());
    window.addEventListener("atlas-milestone", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("atlas-milestone", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  function nearestNpc() {
    if (!walker) return null;
    let best: { npc: NpcDef; dist: number } | null = null;
    for (const item of ATLAS_NPCS) {
      const place = NPC_PLACES[item.id as keyof typeof NPC_PLACES];
      if (!place) continue;
      const dist = distTo(walker, place.x, place.z);
      if (dist <= item.radius && (!best || dist < best.dist)) best = { npc: item, dist };
    }
    return best;
  }

  const bookDist = walker ? distTo(walker, PAULI_ALTAR.x, PAULI_ALTAR.z) : Infinity;
  const gateDist = walker ? distTo(walker, CONFORMAL_GATE.x, CONFORMAL_GATE.z) : Infinity;
  const nearBook = walking && walker != null && bookDist <= PAULI_ALTAR.reach;
  const nearGate = walking && walker != null && gateDist <= CONFORMAL_GATE.reach;
  const nearest = walking ? nearestNpc() : null;
  const gateCloser = nearGate && (!nearest || gateDist <= nearest.dist) && (!nearBook || gateDist <= bookDist);

  useEffect(() => {
    if (!walking) {
      setTalkId(null);
      setBook(false);
      setSeal(false);
      return;
    }
    if (book || seal) return;
    if (talkId) {
      const current = ATLAS_NPCS.find((item) => item.id === talkId);
      const place = current ? NPC_PLACES[current.id as keyof typeof NPC_PLACES] : null;
      const dist = walker && place ? distTo(walker, place.x, place.z) : Infinity;
      if (!current || dist > current.radius * 1.7) setTalkId(null);
      return;
    }
    if (gateCloser) return;
    if (nearest && !npcMemory(save, nearest.npc.id).introCompleted) {
      setLineIndex(0);
      setPhase("lines");
      setTopicId(null);
      setTalkId(nearest.npc.id);
    }
  }, [walking, walker, talkId, book, seal, gateCloser, nearest, save]);

  useEffect(() => {
    if (seal && walker && gateDist > CONFORMAL_GATE.reach * 1.7) setSeal(false);
  }, [seal, walker, gateDist]);

  useEffect(() => {
    if (!npc || !active || book || seal || phase === "topics") return;
    const full = active.lines[lineIndex] ?? "";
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
      if (i % 2 === 0) chatters.current.get(npc.id)?.blip();
      if (i >= full.length) {
        setTyping(false);
        window.clearInterval(timer);
      }
    }, TYPE_MS);
    return () => window.clearInterval(timer);
  }, [npc, active, lineIndex, book, seal, phase]);

  function closeTalk() {
    setTalkId(null);
    setTopicId(null);
    setPhase("lines");
    setLineIndex(0);
  }

  function advance() {
    if (!npc || !active) return;
    const now = performance.now();
    if (now - guard.current < 40) return;
    guard.current = now;
    const full = active.lines[lineIndex] ?? "";
    if (typing && !reduced.current) {
      setShown(full);
      setTyping(false);
      return;
    }
    if (lineIndex < active.lines.length - 1) {
      setLineIndex((n) => n + 1);
      return;
    }
    if (topicId) {
      setTopicId(null);
      setPhase("topics");
      setLineIndex(0);
      return;
    }
    if (npc.topics && npc.topics.length > 0) {
      setSave(commitTalk(npc.id));
      setPhase("topics");
      setLineIndex(0);
      return;
    }
    setSave(commitTalk(npc.id));
    closeTalk();
  }

  function openTalk(id: string) {
    chatters.current.get(id)?.start();
    setLineIndex(0);
    setTopicId(null);
    setPhase("lines");
    setBook(false);
    setSeal(false);
    setTalkId(id);
  }

  function openBook() {
    setTalkId(null);
    setSeal(false);
    setBook(true);
  }

  function openSeal() {
    setTalkId(null);
    setBook(false);
    setSeal(true);
  }

  function ask(id: string) {
    chatters.current.get(npc?.id ?? "")?.start();
    setLineIndex(0);
    setTopicId(id);
    setPhase("lines");
  }

  useEffect(() => {
    if (!walking) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "KeyE" && event.code !== "Enter" && event.code !== "Space" && event.code !== "Escape") return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) return;
      if (book) {
        if (event.code === "Escape") {
          event.preventDefault();
          setBook(false);
        }
        return;
      }
      if (seal) {
        if (event.code === "Escape") {
          event.preventDefault();
          setSeal(false);
        }
        return;
      }
      const talking = talkId != null;
      const bookCloser = nearBook && (!nearest || bookDist <= nearest.dist) && !gateCloser;
      if (!talking && !nearBook && !nearGate && !nearest) return;
      if (event.code === "Escape") {
        if (talking) {
          event.preventDefault();
          closeTalk();
        }
        return;
      }
      if (talking && phase === "topics") return;
      event.preventDefault();
      event.stopPropagation();
      if (talking) advance();
      else if (gateCloser) openSeal();
      else if (bookCloser) openBook();
      else if (nearest) openTalk(nearest.npc.id);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  if (!walking || !walker) return null;
  if (book) {
    return (
      <div className="liminal-grey atlas-grimoire">
        <Suspense fallback={null}>
          <GrimoirePanel onClose={() => setBook(false)} />
        </Suspense>
      </div>
    );
  }
  if (seal) {
    return <SealPanel onClose={() => setSeal(false)} onDepart={onDepart} />;
  }

  const showMute = Boolean(npc || nearest);
  const choosing = phase === "topics" && Boolean(npc?.topics?.length);
  return (
    <>
      {showMute ? (
        <button
          type="button"
          className="npc-mute"
          aria-pressed={save.mute}
          onClick={() => {
            if (npc) chatters.current.get(npc.id)?.start();
            setSave(saveMute(!save.mute));
          }}
        >
          {save.mute ? "Sound off" : "Sound on"}
        </button>
      ) : null}
      {npc && active ? (
        <DialoguePanel
          npc={npc}
          line={shown}
          typing={typing && !choosing}
          hint={choosing ? "Ask, or leave" : lineIndex === active.lines.length - 1 && !typing ? "Dismiss" : "Continue"}
          topics={choosing ? npc.topics : undefined}
          onTopic={ask}
          onLeave={closeTalk}
          onAdvance={() => {
            chatters.current.get(npc.id)?.start();
            advance();
          }}
        />
      ) : gateCloser ? (
        <TalkPrompt label="Read the Conformal Gate" name="the Conformal Gate" onOpen={openSeal} />
      ) : nearest && (!nearBook || nearest.dist <= bookDist) ? (
        <TalkPrompt name={nearest.npc.name} onOpen={() => openTalk(nearest.npc.id)} />
      ) : nearBook ? (
        <TalkPrompt label="Open the grimoire" name="the grimoire" onOpen={openBook} />
      ) : null}
    </>
  );
}
