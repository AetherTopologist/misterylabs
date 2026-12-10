const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2 });
  const errs=[]; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto('http://127.0.0.1:5179/misterylabs/observatory/triad', { waitUntil: 'networkidle', timeout: 60000 });
  await pg.waitForTimeout(3000);
  const sum = pg.locator('summary', { hasText: 'Field topology' });
  await sum.click(); await pg.waitForTimeout(2500);
  const aside = pg.locator('aside.bureau');
  await aside.waitFor();
  // wait for survey
  await pg.waitForSelector('aside.bureau[data-bureau-status="ready"]', { timeout: 20000 }).catch(()=>{});
  await aside.scrollIntoViewIfNeeded();
  await aside.screenshot({ path: 'ui-default.png' });
  // snowflake (equal geometry preset) then screenshot
  await pg.click('[data-bureau="snowflake"]'); await pg.waitForTimeout(4000);
  await aside.screenshot({ path: 'ui-snowflake.png' });
  const txt = await aside.innerText();
  require('fs').writeFileSync('ui-snowflake.txt', txt);
  console.log('errors', errs.length, errs.slice(0,3));
  await b.close();
})();
