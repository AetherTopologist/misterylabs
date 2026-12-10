const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
 for (const port of [5180, 5179]) { const pg = await b.newPage(); const errs=[]; pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await pg.goto(`http://127.0.0.1:${port}/misterylabs/observatory/triad`, { waitUntil: 'networkidle', timeout: 90000 }).catch(e=>errs.push(String(e)));
  await pg.waitForTimeout(3000);
  console.log(port, (await pg.locator('summary').allInnerTexts()).slice(0,12), errs.slice(0,4)); await pg.close(); }
 await b.close(); })();
