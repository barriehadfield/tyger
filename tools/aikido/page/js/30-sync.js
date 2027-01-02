// Optional sign-in: ticks sync across devices through the Worker in tools/aikido/sync-worker.
// sync: optional sign-in (name + password) so ticks follow a person across devices. See tools/aikido/sync-worker.
// Merge rule: for each tick the most recent change wins. Signed out, ticks stay on this device as before.
var sync = (function () {
  var API = document.body.dataset.sync || '',
    timer = null,
    busy = false,
    again = false;
  // a test copy of the service only with ?localsync (see CLAUDE.md); the local preview otherwise uses the live service
  if (/[?&]localsync\b/.test(location.search) && document.body.dataset.syncLocal)
    API = document.body.dataset.syncLocal;
  var btn = document.getElementById('acct'),
    box = document.getElementById('acctbox'),
    msg = document.getElementById('acctmsg');
  function ses() {
    return jget(SES);
  }
  function show() {
    var s = ses();
    btn.innerHTML = '';
    var sp = document.createElement('span');
    sp.textContent = s ? s.name : 'Sign in';
    btn.appendChild(sp);
    btn.title = s ? 'Signed in as ' + s.name : 'Sign in to sync your progress';
    btn.classList.toggle('in', !!s);
    box.querySelector('.out').hidden = !!s;
    box.querySelector('.in').hidden = !s;
    if (s) box.querySelector('.who').textContent = s.name;
  }
  function say(t, bad) {
    msg.textContent = t || '';
    msg.classList.toggle('bad', !!bad);
  }
  function call(method, path, body) {
    var s = ses(),
      h = { 'Content-Type': 'application/json' };
    if (s) h.Authorization = 'Bearer ' + s.token;
    return fetch(API + path, {
      method: method,
      headers: h,
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r
        .json()
        .catch(function () {
          return {};
        })
        .then(function (j) {
          if (!r.ok) {
            var e = new Error(j.error || 'Error ' + r.status);
            e.status = r.status;
            throw e;
          }
          return j;
        });
    });
  }
  function local() {
    var ts = jget(TS) || {},
      out = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (/^aikido-(chk|vid|seen)-/.test(k)) {
          var v = store.get(k);
          if (/^[0-3awsxv]$/.test(v)) out[k] = [v, ts[k] || 1];
        }
      }
    } catch (e) {}
    return out;
  }
  function now(quiet) {
    if (!API || !ses()) return Promise.resolve();
    if (busy) {
      again = true;
      return Promise.resolve();
    }
    busy = true;
    // the diary goes too: entries not yet sent, and back come entries from other devices since the last sync (seq)
    var sent = logAll().filter(function (e) {
      return !e.s;
    });
    return call('PUT', '/ticks', {
      ticks: local(),
      events: sent.slice(0, 1500).map(function (e) {
        return [e.k, e.v, e.p, e.t, e.c];
      }),
      seq: +store.get('aikido-log-seq') || 0
    })
      .then(function (j) {
        if (j.events) {
          var l = logAll(),
            have = {},
            id = function (k, t, c) {
              return k + '|' + t + '|' + (c ? 1 : 0);
            };
          l.forEach(function (e) {
            have[id(e.k, e.t, e.c)] = e;
          });
          sent.slice(0, 1500).forEach(function (e) {
            e.s = 1;
          });
          j.events.forEach(function (r) {
            var e = have[id(r[0], r[3], r[4])];
            if (e) e.s = 1;
            else l.push({ k: r[0], v: r[1], p: r[2], t: r[3], c: r[4], s: 1 });
          });
          store.set(LOG, JSON.stringify(l));
          if (j.seq) store.set('aikido-log-seq', String(j.seq));
        }
        var ts = jget(TS) || {},
          mine = local(),
          changed = false;
        Object.keys(j.ticks || {}).forEach(function (k) {
          var v = j.ticks[k];
          if (!mine[k] || v[1] > mine[k][1]) {
            store.set(k, v[0]);
            ts[k] = v[1];
            changed = true;
          }
        });
        store.set(TS, JSON.stringify(ts));
        if (inherit()) changed = true; // a split technique the pull gave a parent level to
        if (changed) paint();
        if (!quiet || /^(Saved|Synced)/.test(msg.textContent) || !msg.textContent)
          say('Saved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      })
      .catch(function (e) {
        if (e.status === 401) {
          store.set(SES, '');
          show();
          say('Signed out on this device. Sign in again to sync.', true);
        } else say('Could not sync just now; your progress is kept here and will sync later.', true);
      })
      .then(function () {
        busy = false;
        if (again) {
          again = false;
          now();
        }
      });
  }
  function later() {
    if (!API || !ses()) return;
    clearTimeout(timer);
    timer = setTimeout(function () {
      now(true);
    }, 300);
  }
  if (!btn) return { later: function () {} };
  if (!API) {
    btn.hidden = true;
    return { later: function () {} };
  }
  btn.onclick = function () {
    box.style.top =
      Math.max(
        btn.getBoundingClientRect().bottom,
        document.querySelector('.top').getBoundingClientRect().bottom
      ) +
      6 +
      'px';
    box.hidden = !box.hidden;
    if (!box.hidden) {
      say('');
      var n = box.querySelector('input[name=n]');
      if (!ses()) n.focus();
    }
  };
  document.addEventListener('click', function (e) {
    if (!box.hidden && !box.contains(e.target) && !btn.contains(e.target)) box.hidden = true;
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') box.hidden = true;
  });
  box.querySelector('form').onsubmit = function (e) {
    e.preventDefault();
    var f = e.target;
    say('Signing in…');
    call('POST', '/login', { name: f.n.value, password: f.p.value })
      .then(function (j) {
        store.set(SES, JSON.stringify({ name: j.name, token: j.token }));
        f.p.value = '';
        show();
        say(
          j.created
            ? 'New account made for ' + j.name + '. Your progress on this device is now saved to it.'
            : 'Signed in. Progress merged with your other devices.'
        );
        return now(true);
      })
      .catch(function (err) {
        say(err.status ? err.message : 'Could not reach the sync service.', true);
      });
  };
  box.querySelector('.signout').onclick = function () {
    call('POST', '/logout').catch(function () {});
    store.set(SES, '');
    show();
    say('Signed out. Your progress stays on this device.');
  };
  show();
  now(true);
  // pick up changes from other devices when the page opens and when you come back to the tab. No polling.
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') now(true);
  });
  return { later: later };
})();
paint();
