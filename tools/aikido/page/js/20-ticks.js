// Levels: each technique (aikido-chk-tech-<key>) and each item with its own key (aikido-chk-<key>) is at a level:
// '0' not started, 'a' Aware, '1' Learning, '2' Practising, '3' Confident (a tick from before levels, '1', reads as Learning).
// Items about techniques (data-techs) share their techniques' levels: setting one sets them all, and the item shows
// the lowest. Every change goes through setLevel(), which also writes the diary (LOG) for the Progress tab.
// The page's checkboxes stay as hidden records of each item (checked = at least Learning); the three-level control
// (.lvl) is added after each one at load (lvlize) and drawn by paint().
var TK = 'aikido-chk-tech-',
  T = function (el) {
    return el.dataset.techs.split(' ');
  },
  LVNAME = ['Not started', 'Aware', 'Learning', 'Practising', 'Confident'],
  NLV = 4,
  // stored as: Aware 'a', Learning '1', Practising '2', Confident '3' (Aware came later, so older values keep their meaning)
  LVCODE = ['0', 'a', '1', '2', '3'],
  DAY = 864e5;
function lvk(k) {
  var i = LVCODE.indexOf(store.get(k));
  return i > 0 ? i : 0;
}
// diary entries keep their levels as written: 0-3 before Aware (1 Learning … 3 Confident), 10-14 since (10 + level)
function logLv(x) {
  return x >= 10 ? x - 10 : x > 0 ? x + 1 : 0;
}
function keysOf(el) {
  return el.dataset.techs
    ? T(el).map(function (k) {
        return TK + k;
      })
    : el.dataset.key
      ? ['aikido-chk-' + el.dataset.key]
      : [];
}
function lvOf(el) {
  var ks = keysOf(el);
  return ks.length ? Math.min.apply(null, ks.map(lvk)) : 0;
}
var on = function (k) {
  return lvk(TK + k) > 0;
};
// every tick change goes through tick(): saved here, timestamped, and sent to the sync service when signed in
var TS = 'aikido-sync-ts',
  SES = 'aikido-sync-session',
  LOG = 'aikido-log';
function jget(k) {
  try {
    return JSON.parse(store.get(k) || 'null');
  } catch (e) {
    return null;
  }
}
function tick(k, v) {
  store.set(k, v);
  var ts = jget(TS) || {};
  ts[k] = Date.now();
  store.set(TS, JSON.stringify(ts));
  if (sync) sync.later();
}
// when a key's level was last set (0 if not known)
function since(k) {
  var t = (jget(TS) || {})[k];
  return t > 1e12 ? t : 0;
}
// Techniques split out of a larger one (Jan 2027: the weapons) start at the level the larger one had: once, while the
// new one has no level and no time of its own, it takes the old one's value and time (so a newer level set anywhere
// still wins in sync). Run at load and after each sync pull (30-sync.js).
var SPLIT = {
  'bokken-basics': 'ken-suburi',
  'happo-giri': 'ken-suburi',
  'ken-awase': 'kumitachi',
  'roku-no-jo': 'jo-kata',
  '13-jo-kata': 'jo-kata',
  '13-jo-awase': 'kumijo',
  '31-kumijo': 'kumijo',
  'ken-tai-jo': 'kumijo'
};
function inherit() {
  var ts = jget(TS) || {},
    any = false;
  Object.keys(SPLIT).forEach(function (k) {
    var n = TK + k,
      o = TK + SPLIT[k],
      v = store.get(o);
    if (store.get(n) !== null || ts[n] || !v || v === '0') return;
    store.set(n, v);
    if (ts[o]) ts[n] = ts[o];
    any = true;
  });
  if (any) store.set(TS, JSON.stringify(ts));
  return any;
}
inherit();
// the diary: {k: key, v: level, p: previous level (both as logLv() reads them), t: ms, c: 0}; only ever added to
// (entries with c: 1 are confirmations written by older versions; the history still reads them)
function logAll() {
  return jget(LOG) || [];
}
// For an item about several techniques: going up raises the ones below the new level; stepping back lowers only the
// ones at the item's level (the lowest), so a technique you're further on with keeps its level.
function setLevel(ks, v0) {
  var v;
  var l = logAll(),
    t = Date.now(),
    cur = Math.min.apply(null, ks.map(lvk));
  ks.forEach(function (k) {
    var p = lvk(k);
    if (v0 > cur) v = Math.max(p, v0);
    else v = p === cur ? v0 : p;
    if (p === v) return;
    tick(k, LVCODE[v]);
    l.push({ k: k, v: 10 + v, p: 10 + p, t: t, c: 0 });
  });
  store.set(LOG, JSON.stringify(l));
  paint();
}
// an item's state for display: level, and when it was set (oldest of its keys)
function lvState(el) {
  var ks = keysOf(el),
    l = lvOf(el),
    t = 0;
  ks.forEach(function (k) {
    var s = since(k);
    if (s && (!t || s < t)) t = s;
  });
  return { l: l, t: t };
}
function ago(t) {
  if (!t) return 'date not recorded';
  var d = Math.floor((Date.now() - t) / DAY);
  return d < 1
    ? 'today'
    : d < 2
      ? 'yesterday'
      : d < 14
        ? d + ' days ago'
        : d < 61
          ? Math.round(d / 7) + ' weeks ago'
          : Math.round(d / 30.4) + ' months ago';
}
// the control: four buttons after the item's checkbox, then when it was set
function lvlize(c, big) {
  if (c.nextElementSibling && c.nextElementSibling.classList.contains('lvl')) return;
  var x = document.createElement('span');
  x.className = 'lvl' + (big ? ' big' : '');
  x.setAttribute('role', 'group');
  [1, 2, 3, 4].forEach(function (n) {
    var b = document.createElement('button');
    b.type = 'button';
    b.dataset.l = n;
    b.textContent = LVNAME[n];
    x.appendChild(b);
  });
  c.classList.add('lvl-in');
  c.after(x);
  var w = document.createElement('span');
  w.className = 'lvl-when';
  x.after(w);
  if (big) {
    // the old wording on technique boxes ("happy with it") goes
    var lab = c.closest('label');
    if (lab)
      [].slice.call(lab.childNodes).forEach(function (n) {
        if (n.nodeType === 3) n.remove();
      });
  }
  // an item with its own key can be jumped to from the Progress tab
  if (c.dataset.key) {
    var box = c.closest('.syl-item, .syl-also-i, li, tr');
    var id = 'item-' + c.dataset.key;
    if (box && !box.id && !document.getElementById(id)) box.id = id;
  }
  draw(c);
}
function draw(c) {
  var x = c.nextElementSibling;
  if (!x || !x.classList.contains('lvl')) return;
  var s = lvState(c);
  c.checked = s.l > 0;
  x.dataset.lv = s.l;
  x.setAttribute('aria-label', 'How well you know it: ' + LVNAME[s.l]);
  x.querySelectorAll('button').forEach(function (b) {
    var n = +b.dataset.l;
    b.classList.toggle('on', n <= s.l);
    b.setAttribute('aria-pressed', n <= s.l);
    b.title = n === s.l ? LVNAME[n] + ' (click again to step back)' : 'Set to ' + LVNAME[n];
  });
  var w = x.nextElementSibling;
  if (w && w.classList.contains('lvl-when')) w.textContent = s.l ? LVNAME[s.l] + ' ' + ago(s.t) : '';
}
// click a level to set it; click the level you're at to step back one
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.lvl button[data-l]');
  if (!b) return;
  e.preventDefault();
  var c = b.parentNode.previousElementSibling;
  if (!c || !c.classList.contains('lvl-in')) return;
  var cur = lvOf(c);
  var n = +b.dataset.l;
  setLevel(keysOf(c), n === cur ? n - 1 : n);
});
function paint() {
  document.querySelectorAll('input[data-techs], input[data-key]').forEach(draw);
  // every technique name with a level shows the card's four dots (.tkd), filled to its level; the technique
  // headings get theirs from their card (28-techcards.js)
  document.querySelectorAll('.tk[data-techs]').forEach(function (e) {
    var l = lvOf(e);
    e.classList.toggle('done', l > 0);
    e.dataset.lv = l;
    if (e.tagName === 'H3' || e.querySelector('.tkd')) return;
    var d = document.createElement('span');
    d.className = 'tkd';
    d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<i></i><i></i><i></i><i></i>';
    var m = e.querySelector('.tkm');
    if (m) {
      m.textContent = '';
      m.appendChild(d);
    } else e.appendChild(d);
  });
  var d = document.querySelectorAll('h3.tk.done').length,
    t = document.querySelectorAll('h3.tk').length;
  var per = [0, 0, 0, 0, 0];
  document.querySelectorAll('h3.tk').forEach(function (e) {
    per[+e.dataset.lv || 0]++;
  });
  // the count on the Techniques heading: "Your progress: 12 of 42 · 9 Aware …", or "Your progress: none yet"
  document.querySelectorAll('.tally-n').forEach(function (e) {
    e.textContent = 'Your progress: ';
    if (!d) return e.appendChild(document.createTextNode('none yet'));
    var b = document.createElement('b');
    b.className = 'tally';
    b.textContent = d + ' of ' + t;
    e.appendChild(b);
  });
  // the count at each level, in its colour: " · 2 Aware · 1 Learning …"
  document.querySelectorAll('.tally-lv').forEach(function (e) {
    e.textContent = '';
    [1, 2, 3, 4].forEach(function (l) {
      if (!per[l]) return;
      e.appendChild(document.createTextNode(' \u00b7 '));
      var b = document.createElement('b');
      b.className = 'l' + l;
      b.textContent = per[l] + ' ' + LVNAME[l];
      e.appendChild(b);
    });
  });
  paintVids();
  paintSyl();
  if (typeof techFilter === 'function') techFilter(); // the level filter on the Techniques tab (29-techfilter.js)
  if (typeof paintProg === 'function') paintProg();
}
onRoot(function (root) {
  root.querySelectorAll('input[data-techs]').forEach(function (c) {
    // carry over a tick saved before the item was linked to its techniques
    if (c.dataset.old && lvk('aikido-chk-' + c.dataset.old)) {
      T(c).forEach(function (k) {
        if (store.get(TK + k) === null) tick(TK + k, '1');
      });
      tick('aikido-chk-' + c.dataset.old, '0');
    }
  });
  root.querySelectorAll('input[data-techs], input[data-key]').forEach(function (c) {
    lvlize(c, !!c.closest('.happy'));
  });
});
// once per browser: every tick made before levels goes into the diary as Learning, on the date it was ticked
if (!store.get(LOG)) {
  var ts0 = jget(TS) || {},
    l0 = [];
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k0 = localStorage.key(i);
      if (/^aikido-chk-/.test(k0) && lvk(k0)) l0.push({ k: k0, v: 10 + lvk(k0), p: 10, t: since(k0), c: 0 });
    }
  } catch (e) {}
  store.set(LOG, JSON.stringify(l0));
}
