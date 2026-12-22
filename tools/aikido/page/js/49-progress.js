// The Progress tab: a training diary from the levels (20-ticks.js). At the top, how many things are at each level
// and what is due a revisit (oldest first); below, every level set or confirmed, newest first, grouped by day.
// Any name opens that technique's dialog, or jumps to the item's place in the Syllabus tab.
var paintProg = (function () {
  var box = document.querySelector('#progress .prog-in');
  if (!box) return null;
  var filter = 'all',
    limit = 150,
    NAMES = null;
  // every thing that has a level, by storage key: {name, where, tech | go}
  function things() {
    if (NAMES) return NAMES;
    NAMES = {};
    document.querySelectorAll('h3.tk[id^="tech-"]').forEach(function (h) {
      var k = h.id.slice(5),
        card = document.querySelector('#syllabus .syl-item input[data-techs~="' + k + '"]');
      NAMES[TK + k] = {
        name: h.textContent.replace(/^#/, '').trim(),
        where: card ? place(card) : 'Techniques',
        tech: k
      };
    });
    document.querySelectorAll('input.lvl-in[data-key]').forEach(function (c) {
      var k = 'aikido-chk-' + c.dataset.key;
      if (NAMES[k] || c.closest('#vd, #progress')) return;
      var it = c.closest('.syl-item, .syl-also-i, li, tr'),
        nm = it && it.querySelector('.syl-form, h4');
      if (!nm && it && it.tagName === 'TR')
        nm = {
          textContent: [].slice
            .call(it.cells, 0, 2)
            .map(function (td) {
              return td.textContent.trim();
            })
            .filter(Boolean)
            .join(': ')
        };
      NAMES[k] = {
        name: ((nm || it || c.parentNode).textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80),
        where: place(c),
        go: it && it.id
      };
    });
    return NAMES;
  }
  function place(el) {
    var st = el.closest('.syl-stage'),
      col = el.closest('.syl-col');
    if (!st) return 'Techniques';
    var n = +st.dataset.stage,
      sec = n === 0 && el.closest('.syl-path') ? prevH2(el) : '';
    return (
      (n === 0 ? 'Getting started' + (sec ? ': ' + sec : '') : n > 6 ? 'Dan' : 'Stage ' + n) +
      (col ? ' · ' + (col.dataset.c === 'kai' ? 'Kai' : 'Iwama') : '')
    );
  }
  function prevH2(el) {
    var all = [].slice.call(document.querySelectorAll('#syllabus-0 h2')),
      h = null;
    all.forEach(function (x) {
      if (x.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) h = x;
    });
    return h ? h.textContent.replace(/^#/, '').split(':')[0].trim() : '';
  }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function dots(l) {
    var s = el('span', 'lvl');
    s.dataset.lv = l;
    s.setAttribute('aria-label', LVNAME[l]);
    for (var i = 1; i <= 3; i++) {
      var b = el('button', i <= l ? 'on' : '');
      b.disabled = true;
      s.appendChild(b);
    }
    return s;
  }
  function nameBtn(th) {
    var b = el('button', 'prog-n', th.name);
    b.type = 'button';
    if (th.tech) b.dataset.tech = th.tech;
    b.dataset.go = th.tech ? 'tech-' + th.tech : th.go || '';
    return b;
  }
  var DF = { weekday: 'long', day: 'numeric', month: 'long' };
  function dayName(t) {
    var d = new Date(t),
      s = d.toLocaleDateString('en-GB', DF);
    return d.getFullYear() === new Date().getFullYear() ? s : s + ' ' + d.getFullYear();
  }
  function short(t) {
    return t
      ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
      : 'date not recorded';
  }
  // what's due a revisit, oldest first (no date recorded counts as oldest); and what comes due next
  function dueList() {
    var th = things(),
      due = [],
      soon = [];
    Object.keys(th).forEach(function (k) {
      var l = lvk(k),
        t = since(k);
      if (!l) return;
      var at = t + LVDUE[l] * DAY;
      (!t || Date.now() > at ? due : soon).push({ k: k, l: l, t: t, at: at });
    });
    var by = function (f) {
      return function (a, b) {
        return a[f] - b[f];
      };
    };
    return { due: due.sort(by('t')), soon: soon.sort(by('at')) };
  }
  // Look at this again: the oldest thing due, one at a time. Watch it (or go to it), then set its level or confirm
  // it; it's then no longer due and the next one shows. Skip moves on without recording anything.
  var skipped = {};
  function nextCard(d) {
    var th = things(),
      card = el('div', 'prog-rev'),
      todo = d.due.filter(function (x) {
        return !skipped[x.k];
      });
    if (!d.due.length) {
      card.classList.add('none');
      card.appendChild(el('h2', '', 'Nothing to look at again right now'));
      if (d.soon.length) {
        var p = el('p', 'prog-rev-w', 'Coming up: ');
        d.soon.slice(0, 3).forEach(function (x, i) {
          if (i) p.appendChild(document.createTextNode(', '));
          p.appendChild(nameBtn(th[x.k]));
          var days = Math.max(1, Math.ceil((x.at - Date.now()) / DAY));
          p.appendChild(document.createTextNode(' in ' + days + (days > 1 ? ' days' : ' day')));
        });
        card.appendChild(p);
      } else
        card.appendChild(
          el('p', 'prog-rev-w', 'Set a level on something and it comes back here when it is due a revisit.')
        );
      return card;
    }
    card.appendChild(el('div', 'prog-rev-h', d.due.length + ' to look at again \u00b7 oldest first'));
    if (!todo.length) {
      card.appendChild(el('p', 'prog-rev-w', 'You have skipped the rest.'));
      var again = el('button', 'prog-skip', 'Start again from the oldest');
      again.type = 'button';
      again.onclick = function () {
        skipped = {};
        render();
      };
      card.appendChild(again);
      return card;
    }
    var x = todo[0],
      it = th[x.k];
    card.appendChild(el('h2', '', it.name));
    if (it.tech) {
      var sub = document.getElementById('tech-' + it.tech).nextElementSibling;
      if (sub && sub.classList.contains('sub')) {
        var s = sub.cloneNode(true);
        s.querySelectorAll('a').forEach(function (a) {
          a.remove();
        });
        card.appendChild(el('p', 'prog-rev-m', s.textContent.replace(/[\s\u00b7]+$/, '')));
      }
    }
    card.appendChild(
      el(
        'p',
        'prog-rev-w',
        LVNAME[x.l] +
          (x.t ? ' on ' + short(x.t) + ', ' + ago(x.t) : ', date not recorded') +
          ' \u00b7 ' +
          it.where
      )
    );
    var act = el('div', 'prog-rev-a'),
      vids = it.tech && typeof techVids === 'function' && techVids(it.tech).length,
      go = nameBtn(it);
    go.className = 'prog-n prog-go';
    go.textContent = vids ? 'Watch the videos' : 'Go to it';
    act.appendChild(go);
    var lab = el('label', 'happy'),
      cb = document.createElement('input');
    cb.type = 'checkbox';
    if (it.tech) cb.dataset.techs = it.tech;
    else cb.dataset.key = x.k.slice('aikido-chk-'.length);
    lab.appendChild(cb);
    act.appendChild(lab);
    lvlize(cb, true);
    var skip = el('button', 'prog-skip', 'Skip');
    skip.type = 'button';
    skip.onclick = function () {
      skipped[x.k] = 1;
      render();
    };
    act.appendChild(skip);
    card.appendChild(act);
    return card;
  }
  // the number due, on the Progress tab button, so it shows from anywhere
  function badge(n) {
    var t = document.querySelector('.tabsw button[data-tab="prog"]');
    if (!t) return;
    var b = t.querySelector('.tab-n');
    if (!b) {
      b = el('span', 'tab-n');
      t.appendChild(b);
    }
    b.hidden = !n;
    b.textContent = n;
    t.title = n ? n + ' to look at again' : '';
  }
  function render() {
    var th = things(),
      keys = Object.keys(th),
      n = [0, 0, 0],
      dl = dueList(),
      due = dl.due;
    keys.forEach(function (k) {
      var l = lvk(k);
      for (var i = 0; i < l; i++) n[i]++;
    });
    box.textContent = '';
    box.appendChild(
      el(
        'p',
        'prog-lead',
        'Your training diary: every level you set or confirm, newest first. Anything not confirmed for a while is listed as due a revisit: Learnt after 2 weeks, Practised after 4, Confident after 3 months.'
      )
    );
    box.appendChild(nextCard(dl));
    var sum = el('div', 'prog-sum');
    [
      [n[0], 'Learnt or above', 'l1'],
      [n[1], 'Practised or above', 'l2'],
      [n[2], 'Confident', 'l3'],
      [due.length, 'Due a revisit', 'ld']
    ].forEach(function (x) {
      var t = el('div', 'prog-tile ' + x[2]);
      t.appendChild(el('div', 'n', x[0]));
      t.appendChild(el('div', 'l', x[1] + ' · of ' + keys.length));
      sum.appendChild(t);
    });
    box.appendChild(sum);
    if (due.length) {
      var db = el('div', 'prog-due');
      db.appendChild(el('h2', '', 'All due a revisit'));
      due.forEach(function (d) {
        var r = el('div', 'prog-ev');
        r.appendChild(el('span', 'tm', d.t ? ago(d.t).replace(' ago', '') : 'no date'));
        var w = el('span', 'what');
        w.appendChild(nameBtn(th[d.k]));
        w.appendChild(el('span', 'where', ' · ' + LVNAME[d.l] + ' ' + short(d.t) + ' · ' + th[d.k].where));
        if (skipped[d.k]) r.classList.add('skipped');
        r.appendChild(w);
        r.appendChild(dots(d.l));
        db.appendChild(r);
      });
      box.appendChild(db);
    }
    var fl = el('div', 'prog-filters');
    fl.setAttribute('role', 'group');
    fl.setAttribute('aria-label', 'Show');
    [
      ['all', 'Everything'],
      ['lv', 'Level changes'],
      ['ok', 'Confirmations']
    ].forEach(function (f) {
      var b = el('button', f[0] === filter ? 'on' : '', f[1]);
      b.type = 'button';
      b.onclick = function () {
        filter = f[0];
        render();
      };
      fl.appendChild(b);
    });
    box.appendChild(fl);
    var evs = logAll()
      .filter(function (e) {
        return th[e.k] && (filter === 'all' || (filter === 'ok') === !!e.c);
      })
      .sort(function (a, b) {
        return b.t - a.t;
      });
    if (!evs.length) {
      box.appendChild(
        el(
          'p',
          'prog-empty',
          logAll().length
            ? 'Nothing here with this filter.'
            : 'Nothing yet. Set a level on any technique or item (Learnt, Practised, Confident) and it appears here, dated.'
        )
      );
      return;
    }
    var day = null,
      list = el('div', 'prog-diary');
    evs.slice(0, limit).forEach(function (e) {
      var d = e.t ? dayName(e.t) : 'Before dates were kept';
      if (d !== day) {
        day = d;
        list.appendChild(el('h3', 'prog-day', d));
      }
      var r = el('div', 'prog-ev'),
        what = el('span', 'what'),
        ch = el('span', 'ch');
      r.appendChild(
        el(
          'span',
          'tm',
          e.t ? new Date(e.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''
        )
      );
      what.appendChild(nameBtn(th[e.k]));
      what.appendChild(el('span', 'where', ' · ' + th[e.k].where));
      r.appendChild(what);
      if (e.c) ch.appendChild(document.createTextNode('confirmed ' + LVNAME[e.v]));
      else {
        ch.appendChild(document.createTextNode((e.p ? LVNAME[e.p] : '—') + ' → '));
        ch.appendChild(el('b', 'l' + e.v, e.v ? LVNAME[e.v] : 'not started'));
      }
      r.appendChild(ch);
      list.appendChild(r);
    });
    box.appendChild(list);
    if (evs.length > limit) {
      var more = el('button', 'prog-more', 'Show older entries (' + (evs.length - limit) + ' more)');
      more.type = 'button';
      more.onclick = function () {
        limit += 300;
        render();
      };
      box.appendChild(more);
    }
  }
  // names without videos (or items) jump to their place; techniques with videos open the dialog (48-syllabus.js)
  box.addEventListener('click', function (e) {
    var b = e.target.closest('.prog-n');
    if (b && b.dataset.go) jump(b.dataset.go);
  });
  var paint = function () {
    badge(dueList().due.length);
    if (!box.closest('section').hidden) render();
  };
  // (when the page opens on #progress the tab is already showing)
  paint();
  return paint;
})();
