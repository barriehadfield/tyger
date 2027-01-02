// Principles, first on the Techniques tab (sitegen/principles.py, Barrie's option C, Jan 2027): a small card per
// principle; a card, or a principle's label in a technique's notes (.ptag), opens the reading panel (dialog#prd) with a
// copy of the principle's hidden entry (.prx). Footnote numbers (a.fnr) in a principle or a technique's notes scroll to
// their note in the same box and light it; their href is the source itself, for a modified click or no script.
//
// Layers (Barrie, Jan 2027), each a modal dialog opened over the last and each its own history entry, so ✕, Esc or
// Back closes only the top one:
//   1. the video window (#vd) with a technique or seminar;
//   2. the principle panel (#prd), over whatever is there;
//   3. the player: a video from the panel's Watch list plays in #vd in its list-free mode (80-video-dialog.js gives a
//      .prx video no tabs), opened over the panel. The video window under the panel closes while it plays and comes
//      back when it closes (PV.under), so the player keeps all the window's controls, marks and viewing rule.
// A technique chip in the panel closes the panel and switches the video window to that technique; Back brings the
// panel back. A history entry's state: vd (the video window), pr (the panel's principle), pv (vd is the player).
var PRD = null,
  PV = null, // while the player is up: {under: the video window's state under the panel, pr, back: the panel's address}
  vdMore = null, // added to the player's history entry (80-video-dialog.js vdSave)
  PRBACK = ''; // the address before the panel opened
function prDialog() {
  if (PRD) return PRD;
  PRD = document.createElement('dialog');
  PRD.id = 'prd';
  PRD.setAttribute('aria-labelledby', 'prd-h');
  PRD.innerHTML =
    '<button type="button" class="prd-x" aria-label="Close">✕</button><p class="prd-k">Principle</p>' +
    '<h2 id="prd-h"></h2><p class="prd-m"></p><div class="prd-b"></div>';
  document.body.appendChild(PRD);
  PRD.querySelector('.prd-x').addEventListener('click', function () {
    prLeave();
    PRD.close();
  });
  PRD.addEventListener('cancel', prLeave);
  PRD.addEventListener('click', function (e) {
    if (e.target === PRD) {
      prLeave();
      PRD.close();
    }
  });
  // a Watch video: the player layer, over the panel
  PRD.addEventListener(
    'click',
    function (e) {
      var a = e.target.closest && e.target.closest('.pr-vids a.yt');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      var all = [].slice.call(PRD.querySelectorAll('.pr-vids a.yt')),
        card = document.getElementById('pr-' + PRD.dataset.pr),
        orig = card && card.querySelectorAll('.prx .pr-vids a.yt')[all.indexOf(a)];
      if (!orig || orig.classList.contains('yt-out')) return; // plays only on YouTube: the link opens it there
      e.preventDefault();
      e.stopImmediatePropagation();
      PV = {
        under: vdNow(),
        at: vdTime(),
        pr: PRD.dataset.pr,
        back: location.pathname + location.search + location.hash
      };
      vdMore = { pr: PV.pr, pv: 1, under: PV.under, at: PV.at };
      if (PV.under) vdState(null); // the video window steps aside, so the player opens on top
      orig.click();
    },
    true
  );
  return PRD;
}
// the panel closed by hand: an entry for what was under it
function prLeave() {
  if (!canHist) return;
  try {
    history.pushState({ y: window.scrollY, tab: TAB, vd: vdNow() }, '', PRBACK);
  } catch (_) {}
}
function openPrinciple(key, quiet) {
  var card = document.getElementById('pr-' + key),
    x = card && card.querySelector('.prx');
  if (!x) return;
  var d = prDialog(),
    b = d.querySelector('.prd-b'),
    c = x.cloneNode(true);
  if (!quiet && canHist) {
    var st = { y: window.scrollY, tab: TAB, vd: vdNow(), pr: key };
    try {
      if (d.open) history.replaceState(st, '', '#pr-' + key);
      else {
        PRBACK = location.pathname + location.search + location.hash;
        history.pushState(st, '', '#pr-' + key);
      }
    } catch (_) {}
  }
  d.dataset.pr = key;
  d.querySelector('#prd-h').textContent = card.querySelector('.pc-n').textContent;
  d.querySelector('.prd-m').textContent = card.querySelector('.pc-m').textContent;
  c.hidden = false;
  c.querySelectorAll('[id]').forEach(function (e) {
    e.removeAttribute('id');
  });
  b.textContent = '';
  b.appendChild(c);
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  d.querySelector('.prd-x').focus();
}
// the player closed by hand (80-video-dialog.js): the panel again, over the video window it was opened from
function pvClosed() {
  var p = PV;
  PV = vdMore = null;
  setTimeout(function () {
    if (!p.under) return PRD.open || openPrinciple(p.pr, true);
    if (PRD.open) PRD.close();
    vdHold = { t: p.at };
    vdState(p.under);
    vdHold = null;
    openPrinciple(p.pr, true);
  });
}
// Back/Forward (45-jumps.js): put the layers back as the entry had them, bottom first
function prLayers(st) {
  var pr = st.pr;
  PV = st.pv ? { under: st.under || null, at: st.at || 0, pr: pr, back: '#pr-' + pr } : null;
  vdMore = st.pv ? { pr: pr, pv: 1, under: PV.under, at: PV.at } : null;
  if (PRD && PRD.open && (st.pv || !pr || PRD.dataset.pr !== pr || !vdSame(st.vd))) PRD.close();
  if (st.pv) {
    if (!PRD || !PRD.open) {
      vdState(null);
      openPrinciple(pr, true);
    }
    return vdState(st.vd);
  }
  // back under a panel from its player: the video window comes back paused, where it was
  if (pr && st.vd && !vdSame(st.vd)) vdHold = { t: st.at || 0 };
  if (vdState) vdState(st.vd);
  vdHold = null;
  if (pr && !(PRD && PRD.open)) openPrinciple(pr, true);
}
function vdSame(vd) {
  var n = vdNow();
  return JSON.stringify(n) === JSON.stringify(vd || null);
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.pc-b[data-pr], .ptag[data-pr]');
  if (!b) return;
  e.preventDefault();
  openPrinciple(b.dataset.pr);
});
// a technique chip in the panel: leave the panel for that technique's video window, which 48-syllabus.js opens
// next (this runs first: same phase, registered earlier)
document.addEventListener(
  'click',
  function (e) {
    if (PRD && PRD.open && e.target.closest && e.target.closest('#prd [data-tech]')) PRD.close();
  },
  true
);
// an address naming a principle (#pr-kihon) opens its panel; principles merged into others (Jan 2027) keep their addresses
var PR_MOVED = { hanmi: 'tai-sabaki', irimi: 'maai', relaxation: 'grounding' };
window.addEventListener('load', function () {
  var m = /^#pr-([\w-]+)$/.exec(location.hash);
  if (m && PR_MOVED[m[1]]) {
    m[1] = PR_MOVED[m[1]];
    try {
      history.replaceState(history.state, '', '#pr-' + m[1]);
    } catch (_) {}
  }
  var c = m && document.getElementById('pr-' + m[1]);
  if (c && c.classList.contains('pcard')) {
    c.scrollIntoView({ block: 'center' });
    openPrinciple(m[1], true);
    try {
      history.replaceState({ y: window.scrollY, tab: TAB, pr: m[1] }, '');
      PRBACK = location.pathname + location.search;
    } catch (_) {}
  }
});
document.addEventListener(
  'click',
  function (e) {
    var a = e.target.closest && e.target.closest('a.fnr');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var box = a.closest('.prx, .tnote'),
      li = box && box.querySelector('.fnl li[data-n="' + a.dataset.n + '"]');
    if (!li) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    var f = li.closest('details');
    if (f) f.open = true;
    li.scrollIntoView({ block: 'center' });
    li.classList.remove('fn-hl');
    void li.offsetWidth;
    li.classList.add('fn-hl');
  },
  true
);
