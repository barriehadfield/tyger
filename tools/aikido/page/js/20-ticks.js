// Levels: each technique (aikido-chk-tech-<key>) and each item with its own key (aikido-chk-<key>) is at a level:
// '0' not started, 'a' Aware, '1' Learnt, '2' Practised, '3' Confident (a tick from before levels, '1', reads as Learnt).
// Items about techniques (data-techs) share their techniques' levels: setting one sets them all, and the item shows
// the lowest. Every change goes through setLevel(), which also writes the diary (LOG) for the Progress tab.
// The page's checkboxes stay as hidden records of each item (checked = at least Learnt); the three-level control
// (.lvl) is added after each one at load (lvlize) and drawn by paint().
var TK = 'aikido-chk-tech-',
  T = function (el) {
    return el.dataset.techs.split(' ');
  },
  LVNAME = ['Not started', 'Aware', 'Learnt', 'Practised', 'Confident'],
  NLV = 4,
  // how long a level holds before it's due a revisit: Aware and Learnt 2 weeks, Practised 4 weeks, Confident 3 months
  LVDUE = [0, 14, 14, 28, 91],
  // stored as: Aware 'a', Learnt '1', Practised '2', Confident '3' (Aware came later, so older values keep their meaning)
  LVCODE = ['0', 'a', '1', '2', '3'],
  DAY = 864e5;
function lvk(k) {
  var i = LVCODE.indexOf(store.get(k));
  return i > 0 ? i : 0;
}
// diary entries keep their levels as written: 0-3 before Aware (1 Learnt … 3 Confident), 10-14 since (10 + level)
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
// when a key's level was last set or confirmed (0 if not known)
function since(k) {
  var t = (jget(TS) || {})[k];
  return t > 1e12 ? t : 0;
}
// the diary: {k: key, v: level, p: previous level (both as logLv() reads them), t: ms, c: 1 if a confirmation}; only ever added to
function logAll() {
  return jget(LOG) || [];
}
// For an item about several techniques: going up raises the ones below the new level; stepping back lowers only the
// ones at the item's level (the lowest), so a technique you're further on with keeps its level.
function setLevel(ks, v0, confirm) {
  var v;
  var l = logAll(),
    t = Date.now(),
    cur = Math.min.apply(null, ks.map(lvk));
  ks.forEach(function (k) {
    var p = lvk(k);
    if (confirm) v = p;
    else if (v0 > cur) v = Math.max(p, v0);
    else v = p === cur ? v0 : p;
    if (p === v && !confirm) return;
    tick(k, LVCODE[v]);
    l.push({ k: k, v: 10 + v, p: 10 + p, t: t, c: confirm ? 1 : 0 });
  });
  store.set(LOG, JSON.stringify(l));
  paint();
}
// an item's state for display: level, when (oldest of its keys), due a revisit (no date recorded counts as due)
function lvState(el) {
  var ks = keysOf(el),
    l = lvOf(el),
    t = 0;
  ks.forEach(function (k) {
    var s = since(k);
    if (s && (!t || s < t)) t = s;
  });
  return { l: l, t: t, due: l > 0 && (!t || Date.now() - t > LVDUE[l] * DAY) };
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
var LVOK = [
  '',
  'Looked at it again today',
  'Looked at it again today',
  'Practised again today',
  'Still confident'
];
// the control: three buttons after the item's checkbox, then (big ones) when and a confirm button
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
    var ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'lvl-ok';
    w.after(ok);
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
  x.classList.toggle('due', s.due);
  x.setAttribute('aria-label', 'Level: ' + LVNAME[s.l]);
  x.querySelectorAll('button').forEach(function (b) {
    var n = +b.dataset.l;
    b.classList.toggle('on', n <= s.l);
    b.setAttribute('aria-pressed', n <= s.l);
    b.title = n === s.l ? LVNAME[n] + ' (click again to step back)' : 'Set to ' + LVNAME[n];
  });
  var w = x.nextElementSibling;
  if (w && w.classList.contains('lvl-when'))
    w.textContent = s.l ? LVNAME[s.l] + ' ' + ago(s.t) + (s.due ? ' · due a revisit' : '') : '';
  var ok = w && w.nextElementSibling;
  if (ok && ok.classList.contains('lvl-ok')) {
    ok.hidden = !s.l;
    ok.textContent = LVOK[s.l];
  }
}
// click a level to set it; click the level you're at to step back one
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.lvl button[data-l], .lvl-ok');
  if (!b) return;
  e.preventDefault();
  var c = b.classList.contains('lvl-ok') ? b.previousElementSibling.previousElementSibling : b.parentNode;
  c = c.previousElementSibling;
  if (!c || !c.classList.contains('lvl-in')) return;
  var cur = lvOf(c);
  if (b.classList.contains('lvl-ok')) return setLevel(keysOf(c), cur, true);
  var n = +b.dataset.l;
  setLevel(keysOf(c), n === cur ? n - 1 : n);
});
function paint() {
  document.querySelectorAll('input[data-techs], input[data-key]').forEach(draw);
  document.querySelectorAll('.tk[data-techs]').forEach(function (e) {
    var l = lvOf(e);
    e.classList.toggle('done', l > 0);
    e.dataset.lv = l;
  });
  var d = document.querySelectorAll('h3.tk.done').length,
    t = document.querySelectorAll('h3.tk').length;
  var per = [0, 0, 0, 0, 0];
  document.querySelectorAll('h3.tk').forEach(function (e) {
    per[+e.dataset.lv || 0]++;
  });
  document.querySelectorAll('.tally').forEach(function (e) {
    e.textContent = d + ' of ' + t;
  });
  // the count at each level, in its colour: ": 2 Aware · 1 Learnt …"
  document.querySelectorAll('.tally-lv').forEach(function (e) {
    e.textContent = '';
    var first = true;
    [1, 2, 3, 4].forEach(function (l) {
      if (!per[l]) return;
      e.appendChild(document.createTextNode(first ? ': ' : ' \u00b7 '));
      var b = document.createElement('b');
      b.className = 'l' + l;
      b.textContent = per[l] + ' ' + LVNAME[l];
      e.appendChild(b);
      first = false;
    });
  });
  paintVids();
  paintSyl();
  if (typeof paintProg === 'function') paintProg();
}
document.querySelectorAll('input[data-techs]').forEach(function (c) {
  // carry over a tick saved before the item was linked to its techniques
  if (c.dataset.old && lvk('aikido-chk-' + c.dataset.old)) {
    T(c).forEach(function (k) {
      if (store.get(TK + k) === null) tick(TK + k, '1');
    });
    tick('aikido-chk-' + c.dataset.old, '0');
  }
});
document.querySelectorAll('input[data-techs], input[data-key]').forEach(function (c) {
  lvlize(c, !!c.closest('.happy'));
});
// once per browser: every tick made before levels goes into the diary as Learnt, on the date it was ticked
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
