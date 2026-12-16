import { useEffect, useRef, type RefObject } from "react";
import type { StageMode } from "./model";

function useDisplayClock(ref: RefObject<HTMLDivElement | null>, kind: "em" | "metric", frozen: boolean, together: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || frozen) {
      el.style.setProperty("--spin", "18deg");
      el.style.setProperty("--g0", "0.72");
      el.style.setProperty("--g1", together ? "0.72" : "0.48");
      el.style.setProperty("--g2", together ? "0.72" : "0.36");
      el.style.setProperty("--mx", "46%");
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      const t = (now - t0) / 1000;
      if (kind === "em") {
        el.style.setProperty("--spin", `${(t * 28) % 360}deg`);
        const glow = (phase: number) => (0.28 + 0.62 * (0.5 + 0.5 * Math.sin(t * 1.7 + phase))).toFixed(3);
        el.style.setProperty("--g0", glow(0));
        el.style.setProperty("--g1", glow(together ? 0 : 2.094));
        el.style.setProperty("--g2", glow(together ? 0 : 4.189));
      } else {
        el.style.setProperty("--mx", `${42 + 16 * Math.sin(t * 0.45)}%`);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [frozen, kind, together]);
}

function noteFor(mode: StageMode): string {
  switch (mode) {
    case "orbit":
      return "Diagram of orbital rotation. Not a trajectory.";
    case "carrier":
      return "Illustrative carrier phase. The devices are not moving.";
    case "relative":
      return "Relative phase, held apart. Places do not move.";
    case "transport":
      return "A named direction. Not a velocity and not a warp.";
    case "triangle":
      return "A tidy triangle of phases is a setting, not a measured null.";
    case "null":
      return "No |B| null is marked. This is not the Null A/B experiment.";
    default:
      return "Schematic formation. Not a flight and not a field solve.";
  }
}

export function CraftStage({ mode, frozen }: { mode: StageMode; frozen: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const together = mode === "carrier" || mode === "craft" || mode === "null" || mode === "transport";
  useDisplayClock(ref, "em", frozen || mode === "orbit" || mode === "transport" || mode === "null", together);
  const spin = mode === "orbit" && !frozen;
  return (
    <div className={`p1-stage ${frozen ? "is-frozen" : ""}`} ref={ref} data-p1-stage={mode}>
      <svg viewBox="0 0 360 250" role="img">
        <title>Schematic vehicle and three hypothetical sources. Not a reconstruction.</title>
        <path className="p1-craft" d="M168 126 L188 118 L250 126 L188 134 Z M188 122 L188 130 M160 126 L132 126" fill="none" stroke="#ebe6dc" strokeWidth="1.4" />
        <g className={spin ? "p1-orbit" : undefined}>
          {[0, 1, 2].map((i) => {
            const a = (-Math.PI / 2) + (i * 2 * Math.PI) / 3;
            const cx = 180 + Math.cos(a) * 78;
            const cy = 126 + Math.sin(a) * 62;
            return (
              <g key={i}>
                <circle className={`p1-orb p1-orb-${i}`} cx={cx} cy={cy} r="14" />
                {mode === "relative" || mode === "triangle" ? (
                  <text className="p1-orb-label" x={cx - 10} y={cy + 28}>
                    {i * 120}°
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>
        {mode === "transport" ? <path d="M250 126 H310 M300 118 L312 126 L300 134" fill="none" stroke="#d4b36a" strokeWidth="1.4" /> : null}
        {mode === "null" ? <text className="p1-orb-label" x="20" y="28">no null mark</text> : null}
      </svg>
      <p className="p1-stage-note">{noteFor(mode)}</p>
    </div>
  );
}

export function MetricStage({ kind, frozenEm }: { kind: "alcubierre" | "natario"; frozenEm: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useDisplayClock(ref, "metric", false, true);
  return (
    <div className="p1-metric-lab" ref={ref} data-p1-metric={kind}>
      <p className="p1-divider">Independent laboratory · this clock is not the electromagnetic phase{frozenEm ? " · the field scene is held" : ""}</p>
      <div className="p1-metric-frame" data-p1-stage="metric">
        <div className="p1-gridlines" />
        <div className={`p1-bubble ${kind}`}>{kind === "alcubierre" ? "Pinch sketch" : "Slide sketch"}</div>
      </div>
      <p className="p1-stage-note">Prescribed sketch. Not solved. Not produced by the sources.</p>
    </div>
  );
}

export function EmptyStage({ text }: { text: string }) {
  return (
    <div className="p1-stage is-empty" data-p1-stage="empty">
      <p>{text}</p>
    </div>
  );
}
