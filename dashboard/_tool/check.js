const puppeteer = require('puppeteer-core');

(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--window-size=1920,1080']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  page.on('requestfailed', r => errs.push('REQFAIL: ' + r.url()));

  await page.goto('http://127.0.0.1:8000/', { waitUntil: 'networkidle2', timeout: 40000 });
  await new Promise(r => setTimeout(r, 3000));

  console.log('after load, errors =', errs.length);
  errs.forEach(e => console.log('  ' + e));

  const has = await page.evaluate(() => typeof window.__dash);
  console.log('window.__dash =', has);

  const kpi = await page.evaluate(() => document.querySelectorAll('#kpiBox .cell').length);
  console.log('kpi cells =', kpi);

  if (has !== 'undefined') {
    for (let i = 0; i < 11; i++) {
      const err = await page.evaluate(k => { try { window.__dash.show(k); return ''; } catch (e) { return e.message; } }, i);
      await new Promise(r => setTimeout(r, 800));
      const c = await page.evaluate(k => {
        const sec = document.querySelectorAll('.screen')[k];
        const cs = [...sec.querySelectorAll('canvas')];
        return cs.map(x => x.width + 'x' + x.height);
      }, i);
      console.log('P' + i, 'canvas=' + c.length, c.join(' '), err ? ('ERR=' + err) : '');
    }
    await page.evaluate(() => window.__dash.show(10));
    await new Promise(r => setTimeout(r, 600));
    await page.evaluate(() => { const b = document.querySelector('#yearBtns a[data-y="2023"]'); if (b) b.click(); });
    await new Promise(r => setTimeout(r, 800));
    console.log('year tag =', await page.evaluate(() => document.getElementById('topYearTag').textContent));
  }

  console.log('total errors =', errs.length);
  errs.slice(0, 25).forEach(e => console.log('  ' + e));
  await browser.close();
})();
