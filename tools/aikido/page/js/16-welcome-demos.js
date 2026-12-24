// The welcome's live demos (page/welcome.html, step 1): small copies of the library's own controls, each running a
// short loop while it's on screen in the dialog (and the dialog is open). With reduced motion each just shows its end state.
function wzDemos(dlg) {
  if (dlg._wz) return;
  dlg._wz = true;
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches,
    LC = ['', 'var(--l1)', 'var(--l2)', 'var(--l3)', 'var(--l4)'],
    LN = ['Not started', 'Aware', 'Learnt', 'Practised', 'Confident'],
    root = dlg.querySelector('.wz-body');
  function q(el, s) {
    return el.querySelector(s);
  }
  function wait(ms) {
    return new Promise(function (r) {
      setTimeout(r, RM ? 0 : ms);
    });
  }
  function setLv(el, l, name) {
    el.querySelectorAll('.wz-d i').forEach(function (i, k) {
      i.style.background = i.style.borderColor = k < l ? LC[l] : '';
    });
    var b = q(el, 'b');
    if (b && name !== false) {
      b.textContent = LN[l];
      b.style.color = l ? LC[l] : '';
    }
  }
  dlg.querySelectorAll('.wz-lvc.l2').forEach(function (e) {
    setLv(e, 2, false);
  });
  // each demo: a paint of its resting state, and a loop that runs while it's visible
  var on = {};
  function loop(el, fn) {
    var key = el.dataset.demo;
    if (RM || !window.IntersectionObserver) return;
    new IntersectionObserver(
      function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting && !on[key]) {
            on[key] = true;
            (function run() {
              fn().then(function () {
                if (on[key] && dlg.open) setTimeout(run, 900);
                else on[key] = false;
              });
            })();
          } else if (!e.isIntersecting) on[key] = false;
        });
      },
      { root: root, threshold: 0.4 }
    ).observe(el);
  }
  var demo = function (n) {
    return q(dlg, '[data-demo="' + n + '"]');
  };

  // the technique card: videos viewed one by one, a couple marked, then Watch again
  (function (el) {
    var m = q(el, '.wz-marks'),
      ICON = { p: '▸', v: '▸', w: '✓', s: '★', x: '✗' };
    function paint(st, pop) {
      m.textContent = '';
      st.forEach(function (s, k) {
        var i = document.createElement('i');
        i.className = 'tcm-' + s + (k === pop ? ' wz-pop' : '');
        i.textContent = ICON[s];
        m.appendChild(i);
      });
      var left = st.filter(function (s) {
          return s === 'p';
        }).length,
        viewed = st.length - left,
        fav = st.filter(function (s) {
          return s === 's';
        }).length;
      q(el, '.wz-left').textContent = left ? left + ' to watch' : 'All viewed';
      q(el, '.wz-sub').textContent = viewed
        ? viewed + ' viewed' + (fav ? ' · ' + fav + ' favourite' : '')
        : st.length + ' videos';
      q(el, '.wz-go-b').textContent = left ? '▶ Watch' : '▶ Watch again';
    }
    var lv = q(el, '.wz-lvc');
    paint(['w', 'v', 's', 'v', 'p', 'p', 'p', 'p']);
    setLv(lv, 2);
    loop(el, async function () {
      var st = ['p', 'p', 'p', 'p', 'p', 'p', 'p', 'p'],
        seq = ['w', 'v', 's', 'w', 'v', 'w', 'v', 'w'];
      paint(st);
      setLv(lv, 0);
      await wait(900);
      for (var k = 0; k < st.length; k++) {
        q(el, '.wz-go-b').classList.add('hot');
        await wait(350);
        q(el, '.wz-go-b').classList.remove('hot');
        st[k] = seq[k];
        paint(st, k);
        if (k === 2) setLv(lv, 1);
        if (k === 5) setLv(lv, 2);
        await wait(600);
      }
      await wait(2600);
    });
  })(demo('card'));

  // the syllabus: TAE, then Kai, one at a time
  (function (el) {
    function paint(v) {
      ['iw', 'kai'].forEach(function (k) {
        q(el, '.wz-ck.' + k).classList.toggle('on', v === k);
        q(el, '.wz-col.' + k).classList.toggle('on', v === k);
      });
    }
    paint('iw');
    loop(el, async function () {
      paint('iw');
      await wait(2600);
      paint('kai');
      await wait(2600);
    });
  })(demo('syl'));

  // levels: one technique climbs; the grade's lines under the stage pills fill
  (function (el) {
    var labs = el.querySelectorAll('.wz-lvl span'),
      pills = el.querySelectorAll('.wz-p'),
      OTHER = [[100, 100, 90, 70], null, [30, 10, 0, 0], [0, 0, 0, 0]];
    function paint(l, s2) {
      labs.forEach(function (lb, k) {
        var i = lb.querySelector('i');
        i.style.background = i.style.borderColor = k < l ? LC[l] : '';
        lb.style.color = k === l - 1 ? LC[l] : '';
      });
      pills.forEach(function (p, j) {
        var w = OTHER[j] || s2;
        p.querySelectorAll('.wz-ps i').forEach(function (b, k) {
          b.style.width = w[k] + '%';
        });
      });
      var n = s2.map(function (x) {
        return Math.round((x * 9) / 100);
      });
      q(el, '.wz-gn').innerHTML =
        '5th kyu: <b class="l1">' +
        n[0] +
        '</b> · <b class="l2">' +
        n[1] +
        '</b> · <b class="l3">' +
        n[2] +
        '</b> · <b class="l4">' +
        n[3] +
        '</b> of 9';
    }
    paint(3, [78, 56, 33, 11]);
    loop(el, async function () {
      var s = [
        [22, 0, 0, 0],
        [56, 22, 0, 0],
        [78, 44, 22, 0],
        [89, 67, 44, 22]
      ];
      paint(0, [0, 0, 0, 0]);
      await wait(900);
      for (var l = 1; l <= 4; l++) {
        paint(l, s[l - 1]);
        await wait(1300);
      }
      await wait(2200);
    });
  })(demo('levels'));

  // search: typing, and the results appear
  (function (el) {
    var rows = el.querySelectorAll('.wz-r');
    function paint(t, show, sel) {
      q(el, '.wz-qt').textContent = t;
      q(el, '.wz-ph').hidden = !!t;
      q(el, '.wz-dd').style.opacity = show ? 1 : 0;
      rows.forEach(function (r, x) {
        r.classList.toggle('sel', x === sel);
      });
    }
    paint('sankyo', true, 0);
    loop(el, async function () {
      paint('', false, 0);
      await wait(1000);
      for (var k = 1; k <= 6; k++) {
        paint('sankyo'.slice(0, k), k >= 3, 0);
        await wait(170);
      }
      for (var j = 0; j < rows.length; j++) {
        paint('sankyo', true, j);
        await wait(700);
      }
      await wait(1600);
    });
  })(demo('search'));

  // rating: a favourite on one video, not useful on another (a copy of the real mark buttons, under its own class .wz-mk)
  (function (el) {
    var rows = el.querySelectorAll('.wz-np');
    function btn(r, s) {
      return rows[r].querySelector('[data-s="' + s + '"]');
    }
    function set(r, s) {
      rows[r].querySelectorAll('button').forEach(function (b) {
        b.classList.toggle('on', b.dataset.s === s);
      });
    }
    async function tap(r, s) {
      var b = btn(r, s);
      b.classList.add('wz-tap');
      await wait(260);
      set(r, s);
      await wait(420);
      b.classList.remove('wz-tap');
    }
    set(0, 's');
    set(1, 'x');
    loop(el, async function () {
      set(0, '');
      set(1, '');
      await wait(1000);
      await tap(0, 's');
      await wait(900);
      await tap(1, 'x');
      await wait(2600);
    });
  })(demo('rate'));

  // sync: a level set on the laptop reaches the phone
  (function (el) {
    var a = q(el, '.wz-lvc.a'),
      b = q(el, '.wz-lvc.b'),
      w = q(el, '.wz-wire');
    setLv(a, 3, false);
    setLv(b, 3, false);
    loop(el, async function () {
      setLv(a, 1, false);
      setLv(b, 1, false);
      await wait(1100);
      setLv(a, 3, false);
      await wait(500);
      w.classList.add('go');
      q(w, 'span').textContent = 'syncing';
      await wait(1300);
      w.classList.remove('go');
      q(w, 'span').textContent = 'in step';
      setLv(b, 3, false);
      await wait(2600);
    });
  })(demo('sync'));
}
