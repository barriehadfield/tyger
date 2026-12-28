// Anonymous usage (Help › Usage and privacy): which videos are opened and how they're marked, so we can see which
// videos people find useful. Sent: a random id for this browser, the video's YouTube id, the mark, the time. Nothing else.
// Off when switched off in Help (aikido-usage-off = '1', which also forgets the id and anything unsent) or when the
// browser sends Global Privacy Control. Sent only from tyger.com, or to the local test service with ?localsync,
// so previews and the browser checks send nothing. Stored by the sync Worker's /usage (tools/aikido/sync-worker).
// Not while signed in (SES, 20-ticks.js): that browser's marks and views are already kept under its account, so the
// anonymous counts are signed-out visitors only (Barrie, Dec 2026). Anything queued is dropped on signing in.
var usage = (function () {
  var OFF = 'aikido-usage-off',
    ID = 'aikido-usage-id',
    Q = 'aikido-usage-q',
    api = document.body.dataset.sync || '',
    timer = null,
    busy = false;
  if (/[?&]localsync\b/.test(location.search) && document.body.dataset.syncLocal)
    api = document.body.dataset.syncLocal;
  else if (!/(^|\.)tyger\.com$/.test(location.hostname)) api = '';
  function gpc() {
    return navigator.globalPrivacyControl === true;
  }
  function on() {
    return store.get(OFF) !== '1' && !gpc();
  }
  function signedIn() {
    return !!store.get(SES);
  }
  function id() {
    var v = store.get(ID) || '';
    if (!/^[A-Za-z0-9_-]{22}$/.test(v)) {
      var a = new Uint8Array(16);
      crypto.getRandomValues(a);
      v = btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 22);
      store.set(ID, v);
    }
    return v;
  }
  function queue() {
    try {
      var q = JSON.parse(store.get(Q) || '[]');
      return Array.isArray(q) ? q : [];
    } catch (e) {
      return [];
    }
  }
  function send() {
    if (!api || busy || !on()) return;
    if (signedIn()) {
      if (queue().length) store.set(Q, '[]');
      return;
    }
    var part = queue().slice(0, 200);
    if (!part.length) return;
    busy = true;
    // text/plain needs no CORS preflight; keepalive lets it finish as the page closes
    fetch(api + '/usage', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ a: id(), ev: part }),
      keepalive: true
    })
      .then(function (r) {
        if (r.ok) store.set(Q, JSON.stringify(queue().slice(part.length)));
      })
      .catch(function () {})
      .then(function () {
        busy = false;
      });
  }
  // kind 'o' = opened in the video window, 'm' = marked ('w' watched, 's' favourite, 'x' not useful, '0' cleared)
  function note(kind, vid, val) {
    if (!api || !on() || signedIn() || !/^[\w-]{11}$/.test(vid || '')) return;
    var q = queue();
    q.push([kind, vid, val || '', Date.now()]);
    store.set(Q, JSON.stringify(q.slice(-500)));
    clearTimeout(timer);
    timer = setTimeout(send, 4000);
  }
  function setOn(yes) {
    store.set(OFF, yes ? '0' : '1');
    if (!yes) {
      clearTimeout(timer);
      try {
        localStorage.removeItem(ID);
        localStorage.removeItem(Q);
      } catch (e) {}
    }
    paint();
  }
  // the switch in Help
  var sw = document.getElementById('usage-on'),
    swNote = document.getElementById('usage-gpc');
  function paint() {
    if (!sw) return;
    sw.checked = on();
    sw.disabled = gpc();
    if (swNote) swNote.hidden = !gpc();
  }
  if (sw)
    sw.addEventListener('change', function () {
      setOn(sw.checked);
    });
  paint();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') send();
  });
  send(); // anything left from last time
  return { note: note, on: on, setOn: setOn };
})();
