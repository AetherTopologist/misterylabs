import { useEffect, useRef, useState } from "react";
import { useBureau, type ImmersedView } from "../sim/bureau";
import { DIV_MID, MASK_LOW, SEQ, cyclic, dim, diverging, ramp, type RGB, type Scale } from "./fieldColor";
import { IMMERSED_BANNER, IMMERSED_MEDIA, PHASE_FLOOR_REL, SOURCE_MODEL_TEXT, phaseQuality, type ImmersedMediumId, type SliceSet } from "../sim/immersedCompare";

/**
 * CC-R2-C1 The Immersed Field. Vacuum and homogeneous-medium fields of the SAME source fixture, side by side,
 * on synchronized scales. A comparison view only: no scene effect, no animation, no material motion.
 */

/** Shared log10 range over both solutions (1st to 99.5th percentile of valid, positive cells). */
function sharedLog(a: Float64Array, b: Float64Array, ia: Uint8Array, ib: Uint8Array): Scale {
  const v: number[] = [];
  for (let i = 0; i < a.length; i++) {
    if (!ia[i] && a[i] > 0) v.push(Math.log10(a[i]));
    if (!ib[i] && b[i] > 0) v.push(Math.log10(b[i]));
  }
  if (!v.length) return null;
  v.sort((x, y) => x - y);
  const lo = v[Math.floor(v.length * 0.01)];
  const hi = v[Math.min(v.length - 1, Math.floor(v.length * 0.995))];
  return hi > lo ? { lo, hi } : { lo: lo - 0.5, hi: hi + 0.5 };
}

type Paint = (k: number) => RGB | null;

function SliceCanvas({ n, paint, sources, span, arrows, label }: { n: number; paint: Paint; sources: { u: number; v: number }[]; span: number; arrows?: { s1: Float64Array; s2: Float64Array; invalid: Uint8Array }; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const px = 4;
    c.width = n * px;
    c.height = n * px;
    const g = c.getContext("2d");
    if (!g) return;
    const img = g.createImageData(n, n);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        const o = ((n - 1 - j) * n + i) * 4; // v (e2) upward
        const col = paint(k);
        if (!col) {
          img.data[o] = 70;
          img.data[o + 1] = 26;
          img.data[o + 2] = 34;
        } else {
          img.data[o] = col[0];
          img.data[o + 1] = col[1];
          img.data[o + 2] = col[2];
        }
        img.data[o + 3] = 255;
      }
    }
    const tmp = document.createElement("canvas");
    tmp.width = n;
    tmp.height = n;
    tmp.getContext("2d")!.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(tmp, 0, 0, n * px, n * px);
    const toPx = (u: number, v: number) => [((u / span + 0.5) * (n - 1) + 0.5) * px, ((0.5 - v / span) * (n - 1) + 0.5) * px];
    if (arrows) {
      g.strokeStyle = "rgba(255,255,255,0.85)";
      g.lineWidth = 1.2;
      const stride = Math.max(4, Math.round(n / 9));
      for (let j = stride >> 1; j < n; j += stride) {
        for (let i = stride >> 1; i < n; i += stride) {
          const k = j * n + i;
          if (arrows.invalid[k]) continue;
          const L = Math.hypot(arrows.s1[k], arrows.s2[k]);
          if (!(L > 0)) continue;
          const dx = (arrows.s1[k] / L) * stride * px * 0.38;
          const dy = (-arrows.s2[k] / L) * stride * px * 0.38;
          const x = (i + 0.5) * px;
          const y = (n - 1 - j + 0.5) * px;
          g.beginPath();
          g.moveTo(x - dx, y - dy);
          g.lineTo(x + dx, y + dy);
          const a = Math.atan2(dy, dx);
          g.lineTo(x + dx - 5 * Math.cos(a - 0.5), y + dy - 5 * Math.sin(a - 0.5));
          g.moveTo(x + dx, y + dy);
          g.lineTo(x + dx - 5 * Math.cos(a + 0.5), y + dy - 5 * Math.sin(a + 0.5));
          g.stroke();
        }
      }
    }
    g.strokeStyle = "#ffffff";
    g.fillStyle = "#000000";
    for (const s of sources) {
      const [x, y] = toPx(s.u, s.v);
      g.beginPath();
      g.arc(x, y, 4, 0, 2 * Math.PI);
      g.fill();
      g.stroke();
    }
  }, [n, paint, sources, span, arrows]);
  return <canvas ref={ref} className="immersed-canvas" role="img" aria-label={label} />;
}

const fmt = (x: number) => (Number.isFinite(x) ? x.toExponential(2) : "—");

function Legend({ kind, scale, unit }: { kind: "seq" | "div" | "cyc"; scale?: Scale; unit: string }) {
  const stops = Array.from({ length: 24 }, (_, i) => i / 23);
  const css = stops.map((t) => {
    const c = kind === "seq" ? ramp(SEQ, t) : kind === "div" ? diverging(2 * t - 1) : cyclic((2 * t - 1) * Math.PI);
    return `rgb(${c[0]},${c[1]},${c[2]}) ${(t * 100).toFixed(1)}%`;
  });
  const angle = /±180°/.test(unit);
  const left = kind === "seq" ? (scale ? `10^${scale.lo.toFixed(1)}` : "—") : kind === "div" ? (angle ? "−180°" : "−2 decades") : "−180°";
  const right = kind === "seq" ? (scale ? `10^${scale.hi.toFixed(1)}` : "—") : kind === "div" ? (angle ? "+180°" : "+2 decades") : "+180°";
  return (
    <div className="immersed-legend">
      <span>{left}</span>
      <span className="immersed-bar" style={{ background: `linear-gradient(90deg, ${css.join(",")})` }} />
      <span>{right}</span>
      <span className="immersed-unit">{unit}</span>
    </div>
  );
}

type Row = {
  key: string;
  title: string;
  unit: string;
  vac: Paint | "zero";
  med: Paint | "zero";
  diff: Paint | "zero";
  scale?: Scale;
  kind: "seq" | "cyc";
  diffKind: "div" | "cyc" | "seq";
  diffUnit: string;
  arrows?: boolean;
  undersampled?: string;
  note?: string;
};



function rows(view: ImmersedView): Row[] {
  const { vac, med } = view;
  const lossy = view.medium.epsR.im < 0;
  const logPaint = (s: SliceSet, field: Float64Array, sc: Scale): Paint => (k) => (s.invalid[k] ? null : sc && field[k] > 0 ? ramp(SEQ, (Math.log10(field[k]) - sc.lo) / (sc.hi - sc.lo)) : [12, 18, 40]);
  const ratio = (a: Float64Array, b: Float64Array): Paint => (k) => (vac.invalid[k] || med.invalid[k] ? null : a[k] > 0 && b[k] > 0 ? diverging(Math.log10(b[k] / a[k]) / 2) : DIV_MID);
  const eS = sharedLog(vac.eAbs, med.eAbs, vac.invalid, med.invalid);
  const hS = sharedLog(vac.hAbs, med.hAbs, vac.invalid, med.invalid);
  const sS = sharedLog(vac.sAbs, med.sAbs, vac.invalid, med.invalid);
  const pS = lossy ? sharedLog(med.pAbs, med.pAbs, med.invalid, med.invalid) : null;
  const qv = phaseQuality(vac);
  const qm = phaseQuality(med);
  const ph = (s: SliceSet, q: Uint8Array): Paint => (k) => (s.invalid[k] ? null : q[k] === 1 ? MASK_LOW : q[k] === 2 ? dim(cyclic(s.phase[k])) : cyclic(s.phase[k]));
  const share = (q: Uint8Array, c: number) => {
    let a = 0;
    let t = 0;
    for (let k = 0; k < q.length; k++) if (q[k] !== 3) { t++; if (q[k] === c) a++; }
    return t ? ((100 * a) / t).toFixed(1) : "0";
  };
  const phaseNote = `Phase masks: grey = |Ẽ·n̂| below ${PHASE_FLOOR_REL} × the local |Ẽ| (phase undefined there; attenuation alone is never masked): vacuum ${share(qv, 1)} %, medium ${share(qm, 1)} %. Dimmed = phase jumps more than 90° to a neighbouring cell (singularity or structure finer than the grid; Nyquist compliance does not exclude this): vacuum ${share(qv, 2)} %, medium ${share(qm, 2)} %. The difference panel is grey wherever either side is masked.`;
  const lam = Math.min(view.lambdaVacM, view.lambdaMedM);
  const under = view.cellM > lam / 2 ? `UNDER-SAMPLED: cell ${view.cellM.toFixed(2)} m > λ/2 = ${(lam / 2).toFixed(2)} m. Phase not drawn (it would alias).` : undefined;
  return [
    { key: "E", title: "|Ẽ| electric field magnitude (peak phasor)", unit: "V/m", vac: logPaint(vac, vac.eAbs, eS), med: logPaint(med, med.eAbs, eS), diff: ratio(vac.eAbs, med.eAbs), scale: eS, kind: "seq", diffKind: "div", diffUnit: "log10(|Ẽ_medium|/|Ẽ_vacuum|)" },
    { key: "H", title: "|H̃| magnetic field magnitude (peak phasor)", unit: "A/m", vac: logPaint(vac, vac.hAbs, hS), med: logPaint(med, med.hAbs, hS), diff: ratio(vac.hAbs, med.hAbs), scale: hS, kind: "seq", diffKind: "div", diffUnit: "log10(|H̃_medium|/|H̃_vacuum|)" },
    { key: "phase", title: "Phase arg(Ẽ·n̂), n̂ = orbit normal", unit: "rad (−π…π)", vac: ph(vac, qv), med: ph(med, qm), diff: (k) => (vac.invalid[k] || med.invalid[k] ? null : qv[k] !== 0 || qm[k] !== 0 ? MASK_LOW : diverging(Math.atan2(Math.sin(med.phase[k] - vac.phase[k]), Math.cos(med.phase[k] - vac.phase[k])) / Math.PI)), kind: "cyc", diffKind: "div", diffUnit: "phase(medium) − phase(vacuum), wrapped to ±180° (bar ends = ±180°)", undersampled: under, note: phaseNote },
    { key: "S", title: "Energy flux ⟨S⟩ = ½Re(Ẽ×H̃*): colour |⟨S⟩|, arrows = in-plane direction", unit: "W/m²", vac: logPaint(vac, vac.sAbs, sS), med: logPaint(med, med.sAbs, sS), diff: ratio(vac.sAbs, med.sAbs), scale: sS, kind: "seq", diffKind: "div", diffUnit: "log10(|⟨S⟩_medium|/|⟨S⟩_vacuum|)", arrows: true },
    { key: "pabs", title: "Dissipation p_abs = ½ωε0ε″|Ẽ|²", unit: "W/m³", vac: "zero", med: lossy ? logPaint(med, med.pAbs, pS) : "zero", diff: lossy ? logPaint(med, med.pAbs, pS) : "zero", scale: pS, kind: "seq", diffKind: "seq", diffUnit: "medium − vacuum = medium (vacuum dissipates nothing), W/m³" },
  ];
}

function setImm(partial: Parameters<ReturnType<typeof useBureau.getState>["setSettings"]>[0]) {
  const api = useBureau.getState();
  api.setSettings(partial);
  useBureau.getState().recompute();
}

function NeField({ value }: { value: number | null }) {
  const [text, setText] = useState(value === null ? "" : value.toExponential(2));
  useEffect(() => setText(value === null ? "" : value.toExponential(2)), [value]);
  const commit = () => {
    const t = text.trim();
    if (!t) return setImm({ immersedNe: null });
    const v = Number(t);
    if (Number.isFinite(v) && v >= 0) setImm({ immersedNe: v });
    else setText(value === null ? "" : value.toExponential(2));
  };
  return (
    <label className="medium-field">
      Prescribed n_e (m⁻³)
      <input data-bureau="immersed-ne" inputMode="decimal" placeholder="1.00e+15" value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} />
    </label>
  );
}

export function ImmersedCard({ view }: { view: ImmersedView | null }) {
  const settings = useBureau((s) => s.settings);
  const drude = settings.immersedMedium === "drude-dry" || settings.immersedMedium === "drude-humid";
  return (
    <div className="bureau-immersed" data-medium={settings.immersedMedium}>
      <p className="kicker">The Immersed Field · supporting electromagnetic–material experiment (CC-R2-C1)</p>
      <p className="immersed-banner" data-banner>
        {IMMERSED_BANNER.map((b) => (
          <span key={b}>{b}</span>
        ))}
      </p>
      <div className="medium-controls">
        <label className="medium-field">
          Homogeneous medium
          <select data-bureau="immersed-medium" value={settings.immersedMedium} onChange={(e) => setImm({ immersedMedium: e.target.value as ImmersedMediumId })}>
            {IMMERSED_MEDIA.filter((m) => m.id !== "vacuum").map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        {drude ? <NeField value={settings.immersedNe} /> : null}
      </div>
      <p className="bureau-note">{SOURCE_MODEL_TEXT["C-engine-vacuum-fixture"]}</p>
      {!view ? (
        <p className="bureau-note">Not computed yet.</p>
      ) : (
        <>
          <p className="bureau-note immersed-medium-line">
            <b>{view.medium.label}</b>: ε_r = {view.medium.epsR.re.toPrecision(6)} {view.medium.epsR.im < 0 ? "−" : "+"} {Math.abs(view.medium.epsR.im).toExponential(2)}j, μ_r = 1 (assumed), k = {view.wave.k.re.toFixed(4)} − {(-view.wave.k.im).toExponential(2)}j m⁻¹, η = {view.wave.eta.re.toFixed(1)} {view.wave.eta.im < 0 ? "−" : "+"} {Math.abs(view.wave.eta.im).toFixed(1)}j Ω, field e-fold {view.wave.alpha > 0 ? `${(1 / view.wave.alpha).toPrecision(3)} m` : "∞"}, intensity e-fold {view.wave.alpha > 0 ? `${(0.5 / view.wave.alpha).toPrecision(3)} m` : "∞"} ({view.wave.kind}). {view.medium.provenance}
          </p>
          <div className="immersed-grid">
            <span className="immersed-col">Vacuum</span>
            <span className="immersed-col">Homogeneous medium</span>
            <span className="immersed-col">Difference</span>
            {rows(view).map((r) => (
              <div className="immersed-row" key={r.key} data-row={r.key}>
                <p className="immersed-title">{r.title}</p>
                {(["vac", "med", "diff"] as const).map((which) => {
                  const p = r[which];
                  const set = which === "vac" ? view.vac : view.med;
                  if (r.undersampled && which !== "diff")
                    return (
                      <div className="immersed-zero" key={which} data-undersampled>
                        {r.undersampled}
                      </div>
                    );
                  return p === "zero" ? (
                    <div className="immersed-zero" key={which}>
                      0 everywhere (lossless)
                    </div>
                  ) : (
                    <SliceCanvas key={which} n={set.n} paint={p} sources={view.sources} span={view.span} arrows={r.arrows && which !== "diff" ? set : undefined} label={`${r.title}: ${which}`} />
                  );
                })}
                <Legend kind={r.kind} scale={r.scale} unit={`${r.unit} · shared by vacuum and medium`} />
                <Legend kind={r.diffKind} scale={r.diffKind === "seq" ? r.scale : undefined} unit={r.diffUnit} />
                {r.note && !r.undersampled ? <p className="immersed-rownote" data-phase-mask>{r.note}</p> : null}
              </div>
            ))}
          </div>
          <p className="bureau-note">
            Slice: orbit plane, {view.span.toFixed(0)} m square about the formation origin, {view.vac.n}² cells of {view.cellM.toFixed(2)} m (λ vacuum {view.lambdaVacM.toFixed(2)} m, λ medium {Number.isFinite(view.lambdaMedM) ? view.lambdaMedM.toFixed(2) : "∞"} m), e₁ to the right, e₂ up; black dots are the live sources; dark red cells are inside the 4 m exclusion radius (fields withheld). Arrows show the direction of the time-averaged electromagnetic energy flux ⟨S⟩, not moving air, not material displacement and not spacetime.
          </p>
          <p className="bureau-note">
            At the {view.point.label}: |Ẽ| {fmt(view.point.vac.eAbs)} → {fmt(view.point.med.eAbs)} V/m, |H̃| {fmt(view.point.vac.hAbs)} → {fmt(view.point.med.hAbs)} A/m, p_abs {fmt(view.point.med.pAbs)} W/m³. Snapshot: engine t = {view.simTime.toFixed(3)} s; the ring sample lies on the world-fixed e₁ axis while the sources spin, so these values depend on t. The medium fills all space, including around the sources: there is no bubble edge and no interface. Source impedance, mutual loading and the power the sources would deliver into this medium are not computed. {view.elapsedMs.toFixed(0)} ms.
          </p>
        </>
      )}
    </div>
  );
}
