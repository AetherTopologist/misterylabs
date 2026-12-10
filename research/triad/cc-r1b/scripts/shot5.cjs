const { chromium, devices } = require('playwright');
const fs = require('fs');
const OUT = '/tmp/claude-0/s/464313787232/scratchpad/r1b/';
const URL = (p) => `http://127.0.0.1:${p}/misterylabs/observatory/triad`;
async function open(b, port, ctxOpt) {
  const ctx = await b.newContext(ctxOpt);
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(URL(port), { waitUntil: 'networkidle', timeout: 90000 });
  await pg.waitForTimeout(2500);
  await pg.locator('summary', { hasText: 'Field topology' }).first().click();
  await pg.waitForSelector('aside.bureau[data-bureau-status="ready"]', { timeout: 30000 }).catch(() => {});
  return { pg, errs, ctx };
}
const still = (pg, patch) => pg.evaluate(async (patch) => {
  const s = await import('/misterylabs/src/instruments/triad/sim/store.ts');
  s.useTriad.getState().patch({ running: false, speed: 0, orbitRate: 0, perturb: 0, ...patch });
}, patch);
const timeRecompute = (pg, n) => pg.evaluate(async (n) => {
  const m = await import('/misterylabs/src/instruments/triad/sim/bureau.ts');
  const st = m.useBureau.getState(); st.recompute();
  const t = performance.now(); for (let i = 0; i < n; i++) m.useBureau.getState().recompute(); return (performance.now() - t) / n;
}, n);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  // ---------- desktop captures (panel cloned into a blank page inside .triad-root) ----------
  const { pg, errs, ctx } = await open(b, 5179, { viewport: { width: 1200, height: 1400 }, deviceScaleFactor: 2 });
  const setB = (s) => pg.evaluate(async (s) => { const m = await import('/misterylabs/src/instruments/triad/sim/bureau.ts'); m.useBureau.getState().setSettings(s); m.useBureau.getState().recompute(); }, s);
  const shoot = async (name) => {
    await pg.evaluate(async () => { const m = await import('/misterylabs/src/instruments/triad/sim/bureau.ts'); m.useBureau.getState().recompute(); });
    await pg.waitForTimeout(700);
    const a = pg.locator('aside.bureau');
    fs.writeFileSync(OUT + name + '.txt', await a.innerText());
    const spectro = pg.locator('.bureau-spectro');
    const html = (await spectro.count()) ? await spectro.evaluate((el) => el.outerHTML) : await a.evaluate((el) => el.outerHTML);
    const p2 = await ctx.newPage(); await p2.setViewportSize({ width: 760, height: 600 });
    await p2.goto(URL(5179), { waitUntil: 'networkidle' });
    await p2.evaluate((h) => { document.body.innerHTML = '<div class="triad-root"><div id=clip class="bureau" style="padding:14px;max-width:720px;background:#0b111a">' + h + '</div></div>'; }, html);
    await p2.waitForTimeout(300); await p2.locator('#clip').screenshot({ path: OUT + name + '.png' }); await p2.close();
  };
  await still(pg, {}); await setB({ spectro: true }); await shoot('ui-r1b-1-default-aircraft');
  await setB({ spectroOrigin: 'centroid' }); await shoot('ui-r1b-2-default-centroid');
  await setB({ spectroOrigin: 'aircraft' });
  await still(pg, { orient: 'vertical', phasePreset: 'manual', phaseA: 0, phaseB: 0, phaseC: 0, freqHz: 1e6, frame: 'world', seatBendDeg: 0, activeCount: 3 });
  await pg.evaluate(async () => { const s = await import('/misterylabs/src/instruments/triad/sim/store.ts'); s.useTriad.getState().reset(); });
  await pg.waitForTimeout(1200); await shoot('ui-r1b-3-equal-phase-1MHz');
  await still(pg, { phasePreset: 'manual', phaseA: 0, phaseB: 120, phaseC: 240 }); await pg.waitForTimeout(1000); await shoot('ui-r1b-4-winding-1MHz');
  await still(pg, { freqHz: 1e8 }); await pg.waitForTimeout(1000); await shoot('ui-r1b-5-winding-100MHz');
  await setB({ nullVerifier: 'scaled' }); await still(pg, { phaseB: 0, phaseC: 0 }); await pg.waitForTimeout(1000); await shoot('ui-r1b-6-equal-100MHz-scaled-verifier');
  console.log('desktop errors', errs.length, errs.slice(0, 3));
  await ctx.close();
  // ---------- mobile: real layout, no cloning ----------
  const m = await open(b, 5179, { ...devices['iPhone 13'] });
  await m.pg.evaluate(async () => { const x = await import('/misterylabs/src/instruments/triad/sim/bureau.ts'); x.useBureau.getState().setSettings({ spectro: true }); x.useBureau.getState().recompute(); });
  await m.pg.waitForTimeout(1200);
  const sp = m.pg.locator('.bureau-spectro');
  await sp.scrollIntoViewIfNeeded();
  await m.pg.waitForTimeout(400);
  await sp.screenshot({ path: OUT + 'ui-r1b-7-mobile-iphone13.png' });
  const box = await sp.boundingBox();
  const overflow = await m.pg.evaluate(() => { const el = document.querySelector('.bureau-spectro'); return { scrollW: el.scrollWidth, clientW: el.clientWidth, vw: window.innerWidth }; });
  const btn = await m.pg.locator('[data-bureau="spectro"]').boundingBox();
  fs.writeFileSync(OUT + 'mobile-check.txt', JSON.stringify({ box, overflow, toggleButton: btn }, null, 1));
  console.log('mobile', JSON.stringify({ box, overflow, btn }), 'errors', m.errs.length, m.errs.slice(0, 3));
  await b.close();
})();
