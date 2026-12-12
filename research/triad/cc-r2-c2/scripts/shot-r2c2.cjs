// CC-R2-C2 The Boundary and Immersed Field captures, with browser timing. Needs a fresh dev server on 127.0.0.1:5179
// (npx vite --host 127.0.0.1 --port 5179) and a directory where require('playwright') resolves to the preinstalled
// Playwright.
//   node shot-r2c2.cjs <outdir>
// Reproducibility: the engine is paused, reset and stepped 120 × (1/60) s, so every Immersed capture is at engine
// t = 2.000 s (the CC-R2-C1 archive state). Every Boundary capture records its full BoundaryState in the card text.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = path.resolve(process.argv[2] || '.');
const URL = 'http://127.0.0.1:5179/misterylabs/observatory/triad';
const BUREAU = '/misterylabs/src/instruments/triad/sim/bureau.ts';
const STORE = '/misterylabs/src/instruments/triad/sim/store.ts';
const ENGINE = '/misterylabs/src/instruments/triad/sim/engine.ts';
const VIEW = '/misterylabs/src/instruments/triad/sim/boundaryView.ts';
async function open(b, opt) {
  const ctx = await b.newContext(opt);
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
  await pg.waitForTimeout(2500);
  await pg.locator('summary', { hasText: 'Field topology' }).first().click();
  await pg.waitForSelector('aside.bureau[data-bureau-status="ready"]', { timeout: 30000 }).catch(() => {});
  const t = await pg.evaluate(async ([S, E]) => {
    (await import(S)).useTriad.getState().patch({ running: false });
    const { engine } = await import(E);
    engine.reset();
    for (let i = 0; i < 120; i++) engine.step(1 / 60);
    return engine.now();
  }, [STORE, ENGINE]);
  return { ctx, pg, errs, t };
}
const setB = (pg, s) => pg.evaluate(async ([B, s]) => { const m = await import(B); m.useBureau.getState().setSettings(s); m.useBureau.getState().recompute(); }, [BUREAU, s]);
const setPreset = (pg, id) => pg.evaluate(async ([B, V, id]) => { const m = await import(B); const v = await import(V); m.useBureau.getState().setBoundary({ on: true, state: v.presetState(id) }); }, [BUREAU, VIEW, id]);
const timeRecompute = (pg, n) => pg.evaluate(async ([B, n]) => { const m = await import(B); m.useBureau.getState().recompute(); const t = performance.now(); for (let i = 0; i < n; i++) m.useBureau.getState().recompute(); return (performance.now() - t) / n; }, [BUREAU, n]);
async function shoot(ctx, pg, sel, name) {
  await pg.waitForTimeout(500);
  const card = pg.locator(sel).first();
  await card.scrollIntoViewIfNeeded();
  fs.writeFileSync(path.join(OUT, name + '.txt'), await card.innerText());
  // Clone into a clean page (element screenshots of the tall sidebar pick up sticky content). Canvas pixels and live
  // <select>/<input> state are copied into the clone first.
  const html = await card.evaluate((el) => {
    const c = el.cloneNode(true);
    const src = el.querySelectorAll('canvas');
    c.querySelectorAll('canvas').forEach((cv, i) => {
      const img = document.createElement('img');
      img.src = src[i].toDataURL('image/png');
      img.className = cv.className;
      img.style.imageRendering = 'pixelated';
      cv.replaceWith(img);
    });
    const ss = el.querySelectorAll('select');
    c.querySelectorAll('select').forEach((sel, i) => sel.querySelectorAll('option').forEach((o) => (o.value === ss[i].value ? o.setAttribute('selected', '') : o.removeAttribute('selected'))));
    const ii = el.querySelectorAll('input');
    c.querySelectorAll('input').forEach((inp, i) => inp.setAttribute('value', ii[i].value));
    return c.outerHTML;
  });
  const p2 = await ctx.newPage();
  await p2.setViewportSize({ width: 820, height: 800 });
  await p2.goto(URL, { waitUntil: 'networkidle' });
  await p2.evaluate((h) => { document.body.innerHTML = '<div class="triad-root"><div id=clip class="bureau" style="padding:14px;max-width:780px;background:#0b111a">' + h + '</div></div>'; }, html);
  await p2.waitForTimeout(400);
  await p2.locator('#clip').screenshot({ path: path.join(OUT, name + '.png') });
  await p2.close();
}
(async () => {
  // The repo pins its own Playwright; fall back to the preinstalled browser when that version's build is absent.
  const exe = process.env.TRIAD_CHROME || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
  const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const { ctx, pg, errs, t } = await open(b, { viewport: { width: 1200, height: 1600 }, deviceScaleFactor: 2 });
  const lines = [`engine t after reset + 120 × 1/60 s steps: ${t.toFixed(4)} s`];
  lines.push(`default settings.boundary = ${await pg.evaluate(async (B) => (await import(B)).useBureau.getState().settings.boundary, BUREAU)}; .bureau-boundary elements = ${await pg.locator('.bureau-boundary').count()}`);
  const rafRate = () => pg.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res((n * 1000) / (performance.now() - t0)); }; requestAnimationFrame(f); }));
  lines.push(`page rAF rate, Boundary OFF (baseline): ${(await rafRate()).toFixed(1)} Hz (headless swiftshader)`);
  for (const k of [1, 2]) lines.push(`recompute, Boundary OFF, run ${k}: ${(await timeRecompute(pg, 10)).toFixed(2)} ms`);
  await setPreset(pg, 'absorbing');
  for (const k of [1, 2]) lines.push(`recompute, Boundary ON, run ${k}: ${(await timeRecompute(pg, 10)).toFixed(2)} ms (the Boundary view is not part of recompute)`);
  const tb = await pg.evaluate(async ([B, V]) => { const m = await import(B); const v = await import(V); const out = []; for (const id of v.BOUNDARY_PRESETS.map((p) => p.id)) { const t0 = performance.now(); m.useBureau.getState().setBoundary({ state: v.presetState(id) }); out.push(`${id} ${(performance.now() - t0).toFixed(1)} ms (view ${m.useBureau.getState().boundary.elapsedMs.toFixed(1)} ms)`); } return out; }, [BUREAU, VIEW]);
  lines.push(`setBoundary per preset (150² grid + ledger, on change only): ${tb.join('; ')}`);
  lines.push(`page rAF rate, Boundary ON, cycle-average mode: ${(await rafRate()).toFixed(1)} Hz`);
  const presets = ['invisible', 'brewster', 'tir', 'resonant', 'absorbing', 'evanescent', 'drude-dry', 'drude-humid'];
  for (let i = 0; i < presets.length; i++) {
    await setPreset(pg, presets[i]);
    await shoot(ctx, pg, '.bureau-boundary', `ui-r2c2-${i + 1}-${presets[i]}`);
  }
  // animated phase-front mode, paused at ωt = 0 for a reproducible frame
  await setPreset(pg, 'resonant');
  await pg.locator('[data-bureau="boundary-mode"]').selectOption('animate');
  await pg.waitForTimeout(600);
  const fps = await rafRate();
  lines.push(`animated phase fronts: page rAF rate while playing ${fps.toFixed(1)} Hz (headless swiftshader)`);
  await pg.locator('[data-bureau="boundary-anim-play"]').click();
  await pg.waitForTimeout(300);
  await shoot(ctx, pg, '.bureau-boundary', 'ui-r2c2-9-resonant-phase-fronts-wt0');
  await pg.locator('[data-bureau="boundary-mode"]').selectOption('average');
  await pg.evaluate(async (B) => (await import(B)).useBureau.getState().setBoundary({ on: false }), BUREAU);
  lines.push(`after toggling off: store.boundary = ${await pg.evaluate(async (B) => (await import(B)).useBureau.getState().boundary, BUREAU)}; .bureau-boundary elements = ${await pg.locator('.bureau-boundary').count()}`);
  // Immersed card with the C1 reconciliation (phase masks, λ/5 grid) at engine t = 2.000 s
  await setB(pg, { immersed: true, immersedMedium: 'drude-dry', immersedNe: null });
  await shoot(ctx, pg, '.bureau-immersed:not(.bureau-boundary)', 'ui-r2c2-10-immersed-drude-dry-masked');
  await setB(pg, { immersedMedium: 'lossless-dielectric' });
  await shoot(ctx, pg, '.bureau-immersed:not(.bureau-boundary)', 'ui-r2c2-11-immersed-eps4-masked');
  for (const k of [1, 2]) lines.push(`recompute, Immersed ON (eps4, λ/5 grid), run ${k}: ${(await timeRecompute(pg, 5)).toFixed(2)} ms`);
  await setB(pg, { immersed: false });
  lines.push(`desktop page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`);
  await ctx.close();
  const m = await open(b, { ...devices['iPhone 13'] });
  await setPreset(m.pg, 'absorbing');
  await m.pg.waitForTimeout(1200);
  const card = m.pg.locator('.bureau-boundary');
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: path.join(OUT, 'ui-r2c2-12-mobile-iphone13.png') });
  const geo = await m.pg.evaluate(() => {
    const c = document.querySelector('.bureau-boundary');
    const r = c.getBoundingClientRect();
    const over = [...c.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).length;
    return { vw: window.innerWidth, left: r.left, right: r.right, cardScroll: c.scrollWidth, cardClient: c.clientWidth, docScroll: document.documentElement.scrollWidth, overflowingDescendants: over };
  });
  lines.push(`mobile geometry ${JSON.stringify(geo)}`);
  lines.push(`mobile page errors: ${m.errs.length}`);
  fs.writeFileSync(path.join(OUT, 'browser-check.txt'), lines.join('\n') + '\n');
  console.log(lines.join('\n'));
  await b.close();
})();
