// Technique cards on the Techniques tab: each technique is one card with your level (and when),
// one mark per video in the dialog's order (Iwama, Kai, other; a large technique's in a row per unit): dim ▸ to watch, bright ▸ viewed (10 seconds played),
// ✓ watched, ★ favourite, ✗ not useful; how many are left to watch; and Watch (Watch again once all are viewed).
// The full detail (video table, level buttons, About) stays in the page, hidden (class tcx): the video window, search,
// Progress and the syllabus read their lists and notes from it. Setting a level is done in the video window.
var TCARDS = [];
(function () {
  document.querySelectorAll('main h3.tk[id^="tech-"]').forEach(function (h) {
    var e = h.nextElementSibling,
      sub = null,
      happy = null,
      note = null,
      tw = null;
    for (; e && !/^H[1-3]$/.test(e.tagName); e = e.nextElementSibling) {
      if (e.classList.contains('sub') && !sub) sub = e;
      else if (e.classList.contains('happy') && !happy) happy = e;
      else if (e.tagName === 'DETAILS' && e.classList.contains('tnote')) note = e;
      else if (e.classList.contains('tw') && e.querySelector('table.tech')) {
        tw = e;
        break;
      }
    }
    var vids = tw ? [].slice.call(tw.querySelectorAll('.vid[data-u]')) : [];
    // a large technique's units (data-units, techniques.json): its videos in unit order, a row of marks per unit
    var tab = tw && tw.querySelector('table.tech'),
      units = tab && tab.dataset.units ? JSON.parse(tab.dataset.units) : null;
    if (units)
      vids = vids
        .map(function (v, i) {
          return [unitOf(v), i, v];
        })
        .sort(function (a, b) {
          return a[0] - b[0] || a[1] - b[1];
        })
        .map(function (x) {
          return x[2];
        });
    if (!happy) return;
    // the name and meaning are the top of the card
    h.classList.add('tc-top');
    if (sub) sub.classList.add('tc-mid');
    var c = document.createElement('div');
    c.className = 'tcard';
    // the level sits in the card's top right corner, inside the heading (headName() leaves it out of the name)
    var lv = document.createElement('span');
    lv.className = 'tc-lv';
    lv.innerHTML =
      '<span class="tc-d"><i></i><i></i><i></i><i></i></span><b></b><span class="tc-when"></span>';
    h.appendChild(lv);
    var cb = happy.querySelector('input[data-techs]');
    // no videos yet: the card says so, and holds the level buttons and About itself (there's no video window to hold them)
    if (!vids.length) {
      if (tw) tw.classList.add('tcx');
      var c0 = document.createElement('div');
      c0.className = 'tcard tc-none';
      c0.innerHTML =
        '<div class="tc-n"><b>No videos yet</b><span>Know a good one? <a href="#help-feedback">Tell me</a></span></div>';
      (sub || h).insertAdjacentElement('afterend', c0);
      c0.appendChild(happy);
      if (note) c0.appendChild(note);
      TCARDS.push({ h: h, c: c0, lv: lv, cb: cb, vids: [], none: true });
      return;
    }
    [happy, note, tw].forEach(function (x) {
      if (x) x.classList.add('tcx');
    });
    c.innerHTML =
      '<div class="tc-n"><b></b><span></span></div><div class="tc-m" aria-hidden="true"></div>' +
      '<button type="button" class="tc-go">▶ Watch</button><p class="tc-s"></p>';
    (sub || h).insertAdjacentElement('afterend', c);
    var st = { iw: 0, kai: 0, oth: 0 };
    vids.forEach(function (v) {
      st[v.classList.contains('vid-iw') ? 'iw' : v.classList.contains('vid-kai') ? 'kai' : 'oth']++;
    });
    var s = c.querySelector('.tc-s');
    [
      ['iw', 'Iwama'],
      ['kai', 'Kai'],
      ['oth', 'Aikido']
    ].forEach(function (p, i) {
      if (!st[p[0]]) return;
      if (s.childNodes.length) s.appendChild(document.createTextNode(' · '));
      var t = document.createElement('span');
      t.className = 'lbl ' + p[0];
      t.textContent = p[1];
      s.appendChild(t);
      s.appendChild(document.createTextNode(' ' + st[p[0]]));
    });
    s.appendChild(document.createElement('span')).className = 'tc-last';
    var t = { h: h, c: c, lv: lv, cb: cb, vids: vids };
    if (units) {
      var m0 = c.querySelector('.tc-m'),
        us = document.createElement('div');
      us.className = 'tc-us';
      t.units = [];
      units.forEach(function (name, i) {
        var uv = vids.filter(function (v) {
          return unitOf(v) === i;
        });
        if (!uv.length) return;
        var r = document.createElement('div');
        r.className = 'tc-u';
        r.innerHTML = '<span class="tc-ul"></span><span class="tc-m" aria-hidden="true"></span>';
        r.firstChild.textContent = name;
        us.appendChild(r);
        t.units.push({ m: r.lastChild, vids: uv });
      });
      m0.replaceWith(us);
      c.classList.add('tc-units'); // the parts get a row of their own under the count and Watch
    }
    c.querySelector('.tc-go').addEventListener('click', function () {
      watch(t);
    });
    TCARDS.push(t);
  });
  function watch(t) {
    var v = pickVid(t.vids),
      a = v && v.querySelector('a.yt');
    if (a) a.click();
  }
})();
// the unit a video is in on its technique's table (data-unit), or 0
function unitOf(v) {
  var d = v.closest('[data-unit]');
  return d ? +d.dataset.unit : 0;
}
// a technique heading's name, without its anchor or the card's level
function headName(h) {
  var x = h.cloneNode(true);
  x.querySelectorAll('.anchor, .tc-lv').forEach(function (e) {
    e.remove();
  });
  return x.textContent.trim();
}
// a video's state on the cards: its mark ('w' watched, 's' favourite, 'x' not useful), else 'v' viewed (played for
// 10 seconds in the video window, 80-video-dialog.js), else '' (still to watch)
function vstate(v) {
  var id = vidId(v.dataset.u);
  return vstatus(id) || (store.get(SEEN + id) === 'v' ? 'v' : '');
}
// when it was last viewed, or marked if there's no view
function vwhen(v) {
  var id = vidId(v.dataset.u);
  return since(SEEN + id) || since(VS + id) || 0;
}
// what Watch opens: the first recommended video (26-picks.js) neither viewed nor marked, else the first video neither
// viewed nor marked (one that plays here if possible); once all are
// viewed, a favourite, else the one viewed longest ago. Shared with the syllabus cards (48-syllabus.js).
function pickVid(vids) {
  var plays = function (v) {
    var a = v.querySelector('a.yt');
    return a && !a.classList.contains('yt-out');
  };
  var todo = vids.filter(function (v) {
    return !vstate(v);
  });
  return (
    todo.filter(function (v) {
      return plays(v) && isPick(v.dataset.u);
    })[0] ||
    todo.filter(plays)[0] ||
    todo[0] ||
    vids.filter(function (v) {
      return vstate(v) === 's';
    })[0] ||
    vids.slice().sort(function (a, b) {
      return vwhen(a) - vwhen(b);
    })[0]
  );
}
// one mark per video into m; returns the counts by state and when one was last viewed
function paintMarks(m, vids) {
  var n = { '': 0, v: 0, w: 0, s: 0, x: 0 },
    last = 0;
  m.textContent = '';
  vids.forEach(function (v) {
    var s = vstate(v);
    n[s]++;
    if (s && s !== 'x') last = Math.max(last, vwhen(v));
    var i = document.createElement('i');
    i.className = 'tcm-' + (s || 'p');
    i.textContent = TCICON[s];
    m.appendChild(i);
  });
  n.viewed = n.v + n.w + n.s;
  n.last = last;
  return n;
}
// the marks of each unit in its own row, counted together as paintMarks() counts one row
function unitMarks(units) {
  var n = { '': 0, v: 0, w: 0, s: 0, x: 0, viewed: 0, last: 0 };
  units.forEach(function (u) {
    var k = paintMarks(u.m, u.vids);
    Object.keys(n).forEach(function (x) {
      n[x] = x === 'last' ? Math.max(n.last, k.last) : n[x] + k[x];
    });
  });
  return n;
}
// "2 viewed · 1 favourite · 1 not useful"
function viewedLine(n) {
  return [
    n.viewed ? n.viewed + ' viewed' : '',
    n.s ? n.s + (n.s > 1 ? ' favourites' : ' favourite') : '',
    n.x ? n.x + ' not useful' : ''
  ]
    .filter(Boolean)
    .join(' \u00b7 ');
}
var TCICON = { '': '\u25b8', v: '\u25b8', w: '\u2713', s: '\u2605', x: '\u2717' };
function paintCards() {
  (TCARDS || []).forEach(function (t) {
    var c = t.c,
      ls = t.cb ? lvState(t.cb) : { l: 0, t: 0 };
    c.dataset.lv = t.lv.dataset.lv = ls.l;
    t.lv.querySelector('b').textContent = ls.l ? LVNAME[ls.l] : 'Not started';
    var w = t.lv.querySelector('.tc-when');
    w.textContent = ls.l ? ago(ls.t) : '';
    if (t.none) return;
    var m = c.querySelector('.tc-m'),
      n = t.units ? unitMarks(t.units) : paintMarks(m, t.vids),
      last = n.last;
    var left = n[''],
      viewed = n.viewed;
    c.querySelector('.tc-n b').textContent = left ? left + ' to watch' : 'All viewed';
    c.querySelector('.tc-n span').textContent =
      viewed || n.x ? viewedLine(n) : t.vids.length === 1 ? '1 video' : t.vids.length + ' videos';
    c.querySelector('.tc-last').textContent = last ? ' \u00b7 last viewed ' + ago(last) : '';
    c.querySelector('.tc-go').textContent = left ? '\u25b6 Watch' : '\u25b6 Watch again';
    (t.units ? c.querySelector('.tc-us') : m).setAttribute(
      'aria-label',
      viewed + ' of ' + t.vids.length + ' viewed'
    );
  });
}
paintCards();
