// Browser check for the built page, run by `check.py --browser` (or `node browser_check.mjs [page.html]`).
// Uses the installed Google Chrome. Exits 1 on any failure.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const file = process.argv[2] || path.join(import.meta.dirname, '..', '..', 'aikido', 'index.html');
const url = pathToFileURL(path.resolve(file)).href;
const fails = [];
// YouTube is blocked in the checks; this stands in for its iframe API: a player that is always playing
const FAKE_YT = `window.YT={Player:function(f,o){var t0=Date.now(),me=this;me.getDuration=function(){return 120};me.getCurrentTime=function(){return (Date.now()-t0)/1000};me.getPlayerState=function(){return 1};me.getPlaybackRate=function(){return 1};me.isMuted=function(){return false};['mute','unMute','pauseVideo','playVideo','seekTo','setPlaybackRate'].forEach(function(k){me[k]=function(){}});setTimeout(function(){o.events&&o.events.onReady&&o.events.onReady()},0)}};if(window.onYouTubeIframeAPIReady)window.onYouTubeIframeAPIReady();`;
const fakeYT = (ctx) => ctx.route(/youtube\.com\/iframe_api/, (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE_YT }));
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
  await pg.addInitScript(() => { try { localStorage.setItem('aikido-welcome', '1'); } catch (e) {} });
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
  // the Syllabus tab's checkboxes hide the other syllabus's columns there, and nothing anywhere else; one always stays ticked
  const pick = (v) => pg.evaluate((v) => { const bs = [...document.querySelectorAll('.syl-pick input')]; const want = (b) => v === 'both' || b.value === v; for (const b of bs) if (want(b) && !b.checked) b.click(); for (const b of bs) if (!want(b) && b.checked) b.click(); return bs.map((b) => b.checked); }, v);
  for (const v of ['iw', 'kai']) {
    await pick(v);
    const r = await pg.evaluate((v) => {
      const o = v === 'iw' ? 'kai' : 'iw';
      const main = [...document.querySelectorAll(`main .c-${o}, main .vid-${o}`)].filter((e) => e.offsetParent !== null).length;
      const syl = [...document.querySelectorAll(`#syllabus .syl-col.c-${o}`)].filter((e) => getComputedStyle(e).display !== 'none').length;
      const mine = [...document.querySelectorAll(`#syllabus .syl-col.c-${v}`)].filter((e) => getComputedStyle(e).display !== 'none').length;
      return [main, syl, mine];
    }, v);
    if (!r[0]) fail(`syllabus ${v}: the Techniques tab hid the other style's videos`);
    if (r[1] || !r[2]) fail(`syllabus ${v}: Syllabus tab columns wrong ${JSON.stringify(r)}`);
  }
  const last = await pg.evaluate(() => { const b = document.querySelector('.syl-pick input:checked'); b.click(); return [...document.querySelectorAll('.syl-pick input')].filter((x) => x.checked).length; });
  if (last !== 1) fail(`syllabus picker: unticking the last one left ${last} ticked`);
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
  done.push(await checkTicks(b), await checkDialog(b), await checkSyllabus(b), await checkDialogHistory(b), await checkUnsure(b), await checkLevels(b), await checkHelp(b), await checkSeminars(b), await checkStyleDefault(b), await checkWelcome(b), await checkChannel(b), await checkUsage(b), await checkCards(b), await checkVideoProgress(b), await checkSync(b));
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
  await pg.context().close();
  return 'videos in progress';
}
// the video window names the video's YouTube channel, linked to open in a new tab
async function checkChannel(b) {
  const pg = await fresh(b);
  await pg.locator('.vid a.yt').first().click();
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
async function checkCards(b) {
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|workers\.dev/, (r) => r.abort());
  await fakeYT(ctx);
  await ctx.addInitScript(() => { try { localStorage.setItem('aikido-welcome', '1'); localStorage.setItem('aikido-view', 'both'); } catch (e) {} });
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
  await lv(pg.locator('.vd-info .happy input'), 3);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  s1 = await st();
  if (s1.icons[1] !== 's' || s1.left !== `${nv - 2} to watch` || s1.sub !== '2 viewed \u00b7 1 favourite' || s1.lv !== 'Practised') fail(`cards: card did not follow the window ${JSON.stringify(s1)}`);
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
  // Sources and credits lists every video channel with its count; a video whose teacher's line isn't confirmed reads Aikido
  const chans = await pg.evaluate(() => ({ n: document.querySelectorAll('#ref-video-channels ~ .chans details.chan').length,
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
  await ctx.addInitScript(() => { try { localStorage.setItem('aikido-welcome', '1'); localStorage.setItem('aikido-view', 'both'); } catch (e) {} });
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
  const st = () => pg.evaluate(() => ({ open: document.getElementById('welcome').open, step: [...document.querySelectorAll('.wz-page')].findIndex((p) => !p.hidden),
    next: !document.querySelector('.wz-next').disabled, x: !document.querySelector('.wz-x').hidden }));
  let v = await st();
  if (!v.open || v.step !== 0 || !v.next || v.x) fail(`welcome: should open at step 1, with Next and no close button ${JSON.stringify(v)}`);
  for (let i = 0; i < 3; i++) { await pg.keyboard.press('Escape'); await pg.waitForTimeout(50); }
  if (!(await st()).open) fail('welcome: Esc closed it before the terms were accepted');
  const wide = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.getElementById('welcome').scrollWidth > document.getElementById('welcome').clientWidth + 1);
  if (wide) fail('welcome: wider than a 390px screen');
  // step 1: seven features, each with its demo; the channels one is still (12 channels), the syllabus one shows one at a time
  const f = await pg.evaluate(() => ({ n: document.querySelectorAll('.wz-feat .wz-demo').length, syl: document.querySelectorAll('[data-demo=syl] .wz-col.on').length, chips: document.querySelectorAll('[data-demo=lines] .wz-chip').length, marks: document.querySelectorAll('[data-demo=card] .wz-marks i').length }));
  // the scroll cue shows on landing, scrolls the page down when clicked, and goes once scrolled
  const cueOn = () => pg.evaluate(() => getComputedStyle(document.querySelector('.wz-cue')).opacity === '1' && !document.querySelector('.wz-cue').classList.contains('off'));
  if (!(await cueOn())) fail('welcome: no scroll cue on landing');
  await pg.evaluate(() => document.querySelector('.wz-cue button').click()); await pg.waitForTimeout(900); // it bobs, so Playwright's click would wait for it to stop
  if (!(await pg.evaluate(() => document.querySelector('.wz-body').scrollTop > 100))) fail('welcome: the scroll cue did not scroll down');
  if (await pg.evaluate(() => !document.querySelector('.wz-cue').classList.contains('off'))) fail('welcome: the scroll cue stayed after scrolling');
  if (f.n !== 7 || f.marks !== 8 || f.syl !== 1 || f.chips !== 12) fail(`welcome: feature demos ${JSON.stringify(f)}`);
  // the page behind the open welcome doesn't scroll
  if (await pg.evaluate(() => getComputedStyle(document.documentElement).overflow !== 'hidden')) fail('welcome: the page behind it can still scroll');
  await pg.mouse.wheel(0, 600); await pg.waitForTimeout(150);
  if (await pg.evaluate(() => scrollY > 0)) fail('welcome: the page behind it scrolled');
  // step 2: Next needs a choice; nothing is ticked to start with
  await pg.click('.wz-next');
  v = await st();
  if (v.step !== 1 || v.next) fail(`welcome: step 2 should need a syllabus ${JSON.stringify(v)}`);
  if (await pg.locator('.wz-opts input:checked').count()) fail('welcome: a syllabus was ticked before the visitor chose');
  let picks0;
  await pg.click('.wz-opt.kai');
  if (!(await st()).next) fail('welcome: Next still disabled with a syllabus chosen');
  // one choice only: ticking one clears the others
  await pg.click('.wz-opt.iw');
  picks0 = await pg.evaluate(() => [...document.querySelectorAll('.wz-opts input')].map((b) => b.value + (b.checked ? '+' : '-')).join(' '));
  if (picks0 !== 'iw+ kai- none-') fail(`welcome: choosing TAE should clear Kai: ${picks0}`);
  await pg.click('.wz-opt.kai');
  await pg.click('.wz-opt.none');
  let picks = await pg.evaluate(() => [...document.querySelectorAll('.wz-opts input')].map((b) => b.value + (b.checked ? '+' : '-')).join(' '));
  if (picks !== 'iw- kai- none+') fail(`welcome: No syllabus should clear the others: ${picks}`);
  await pg.click('.wz-opt.kai');
  picks = await pg.evaluate(() => [...document.querySelectorAll('.wz-opts input')].map((b) => b.value + (b.checked ? '+' : '-')).join(' '));
  if (picks !== 'iw- kai+ none-') fail(`welcome: a syllabus should clear No syllabus: ${picks}`);
  // step 3: Start needs the terms; Back goes back
  await pg.click('.wz-next');
  v = await st();
  if (v.step !== 2 || v.next) fail(`welcome: step 3 should need the terms ${JSON.stringify(v)}`);
  await pg.click('.wz-back');
  if ((await st()).step !== 1) fail('welcome: Back did not go back a step');
  await pg.click('.wz-next'); await pg.click('.wz-agree');
  if (!(await st()).next) fail('welcome: Start still disabled with the terms accepted');
  await pg.click('.wz-next');
  if ((await st()).open) fail('welcome: Start exploring did not close it');
  // the choice is set: saved, and the Syllabus tab shows only Kai
  const sylNow = () => pg.evaluate(() => [localStorage.getItem('aikido-view'), [...document.querySelectorAll('.syl-pick input')].map((b) => b.value + (b.checked ? '+' : '-')).join(' '),
    document.body.classList.contains('only-kai'), getComputedStyle(document.querySelector('.tabsw button[data-tab=syl]')).display !== 'none']);
  let sv = await sylNow();
  if (sv[0] !== 'kai' || sv[1] !== 'iw- kai+' || !sv[2] || !sv[3]) fail(`welcome: choosing Kai did not set the Syllabus tab ${JSON.stringify(sv)}`);
  await pg.reload();
  if ((await st()).open) fail('welcome: came back after being accepted');
  sv = await sylNow();
  if (sv[0] !== 'kai' || sv[1] !== 'iw- kai+') fail(`welcome: the Kai choice was not kept after a reload ${JSON.stringify(sv)}`);
  // reopened from Help: step 1, closable, and step 2 shows the current choice; choosing TAE there sets TAE only
  await pg.evaluate(() => document.querySelector('.wl-again').click());
  v = await st();
  if (!v.open || v.step !== 0 || !v.x) fail(`welcome: Help should reopen it at step 1, closable ${JSON.stringify(v)}`);
  await pg.click('.wz-next');
  const shown = await pg.evaluate(() => [...document.querySelectorAll('.wz-opts input')].map((b) => b.value + (b.checked ? '+' : '-')).join(' '));
  if (shown !== 'iw- kai+ none-') fail(`welcome: reopened, it should show the current choice, got ${shown}`);
  await pg.click('.wz-opt.iw'); await pg.click('.wz-next'); await pg.click('.wz-next');
  sv = await sylNow();
  if (sv[0] !== 'iw' || sv[1] !== 'iw+ kai-' || sv[2]) fail(`welcome: choosing TAE did not set TAE ${JSON.stringify(sv)}`);
  // No syllabus hides the Syllabus tab; Help's choice brings it back
  await pg.evaluate(() => document.querySelector('.wl-again').click());
  await pg.click('.wz-next'); await pg.click('.wz-opt.none'); await pg.click('.wz-next'); await pg.click('.wz-next');
  sv = await sylNow();
  if (sv[0] !== 'none' || sv[3]) fail(`welcome: No syllabus should hide the Syllabus tab ${JSON.stringify(sv)}`);
  const hs = await pg.evaluate(() => [...document.querySelectorAll('.help-syl input')].map((b) => b.value + (b.checked ? '+' : '-')).join(' '));
  if (hs !== 'iw- kai- none+') fail(`welcome: Help's syllabus choice should show No syllabus, got ${hs}`);
  await pg.evaluate(() => document.querySelector('.help-syl input[value=iw]').click());
  sv = await sylNow();
  if (sv[0] !== 'iw' || !sv[3] || sv[1] !== 'iw+ kai-') fail(`welcome: Help's choice should bring the Syllabus tab back ${JSON.stringify(sv)}`);
  await pg.evaluate(() => document.querySelector('.wl-again').click());
  await pg.keyboard.press('Escape');
  if ((await st()).open) fail('welcome: Esc should close it once accepted');
  await ctx.close();
  return 'welcome';
}
// a new visitor sees Iwama only
async function checkStyleDefault(b) {
  const ctx = await b.newContext();
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com|workers\.dev/, (r) => r.abort());
  const pg = await ctx.newPage();
  await pg.goto(url);
  const v = await pg.evaluate(() => [[...document.querySelectorAll('.syl-pick input')].map((b) => b.value + (b.checked ? '+' : '-')).join(' '), document.body.classList.contains('only-iw')]);
  if (v[0] !== 'iw+ kai-' || !v[1]) fail(`syllabus: a new visitor should get the TAE syllabus only ${JSON.stringify(v)}`);
  await ctx.close();
  return 'style default';
}
async function fresh(b, w = 1400, sync = null, yt = false) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 900, hasTouch: w < 900 });
  await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com/, (r) => r.abort());
  if (yt) await fakeYT(ctx);
  await ctx.route(/aikido-sync\.tyger\.workers\.dev/, sync || ((r) => r.abort()));
  // the checks expect both styles showing (a new visitor gets Iwama: checked in checkStyleDefault)
  // the technique detail behind the cards (main .tcx) is hidden; these checks drive its controls directly
  await ctx.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'main .tcx{display:revert!important}'; document.head.appendChild(s); }));
  await ctx.addInitScript(() => { try { if (!localStorage.getItem('aikido-view')) localStorage.setItem('aikido-view', 'both'); if (!localStorage.getItem('aikido-welcome')) localStorage.setItem('aikido-welcome', '1'); } catch (e) {} });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => fail(`${w}px: page error: ${e.message}`));
  await pg.goto(url);
  return pg;
}

// "Happy with it" ticks are shared: Steps items and rows, syllabus cards, the technique, the menu ✓ and the tally.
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
      await lv(pg.locator('.vd-info .happy input'), 1);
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
      // a video in a Steps practice row gets a technique tab and a "This row" tab
      await pg.goto(url + '#syllabus-0');
      const row = pg.locator('#path-step-1 ~ .tw tr').filter({ has: pg.locator('.vid + .vid, .vid ~ .vid') }).locator('a.yt').first();
      await row.scrollIntoViewIfNeeded(); await row.click(); s = await st();
      if (!(s.tabs.length >= 2 && s.tabs.includes('This row'))) fail(`dialog: Steps row video tabs ${JSON.stringify(s.tabs)}`);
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
    if (!c.note || c.vids !== 3 || !c.iwOnly || c.left !== `${c.marks} to watch` || c.marks < 3 || c.go !== '\u25b6 Watch') fail(`syllabus: ikkyo card ${JSON.stringify(c)}`);
    if (w > 900) {
      await lv(card.locator('input'), 1);
      if (!(await pg.locator('#techniques .happy input[data-techs="ikkyo"]').isChecked())) fail('syllabus: card tick not shared with the technique');
      // the technique's name opens the dialog, with this stage's notes
      await card.locator('.syl-t').click();
      let d = await pg.evaluate(() => ({ open: document.getElementById('vd').open, head: document.querySelector('.vd-lh')?.textContent || '',
        note: !!document.querySelector('.vd-info .syl-note'), tabs: [...document.querySelectorAll('.vd-tabs button')].map((x) => x.textContent) }));
      if (!d.open || !/^All videos for ikkyo/.test(d.head) || !d.note) fail(`syllabus: name did not open the technique with its stage notes ${JSON.stringify(d)}`);
      // marking a video updates the card: one fewer to watch, its mark in the row and in front of the video
      await pg.click('.vd-marks button[data-s=s]'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
      const after = await card.evaluate((e) => ({ left: e.querySelector('.syl-row .tc-n b').textContent, sub: e.querySelector('.syl-row .tc-n span').textContent,
        star: e.querySelectorAll('.syl-row .tc-m i.tcm-s').length, grade: e.closest('.syl-grade').querySelector('.syl-gv')?.textContent || '' }));
      if (after.left !== `${c.marks - 1} to watch` || after.star !== 1 || !/^1 viewed · 1 favourite/.test(after.sub) || !/videos? to watch$/.test(after.grade)) fail(`syllabus: card after marking a video ${JSON.stringify(after)}`);
      // Watch opens the next video not yet viewed, with the stage's notes
      await card.locator('.syl-row .tc-go').click(); await pg.waitForTimeout(200);
      const wd = await pg.evaluate(() => ({ open: document.getElementById('vd').open, note: !!document.querySelector('.vd-info .syl-note'), on: document.querySelector('.vd-marks button.on')?.dataset.s || '' }));
      if (!wd.open || !wd.note || wd.on) fail(`syllabus: Watch should open an unmarked video with the stage notes ${JSON.stringify(wd)}`);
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
  // from a syllabus card: reopens in the Syllabus tab with the card's stage notes
  await step(() => pg.keyboard.press('Escape'));
  await step(() => pg.click('.tabsw button[data-tab=syl]'));
  await step(() => pg.click('.syl-pills button[data-stage="2"]'));
  await step(() => pg.locator('#syllabus-2 .c-iw .syl-t[data-tech="ikkyo"]').first().click());
  await step(() => pg.keyboard.press('Escape'));
  s = await step(() => pg.goBack());
  if (!s.open || !s.note || !s.syl) fail(`history: dialog from a syllabus card did not reopen with its notes ${JSON.stringify(s)}`);
  // a link inside the dialog ("Open this technique on the page"): Back returns to the dialog
  s = await step(() => pg.locator('.vd-info > a.x').last().click());
  if (s.open) fail('history: the technique link did not close the dialog');
  s = await step(() => pg.goBack());
  if (!s.open || !s.note) fail(`history: Back from the technique link did not reopen the dialog ${JSON.stringify(s)}`);
  s = await step(() => pg.goForward());
  if (s.open || s.hash !== '#tech-ikkyo') fail(`history: Forward did not return to the technique ${JSON.stringify(s)}`);
  // an address with #video-<id> opens it
  const id = await pg.evaluate(() => /v=([\w-]{11})/.exec(document.querySelector('#tech-ukemi ~ .tw .vid').dataset.u)[1]);
  await pg.goto(url + '#video-' + id); await pg.reload(); await pg.waitForTimeout(300);
  s = await st();
  if (!s.open) fail('history: a #video- address did not open the dialog on load');
  await pg.context().close();
  return 'dialog history';
}

// Unsure videos: a "?" after each listing (page and dialog title); clicking it copies the link and opens nothing.
async function checkUnsure(b) {
  const pg = await fresh(b);
  await pg.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const ids = await pg.evaluate(() => (document.body.dataset.unsure || '').split(' ').filter(Boolean));
  if (!ids.length) { await pg.context().close(); return 'unsure (none listed)'; }
  const miss = await pg.evaluate((ids) => ids.filter((id) => ![...document.querySelectorAll(`.vid[data-u*="v=${id}"]`)].some((v) => v.querySelector('button.unsure'))), ids);
  if (miss.length) fail(`unsure: ${miss.length} listed videos have no marker on the page`);
  const q = pg.locator('main .vid button.unsure').first();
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
// Levels (Learnt, Practised, Confident): set, step back, multi-technique items, dates and due a revisit, the
// confirm button, old ticks carried into the diary, pill lines and grade counts, and the Progress tab.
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
  if (!(await kg.evaluate((e) => e.classList.contains('due') && e.dataset.lv === '2'))) fail('levels: an old Learnt tick should be Learnt and due a revisit');
  // the Progress tab points you to it: a count on the tab, then the oldest due, one at a time
  if ((await pg.textContent('.tabsw [data-tab=prog] .tab-n')) !== '1') fail('levels: the Progress tab should show 1 due');
  await pg.click('.tabsw button[data-tab=prog]');
  if (!(await pg.locator('.prog-view button[data-view=tech].on').count())) fail('levels: Progress should open on Techniques');
  if (!/kote gaeshi/.test(await pg.textContent('.prog-rev h2'))) fail('levels: Look at this again should show kote gaeshi');
  await pg.click('.prog-rev .lvl-ok');
  if (!/Nothing to look at again/.test(await pg.textContent('.prog-rev')) || (await pg.isVisible('.tabsw .tab-n'))) fail('levels: confirming should clear what is due');
  await pg.click('.tabsw button[data-tab=lib]');
  const ik = pg.locator('#techniques .happy input[data-techs="ikkyo"]');
  // stored: Aware 'a', Learnt '1', Practised '2', Confident '3'
  await lv(ik, 1); const a0 = await get('ikkyo');
  await lv(ik, 3); const a1 = await get('ikkyo');
  await lv(ik, 3); const a2 = await get('ikkyo');
  await lv(ik, 4); const a3 = await get('ikkyo');
  if (`${a0}${a1}${a2}${a3}` !== 'a213') fail(`levels: set / step back gave ${a0},${a1},${a2},${a3}`);
  const ok = pg.locator('#techniques .happy input[data-techs="ikkyo"] ~ .lvl-ok');
  if ((await ok.textContent()) !== 'Still confident') fail('levels: confirm button wording');
  await ok.click();
  const last = (await log()).pop();
  if (!(last.c === 1 && last.v === 14 && (await get('ikkyo')) === '3')) fail('levels: confirm should record without changing the level');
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
  // the Progress tab: address, due list, newest first, names open the dialog
  await pg.click('.tabsw button[data-tab=prog]');
  // by level, Aware first, each with the date it got there; a tile shows only its level; the full history is folded
  const pr = await pg.evaluate(() => ({ hash: location.hash, levels: [...document.querySelectorAll('.prog-lv-h b')].map((e) => e.textContent),
    first: document.querySelector('.prog-lv .prog-n')?.textContent, date: document.querySelector('.prog-lv .prog-ev .tm')?.textContent,
    names: [...document.querySelectorAll('#progress .prog-n')].map((e) => e.textContent).filter((t) => /Learnt|Practised|Confident/.test(t)),
    days: document.querySelectorAll('.prog-hist .prog-day').length }));
  if (pr.hash !== '#progress' || pr.levels.join() !== 'Practised,Confident' || !pr.first || !/\d/.test(pr.date || '') || pr.names.length || pr.days !== 2)
    fail(`levels: Progress tab ${JSON.stringify(pr)}`);
  await pg.click('.prog-tile.l3');
  if ((await pg.$$eval('.prog-lv-h b', (l) => l.map((e) => e.textContent).join())) !== 'Practised') fail('levels: the Practised tile should show only Practised');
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

// Seminars: Reference > Seminars lists classes with chapters; a chapter time opens its class at that moment with
// the chapter list beside it; a technique's video window lists its seminar moments ("In seminars").
async function checkSeminars(b) {
  const pg = await fresh(b);
  const src = () => pg.evaluate(() => document.querySelector('#vd .vd-player iframe')?.src || '');
  const n = await pg.$$eval('#ref-seminars ~ .sems .sem', (l) => l.length);
  if (n < 5) fail(`seminars: only ${n} seminars in Reference`);
  const a = pg.locator('.sems a.semt').nth(3);
  const [v, t] = [await a.getAttribute('data-v'), await a.getAttribute('data-t')];
  await pg.click('a[href="#ref-seminars"]'); await a.scrollIntoViewIfNeeded();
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
  await pg.evaluate(() => document.querySelector('#tech-shiho-nage ~ .tw a.yt').scrollIntoView());
  await pg.locator('#tech-shiho-nage ~ .tw a.yt').first().click(); await pg.waitForTimeout(300);
  const sm = pg.locator('#vd .vd-sems .vd-sm');
  if (!(await sm.count())) fail('seminars: shiho nage should list moments in seminars');
  else {
    await sm.first().click(); await pg.waitForTimeout(300);
    if (!/start=\d+/.test(await src())) fail('seminars: a seminar moment should play from its time');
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
