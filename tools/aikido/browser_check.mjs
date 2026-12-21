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
  await pg.close();
  const done = [`${n} nav links`, 'view switch', 'search'];
  done.push(await checkTicks(b), await checkChecklists(b), await checkDialog(b), await checkSync(b));
  console.log(`browser: 390px and 1400px loaded; checked ${done.join(', ')}`);
} finally {
  await b.close();
}

// A fresh browser profile with YouTube blocked (fast, offline, deterministic) and, optionally, a fake sync service.
async function fresh(b, w = 1400, sync = null) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 900, hasTouch: w < 900 });
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com/, (r) => r.abort());
  if (sync) await ctx.route(/aikido-sync\.tyger\.workers\.dev/, sync);
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => fail(`${w}px: page error: ${e.message}`));
  await pg.goto(url);
  return pg;
}

// "Happy with it" ticks are shared: a Steps item, the technique heading, the menu, grade rows, checklists and the tally.
async function checkTicks(b) {
  const pg = await fresh(b);
  const state = (k) => pg.evaluate((k) => ({
    happy: document.querySelector(`.happy input[data-techs="${k}"]`).checked,
    nav: document.querySelector(`nav.side a.tk[data-techs="${k}"]`).classList.contains('done'),
    rows: document.querySelectorAll(`td.tkrow.done[data-techs~="${k}"]`).length,
    lists: [...document.querySelectorAll(`ul.gchk input[data-techs="${k}"]`)].every((c) => c.checked),
    tally: document.querySelector('.tally').textContent }), k);
  await pg.locator('input[data-old="path-tai-no-henko-static"]').check();
  let s = await state('tai-no-henko');
  if (!(s.happy && s.nav && s.rows > 0 && s.lists && s.tally === '1 of 31')) fail(`ticks: Steps tick not mirrored ${JSON.stringify(s)}`);
  const multi = pg.locator('input[data-old^="path-i-can-do-the-iwama-ikkyo"]');
  await multi.check();
  for (const k of ['ikkyo', 'kote-gaeshi', 'shiho-nage']) if (!(await state(k)).happy) fail(`ticks: multi-technique item did not tick ${k}`);
  await pg.locator('.happy input[data-techs="ikkyo"]').uncheck();
  if (await multi.isChecked()) fail('ticks: multi-technique item still ticked after unticking one of its techniques');
  const key = await pg.$eval('ul.gchk input[data-key]', (c) => c.dataset.key);
  await pg.locator(`input[data-key="${key}"]`).check();
  await pg.reload();
  s = await state('tai-no-henko');
  if (!s.happy || !(await pg.locator(`input[data-key="${key}"]`).isChecked())) fail('ticks: not kept after reload');
  await pg.context().close();
  return 'ticks';
}

// Every grade row in the checklists has checkboxes; the "for reference" rows have none.
async function checkChecklists(b) {
  const pg = await fresh(b);
  const r = await pg.evaluate(() => {
    // the checklist tables are the ones headed Grade | Items
    const tables = [...document.querySelectorAll('table')].filter((t) => /^Grade\s*Items/.test(t.tHead?.textContent.trim() || ''));
    const body = tables.flatMap((t) => [...t.tBodies[0].rows]);
    return { boxes: document.querySelectorAll('ul.gchk input').length,
      bare: body.filter((tr) => !/reference/i.test(tr.cells[0].textContent) && !tr.querySelector('ul.gchk')).map((tr) => tr.cells[0].textContent),
      refBoxes: body.filter((tr) => /reference/i.test(tr.cells[0].textContent) && tr.querySelector('input')).length };
  });
  if (r.boxes < 90) fail(`checklists: only ${r.boxes} checkboxes`);
  if (r.bare.length) fail(`checklists: grade rows without checkboxes: ${r.bare.join(', ')}`);
  if (r.refBoxes) fail('checklists: a "for reference" row has checkboxes');
  await pg.context().close();
  return `${r.boxes} checklist boxes`;
}

// The video dialog: opens on a video link, lists the technique's videos by style, swaps videos, closes cleanly.
async function checkDialog(b) {
  for (const w of [1400, 390]) {
    const pg = await fresh(b, w);
    const st = () => pg.evaluate(() => ({ open: document.getElementById('vd').open,
      src: document.querySelector('.vd-player iframe')?.src || '', title: document.querySelector('.vd-title b')?.textContent,
      head: document.querySelector('.vd-lh')?.textContent, groups: document.querySelectorAll('.vd-g').length,
      on: document.querySelector('.vd-g button.on .vd-t')?.textContent,
      tabs: [...document.querySelectorAll('.vd-tabs button')].map((x) => x.textContent) }));
    const link = pg.locator('#tech-ukemi ~ .tw a.yt').first();
    const t = await link.textContent();
    // a plain click must open the dialog only, never a YouTube tab as well
    let tabs = 0; pg.context().on('page', () => tabs++);
    await link.scrollIntoViewIfNeeded(); await link.click(); await pg.waitForTimeout(300);
    if (tabs) fail(`dialog ${w}px: clicking a video also opened a YouTube tab`);
    let s = await st();
    if (!s.open) { fail(`dialog ${w}px: did not open`); await pg.context().close(); continue; }
    if (!/youtube-nocookie\.com\/embed\/[\w-]{11}\?.*controls=0.*enablejsapi=1|enablejsapi=1.*controls=0/.test(s.src)) fail(`dialog ${w}px: unexpected player src ${s.src}`);
    if (s.title !== t || s.on !== t) fail(`dialog ${w}px: title or highlighted item is not the clicked video`);
    if (!/^All videos for ukemi/.test(s.head || '') || s.groups !== 3) fail(`dialog ${w}px: list not grouped by style for the technique`);
    const other = pg.locator('.vd-g button:not(.on)').first();
    const before = s.src; await other.click(); s = await st();
    if (!s.open || s.src === before) fail(`dialog ${w}px: choosing another video did not swap the player`);
    if (w < 900) {
      const ov = await pg.evaluate(() => { const d = document.getElementById('vd'); return d.scrollWidth - d.clientWidth; });
      if (ov > 1) fail(`dialog ${w}px: scrolls sideways by ${ov}px`);
      const h = (await pg.locator('.vd-ctl').boundingBox()).height;
      if (h > 90) fail(`dialog ${w}px: control bar wraps (${Math.round(h)}px tall)`);
    } else {
      // video status: one button cycles unmarked → watched → favourite → not good → unmarked, shown on every listing
      const vid = (s.src.match(/embed\/([\w-]{11})/) || [])[1];
      const marks = () => pg.evaluate((id) => ({ btn: document.querySelector('.vd-mark').textContent,
        page: [...document.querySelectorAll(`.vid[data-u*="v=${id}"]`)].map((e) => e.dataset.vs || '-').join(''),
        list: document.querySelector('.vd-g button.on').dataset.vs || '-' }), vid);
      for (const want of ['w', 's', 'x', '-']) {
        await pg.click('.vd-mark'); const m = await marks();
        if (!m.page || [...m.page].some((c) => c !== want) || m.list !== want) fail(`dialog: video status ${want} not shown everywhere ${JSON.stringify(m)}`);
      }
      await pg.locator('.vd-info .happy input').check();
      if (!(await pg.locator('#techniques .happy input[data-techs="ukemi"]').isChecked())) fail('dialog: tick in the dialog not mirrored on the page');
    }
    // the player is removed by the dialog's close event, which the browser fires a moment after closing
    await pg.keyboard.press('Escape');
    const closed = await pg.waitForFunction(() => !document.getElementById('vd').open && !document.querySelector('.vd-player iframe'), null, { timeout: 2000 }).then(() => true, () => false);
    if (!closed) fail(`dialog ${w}px: Escape did not close it and stop the video`);
    if (w > 900) {
      // a video in a stage row gets a technique tab and a "This row" tab
      const row = pg.locator('#grades-stage-1-the-blending-turn a.yt').first();
      await row.scrollIntoViewIfNeeded(); await row.click(); s = await st();
      if (!(s.tabs.length >= 2 && s.tabs.includes('This row'))) fail(`dialog: stage-row video tabs ${JSON.stringify(s.tabs)}`);
      await pg.keyboard.press('Escape');
      // videos that can't be embedded are left to open on YouTube
      const ne = await pg.evaluate(() => { const id = (document.body.dataset.noembed || '').split(' ')[0];
        const a = id && document.querySelector(`a.yt[href*="${id}"]`); if (!a) return null;
        const ev = new MouseEvent('click', { bubbles: true, cancelable: true }); a.dispatchEvent(ev);
        return { prevented: ev.defaultPrevented, open: document.getElementById('vd').open }; });
      if (ne && (ne.prevented || ne.open)) fail('dialog: a no-embed video was opened in the dialog');
    }
    await pg.context().close();
  }
  return 'video dialog';
}

// Sign-in and sync between two browsers, against a fake sync service (never the live one).
async function checkSync(b) {
  const users = {}, sessions = {}, ticks = {};
  const fake = async (route) => {
    const req = route.request(), u = new URL(req.url());
    const send = (status, body) => route.fulfill({ status, contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS' },
      body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return send(204, {});
    const body = req.postData() ? JSON.parse(req.postData()) : {};
    if (u.pathname === '/login') {
      const name = String(body.name).trim().toLowerCase();
      let created = false;
      if (!users[name]) { users[name] = body.password; ticks[name] = {}; created = true; }
      else if (users[name] !== body.password) return send(401, { error: 'That name is taken, or the password is wrong.' });
      const token = Math.random().toString(16).slice(2).padEnd(64, '0').slice(0, 64);
      sessions[token] = name;
      return send(200, { token, name, created });
    }
    const name = sessions[(req.headers().authorization || '').replace('Bearer ', '')];
    if (!name) return send(401, { error: 'not signed in' });
    if (u.pathname === '/ticks') {
      for (const [k, v] of Object.entries(body.ticks || {})) if (!ticks[name][k] || v[1] > ticks[name][k][1]) ticks[name][k] = v;
      return send(200, { name, ticks: ticks[name] });
    }
    if (u.pathname === '/logout') { delete sessions[(req.headers().authorization || '').replace('Bearer ', '')]; return send(200, { ok: true }); }
    return send(404, {});
  };
  const signin = async (pg, n, pw) => {
    if (await pg.isHidden('#acctbox')) await pg.click('#acct');
    await pg.fill('#acctbox input[name=n]', n); await pg.fill('#acctbox input[name=p]', pw);
    await pg.click('#acctbox button[type=submit]');
    await pg.waitForFunction(() => !/Signing/.test(document.getElementById('acctmsg').textContent));
    await pg.waitForTimeout(300);
    const m = await pg.textContent('#acctmsg'); await pg.keyboard.press('Escape'); return m;
  };
  const happy = (pg, k) => pg.locator(`.happy input[data-techs="${k}"]`);
  const a = await fresh(b, 1400, fake), c = await fresh(b, 390, fake);
  await happy(a, 'sankyo').check();
  if (!/New account/.test(await signin(a, 'Tester', 'pass1'))) fail('sync: new account not created');
  if (!/^✓?\s*tester$|tester/.test(await a.textContent('#acct'))) fail('sync: button does not show the name');
  if (!/Signed in/.test(await signin(c, 'tester', 'pass1'))) fail('sync: second device could not sign in');
  if (!(await happy(c, 'sankyo').isChecked())) fail('sync: tick made before signing in did not reach the second device');
  await happy(c, 'sankyo').uncheck(); await happy(c, 'yonkyo').check(); await c.waitForTimeout(800);
  // a video status set on one device reaches the other
  const v = c.locator('#tech-ikkyo ~ .tw a.yt').first(); const vid = (await v.getAttribute('href')).match(/v=([\w-]{11})/)[1];
  await v.scrollIntoViewIfNeeded(); await v.click(); await c.click('.vd-mark'); await c.click('.vd-mark'); await c.keyboard.press('Escape');
  await c.waitForTimeout(800);
  await a.reload(); await a.waitForTimeout(600);
  if (await a.evaluate((id) => document.querySelector(`.vid[data-u*="v=${id}"]`).dataset.vs, vid) !== 's') fail('sync: video status did not reach the other device');
  if ((await happy(a, 'sankyo').isChecked()) || !(await happy(a, 'yonkyo').isChecked())) fail('sync: changes on the second device did not reach the first');
  const d = await fresh(b, 1400, fake);
  if (!/password is wrong/.test(await signin(d, 'tester', 'nope1'))) fail('sync: wrong password accepted');
  await a.click('#acct'); await a.click('#acctbox .signout');
  if ((await a.textContent('#acct')).trim() !== 'Sign in' || !(await happy(a, 'yonkyo').isChecked())) fail('sync: sign out should keep ticks and show Sign in');
  for (const p of [a, c, d]) await p.context().close();
  return 'sign-in and sync';
}
for (const f of fails) console.log('FAIL ' + f);
process.exit(fails.length ? 1 : 0);
