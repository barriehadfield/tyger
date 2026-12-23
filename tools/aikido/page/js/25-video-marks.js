// Video status, one per video (by YouTube id): watched, favourite or not useful. It is set only in the video dialog,
// stored like the ticks (aikido-vid-<id> = '0' | 'w' | 's' | 'x', written through tick()) so it syncs, and shown as a
// small mark next to every listing of that video: page tables and lists, and the dialog's own list.
var VS = 'aikido-vid-',
  VSTATES = ['0', 'w', 's', 'x'],
  VLABEL = { 0: 'Mark video', w: 'Watched', s: 'Favourite', x: 'Not useful' },
  VICON = { 0: '\u25cb', w: '\u2713', s: '\u2605', x: '\u2717' };
function vidId(u) {
  var m = /[?&]v=([\w-]{11})/.exec(u || '');
  return m && m[1];
}
function vstatus(id) {
  var v = id && store.get(VS + id);
  return v && v !== '0' ? v : '';
}
function paintVids() {
  document.querySelectorAll('.vid[data-u], .vd-g button[data-u]').forEach(function (e) {
    var s = vstatus(vidId(e.dataset.u));
    if (s) e.dataset.vs = s;
    else delete e.dataset.vs;
  });
  paintCards(); // the technique cards (28-techcards.js): their marks, counts and levels
}
// videos opened in the dialog: aikido-seen-<YouTube id> = 'v', written through tick(), so its timestamp is the latest
// view and it syncs like the marks. seenAll() gives {id: ms}.
var SEEN = 'aikido-seen-';
function seenAll() {
  var ts = jget(TS) || {},
    out = {};
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k.indexOf(SEEN) === 0 && store.get(k) === 'v') out[k.slice(SEEN.length)] = ts[k] || 0;
    }
  } catch (e) {}
  return out;
}
function markSeen(id) {
  if (id) tick(SEEN + id, 'v');
  if (id && usage) usage.note('o', id);
  paintCards();
  paintSyl();
  if (typeof paintProg === 'function') paintProg();
}
// views kept before they synced (aikido-seen = {id: ms}) become keys once, keeping their dates
(function () {
  var old = jget('aikido-seen');
  if (!old) return;
  var ts = jget(TS) || {};
  Object.keys(old).forEach(function (id) {
    if (!/^[\w-]{11}$/.test(id) || (ts[SEEN + id] || 0) >= old[id]) return;
    store.set(SEEN + id, 'v');
    ts[SEEN + id] = old[id];
  });
  store.set(TS, JSON.stringify(ts));
  try {
    localStorage.removeItem('aikido-seen');
  } catch (e) {}
})();
function setVid(id, v) {
  if (!id) return;
  tick(VS + id, v);
  if (usage) usage.note('m', id, v);
  paintVids();
  paintSyl();
  if (typeof paintProg === 'function') paintProg();
}
