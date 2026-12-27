// The top bar's Share button (#sharebtn) opens #sharebox (page/top.html): Copy link, then email, WhatsApp, Facebook,
// X and LinkedIn links, all for the public address https://tyger.com/aikido/ (never the current #anchor).
// Not the system share sheet (navigator.share): on a computer it offers AirDrop, Notes and the like (Barrie, Dec 2026).
var SHARE_URL = 'https://tyger.com/aikido/';
(function () {
  var btn = document.getElementById('sharebtn'),
    box = document.getElementById('sharebox');
  if (!btn || !box) return;
  var msg = box.querySelector('.sh-msg');
  function show(on) {
    box.hidden = !on;
    btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) msg.textContent = '';
  }
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    show(box.hidden);
  });
  box.addEventListener('click', function (e) {
    e.stopPropagation();
  });
  document.addEventListener('click', function () {
    if (!box.hidden) show(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !box.hidden) show(false);
  });
  [].forEach.call(box.querySelectorAll('.sh-a'), function (a) {
    a.addEventListener('click', function () {
      setTimeout(function () {
        show(false);
      }, 100);
    });
  });
  box.querySelector('.sh-copy').addEventListener('click', function () {
    function done() {
      msg.textContent = 'Link copied';
    }
    function fallback() {
      // older browsers: select the address in a hidden field and copy it
      var f = document.createElement('textarea');
      f.value = SHARE_URL;
      f.setAttribute('readonly', '');
      f.style.position = 'fixed';
      f.style.opacity = '0';
      document.body.appendChild(f);
      f.select();
      var ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e) {}
      document.body.removeChild(f);
      msg.textContent = ok ? 'Link copied' : 'Copy this link: ' + SHARE_URL;
    }
    try {
      navigator.clipboard.writeText(SHARE_URL).then(done, fallback);
    } catch (e) {
      fallback();
    }
  });
})();
