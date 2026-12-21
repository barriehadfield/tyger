// Browser check for the built page, run by `check.py --browser` (or `node browser_check.mjs [page.html]`).
// Uses the installed Google Chrome. Exits 1 on any failure.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const file = process.argv[2] || path.join(import.meta.dirname, '..', '..', 'aikido', 'index.html');
const url = pathToFileURL(path.resolve(file)).href;
const fails = [];
const fail = (m) => fails.push(m);
const b = await chromium.launch({ channel: 'chrome' });
try {
  for (const w of [390, 1400]) {
    const pg = await b.newPage({ viewport: { width: w, height: 900 } });
    const errs = [];
    pg.on('pageerror', (e) => errs.push(e.message));
    pg.on('console', (m) => m.type() === 'error' && !/fonts\.g/.test(m.text()) && errs.push(m.text()));
    await pg.goto(url);
    if (errs.length) fail(`${w}px: console errors: ${errs.slice(0, 3).join(' | ')}`);
    const ov = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (ov > 1) fail(`${w}px: page scrolls sideways by ${ov}px`);
    if (await pg.evaluate(() => document.querySelectorAll('details.tnote[open]').length)) fail(`${w}px: technique notes start open`);
    await pg.close();
  }
  const pg = await b.newPage({ viewport: { width: 1400, height: 900 } });
  await pg.goto(url);
  // every nav link lands its target just under the top bar
  const [n, off] = await pg.evaluate(async () => {
    const out = [];
    for (const a of document.querySelectorAll('nav.side a')) {
      a.click(); await new Promise((r) => setTimeout(r, 20));
      const t = Math.round(document.getElementById(a.getAttribute('href').slice(1)).getBoundingClientRect().top);
      const atEnd = Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 2;
      if (!(t >= 50 && t <= 90) && !atEnd) out.push(`${a.textContent.slice(0, 30)} top=${t}`);
    }
    return [document.querySelectorAll('nav.side a').length, out];
  });
  if (off.length) fail(`nav links landing in the wrong place: ${off.slice(0, 5).join(', ')}`);
  // the Iwama / Kai switch hides the other style everywhere
  for (const v of ['iw', 'kai']) {
    await pg.click(`.seg button[data-v=${v}]`);
    const vis = await pg.evaluate((v) => [...document.querySelectorAll(v === 'iw' ? '.c-kai, .vid-kai' : '.c-iw, .vid-iw')].filter((e) => e.offsetParent !== null).length, v);
    if (vis) fail(`view ${v}: ${vis} other-style cells or videos still visible`);
  }
  await pg.click('.seg button[data-v=both]');
  // typing in search must not scroll the page, and common searches find something
  await pg.evaluate(() => window.scrollTo(0, 3000));
  const y0 = await pg.evaluate(() => scrollY);
  for (const q of ['ikkyo', 'footwork', 'Lewis', '6th kyu', 'bokken', 'hiji shime']) {
    await pg.fill('#q', q); await pg.waitForTimeout(80);
    const hits = await pg.$$eval('#dd li[data-i]', (l) => l.length);
    if (!hits) fail(`search "${q}" finds nothing`);
  }
  if ((await pg.evaluate(() => scrollY)) !== y0) fail('typing in search scrolled the page');
  console.log(`browser: 390px and 1400px loaded, ${n} nav links, view switch and search checked`);
} finally {
  await b.close();
}
for (const f of fails) console.log('FAIL ' + f);
process.exit(fails.length ? 1 : 0);
