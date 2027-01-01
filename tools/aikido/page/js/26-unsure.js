// Unsure videos (data/unsure.json, in <body data-unsure>): not sure they are filed in the right place. Each listing
// gets a "?" after it; clicking it copies the video's YouTube link, to paste back with where it belongs.
var UNSURE = {};
(document.body.dataset.unsure || '').split(' ').forEach(function (id) {
  if (id) UNSURE[id] = 1;
});
function unsureBtn(u) {
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'unsure';
  b.dataset.copy = u;
  b.textContent = '?';
  b.title = 'Not sure this video is filed in the right place. Click to copy its link.';
  b.setAttribute('aria-label', 'Unsure where this video belongs: copy its link');
  return b;
}
function copyText(t) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
  var a = document.createElement('textarea');
  a.value = t;
  a.style.position = 'fixed';
  a.style.opacity = '0';
  document.body.appendChild(a);
  a.select();
  try {
    document.execCommand('copy');
  } catch (_) {}
  a.remove();
  return Promise.resolve();
}
onRoot(function (root) {
  root.querySelectorAll('.vid[data-u]').forEach(function (v) {
    if (UNSURE[vidId(v.dataset.u)]) v.querySelector('a.yt').after(unsureBtn(v.dataset.u));
  });
});
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('button.unsure');
  if (!b) return;
  e.preventDefault();
  e.stopPropagation();
  copyText(b.dataset.copy).then(function () {
    b.textContent = 'link copied';
    b.classList.add('done');
    setTimeout(function () {
      b.textContent = '?';
      b.classList.remove('done');
    }, 1500);
  });
});
