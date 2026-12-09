import { useEffect, useMemo, useRef, useState } from "react";
import type { Concept } from "./types";

type Node = { id: string; x: number; y: number; domain: string; concept: Concept };

function layout(concepts: Concept[]) {
  const domains = [...new Set(concepts.map((concept) => concept.domains[0]))].sort((a, b) =>
    a.localeCompare(b),
  );
  const grouped = new Map<string, Concept[]>();
  for (const concept of concepts) {
    const domain = concept.domains[0];
    const list = grouped.get(domain);
    if (list) list.push(concept);
    else grouped.set(domain, [concept]);
  }
  const nodes: Node[] = [];
  const labels: { domain: string; x: number; y: number }[] = [];
  const ring = 640;
  domains.forEach((domain, index) => {
    const angle = -Math.PI / 2 + (index / Math.max(domains.length, 1)) * Math.PI * 2;
    const cx = Math.cos(angle) * ring;
    const cy = Math.sin(angle) * ring;
    const items = grouped.get(domain) ?? [];
    const cols = Math.max(1, Math.ceil(Math.sqrt(items.length)));
    const rows = Math.ceil(items.length / cols);
    labels.push({ domain, x: cx, y: cy - ((rows - 1) / 2) * 26 - 36 });
    items.forEach((concept, k) => {
      nodes.push({
        id: concept.id,
        concept,
        domain,
        x: cx + ((k % cols) - (cols - 1) / 2) * 26,
        y: cy + (Math.floor(k / cols) - (rows - 1) / 2) * 26,
      });
    });
  });
  return { nodes, labels };
}

export function MindMap({
  concepts,
  selectedId,
  onSelect,
}: {
  concepts: Concept[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const { nodes, labels } = useMemo(() => layout(concepts), [concepts]);
  const [cam, setCam] = useState({ x: 0, y: 0, k: 1 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);

  const half = 820 / cam.k;
  const viewBox = `${cam.x - half} ${cam.y - half} ${half * 2} ${half * 2}`;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setCam((current) => ({
        ...current,
        k: Math.min(6, Math.max(0.45, current.k * (event.deltaY > 0 ? 0.9 : 1.1))),
      }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  function worldPerPixel() {
    const width = wrapRef.current?.clientWidth || 1;
    return (half * 2) / width;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="min-h-11 border border-[#3a342c] bg-[#1c1a16] px-3 text-[#e8e0d2]" onClick={() => setCam((c) => ({ ...c, k: Math.min(6, c.k * 1.25) }))}>
          Zoom in
        </button>
        <button type="button" className="min-h-11 border border-[#3a342c] bg-[#1c1a16] px-3 text-[#e8e0d2]" onClick={() => setCam((c) => ({ ...c, k: Math.max(0.45, c.k / 1.25) }))}>
          Zoom out
        </button>
        <button type="button" className="min-h-11 border border-[#3a342c] bg-[#1c1a16] px-3 text-[#e8e0d2]" onClick={() => setCam({ x: 0, y: 0, k: 1 })}>
          Reset zoom
        </button>
        <p className="text-sm text-[#9a9184]">
          Pinch, scroll, or drag. Clusters are editorial domains, not proven couplings. The list is the text alternative.
        </p>
      </div>
      <div
        ref={wrapRef}
        className="relative min-h-64 flex-1 overflow-hidden border border-[#3a342c] bg-[#12110e] touch-none"
        onPointerDown={(event) => {
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          drag.current = { x: event.clientX, y: event.clientY, cx: cam.x, cy: cam.y, moved: false };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          if (pointers.current.size >= 2) {
            const [a, b] = [...pointers.current.values()];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            const host = event.currentTarget as HTMLDivElement;
            const prev = Number(host.dataset.pinch || 0);
            host.dataset.pinch = String(dist);
            if (prev > 0) {
              const factor = dist / prev;
              setCam((current) => ({ ...current, k: Math.min(6, Math.max(0.45, current.k * factor)) }));
            }
            return;
          }
          if (!drag.current) return;
          const dx = event.clientX - drag.current.x;
          const dy = event.clientY - drag.current.y;
          if (Math.abs(dx) + Math.abs(dy) > 4) drag.current.moved = true;
          const scale = worldPerPixel();
          const cx = drag.current.cx - dx * scale;
          const cy = drag.current.cy - dy * scale;
          setCam((current) => ({ ...current, x: cx, y: cy }));
        }}
        onPointerUp={(event) => {
          pointers.current.delete(event.pointerId);
          if (pointers.current.size < 2) delete (event.currentTarget as HTMLDivElement).dataset.pinch;
          const moved = drag.current?.moved;
          drag.current = null;
          if (moved) return;
          const id = (event.target as SVGElement).dataset?.node;
          if (id) onSelect(id);
        }}
        onPointerCancel={() => {
          pointers.current.clear();
          drag.current = null;
        }}
      >
        <svg className="h-full w-full" viewBox={viewBox} role="img" aria-label="Semantic map grouped by editorial domain">
          {labels.map((label) => (
            <text key={label.domain} x={label.x} y={label.y} textAnchor="middle" fill="var(--color-brass)" fontSize={18}>
              {label.domain}
            </text>
          ))}
          {nodes.map((node) => {
            const selected = node.id === selectedId;
            const qualified = node.concept.qualification === "liminal_qualified" || node.concept.qualification === "scale_qualified";
            const ambiguous = node.concept.qualification === "ambiguous_held" || node.concept.review_status.includes("ambiguous");
            const showLabel = selected || cam.k > 2.2;
            return (
              <g key={node.id}>
                <circle
                  data-node={node.id}
                  cx={node.x}
                  cy={node.y}
                  r={selected ? 10 : qualified ? 7 : 4.5}
                  fill={selected ? "var(--color-brass)" : qualified ? "var(--color-micro)" : "var(--color-muted)"}
                  opacity={ambiguous ? 0.55 : 1}
                />
                {showLabel && (
                  <text x={node.x + 12} y={node.y + 4} fill="var(--color-fg)" fontSize={12}>
                    {node.concept.source_term}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
