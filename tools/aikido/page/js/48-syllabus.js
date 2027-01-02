// Two tabs: Techniques (menu on the left, everything in <main>) and Syllabus (#syllabus, by grade).
// Any jump to something in the other tab switches tab (flash() calls showTab), and every switch goes into the
// browser history with the scroll position, so Back returns to the tab and place you came from.
// A click on any technique (a name, a chip, a term) opens its videos in the dialog instead of jumping.
var TAB = 'lib',
  tabY = { lib: 0, syl: 0, prog: 0, help: 0 },
  SYLL = document.getElementById('syllabus'),
  WRAP = document.querySelector('.wrap'),
  tabBtns = document.querySelectorAll('.tabsw button'),
  openTech = null, // set by the video dialog: openTech(technique key, 'iw' | 'kai', element clicked)
  openVid = null; // and openVid(video element, syllabus card): that video, as if clicked on the card
function showTab(t) {
  if (!SYLL || t === TAB) return;
  var PROG = document.getElementById('progress'),
    HELP = document.getElementById('help');
  tabY[TAB] = window.scrollY;
  TAB = t;
  WRAP.hidden = t !== 'lib';
  SYLL.hidden = t !== 'syl';
  if (PROG) PROG.hidden = t !== 'prog';
  // Help (#help, the button by Sign in) is shown like a tab, but isn't one of the three
  if (HELP) HELP.hidden = t !== 'help';
  var hb = document.getElementById('helpbtn');
  if (hb) hb.classList.toggle('on', t === 'help');
  // the side menu belongs to Techniques only
  document.body.classList.toggle('tab-syl', t !== 'lib');
  if (t === 'prog' && typeof paintProg === 'function') paintProg();
  tabBtns.forEach(function (b) {
    b.classList.toggle('on', b.dataset.tab === t);
  });
  if (t !== 'help') store.set('aikido-tab', t);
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
        t === 'syl'
          ? '#syllabus-' + STAGE
          : t === 'prog'
            ? '#progress'
            : t === 'help'
              ? '#help'
              : location.pathname + location.search
      );
    } catch (_) {
      canHist = false;
    }
  }
  window.scrollTo(0, y);
}
if (document.getElementById('helpbtn'))
  document.getElementById('helpbtn').onclick = function () {
    goTab('help');
  };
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
  // how many of these items have reached each level: [aware or above, learning or above, practising or above, confident]
  function counts(box) {
    var n = [0, 0, 0, 0],
      all = box.querySelectorAll('input.lvl-in');
    all.forEach(function (c) {
      var l = lvOf(c);
      for (var i = 0; i < l; i++) n[i]++;
    });
    return { n: n, all: all.length };
  }
  SYLL.querySelectorAll('.syl-grade').forEach(function (g) {
    var c = counts(g),
      el = g.querySelector('.syl-n');
    if (!el || !c.all) return;
    el.innerHTML = '';
    c.n.forEach(function (v, i) {
      var b = document.createElement('b');
      b.className = 'l' + (i + 1);
      b.title = v + ' ' + LVNAME[i + 1].toLowerCase() + (i < NLV - 1 ? ' or above' : '');
      b.textContent = v;
      el.appendChild(b);
      el.appendChild(document.createTextNode(i < NLV - 1 ? ' \u00b7 ' : ' of ' + c.all));
    });
  });
  SYLL.querySelectorAll('.syl-pills button').forEach(function (b) {
    var c = counts(document.getElementById('syllabus-' + b.dataset.stage));
    b.querySelectorAll('.syl-p').forEach(function (p, i) {
      p.style.width = c.all ? (100 * c.n[i]) / c.all + '%' : '0';
    });
    b.classList.toggle('done', !!c.all && c.n[NLV - 1] === c.all);
  });
  // each card's videos (as on the technique cards), and each grade's total still to watch
  SYLL.querySelectorAll('.syl-grade').forEach(function (g) {
    var todo = {};
    g.querySelectorAll('.syl-vids').forEach(function (box) {
      var row = box.querySelector('.syl-row');
      box.querySelectorAll('.syl-vl .vid').forEach(function (v) {
        v.classList.toggle('vw', vstate(v) === 'v');
      });
      if (!row || !box._vids) return;
      var n = paintMarks(row.querySelector('.tc-m'), box._vids),
        left = n[''];
      box._vids.forEach(function (v) {
        if (!vstate(v)) todo[v.dataset.u] = 1;
      });
      row.querySelector('.tc-n b').textContent = left ? left + ' to watch' : 'All viewed';
      row.querySelector('.tc-n span').textContent =
        n.viewed || n.x ? viewedLine(n) : box._vids.length === 1 ? '1 video' : box._vids.length + ' videos';
      row.querySelector('.tc-go').textContent = left ? '\u25b6 Watch' : '\u25b6 Watch again';
      row.querySelector('.tc-m').setAttribute('aria-label', n.viewed + ' of ' + box._vids.length + ' viewed');
    });
    var el = g.querySelector('.syl-n'),
      k = Object.keys(todo).length;
    if (el && el.childNodes.length) {
      var gv = document.createElement('span');
      gv.className = 'syl-gv';
      gv.textContent = k ? k + (k > 1 ? ' videos' : ' video') + ' to watch' : 'All videos viewed';
      el.appendChild(gv);
    }
  });
}
// the technique's videos, as listed under it in Techniques
function techVids(key) {
  var h = document.getElementById('tech-' + key),
    e = h && h.nextElementSibling;
  while (e && !e.classList.contains('tw') && !/^H[123]$/.test(e.tagName)) e = e.nextElementSibling;
  return e && e.classList.contains('tw') ? [].slice.call(e.querySelectorAll('.vid')) : [];
}
// the numbers a line names: "ken suburi 1–3" 1, 2, 3; "jo suburi 8–14"; "kumitachi 2 and 3"; "1st suburi" 1
function numsIn(t) {
  var n = {};
  t = t.replace(/(\d+)\s*(?:[\u2013-]|to)\s*(\d+)/g, function (_, a, b) {
    for (var i = +a; i <= +b && i - a < 40; i++) n[i] = 1;
    return ' ';
  });
  (t.match(/\d+/g) || []).forEach(function (x) {
    n[+x] = 1;
  });
  return n;
}
// a technique's videos with units (28-techcards.js) for a line that names numbers: those in units covering them
// first, the closest-fitting unit first ("kumitachi 2–3" puts kumitachi 2 and 3 before 1 to 5 together)
function byUnits(key, vids, line, picks) {
  var h = document.getElementById('tech-' + key),
    tb = null;
  for (var e = h && h.nextElementSibling; e && !/^H[123]$/.test(e.tagName); e = e.nextElementSibling)
    if ((tb = e.querySelector && e.querySelector('table.tech[data-units]'))) break;
  var want = numsIn(line || ''),
    wk = Object.keys(want);
  if (!tb || !wk.length) return vids;
  // a unit's fit: how many numbers it and the line don't share (0 is exact); one naming no numbers is neutral,
  // one naming only other numbers comes last
  var score = JSON.parse(tb.dataset.units).map(function (u) {
    var n = numsIn(u),
      k = Object.keys(n);
    if (!k.length) return 1e8;
    var miss = k.filter(function (x) {
      return !want[x];
    }).length;
    return miss === k.length
      ? 1e9
      : miss +
          wk.filter(function (x) {
            return !n[x];
          }).length;
  });
  return vids
    .map(function (v, i) {
      var sc = v.closest('table.tech') ? score[unitOf(v)] : 0;
      // the stage table's own picks stay first unless their unit is for other numbers
      if (picks && picks[ytId(v.dataset.u)] && sc < 1e9) sc = -1;
      return [sc, i, v];
    })
    .sort(function (a, b) {
      return a[0] - b[0] || a[1] - b[1];
    })
    .map(function (x) {
      return x[2];
    });
}
// a card's videos: the ones the stage table picks for it, then the technique's other videos in that style
// (for a technique with units, the ones for the numbers the card names first).
// The first three show; the rest are a click away in the dialog.
function fillCard(box) {
  var key = box.dataset.tech,
    c = box.dataset.c,
    pref = box.querySelector('.syl-pref'),
    seen = {},
    list = [],
    mine = {};
  var tv = techVids(key).filter(function (v) {
    return v.classList.contains('vid-' + c);
  });
  tv.forEach(function (v) {
    mine[ytId(v.dataset.u)] = v;
  });
  // the stage table's picks first, as the technique lists them (so they sort by unit too); a pick filed under
  // another technique only (a cell covering two, "bokken suburi 4–7, kumitachi 1") is left to that one's card
  var picks = [].slice.call(pref.querySelectorAll('.vid')).filter(function (v) {
    var id = ytId(v.dataset.u);
    return mine[id] || !document.querySelector('table.tech .vid[data-u*="' + id + '"]');
  });
  byUnits(
    key,
    picks
      .map(function (v) {
        return mine[ytId(v.dataset.u)] || v;
      })
      .concat(tv),
    (box.parentNode.querySelector('.syl-form') || {}).textContent,
    picks.reduce(function (o, v) {
      o[ytId(v.dataset.u)] = 1;
      return o;
    }, {})
  ).forEach(function (v) {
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
    other = total - list.length;
  box._vids = list;
  // like the technique card: a mark per video in this style, how many are left to watch, and Watch (Watch again)
  if (list.length) {
    var row = document.createElement('div');
    row.className = 'syl-row';
    row.innerHTML =
      '<div class="tc-n"><b></b><span></span></div><div class="tc-m" aria-hidden="true"></div>' +
      '<button type="button" class="tc-go">\u25b6 Watch</button>';
    box.appendChild(row);
    row.querySelector('.tc-go').addEventListener('click', function () {
      var v = pickVid(list);
      if (!v || !openVid) return;
      var here = shown.querySelector('.vid[data-u="' + v.dataset.u + '"]');
      openVid(here || v, box);
    });
  }
  if (other > 0) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'syl-more';
    b.dataset.tech = key;
    b.textContent = (list.length ? '' : 'None in this style, ') + other + ' in other styles';
    (list.length ? box.querySelector('.syl-row .tc-n') : box).appendChild(b);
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
        document.getElementById('syllabus-' + b.dataset.stage).querySelector('input.lvl-in')
      );
    })[0];
  showStage((hm && hm[1]) || store.get('aikido-stage') || (first ? first.dataset.stage : 0), true);
  var at = location.hash && document.getElementById(location.hash.slice(1));
  if (hm || (at && SYLL.contains(at)) || (!location.hash && store.get('aikido-tab') === 'syl'))
    showTab('syl');
  if (location.hash === '#progress' || (!location.hash && store.get('aikido-tab') === 'prog'))
    showTab('prog');
  if (/^#help\b/.test(location.hash)) showTab('help');
  if (at && SYLL.contains(at) && !hm) {
    var st = at.closest('.syl-stage');
    if (st) showStage(st.dataset.stage, true);
  }
  // (after the browser's own jump to the #syllabus-N element)
  if (hm || location.hash === '#progress' || location.hash === '#help')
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
    if (location.hash === '#progress' || location.hash === '#help') {
      showTab(location.hash === '#help' ? 'help' : 'prog');
      return window.scrollTo(0, 0);
    }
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
    if (!el || el.closest('nav.side') || e.target.closest('.tc-go') || !openTech) return; // Watch picks its own video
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
