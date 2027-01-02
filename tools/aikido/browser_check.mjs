// Browser check for the built page, run by `check.py --browser` (or `node browser_check.mjs [page.html]`).
// Uses the installed Google Chrome. Exits 1 on any failure.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import http from 'node:http';
import fs from 'node:fs';

const file = process.argv[2] || path.join(import.meta.dirname, '..', '..', 'aikido', 'index.html');
// the page is served over http, as on tyger.com, so it can fetch xref.html (the secondary sections at the end of
// About, loaded after the page: 05-xref.js); fileUrl is the same page opened as a file, where that fetch can't happen
const fileUrl = pathToFileURL(path.resolve(file)).href;
const dir = path.dirname(path.resolve(file));
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = path.join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(dir) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/${path.basename(file)}`;
const fails = [];
// YouTube is blocked in the checks; this stands in for its iframe API: a player that is always playing
const FAKE_YT = `window.YT={Player:function(f,o){var t0=Date.now(),me=this;me.getDuration=function(){return 120};me.getCurrentTime=function(){return (Date.now()-t0)/1000};me.getPlayerState=function(){return 1};me.getPlaybackRate=function(){return 1};me.isMuted=function(){return false};['mute','unMute','pauseVideo','playVideo','seekTo','setPlaybackRate','setOption'].forEach(function(k){me[k]=function(){}});var cc=false;me.loadModule=function(m){cc=true;(window.__yt=window.__yt||[]).push('load:'+m)};me.unloadModule=function(m){cc=false;(window.__yt=window.__yt||[]).push('unload:'+m)};me.getOptions=function(){return ['captions']};me.getOption=function(m,k){return k==='tracklist'?(cc?[{languageCode:'en'}]:[]):null};setTimeout(function(){o.events&&o.events.onReady&&o.events.onReady();o.events&&o.events.onApiChange&&o.events.onApiChange()},0)}};if(window.onYouTubeIframeAPIReady)window.onYouTubeIframeAPIReady();`;
const fakeYT = (ctx) => ctx.route(/youtube\.com\/iframe_api/, (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE_YT }));
const fail = (m) => fails.push(m);
const b = await chromium.launch({ channel: 'chrome' });
// every goto and reload also waits for the secondary sections to arrive, so the checks find them in the page
{
  const P = Object.getPrototypeOf(await b.newPage());
  const xrefIn = (pg) => pg.waitForFunction(() => !document.querySelector('.xref[data-src]') || location.protocol === 'file:', null, { timeout: 10000 }).catch(() => fail(`xref.html not loaded into .xref at ${pg.url()}`));
  for (const k of ['goto', 'reload']) {
    const f = (P[k + 'Raw'] = P[k]); // gotoRaw: without the wait (checkXref)
    P[k] = async function (...a) { const r = await f.apply(this, a); await xrefIn(this); return r; };
  }
}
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
  await pg.addInitScript(() => { try { localStorage.setItem('aikido-welcome', '2'); } catch (e) {} });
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
  // the secondary sections sit at the end of About (.xref), not in the side menu; About's "Further down" links land on
  // each of them, and search still indexes them
  const side = await pg.evaluate(() => [...document.querySelectorAll('nav.side a')].map((a) => a.getAttribute('href')).filter((h) => /^#(topics|ref|links|ref-sources-and-credits|ref-video-channels)$/.test(h)));
  if (side.length) fail(`nav: secondary sections still in the side menu ${side.join(' ')}`);
  await pg.click('#helpbtn'); await pg.waitForTimeout(200);
  const ends = await pg.evaluate(async () => {
    const out = [];
    for (const a of document.querySelectorAll('.help-toc2 a')) { a.click(); await new Promise((r) => setTimeout(r, 80)); const el = document.querySelector(a.getAttribute('href'));
      out.push([a.getAttribute('href'), !!(el && el.closest('#help .xref')), el ? Math.round(el.getBoundingClientRect().top) : null]); }
    return out; });
  if (ends.map((e) => e[0]).join(' ') !== '#topics #ref #links #ref-sources-and-credits #ref-video-channels' || !ends.every((e) => e[1] && e[2] >= 0 && e[2] < 900))
    fail(`nav: About's links to the secondary sections ${JSON.stringify(ends)}`);
  await pg.fill('#q', 'endorsed'); await pg.waitForTimeout(300);
  if (!(await pg.evaluate(() => /Sources and credits/.test(document.getElementById('dd')?.textContent || '')))) fail('search: Sources and credits text not found');
  await pg.fill('#q', ''); await pg.keyboard.press('Escape');
  // the Syllabus tab's checkboxes hide the other syllabus's columns there, and nothing anywhere else; one always stays ticked
  const pick = (v) => pg.evaluate((v) => { const bs = [...document.querySelectorAll('.syl-pick input')]; const want = (b) => v === 'both' || b.value === v; for (const b of bs) if (want(b) && !b.checked) b.click(); for (const b of bs) if (!want(b) && b.checked) b.click(); return bs.map((b) => b.checked); }, v);
  for (const v of ['iw', 'kai']) {
    await pick(v);
    const r = await pg.evaluate((v) => {
      const o = v === 'iw' ? 'kai' : 'iw';
      const main = [...document.querySelectorAll(`main .c-${o}, main .vid-${o}, .xref .c-${o}, .xref .vid-${o}`)].filter((e) => getComputedStyle(e).display !== 'none').length; // nothing outside the Syllabus tab hides them
      const syl = [...document.querySelectorAll(`#syllabus .syl-col.c-${o}`)].filter((e) => getComputedStyle(e).display !== 'none').length;
      const mine = [...document.querySelectorAll(`#syllabus .syl-col.c-${v}`)].filter((e) => getComputedStyle(e).display !== 'none').length;
      return [main, syl, mine];
    }, v);
    if (!r[0]) fail(`syllabus ${v}: the Techniques tab hid the other style's videos`);
    if (r[1] || !r[2]) fail(`syllabus ${v}: Syllabus tab columns wrong ${JSON.stringify(r)}`);
  }
  // unticking the last one leaves none, and the tab asks again (body.syl-unset)
  const last = await pg.evaluate(() => { const b = document.querySelector('.syl-pick input:checked'); b.click(); return [[...document.querySelectorAll('.syl-pick input')].filter((x) => x.checked).length, document.body.classList.contains('syl-unset')]; });
  if (last[0] !== 0 || !last[1]) fail(`syllabus picker: unticking the last one should leave none and the empty state ${JSON.stringify(last)}`);
  await pick('both');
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
  const TRACE = process.env.TRACE ? (n) => console.error('step: ' + n) : () => {};
  done.push((TRACE('checkTicks'), await checkTicks(b)), (TRACE('checkDialog'), await checkDialog(b)), (TRACE('checkDialogControls'), await checkDialogControls(b)), (TRACE('checkTip'), await checkTip(b)), (TRACE('checkSyllabus'), await checkSyllabus(b)), (TRACE('checkDialogHistory'), await checkDialogHistory(b)), (TRACE('checkUnsure'), await checkUnsure(b)), (TRACE('checkPicks'), await checkPicks(b)), (TRACE('checkPrinciples'), await checkPrinciples(b)), (TRACE('checkLayers'), await checkLayers(b)), (TRACE('checkLevels'), await checkLevels(b)), (TRACE('checkHelp'), await checkHelp(b)), (TRACE('checkXref'), await checkXref(b)),(TRACE('checkSeminars'), await checkSeminars(b)), (TRACE('checkStyleDefault'), await checkStyleDefault(b)), (TRACE('checkWelcome'), await checkWelcome(b)), (TRACE('checkChannel'), await checkChannel(b)), (TRACE('checkUsage'), await checkUsage(b)), (TRACE('checkCards'), await checkCards(b)), (TRACE('checkUnits'), await checkUnits(b)), (TRACE('checkTechFilter'), await checkTechFilter(b)), (TRACE('checkMenuTabs'), await checkMenuTabs(b)), (TRACE('checkVideoProgress'), await checkVideoProgress(b)), (TRACE('checkSync'), await checkSync(b)));
  console.log(`browser: 390px and 1400px loaded; checked ${done.join(', ')}`);
} finally {
  await b.close();
}

// Levels: set an item to 0-3 by clicking the control after its (hidden) checkbox; clicking the current level steps back
async function lv(loc, n) {
  const ctl = loc.first().locator('xpath=following-sibling::span[contains(concat(" ",@class," ")," lvl ")][1]');
  if (n) return ctl.locator(`button[data-l="${n}"]`).click();
  for (let cur; (cur = +(await ctl.getAttribute('data-lv'))); ) await ctl.locator(`button[data-l="${cur}"]`).click();
}

// A fresh browser profile with YouTube blocked (fast, offline, deterministic) and, optionally, a fake sync service.
// Progress lists videos by mark, and every video opened; a name there opens it in the video window
async function checkVideoProgress(b) {
  const pg = await fresh(b, 1400, null, true);
  const link = pg.locator('#tech-ukemi ~ .tw a.yt').first();
  const t = (await link.textContent()).trim();
  await link.scrollIntoViewIfNeeded(); await link.click(); await pg.waitForTimeout(10800); // viewed after 10 seconds of play
  await pg.click('.vd-marks button[data-s=s]'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  await pg.click('.tabsw button[data-tab=prog]');
  await pg.click('.prog-view button[data-view=vid]');
  const fav = await pg.evaluate(() => [document.querySelector('.prog-tile.vt-s .n')?.textContent, [...document.querySelectorAll('.prog-vids .prog-v')].map((e) => e.textContent)]);
  if (fav[0] !== '1' || !fav[1].includes(t)) fail(`progress videos: favourite not listed ${JSON.stringify(fav)}`);
  await pg.click('.prog-tile.vt-v');
  if (!(await pg.$$eval('.prog-vids .prog-v', (l) => l.map((e) => e.textContent))).includes(t)) fail('progress videos: opened video not in Viewed');
  await pg.locator('.prog-vids .prog-v').first().click(); await pg.waitForTimeout(300);
  if (!(await pg.evaluate(() => document.getElementById('vd').open))) fail('progress videos: a video name should open the video window');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  // a list shows 10, then "Show N more" opens the rest; the switch is remembered
  await pg.evaluate(() => { const ids = [...new Set([...document.querySelectorAll('#techniques .vid[data-u]')].map((v) => v.dataset.u.match(/v=([\w-]{11})/)[1]))].slice(0, 13);
    const ts = JSON.parse(localStorage.getItem('aikido-sync-ts') || '{}'); ids.forEach((id, i) => { localStorage.setItem('aikido-vid-' + id, 'w'); ts['aikido-vid-' + id] = Date.now() - i * 1000; });
    localStorage.setItem('aikido-sync-ts', JSON.stringify(ts)); });
  await pg.reload(); await pg.click('.tabsw button[data-tab=prog]');
  if (!(await pg.locator('.prog-view button[data-view=vid].on').count())) fail('progress videos: the Videos switch should be remembered');
  await pg.click('.prog-tile.vt-w');
  const n0 = await pg.locator('.prog-vids .prog-v').count(), more = await pg.textContent('.prog-showmore').catch(() => '');
  await pg.click('.prog-showmore').catch(() => {});
  const n1 = await pg.locator('.prog-vids .prog-v').count();
  if (n0 !== 10 || !/Show 3 more/.test(more) || n1 !== 13) fail(`progress videos: show more ${JSON.stringify({ n0, more, n1 })}`);
  // a mark on a video no longer on the site isn't counted (the tile must match its list); rows name the technique only
  await pg.evaluate(() => { const ts = JSON.parse(localStorage.getItem('aikido-sync-ts') || '{}');
    localStorage.setItem('aikido-vid-zzzzzzzzzzz', 'x'); ts['aikido-vid-zzzzzzzzzzz'] = Date.now(); localStorage.setItem('aikido-sync-ts', JSON.stringify(ts)); });
  await pg.reload(); await pg.click('.tabsw button[data-tab=prog]'); await pg.click('.prog-tile.vt-w');
  const gone = await pg.evaluate(() => ({ x: document.querySelector('.prog-tile.vt-x .n').textContent, w: document.querySelector('.prog-tile.vt-w .n').textContent,
    where: [...document.querySelectorAll('.prog-vids .where')].map((e) => e.textContent).filter((t) => /Learning|Aware|Practising|Confident|happy|yes/.test(t)) }));
  if (gone.x !== '0' || gone.w !== '13' || gone.where.length) fail(`progress videos: removed videos counted, or level text in rows ${JSON.stringify(gone)}`);
  await pg.context().close();
  return 'videos in progress';
}
// the video window names the video's YouTube channel, linked to open in a new tab
async function checkChannel(b) {
  const pg = await fresh(b);
  await pg.locator('.vid a.yt:visible').first().click();
  await pg.waitForTimeout(300);
  const c = await pg.evaluate(() => { const e = document.querySelector('#vd .vd-ch'); const a = e && e.querySelector('a'); return e && [e.hidden, a.textContent, a.href, a.target]; });
  if (!c || c[0] || !c[1] || !/^https:\/\/www\.youtube\.com\/(channel\/UC|@)/.test(c[2]) || c[3] !== '_blank') fail(`channel line wrong: ${JSON.stringify(c)}`);
  const none = await pg.evaluate(() => [...document.querySelectorAll('.vid .src')].filter((s) => !CHANNELS[s.dataset.l] || !s.textContent.startsWith('@')).map((s) => s.textContent));
  if (none.length) fail(`labels with no channel link: ${[...new Set(none)].join(', ')}`);
  await pg.context().close();
  return 'channel line';
}
// a new visitor gets the welcome: Proceed only once the terms are ticked, Esc can't skip it, it doesn't come back; Help reopens it
// Technique cards: the detail is hidden, the card shows level, one mark per video and what's left; Watch opens the
// first unmarked video; a search hit on a hidden video opens it
// Phones: the menu button shows on every tab; from Syllabus or Progress it switches to Techniques and opens the menu.
async function checkMenuTabs(b) {
  const pg = await fresh(b, 390);
  pg.on('pageerror', (e) => fail(`menu on tabs: page error: ${e.message}`));
  for (const t of ['syl', 'prog']) {
    await pg.click(`.tabsw button[data-tab=${t}]`); await pg.waitForTimeout(200);
    if (!(await pg.locator('#menu').isVisible())) { fail(`menu on tabs: no menu button on the ${t} tab`); continue; }
    await pg.click('#menu'); await pg.waitForTimeout(400);
    const r = await pg.evaluate(() => ({ tab: document.querySelector('.tabsw button.on')?.dataset.tab, open: document.querySelector('nav.side').classList.contains('open') }));
    if (r.tab !== 'lib' || !r.open) fail(`menu on tabs: from ${t} the menu should open on Techniques ${JSON.stringify(r)}`);
    await pg.click('#menu'); await pg.waitForTimeout(200);
  }
  await pg.context().close();
  return 'menu from every tab';
}

// The level filter on the Techniques tab: shows only that level's techniques (chips and empty groups too), counts
// each level, is remembered, and a menu jump to a hidden technique brings All back.
async function checkTechFilter(b) {
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|workers\.dev/, (r) => r.abort());
  await ctx.addInitScript(() => { try { localStorage.setItem('aikido-welcome', '2'); localStorage.setItem('aikido-view', 'both');
    localStorage.setItem('aikido-chk-tech-ikkyo', '1'); localStorage.setItem('aikido-chk-tech-kote-gaeshi', '1'); localStorage.setItem('aikido-chk-tech-ukemi', 'a'); } catch (e) {} });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => fail(`level filter: page error: ${e.message}`));
  await pg.goto(url + '#techniques'); await pg.waitForTimeout(300);
  const shown = () => pg.evaluate(() => [...document.querySelectorAll('#techniques h3.tk[id^="tech-"]')].filter((h) => h.offsetParent).map((h) => h.id.slice(5)).sort().join(' '));
  const counts = await pg.evaluate(() => [...document.querySelectorAll('.lvf button')].map((x) => x.dataset.f + '=' + x.lastChild.textContent).join(' '));
  if (!/^all=\d+ 0=\d+ 1=1 2=2 3=0 4=0$/.test(counts)) fail(`level filter: wrong counts ${counts}`);
  await pg.click('.lvf button[data-f="2"]'); await pg.waitForTimeout(200);
  if ((await shown()) !== 'ikkyo kote-gaeshi') fail(`level filter: Learning shows ${await shown()}`);
  const extra = await pg.evaluate(() => ({ chips: [...document.querySelectorAll('#techniques .chips .tk')].filter((c) => c.offsetParent).length,
    groups: [...document.querySelectorAll('#techniques h2[id^="tech-"]')].filter((g) => g.offsetParent).length }));
  if (extra.chips !== 2 || extra.groups !== 2) fail(`level filter: chips or group headings left showing ${JSON.stringify(extra)}`);
  // the Index by attack filters too: only rows for those techniques, attacks with none (and their chips) hidden
  const att = await pg.evaluate(() => {
    const vis = (e) => !!e.offsetParent, A = document.getElementById('attacks');
    const rows = [...A.querySelectorAll('tbody tr')].filter(vis).map((tr) => tr.querySelector('.tk')?.dataset.techs);
    const heads = [...A.querySelectorAll('h3[id^="attack-"]')].filter(vis);
    const bare = heads.filter((h) => { let e = h.nextElementSibling; while (e && e.tagName !== 'H3' && e.tagName !== 'H2') { if ([...e.querySelectorAll('tbody tr')].some(vis)) return false; e = e.nextElementSibling; } return true; }).map((h) => h.id);
    const chips = [...A.querySelectorAll('.chips a')].filter(vis).length;
    return { rows: [...new Set(rows)].sort().join(' '), n: heads.length, bare, chips };
  });
  if (att.rows !== 'ikkyo kote-gaeshi' || !att.n || att.bare.length || att.chips !== att.n) fail(`level filter: Index by attack ${JSON.stringify(att)}`);
  await pg.reload(); await pg.waitForTimeout(300);
  if ((await shown()) !== 'ikkyo kote-gaeshi') fail('level filter: the choice was not remembered');
  await pg.click('nav a[href="#tech-nikkyo"]'); await pg.waitForTimeout(400);
  const r = await pg.evaluate(() => ({ f: document.querySelector('.lvf button[aria-pressed=true]')?.dataset.f, vis: !!document.getElementById('tech-nikkyo').offsetParent }));
  if (r.f !== 'all' || !r.vis) fail(`level filter: a jump to a hidden technique should show All ${JSON.stringify(r)}`);
  await ctx.close();
  return 'level filter';
}

// a large technique's videos in parts (units in techniques.json): a row of marks per part on its card, the parts as
// headings in the video window, a syllabus card showing the videos for the numbers it names first; and techniques
// split out of a larger one starting at its level (SPLIT in 20-ticks.js), once, without overriding their own
async function checkUnits(b) {
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|workers\.dev/, (r) => r.abort());
  await fakeYT(ctx);
  await ctx.addInitScript(() => { try { if (sessionStorage.getItem('u-init')) return; sessionStorage.setItem('u-init', '1');
    localStorage.setItem('aikido-welcome', '2'); localStorage.setItem('aikido-view', 'both');
    localStorage.setItem('aikido-chk-tech-kumijo', '2'); localStorage.setItem('aikido-chk-tech-ken-tai-jo', '1');
    localStorage.setItem('aikido-sync-ts', JSON.stringify({ 'aikido-chk-tech-kumijo': 1767000000000, 'aikido-chk-tech-ken-tai-jo': 1767100000000 })); } catch (e) {} });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => fail(`units: page error: ${e.message}`));
  await pg.goto(url);
  const r = await pg.evaluate(() => {
    const ts = JSON.parse(localStorage.getItem('aikido-sync-ts') || '{}'), c = document.querySelector('#tech-jo-suburi ~ .tcard');
    return { k31: localStorage.getItem('aikido-chk-tech-31-kumijo'), t31: ts['aikido-chk-tech-31-kumijo'], ktj: localStorage.getItem('aikido-chk-tech-ken-tai-jo'),
      roku: localStorage.getItem('aikido-chk-tech-roku-no-jo'), rows: [...c.querySelectorAll('.tc-u .tc-ul')].map((x) => x.textContent),
      marks: c.querySelectorAll('.tc-u .tc-m i').length, vids: document.querySelector('#tech-jo-suburi ~ .tw').querySelectorAll('.vid[data-u]').length };
  });
  if (r.k31 !== '2' || r.t31 !== 1767000000000 || r.ktj !== '1' || r.roku !== null) fail(`units: levels of split techniques ${JSON.stringify(r)}`);
  if (r.rows[0] !== 'suburi 1–5' || r.rows.length < 6 || r.marks !== r.vids) fail(`units: jo suburi card rows ${JSON.stringify(r)}`);
  await pg.click('#tech-jo-suburi ~ .tcard .tc-go'); await pg.waitForTimeout(500);
  const h = await pg.evaluate(() => [...document.querySelectorAll('#vd .vd-iw .vd-uh')].map((x) => x.textContent));
  if (h[0] !== 'suburi 1–5' || h.length < 6) fail(`units: video window headings ${JSON.stringify(h)}`);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  // the Syllabus card for ken suburi 1–3 shows a 1–3 video first; none filed only under another technique
  const sy = await pg.evaluate(() => { const b = [...document.querySelectorAll('.syl-vids[data-tech="ken-suburi"][data-c="iw"]')]
    .find((x) => /ken suburi 1\u20133/.test(x.parentNode.querySelector('.syl-form')?.textContent || ''));
    const t = [...(b?.querySelectorAll('.syl-vl .vid a.yt') || [])].map((a) => a.textContent);
    const all = [...document.querySelectorAll('.syl-vids[data-tech="ken-suburi"] .syl-vl .vid a.yt')].map((a) => a.textContent);
    return { t, kt: all.filter((x) => /^kumitachi/.test(x)) }; });
  if (!/1\u20133|1 and 2|2 and 3/.test(sy.t[0] || '') || sy.kt.length) fail(`units: syllabus ken suburi card ${JSON.stringify(sy)}`);
  await ctx.close();
  return 'technique parts and split levels';
}

async function checkCards(b) {
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|workers\.dev/, (r) => r.abort());
  await fakeYT(ctx);
  await ctx.addInitScript(() => { try { localStorage.setItem('aikido-welcome', '2'); localStorage.setItem('aikido-view', 'both'); } catch (e) {} });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => fail(`cards: page error: ${e.message}`));
  await pg.goto(url);
  const card = '#tech-ikkyo ~ .tcard';
  const st = () => pg.evaluate((c) => { const k = document.querySelector(c);
    return { icons: [...k.querySelectorAll('.tc-m i')].map((i) => i.className.slice(4)), left: k.querySelector('.tc-n b').textContent, sub: k.querySelector('.tc-n span').textContent,
      lv: document.querySelector('#tech-ikkyo .tc-lv b').textContent, last: k.querySelector('.tc-last').textContent, go: k.querySelector('.tc-go').textContent }; }, card);
  const playing = () => pg.evaluate(() => document.querySelector('#vd iframe')?.src.match(/embed\/([\w-]{11})/)?.[1]);
  const s0 = await st(), nv = s0.icons.length;
  const hidden = await pg.evaluate(() => [...document.querySelectorAll('#tech-ikkyo ~ .tcx')].slice(0, 3).every((e) => e.offsetParent === null));
  if (!hidden) fail('cards: the technique detail is still showing');
  const nocard = await pg.evaluate(() => [...document.querySelectorAll('main h3.tk[id^="tech-"]')].filter((h) => !h.classList.contains('tc-top')).map((h) => h.id));
  if (nocard.length) fail(`cards: techniques without a card: ${nocard.join(', ')}`);
  if (!nv || s0.icons.some((i) => i !== 'p') || s0.left !== `${nv} to watch` || s0.lv !== 'Not started' || s0.go !== '\u25b6 Watch') fail(`cards: a fresh ikkyo card is wrong ${JSON.stringify(s0)}`);
  // Watch opens the first video; opening alone isn't a view, 10 seconds of play is
  await pg.click(`${card} .tc-go`); await pg.waitForTimeout(1500);
  const first = await playing();
  if (!first) fail('cards: Watch did not open the video window');
  if (await pg.evaluate((id) => localStorage.getItem('aikido-seen-' + id), first)) fail('cards: a video counted as viewed before 10 seconds');
  await pg.waitForTimeout(9500);
  if ((await pg.evaluate((id) => localStorage.getItem('aikido-seen-' + id), first)) !== 'v') fail('cards: 10 seconds of play did not count as viewed');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  let s1 = await st();
  if (s1.icons[0] !== 'w' || s1.left !== `${nv - 1} to watch` || s1.sub !== '1 viewed' || !/last viewed today/.test(s1.last)) fail(`cards: 10 seconds should view it and mark it Watched ${JSON.stringify(s1)}`);
  // cleared by hand, it stays cleared for the rest of the visit, even after another 10 seconds
  await pg.evaluate((id) => document.querySelector(`#tech-ikkyo ~ .tw .vid[data-u*="v=${id}"] a.yt`).click(), first); await pg.waitForTimeout(300);
  await pg.click('.vd-marks button[data-s=w]'); await pg.waitForTimeout(10800);
  if (await pg.evaluate((id) => localStorage.getItem('aikido-vid-' + id), first) !== '0') fail('cards: a Watched mark cleared by hand came back');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  s1 = await st();
  if (s1.icons[0] !== 'v') fail(`cards: cleared, the video should show as viewed ${JSON.stringify(s1.icons.slice(0, 2))}`);
  // Watch moves on to the next video not yet viewed; a favourite and a level set in the window show on the card
  await pg.click(`${card} .tc-go`); await pg.waitForTimeout(400);
  const second = await playing();
  if (!second || second === first) fail(`cards: Watch should move on to the next unviewed video, got ${second}`);
  await pg.click('.vd-marks button[data-s=s]');
  await lv(pg.locator('#vd .happy input'), 3);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  s1 = await st();
  if (s1.icons[1] !== 's' || s1.left !== `${nv - 2} to watch` || s1.sub !== '2 viewed \u00b7 1 favourite' || s1.lv !== 'Practising') fail(`cards: card did not follow the window ${JSON.stringify(s1)}`);
  // all viewed: Watch again, which opens the favourite
  await pg.evaluate(() => { const ts = JSON.parse(localStorage.getItem('aikido-sync-ts') || '{}');
    document.querySelectorAll('#tech-ikkyo ~ .tw .vid[data-u]').forEach((v, i) => { const id = /v=([\w-]{11})/.exec(v.dataset.u)[1]; if (!localStorage.getItem('aikido-seen-' + id)) { localStorage.setItem('aikido-seen-' + id, 'v'); ts['aikido-seen-' + id] = Date.now() - 864e5 * (i + 1); } });
    localStorage.setItem('aikido-sync-ts', JSON.stringify(ts)); });
  await pg.reload(); await pg.waitForTimeout(300);
  s1 = await st();
  if (s1.left !== 'All viewed' || s1.go !== '\u25b6 Watch again') fail(`cards: all viewed should say Watch again ${JSON.stringify(s1)}`);
  await pg.click(`${card} .tc-go`); await pg.waitForTimeout(400);
  if ((await playing()) !== second) fail('cards: Watch again should open the favourite');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  // Video channels lists every channel with its count; a video whose teacher's line isn't confirmed reads Aikido
  const chans = await pg.evaluate(() => ({ n: document.querySelectorAll('#ref-video-channels .chans details.chan').length,
    avd: document.querySelector('#chan-avd .chan-n')?.textContent, ovr: document.querySelector('.vid[data-u*="v=4iScW5ZcfzA"] .lbl')?.textContent }));
  if (chans.n < 28 || !/^\d+ videos$/.test(chans.avd || '') || chans.ovr !== 'Aikido') fail(`sources: video channels ${JSON.stringify(chans)}`);
  // a technique named in a Reference table opens its video window
  await pg.evaluate(() => document.querySelector('#def-kote-gaeshi a[data-tech]').click()); await pg.waitForTimeout(400);
  if (!(await pg.evaluate(() => document.getElementById('vd').open && /kote gaeshi/i.test(document.querySelector('#vd').textContent)))) fail('cards: a Reference technique name did not open its video window');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  // a search hit on one of the hidden videos opens it in the window
  await pg.fill('#q', 'ikkyo nikkyo sankyo'); await pg.waitForTimeout(300);
  const vr = pg.locator('#dd li.grp:has-text("Videos") ~ li[role=option]').first();
  if (await vr.count()) { await vr.click(); await pg.waitForTimeout(400); if (!(await pg.evaluate(() => document.getElementById('vd').open))) fail('cards: a search hit on a hidden video should open the video window'); }
  await ctx.close();
  return 'technique cards and viewing';
}

// Anonymous usage: opens and marks go to /usage with a random browser id; nothing from a preview; the Help switch stops it
async function checkUsage(b) {
  const posts = [];
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|workers\.dev/, (r) => r.abort());
  await ctx.route(/127\.0\.0\.1:8787/, (r) => { const q = r.request(); if (new URL(q.url()).pathname === '/usage') posts.push(JSON.parse(q.postData())); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"ok":true}' }); });
  await ctx.addInitScript(() => { try { localStorage.setItem('aikido-welcome', '2'); localStorage.setItem('aikido-view', 'both'); } catch (e) {} });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => fail(`usage: page error: ${e.message}`));
  const openOne = async (n) => { await pg.evaluate((n) => document.querySelectorAll('main .tw .vid a.yt:not(.yt-out)')[n].click(), n); await pg.waitForTimeout(300); return pg.evaluate(() => { const u = document.querySelector('#vd iframe')?.src || ''; return (u.match(/embed\/([\w-]{11})/) || [])[1]; }); };
  // a preview (no ?localsync, not tyger.com) keeps and sends nothing
  await pg.goto(url); await openOne(0); await pg.keyboard.press('Escape');
  if (await pg.evaluate(() => localStorage.getItem('aikido-usage-q') || localStorage.getItem('aikido-usage-id'))) fail('usage: a preview stored usage');
  // with the test service: an open, then a favourite, arrive together
  await pg.goto(url + '?localsync');
  const id = await openOne(1);
  await pg.click('.vd-marks button[data-s=s]'); await pg.keyboard.press('Escape');
  await pg.waitForTimeout(4600);
  const ev = posts.flatMap((p) => p.ev);
  if (!posts.length || !/^[A-Za-z0-9_-]{22}$/.test(posts[0].a)) fail(`usage: nothing sent, or a bad browser id ${JSON.stringify(posts[0])}`);
  if (ev.some((e) => e[0] === 'o') || !ev.some((e) => e[0] === 'm' && e[1] === id && e[2] === 's')) fail(`usage: expected just a favourite for ${id} (opening alone isn't a view), got ${JSON.stringify(ev)}`);
  if (Object.keys(posts[0]).sort().join() !== 'a,ev') fail(`usage: sent more than the id and events: ${Object.keys(posts[0])}`);
  if (await pg.evaluate(() => JSON.parse(localStorage.getItem('aikido-usage-q') || '[]').length)) fail('usage: sent events were not cleared');
  // signed in, nothing is sent: that browser's marks are already kept under its account
  const n0 = posts.length;
  await pg.evaluate(() => localStorage.setItem('aikido-sync-session', 'test-token'));
  await pg.goto(url + '?localsync');
  await openOne(3); await pg.click('.vd-marks button[data-s=w]'); await pg.keyboard.press('Escape');
  await pg.waitForTimeout(4600);
  const qIn = await pg.evaluate(() => JSON.parse(localStorage.getItem('aikido-usage-q') || '[]').length);
  if (posts.length !== n0 || qIn) fail(`usage: a signed-in browser sent or queued anonymous usage ${JSON.stringify({ sent: posts.length - n0, qIn })}`);
  await pg.evaluate(() => localStorage.removeItem('aikido-sync-session'));
  // switching it off in Help forgets the id and sends nothing more
  await pg.goto(url + '?localsync#help-privacy'); await pg.waitForTimeout(300);
  if (!(await pg.isChecked('#usage-on'))) fail('usage: the Help switch should start on');
  await pg.click('#usage-on');
  await pg.goto(url + '?localsync');
  const n = posts.length;
  await openOne(2); await pg.click('.vd-marks button[data-s=x]'); await pg.keyboard.press('Escape');
  await pg.waitForTimeout(4600);
  const left = await pg.evaluate(() => [localStorage.getItem('aikido-usage-off'), localStorage.getItem('aikido-usage-id'), localStorage.getItem('aikido-usage-q')]);
  if (posts.length !== n || left[0] !== '1' || left[1] || left[2]) fail(`usage: still tracking after switching off ${JSON.stringify({ sent: posts.length - n, left })}`);
  await pg.goto(url + '?localsync#help-privacy'); await pg.waitForTimeout(300);
  if (await pg.isChecked('#usage-on')) fail('usage: the off switch was not remembered');
  await ctx.close();
  return 'usage';
}

async function checkWelcome(b) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true });
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|workers\.dev/, (r) => r.abort());
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => fail(`welcome: page error: ${e.message}`));
  await pg.goto(url);
  const st = () => pg.evaluate(() => ({ open: document.getElementById('welcome').open,
    start: !document.querySelector('#welcome .wz-next').disabled, x: !document.querySelector('#welcome .wz-x').hidden }));
  // a first visit: open, Start disabled, no close button, and no syllabus choice (that's on the Syllabus tab)
  let v = await st();
  if (!v.open || v.start || v.x) fail(`welcome: should open on a first visit, with Start disabled and no close button ${JSON.stringify(v)}`);
  if (await pg.evaluate(() => document.querySelectorAll('#welcome input').length !== 1)) fail('welcome: it should hold only the "I understand" tick');
  for (let i = 0; i < 3; i++) { await pg.keyboard.press('Escape'); await pg.waitForTimeout(50); }
  if (!(await st()).open) fail('welcome: Esc closed it before it was accepted');
  const wide = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.getElementById('welcome').scrollWidth > document.getElementById('welcome').clientWidth + 1
    || document.querySelector('#welcome .wz-body').scrollWidth > document.querySelector('#welcome .wz-body').clientWidth + 1);
  if (wide) fail('welcome: wider than a 390px screen');
  if (await pg.evaluate(() => getComputedStyle(document.documentElement).overflow !== 'hidden')) fail('welcome: the page behind it can still scroll');
  await pg.mouse.wheel(0, 600); await pg.waitForTimeout(150);
  if (await pg.evaluate(() => scrollY > 0)) fail('welcome: the page behind it scrolled');
  // Start needs only the tick
  await pg.click('#welcome .wz-agree');
  if (!(await st()).start) fail('welcome: Start still disabled with the tick');
  await pg.click('#welcome .wz-next');
  if ((await st()).open) fail('welcome: Start did not close it');
  if (await pg.evaluate(() => localStorage.getItem('aikido-view'))) fail('welcome: accepting it should leave the syllabus unchosen');
  await pg.reload();
  if ((await st()).open) fail('welcome: came back after being accepted');
  // reopened from About: closable with Esc and ✕
  await pg.evaluate(() => document.querySelector('.wl-again').click());
  v = await st();
  if (!v.open || !v.x || !v.start) fail(`welcome: About should reopen it, closable ${JSON.stringify(v)}`);
  await pg.keyboard.press('Escape');
  if ((await st()).open) fail('welcome: Esc should close it once accepted');
  await pg.evaluate(() => document.querySelector('.wl-again').click());
  await pg.click('#welcome .wz-x');
  if ((await st()).open) fail('welcome: ✕ should close it once accepted');
  // an older acceptance (version 1) sees the new welcome once
  await pg.evaluate(() => localStorage.setItem('aikido-welcome', '1')); await pg.reload();
  if (!(await st()).open) fail('welcome: someone who accepted the old version should see the new one');
  await ctx.close();
  return 'welcome';
}
// a new visitor's Syllabus tab asks which syllabus they follow; choosing one (or unticking all) works both ways
async function checkStyleDefault(b) {
  const ctx = await b.newContext();
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|workers\.dev/, (r) => r.abort());
  await ctx.addInitScript(() => { try { localStorage.setItem('aikido-welcome', '2'); } catch (e) {} });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => fail(`syllabus default: page error: ${e.message}`));
  await pg.goto(url);
  await pg.click('.tabsw button[data-tab=syl]');
  const now = () => pg.evaluate(() => ({ unset: document.body.classList.contains('syl-unset'), view: localStorage.getItem('aikido-view'),
    pick: [...document.querySelectorAll('.syl-pick input')].map((b) => b.value + (b.checked ? '+' : '-')).join(' '),
    empty: getComputedStyle(document.querySelector('.syl-empty')).display !== 'none',
    stage: [...document.querySelectorAll('#syllabus .syl-stage')].some((s) => s.offsetParent !== null),
    tab: getComputedStyle(document.querySelector('.tabsw button[data-tab=syl]')).display !== 'none' }));
  let v = await now();
  if (!v.unset || v.pick !== 'iw- kai-' || !v.empty || v.stage) fail(`syllabus: a new visitor should see the empty state ${JSON.stringify(v)}`);
  await pg.click('.syl-empty button[data-v=kai]');
  v = await now();
  if (v.unset || v.view !== 'kai' || v.pick !== 'iw- kai+' || v.empty || !v.stage) fail(`syllabus: choosing Kai in the empty state ${JSON.stringify(v)}`);
  await pg.reload();
  v = await now();
  if (v.view !== 'kai' || v.pick !== 'iw- kai+' || v.unset) fail(`syllabus: the Kai choice was not kept ${JSON.stringify(v)}`);
  await pg.click('.tabsw button[data-tab=syl]');
  await pg.click('.syl-pick input[value=kai]');
  v = await now();
  if (!v.unset || !v.empty) fail(`syllabus: unticking every box should bring back the empty state ${JSON.stringify(v)}`);
  await pg.click('.syl-empty button[data-v=iw]');
  v = await now();
  if (v.view !== 'iw' || v.pick !== 'iw+ kai-') fail(`syllabus: choosing TAE in the empty state ${JSON.stringify(v)}`);
  // About: No syllabus hides the tab; unticking it brings the tab back, unchosen
  await pg.evaluate(() => document.querySelector('.help-syl input[value=none]').click());
  v = await now();
  if (v.view !== 'none' || v.tab) fail(`syllabus: About's No syllabus should hide the tab ${JSON.stringify(v)}`);
  await pg.evaluate(() => document.querySelector('.help-syl input[value=none]').click());
  v = await now();
  if (!v.tab || !v.unset) fail(`syllabus: unticking No syllabus should bring the tab back, unchosen ${JSON.stringify(v)}`);
  // the top bar's Share: a box with Copy link and web sharing links, all for the public address; no system share sheet
  await pg.evaluate(() => { window.__sheet = false; navigator.share = () => { window.__sheet = true; return Promise.resolve(); }; });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin }).catch(() => {});
  await pg.click('#sharebtn');
  const box = await pg.evaluate(() => { const b = document.getElementById('sharebox'); return { open: !b.hidden,
    links: [...b.querySelectorAll('.sh-a')].map((a) => a.textContent + ' ' + a.href), sheet: window.__sheet }; });
  if (!box.open || box.sheet) fail(`share: Share should open its own box, not the system sheet ${JSON.stringify(box)}`);
  for (const n of ['Email', 'WhatsApp', 'Facebook', 'X', 'LinkedIn'])
    if (!box.links.some((l) => l.startsWith(n + ' ') && /tyger\.com(%2F|\/)aikido/.test(l))) fail(`share: no ${n} link for tyger.com/aikido ${JSON.stringify(box.links)}`);
  await pg.click('#sharebox .sh-copy'); await pg.waitForTimeout(200);
  const copied = await pg.evaluate(async () => [document.querySelector('#sharebox .sh-msg').textContent, await navigator.clipboard.readText().catch(() => '')]);
  if (!/Link copied|tyger\.com\/aikido/.test(copied[0])) fail(`share: Copy link said "${copied[0]}"`);
  if (copied[1] && copied[1] !== 'https://tyger.com/aikido/') fail(`share: copied ${copied[1]}`);
  await pg.keyboard.press('Escape');
  if (await pg.evaluate(() => !document.getElementById('sharebox').hidden)) fail('share: Esc should close the share box');
  // and it is there at both sizes
  for (const w of [390, 1400]) {
    await pg.setViewportSize({ width: w, height: 800 });
    if (!(await pg.evaluate(() => { const b = document.getElementById('sharebtn'); return b && b.offsetParent !== null; }))) fail(`share: no Share button in the top bar at ${w}px`);
  }
  await ctx.close();
  return 'syllabus default';
}
async function fresh(b, w = 1400, sync = null, yt = false) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 900, hasTouch: w < 900 });
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com/, (r) => r.abort());
  if (yt) await fakeYT(ctx);
  await ctx.route(/aikido-sync\.tyger\.workers\.dev/, sync || ((r) => r.abort()));
  // the checks expect both styles showing (a new visitor gets Iwama: checked in checkStyleDefault)
  // the technique detail behind the cards (main .tcx) is hidden; these checks drive its controls directly
  await ctx.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'main .tcx{display:revert!important}'; document.head.appendChild(s); }));
  await ctx.addInitScript(() => { try { if (!localStorage.getItem('aikido-view')) localStorage.setItem('aikido-view', 'both'); if (!localStorage.getItem('aikido-welcome')) localStorage.setItem('aikido-welcome', '2'); } catch (e) {} });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => fail(`${w}px: page error: ${e.message}`));
  await pg.goto(url);
  return pg;
}

// "Happy with it" ticks are shared: Steps items and rows, syllabus cards, the technique, and the menu ✓.
async function checkTicks(b) {
  const pg = await fresh(b);
  await pg.goto(url + '#syllabus-0');
  const state = (k) => pg.evaluate((k) => ({
    happy: document.querySelector(`#techniques .happy input[data-techs="${k}"]`).checked,
    nav: document.querySelector(`nav.side a.tk[data-techs="${k}"]`).classList.contains('done'),
    cards: [...document.querySelectorAll(`#syllabus .syl-item input[data-techs="${k}"]`)].map((c) => c.checked),
    tally: document.querySelector('.tally').textContent }), k);
  await lv(pg.locator('input[data-old="path-tai-no-henko-static"]'), 1);
  let s = await state('tai-no-henko');
  if (!(s.happy && s.nav && s.cards.length && s.cards.every(Boolean) && /^1 of \d+$/.test(s.tally))) fail(`ticks: Steps tick not mirrored ${JSON.stringify(s)}`);
  const multi = pg.locator('input[data-old^="path-i-can-do-the-iwama-ikkyo"]');
  await lv(multi, 1);
  for (const k of ['ikkyo', 'kote-gaeshi', 'shiho-nage']) if (!(await state(k)).happy) fail(`ticks: multi-technique item did not tick ${k}`);
  await pg.click('.tabsw button[data-tab=lib]');
  await lv(pg.locator('#techniques .happy input[data-techs="ikkyo"]'), 0);
  if (await multi.isChecked()) fail('ticks: multi-technique item still ticked after unticking one of its techniques');
  await pg.click('.tabsw button[data-tab=syl]');
  // Steps practice rows: a technique row shares its tick, other rows have their own
  const rows = await pg.$$eval('#syllabus-0 .rowchk input', (l) => l.length);
  if (rows < 15) fail(`ticks: only ${rows} Steps practice rows have a checkbox`);
  await lv(pg.locator('#path-step-2 ~ .tw .rowchk input[data-techs="tai-sabaki"]').first(), 1);
  if (!(await state('tai-sabaki')).happy) fail('ticks: Steps row tick not shared with the technique');
  // class etiquette and words: a box on every row, each its own tick, never a technique's (seiza is not shikko)
  const ety = await pg.evaluate(() => { const t = [...document.querySelectorAll('#syllabus-0 table')].filter((t) => /^(When|Japanese)$/.test(t.querySelector('th')?.textContent.trim()));
    const b = t.flatMap((x) => [...x.querySelectorAll('tbody tr')].map((r) => r.querySelector('input[data-key]')));
    return { tables: t.length, rows: b.length, boxed: b.filter(Boolean).length, keys: new Set(b.filter(Boolean).map((i) => i.dataset.key)).size }; });
  if (ety.tables !== 2 || ety.boxed !== ety.rows || ety.keys !== ety.rows) fail(`ticks: etiquette rows ${JSON.stringify(ety)}`);
  await lv(pg.locator('#syllabus-0 table input[data-key="path-row-start-1-seiza"]'), 1);
  if (await pg.locator('#techniques .happy input[data-techs="shikko"]').isChecked()) fail('ticks: etiquette seiza ticked the shikko technique');
  // an item with its own tick (no technique) keeps it after a reload
  const [key, st] = await pg.$eval('.syl-stage[data-stage="1"] ~ .syl-stage .syl-item input[data-key]', (c) => [c.dataset.key, c.closest('.syl-stage').dataset.stage]);
  await pg.click(`.syl-pills button[data-stage="${st}"]`);
  await lv(pg.locator(`#syllabus input[data-key="${key}"]`), 1);
  await pg.reload();
  s = await state('tai-no-henko');
  if (!s.happy || !(await pg.locator(`#syllabus input[data-key="${key}"]`).isChecked()) || !(await pg.locator('input[data-key="path-row-start-1-seiza"]').isChecked())) fail('ticks: not kept after reload');
  await pg.context().close();
  return 'ticks';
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
    if (s.on !== t || !/ukemi/.test(s.title || '')) fail(`dialog ${w}px: heading should be the technique and the highlighted item the clicked video ${JSON.stringify(s)}`);
    if (!/^All videos for ukemi/.test(s.head || '') || s.groups !== 3) fail(`dialog ${w}px: list not grouped by style for the technique`);
    const other = pg.locator('.vd-g button:not(.on)').first();
    const before = s.src; await other.click(); s = await st();
    if (!s.open || s.src === before) fail(`dialog ${w}px: choosing another video did not swap the player`);
    if (w < 900) {
      const ov = await pg.evaluate(() => { const d = document.getElementById('vd'); return d.scrollWidth - d.clientWidth; });
      if (ov > 1) fail(`dialog ${w}px: scrolls sideways by ${ov}px`);
      const h = (await pg.locator('.vd-ctl').boundingBox()).height;
      if (h > 90) fail(`dialog ${w}px: control bar wraps (${Math.round(h)}px tall)`);
      const row = await pg.$$eval('.vd-back, .vd-play, .vd-fwd', (l) => l.map((e) => Math.round(e.getBoundingClientRect().top)));
      if (new Set(row).size !== 1) fail(`dialog ${w}px: back, play and forward are not on one row`);
    } else {
      // video status: one button cycles unmarked → watched → favourite → not good → unmarked, shown on every listing
      const vid = (s.src.match(/embed\/([\w-]{11})/) || [])[1];
      const marks = () => pg.evaluate((id) => ({ btn: document.querySelector('.vd-marks button.on')?.dataset.s || '-',
        page: [...document.querySelectorAll(`main .vid[data-u*="v=${id}"]`)].map((e) => e.dataset.vs || '-').join(''),
        list: document.querySelector('.vd-g button.on').dataset.vs || '-' }), vid);
      // Now playing: three labelled buttons; clicking the one that's on clears the mark
      for (const [btn, want] of [['w', 'w'], ['s', 's'], ['x', 'x'], ['x', '-']]) {
        await pg.click(`.vd-marks button[data-s=${btn}]`); const m = await marks();
        if (m.btn !== want) fail(`dialog: mark button ${btn} should leave ${want} on, got ${m.btn}`);
        if (!m.page || [...m.page].some((c) => c !== want) || m.list !== want) fail(`dialog: video status ${want} not shown everywhere ${JSON.stringify(m)}`);
      }
      await lv(pg.locator('#vd .happy input'), 1);
      if (!(await pg.locator('#techniques .happy input[data-techs="ukemi"]').isChecked())) fail('dialog: tick in the dialog not mirrored on the page');
    }
    // the player is removed by the dialog's close event, which the browser fires a moment after closing
    await pg.keyboard.press('Escape');
    const closed = await pg.waitForFunction(() => !document.getElementById('vd').open && !document.querySelector('.vd-player iframe'), null, { timeout: 2000 }).then(() => true, () => false);
    if (!closed) fail(`dialog ${w}px: Escape did not close it and stop the video`);
    if (w > 900) {
      // a technique chip opens the dialog rather than scrolling to the technique
      await pg.locator('#techniques .chips a[data-tech="ikkyo"]').click();
      s = await st();
      if (!s.open || !/^All videos for ikkyo/.test(s.head || '')) fail('dialog: technique chip did not open its videos');
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(100);
      // a video filed under no technique and in no seminar shows on its own: no tabs, no list, no empty groups
      // (the Footwork alone row in Reference is one; its heading once picked up a stray section name)
      const lone = await pg.evaluate(() => { const tech = new Set([...document.querySelectorAll('#techniques .vid')].map((v) => (/v=([\w-]{11})/.exec(v.dataset.u) || [])[1]));
        const all = [...document.querySelectorAll('main .vid[data-u]')].filter((v) => !v.closest('#techniques, .sem, .prx') && !tech.has((/v=([\w-]{11})/.exec(v.dataset.u) || [])[1]) && !v.querySelector('a.yt-out'));
        const fw = all.find((v) => /^Footwork alone/.test(v.closest('tr')?.cells[0].textContent || '')) || all[0];
        return fw ? [...document.querySelectorAll('.vid[data-u]')].indexOf(fw) : -1; });
      if (lone < 0) fail('dialog: no video outside Techniques to test');
      else {
        const a = pg.locator('.vid[data-u]').nth(lone).locator('a.yt'); const lt = await a.textContent();
        await a.scrollIntoViewIfNeeded(); await a.click(); await pg.waitForTimeout(200);
        const d = await pg.evaluate(() => ({ open: document.getElementById('vd').open, nolist: document.getElementById('vd').classList.contains('vd-nolist'),
          list: document.querySelector('.vd-list').hidden, groups: document.querySelectorAll('.vd-g').length, tabs: document.querySelector('.vd-tabs').textContent,
          head: document.querySelector('.vd-title').textContent, w: Math.round(document.querySelector('.vd-list').getBoundingClientRect().width) }));
        if (!d.open || !d.nolist || !d.list || d.groups || d.tabs || d.w || d.head !== lt) fail(`dialog: a video with no technique should show alone ${JSON.stringify(d)}`);
        // layout-e: no right panel, the video column takes the window's width
        const e = await pg.evaluate(() => { const v = document.getElementById('vd'), r = v.getBoundingClientRect(), p = document.querySelector('.vd-player').getBoundingClientRect(),
          h = document.querySelector('.vd-info .happy')?.getBoundingClientRect();
          return { e: v.classList.contains('layout-e'), gap: Math.round(r.right - p.right), happy: h ? Math.round(h.left - r.left) : 0 }; });
        if (e.e && (e.gap > 40 || e.happy > 40)) fail(`dialog: a video with no technique should have no right panel ${JSON.stringify(e)}`);
        await pg.keyboard.press('Escape');
      }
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

// The dialog's controls with a stand-in player: the title opens YouTube, CC switches captions and is remembered,
// fullscreen is the last control, and the layout: with the layout-e switch on #vd, the level control heads the right
// panel above the list and the technique note is in the left column (folded on a phone); without it, the old layout
async function checkDialogControls(b) {
  for (const w of [1400, 390, 360]) {
    const pg = await fresh(b, w, null, true);
    const link = pg.locator('#tech-ukemi ~ .tw a.yt').first();
    await link.scrollIntoViewIfNeeded(); await link.click(); await pg.waitForTimeout(400);
    const d = await pg.evaluate(() => { const a = document.querySelector('.vd-np .vd-npa'), ctl = document.querySelector('.vd-ctl');
      const R = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
      return { href: a?.href || '', target: a?.target, rel: a?.rel || '', text: a?.textContent, on: document.querySelector('.vd-g button.on .vd-t')?.textContent,
        yt: !!document.querySelector('#vd .vd-yt'), last: ctl.lastElementChild.className, cc: ctl.lastElementChild.previousElementSibling.className,
        e: document.getElementById('vd').classList.contains('layout-e'), L: R('.vd-list'), P: R('.vd-player'), I: R('.vd-info'), H: R('.vd-lv:not([hidden]) .happy') || R('.vd-info .happy'), N: R('.vd-info details.tnote'),
        D: R('#vd'), noteOpen: document.querySelector('.vd-info details.tnote')?.open,
        noteScroll: (() => { const n = document.querySelector('.vd-info details.tnote'); return !!n && (/auto|scroll/.test(getComputedStyle(n).overflowY) || n.scrollHeight > n.clientHeight + 1); })(),
        leftScroll: (() => { const l = document.querySelector('.vd-left'); const before = l.scrollTop; l.scrollTop = 60; const moved = l.scrollTop > before; l.scrollTop = before;
          return /auto|scroll/.test(getComputedStyle(l).overflowY) && moved; })(),
        ov: document.getElementById('vd').scrollWidth - document.getElementById('vd').clientWidth, h: Math.round(ctl.getBoundingClientRect().height) }; });
    if (!/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}/.test(d.href) || d.target !== '_blank' || !/noopener/.test(d.rel) || !/noreferrer/.test(d.rel) || d.text !== d.on)
      fail(`dialog ${w}px: the Now playing title should be a YouTube link in a new tab ${JSON.stringify(d)}`);
    if (d.yt) fail(`dialog ${w}px: the YouTube ↗ button is back`);
    if (d.last !== 'vd-fs' || d.cc !== 'vd-cc') fail(`dialog ${w}px: controls should end CC, full screen (${d.cc}, ${d.last})`);
    if (w > 900) {
      // the switch. layout-e: list in the right panel; the level control first in it (at the top, above the list);
      // the note in the left column under the video. Old layout: list under the video, details on the right
      const ok = d.e
        ? d.L[0] >= d.P[2] - 1 && d.H[0] >= d.P[2] - 1 && d.H[1] - d.D[1] < 60 && d.H[3] <= d.L[1] + 1 && d.N && d.N[2] <= d.P[2] + 1 && d.N[1] >= d.P[3] && d.noteOpen
        : d.L[1] >= d.P[3] - 1 && d.L[0] < d.P[2] && d.I[0] >= d.P[2] - 1;
      if (!ok) fail(`dialog: layout wrong for layout-e=${d.e} ${JSON.stringify(d)}`);
      // the email invitations: last in the list, and after the technique's notes
      const ask = await pg.evaluate(() => ({ list: document.querySelector('#vd .vd-list > :last-child')?.matches('.vd-ask'),
        note: !!document.querySelector('#vd .tnote + .vd-ask'), mail: [...document.querySelectorAll('#vd .vd-ask a')].every((a) => a.href.startsWith('mailto:barrie@tyger.com?subject=')),
        shown: [...document.querySelectorAll('#vd .vd-ask')].some((p) => /barrie@/.test(p.textContent)) }));
      if (!ask.list || !ask.note || !ask.mail || ask.shown) fail(`dialog: email invitations ${JSON.stringify(ask)}`);
      // layout-e: the note has no scroll box of its own; the left column scrolls as a whole
      if (d.e && (d.noteScroll || !d.leftScroll)) fail(`dialog: layout-e scrolling: note scrolls ${d.noteScroll}, left column scrolls ${d.leftScroll}`);
      // CC: off by default, on and remembered, and the player told
      const cc = () => pg.evaluate(() => ({ p: document.querySelector('.vd-cc').getAttribute('aria-pressed'), dis: document.querySelector('.vd-cc').disabled,
        k: localStorage.getItem('aikido-cc'), calls: (window.__yt || []).join(' ') }));
      let c = await cc();
      if (c.p !== 'false' || c.dis || c.k) fail(`dialog: CC should start off ${JSON.stringify(c)}`);
      await pg.click('.vd-cc'); c = await cc();
      if (c.p !== 'true' || c.k !== '1' || !/load:captions/.test(c.calls)) fail(`dialog: CC on ${JSON.stringify(c)}`);
      // the next video loads with captions on
      await pg.locator('.vd-g button:not(.on)').first().click(); await pg.waitForTimeout(300);
      const src = await pg.evaluate(() => document.querySelector('.vd-player iframe').src);
      if (!/cc_load_policy=1/.test(src) || (await cc()).p !== 'true') fail(`dialog: CC not applied to the next video ${src}`);
      await pg.click('.vd-cc'); c = await cc();
      if (c.p !== 'false' || c.k !== '0' || !/unload:captions/.test(c.calls)) fail(`dialog: CC off ${JSON.stringify(c)}`);
      // the button never disables itself, even after several seconds of play with captions off
      await pg.waitForTimeout(5500);
      if (await pg.evaluate(() => document.querySelector('.vd-cc').disabled || document.querySelector('.vd-cc').classList.contains('none'))) fail('dialog: CC greyed out by itself with captions off');
    } else {
      if (d.ov > 1) fail(`dialog ${w}px: scrolls sideways by ${d.ov}px`);
      // phone: the note folded, under the list; the level above the list
      if (d.e && (d.noteOpen !== false || d.N[1] < d.L[3] || d.H[3] > d.L[1] + 1)) fail(`dialog ${w}px: layout-e order or folded note ${JSON.stringify(d)}`);
      if (d.h > 90) fail(`dialog ${w}px: control bar wraps (${d.h}px tall)`);
    }
    await pg.context().close();
  }
  return 'dialog controls';
}

// Glossary popups show the term and its definition only, no link to where it's defined; on a touch screen a
// technique's name keeps "Videos and notes", which opens the video window
async function checkTip(b) {
  for (const w of [1400, 390]) {
    const pg = await fresh(b, w);
    await pg.click('#helpbtn'); await pg.waitForTimeout(200); // the glossary terms are in Reference and the topic rows, at the end of About
    // marks the first visible term of the kind wanted (a technique with videos, or not a technique) with data-pick
    const pick = (tech) => pg.evaluate((tech) => { document.querySelectorAll('[data-pick]').forEach((e) => e.removeAttribute('data-pick'));
      const a = [...document.querySelectorAll('.xref a.term')].filter((a) => a.checkVisibility({ contentVisibilityAuto: true }) && a.getClientRects().length).find((a) => { const k = TECHNAMES[a.textContent.replace(/\s+/g, ' ').trim().toLowerCase()];
        if (!tech || !k) return !tech && !k;
        let e = document.querySelector(`#techniques h3.tk[data-techs="${k}"]`); while (e && !e.classList.contains('tw')) e = e.nextElementSibling;
        return !!(e && e.querySelector('.vid')); });
      if (a) a.dataset.pick = '1'; return a ? 1 : -1; }, tech);
    const tip = () => pg.evaluate(() => ({ shown: !document.getElementById('tip').hidden, def: document.querySelector('#tip span')?.textContent || '',
      links: [...document.querySelectorAll('#tip a')].map((a) => a.textContent) }));
    for (const tech of [false, true]) {
      const i = await pick(tech);
      if (i < 0) { fail(`tip ${w}px: no ${tech ? 'technique' : 'plain'} term to test`); continue; }
      const t = pg.locator('.xref a.term[data-pick]');
      await t.scrollIntoViewIfNeeded();
      if (w < 900) await t.tap(); else await t.hover();
      await pg.waitForTimeout(150);
      const s = await tip();
      const want = w < 900 && tech ? ['Videos and notes \u2192'] : [];
      if (!s.shown || !s.def || JSON.stringify(s.links) !== JSON.stringify(want)) fail(`tip ${w}px ${tech ? 'technique' : 'term'} ${await t.textContent()}: ${JSON.stringify(s)}`);
      if (w < 900 && tech && s.links.length) {
        await pg.locator('#tip a').click(); await pg.waitForTimeout(200);
        if (!(await pg.evaluate(() => document.getElementById('vd').open))) fail('tip: Videos and notes did not open the video window');
        await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
      }
      await pg.mouse.move(1, 1); await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
    }
    await pg.context().close();
  }
  return 'glossary popups';
}

// The Syllabus tab: everything about grades lives here, by stage, Iwama beside Kai, as technique cards whose
// ticks, videos and notes are the technique's own. Techniques open in the dialog; Back works across tabs.
async function checkSyllabus(b) {
  for (const w of [1400, 390]) {
    const pg = await fresh(b, w);
    const vis = () => pg.evaluate(() => ({ syl: !document.getElementById('syllabus').hidden, lib: !document.querySelector('.wrap').hidden,
      stage: document.querySelector('.syl-pills button.on')?.dataset.stage }));
    const moved = await pg.$$eval('main #grades, main #path, main .route, nav.side a[href^="#grades"], nav.side a[href^="#path"]', (l) => l.length);
    if (moved) fail('syllabus: grade or Steps content still in the Techniques tab');
    await pg.click('.tabsw button[data-tab=syl]');
    let v = await vis();
    if (!v.syl || v.lib) { fail(`syllabus ${w}px: tab did not switch`); await pg.context().close(); continue; }
    const r = await pg.evaluate(() => [...document.querySelectorAll('.syl-stage')].map((s) => ({
      n: s.dataset.stage, iw: s.querySelectorAll('.c-iw .syl-item').length, kai: s.querySelectorAll('.c-kai .syl-item').length })));
    const empty = r.filter((x) => x.n > 0 && x.n < 7 && (!x.iw || !x.kai)).map((x) => x.n);
    const items = r.reduce((a, x) => a + x.iw + x.kai, 0);
    const heads = await pg.$$eval('.syl-ch b', (l) => [...new Set(l.map((e) => e.textContent))].join());
    if (heads !== 'Iwama,Kai') fail(`syllabus: column headings are ${heads}`);
    const bare = await pg.$$eval('.syl-also-i', (l) => l.filter((e) => !e.querySelector('input[type=checkbox]')).length);
    if (bare) fail(`syllabus: ${bare} "Also at this stage" items without a checkbox`);
    if (r.length !== 8 || empty.length || items < 95) fail(`syllabus: ${r.length} panels, ${items} items, stages missing items ${JSON.stringify(empty)}`);
    await pg.click('.syl-pills button[data-stage="2"]');
    if ((await vis()).stage !== '2' || (await pg.locator('#syllabus-2').isHidden())) fail(`syllabus ${w}px: stage pill did not switch`);
    const ov = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (ov > 1) fail(`syllabus ${w}px: page scrolls sideways by ${ov}px`);
    const card = pg.locator('#syllabus-2 .c-iw .syl-item').filter({ has: pg.locator('.syl-t[data-tech="ikkyo"]') });
    const c = await card.evaluate((e) => ({ note: !!e.querySelector('.syl-note'), vids: e.querySelectorAll('.syl-vl .vid').length,
      iwOnly: [...e.querySelectorAll('.syl-vl .vid')].every((x) => x.classList.contains('vid-iw')), left: e.querySelector('.syl-row .tc-n b').textContent,
      marks: e.querySelectorAll('.syl-row .tc-m i.tcm-p').length, go: e.querySelector('.syl-row .tc-go').textContent }));
    if (c.note || c.vids !== 3 || !c.iwOnly || c.left !== `${c.marks} to watch` || c.marks < 3 || c.go !== '\u25b6 Watch') fail(`syllabus: ikkyo card ${JSON.stringify(c)}`);
    if (w > 900) {
      await lv(card.locator('input'), 1);
      if (!(await pg.locator('#techniques .happy input[data-techs="ikkyo"]').isChecked())) fail('syllabus: card tick not shared with the technique');
      // the technique's name opens the dialog
      await card.locator('.syl-t').click();
      let d = await pg.evaluate(() => ({ open: document.getElementById('vd').open, head: document.querySelector('.vd-lh')?.textContent || '',
        note: !!document.querySelector('.vd-info .syl-note'), tabs: [...document.querySelectorAll('.vd-tabs button')].map((x) => x.textContent) }));
      if (!d.open || !/^All videos for ikkyo/.test(d.head)) fail(`syllabus: name did not open the technique ${JSON.stringify(d)}`);
      // marking a video updates the card: one fewer to watch, its mark in the row and in front of the video
      await pg.click('.vd-marks button[data-s=s]'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
      const after = await card.evaluate((e) => ({ left: e.querySelector('.syl-row .tc-n b').textContent, sub: e.querySelector('.syl-row .tc-n span').textContent,
        star: e.querySelectorAll('.syl-row .tc-m i.tcm-s').length, grade: e.closest('.syl-grade').querySelector('.syl-gv')?.textContent || '' }));
      if (after.left !== `${c.marks - 1} to watch` || after.star !== 1 || !/^1 viewed · 1 favourite/.test(after.sub) || !/videos? to watch$/.test(after.grade)) fail(`syllabus: card after marking a video ${JSON.stringify(after)}`);
      // Watch opens the next video not yet viewed
      await card.locator('.syl-row .tc-go').click(); await pg.waitForTimeout(200);
      const wd = await pg.evaluate(() => ({ open: document.getElementById('vd').open, note: !!document.querySelector('.vd-info .syl-note'), on: document.querySelector('.vd-marks button.on')?.dataset.s || '' }));
      if (!wd.open || wd.on) fail(`syllabus: Watch should open an unmarked video ${JSON.stringify(wd)}`);
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
      // a card's video opens the dialog with only the technique tab
      await card.locator('.syl-vl a.yt').first().click();
      d = await pg.evaluate(() => ({ open: document.getElementById('vd').open, tabs: [...document.querySelectorAll('.vd-tabs button')].map((x) => x.textContent) }));
      if (!d.open || d.tabs.some((t) => /section/i.test(t))) fail(`syllabus: card video dialog ${JSON.stringify(d)}`);
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
      // a glossary term that names a technique opens it too
      const term = await pg.evaluate(() => [...document.querySelectorAll('#syllabus-2 a.term')].filter((a) => a.offsetParent).findIndex((a) => TECHNAMES[a.textContent.trim().toLowerCase()]));
      if (term >= 0) {
        await pg.locator('#syllabus-2 a.term:visible').nth(term).click();
        if (!(await pg.evaluate(() => document.getElementById('vd').open))) fail('syllabus: technique term did not open the dialog');
        await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
      }
      // the attack index's stage link goes to the stage; Back returns
      await pg.click('.tabsw button[data-tab=lib]');
      await pg.locator('#attacks td[data-label="Where"] a').first().click(); await pg.waitForTimeout(150);
      v = await vis();
      if (!v.syl || v.lib) fail('syllabus: attack index stage link did not open the Syllabus tab');
      await pg.goBack(); await pg.waitForTimeout(250);
      v = await vis();
      if (!v.lib || v.syl) fail(`syllabus: Back did not return to Techniques ${JSON.stringify(v)}`);
    }
    await pg.context().close();
  }
  const pg = await fresh(b);
  await pg.goto(url + '#syllabus-5');
  if (await pg.evaluate(() => document.querySelector('.syl-pills button.on')?.dataset.stage !== '5' || document.getElementById('syllabus').hidden)) fail('syllabus: #syllabus-5 did not open stage 5');
  await pg.context().close();
  return 'syllabus tab';
}

// The video dialog in history: opening is an entry (#video-<id>), Back closes it, Back after closing reopens it
// with the same video, tab and syllabus card; a #video-<id> address opens it on load.
async function checkDialogHistory(b) {
  const pg = await fresh(b);
  const st = () => pg.evaluate(() => ({ open: document.getElementById('vd').open, hash: location.hash,
    title: (/embed\/([\w-]{11})/.exec(document.querySelector('.vd-player iframe')?.src || '') || [])[1] || '', note: !!document.querySelector('.vd-info .syl-note'),
    syl: !document.getElementById('syllabus').hidden }));
  const step = async (f) => { await f(); await pg.waitForTimeout(250); return st(); };
  await pg.click('.tabsw button[data-tab=lib]');
  const link = pg.locator('#tech-ukemi ~ .tw a.yt').first();
  await link.scrollIntoViewIfNeeded();
  let s = await step(() => link.click());
  const t0 = s.title;
  if (!s.open || !/^#video-[\w-]{11}$/.test(s.hash)) fail(`history: opening a video did not give it an address ${JSON.stringify(s)}`);
  s = await step(() => pg.goBack());
  if (s.open || /video/.test(s.hash)) fail(`history: Back did not close the dialog ${JSON.stringify(s)}`);
  s = await step(() => pg.goForward());
  if (!s.open || s.title !== t0) fail(`history: Forward did not reopen the dialog ${JSON.stringify(s)}`);
  s = await step(() => pg.keyboard.press('Escape'));
  if (s.open || /video/.test(s.hash)) fail(`history: Escape left a video address ${JSON.stringify(s)}`);
  s = await step(() => pg.goBack());
  if (!s.open || s.title !== t0) fail(`history: Back after closing did not reopen the same video ${JSON.stringify(s)}`);
  // another video from the list: the entry follows it
  s = await step(() => pg.locator('.vd-g button:not(.on)').first().click());
  const t1 = s.title;
  await step(() => pg.locator('.vd-x').click());
  s = await step(() => pg.goBack());
  if (!s.open || s.title !== t1 || t1 === t0) fail(`history: reopened dialog is not on the video last played ${JSON.stringify({ t0, t1, s })}`);
  // from a syllabus card: reopens in the Syllabus tab
  await step(() => pg.keyboard.press('Escape'));
  await step(() => pg.click('.tabsw button[data-tab=syl]'));
  await step(() => pg.click('.syl-pills button[data-stage="2"]'));
  await step(() => pg.locator('#syllabus-2 .c-iw .syl-t[data-tech="ikkyo"]').first().click());
  await step(() => pg.keyboard.press('Escape'));
  s = await step(() => pg.goBack());
  if (!s.open || !s.syl) fail(`history: dialog from a syllabus card did not reopen in the Syllabus tab ${JSON.stringify(s)}`);
  // an address with #video-<id> opens it
  const id = await pg.evaluate(() => /v=([\w-]{11})/.exec(document.querySelector('#tech-ukemi ~ .tw .vid').dataset.u)[1]);
  await pg.goto(url + '#video-' + id); await pg.reload(); await pg.waitForTimeout(300);
  s = await st();
  if (!s.open) fail('history: a #video- address did not open the dialog on load');
  await pg.context().close();
  return 'dialog history';
}

// Recommended videos (data/picks.json): a muted star after every listing and in the dialog's list, first in their
// style's column, and Watch opens one first.
async function checkPicks(b) {
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|workers\.dev/, (r) => r.abort());
  await fakeYT(ctx);
  await ctx.addInitScript(() => { try { localStorage.setItem('aikido-welcome', '2'); localStorage.setItem('aikido-view', 'both'); } catch (e) {} });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => fail(`picks: page error: ${e.message}`));
  await pg.goto(url);
  const ids = await pg.evaluate(() => (document.body.dataset.picks || '').split(' ').filter(Boolean));
  if (!ids.length) { await ctx.close(); return 'picks (none listed)'; }
  const r = await pg.evaluate((ids) => {
    const P = new Set(ids), id = (v) => (v.dataset.u.match(/v=([\w-]{11})/) || [])[1];
    const vids = [...document.querySelectorAll('.vid[data-u]')];
    const nostar = vids.filter((v) => P.has(id(v)) && !v.querySelector(':scope > span.pick')).length;
    const stray = vids.filter((v) => !P.has(id(v)) && v.querySelector(':scope > span.pick')).length;
    // the first technique whose card lists a recommended video, for the Watch test
    const h = [...document.querySelectorAll('main h3[id^="tech-"]')].find((h) =>
      [...document.querySelectorAll(`#${h.id} ~ .tcx .vid, #${h.id} ~ .tw .vid`)].some((v) => P.has(id(v))));
    const tech = h ? h.id.slice(5) : null;
    return { nostar, stray, tech };
  }, ids);
  if (r.nostar || r.stray) fail(`picks: stars missing on ${r.nostar} listings, on ${r.stray} that aren't picks`);
  if (!r.tech) fail('picks: no technique lists a recommended video');
  else {
    await pg.click(`#tech-${r.tech} ~ .tcard .tc-go`); await pg.waitForTimeout(800);
    const v = await pg.evaluate(() => document.querySelector('#vd iframe')?.src.match(/embed\/([\w-]{11})/)?.[1]);
    if (!ids.includes(v)) fail(`picks: Watch on ${r.tech} opened ${v}, not a recommended video`);
    const st = await pg.locator('#vd .vd-g button.pick').count();
    if (!st) fail('picks: no star in the video window list');
  }
  await ctx.close();
  return 'recommended videos';
}

// Principles (44-principles.js): cards first on the Techniques tab; a card opens the reading panel with its statement,
// chips and numbered sources; a footnote number lights its note there and opens no tab; a chip opens the video window;
// a principle label in a technique's notes opens that principle; Esc closes; at 390px the panel fits the screen.
async function checkPrinciples(b) {
  for (const w of [1400, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 850 } });
    await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|workers\.dev/, (r) => r.abort());
    await fakeYT(ctx);
    await ctx.addInitScript(() => { try { localStorage.setItem('aikido-welcome', '2'); localStorage.setItem('aikido-view', 'both'); localStorage.setItem('aikido-tab', 'lib'); } catch (e) {} });
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => fail(`principles ${w}: page error: ${e.message}`));
    await pg.goto(url);
    const n = await pg.locator('main .pcard .pc-b').count();
    if (n < 10) fail(`principles ${w}: only ${n} cards`);
    const first = await pg.evaluate(() => { const m = document.querySelector('main'); const a = m.querySelector('#principles'), t = m.querySelector('#techniques'); return a && t && (a.compareDocumentPosition(t) & 4) ? 1 : 0; });
    if (!first) fail(`principles ${w}: not before the techniques`);
    await pg.locator('#pr-awase .pc-b').click(); await pg.waitForTimeout(200);
    const r = await pg.evaluate(() => { const d = document.getElementById('prd'); return d && { open: d.open, h: d.querySelector('h2').textContent, st: !!d.querySelector('.pr-st sup.fn a.fnr'), notes: d.querySelectorAll('.fnl li').length, chips: d.querySelectorAll('.chips a[data-tech]').length, wide: d.getBoundingClientRect().right - innerWidth }; });
    if (!r || !r.open || r.h !== 'Awase') fail(`principles ${w}: the Awase card didn't open its panel`);
    else {
      if (!r.st || !r.notes) fail(`principles ${w}: panel has no footnote or sources`);
      if (!r.chips) fail(`principles ${w}: panel has no technique chips`);
      if (r.wide > 1) fail(`principles ${w}: panel runs ${r.wide}px off the screen`);
      const pages = ctx.pages().length;
      await pg.locator('#prd .pr-st a.fnr').first().click(); await pg.waitForTimeout(200);
      if (ctx.pages().length !== pages) fail(`principles ${w}: a footnote opened a tab`);
      if (!(await pg.locator('#prd .fnl li.fn-hl').count())) fail(`principles ${w}: a footnote didn't light its note`);
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
      if (await pg.evaluate(() => document.getElementById('prd').open)) fail(`principles ${w}: Esc didn't close the panel`);
      await pg.locator('#pr-awase .pc-b').click(); await pg.waitForTimeout(200);
      await pg.locator('#prd .chips a[data-tech]').first().click(); await pg.waitForTimeout(600);
      if (!(await pg.evaluate(() => document.getElementById('vd').open))) fail(`principles ${w}: a chip didn't open the video window`);
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
      if (await pg.evaluate(() => document.getElementById('prd').open)) { await pg.keyboard.press('Escape'); await pg.waitForTimeout(150); }
    }
    if (w === 1400) {
      // a principle label in tai sabaki's notes
      const tag = await pg.evaluate(() => { const t = document.querySelector('main details.fnote .ptag[data-pr]'); if (!t) return null; t.closest('details').open = true; t.closest('.tcx') && t.closest('.tcx').classList.remove('tcx'); return t.dataset.pr; });
      if (!tag) fail('principles: no principle label in any technique notes');
      else {
        await pg.locator(`main details.fnote .ptag[data-pr="${tag}"]`).first().click(); await pg.waitForTimeout(200);
        const ok = await pg.evaluate((k) => { const d = document.getElementById('prd'); return d.open && d.dataset.pr === k; }, tag);
        if (!ok) fail(`principles: the ${tag} label didn't open its principle`);
      }
      // an address of a principle merged into another (#pr-hanmi) opens the one that took it in
      await pg.goto(url + '#pr-hanmi'); await pg.reload(); await pg.waitForTimeout(600);
      const mv = await pg.evaluate(() => { const d = document.getElementById('prd'); return d.open && d.dataset.pr === 'tai-sabaki' && location.hash === '#pr-tai-sabaki'; });
      if (!mv) fail("principles: #pr-hanmi didn't open Tai sabaki and hanmi");
    }
    const sw = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (sw > 0) fail(`principles ${w}: page scrolls sideways by ${sw}px`);
    await ctx.close();
  }
  return 'principles';
}

// Layers (44-principles.js): the video window, a principle's panel over it, and a Watch video's player over the panel.
// The top layer is what a click lands on (a backdrop click lands on its dialog). Esc and Back close only the top one.
async function checkLayers(b) {
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|workers\.dev/, (r) => r.abort());
  await fakeYT(ctx);
  await ctx.addInitScript(() => { try { localStorage.setItem('aikido-welcome', '2'); localStorage.setItem('aikido-view', 'both'); localStorage.setItem('aikido-tab', 'lib'); } catch (e) {} });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => fail(`layers: page error: ${e.message}`));
  await pg.goto(url);
  const at = () => pg.evaluate(() => { const top = document.elementFromPoint(40, 450)?.closest('dialog'); const vd = document.getElementById('vd'), pr = document.getElementById('prd');
    return { top: top ? top.id : '', vd: vd.open, solo: vd.classList.contains('vd-nolist'), pr: !!(pr && pr.open), prk: pr && pr.dataset.pr,
      v: document.querySelector('#vd iframe')?.src.match(/embed\/([\w-]{11})/)?.[1] || '', head: document.querySelector('#vd .vd-title')?.textContent || '' }; });
  const want = (name, got, exp) => { for (const k in exp) if (got[k] !== exp[k]) { fail(`layers: ${name}: ${k} is ${JSON.stringify(got[k])}, not ${JSON.stringify(exp[k])}`); return; } };
  const wait = (ms = 350) => pg.waitForTimeout(ms);
  // from the page: panel, then a Watch video plays on top of it, alone
  await pg.locator('#pr-awase .pc-b').click(); await wait();
  want('page → panel', await at(), { top: 'prd', pr: true, vd: false });
  const id1 = await pg.evaluate(() => document.querySelector('#prd .pr-vids .vid').dataset.u.match(/v=([\w-]{11})/)[1]);
  await pg.locator('#prd .pr-vids a.yt').first().click(); await wait(700);
  want('page → panel → video', await at(), { top: 'vd', vd: true, solo: true, pr: true, v: id1 });
  await pg.keyboard.press('Escape'); await wait();
  want('player closed by Esc', await at(), { top: 'prd', vd: false, pr: true });
  await pg.goBack(); await wait(700);
  want('Back to the player', await at(), { top: 'vd', solo: true, pr: true, v: id1 });
  await pg.goBack(); await wait(700);
  want('Back to the panel', await at(), { top: 'prd', vd: false, pr: true });
  await pg.keyboard.press('Escape'); await wait();
  want('panel closed by Esc', await at(), { top: '', vd: false, pr: false });
  // from the video window: tai sabaki, its notes' Grounding label, a Watch video, then back down the stack
  await pg.evaluate(() => document.querySelector('main .chips a[data-tech="tai-sabaki"]').click()); await wait(700);
  const tech = await at();
  want('technique window', tech, { top: 'vd', vd: true, solo: false });
  await pg.evaluate(() => { const t = document.querySelector('#vd details.tnote .ptag[data-pr="grounding"]'); t.closest('details').open = true; t.click(); }); await wait();
  want('video window → panel', await at(), { top: 'prd', pr: true, prk: 'grounding', vd: true, solo: false });
  const id2 = await pg.evaluate(() => document.querySelector('#prd .pr-vids .vid').dataset.u.match(/v=([\w-]{11})/)[1]);
  await pg.locator('#prd .pr-vids a.yt').first().click(); await wait(700);
  want('video window → panel → video', await at(), { top: 'vd', vd: true, solo: true, pr: true, v: id2 });
  await pg.locator('#vd .vd-x').click(); await wait(700);
  want('player closed by ✕', await at(), { top: 'prd', pr: true, vd: true, solo: false, head: tech.head });
  if (!(await pg.evaluate(() => /[?&]autoplay=0/.test(document.querySelector('#vd iframe')?.src || ''))))
    fail('layers: the technique video under the panel started playing again after the player closed');
  await pg.keyboard.press('Escape'); await wait();
  if (!(await pg.evaluate(() => /[?&]autoplay=0/.test(document.querySelector('#vd iframe')?.src || ''))))
    fail('layers: closing the panel set the technique video playing');
  await pg.goBack(); await wait(700);
  await pg.goBack(); await wait(700);
  want('Back to the player over the window', await at(), { top: 'vd', solo: true, pr: true, v: id2 });
  await pg.goBack(); await wait(700);
  want('Back to the panel over the window', await at(), { top: 'prd', pr: true, vd: true, solo: false, head: tech.head });
  await pg.goBack(); await wait(700);
  want('Back to the window', await at(), { top: 'vd', pr: false, vd: true, solo: false, head: tech.head });
  // a technique chip in the panel: the window switches to it; Back brings the panel back
  await pg.evaluate(() => { const t = document.querySelector('#vd details.tnote .ptag[data-pr="grounding"]'); t.closest('details').open = true; t.click(); }); await wait();
  await pg.evaluate(() => document.querySelector('#prd .chips a[data-tech]:not([data-tech="tai-sabaki"])').click()); await wait(700);
  const sw = await at();
  want('chip in the panel', sw, { top: 'vd', pr: false, vd: true, solo: false });
  if (sw.head === tech.head) fail('layers: a chip in the panel left the window on the same technique');
  await pg.goBack(); await wait(700);
  want('Back from the chip', await at(), { top: 'prd', pr: true, prk: 'grounding', vd: true, head: tech.head });
  await ctx.close();
  return 'principle layers';
}

// Unsure videos: a "?" after each listing (page and dialog title); clicking it copies the link and opens nothing.
async function checkUnsure(b) {
  const pg = await fresh(b);
  await pg.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const ids = await pg.evaluate(() => (document.body.dataset.unsure || '').split(' ').filter(Boolean));
  if (!ids.length) { await pg.context().close(); return 'unsure (none listed)'; }
  const miss = await pg.evaluate((ids) => ids.filter((id) => ![...document.querySelectorAll(`.vid[data-u*="v=${id}"]`)].some((v) => v.querySelector('button.unsure'))), ids);
  if (miss.length) fail(`unsure: ${miss.length} listed videos have no marker on the page`);
  const q = pg.locator('main .vid button.unsure:visible').first();
  const u = await q.evaluate((e) => e.closest('.vid').dataset.u);
  await q.scrollIntoViewIfNeeded(); await q.click(); await pg.waitForTimeout(150);
  const r = await pg.evaluate(async () => ({ clip: await navigator.clipboard.readText(), open: document.getElementById('vd').open, txt: document.querySelector('main button.unsure.done')?.textContent }));
  if (r.clip !== u || r.open || r.txt !== 'link copied') fail(`unsure: click did not copy the link only ${JSON.stringify(r)}`);
  await q.evaluate((e) => e.closest('.vid').querySelector('a.yt').click());
  if (!(await pg.locator('.vd-np .vd-q button.unsure').count())) fail('unsure: no marker on the Now playing line');
  await pg.context().close();
  return 'unsure markers';
}

// Sign-in and sync between two browsers, against a fake sync service (never the live one).
// Levels (Aware, Learning, Practising, Confident): set, step back, multi-technique items, dates, no due-a-revisit UI,
// old ticks carried into the diary, pill lines and grade counts, and the Progress tab.
async function checkLevels(b) {
  const pg = await fresh(b);
  await pg.evaluate(() => { localStorage.removeItem('aikido-log'); localStorage.setItem('aikido-chk-tech-kote-gaeshi', '1');
    localStorage.setItem('aikido-sync-ts', JSON.stringify({ 'aikido-chk-tech-kote-gaeshi': Date.now() - 40 * 864e5 })); });
  await pg.reload();
  const get = (k) => pg.evaluate((k) => localStorage.getItem('aikido-chk-tech-' + k), k);
  const log = () => pg.evaluate(() => JSON.parse(localStorage.getItem('aikido-log') || '[]'));
  const l0 = await log();
  if (!(l0.length === 1 && l0[0].v === 12 && l0[0].t < Date.now() - 39 * 864e5)) fail(`levels: old tick not carried into the diary ${JSON.stringify(l0)}`);
  const kg = pg.locator('#techniques .happy input[data-techs="kote-gaeshi"] ~ .lvl');
  if (!(await kg.evaluate((e) => e.dataset.lv === '2' && /^Learning 6 weeks ago$/.test(e.nextElementSibling.textContent)))) fail('levels: an old Learning tick should read "Learning 6 weeks ago"');
  // no revisit reminders anywhere: no due marks, confirm buttons, Look at this again card, Due tile or tab badge
  const noDue = async (where) => {
    const d = await pg.evaluate(() => ({ els: document.querySelectorAll('.due, .lvl-ok, .prog-rev, .prog-skip, .tab-n, .prog-tile.ld').length,
      words: /due a (revisit|look)|look at (this|it) again|still confident|again today/i.test(document.body.innerText) }));
    if (d.els || d.words) fail(`levels: due UI showing (${where}) ${JSON.stringify(d)}`);
  };
  await noDue('Techniques');
  await pg.click('.tabsw button[data-tab=prog]');
  if (!(await pg.locator('.prog-view button[data-view=tech].on').count())) fail('levels: Progress should open on Techniques');
  await noDue('Progress');
  await pg.click('.tabsw button[data-tab=lib]');
  const ik = pg.locator('#techniques .happy input[data-techs="ikkyo"]');
  // stored: Aware 'a', Learning '1', Practising '2', Confident '3'
  await lv(ik, 1); const a0 = await get('ikkyo');
  await lv(ik, 3); const a1 = await get('ikkyo');
  await lv(ik, 3); const a2 = await get('ikkyo');
  await lv(ik, 4); const a3 = await get('ikkyo');
  if (`${a0}${a1}${a2}${a3}` !== 'a213') fail(`levels: set / step back gave ${a0},${a1},${a2},${a3}`);
  const last = (await log()).pop();
  if (!(last.c === 0 && last.v === 14 && last.p === 12)) fail(`levels: diary entry ${JSON.stringify(last)}`);
  // an item about ikkyo, kote gaeshi and shiho nage shows the lowest, raises without lowering
  const multi = pg.locator('input[data-old^="path-i-can-do-the-iwama-ikkyo"]');
  const mlv = () => multi.locator('xpath=following-sibling::span[contains(@class,"lvl")][1]').getAttribute('data-lv');
  await pg.click('.tabsw button[data-tab=syl]'); await pg.click('.syl-pills button[data-stage="0"]');
  if ((await mlv()) !== '0') fail('levels: multi-technique item should show the lowest level');
  await lv(multi, 3);
  if (`${await get('ikkyo')}${await get('kote-gaeshi')}${await get('shiho-nage')}${await mlv()}` !== '3223') fail('levels: multi-technique item should raise without lowering');
  // pill lines and grade counts
  await pg.click('.tabsw button[data-tab=syl]'); await pg.click('.syl-pills button[data-stage="2"]');
  const pill = await pg.$eval('.syl-pills button[data-stage="2"]', (b) => [...b.querySelectorAll('.syl-p')].map((p) => parseFloat(p.style.width)));
  if (!(pill.length === 4 && pill[0] > 0 && pill[0] >= pill[1] && pill[1] >= pill[2] && pill[2] >= pill[3])) fail(`levels: pill lines ${pill}`);
  if (!(await pg.$$eval('#syllabus-2 .syl-n', (l) => l.some((n) => n.querySelectorAll('b').length === 4)))) fail('levels: grade counts should show four numbers');
  // the Progress tab: address, newest first, names open the dialog
  await pg.click('.tabsw button[data-tab=prog]');
  // by level, Aware first, each with the date it got there; a tile shows only its level; the full history is folded
  const pr = await pg.evaluate(() => ({ hash: location.hash, levels: [...document.querySelectorAll('.prog-lv-h b')].map((e) => e.textContent),
    first: document.querySelector('.prog-lv .prog-n')?.textContent, date: document.querySelector('.prog-lv .prog-ev .tm')?.textContent,
    names: [...document.querySelectorAll('#progress .prog-n')].map((e) => e.textContent).filter((t) => /Learning|Practising|Confident/.test(t)),
    days: document.querySelectorAll('.prog-hist .prog-day').length }));
  if (pr.hash !== '#progress' || pr.levels.join() !== 'Practising,Confident' || !pr.first || !/\d/.test(pr.date || '') || pr.names.length || pr.days !== 2)
    fail(`levels: Progress tab ${JSON.stringify(pr)}`);
  await pg.click('.prog-tile.l3');
  if ((await pg.$$eval('.prog-lv-h b', (l) => l.map((e) => e.textContent).join())) !== 'Practising') fail('levels: the Practising tile should show only Practising');
  await pg.click('.prog-tile.l3');
  await pg.locator('.prog-lv .prog-n').first().click(); await pg.waitForTimeout(300);
  if (!(await pg.evaluate(() => document.getElementById('vd').open))) fail('levels: a diary entry should open its dialog');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  if (!(await pg.evaluate(() => location.hash === '#progress' && !document.getElementById('progress').hidden))) fail('levels: closing the dialog should leave you on the Progress tab');
  // opened straight from its address
  await pg.goto(url + '#progress'); await pg.reload();
  if (!(await pg.locator('.prog-lv .prog-ev').count())) fail('levels: Progress tab empty when opened from #progress');
  await pg.context().close();
  return 'levels and progress';
}

// Help: the button by Sign in opens #help, its contents links stay on it, Back returns to where you were
async function checkHelp(b) {
  for (const w of [1400, 390]) {
    const pg = await fresh(b, w);
    await pg.click('.tabsw button[data-tab=syl]');
    await pg.click('#helpbtn');
    const s = await pg.evaluate(() => ({ hash: location.hash, help: !document.getElementById('help').hidden, syl: !document.getElementById('syllabus').hidden,
      wide: document.documentElement.scrollWidth > innerWidth + 1, on: document.getElementById('helpbtn').classList.contains('on') }));
    if (s.hash !== '#help' || !s.help || s.syl || s.wide || !s.on) fail(`help ${w}px: ${JSON.stringify(s)}`);
    if (!(await pg.locator('#help-feedback a[href^="mailto:barrie@tyger.com"]').count())) fail(`help ${w}px: no feedback email link`);
    await pg.click('.help-toc a[href="#help-levels"]'); await pg.waitForTimeout(300);
    if (await pg.evaluate(() => document.getElementById('help').hidden || document.getElementById('help-levels').getBoundingClientRect().top > 300)) fail(`help ${w}px: contents link did not go to Levels`);
    await pg.goBack(); await pg.goBack(); await pg.waitForTimeout(300);
    if (await pg.evaluate(() => document.getElementById('syllabus').hidden)) fail(`help ${w}px: Back should return to the Syllabus tab`);
    await pg.goto(url + '#help'); await pg.reload();
    if (await pg.evaluate(() => document.getElementById('help').hidden)) fail(`help ${w}px: #help did not open Help`);
    await pg.context().close();
  }
  return 'help';
}

// The secondary sections come from xref.html after the page has loaded (05-xref.js): they fill .xref with the stars,
// marks and search entries the rest of the page has; an address or a jump into them waits for them, then lands;
// a topic-row video opens in the video window; opened as a file (no fetch), the page works without them.
async function checkXref(b) {
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|workers\.dev/, (r) => r.abort());
  await ctx.addInitScript(() => { try { localStorage.setItem('aikido-welcome', '2'); localStorage.setItem('aikido-view', 'both'); } catch (e) {} });
  const errs = [];
  const watch = (pg) => { pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => m.type() === 'error' && !/fonts\.g|youtube|ytimg|workers\.dev/.test(m.text() + ' ' + (m.location()?.url || '')) && errs.push(m.text() + ' ' + (m.location()?.url || ''))); return pg; };
  let pg = watch(await ctx.newPage());
  // the first response holds none of it; the fragment fills .xref
  const first = await (await ctx.request.get(url)).text();
  if (/id="ref-seminars"/.test(first) || !/<div class="xref" data-src="xref\.html\?v=\w+"><\/div>/.test(first)) fail('xref: the page itself should have an empty .xref naming xref.html');
  await pg.goto(url);
  const f = await pg.evaluate(() => { const x = document.querySelector('#help .xref'), picks = new Set((document.body.dataset.picks || '').split(' ').filter(Boolean));
    const vids = [...x.querySelectorAll('.vid[data-u]')], want = vids.filter((v) => picks.has((v.dataset.u.match(/v=([\w-]{11})/) || [])[1])).length;
    return { ids: x.querySelectorAll('[id]').length, vids: vids.length, sem: !!x.querySelector('#ref-seminars ~ .sems .sem'), chan: !!x.querySelector('#chan-tae'),
      stars: x.querySelectorAll('.vid .pick').length, want, src: x.hasAttribute('data-src') }; });
  if (f.ids < 100 || f.vids < 400 || !f.sem || !f.chan || f.src || f.stars !== f.want) fail(`xref: .xref not filled as it should be ${JSON.stringify(f)}`);
  // a search hit inside it lands there, on About
  await pg.fill('#q', 'endorsed'); await pg.waitForTimeout(300);
  const hit = pg.locator('#dd li[role=option]:has-text("Sources and credits")').first();
  if (!(await hit.count())) fail('xref: search finds nothing in Sources and credits');
  else {
    await hit.dispatchEvent('mousedown'); await pg.waitForTimeout(300);
    const l = await pg.evaluate(() => { const el = document.getElementById(location.hash.slice(1)); return { help: !document.getElementById('help').hidden, inx: !!(el && el.closest('.xref')), top: el ? Math.round(el.getBoundingClientRect().top) : null }; });
    if (!l.help || !l.inx || !(l.top >= 0 && l.top < 400)) fail(`xref: search hit in Sources and credits did not land ${JSON.stringify(l)}`);
  }
  // a topic-row video opens in the video window
  await pg.evaluate(() => document.querySelector('#topics .vid a.yt').click()); await pg.waitForTimeout(400);
  if (!(await pg.evaluate(() => document.getElementById('vd').open))) fail('xref: a video in More videos by topic did not open the video window');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
  // a #video- address for a video listed only in there opens it once the fragment is in
  const only = await pg.evaluate(() => { const out = new Set([...document.querySelectorAll('.wrap .vid[data-u], #syllabus .vid[data-u]')].map((v) => v.dataset.u.match(/v=([\w-]{11})/)?.[1]));
    return [...document.querySelectorAll('.xref .vid[data-u]')].map((v) => v.dataset.u.match(/v=([\w-]{11})/)?.[1]).find((id) => id && !out.has(id)); });
  await pg.close();
  pg = watch(await ctx.newPage());
  await pg.goto(url + '#video-' + only); await pg.waitForTimeout(400);
  if (!only || !(await pg.evaluate((id) => document.getElementById('vd').open && (document.querySelector('#vd .vd-player iframe')?.src || '').includes(id), only))) fail(`xref: #video-${only} (only in the secondary sections) did not open`);
  await pg.close();
  // an address into it, as the page loads: About opens there once the fragment is in
  for (const h of ['ref-seminars', 'chan-tae', 'ref-footwork-entering-and-turning']) {
    pg = watch(await ctx.newPage());
    await pg.goto(url + '#' + h); await pg.waitForTimeout(400);
    const l = await pg.evaluate((h) => { const el = document.getElementById(h); return { help: !document.getElementById('help').hidden, top: el ? Math.round(el.getBoundingClientRect().top) : null }; }, h);
    if (!l.help || !(l.top >= 0 && l.top < 300)) fail(`xref: loading #${h} did not land there ${JSON.stringify(l)}`);
    await pg.close();
  }
  // a jump before it has arrived (held back for a second) waits for it, then lands; Back returns
  await ctx.route(/xref\.html/, async (r) => { await new Promise((z) => setTimeout(z, 1000)); await r.continue(); });
  pg = watch(await ctx.newPage());
  await pg.gotoRaw(url); await pg.click('#helpbtn');
  const early = await pg.evaluate(() => !!document.querySelector('.xref[data-src]'));
  await pg.click('.help-toc2 a[href="#ref-video-channels"]');
  await pg.waitForFunction(() => !document.querySelector('.xref[data-src]'), null, { timeout: 10000 }).catch(() => {}); await pg.waitForTimeout(300);
  const j = await pg.evaluate(() => { const el = document.getElementById('ref-video-channels'); return { hash: location.hash, top: el ? Math.round(el.getBoundingClientRect().top) : null }; });
  if (!early || j.hash !== '#ref-video-channels' || !(j.top >= 0 && j.top < 300)) fail(`xref: a jump before the fragment arrived did not land ${JSON.stringify({ early, ...j })}`);
  await pg.goBack(); await pg.waitForTimeout(300);
  if ((await pg.evaluate(() => location.hash)) !== '#help') fail('xref: Back after a waiting jump should return to About');
  await pg.close();
  await ctx.close();
  if (errs.length) fail(`xref: console errors ${errs.slice(0, 3).join(' | ')}`);
  // opened as a file there's nothing to fetch: no errors, About and search still work without the sections
  const c2 = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await c2.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|workers\.dev/, (r) => r.abort());
  await c2.addInitScript(() => { try { localStorage.setItem('aikido-welcome', '2'); } catch (e) {} });
  const e2 = [];
  pg = await c2.newPage();
  pg.on('pageerror', (e) => e2.push(e.message)); pg.on('console', (m) => m.type() === 'error' && !/fonts\.g|youtube|ytimg|workers\.dev/.test(m.text() + ' ' + (m.location()?.url || '')) && e2.push(m.text() + ' ' + (m.location()?.url || '')));
  await pg.goto(fileUrl + '#ref-seminars'); await pg.waitForTimeout(500);
  await pg.click('#helpbtn'); await pg.click('.help-toc2 a[href="#ref"]'); await pg.waitForTimeout(200);
  await pg.fill('#q', 'ikkyo'); await pg.waitForTimeout(300);
  const nf = await pg.evaluate(() => ({ help: !document.getElementById('help').hidden, empty: !document.querySelector('.xref').children.length, dd: document.querySelectorAll('#dd li[role=option]').length }));
  if (e2.length || !nf.help || !nf.empty || !nf.dd) fail(`xref: as a file, without the sections ${JSON.stringify({ ...nf, errs: e2.slice(0, 3) })}`);
  await c2.close();
  return 'secondary sections from xref.html';
}

// Seminars: Reference > Seminars lists classes with chapters; a chapter time opens its class at that moment with
// the chapter list beside it; a technique's video window lists its seminar moments ("In seminars").
async function checkSeminars(b) {
  const pg = await fresh(b);
  const src = () => pg.evaluate(() => document.querySelector('#vd .vd-player iframe')?.src || '');
  const n = await pg.$$eval('#ref-seminars ~ .sems .sem', (l) => l.length);
  if (n < 5) fail(`seminars: only ${n} seminars in Reference`);
  const a = pg.locator('.sems a.semt').nth(3);
  const [v, t] = [await a.getAttribute('data-v'), await a.getAttribute('data-t')];
  await pg.click('#helpbtn'); await pg.waitForTimeout(200); await a.scrollIntoViewIfNeeded(); // Reference is at the end of About
  await pg.locator('.sems .sem-ch').first().locator('summary').click(); await a.click(); await pg.waitForTimeout(300);
  const s1 = await src();
  if (!s1.includes('/embed/' + v) || !s1.includes('start=' + t)) fail(`seminars: chapter link should start ${v} at ${t}: ${s1}`);
  const ch = await pg.evaluate(() => ({ shown: !document.querySelector('#vd .vd-chap').hidden, n: document.querySelectorAll('#vd .vd-chap-l button').length,
    now: document.querySelector('#vd .vd-chap-now')?.textContent || '', on: document.querySelector('#vd .vd-chap-l button.on')?.dataset.i }));
  if (!ch.shown || ch.n < 2 || !/^Chapter 4 of /.test(ch.now) || ch.on !== '3') fail(`seminars: chapter bar under the video ${JSON.stringify(ch)}`);
  const inl = await pg.evaluate(() => { const c = document.querySelector('#vd .vd-chap'), p = c.previousElementSibling;
    return { inList: c.classList.contains('in-list') && !!c.closest('.vd-list'), under: p?.classList.contains('on') && p.dataset.u.includes(c.closest('#vd') && /embed\/([\w-]{11})/.exec(document.querySelector('#vd iframe').src)[1]) }; });
  if (!inl.inList || !inl.under) fail(`seminars: chapters should sit under the playing class in the list ${JSON.stringify(inl)}`);
  // the heading folds it shut, and it stays shut for the next class
  await pg.click('#vd .vd-chap-now'); await pg.waitForTimeout(100);
  if (await pg.evaluate(() => document.querySelector('#vd .vd-chap').open)) fail('seminars: clicking the chapter heading should fold it');
  await pg.evaluate(() => [...document.querySelectorAll('#vd .vd-g button[data-u]')].find((x) => !x.classList.contains('on')).click()); await pg.waitForTimeout(300);
  if (await pg.evaluate(() => { const c = document.querySelector('#vd .vd-chap'); return !c.hidden && c.open; })) fail('seminars: chapters folded shut should stay shut for the next class');
  await pg.keyboard.press('Escape');
  await pg.click('.tabsw button[data-tab=lib]'); await pg.waitForTimeout(200); // back from About to Techniques
  await pg.evaluate(() => document.querySelector('#tech-shiho-nage ~ .tw a.yt').scrollIntoView());
  await pg.locator('#tech-shiho-nage ~ .tw a.yt').first().click(); await pg.waitForTimeout(300);
  const sm = pg.locator('#vd .vd-sems .vd-sm');
  if (!(await sm.count())) fail('seminars: shiho nage should list moments in seminars');
  else {
    // a moment whose class has chapters: they fold open right under that moment, in the list, as a column
    const k = await pg.evaluate(() => [...document.querySelectorAll('#vd .vd-sems .vd-sm')].findIndex((b) => {
      const v = document.querySelector(`.sems .vid[data-sem="${b.dataset.v}"]`); return v && v.parentNode.querySelector('.sem-ch a.semt'); }));
    await sm.nth(Math.max(k, 0)).click(); await pg.waitForTimeout(300);
    if (!/start=\d+/.test(await src())) fail('seminars: a seminar moment should play from its time');
    if (k >= 0) {
      const m = await pg.evaluate(() => { const c = document.querySelector('#vd .vd-chap'), p = c.previousElementSibling;
        return { shown: !c.hidden, inSems: !!c.closest('.vd-list .vd-sems'), left: !!c.closest('.vd-left') && !c.closest('.vd-list'), under: !!p && p.classList.contains('vd-sm') && p.classList.contains('on'),
          column: getComputedStyle(c.querySelector('.vd-chap-l')).flexDirection, inRight: document.getElementById('vd').classList.contains('layout-e') ? !!c.closest('.vd-right') : true }; });
      if (!m.shown || !m.inSems || m.left || !m.under || m.column !== 'column' || !m.inRight) fail(`seminars: chapters from an In seminars moment should fold open under it in the list ${JSON.stringify(m)}`);
    } else fail('seminars: no In seminars moment with chapters to test');
  }
  await pg.context().close();
  // while it plays, the guide moves on to the next chapter by itself
  const pp = await fresh(b, 1400, null, true);
  const t2 = await pp.evaluate(() => { const s = [...document.querySelectorAll('.sems .vid[data-sem]')].find((v) => { const t = [...v.parentNode.querySelectorAll('.sem-ch a.semt')].map((a) => +a.dataset.t); return t.length > 2 && t[0] === 0 && t[1] > 2 && t[1] < 25; });
    if (!s) return 0; s.querySelector('a.yt').click(); return +s.parentNode.querySelectorAll('.sem-ch a.semt')[1].dataset.t; });
  if (!t2) fail('seminars: no class with an early second chapter to test with');
  else {
    await pp.waitForTimeout(1000);
    const c1 = await pp.textContent('#vd .vd-chap-now');
    await pp.waitForTimeout(t2 * 1000 + 500);
    const c2 = await pp.textContent('#vd .vd-chap-now');
    if (!/^Chapter 1 of/.test(c1) || !/^Chapter 2 of/.test(c2)) fail(`seminars: the chapter guide should move on as the video plays: ${c1} then ${c2}`);
  }
  await pp.context().close();
  return 'seminars and chapters';
}

async function checkSync(b) {
  const users = {}, sessions = {}, ticks = {}, events = {};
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
      if (!('events' in body)) return send(200, { name, ticks: ticks[name] });
      const ev = (events[name] ||= []);
      for (const e of body.events) if (!ev.some((x) => x[0] === e[0] && x[3] === e[3] && x[4] === e[4])) ev.push(e);
      return send(200, { name, ticks: ticks[name], events: ev.slice(body.seq || 0), seq: ev.length });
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
  const a = await fresh(b, 1400, fake), c = await fresh(b, 390, fake, true);
  await lv(happy(a, 'sankyo'), 1);
  if (!/New account/.test(await signin(a, 'Tester', 'pass1'))) fail('sync: new account not created');
  if (!/^✓?\s*tester$|tester/.test(await a.textContent('#acct'))) fail('sync: button does not show the name');
  if (!/Signed in/.test(await signin(c, 'tester', 'pass1'))) fail('sync: second device could not sign in');
  if (!(await happy(c, 'sankyo').isChecked())) fail('sync: tick made before signing in did not reach the second device');
  await lv(happy(c, 'sankyo'), 0); await lv(happy(c, 'yonkyo'), 1); await c.waitForTimeout(800);
  // a video status set on one device reaches the other
  const v = c.locator('#tech-ikkyo ~ .tw a.yt').first(); const vid = (await v.getAttribute('href')).match(/v=([\w-]{11})/)[1];
  await v.scrollIntoViewIfNeeded(); await v.click(); await c.click('.vd-marks button[data-s=s]'); await c.waitForTimeout(10500); await c.keyboard.press('Escape'); // viewed after 10 seconds
  await c.waitForTimeout(800);
  await a.reload(); await a.waitForTimeout(600);
  if (await a.evaluate((id) => document.querySelector(`.vid[data-u*="v=${id}"]`).dataset.vs, vid) !== 's') fail('sync: video status did not reach the other device');
  // so does viewing it (Viewed on the Progress tab)
  if (await a.evaluate((id) => localStorage.getItem('aikido-seen-' + id), vid) !== 'v') fail('sync: a viewed video did not reach the other device');
  if ((await happy(a, 'sankyo').isChecked()) || !(await happy(a, 'yonkyo').isChecked())) fail('sync: changes on the second device did not reach the first');
  // the diary travels too, each entry once
  const log = await a.evaluate(() => JSON.parse(localStorage.getItem('aikido-log')));
  const ids = log.map((e) => e.k + e.t + e.c);
  if (!log.some((e) => e.k === 'aikido-chk-tech-yonkyo' && e.v === 11) || new Set(ids).size !== ids.length) fail(`sync: diary not merged once ${JSON.stringify(log)}`);
  const d = await fresh(b, 1400, fake);
  if (!/password is wrong/.test(await signin(d, 'tester', 'nope1'))) fail('sync: wrong password accepted');
  await a.click('#acct'); await a.click('#acctbox .signout');
  if ((await a.textContent('#acct')).trim() !== 'Sign in' || !(await happy(a, 'yonkyo').isChecked())) fail('sync: sign out should keep ticks and show Sign in');
  for (const p of [a, c, d]) await p.context().close();
  return 'sign-in and sync';
}
for (const f of fails) console.log('FAIL ' + f);
process.exit(fails.length ? 1 : 0);
