// Recommended videos (data/picks.json, in <body data-picks>): Barrie's favourites. Each listing gets a muted
// outline star after its title (the visitor's own favourite is the gold ★ before it), and Watch opens them first
// (pickVid in 28-techcards.js). They also lead their style's column, which the build does.
var PICKS = {};
(document.body.dataset.picks || '').split(' ').forEach(function (id) {
  if (id) PICKS[id] = 1;
});
function isPick(u) {
  return !!PICKS[vidId(u)];
}
function pickStar() {
  var s = document.createElement('span');
  s.className = 'pick';
  s.textContent = '☆';
  s.title = 'Recommended';
  s.setAttribute('aria-label', 'Recommended');
  return s;
}
onRoot(function (root) {
  root.querySelectorAll('.vid[data-u]').forEach(function (v) {
    if (isPick(v.dataset.u)) v.querySelector('a.yt').after(pickStar());
  });
});
