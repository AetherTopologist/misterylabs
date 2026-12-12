import { useEffect, useMemo, useRef, useState } from "react";
import { useBureau } from "../sim/bureau";
import { BOUNDARY_PRESETS, phaseQualityGrid, presetState, type BoundaryPresetId, type BoundaryState, type BoundaryView } from "../sim/boundaryView";
import { MASK_LOW, SEQ, cyclic, dim, diverging, ramp, sharedLogMany, type RGB, type Scale } from "./fieldColor";

/**
 * CC-R2-C2 The Boundary. A prescribed plane wave meeting prescribed planar media: synchronized x–z panels,
 * an independent energy ledger and boundary-condition residuals. Supporting experiment; off by default.
 * Arrows are electromagnetic energy flux. Animated phase fronts are phase, not material motion.
 */

type Paint = (k: number) => RGB;

function Panel({ v, paint, label, arrows, overlay = true }: { v: BoundaryView; paint: Paint; label: string; arrows?: boolean; overlay?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const g = v.grid!;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    drawPanel(c, v, paint, !!arrows, overlay);
  }, [v, paint, arrows, overlay]);
  return (
    <figure className="boundary-panel">
      <canvas ref={ref} className="immersed-canvas" role="img" aria-label={label} data-n={g.nx} />
      <figcaption>{label}</figcaption>
    </figure>
  );
}

function drawPanel(c: HTMLCanvasElement, v: BoundaryView, paint: Paint, arrows: boolean, overlay: boolean) {
  const g = v.grid!;
  const n = g.nx;
  const px = 3;
  c.width = n * px;
  c.height = g.nz * px;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  const img = ctx.createImageData(n, g.nz);
  for (let j = 0; j < g.nz; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const o = k * 4; // z (into the material) drawn downward
      const col = paint(k);
      img.data[o] = col[0];
      img.data[o + 1] = col[1];
      img.data[o + 2] = col[2];
      img.data[o + 3] = 255;
    }
  const tmp = document.createElement("canvas");
  tmp.width = n;
  tmp.height = g.nz;
  tmp.getContext("2d")!.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, 0, 0, n * px, g.nz * px);
  const zPx = (z: number) => ((z - g.zMin) / (g.zMax - g.zMin)) * g.nz * px;
  if (overlay) {
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1;
    for (const z of v.interfaces) {
      ctx.beginPath();
      ctx.moveTo(0, zPx(z));
      ctx.lineTo(n * px, zPx(z));
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  if (arrows) {
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 1.2;
    const stride = Math.max(6, Math.round(n / 10));
    let smax = 0;
    for (let k = 0; k < g.sAbs.length; k++) smax = Math.max(smax, g.sAbs[k]);
    for (let j = stride >> 1; j < g.nz; j += stride)
      for (let i = stride >> 1; i < n; i += stride) {
        const k = j * n + i;
        const L = g.sAbs[k];
        // arrows below 1e-6 of the panel maximum are not drawn: their direction is not meaningful
        if (!(L > 1e-6 * smax)) continue;
        const dx = (g.sx[k] / L) * stride * px * 0.38;
        const dy = (g.sz[k] / L) * stride * px * 0.38;
        const x = (i + 0.5) * px;
        const y = (j + 0.5) * px;
        ctx.beginPath();
        ctx.moveTo(x - dx, y - dy);
        ctx.lineTo(x + dx, y + dy);
        const a = Math.atan2(dy, dx);
        ctx.lineTo(x + dx - 5 * Math.cos(a - 0.5), y + dy - 5 * Math.sin(a - 0.5));
        ctx.moveTo(x + dx, y + dy);
        ctx.lineTo(x + dx - 5 * Math.cos(a + 0.5), y + dy - 5 * Math.sin(a + 0.5));
        ctx.stroke();
      }
  }
}

function Legend({ kind, scale, unit }: { kind: "seq" | "div" | "cyc"; scale?: Scale; unit: string }) {
  const stops = Array.from({ length: 24 }, (_, i) => i / 23);
  const css = stops.map((t) => {
    const c = kind === "seq" ? ramp(SEQ, t) : kind === "div" ? diverging(2 * t - 1) : cyclic((2 * t - 1) * Math.PI);
    return `rgb(${c[0]},${c[1]},${c[2]}) ${(t * 100).toFixed(1)}%`;
  });
  const left = kind === "seq" ? (scale ? `${scale.clipped ? "≤ " : ""}10^${scale.lo.toFixed(1)}` : "—") : kind === "div" ? "−max" : "−180°";
  const right = kind === "seq" ? (scale ? `10^${scale.hi.toFixed(1)}` : "—") : kind === "div" ? "+max" : "+180°";
  return (
    <div className="immersed-legend boundary-legend">
      <span>{left}</span>
      <span className="immersed-bar" style={{ background: `linear-gradient(90deg, ${css.join(",")})` }} />
      <span>{right}</span>
      <span className="immersed-unit">{unit}</span>
    </div>
  );
}

const logPaint = (f: Float64Array, sc: Scale): Paint => (k) => (sc && f[k] > 0 ? ramp(SEQ, (Math.log10(f[k]) - sc.lo) / (sc.hi - sc.lo)) : [12, 18, 40]);
const fx = (x: number, p = 3) => (Number.isFinite(x) ? (Math.abs(x) < 1e-3 && x !== 0 ? x.toExponential(p - 1) : x.toFixed(p + 1)) : "—");
const fe = (x: number) => (Number.isFinite(x) ? x.toExponential(2) : "—");

function AnimatedFronts({ v, q }: { v: BoundaryView; q: Uint8Array }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState(0);
  const g = v.grid!;
  const tmax = useMemo(() => {
    let m = 0;
    for (let k = 0; k < g.tRe.length; k++) m = Math.max(m, Math.hypot(g.tRe[k], g.tIm[k]));
    return m || 1;
  }, [g]);
  const draw = (wt: number) => {
    const c = ref.current;
    if (!c) return;
    const cs = Math.cos(wt);
    const sn = Math.sin(wt);
    drawPanel(c, v, (k) => (q[k] === 1 ? MASK_LOW : diverging((g.tRe[k] * cs - g.tIm[k] * sn) / tmax)), false, true);
  };
  useEffect(() => {
    if (!playing) {
      draw(phase);
      return;
    }
    let raf = 0;
    const t0 = performance.now() - (phase / (2 * Math.PI)) * 2000;
    const tick = (t: number) => {
      const wt = (((t - t0) / 2000) % 1) * 2 * Math.PI; // one optical period per 2 s of display
      draw(wt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, v, q, tmax]);
  useEffect(() => {
    if (!playing) draw(phase);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  const comp = v.state.pol === "TE" ? "E_y" : "H_y";
  return (
    <div className="boundary-anim" data-boundary-anim={playing ? "playing" : "paused"}>
      <canvas ref={ref} className="immersed-canvas boundary-anim-canvas" role="img" aria-label="Animated phase fronts" />
      <div className="medium-controls">
        <button className="btn" data-bureau="boundary-anim-play" onClick={() => setPlaying(!playing)}>
          {playing ? "Pause" : "Play"}
        </button>
        {!playing ? (
          <label className="medium-field">
            ωt = {((phase * 180) / Math.PI).toFixed(0)}°
            <input type="range" min={0} max={360} step={5} value={(phase * 180) / Math.PI} data-bureau="boundary-anim-phase" onChange={(e) => setPhase((Number(e.target.value) * Math.PI) / 180)} />
          </label>
        ) : null}
      </div>
      <Legend kind="div" unit={`Re(${comp} e^{jωt}) / max|${comp}|. SLOW MOTION: one optical period per 2 s of display. These are moving PHASE FRONTS, not moving air, not material motion and not energy transport; grey = standing-wave node (phase undefined).`} />
    </div>
  );
}

function NumField({ label, value, onCommit, testId, step }: { label: string; value: number; onCommit: (v: number) => void; testId: string; step?: string }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(Number(value.toPrecision(6)))), [value]);
  const commit = () => {
    const v = Number(text);
    if (Number.isFinite(v)) onCommit(v);
    else setText(String(value));
  };
  return (
    <label className="medium-field">
      {label}
      <input data-bureau={testId} inputMode="decimal" step={step} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} />
    </label>
  );
}

export function BoundaryCard({ view }: { view: BoundaryView | null }) {
  const settings = useBureau((s) => s.settings);
  const setBoundary = useBureau((s) => s.setBoundary);
  const st = settings.boundaryState;
  const [mode, setMode] = useState<"average" | "animate">("average");
  const edit = (p: Partial<BoundaryState>) => setBoundary({ state: { ...st, ...p, preset: "custom" } });
  const preset = BOUNDARY_PRESETS.find((p) => p.id === st.preset);
  const g = view?.grid ?? null;
  const panels = useMemo(() => {
    if (!view || !g) return null;
    const eS = sharedLogMany([g.eInc, g.eRef, g.eTra, g.eTot], undefined, 3, 6);
    const hS = sharedLogMany([g.hTot], undefined, 3, 6);
    const sS = sharedLogMany([g.sAbs], undefined, 3, 6);
    const pS = sharedLogMany([g.pAbs], undefined, 3, 6);
    const q = phaseQualityGrid(g.tRe, g.tIm, g.nx, g.nz);
    const ph: Paint = (k) => (q[k] === 1 ? MASK_LOW : q[k] === 2 ? dim(cyclic(Math.atan2(g.tIm[k], g.tRe[k]))) : cyclic(Math.atan2(g.tIm[k], g.tRe[k])));
    const epsMax = Math.max(...view.regionEps.map((e) => Math.abs(e.re)), 1);
    const geo: Paint = (k) => {
      const e = view.regionEps[Math.min(view.regionEps.length - 1, g.region[k])];
      const base = diverging(e.re / epsMax);
      return e.im < 0 ? ([Math.min(255, base[0] + 40), base[1], Math.min(255, base[2] + 10)] as RGB) : base;
    };
    let low = 0;
    let unres = 0;
    for (const x of q) {
      if (x === 1) low++;
      else if (x === 2) unres++;
    }
    const lossy = view.regionEps.some((e) => e.im < 0);
    return { eS, hS, sS, pS, q, ph, geo, low: (100 * low) / q.length, unres: (100 * unres) / q.length, lossy };
  }, [view, g]);
  const comp = st.pol === "TE" ? "E_y" : "H_y";
  return (
    <div className="bureau-immersed bureau-boundary" data-boundary-preset={st.preset}>
      <p className="kicker">The Boundary · supporting electromagnetic–material experiment (CC-R2-C2)</p>
      <p className="immersed-banner" data-banner>
        {(view?.banner ?? []).map((b) => (
          <span key={b}>{b}</span>
        ))}
      </p>
      <div className="medium-controls">
        <label className="medium-field">
          Reference preset
          <select data-bureau="boundary-preset" value={st.preset} onChange={(e) => (e.target.value === "custom" ? null : setBoundary({ state: presetState(e.target.value as BoundaryPresetId) }))}>
            {BOUNDARY_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
            <option value="custom">Custom (edited)</option>
          </select>
        </label>
        <label className="medium-field">
          Polarization
          <select data-bureau="boundary-pol" value={st.pol} onChange={(e) => edit({ pol: e.target.value as "TE" | "TM" })}>
            <option value="TE">TE (s): E ⟂ plane of incidence</option>
            <option value="TM">TM (p): H ⟂ plane of incidence</option>
          </select>
        </label>
        <label className="medium-field">
          Angle θ = {st.thetaDeg.toFixed(2)}°
          <input type="range" min={0} max={89.5} step={0.25} value={st.thetaDeg} data-bureau="boundary-angle" onChange={(e) => edit({ thetaDeg: Number(e.target.value) })} />
        </label>
        <NumField label="Frequency (MHz)" value={st.freqHz / 1e6} testId="boundary-freq" onCommit={(v) => v > 0 && edit({ freqHz: v * 1e6 })} />
        <NumField label="Ambient ε (real)" value={st.ambientEps} testId="boundary-amb" onCommit={(v) => v > 0 && edit({ ambientEps: v, exitEps: st.geometry === "slab" && st.exitEps === st.ambientEps ? v : st.exitEps })} />
        <NumField label="Material ε′" value={st.epsRe} testId="boundary-epsre" onCommit={(v) => edit({ epsRe: v })} />
        <NumField label="Material loss ε″ ≥ 0" value={st.epsIm} testId="boundary-epsim" onCommit={(v) => edit({ epsIm: Math.abs(v) })} />
        <label className="medium-field">
          Geometry
          <select data-bureau="boundary-geom" value={st.geometry} onChange={(e) => edit({ geometry: e.target.value as "slab" | "half-space" })}>
            <option value="slab">Slab</option>
            <option value="half-space">Half-space</option>
          </select>
        </label>
        {st.geometry === "slab" ? <NumField label="Thickness d (m)" value={st.d} testId="boundary-d" onCommit={(v) => v >= 0 && edit({ d: v })} /> : null}
        <label className="medium-field">
          Display
          <select data-bureau="boundary-mode" value={mode} onChange={(e) => setMode(e.target.value as "average" | "animate")}>
            <option value="average">Cycle average (static)</option>
            <option value="animate">Phase fronts (animated)</option>
          </select>
        </label>
      </div>
      {preset ? <p className="bureau-note" data-preset-note>{preset.note}</p> : <p className="bureau-note">Custom state (edited from a preset).</p>}
      {!view ? (
        <p className="bureau-note">Not computed yet.</p>
      ) : !view.ok ? (
        <p className="bureau-note" data-refused>
          Refused: {view.refused}
        </p>
      ) : (
        <>
          <p className="bureau-note">
            ε_ambient = {st.ambientEps}, ε_material = {st.epsRe.toPrecision(6)} − {st.epsIm.toExponential(3)}j{st.geometry === "slab" ? `, d = ${st.d.toPrecision(4)} m, ε_exit = ${st.exitEps}` : " (half-space)"}; λ0 = {view.lambda0.toFixed(3)} m, λ_ambient = {view.lambdaAmbient.toFixed(3)} m. {view.provenance}
          </p>
          {panels && g ? (
            <>
              <div className="immersed-grid boundary-grid">
                <Panel v={view} paint={logPaint(g.eInc, panels.eS)} label="Incident |Ẽ| (ambient only)" />
                <Panel v={view} paint={logPaint(g.eRef, panels.eS)} label="Reflected |Ẽ| (ambient only)" />
                <Panel v={view} paint={logPaint(g.eTra, panels.eS)} label="Transmitted |Ẽ| (all fields below z = 0)" />
                <Legend kind="seq" scale={panels.eS} unit="V/m (peak phasor) · one log scale shared by incident, reflected, transmitted and total |Ẽ| (3 to 6 decades; ≤ marks a clipped floor, e.g. a reflection at rounding level)" />
                <Panel v={view} paint={logPaint(g.eTot, panels.eS)} label="Total |Ẽ|" />
                <Panel v={view} paint={logPaint(g.hTot, panels.hS)} label="Total |H̃| (own log scale)" />
                {mode === "average" ? <Panel v={view} paint={panels.ph} label={`Phase arg(${comp})`} /> : <AnimatedFronts v={view} q={panels.q} />}
                <Legend kind="seq" scale={panels.hS} unit="|H̃| A/m" />
                <Legend kind="cyc" unit={`arg(${comp}); grey = node (|${comp}| < 1e-3 of the local maximum): ${panels.low.toFixed(1)} %; dimmed = > 90° jump between cells: ${panels.unres.toFixed(1)} %`} />
                <Panel v={view} paint={logPaint(g.sAbs, panels.sS)} label="⟨S⟩ = ½Re(Ẽ×H̃*): colour |⟨S⟩|, arrows = direction of EM energy flux" arrows />
                {panels.lossy && panels.pS ? <Panel v={view} paint={logPaint(g.pAbs, panels.pS)} label="Dissipation p_abs = ½ωε0ε″|Ẽ|²" /> : <div className="immersed-zero">p_abs = 0 everywhere (lossless media)</div>}
                <Panel v={view} paint={panels.geo} label="Material geometry: Re ε (lossy regions tinted)" />
                <Legend kind="seq" scale={panels.sS} unit="|⟨S⟩| W/m²" />
                {panels.lossy && panels.pS ? <Legend kind="seq" scale={panels.pS} unit="p_abs W/m³" /> : null}
              </div>
              <p className="bureau-note">
                Slice: x (along the boundary) to the right, z (into the material) downward, {g.nx}² cells over {g.span.toFixed(2)} m ({(view.lambdaAmbient / (g.span / g.nx)).toFixed(1)} cells per ambient wavelength); dashed lines are the interfaces. The incident wave arrives from the top. Arrows are electromagnetic energy flux, not air flow, not material motion and not spacetime.
              </p>
            </>
          ) : null}
          {view.ledger ? (
            <div className="boundary-ledger" data-ledger>
              <p className="immersed-title">Energy ledger (fractions of the incident normal flux)</p>
              <table>
                <tbody>
                  <tr>
                    <td>Reflected R</td>
                    <td data-ledger-r>{fx(view.ledger.R, 6)}</td>
                  </tr>
                  <tr>
                    <td>Transmitted T (exits the last interface)</td>
                    <td data-ledger-t>{fx(view.ledger.T, 6)}</td>
                  </tr>
                  {view.ledger.layers.map((l, i) => (
                    <tr key={i}>
                      <td>Absorbed in layer {i + 1}: A by volumetric quadrature of p_abs (flux-difference check)</td>
                      <td>
                        {fx(l.A, 6)} ({fx(l.fluxDiff, 6)}; |Δ| {fe(Math.abs(l.residual))})
                      </td>
                    </tr>
                  ))}
                  {view.ledger.substrate ? (
                    <tr>
                      <td>Substrate: entering / absorbed within {view.ledger.substrate.probeDepth.toPrecision(3)} m / still crossing that depth</td>
                      <td>
                        {fx(view.ledger.substrate.entering, 6)} / {fx(view.ledger.substrate.absorbedToDepth, 6)} / {fe(view.ledger.substrate.remainingFlux)}
                      </td>
                    </tr>
                  ) : null}
                  <tr>
                    <td>Closure 1 − R − T − ΣA (A independent of R and T)</td>
                    <td data-ledger-closure>{fe(view.ledger.closure)}</td>
                  </tr>
                </tbody>
              </table>
              <p className="bureau-note">
                Power entering a layer is not the power absorbed there: what enters and is not absorbed leaves through the next interface (or is reflected back out). Absorption is integrated from the field, not taken as 1 − R − T.
              </p>
            </div>
          ) : null}
          {view.residuals.length ? (
            <div className="boundary-ledger" data-residuals>
              <p className="immersed-title">Boundary-condition residuals (relative, from independently assembled vector fields)</p>
              <table>
                <thead>
                  <tr>
                    <th>z (m)</th>
                    <th>ΔE_t</th>
                    <th>ΔH_t</th>
                    <th>ΔD_n</th>
                    <th>ΔB_n</th>
                  </tr>
                </thead>
                <tbody>
                  {view.residuals.map((r) => (
                    <tr key={r.z}>
                      <td>{r.z.toPrecision(4)}</td>
                      <td>{fe(r.eT)}</td>
                      <td>{fe(r.hT)}</td>
                      <td>{fe(r.dN)}</td>
                      <td>{fe(r.bN)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="bureau-note">No free surface charge or current is declared at dielectric interfaces; the residuals test continuity directly.</p>
            </div>
          ) : null}
          <p className="bureau-note boundary-state" data-boundary-state>
            Reproducible state: {JSON.stringify(st)} · n = {g?.nx ?? 0} · {view.elapsedMs.toFixed(0)} ms (computed on change, not per frame)
          </p>
        </>
      )}
    </div>
  );
}
