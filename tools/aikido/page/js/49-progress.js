// The Progress tab: a training diary from the levels (20-ticks.js). At the top, how many things are at each level;
// below, everything with a level, grouped by level, and the full history, newest first, grouped by day.
// Any name opens that technique's dialog, or jumps to the item's place in the Syllabus tab.
var paintProg = (function () {
  var box = document.querySelector('#progress .prog-in');
  if (!box) return null;
  var vfilter = 's',
    // which half is showing: 'tech' (levels) or 'vid' (videos); remembered in this browser
    pview = store.get('aikido-prog-view') === 'vid' ? 'vid' : 'tech',
    // lists show their first SHOW entries; a list's "Show more" opens it fully (open[list name] = 1)
    SHOW = 10,
    opened = {},
    filter = 'all',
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
        name: headName(h),
        where: card ? place(card) : 'Techniques',
        tech: k
      };
    });
    document.querySelectorAll('input.lvl-in[data-key]').forEach(function (c) {
      var k = 'aikido-chk-' + c.dataset.key;
      if (NAMES[k] || c.closest('#vd, #progress')) return;
      var it = c.closest('.syl-item, .syl-also-i, li, tr'),
        nm = it && it.querySelector('.syl-form, h4'),
        name;
      if (nm) name = plain(nm);
      else if (it && it.tagName === 'TR')
        name = [].slice.call(it.cells, 0, 2).map(plain).filter(Boolean).join(': ');
      else name = plain(it || c.parentNode);
      NAMES[k] = {
        name: name.slice(0, 80),
        where: place(c),
        go: it && it.id
      };
    });
    return NAMES;
  }
  // an element's words, without the level control (its buttons and date) inside it
  function plain(e) {
    var x = e.cloneNode(true);
    x.querySelectorAll('.lvl, .lvl-when, input, .vid, .anchor').forEach(function (y) {
      y.remove();
    });
    return x.textContent.replace(/\s+/g, ' ').trim();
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
    for (var i = 1; i <= NLV; i++) {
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
  // when a key reached its current level: its latest diary entry that set that level (not an old confirmation)
  function reached(k, l) {
    var t = 0;
    logAll().forEach(function (e) {
      if (e.k === k && !e.c && logLv(e.v) === l && e.t > t) t = e.t;
    });
    return t || since(k);
  }
  function history(th) {
    var evs = logAll()
      .filter(function (e) {
        return th[e.k];
      })
      .sort(function (a, b) {
        return b.t - a.t;
      });
    var d = el('details', 'prog-hist');
    d.appendChild(el('summary', '', 'Full history: every change, by day (' + evs.length + ')'));
    var day = null;
    evs.slice(0, limit).forEach(function (e) {
      var dn = e.t ? dayName(e.t) : 'Before dates were kept';
      if (dn !== day) {
        day = dn;
        d.appendChild(el('h3', 'prog-day', dn));
      }
      var r = el('div', 'prog-ev'),
        what = el('span', 'what'),
        ch = el('span', 'ch'),
        v = logLv(e.v),
        p = logLv(e.p);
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
      // confirmations, written by older versions
      if (e.c) ch.appendChild(document.createTextNode('confirmed ' + LVNAME[v]));
      else {
        ch.appendChild(document.createTextNode((p ? LVNAME[p] : '—') + ' → '));
        ch.appendChild(el('b', 'l' + v, v ? LVNAME[v] : 'not started'));
      }
      r.appendChild(ch);
      d.appendChild(r);
    });
    if (evs.length > limit) {
      var more = el('button', 'prog-more', 'Show older entries (' + (evs.length - limit) + ' more)');
      more.type = 'button';
      more.onclick = function () {
        limit += 300;
        render();
        box.querySelector('.prog-hist').open = true;
      };
      d.appendChild(more);
    }
    return d;
  }
  // the first SHOW rows of a list, then a button that shows the rest
  function addRows(parent, rows, name) {
    var all = opened[name] ? rows : rows.slice(0, SHOW);
    all.forEach(function (r) {
      parent.appendChild(r);
    });
    if (rows.length > all.length) {
      var more = el('button', 'prog-more prog-showmore', 'Show ' + (rows.length - all.length) + ' more');
      more.type = 'button';
      more.onclick = function () {
        opened[name] = 1;
        render();
      };
      parent.appendChild(more);
    }
  }
  // the switch between the two halves
  function viewSwitch(nTech, nVid) {
    var w = el('div', 'prog-view');
    w.setAttribute('role', 'tablist');
    [
      ['tech', 'Techniques', nTech],
      ['vid', 'Videos', nVid]
    ].forEach(function (x) {
      var b = el('button', pview === x[0] ? 'on' : '');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', pview === x[0]);
      b.dataset.view = x[0];
      b.appendChild(document.createTextNode(x[1] + ' '));
      b.appendChild(el('span', 'prog-view-n', x[2]));
      b.onclick = function () {
        pview = x[0];
        store.set('aikido-prog-view', pview);
        render();
      };
      w.appendChild(b);
    });
    return w;
  }
  function render() {
    var th = things(),
      keys = Object.keys(th),
      n = [0, 0, 0, 0, 0],
      at = [[], [], [], [], []];
    keys.forEach(function (k) {
      var l = lvk(k);
      n[l]++;
      if (l) at[l].push({ k: k, l: l, t: reached(k, l) });
    });
    var hist = box.querySelector('.prog-hist'),
      histOpen = hist && hist.open;
    box.textContent = '';
    // videos viewed or marked
    var vs = seenAll(),
      ts0 = jget(TS) || {};
    Object.keys(ts0).forEach(function (k) {
      var m = /^aikido-vid-([\w-]{11})$/.exec(k);
      if (m && vstatus(m[1])) vs[m[1]] = 1;
    });
    var nVid = Object.keys(vs).filter(pageVid).length; // videos since removed from the site aren't counted
    box.appendChild(viewSwitch(keys.filter(lvk).length, nVid));
    if (pview === 'vid') {
      box.appendChild(videosPart());
      return;
    }
    box.appendChild(
      el('p', 'prog-lead', 'Where you are with each technique and item, and the date you got there.')
    );
    // the tiles: how many at each level (click one to show only that level)
    var sum = el('div', 'prog-sum');
    [1, 2, 3, 4].forEach(function (l) {
      var t = el('button', 'prog-tile l' + l + (filter === l ? ' on' : ''));
      t.type = 'button';
      t.appendChild(el('div', 'n', n[l]));
      t.appendChild(el('div', 'l', LVNAME[l]));
      t.onclick = function () {
        filter = filter === l ? 'all' : l;
        render();
      };
      sum.appendChild(t);
    });
    box.appendChild(sum);
    // by level, Aware first; in each, newest to reach it first
    var any = false;
    [1, 2, 3, 4].forEach(function (l) {
      if (filter !== 'all' && filter !== l) return;
      var list = at[l].sort(function (a, b) {
        return b.t - a.t;
      });
      if (!list.length) return;
      any = true;
      var g = el('section', 'prog-lv');
      var h = el('h2', 'prog-lv-h');
      h.appendChild(dots(l));
      h.appendChild(el('b', 'l' + l, LVNAME[l]));
      h.appendChild(el('span', '', ' ' + list.length));
      g.appendChild(h);
      var rows = [];
      list.forEach(function (x) {
        var r = el('div', 'prog-ev'),
          what = el('span', 'what');
        r.appendChild(el('span', 'tm', x.t ? short(x.t) : '—'));
        what.appendChild(nameBtn(th[x.k]));
        what.appendChild(el('span', 'where', ' · ' + th[x.k].where));
        r.appendChild(what);
        r.appendChild(el('span', 'ch', x.t ? ago(x.t) : 'date not recorded'));
        rows.push(r);
      });
      addRows(g, rows, 'lv' + l + filter);
      box.appendChild(g);
    });
    if (!any)
      box.appendChild(
        el(
          'p',
          'prog-empty',
          filter === 'all'
            ? 'Nothing started yet. Mark any technique or item Aware, Learning, Practising or Confident and it appears here, dated.'
            : 'Nothing at ' + LVNAME[filter] + ' yet.'
        )
      );
    if (filter !== 'all') {
      var all = el('button', 'prog-more', 'Show all');
      all.type = 'button';
      all.onclick = function () {
        filter = 'all';
        render();
      };
      box.appendChild(all);
    }
    var hh = history(th);
    if (histOpen) hh.open = true;
    box.appendChild(hh);
  }
  // Videos: the ones you've marked, by mark (with the date), and every one you've opened, newest first
  var VIDS = null;
  document.addEventListener('xref', function () {
    VIDS = null; // the .xref sections are in (05-xref.js): their videos too
  });
  function pageVid(id) {
    if (!VIDS) {
      VIDS = {};
      // techniques first, so a video opens with its technique's list
      [].forEach.call(document.querySelectorAll('#techniques .vid[data-u], .vid[data-u]'), function (v) {
        var m = /[?&]v=([\w-]{11})/.exec(v.dataset.u);
        if (m && !VIDS[m[1]]) VIDS[m[1]] = v;
      });
    }
    return VIDS[id];
  }
  function vidRow(id, t, mark) {
    var v = pageVid(id);
    if (!v) return null;
    var r = el('div', 'prog-ev'),
      what = el('span', 'what'),
      a = v.querySelector('a.yt'),
      lb = v.querySelector('.lbl'),
      src = v.querySelector('.src');
    r.appendChild(el('span', 'tm', t ? short(t) : '\u2014'));
    var b = el('button', 'prog-n prog-v', a.textContent);
    b.type = 'button';
    b.dataset.v = id;
    if (mark) b.dataset.vs = mark;
    what.appendChild(b);
    if (lb) what.appendChild(el('span', lb.className, lb.textContent));
    if (src) what.appendChild(el('span', 'where', ' ' + src.textContent));
    var h = v.closest('#techniques') && v.closest('.tw');
    while (h && !(h.matches && h.matches('h3.tk'))) h = h.previousElementSibling;
    if (h) {
      var nm = [].map
        .call(h.querySelectorAll('.niw, .nkai, .noth'), function (x) {
          return x.textContent;
        })
        .join(' / ');
      what.appendChild(el('span', 'where', ' \u00b7 ' + (nm || h.textContent.replace(/^#/, '').trim())));
    }
    r.appendChild(what);
    r.appendChild(el('span', 'ch', t ? ago(t) : ''));
    return r;
  }
  function videosPart() {
    var ts = jget(TS) || {},
      by = { s: [], w: [], x: [] },
      seen = seenAll();
    Object.keys(ts).forEach(function (k) {
      var m = /^aikido-vid-([\w-]{11})$/.exec(k);
      var s = m && vstatus(m[1]);
      if (s && by[s] && pageVid(m[1])) by[s].push({ id: m[1], t: ts[k] > 1e12 ? ts[k] : 0 });
    });
    var viewed = Object.keys(seen)
      .filter(pageVid)
      .map(function (id) {
        return { id: id, t: seen[id] };
      });
    var g = el('section', 'prog-vids');
    g.appendChild(
      el(
        'p',
        'prog-lead',
        'The videos you\u2019ve marked in the video window, by mark, with the date you marked them; and every video you\u2019ve viewed. Click a title to play it.'
      )
    );
    var sum = el('div', 'prog-sum');
    [
      ['s', '\u2605 Favourite', by.s],
      ['w', '\u2713 Watched', by.w],
      ['x', '\u2717 Not useful', by.x],
      ['v', 'Viewed', viewed]
    ].forEach(function (x) {
      var t = el('button', 'prog-tile vt-' + x[0] + (vfilter === x[0] ? ' on' : ''));
      t.type = 'button';
      t.appendChild(el('div', 'n', x[2].length));
      t.appendChild(el('div', 'l', x[1]));
      t.onclick = function () {
        vfilter = x[0];
        render();
      };
      sum.appendChild(t);
    });
    g.appendChild(sum);
    var list = (vfilter === 'v' ? viewed : by[vfilter]).sort(function (a, b) {
      return b.t - a.t;
    });
    var rows = [];
    list.forEach(function (x) {
      var r = vidRow(x.id, x.t, vfilter === 'v' ? vstatus(x.id) : vfilter);
      if (r) rows.push(r);
    });
    addRows(g, rows, 'v' + vfilter);
    if (!list.length)
      g.appendChild(
        el(
          'p',
          'prog-empty',
          vfilter === 'v'
            ? 'Nothing yet. Videos you view are listed here, newest first.'
            : 'Nothing marked ' +
                { s: 'favourite', w: 'watched', x: 'not useful' }[vfilter] +
                ' yet. Mark a video under it in the video window.'
        )
      );
    return g;
  }
  // names without videos (or items) jump to their place; techniques with videos open the dialog (48-syllabus.js)
  box.addEventListener('click', function (e) {
    var b = e.target.closest('.prog-n');
    // a video opens in the video window, from its place on the page
    if (b && b.dataset.v) {
      var v = pageVid(b.dataset.v);
      if (v) v.querySelector('a.yt').click();
      return;
    }
    if (b && b.dataset.go) jump(b.dataset.go);
  });
  var paint = function () {
    if (!box.closest('section').hidden) render();
  };
  // (when the page opens on #progress the tab is already showing)
  paint();
  return paint;
})();
