// Search box: name typeahead plus a full-text index built from the page.
// typeahead over names
var q = document.getElementById('q'),
  dd = document.getElementById('dd'),
  sel = -1,
  cur = [];
NAMES.forEach(function (x) {
  x.l = norm(x.n);
  x.le = norm(x.e || '');
});
function score(x, v) {
  var i = x.l.indexOf(v);
  if (i === 0) return 0;
  if (i > 0 && /[\s\-\/(]/.test(x.l[i - 1])) return 1;
  if (i > 0) return 3;
  var j = x.le.indexOf(v);
  if (j === 0 || (j > 0 && /[\s\-\/(]/.test(x.le[j - 1]))) return 4;
  return -1;
}
var kindRank = { Definition: 0, 'By attack': 1, Section: 3 };
function esc(t) {
  return String(t).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}
// full-text index, built from the page itself so it never drifts from the content
function norm(t) {
  return String(t)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u2019']/g, '')
    .replace(/[-_\/\u2010-\u2014]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
// an element's text as it reads: each video is just its title, set apart by " · ", with no style tags or (source)
// labels run into the next title, and a space between blocks and cells
function readable(el) {
  var c = el.cloneNode(true);
  c.querySelectorAll('.lbl, .src, .lvl, .lvl-when, input, button').forEach(function (x) {
    x.remove();
  });
  c.querySelectorAll('.vid').forEach(function (x) {
    x.insertAdjacentText('beforebegin', ' \u00b7 ');
  });
  c.querySelectorAll('td, th, div, li, p, br, dd, dt').forEach(function (x) {
    x.insertAdjacentText('afterend', ' ');
  });
  return c.textContent
    .replace(/\s+/g, ' ')
    .replace(/(\s*\u00b7\s*)+/g, ' \u00b7 ')
    .replace(/^\s*\u00b7\s*|\s*\u00b7\s*$/g, '')
    .replace(/([\u25b8:])\s*\u00b7\s*/g, '$1 ')
    .trim();
}
var UNITS = [],
  VIDS = [],
  fid = 0;
// the Techniques tab and the Syllabus tab at load; the secondary sections at the end of About (.xref) when they
// arrive (05-xref.js), after the rest, as they come in the page
onRoot(function (root) {
  var sec = '',
    sub = '';
  root
    .querySelectorAll(
      root === document
        ? 'main h1, main h2, main h3, main tbody tr, main li, main p, main .vid, .xref h1, .xref h2, .xref h3, .xref tbody tr, .xref li, .xref p, .xref .vid, #syllabus h2, #syllabus h3, #syllabus tbody tr, #syllabus li, #syllabus p'
        : 'h1, h2, h3, tbody tr, li, p, .vid'
    )
    .forEach(function (el) {
      var tg = el.tagName;
      function ht() {
        return tg === 'H3' && el.querySelector('.tc-lv')
          ? headName(el)
          : el.textContent.replace(/^\s*#/, '').trim();
      }
      // a section's h1 (Links, Sources and credits…) names what follows until its first h2
      if (tg === 'H1' || tg === 'H2') {
        sec = ht();
        sub = '';
        return;
      }
      if (tg === 'H3') {
        sub = ht();
        return;
      }
      var where = sub ? sec + ' \u203a ' + sub : sec;
      if (el.classList.contains('vid')) {
        var a = el.querySelector('a'),
          lb = el.querySelector('.lbl'),
          sr = el.querySelector('.src');
        if (!a) return;
        var lab = sr ? sr.dataset.l || '' : '',
          hdl = sr ? sr.textContent.trim() : '',
          title = a.textContent.trim();
        // people named in the title, longest key first, so "hitohiro saito" isn't also read as "saito" (Morihiro).
        // Only these are shown beside a result; the label's people (a channel's usual teachers) only help it be found.
        var who = LAB_PEOPLE[lab] || '',
          named = [],
          tt = norm(title);
        Object.keys(TITLE_PEOPLE)
          .sort(function (a, b) {
            return b.length - a.length;
          })
          .forEach(function (k) {
            var n = TITLE_PEOPLE[k];
            if (tt.indexOf(k) < 0) return;
            tt = tt.split(k).join(' ');
            if (named.indexOf(n) < 0) named.push(n);
            if (who.indexOf(n) < 0) who = n + (who ? ', ' + who : '');
          });
        var row = el.closest('tr'),
          rn = row
            ? (row.querySelector('td,th') || row).textContent
                .trim()
                .split(/[.:\u25b8]/)[0]
                .slice(0, 60)
            : '';
        if (!el.id) el.id = 'v' + ++fid;
        VIDS.push({
          el: el,
          title: title,
          tag: lb ? lb.textContent.trim() : '',
          lab: lab,
          hdl: hdl,
          who: who,
          named: named,
          where: rn || where,
          t: norm(title + ' ' + lab + ' ' + hdl + ' ' + who + ' ' + (lb ? lb.textContent : '')),
          kai: el.classList.contains('vid-kai'),
          iw: el.classList.contains('vid-iw')
        });
        return;
      }
      if (el.closest('#dd,nav,.fnl')) return; // not the footnote lists of principles and notes
      if (tg !== 'TR' && el.parentElement.closest('tbody tr, li')) return;
      if (tg === 'P' && el.closest('li')) return;
      var raw = readable(el);
      if (raw.length < 3) return;
      if (!el.id) el.id = 'f' + ++fid;
      // a technique's video table: name the row by the technique, not by its first video
      var name =
        tg === 'TR' && el.closest('table.tech')
          ? sub
          : tg === 'TR'
            ? readable(el.querySelector('td,th') || el)
                .split(/[.:\u25b8]/)[0]
                .slice(0, 60)
            : '';
      // a seminar chapter: name it by its seminar and class
      var sc = el.closest('.sem-c');
      if (sc) name = sub + ' \u00b7 ' + sc.querySelector('a.yt').textContent;
      UNITS.push({ el: el, raw: raw, t: norm(raw), where: where, name: name });
    });
  if (root !== document) return; // (a result's address in .xref lands once it's in: 45-jumps.js)
  try {
    var h = location.hash.slice(1);
    if (/^[fv]\d+$/.test(h)) {
      var el = document.getElementById(h);
      if (el) el.scrollIntoView({ block: 'start' });
    }
  } catch (_) {}
});
var CKEYS = Object.keys(CONCEPTS).map(function (k) {
  return [norm(k), CONCEPTS[k].map(norm)];
});
// each query word becomes a set of alternatives: the word itself (weight 0) plus any idea it names (weight 1)
function terms(v) {
  var whole = null;
  CKEYS.forEach(function (c) {
    if (c[0] === v || (v.length > 3 && c[0].indexOf(v) === 0 && c[0].indexOf(' ') < 0)) whole = c;
  });
  if (whole)
    return [
      [[v, 0]].concat(
        whole[1].map(function (x) {
          return [x, 1];
        })
      )
    ];
  return v
    .split(' ')
    .filter(Boolean)
    .map(function (w) {
      var alts = [[w, 0]];
      CKEYS.forEach(function (c) {
        if (c[0] === w || (w.length > 3 && c[0].indexOf(w) === 0))
          c[1].forEach(function (x) {
            alts.push([x, 1]);
          });
      });
      return alts;
    });
}
function hit(t, w) {
  var i = t.indexOf(w);
  while (i >= 0) {
    if (i === 0 || !/[a-z0-9]/.test(t[i - 1])) return 1;
    i = t.indexOf(w, i + 1);
  }
  return 0;
}
function match(t, ts) {
  var sc = 0;
  for (var k = 0; k < ts.length; k++) {
    var best = -1;
    for (var m = 0; m < ts[k].length; m++) {
      if (hit(t, ts[k][m][0])) {
        var w = ts[k][m][1];
        if (best < 0 || w < best) best = w;
      }
    }
    if (best < 0) return -1;
    sc += best;
  }
  return sc;
}
function snip(raw, ts) {
  var n = norm(raw),
    pos = -1,
    len = 0;
  ts.forEach(function (a) {
    a.forEach(function (x) {
      if (pos < 0) {
        var i = n.indexOf(x[0]);
        if (i >= 0) {
          pos = i;
          len = x[0].length;
        }
      }
    });
  });
  // norm() keeps length except for removed quotes/accents; close enough for a snippet window
  var st = Math.max(0, pos - 40),
    en = Math.min(raw.length, st + 140);
  if (st > 0) {
    var sp = raw.lastIndexOf(' ', st);
    st = sp > st - 15 ? sp + 1 : st;
  }
  if (en < raw.length) {
    var sp2 = raw.indexOf(' ', en);
    en = sp2 > 0 && sp2 < en + 15 ? sp2 : en;
  }
  var out = raw.slice(st, en);
  var e = esc(out);
  ts.forEach(function (a) {
    a.forEach(function (x) {
      if (x[0].length < 3) return;
      var re = new RegExp(
        '(^|[^a-z0-9])(' + x[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s\\-]') + ')',
        'gi'
      );
      e = e.replace(re, '$1<mark>$2</mark>');
    });
  });
  return (st > 0 ? '\u2026 ' : '') + e + (en < raw.length ? ' \u2026' : '');
}
// search always covers every style (the Syllabus tab's choice changes only that tab)
var VIEWHIDE = function () {
  return false;
};
function show() {
  var raw = q.value.trim(),
    v = norm(raw);
  if (!v) {
    close();
    return;
  }
  var names = NAMES.map(function (x) {
    return [score(x, v), x];
  })
    .filter(function (p) {
      return p[0] >= 0;
    })
    .sort(function (a, b) {
      return (
        a[0] - b[0] || (kindRank[a[1].k] || 2) - (kindRank[b[1].k] || 2) || a[1].n.length - b[1].n.length
      );
    })
    .slice(0, 8)
    .map(function (p) {
      return { type: 'name', x: p[1] };
    });
  var ts = terms(v);
  var vids = VIDS.filter(function (x) {
    return !VIEWHIDE(x);
  })
    .map(function (x) {
      return [match(x.t, ts), x];
    })
    .filter(function (p) {
      return p[0] >= 0;
    })
    .sort(function (a, b) {
      return a[0] - b[0];
    })
    .map(function (p) {
      return { type: 'vid', x: p[1] };
    });
  var txt = UNITS.map(function (x) {
    return [match(x.t, ts), x];
  })
    .filter(function (p) {
      return p[0] >= 0;
    })
    .sort(function (a, b) {
      return a[0] - b[0] || a[1].raw.length - b[1].raw.length;
    })
    .map(function (p) {
      return { type: 'txt', x: p[1] };
    });
  // a person or channel search puts their videos first
  var personish = VIDS.some(function (x) {
    return hit(norm(x.who + ' ' + x.lab + ' ' + x.hdl), v);
  });
  var groups = [
    ['Names', names, 8],
    ['On the page', txt, 12],
    ['Videos', vids, 15]
  ];
  if (personish) groups = [groups[2], groups[0], groups[1]];
  cur = [];
  var h = [];
  groups.forEach(function (g) {
    if (!g[1].length) return;
    h.push(
      '<li class="grp" aria-hidden="true">' +
        g[0] +
        (g[1].length > g[2] ? ' \u00b7 top ' + g[2] + ' of ' + g[1].length : ' \u00b7 ' + g[1].length) +
        '</li>'
    );
    g[1].slice(0, g[2]).forEach(function (r) {
      var i = cur.length;
      cur.push(r);
      var x = r.x,
        li;
      if (r.type === 'name')
        li =
          '<span class="nm">' +
          esc(x.n) +
          '</span><span class="kd">' +
          esc(x.k) +
          '</span>' +
          (x.e ? '<span class="ds">' + esc(x.e) + '</span>' : '');
      else if (r.type === 'vid')
        li =
          '<span class="nm">' +
          esc(x.title) +
          '</span><span class="kd">' +
          esc(x.tag) +
          (x.hdl ? ' \u00b7 ' + esc(x.hdl) : '') +
          '</span><span class="ds">' +
          esc(x.where) +
          (x.named && x.named.length ? ' \u2014 ' + esc(x.named[0]) : '') +
          '</span>';
      else
        li =
          '<span class="nm">' +
          esc(x.name || x.where.split(' \u203a ').pop()) +
          '</span><span class="kd">' +
          esc(x.where.split(' \u203a ')[0]) +
          '</span><span class="ds dsw">' +
          snip(x.raw, ts) +
          '</span>';
      h.push('<li role="option" data-i="' + i + '">' + li + '</li>');
    });
  });
  sel = cur.length ? 0 : -1;
  dd.innerHTML = cur.length
    ? h.join('')
    : '<li class="none">Nothing matches \u201c' + esc(raw) + '\u201d</li>';
  mark();
  dd.hidden = false;
  q.setAttribute('aria-expanded', 'true');
}
function close() {
  dd.hidden = true;
  q.setAttribute('aria-expanded', 'false');
}
function go(r) {
  if (!r) return;
  close();
  q.value = '';
  q.blur();
  var id = r.type === 'name' ? r.x.h.slice(1) : r.x.el.id;
  jump(id);
}
function mark() {
  var on = null;
  dd.querySelectorAll('li[data-i]').forEach(function (li) {
    var y = +li.dataset.i === sel;
    li.classList.toggle('on', y);
    if (y) on = li;
  });
  // scroll only the dropdown, never the page
  if (on) {
    var t = on.offsetTop,
      b = t + on.offsetHeight;
    if (t < dd.scrollTop) dd.scrollTop = t - 6;
    else if (b > dd.scrollTop + dd.clientHeight) dd.scrollTop = b - dd.clientHeight + 6;
  }
}
q.addEventListener('input', show);
q.addEventListener('focus', show);
q.addEventListener('keydown', function (e) {
  if (dd.hidden) return;
  if (e.key === 'ArrowDown') {
    sel = Math.min(sel + 1, cur.length - 1);
    mark();
    e.preventDefault();
  } else if (e.key === 'ArrowUp') {
    sel = Math.max(sel - 1, 0);
    mark();
    e.preventDefault();
  } else if (e.key === 'Enter') {
    go(cur[sel]);
    e.preventDefault();
  } else if (e.key === 'Escape') {
    close();
    q.blur();
  }
});
dd.addEventListener('mousedown', function (e) {
  var li = e.target.closest('li[data-i]');
  if (li) {
    e.preventDefault();
    go(cur[+li.dataset.i]);
  }
});
document.addEventListener('click', function (e) {
  if (!e.target.closest('.qw')) close();
});
document.addEventListener('keydown', function (e) {
  if (e.key === '/' && document.activeElement !== q) {
    e.preventDefault();
    q.focus();
  }
});
