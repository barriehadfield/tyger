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
}
// videos opened in the dialog, newest view per video: aikido-seen = {YouTube id: ms}; kept in this browser only
var SEEN = 'aikido-seen';
function seenAll() {
  return jget(SEEN) || {};
}
function markSeen(id) {
  if (!id) return;
  var s = seenAll();
  s[id] = Date.now();
  store.set(SEEN, JSON.stringify(s));
}
function setVid(id, v) {
  if (!id) return;
  tick(VS + id, v);
  paintVids();
  paintSyl();
  if (typeof paintProg === 'function') paintProg();
}
