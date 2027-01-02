// Filter on the Techniques tab by your own level (Barrie, Dec 2026): All, Not started, Aware, Learning, Practising,
// Confident, each with its count. It filters the whole Techniques tab: the other techniques' cards, their chips and any
// group left empty, and in the Index by attack the other techniques' rows, any attack left with none (and its chip),
// and any attack group left empty (attackFilter). Remembered in this browser (aikido-tech-filter). A jump to a hidden technique (search, menu, a
// link) shows All again first (lvfReveal, from flash() in 45-jumps.js). paint() calls techFilter() after any change.
var LVF = store.get('aikido-tech-filter') || 'all';
var LVF_BAR = (function () {
  var sec = document.getElementById('techniques'),
    key = sec && sec.querySelector('p.key');
  if (!key) return null;
  var bar = document.createElement('div');
  bar.className = 'lvf';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Show techniques by your level');
  [['all', 'All']]
    .concat(
      LVNAME.map(function (n, i) {
        return [String(i), n];
      })
    )
    .forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.f = p[0];
      b.className = p[0] === 'all' || p[0] === '0' ? '' : 'l' + p[0];
      b.innerHTML = '<span></span> <small></small>';
      b.firstChild.textContent = p[1];
      b.addEventListener('click', function () {
        LVF = p[0];
        store.set('aikido-tech-filter', LVF);
        techFilter();
      });
      bar.appendChild(b);
    });
  key.insertAdjacentElement('afterend', bar);
  return bar;
})();
// a technique's elements: its heading up to the next heading
function lvfBlock(h) {
  var out = [h];
  for (var e = h.nextElementSibling; e && !/^H[1-3]$/.test(e.tagName); e = e.nextElementSibling) out.push(e);
  return out;
}
function techFilter() {
  if (!LVF_BAR) return;
  var sec = document.getElementById('techniques'),
    n = { all: 0, 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
  sec.querySelectorAll('h3.tk[id^="tech-"]').forEach(function (h) {
    var l = +h.dataset.lv || 0,
      on = LVF === 'all' || String(l) === LVF;
    n.all++;
    n[l]++;
    lvfBlock(h).forEach(function (e) {
      e.classList.toggle('lvf-off', !on);
    });
  });
  // chips follow their technique; a group with nothing showing hides its heading and chips
  sec.querySelectorAll('.chips .tk[data-tech]').forEach(function (c) {
    var h = document.getElementById('tech-' + c.dataset.tech);
    c.classList.toggle('lvf-off', !!h && h.classList.contains('lvf-off'));
  });
  sec.querySelectorAll('h2[id^="tech-"]').forEach(function (g) {
    var any = false;
    for (var e = g.nextElementSibling; e && e.tagName !== 'H2'; e = e.nextElementSibling)
      if (e.tagName === 'H3' && !e.classList.contains('lvf-off')) any = true;
    g.classList.toggle('lvf-off', !any);
    var ch = g.nextElementSibling;
    if (ch && ch.classList.contains('chips')) ch.classList.toggle('lvf-off', !any);
  });
  LVF_BAR.querySelectorAll('button').forEach(function (b) {
    b.setAttribute('aria-pressed', String(b.dataset.f === LVF));
    b.lastChild.textContent = n[b.dataset.f];
    b.disabled = b.dataset.f !== 'all' && b.dataset.f !== LVF && !n[b.dataset.f];
  });
  attackFilter();
  var empty = sec.querySelector('.lvf-empty');
  if (!empty) {
    empty = document.createElement('p');
    empty.className = 'lvf-empty';
    LVF_BAR.insertAdjacentElement('afterend', empty);
  }
  empty.hidden = LVF === 'all' || !!n[LVF];
  empty.textContent =
    LVF === '0' ? 'You have started every technique.' : 'Nothing at ' + (LVNAME[+LVF] || '') + ' yet.';
}
// the Index by attack: a row shows when its technique is at the level picked (data-lv, painted by paint())
function attackFilter() {
  var sec = document.getElementById('attacks');
  if (!sec) return;
  var shown = 0;
  sec.querySelectorAll('h3[id^="attack-"]').forEach(function (h) {
    var rows = 0,
      blk = lvfBlock(h);
    blk.forEach(function (e) {
      e.querySelectorAll('tbody tr').forEach(function (tr) {
        var tk = tr.querySelector('.tk[data-lv]'),
          on = LVF === 'all' || !tk || tk.dataset.lv === LVF;
        tr.classList.toggle('lvf-off', !on);
        if (on) rows++;
      });
    });
    // an attack no syllabus names a technique from (kubi shime) has no rows to filter: shown under All only
    if (
      !blk.some(function (e) {
        return e.querySelector && e.querySelector('table');
      })
    )
      rows = LVF === 'all' ? 1 : 0;
    blk.forEach(function (e) {
      e.classList.toggle('lvf-off', !rows);
    });
    var chip = [].filter.call(sec.querySelectorAll('.chips a'), function (c) {
      return c.hash === '#' + h.id;
    })[0];
    if (chip) chip.classList.toggle('lvf-off', !rows);
    if (rows) shown++;
  });
  sec.querySelectorAll('h2[id^="attacks-"]').forEach(function (g) {
    var any = false;
    for (var e = g.nextElementSibling; e && e.tagName !== 'H2'; e = e.nextElementSibling)
      if (e.tagName === 'H3' && !e.classList.contains('lvf-off')) any = true;
    g.classList.toggle('lvf-off', !any);
    var ch = g.nextElementSibling;
    if (ch && ch.classList.contains('chips')) ch.classList.toggle('lvf-off', !any);
  });
  var empty = sec.querySelector('.lvf-empty');
  if (!empty) {
    empty = document.createElement('p');
    empty.className = 'lvf-empty';
    var hd = sec.querySelector('h2');
    hd.insertAdjacentElement('beforebegin', empty);
  }
  empty.hidden = LVF === 'all' || !!shown;
  empty.textContent =
    LVF === '0'
      ? 'Every technique here has been started.'
      : 'No technique here is at ' + (LVNAME[+LVF] || '') + ' yet.';
}
function lvfReveal(el) {
  if (
    LVF !== 'all' &&
    el.closest &&
    el.closest('#techniques, #attacks') &&
    (el.closest('.lvf-off') || el.classList.contains('lvf-off'))
  ) {
    LVF = 'all';
    store.set('aikido-tech-filter', LVF);
    techFilter();
  }
}
