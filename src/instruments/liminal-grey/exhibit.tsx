import "./liminal-grey.css";
import { useEffect, useRef, useState } from "react";
import type { CenotaphApi, InteractKind } from "./cenotaph";
import { GrimoirePanel } from "./grimoire-panel";

type Phase = "gate" | "walk" | "talk" | "book" | "plaque";

const FIRST_LINES = [
  "Welcome. You stand in The Liminal Grey.",
  "You wish to know what lies between the quantum and the cosmos? Open the book. But distinguish an unanswered question from an unanswered wish.",
  "These are not merely words. They are the disciplined boundaries between what is observed, what is modeled, what is inferred, and what is still unknown. Exclusion is not denial. It is the shape of rigor.",
];

const RETURN_LINES = ["The altar does not confer truth. It confers orientation."];

export function CenotaphApp({ exitHref }: { exitHref?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const apiRef = useRef<CenotaphApi | null>(null);
  const phaseRef = useRef<Phase>("gate");
  const [phase, setPhase] = useState<Phase>("gate");
  const [prompt, setPrompt] = useState<string | null>(null);
  const [metGuardian, setMetGuardian] = useState(false);
  const [lineIndex, setLineIndex] = useState(0);
  const [shown, setShown] = useState("");

  phaseRef.current = phase;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let dispose = () => {};
    let cancel = false;
    void import("@/game/cenotaph").then((mod) => {
      if (cancel || !canvasRef.current) return;
      const api = mod.mountCenotaph(canvasRef.current, {
        isPaused: () => phaseRef.current !== "walk",
        onPrompt: (next) => setPrompt(next),
        onInteract: (kind) => {
          if (phaseRef.current !== "walk") return;
          if (kind === "book") setPhase("book");
          else if (kind === "halpatine") setPhase("plaque");
          else {
            setLineIndex(0);
            setPhase("talk");
          }
        },
      });
      api.setPaused(phaseRef.current !== "walk");
      apiRef.current = api;
      dispose = () => api.dispose();
      if (new URLSearchParams(window.location.search).get("qa") === "1") {
        phaseRef.current = "walk";
        setPhase("walk");
        api.setPaused(false);
      }
    });
    return () => {
      cancel = true;
      dispose();
      apiRef.current = null;
    };
  }, []);

  useEffect(() => {
    apiRef.current?.setPaused(phase !== "walk");
    apiRef.current?.setBookOpen(phase === "book");
  }, [phase]);

  useEffect(() => {
    if (phase !== "talk") return;
    const full = (metGuardian ? RETURN_LINES : FIRST_LINES)[lineIndex] ?? "";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(full);
      return;
    }
    setShown("");
    let i = 0;
    const timer = window.setInterval(() => {
      i += 1;
      setShown(full.slice(0, i));
      if (i >= full.length) window.clearInterval(timer);
    }, 18);
    return () => window.clearInterval(timer);
  }, [phase, lineIndex, metGuardian]);

  function openKind(kind: InteractKind) {
    if (phaseRef.current !== "walk") return;
    if (kind === "book") setPhase("book");
    if (kind === "halpatine") setPhase("plaque");
    if (kind === "pauli") {
      setLineIndex(0);
      setPhase("talk");
    }
  }

  function advanceTalk() {
    const script = metGuardian ? RETURN_LINES : FIRST_LINES;
    const full = script[lineIndex] ?? "";
    if (shown.length < full.length) {
      setShown(full);
      return;
    }
    if (lineIndex < script.length - 1) {
      setLineIndex(lineIndex + 1);
      return;
    }
    setMetGuardian(true);
    setPhase("walk");
  }

  function enter() {
    phaseRef.current = "walk";
    setPhase("walk");
    apiRef.current?.setPaused(false);
  }

  return (
    <main className="liminal-grey fixed inset-0 overflow-hidden bg-[#12110e] text-[#e8e0d2]">
      <canvas ref={canvasRef} className="h-full w-full touch-none" aria-label="Cenotaph interior" />

      {phase === "walk" && (
        <div className="pointer-events-none absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 border border-[#c4a46a]" />
      )}

      <div className="pointer-events-none absolute top-0 right-0 left-0 flex items-start justify-between gap-3 p-3">
        <div>
          <p className="font-display text-lg text-[#c4a46a]">Cenotaph</p>
          <p className="max-w-sm text-xs text-[#9a9184]">
            Inside. The altar is right of the axis, the guardian stands at its left, and the floor seal is not a descent. Halpatine’s survey stays on the far wall.
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          {phase === "walk" && (
            <button
              type="button"
              className="pointer-events-auto min-h-11 border border-[#3a342c] bg-[#12110e]/80 px-3 text-sm text-[#e8e0d2]"
              onClick={() => apiRef.current?.requestPointerLock()}
            >
              Mouse look
            </button>
          )}
          {exitHref && (
            <a
              href={exitHref}
              className="pointer-events-auto min-h-11 border border-[#3a342c] bg-[#12110e]/80 px-3 text-sm text-[#e8e0d2]"
            >
              Observatory
            </a>
          )}
        </div>
      </div>

      {phase === "gate" && (
        <div className="absolute inset-x-0 bottom-0 p-4 md:inset-x-auto md:top-1/2 md:bottom-auto md:left-8 md:w-96 md:-translate-y-1/2">
          <div className="border border-[#3a342c] bg-[#12110e]/90 p-5">
            <p className="text-xs tracking-wide text-[#c4a46a]">MisterY Labs</p>
            <h1 className="font-display text-4xl leading-none text-[#e8e0d2]">The Grimoire of Enigmatic Mysteries</h1>
            <p className="mt-3 text-sm text-[#9a9184]">
              You are already inside the cenotaph. The book is a truncated inventory of cross-scale terms. It does not
              demonstrate antigravity, a wormhole, or a working tower.
            </p>
            <p className="mt-2 text-sm text-[#c4a46a]">The Liminal Grey. The E is the mark, not a second spelling.</p>
            <p className="mt-2 text-sm text-[#e8e0d2]">
              Walk with W A S D. A strafes left, D right. Drag to look. Stand before the book or the guardian and press E.
            </p>
            <button type="button" className="mt-4 min-h-11 bg-[#c4a46a] px-4 text-[#12110e]" onClick={enter}>
              Start — enter the nave
            </button>
          </div>
        </div>
      )}

      {phase === "walk" && prompt && (
        <div className="absolute inset-x-0 bottom-28 flex justify-center px-4 md:bottom-8">
          <button
            type="button"
            className="pointer-events-auto min-h-11 border border-[#c4a46a] bg-[#12110e]/85 px-4 text-[#c4a46a]"
            onClick={() => {
              if (prompt.startsWith("Open")) openKind("book");
              else if (prompt.startsWith("Speak")) openKind("pauli");
              else openKind("halpatine");
            }}
          >
            {prompt}
            <span className="ml-2 text-xs text-[#9a9184]">E</span>
          </button>
        </div>
      )}

      {phase === "walk" && (
        <Joystick
          onChange={(x, y) => apiRef.current?.setStick(x, y)}
        />
      )}

      {phase === "walk" && (
        <button
          type="button"
          className="absolute right-3 bottom-3 min-h-11 border border-[#3a342c] bg-[#12110e]/80 px-3 text-sm text-[#e8e0d2] md:hidden"
          onClick={() => setPhase("book")}
        >
          Open the book
        </button>
      )}

      {phase === "talk" && (
        <div className="absolute inset-x-0 bottom-0 p-4">
          <button type="button" className="w-full border border-[#3a342c] bg-[#12110e]/92 p-4 text-left" onClick={advanceTalk}>
            <div className="flex gap-4">
              <img
                src={`${import.meta.env.BASE_URL}babel/guardian.jpg`}
                alt="Fictional guardian. Not a historical portrait."
                className="h-24 w-24 shrink-0 object-cover"
              />
              <div className="min-w-0">
                <p className="text-xs text-[#8ea4b8]">Fictional guardian · not a historical simulation</p>
                <p className="mt-2 min-h-16 font-display text-2xl text-[#e8e0d2]">{shown}</p>
                <p className="mt-2 text-xs text-[#9a9184]">Tap to continue</p>
              </div>
            </div>
          </button>
        </div>
      )}

      {phase === "plaque" && (
        <div className="absolute inset-0 flex items-end justify-center p-4 md:items-center">
          <div className="w-full max-w-lg border border-[#3a342c] bg-[#12110e]/95 p-5">
            <p className="text-xs text-[#c4a46a]">Preserved attraction</p>
            <h2 className="font-display text-3xl text-[#e8e0d2]">Halpatine survey</h2>
            <p className="mt-2 text-sm text-[#9a9184]">
              This niche keeps the Flat Moon optical record. The grimoire does not replace it. The inverted tower under
              the altar is not open in this phase.
            </p>
            <button type="button" className="mt-4 min-h-11 border border-[#c4a46a] px-4 text-[#c4a46a]" onClick={() => setPhase("walk")}>
              Step back
            </button>
          </div>
        </div>
      )}

      {phase === "book" && <GrimoirePanel onClose={() => setPhase("walk")} />}
    </main>
  );
}

function Joystick({ onChange }: { onChange: (x: number, y: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useRef<number | null>(null);

  function update(clientX: number, clientY: number) {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const y = (clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const mag = Math.hypot(x, y);
    if (mag > 1) onChange(x / mag, -y / mag);
    else onChange(x, -y);
  }

  return (
    <div
      ref={ref}
      className="absolute bottom-4 left-4 h-32 w-32 rounded-full border border-[#3a342c] bg-[#12110e]/50 md:hidden"
      style={{ touchAction: "none" }}
      onPointerDown={(event) => {
        active.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        update(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        if (active.current !== event.pointerId) return;
        update(event.clientX, event.clientY);
      }}
      onPointerUp={(event) => {
        if (active.current !== event.pointerId) return;
        active.current = null;
        onChange(0, 0);
      }}
      onPointerCancel={() => {
        active.current = null;
        onChange(0, 0);
      }}
      role="slider"
      aria-label="Move"
      aria-valuemin={-1}
      aria-valuemax={1}
      aria-valuenow={0}
    />
  );
}
