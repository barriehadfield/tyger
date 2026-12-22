// "Happy with it" ticks: one per technique, shared by every checkbox about it; tick() is the only writer.
// checkboxes. Plain items keep their own tick. Items about techniques (data-techs) share one tick per technique,
// 'happy with it': ticking sets all their techniques, and they show ticked when all are. A tick mark (.tk.done)
// then shows on that technique everywhere: nav, chips, headings, grade rows, attack rows.
var TK = 'aikido-chk-tech-',
  T = function (el) {
    return el.dataset.techs.split(' ');
  },
  on = function (k) {
    return store.get(TK + k) === '1';
  };
function paint() {
  document.querySelectorAll('input[data-techs]').forEach(function (c) {
    c.checked = T(c).every(on);
  });
  document.querySelectorAll('input[data-key]').forEach(function (c) {
    c.checked = store.get('aikido-chk-' + c.dataset.key) === '1';
  });
  document.querySelectorAll('.tk[data-techs]').forEach(function (e) {
    e.classList.toggle('done', T(e).every(on));
  });
  var d = document.querySelectorAll('h3.tk.done').length,
    t = document.querySelectorAll('h3.tk').length;
  document.querySelectorAll('.tally').forEach(function (e) {
    e.textContent = d + ' of ' + t;
  });
  paintVids();
  paintSyl();
}
// every tick change goes through tick(): saved here, timestamped, and sent to the sync service when signed in
var TS = 'aikido-sync-ts',
  SES = 'aikido-sync-session';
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
document.querySelectorAll('input[data-techs]').forEach(function (c) {
  // carry over a tick saved before the item was linked to its techniques
  if (c.dataset.old && store.get('aikido-chk-' + c.dataset.old) === '1') {
    T(c).forEach(function (k) {
      if (store.get(TK + k) === null) tick(TK + k, '1');
    });
    tick('aikido-chk-' + c.dataset.old, '0');
  }
  c.onchange = function () {
    var v = c.checked ? '1' : '0';
    T(c).forEach(function (k) {
      tick(TK + k, v);
    });
    paint();
  };
});
document.querySelectorAll('input[data-key]').forEach(function (c) {
  c.onchange = function () {
    tick('aikido-chk-' + c.dataset.key, c.checked ? '1' : '0');
    paint();
  };
});
