// CC-R2-C4 The Finite Region Bureau captures and browser timing. Needs a fresh dev server on 127.0.0.1:5179
// (npx vite --host 127.0.0.1 --port 5179) and a directory where require('playwright') resolves to the preinstalled
// Playwright.   node shot-r2c4.cjs <outdir>
// The engine is paused, reset and stepped 120 × (1/60) s (engine t = 2.000 s) before mode D solves.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = path.resolve(process.argv[2] || '.');
const URL = 'http://127.0.0.1:5179/misterylabs/observatory/triad';
const BUREAU = '/misterylabs/src/instruments/triad/sim/bureau.ts';
const STORE = '/misterylabs/src/instruments/triad/sim/store.ts';
const ENGINE = '/misterylabs/src/instruments/triad/sim/engine.ts';
async function open(b, opt) {
  const ctx = await b.newContext(opt);
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e)));
  pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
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
async function shoot(ctx, pg, sel, name, width = 820) {
  await pg.waitForTimeout(300);
  const card = pg.locator(sel).first();
  await card.scrollIntoViewIfNeeded();
  fs.writeFileSync(path.join(OUT, name + '.txt'), await card.innerText());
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
  await p2.setViewportSize({ width, height: 800 });
  await p2.goto(URL, { waitUntil: 'networkidle' });
  await p2.evaluate(([h, w]) => { document.body.innerHTML = `<div class="triad-root"><div id=clip class="bureau" style="padding:14px;max-width:${w - 40}px;background:#0b111a">` + h + '</div></div>'; }, [html, width]);
  await p2.waitForTimeout(400);
  await p2.locator('#clip').screenshot({ path: path.join(OUT, name + '.png') });
  await p2.close();
}
const sel = (pg, k, v) => pg.selectOption(`[data-fr="${k}"]`, String(v));
const fill = (pg, k, v) => pg.fill(`[data-fr="${k}"]`, String(v));
async function solve(pg, lines, label) {
  const t0 = Date.now();
  await pg.click('[data-fr="solve"]');
  await pg.waitForFunction(() => { const s = document.querySelector('[data-fr-status]'); return s && /Result for the current settings/.test(s.textContent || ''); }, null, { timeout: 240000 });
  const status = await pg.locator('[data-fr-status]').innerText();
  lines.push(`${label}: wall ${(Date.now() - t0)} ms; ${status}`);
}
(async () => {
  const exe = process.env.TRIAD_CHROME || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
  const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const { ctx, pg, errs, t } = await open(b, { viewport: { width: 1200, height: 1600 }, deviceScaleFactor: 2 });
  const lines = [`engine t after reset + 120 × 1/60 s steps: ${t.toFixed(4)} s`];
  lines.push(`default settings.finiteRegion = ${await pg.evaluate(async (B) => (await import(B)).useBureau.getState().settings.finiteRegion, BUREAU)}; .bureau-finite elements = ${await pg.locator('.bureau-finite').count()}`);
  const rafRate = () => pg.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res((n * 1000) / (performance.now() - t0)); }; requestAnimationFrame(f); }));
  lines.push(`page rAF rate, card OFF: ${(await rafRate()).toFixed(1)} Hz (headless swiftshader)`);
  await pg.click('[data-bureau="finite-region"]');
  await pg.waitForSelector('.bureau-finite');
  lines.push(`page rAF rate, card ON, idle: ${(await rafRate()).toFixed(1)} Hz`);
  // A
  await sel(pg, 'mode', 'mie');
  await solve(pg, lines, 'A analytical Mie (x = 1, ε = 2.25 − 0.1j)');
  await shoot(ctx, pg, '.bureau-finite', 'ui-r2c4-1-modeA-mie');
  // B (with responsiveness during the solve: 24 cells across)
  await sel(pg, 'mode', 'sphere-vs-mie');
  await sel(pg, 'n', 24);
  await pg.click('[data-fr="solve"]');
  lines.push(`page rAF rate DURING a 24-cell worker solve: ${(await rafRate()).toFixed(1)} Hz`);
  await pg.waitForFunction(() => /Result for the current settings/.test(document.querySelector('[data-fr-status]')?.textContent || ''), null, { timeout: 240000 });
  lines.push(`B 24 cells: ${await pg.locator('[data-fr-status]').innerText()}`);
  // cancellation + stale protection
  await sel(pg, 'n', 20);
  lines.push(`after a setting change: ${await pg.locator('[data-fr-status]').innerText()}`);
  await shoot(ctx, pg, '.bureau-finite', 'ui-r2c4-2-modeB-stale-marker');
  await pg.click('[data-fr="solve"]');
  await pg.waitForTimeout(400);
  await pg.click('[data-fr="cancel"]');
  lines.push(`cancel: ${await pg.locator('[data-fr-error]').innerText()} · status: ${await pg.locator('[data-fr-status]').innerText()}`);
  await sel(pg, 'n', 16);
  await solve(pg, lines, 'B numerical sphere vs Mie, 16 cells');
  await shoot(ctx, pg, '.bureau-finite', 'ui-r2c4-3-modeB-sphere-vs-mie');
  await sel(pg, 'color', 'phase');
  await shoot(ctx, pg, '.bureau-finite', 'ui-r2c4-4-modeB-phase-choir');
  // Living Continuum stage A on the QUALIFIED snapshot
  const th0 = Date.now();
  await pg.click('[data-fr="heat"]');
  await pg.waitForSelector('[data-fr-thermal-ledger]');
  lines.push(`Living Continuum stage A (48 CN steps, ${await pg.evaluate(() => document.querySelectorAll('[data-fr-3d]').length)} 3D view): ${Date.now() - th0} ms on the page thread`);
  await shoot(ctx, pg, '.bureau-finite', 'ui-r2c4-4b-living-continuum-stageA');
  // C
  await sel(pg, 'mode', 'shape');
  await sel(pg, 'shape', 'shell');
  await sel(pg, 'color', 'absorption');
  await solve(pg, lines, 'C hollow shell, 16 cells');
  await shoot(ctx, pg, '.bureau-finite', 'ui-r2c4-5-modeC-shell');
  // D refused, then reduced references and orderings
  await sel(pg, 'mode', 'triad');
  await sel(pg, 'freq', 100);
  await solve(pg, lines, 'D 100 MHz operating point');
  await shoot(ctx, pg, '.bureau-finite', 'ui-r2c4-6-modeD-100MHz-refused');
  await sel(pg, 'freq', 3);
  await fill(pg, 'epsre', 2);
  await fill(pg, 'epsim', 0.2);
  for (const o of ['reversed', 'in-phase', 'engine']) {
    await sel(pg, 'ordering', o);
    await solve(pg, lines, `D 3 MHz oblate ellipsoid, ordering ${o}`);
  }
  await sel(pg, 'color', 'magnitude');
  await shoot(ctx, pg, '.bureau-finite', 'ui-r2c4-7-modeD-3MHz-orderings');
  await sel(pg, 'color', 'carrier');
  await pg.waitForTimeout(700);
  await shoot(ctx, pg, '.bureau-finite', 'ui-r2c4-8-modeD-carrier-slow-motion');
  lines.push(`page rAF rate, carrier slow-motion running: ${(await rafRate()).toFixed(1)} Hz`);
  // experiment index
  await pg.locator('[data-experiment-index] summary').click();
  await shoot(ctx, pg, '[data-experiment-index]', 'ui-r2c4-10-experiment-index');
  lines.push(`experiment index stages: ${await pg.locator('[data-experiment-index] li[data-stage]').count()}; existing cards still reachable: ${['medium', 'immersed', 'boundary', 'finite-region'].map((k) => k).join(', ')} = ${await pg.locator('[data-bureau="medium"], [data-bureau="immersed"], [data-bureau="boundary"], [data-bureau="finite-region"]').count()} buttons`);
  await ctx.close();
  // mobile
  const m = await open(b, { ...devices['iPhone 13'] });
  await m.pg.click('[data-bureau="finite-region"]');
  await m.pg.waitForSelector('.bureau-finite');
  await m.pg.selectOption('[data-fr="mode"]', 'sphere-vs-mie');
  await solve(m.pg, lines, 'mobile B 16 cells');
  await m.pg.locator('.bureau-finite').first().scrollIntoViewIfNeeded();
  await m.pg.locator('.bureau-finite').first().screenshot({ path: path.join(OUT, 'ui-r2c4-9-mobile-iphone13.png') });
  lines.push(`mobile viewport ${JSON.stringify(m.pg.viewportSize())}; horizontal overflow in card: ${await m.pg.locator('.bureau-finite').first().evaluate((el) => el.scrollWidth > el.clientWidth + 1)}`);
  errs.push(...m.errs);
  lines.push(`page errors: ${errs.length ? errs.join(' | ') : 'none'}`);
  fs.writeFileSync(path.join(OUT, 'browser-check.txt'), lines.join('\n') + '\n');
  console.log(lines.join('\n'));
  await b.close();
})();
