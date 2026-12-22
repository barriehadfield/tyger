// Two tabs: Techniques (menu on the left, everything in <main>) and Syllabus (#syllabus, by grade).
// Any jump to something in the other tab switches tab (flash() calls showTab), and every switch goes into the
// browser history with the scroll position, so Back returns to the tab and place you came from.
// A click on any technique (a name, a chip, a term) opens its videos in the dialog instead of jumping.
var TAB = 'lib',
  tabY = { lib: 0, syl: 0 },
  SYLL = document.getElementById('syllabus'),
  WRAP = document.querySelector('.wrap'),
  tabBtns = document.querySelectorAll('.tabsw button'),
  openTech = null; // set by the video dialog: openTech(technique key, 'iw' | 'kai', element clicked)
function showTab(t) {
  if (!SYLL || t === TAB) return;
  tabY[TAB] = window.scrollY;
  TAB = t;
  WRAP.hidden = t !== 'lib';
  SYLL.hidden = t !== 'syl';
  document.body.classList.toggle('tab-syl', t === 'syl');
  tabBtns.forEach(function (b) {
    b.classList.toggle('on', b.dataset.tab === t);
  });
  store.set('aikido-tab', t);
}
function goTab(t) {
  if (t === TAB) return window.scrollTo(0, 0);
  var from = TAB,
    y0 = window.scrollY;
  showTab(t);
  var y = tabY[t];
  if (canHist) {
    try {
      history.replaceState({ y: y0, tab: from }, '');
      history.pushState(
        { y: y, tab: t },
        '',
        t === 'syl' ? '#syllabus-' + STAGE : location.pathname + location.search
      );
    } catch (_) {
      canHist = false;
    }
  }
  window.scrollTo(0, y);
}
tabBtns.forEach(function (b) {
  b.onclick = function () {
    goTab(b.dataset.tab);
  };
});

// Syllabus: one stage at a time (#syllabus-N), chosen with the pills.
var STAGE = 1,
  sylPills = SYLL ? SYLL.querySelectorAll('.syl-pills button') : [];
function showStage(n, quiet) {
  STAGE = +n;
  sylPills.forEach(function (b) {
    var on = +b.dataset.stage === STAGE;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on);
  });
  SYLL.querySelectorAll('.syl-stage').forEach(function (s) {
    s.hidden = +s.dataset.stage !== STAGE;
  });
  store.set('aikido-stage', String(STAGE));
  if (!quiet && canHist && TAB === 'syl') {
    try {
      history.replaceState({ y: 0, tab: 'syl' }, '', '#syllabus-' + STAGE);
    } catch (_) {}
  }
}
function ytId(u) {
  var m = /[?&]v=([\w-]{11})/.exec(u || '');
  return m && m[1];
}
// ticked count per grade, a progress line under each pill, and videos watched per card
function paintSyl() {
  if (!SYLL) return;
  SYLL.querySelectorAll('.syl-grade').forEach(function (g) {
    var all = g.querySelectorAll('input'),
      n = g.querySelector('.syl-n');
    if (n && all.length) n.textContent = g.querySelectorAll('input:checked').length + ' of ' + all.length;
  });
  SYLL.querySelectorAll('.syl-pills button').forEach(function (b) {
    var s = document.getElementById('syllabus-' + b.dataset.stage),
      all = s.querySelectorAll('input').length,
      done = s.querySelectorAll('input:checked').length,
      p = b.querySelector('.syl-p');
    if (p) p.style.width = all ? 'calc((100% - 28px) * ' + done / all + ')' : '0';
    b.classList.toggle('done', !!all && done === all);
  });
  SYLL.querySelectorAll('.syl-vids[data-ids]').forEach(function (v) {
    var ids = v.dataset.ids.split(' '),
      seen = ids.filter(function (id) {
        return vstatus(id);
      }).length,
      p = v.closest('.syl-item').querySelector('.syl-prog');
    p.textContent = ids.length ? seen + ' of ' + ids.length + ' watched' : '';
    p.classList.toggle('all', !!ids.length && seen === ids.length);
  });
}
// the technique's videos, as listed under it in Techniques
function techVids(key) {
  var h = document.getElementById('tech-' + key),
    e = h && h.nextElementSibling;
  while (e && !e.classList.contains('tw') && !/^H[123]$/.test(e.tagName)) e = e.nextElementSibling;
  return e && e.classList.contains('tw') ? [].slice.call(e.querySelectorAll('.vid')) : [];
}
// a card's videos: the ones the stage table picks for it, then the technique's other videos in that style.
// The first three show; the rest are a click away in the dialog.
function fillCard(box) {
  var key = box.dataset.tech,
    c = box.dataset.c,
    pref = box.querySelector('.syl-pref'),
    seen = {},
    list = [];
  [].slice
    .call(pref.querySelectorAll('.vid'))
    .concat(
      techVids(key).filter(function (v) {
        return v.classList.contains('vid-' + c);
      })
    )
    .forEach(function (v) {
      var id = ytId(v.dataset.u);
      if (!id || seen[id]) return;
      seen[id] = 1;
      list.push(v);
    });
  pref.remove();
  box.dataset.ids = Object.keys(seen).join(' ');
  var shown = document.createElement('div');
  shown.className = 'syl-vl';
  list.slice(0, 3).forEach(function (v) {
    var x = v.closest('.syl-vids') ? v : v.cloneNode(true);
    x.removeAttribute('id');
    shown.appendChild(x);
  });
  box.appendChild(shown);
  var total = techVids(key).length,
    more = Math.max(0, list.length - 3),
    other = total - list.length;
  if (more || other > 0) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'syl-more';
    b.dataset.tech = key;
    b.textContent =
      (more ? '+ ' + more + ' more' : '') +
      (more && other > 0 ? ', ' : '') +
      (other > 0 ? (more ? '' : 'No more here, ') + other + ' in other styles' : '');
    box.appendChild(b);
  }
  if (!list.length && !total) box.remove();
}
if (SYLL) {
  SYLL.querySelectorAll('.syl-vids').forEach(fillCard);
  sylPills.forEach(function (b) {
    b.onclick = function () {
      showStage(b.dataset.stage);
      window.scrollTo(0, 0);
    };
  });
  // start on the stage in the address (#syllabus-3), else the last one viewed, else the first not yet all ticked
  paintSyl();
  var hm = /^#syllabus(?:-(\d+))?$/.exec(location.hash),
    first = [].filter.call(sylPills, function (b) {
      return (
        !b.classList.contains('done') &&
        document.getElementById('syllabus-' + b.dataset.stage).querySelector('input')
      );
    })[0];
  showStage((hm && hm[1]) || store.get('aikido-stage') || (first ? first.dataset.stage : 0), true);
  var at = location.hash && document.getElementById(location.hash.slice(1));
  if (hm || (at && SYLL.contains(at)) || (!location.hash && store.get('aikido-tab') === 'syl'))
    showTab('syl');
  if (at && SYLL.contains(at) && !hm) {
    var st = at.closest('.syl-stage');
    if (st) showStage(st.dataset.stage, true);
  }
  // (after the browser's own jump to the #syllabus-N element)
  if (hm)
    window.addEventListener('load', function () {
      setTimeout(function () {
        window.scrollTo(0, 0);
      });
    });
  try {
    history.replaceState({ y: 0, tab: TAB }, '');
  } catch (_) {}
  // a #syllabus-N address typed or pasted into an open page
  window.addEventListener('hashchange', function () {
    var m = /^#syllabus(?:-(\d+))?$/.exec(location.hash);
    if (!m) return;
    if (m[1]) showStage(m[1], true);
    showTab('syl');
    window.scrollTo(0, 0);
  });
}

// Any technique opens the dialog: [data-tech] elements (chips, syllabus names, "+ more") and glossary terms that
// name a technique. On touch screens the first tap on a term still shows its popup. The side menu keeps jumping.
function techOf(el) {
  if (el.dataset.tech) return el.dataset.tech;
  return TECHNAMES[el.textContent.replace(/\s+/g, ' ').trim().toLowerCase()] || null;
}
document.addEventListener(
  'click',
  function (e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var el = e.target.closest('[data-tech], a.term');
    if (!el || el.closest('nav.side') || !openTech) return;
    var key = techOf(el);
    if (!key || !techVids(key).length) return;
    if (touch && el.classList.contains('term') && tipFor !== el) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    hideTip();
    var col = el.closest('.syl-col');
    openTech(key, col ? col.dataset.c : document.body.classList.contains('only-kai') ? 'kai' : 'iw', el);
  },
  true
);
