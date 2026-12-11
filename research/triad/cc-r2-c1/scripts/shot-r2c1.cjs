// CC-R2-C1 The Immersed Field captures and browser timing. Needs a fresh dev server on 127.0.0.1:5179 and a
// directory where require('playwright') resolves to the preinstalled Playwright.
//   node shot-r2c1.cjs <outdir>
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = path.resolve(process.argv[2] || '.');
const URL = 'http://127.0.0.1:5179/misterylabs/observatory/triad';
const BUREAU = '/misterylabs/src/instruments/triad/sim/bureau.ts';
const STORE = '/misterylabs/src/instruments/triad/sim/store.ts';
async function open(b, opt) {
  const ctx = await b.newContext(opt);
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
  await pg.waitForTimeout(2500);
  await pg.locator('summary', { hasText: 'Field topology' }).first().click();
  await pg.waitForSelector('aside.bureau[data-bureau-status="ready"]', { timeout: 30000 }).catch(() => {});
  await pg.evaluate(async (S) => (await import(S)).useTriad.getState().patch({ running: false }), STORE);
  return { ctx, pg, errs };
}
const setB = (pg, s) => pg.evaluate(async ([B, s]) => { const m = await import(B); m.useBureau.getState().setSettings(s); m.useBureau.getState().recompute(); }, [BUREAU, s]);
const timeRecompute = (pg, n) => pg.evaluate(async ([B, n]) => { const m = await import(B); m.useBureau.getState().recompute(); const t = performance.now(); for (let i = 0; i < n; i++) m.useBureau.getState().recompute(); return (performance.now() - t) / n; }, [BUREAU, n]);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const { ctx, pg, errs } = await open(b, { viewport: { width: 1200, height: 1600 }, deviceScaleFactor: 2 });
  const lines = [];
  lines.push(`default settings.immersed = ${await pg.evaluate(async (B) => (await import(B)).useBureau.getState().settings.immersed, BUREAU)}; .bureau-immersed elements = ${await pg.locator('.bureau-immersed').count()}`);
  for (const k of [1, 2]) lines.push(`recompute, Immersed Field OFF, run ${k}: ${(await timeRecompute(pg, 10)).toFixed(2)} ms`);
  await setB(pg, { immersed: true, immersedMedium: 'drude-dry', immersedNe: null });
  for (const k of [1, 2]) lines.push(`recompute, Immersed Field ON (drude-dry), run ${k}: ${(await timeRecompute(pg, 10)).toFixed(2)} ms`);
  lines.push(`immersedView alone (last): ${(await pg.evaluate(async (B) => { const v = (await import(B)).useBureau.getState().immersed; return `${v.elapsedMs.toFixed(2)} ms, 2 × ${v.vac.n}² grid, cell ${v.cellM.toFixed(2)} m`; }, BUREAU))}`);
  const shoot = async (name) => {
    await pg.waitForTimeout(500);
    const card = pg.locator('.bureau-immersed');
    await card.scrollIntoViewIfNeeded();
    fs.writeFileSync(path.join(OUT, name + '.txt'), await card.innerText());
    // Element screenshots of the tall sidebar card pick up sticky page content: clone it into a clean page.
    // outerHTML drops canvas pixels and live <select>/<input> state, so both are copied into attributes first.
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
  };
  for (const [id, ne, name] of [['drude-dry', null, 'ui-r2c1-1-drude-dry-1e15'], ['drude-humid', null, 'ui-r2c1-2-drude-humid-1e15'], ['absorbing', null, 'ui-r2c1-3-absorbing'], ['lossless-dielectric', null, 'ui-r2c1-4-lossless-eps4'], ['dry-air', null, 'ui-r2c1-5-neutral-dry-air'], ['drude-dry', 1e13, 'ui-r2c1-6-drude-dry-1e13']]) {
    await setB(pg, { immersedMedium: id, immersedNe: ne });
    await shoot(name);
  }
  await setB(pg, { immersed: false });
  lines.push(`after toggling off: store.immersed = ${await pg.evaluate(async (B) => (await import(B)).useBureau.getState().immersed, BUREAU)}; .bureau-immersed elements = ${await pg.locator('.bureau-immersed').count()}`);
  lines.push(`desktop page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`);
  await ctx.close();
  const m = await open(b, { ...devices['iPhone 13'] });
  await setB(m.pg, { immersed: true, immersedMedium: 'drude-dry', immersedNe: null });
  await m.pg.waitForTimeout(1200);
  const card = m.pg.locator('.bureau-immersed');
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: path.join(OUT, 'ui-r2c1-7-mobile-iphone13.png') });
  const geo = await m.pg.evaluate(() => {
    const c = document.querySelector('.bureau-immersed');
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
