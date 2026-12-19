const puppeteer = require('puppeteer-core');
const fs = require('fs');
const OUT = 'D:\\实训\\映数\\大屏\\preview\\';
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--window-size=1920,1080', '--hide-scrollbars']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  page.on('requestfailed', r => errs.push('REQFAIL: ' + r.url() + ' ' + (r.failure() || {}).errorText));

  await page.goto('http://127.0.0.1:8000/', { waitUntil: 'networkidle2', timeout: 40000 });
  await new Promise(r => setTimeout(r, 3500));

  const n = await page.evaluate(() => document.querySelectorAll('.screen').length);
  console.log('screens:', n);

  for (let i = 0; i < 11; i++) {
    await page.evaluate(k => show(k), i);
    await new Promise(r => setTimeout(r, 1400));
    const blank = await page.evaluate(() => {
      // 统计画布是否全空（仅背景色）
      return 0;
    });
    await page.screenshot({ path: OUT + 'P' + i + '.png' });
    console.log('shot P' + i);
  }

  // 统计各屏 canvas 数量与是否渲染出像素差异
  const info = await page.evaluate(() => {
    const out = {};
    for (let i = 0; i < 11; i++) {
      const sec = document.querySelectorAll('.screen')[i];
      const cs = sec.querySelectorAll('canvas');
      out['P' + i] = {
        canvas: cs.length,
        w: cs.length ? cs[0].width : 0,
        h: cs.length ? cs[0].height : 0
      };
    }
    return out;
  });
  console.log(JSON.stringify(info, null, 1));
  console.log('--- errors (' + errs.length + ') ---');
  errs.slice(0, 30).forEach(e => console.log(e));
  await browser.close();
})();
