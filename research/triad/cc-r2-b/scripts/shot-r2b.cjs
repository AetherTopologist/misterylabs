// CC-R2-B UI captures and browser timing. Run with the dev server on 127.0.0.1:5179.
//   node research/triad/cc-r2-b/scripts/shot-r2a.cjs <outdir>
const { chromium, devices } = require('playwright');
const fs = require('fs');
const OUT = (process.argv[2] || '.') + '/';
const URL = (p) => `http://127.0.0.1:${p}/misterylabs/observatory/triad`;
async function open(b, ctxOpt) {
  const ctx = await b.newContext(ctxOpt);
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.goto(URL(5179), { waitUntil: 'networkidle', timeout: 90000 });
  await pg.waitForTimeout(2500);
  await pg.locator('summary', { hasText: 'Field topology' }).first().click();
  await pg.waitForSelector('aside.bureau[data-bureau-status="ready"]', { timeout: 30000 }).catch(() => {});
  return { pg, errs, ctx };
}
const BUREAU = '/misterylabs/src/instruments/triad/sim/bureau.ts';
const STORE = '/misterylabs/src/instruments/triad/sim/store.ts';
const still = (pg, patch) =>
  pg.evaluate(async ([S, patch]) => {
    const s = await import(S);
    s.useTriad.getState().patch({ running: false, ...patch });
  }, [STORE, patch]);
const setB = (pg, s) =>
  pg.evaluate(async ([B, s]) => {
    const m = await import(B);
    m.useBureau.getState().setSettings(s);
    m.useBureau.getState().recompute();
  }, [BUREAU, s]);
const timeRecompute = (pg, n) =>
  pg.evaluate(async ([B, n]) => {
    const m = await import(B);
    m.useBureau.getState().recompute();
    const t = performance.now();
    for (let i = 0; i < n; i++) m.useBureau.getState().recompute();
    return (performance.now() - t) / n;
  }, [BUREAU, n]);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const { pg, errs, ctx } = await open(b, { viewport: { width: 1200, height: 1400 }, deviceScaleFactor: 2 });
  const perf = [];
  // default: card absent, button off
  const def = await pg.evaluate(async (B) => (await import(B)).useBureau.getState().settings.medium, BUREAU);
  const cardCount = await pg.locator('.bureau-medium').count();
  perf.push(`default settings.medium = ${def}; .bureau-medium elements = ${cardCount}`);
  await still(pg, {});
  for (const k of [1, 2]) perf.push(`recompute, medium OFF, run ${k}: ${(await timeRecompute(pg, 20)).toFixed(2)} ms`);
  await setB(pg, { medium: true, mediumPreset: 'ionized-air-sl' });
  for (const k of [1, 2]) perf.push(`recompute, medium ON (ionized-air-sl), run ${k}: ${(await timeRecompute(pg, 20)).toFixed(2)} ms`);
  const gate = await pg.evaluate(async (B) => (await import(B)).useBureau.getState().medium.elapsedMs, BUREAU);
  perf.push(`Medium Gate evaluation alone (last): ${gate.toFixed(3)} ms`);
  await setB(pg, { medium: false });
  perf.push(`after toggling off: store.medium = ${await pg.evaluate(async (B) => (await import(B)).useBureau.getState().medium, BUREAU)}`);

  const shoot = async (name) => {
    await pg.evaluate(async (B) => (await import(B)).useBureau.getState().recompute(), BUREAU);
    await pg.waitForTimeout(600);
    const card = pg.locator('.bureau-medium');
    await card.evaluate((el) => el.querySelectorAll('details').forEach((d) => (d.open = true)));
    fs.writeFileSync(OUT + name + '.txt', await card.innerText());
    const html = await card.evaluate((el) => {
      // outerHTML does not carry live <select>/<input> state: copy it into attributes for the clone.
      el.querySelectorAll('select').forEach((sel) => sel.querySelectorAll('option').forEach((o) => (o.selected ? o.setAttribute('selected', '') : o.removeAttribute('selected'))));
      el.querySelectorAll('input').forEach((i) => i.setAttribute('value', i.value));
      return el.outerHTML;
    });
    const p2 = await ctx.newPage();
    await p2.setViewportSize({ width: 760, height: 600 });
    await p2.goto(URL(5179), { waitUntil: 'networkidle' });
    await p2.evaluate((h) => {
      document.body.innerHTML = '<div class="triad-root"><div id=clip class="bureau" style="padding:14px;max-width:720px;background:#0b111a">' + h + '</div></div>';
    }, html);
    await p2.waitForTimeout(300);
    await p2.locator('#clip').screenshot({ path: OUT + name + '.png' });
    await p2.close();
  };
  await setB(pg, { medium: true, mediumPreset: 'vacuum', mediumSample: 'ring', mediumNe: null });
  await shoot('ui-r2b-1-vacuum-ring');
  await setB(pg, { mediumPreset: 'dry-air-sl' });
  await shoot('ui-r2b-2-dry-air-sl-ring');
  await setB(pg, { mediumPreset: 'ionized-air-sl', mediumNe: 1e13 });
  await shoot('ui-r2b-3-ionized-air-1e13-adequate');
  await setB(pg, { mediumPreset: 'ionized-air-sl', mediumNe: null, mediumSample: 'outside' });
  await shoot('ui-r2b-4-ionized-air-1e15-requires');
  await setB(pg, { mediumPreset: 'ionosphere-like', mediumSample: 'ring' });
  await still(pg, { freqHz: 1e6 });
  await pg.waitForTimeout(800);
  await shoot('ui-r2b-5-ionosphere-1MHz');
  await still(pg, { freqHz: 1e8 });
  await setB(pg, { mediumPreset: 'collisionless-lab', mediumSample: 'ring', mediumNe: null });
  await shoot('ui-r2b-7-collisionless-lab-insufficient');
  console.log('desktop errors', errs.length, errs.slice(0, 3));
  await ctx.close();

  // mobile: real layout
  const m = await open(b, { ...devices['iPhone 13'] });
  await setB(m.pg, { medium: true, mediumPreset: 'ionized-air-sl', mediumSample: 'ring' });
  await m.pg.waitForTimeout(1200);
  const card = m.pg.locator('.bureau-medium');
  await card.evaluate((el) => el.querySelectorAll('details').forEach((d, i) => (d.open = i === 0 || i === 5)));
  await card.scrollIntoViewIfNeeded();
  await m.pg.waitForTimeout(400);
  await card.screenshot({ path: OUT + 'ui-r2b-6-mobile-iphone13.png' });
  const geo = await m.pg.evaluate(() => {
    const c = document.querySelector('.bureau-medium');
    const r = c.getBoundingClientRect();
    const over = [...c.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).length;
    return { vw: window.innerWidth, left: r.left, right: r.right, cardScroll: c.scrollWidth, cardClient: c.clientWidth, docScroll: document.documentElement.scrollWidth, overflowingDescendants: over };
  });
  const lines = [...perf, `mobile geometry ${JSON.stringify(geo)}`, `mobile errors ${m.errs.length}`];
  fs.writeFileSync(OUT + 'browser-check.txt', lines.join('\n') + '\n');
  console.log(lines.join('\n'));
  await b.close();
})();
