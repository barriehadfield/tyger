// Video dialog: player, our own controls, the other videos by style, and the technique notes.
// video dialog. A video link plays here instead of on YouTube, with every other video for the same technique
// (from the Techniques section) or the same table row / section beside it, by style, so you can compare without closing.
// Cmd/Ctrl/Shift-click still opens YouTube; videos whose owners block embedding (data-noembed) always do.
(function () {
  var dlg = document.getElementById('vd');
  if (!dlg || !dlg.showModal) return;
  var NOEMBED = (document.body.dataset.noembed || '').split(' ');
  // Mark those links so it's clear before clicking that they open on YouTube in a new tab
  [].forEach.call(document.querySelectorAll('.vid a.yt'), function (l) {
    var m = l.href.match(/(?:v=|youtu\.be\/)([\w-]{11})/);
    if (m && NOEMBED.indexOf(m[1]) >= 0) {
      l.classList.add('yt-out');
      l.title = 'Opens on YouTube (its owner doesn\u2019t allow it to play here)';
    }
  });
  var q = function (s) {
      return dlg.querySelector(s);
    },
    player = q('.vd-player'),
    ttl = q('.vd-title'),
    yt = q('.vd-yt'),
    tabs = q('.vd-tabs'),
    info = q('.vd-info'),
    list = q('.vd-list');
  var cur = null,
    ctxs = [];
  function vid(u) {
    var m = /[?&]v=([\w-]{11})/.exec(u || '');
    return m && m[1];
  }
  function start(u) {
    var m = /[?&](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(\d+)s?(?:&|$)/.exec(u || '');
    return m ? +(m[1] || 0) * 3600 + +(m[2] || 0) * 60 + +m[3] : 0;
  }
  function item(s) {
    var a = s.querySelector('a.yt'),
      l = s.querySelector('.lbl');
    return {
      u: s.dataset.u || a.href,
      t: a.textContent,
      lc: l ? l.className : 'lbl oth',
      lt: l ? l.textContent : '',
      src: (s.querySelector('.src') || {}).textContent || '',
      lab: ((s.querySelector('.src') || {}).dataset || {}).l || '',
      dur: (s.querySelector('.dur') || {}).textContent || '',
      c: /vid-iw/.test(s.className) ? 'iw' : /vid-kai/.test(s.className) ? 'kai' : 'oth',
      // a seminar class: its seminar's name, shown before the title in the dialog's heading
      sem: s.closest('.sem') ? s.closest('.sem').querySelector('.sem-h').textContent : ''
    };
  }
  function techHead(el) {
    var e = el.closest('.tw');
    while (e && !(e.matches && e.matches('h3.tk'))) e = e.previousElementSibling;
    return e;
  }
  // contexts: each technique the video is filed under, then its table row or section
  function contexts(s) {
    var out = [],
      seen = {},
      u = item(s).u,
      id = vid(u);
    function addTech(h) {
      if (!h || seen[h.id]) return;
      seen[h.id] = 1;
      var tw = h.nextElementSibling;
      while (tw && !tw.classList.contains('tw')) tw = tw.nextElementSibling;
      var names = h.cloneNode(true);
      names.querySelectorAll('.anchor, .tc-lv').forEach(function (x) {
        x.remove();
      });
      out.push({
        kind: 'tech',
        key: h.dataset.techs,
        head: h,
        label: names.innerHTML,
        title: 'All videos for ' + names.textContent.trim(),
        vids: tw ? [].slice.call(tw.querySelectorAll('.vid')) : []
      });
    }
    if (s.closest('#techniques')) addTech(techHead(s));
    document.querySelectorAll('#techniques .vid').forEach(function (v) {
      if (vid(v.dataset.u) === id) addTech(techHead(v));
    });
    // a seminar class: the other classes of that seminar
    var sem = s.closest('.sem');
    if (sem) {
      var sn = sem.querySelector('.sem-h').textContent;
      out.push({
        kind: 'sem',
        label: 'This seminar',
        title: sn,
        vids: [].slice.call(sem.querySelectorAll('.vid'))
      });
      return out;
    }
    if (!s.closest('#techniques')) {
      var tr = s.closest('tr'),
        vs = tr ? [].slice.call(tr.querySelectorAll('.vid')) : [],
        name;
      if (tr && vs.length > 1) {
        var f = tr.querySelector('td strong,td b');
        name = (f ? f.textContent : tr.cells[0].textContent).replace(/[:\u2713]/g, '').trim();
        var sec = sectionHead(tr);
        out.push({
          kind: 'row',
          label: 'This row',
          title: name + (sec ? ' \u00b7 ' + sec.textContent.replace(/^#/, '') : ''),
          vids: vs
        });
      } else {
        // (the Syllabus tab is outside <main>: its videos get their technique, and their table row, but no section list)
        var h = s.closest('#syllabus') ? null : sectionHead(s);
        if (h) {
          var all = [].slice.call(document.querySelectorAll('main .vid')),
            nx = nextHead(h);
          vs = all.filter(function (v) {
            return (
              h.compareDocumentPosition(v) & 4 &&
              (!nx || nx.compareDocumentPosition(v) & 2) &&
              !v.closest('#techniques')
            );
          });
          out.push({ kind: 'sec', label: 'This section', title: h.textContent.replace(/^#/, ''), vids: vs });
        }
      }
    }
    return out;
  }
  var HEADS = [].slice.call(document.querySelectorAll('main h2[id],main h3[id]'));
  function sectionHead(el) {
    var h = null;
    HEADS.forEach(function (x) {
      if (x.compareDocumentPosition(el) & 4) h = x;
    });
    return h;
  }
  function nextHead(h) {
    var i = HEADS.indexOf(h);
    return HEADS[i + 1] || null;
  }
  // our own controls under the player (seek bar, back 5s, play/pause, speed), through YouTube's iframe API.
  // Needed because embedded Shorts have no usable seek bar or speed setting; they work the same for every video.
  var ctl = q('.vd-ctl'),
    seek = q('.vd-seek'),
    tnow = q('.vd-now'),
    tdur = q('.vd-dur'),
    bplay = q('.vd-play'),
    yp = null,
    tick2 = null,
    dragging = false;
  var api = new Promise(function (res) {
    if (window.YT && YT.Player) return res();
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      if (prev) prev();
      res();
    };
    var s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
  });
  function fmt(t) {
    t = Math.max(0, Math.floor(t || 0));
    return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2);
  }
  // a video counts as viewed once it has played for 10 seconds (at any speed); videos that open on YouTube count when opened.
  // At 10 seconds it is also marked Watched, unless it already has a mark, or you cleared its mark during this visit
  // (NOAUTO, in memory only, so a reload lets it mark itself again)
  var NOAUTO = {},
    VIEWED_AFTER = 10,
    played = 0,
    playedAt = 0,
    playedId = '',
    counted = false;
  function viewing(st) {
    var now = Date.now();
    if (st === 0 && !counted) played = VIEWED_AFTER; // played to the end (a clip shorter than 10 seconds, say)
    if ((st === 1 || st === 0) && !counted && (playedAt || st === 0)) {
      if (st === 1) played += Math.min(now - playedAt, 1000) / 1000;
      if (played >= VIEWED_AFTER) {
        counted = true;
        markSeen(playedId);
        if (!vstatus(playedId) && !NOAUTO[playedId]) {
          setVid(playedId, 'w');
          if (vidId(cur) === playedId) markBtn();
        }
      }
    }
    playedAt = st === 1 ? now : 0;
  }
  function upd() {
    if (!yp || !yp.getDuration) return;
    var d = yp.getDuration() || 0,
      c = yp.getCurrentTime() || 0;
    tdur.textContent = fmt(d);
    tnow.textContent = fmt(c);
    if (!dragging && d) seek.value = Math.round((c / d) * 1000);
    var st = yp.getPlayerState && yp.getPlayerState();
    viewing(st);
    bplay.textContent = st === 1 || st === 3 ? '\u275a\u275a' : '\u25b6';
    var r = yp.getPlaybackRate && yp.getPlaybackRate();
    if (r) {
      brate.textContent = RATES[r] || r + '\u00d7';
      brate.classList.toggle('on', r !== 1);
    }
    if (yp.isMuted) bmute.textContent = yp.isMuted() ? '\ud83d\udd07' : '\ud83d\udd0a';
    if (chapT.length) chapNow(c);
  }
  seek.oninput = function () {
    dragging = true;
    var d = yp && yp.getDuration && yp.getDuration();
    if (d) {
      tnow.textContent = fmt((seek.value / 1000) * d);
      yp.seekTo((seek.value / 1000) * d, false);
    }
  };
  seek.onchange = function () {
    var d = yp && yp.getDuration && yp.getDuration();
    if (d) yp.seekTo((seek.value / 1000) * d, true);
    dragging = false;
  };
  q('.vd-back').onclick = function () {
    if (yp && yp.seekTo) yp.seekTo(Math.max(0, yp.getCurrentTime() - 5), true);
  };
  q('.vd-fwd').onclick = function () {
    if (!yp || !yp.seekTo) return;
    var d = yp.getDuration() || Infinity;
    yp.seekTo(Math.min(d - 0.5, yp.getCurrentTime() + 5), true);
  };
  bplay.onclick = function () {
    if (!yp || !yp.getPlayerState) return;
    var st = yp.getPlayerState();
    if (st === 1 || st === 3) yp.pauseVideo();
    else yp.playVideo();
  };
  // YouTube's own controls are hidden (controls=0), so fullscreen is ours too: the player box goes fullscreen
  var bfs = q('.vd-fs'),
    fsOK = !!(player.requestFullscreen || player.webkitRequestFullscreen);
  bfs.hidden = !fsOK;
  bfs.onclick = function () {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else (player.requestFullscreen || player.webkitRequestFullscreen).call(player);
  };
  var bmute = q('.vd-mute');
  bmute.onclick = function () {
    if (!yp || !yp.isMuted) return;
    if (yp.isMuted()) yp.unMute();
    else yp.mute();
    setTimeout(upd, 100);
  };
  // keyboard, while the dialog is open: space play/pause, arrows 5s
  dlg.addEventListener('keydown', function (e) {
    if (!yp || !yp.getPlayerState || (/INPUT|BUTTON|TEXTAREA/.test(e.target.tagName) && e.target !== seek))
      return;
    if (e.key === ' ') {
      e.preventDefault();
      bplay.click();
    } else if (e.target !== seek && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      yp.seekTo(Math.max(0, yp.getCurrentTime() + (e.key === 'ArrowLeft' ? -5 : 5)), true);
    }
  });
  // one speed button: each click moves 1x -> 1/2x -> 1/4x -> 1x
  var brate = q('.vd-rate'),
    RATES = { 1: '1\u00d7', 0.5: '\u00bd\u00d7', 0.25: '\u00bc\u00d7' };
  brate.onclick = function () {
    if (!yp || !yp.setPlaybackRate) return;
    var r = yp.getPlaybackRate ? yp.getPlaybackRate() : 1;
    yp.setPlaybackRate(r === 1 ? 0.5 : r === 0.5 ? 0.25 : 1);
    setTimeout(upd, 150);
  };
  // the line under the controls: what's playing, and the buttons that mark it
  var np = document.createElement('div');
  np.className = 'vd-np';
  np.innerHTML =
    '<div class="vd-npt"><b></b> <span class="vd-q"></span><span class="vd-ch">Channel: <a target="_blank" rel="noopener noreferrer"></a></span></div>' +
    '<div class="vd-marks" role="group" aria-label="Mark this video">' +
    '<button type="button" data-s="w" aria-pressed="false">\u2713 Watched</button>' +
    '<button type="button" data-s="s" aria-pressed="false">\u2605 Favourite</button>' +
    '<button type="button" data-s="x" aria-pressed="false">\u2717 Not useful</button></div>';
  q('.vd-ctl').after(np);
  q('.vd-mark').remove();
  var vdq = np.querySelector('.vd-q');
  // the heading beside the close button: the technique (in its styles' colours), or the seminar, row or section
  function heading(html, text) {
    ttl.textContent = '';
    var b = document.createElement('b');
    if (html) b.innerHTML = html;
    else b.textContent = text;
    ttl.appendChild(b);
  }
  function play(it) {
    cur = it.u;
    if (VD) {
      VD.u = it.u;
      vdSave(false);
    }
    player.textContent = '';
    yp = null;
    seek.value = 0;
    tnow.textContent = '0:00';
    tdur.textContent = '';
    played = playedAt = 0;
    counted = false;
    playedId = vidId(it.u);
    var id = vid(it.u),
      st = start(it.u),
      f = document.createElement('iframe');
    var org =
      location.origin && location.origin !== 'null' ? '&origin=' + encodeURIComponent(location.origin) : '';
    f.src =
      'https://www.youtube-nocookie.com/embed/' +
      id +
      '?autoplay=1&rel=0&playsinline=1&enablejsapi=1&controls=0&iv_load_policy=3&disablekb=1' +
      org +
      (st ? '&start=' + st : '');
    f.title = it.t;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    player.appendChild(f);
    api.then(function () {
      if (f.parentNode)
        yp = new YT.Player(f, { events: { onReady: upd, onStateChange: upd, onPlaybackRateChange: upd } });
    });
    clearInterval(tick2);
    tick2 = setInterval(upd, 250);
    semChapters(it.u);
    // the heading is what the window is about (heading()); a video filed where we're not sure gets its ? here
    np.querySelector('.vd-npt b').textContent = it.t;
    // the YouTube channel it comes from, opening in a new tab (from its source label)
    var ch = CHANNELS[it.lab || ''],
      chl = np.querySelector('.vd-ch');
    chl.hidden = !ch;
    if (ch) {
      chl.lastChild.textContent = ch[0];
      chl.lastChild.href = ch[1];
    }
    vdq.textContent = '';
    if (UNSURE[vidId(it.u)]) vdq.appendChild(unsureBtn(it.u));
    yt.href = it.u;
    list.querySelectorAll('button').forEach(function (x) {
      // by video id: a class started at a chapter time has &t= on its address
      if (!x.closest('.vd-chap')) x.classList.toggle('on', !!x.dataset.u && vid(x.dataset.u) === vid(it.u));
    });
    placeChap();
    markBtn();
  }
  // the one place a video's status is set: Watched, Favourite or Not useful; clicking the one that's on clears it
  var marks = [].slice.call(np.querySelectorAll('.vd-marks button'));
  function markBtn() {
    var s = vstatus(vidId(cur)) || '0';
    marks.forEach(function (b) {
      var on = b.dataset.s === s;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      b.title = on
        ? 'Marked ' + VLABEL[s].toLowerCase() + ': click to clear'
        : 'Mark this video as ' + VLABEL[b.dataset.s].toLowerCase();
    });
  }
  marks.forEach(function (b) {
    b.onclick = function () {
      var id = vidId(cur),
        v = (vstatus(id) || '0') === b.dataset.s ? '0' : b.dataset.s;
      if (v === '0') NOAUTO[id] = 1; // cleared by hand: don't mark it Watched again this visit
      setVid(id, v);
      markBtn();
    };
  });
  function show(i) {
    var c = ctxs[i];
    if (VD) {
      VD.t = i;
      vdSave(false);
    }
    tabs.querySelectorAll('button').forEach(function (b, j) {
      b.classList.toggle('on', j === i);
    });
    // the list: every video in this context, by style
    list.textContent = '';
    var h = document.createElement('p');
    h.className = 'vd-lh';
    h.textContent = c.title;
    list.appendChild(h);
    var groups = { iw: [], kai: [], oth: [] },
      seenU = {};
    c.vids.forEach(function (v) {
      var it = item(v);
      if (seenU[it.u]) return;
      seenU[it.u] = 1;
      groups[it.c].push(it);
    });
    var jump = document.createElement('div');
    jump.className = 'vd-jump';
    list.appendChild(jump);
    [
      ['iw', 'Iwama'],
      ['kai', 'Kai'],
      ['oth', 'Other styles']
    ].forEach(function (g) {
      var d = document.createElement('div');
      d.className = 'vd-g vd-' + g[0];
      var jb = document.createElement('button');
      jb.type = 'button';
      jb.className = 'vd-' + g[0];
      jb.textContent = g[1] + ' ' + groups[g[0]].length;
      jb.onclick = function () {
        d.scrollIntoView({ block: 'start' });
      };
      jump.appendChild(jb);
      var gh = document.createElement('p');
      gh.className = 'vd-gh';
      gh.textContent = g[1] + ' (' + groups[g[0]].length + ')';
      d.appendChild(gh);
      if (!groups[g[0]].length) {
        var n = document.createElement('p');
        n.className = 'vd-none';
        n.textContent = 'No ' + (g[0] === 'oth' ? 'other-style' : g[1]) + ' video';
        d.appendChild(n);
      }
      groups[g[0]].forEach(function (it) {
        var bt = document.createElement('button');
        bt.type = 'button';
        bt.dataset.u = it.u;
        var t = document.createElement('span');
        t.className = 'vd-t';
        t.textContent = it.t;
        bt.appendChild(t);
        var m = document.createElement('span');
        m.className = 'vd-m';
        m.textContent = [it.src, it.dur].filter(Boolean).join(' ');
        bt.appendChild(m);
        var noemb = NOEMBED.indexOf(vid(it.u)) >= 0;
        if (noemb) {
          m.textContent += ' \u00b7 opens on YouTube';
        }
        bt.onclick = function () {
          if (noemb) {
            markSeen(vid(it.u));
            window.open(it.u, '_blank', 'noopener');
            return;
          }
          play(it);
        };
        bt.classList.toggle('on', vid(it.u) === vid(cur));
        d.appendChild(bt);
      });
      list.appendChild(d);
    });
    paintVids();
    // the notes: for a technique, its meaning, the 'happy with it' tick and the researched notes
    info.textContent = '';
    if (c.kind === 'tech') {
      var hd = c.head,
        sub = hd.nextElementSibling;
      heading(c.label);
      if (sub && sub.classList.contains('sub')) info.appendChild(sub.cloneNode(true));
      var lab = document.createElement('label');
      lab.className = 'happy';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.dataset.techs = c.key;
      lab.appendChild(cb);
      info.appendChild(lab);
      lvlize(cb, true);
      var own = srcItem && srcItem.querySelector('input[data-techs]');
      if (own && T(own).indexOf(c.key) >= 0)
        srcItem.querySelectorAll('.syl-note').forEach(function (n) {
          info.appendChild(n.cloneNode(true));
        });
      var e = sub;
      while (e && !e.classList.contains('tnote') && !e.classList.contains('tw')) e = e.nextElementSibling;
      if (e && e.classList.contains('tnote')) {
        var n = e.cloneNode(true);
        n.open = !matchMedia('(max-width:900px)').matches;
        info.appendChild(n);
      }
      var go = document.createElement('a');
      go.className = 'x';
      go.href = '#' + hd.id;
      go.textContent = 'Open this technique on the page';
      info.appendChild(go);
    } else {
      heading('', c.title);
      if (srcBox) info.appendChild(happyBox(srcBox));
    }
    // a technique's moments in seminars: under its videos, on the left
    if (c.kind === 'tech') {
      var sm = semMoments(c.key);
      if (sm) {
        list.appendChild(sm);
        var sb = document.createElement('button');
        sb.type = 'button';
        sb.className = 'vd-semj';
        sb.textContent = 'In seminars ' + SEMS[c.key].length;
        sb.onclick = function () {
          sm.scrollIntoView({ block: 'start' });
        };
        jump.appendChild(sb);
      }
    }
    semChapters(cur);
  }
  // Seminars (Reference > Seminars, SEMS from data/seminars.json). A seminar class playing shows its chapters
  // (a click jumps there); a technique lists the seminar moments that teach it (a click plays that class from there).
  function semSpan(id) {
    return id && document.querySelector('.sems .vid[data-sem="' + id + '"]');
  }
  function hms(t) {
    var h = Math.floor(t / 3600),
      m = Math.floor((t % 3600) / 60),
      s = ('0' + (t % 60)).slice(-2);
    return h ? h + ':' + ('0' + m).slice(-2) + ':' + s : m + ':' + s;
  }
  function playAt(id, t) {
    var s = semSpan(id);
    if (!s) return;
    var it = item(s);
    it.u = s.dataset.u + '&t=' + t + 's';
    play(it);
  }
  function semRow(t, name, sub, onclick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'vd-sm';
    var tm = document.createElement('span');
    tm.className = 'tm';
    tm.textContent = hms(t);
    b.appendChild(tm);
    var n = document.createElement('span');
    n.className = 'nm';
    n.textContent = name;
    if (sub) {
      var w = document.createElement('small');
      w.textContent = sub;
      n.appendChild(w);
    }
    b.appendChild(n);
    b.onclick = onclick;
    return b;
  }
  function semMoments(key) {
    var l = (typeof SEMS !== 'undefined' && SEMS[key]) || [];
    if (!l.length) return null;
    var d = document.createElement('details');
    d.className = 'vd-sems';
    d.open = true;
    var sm = document.createElement('summary');
    sm.textContent = 'In seminars (' + l.length + ')';
    d.appendChild(sm);
    l.forEach(function (x) {
      d.appendChild(
        semRow(x[1], x[2], x[3], function () {
          playAt(x[0], x[1]);
        })
      );
    });
    return d;
  }
  // a seminar class's chapters, folded open under that class in the list (so they scroll with it): which one is
  // playing (and prev / next), and every chapter to jump to. Click the heading to shut it; it stays shut this visit.
  var chap = document.createElement('details'),
    chapT = [],
    chapShut = false;
  chap.className = 'vd-chap';
  chap.open = true;
  chap.hidden = true;
  np.after(chap);
  chap.addEventListener('toggle', function () {
    chapShut = !chap.open;
  });
  // under the class that's playing, if the list shows it; else under the video's title
  function placeChap() {
    if (chap.hidden) return;
    var on = [].filter.call(list.querySelectorAll('.vd-g button'), function (x) {
      return x.dataset.u && vid(x.dataset.u) === vid(cur);
    })[0];
    if (on) on.after(chap);
    else np.after(chap);
    chap.classList.toggle('in-list', !!on);
  }
  function seekTo(t) {
    if (yp && yp.seekTo) {
      yp.seekTo(t, true);
      if (yp.playVideo) yp.playVideo();
      setTimeout(upd, 150);
    } else playAt(vid(cur), t);
  }
  function semChapters(u) {
    var old = info.querySelector('.vd-semch');
    if (old) old.remove();
    chap.textContent = '';
    chapT = [];
    var s = semSpan(vid(u)),
      lis = s ? s.parentNode.querySelectorAll('.sem-ch a.semt') : [];
    chap.hidden = !lis.length;
    if (!lis.length) return;
    var head = document.createElement('summary');
    head.className = 'vd-chap-h';
    chap.open = !chapShut;
    var prev = document.createElement('button'),
      next = document.createElement('button'),
      now = document.createElement('span');
    prev.type = next.type = 'button';
    prev.className = 'vd-chap-p';
    next.className = 'vd-chap-n';
    prev.textContent = '\u2039';
    next.textContent = '\u203a';
    prev.setAttribute('aria-label', 'Previous chapter');
    next.setAttribute('aria-label', 'Next chapter');
    now.className = 'vd-chap-now';
    head.appendChild(prev);
    head.appendChild(now);
    head.appendChild(next);
    chap.appendChild(head);
    var row = document.createElement('div');
    row.className = 'vd-chap-l';
    lis.forEach(function (a, i) {
      var t = +a.dataset.t,
        name = a.nextSibling ? a.nextSibling.textContent.trim() : '';
      chapT.push([t, name]);
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.i = i;
      var tm = document.createElement('span');
      tm.className = 'tm';
      tm.textContent = hms(t);
      b.appendChild(tm);
      b.appendChild(document.createTextNode(' ' + name));
      b.onclick = function () {
        seekTo(t);
      };
      row.appendChild(b);
    });
    chap.appendChild(row);
    prev.onclick = function (e) {
      e.preventDefault(); // inside the heading: don't fold it
      var i = chapAt();
      // within the first few seconds of a chapter, go to the one before; otherwise back to this one's start
      var c = yp && yp.getCurrentTime ? yp.getCurrentTime() : 0;
      seekTo(chapT[i > 0 && c - chapT[i][0] < 4 ? i - 1 : Math.max(i, 0)][0]);
    };
    next.onclick = function (e) {
      e.preventDefault();
      var i = chapAt();
      if (i + 1 < chapT.length) seekTo(chapT[i + 1][0]);
    };
    chapNow(start(u));
    placeChap();
  }
  function chapAt(c) {
    if (c == null) c = yp && yp.getCurrentTime ? yp.getCurrentTime() : 0;
    var i = -1;
    chapT.forEach(function (x, j) {
      if (x[0] <= c + 0.5) i = j;
    });
    return i;
  }
  function chapNow(c) {
    if (!chapT.length) return;
    var i = Math.max(chapAt(c), 0),
      now = chap.querySelector('.vd-chap-now');
    if (now.dataset.i === String(i)) return;
    now.dataset.i = i;
    now.textContent = 'Chapter ' + (i + 1) + ' of ' + chapT.length + ' \u00b7 ' + chapT[i][1];
    chap.querySelector('.vd-chap-p').disabled = false;
    chap.querySelector('.vd-chap-n').disabled = i + 1 >= chapT.length;
    chap.querySelectorAll('.vd-chap-l button').forEach(function (b) {
      var on = +b.dataset.i === i;
      b.classList.toggle('on', on);
    });
  }
  // a chapter time in Reference > Seminars opens its class at that moment
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a.semt');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || dlg.contains(a)) return;
    var s = semSpan(a.dataset.v);
    if (!s || NOEMBED.indexOf(a.dataset.v) >= 0) return;
    e.preventDefault();
    open(s);
    playAt(a.dataset.v, +a.dataset.t);
  });
  // the tick for the row or checklist item the video was opened from (Steps rows, checklist items)
  var srcBox = null;
  function boxFor(s) {
    var r = s.closest('tr, li.chk');
    return r && r.querySelector('input[data-techs], input[data-key]');
  }
  function happyBox(src) {
    var lab = document.createElement('label');
    lab.className = 'happy';
    var cb = document.createElement('input');
    cb.type = 'checkbox';
    if (src.dataset.techs) cb.dataset.techs = src.dataset.techs;
    else cb.dataset.key = src.dataset.key;
    lab.appendChild(cb);
    lvlize(cb, true);
    return lab;
  }
  // from the Syllabus tab: the technique's first video in that style (one that can be embedded), as if clicked there
  openTech = function (key, c, from) {
    var vs = techVids(key).filter(function (v) {
        return NOEMBED.indexOf(vid(v.dataset.u)) < 0;
      }),
      v =
        vs.filter(function (x) {
          return x.classList.contains('vid-' + c);
        })[0] || vs[0];
    if (v) open(v, from);
  };
  // a given video, as if clicked from the syllabus card `from` (the card's Watch button, 48-syllabus.js)
  openVid = function (v, from) {
    open(v, from);
  };
  // the syllabus card the dialog was opened from, if any: its "At this stage" notes show with the technique
  var srcItem = null;
  // History: an open dialog is its own entry (#video-<id>), so Back closes it and, once closed, Back reopens it.
  // The entry keeps where it came from: the clicked listing (v, by position among .vid), the syllabus card (si),
  // the video playing (u) and the tab (t). Closing it adds an entry for the page as it was, without the dialog.
  var VD = null;
  function idx(sel, el) {
    return el ? [].indexOf.call(document.querySelectorAll(sel), el) : -1;
  }
  function vdSave(push) {
    if (!canHist || !VD) return;
    var st = { y: window.scrollY, tab: TAB, vd: VD };
    try {
      if (push) history.pushState(st, '', '#video-' + vid(VD.u));
      else history.replaceState(st, '', '#video-' + vid(VD.u));
    } catch (_) {}
  }
  function open(s, from, again) {
    if (!again) {
      VD = {
        v: idx('.vid[data-u]', s),
        si: idx('.syl-item', (from || s).closest('.syl-item')),
        u: s.dataset.u,
        t: 0,
        back: location.pathname + location.search + (/^#video-/.test(location.hash) ? '' : location.hash)
      };
      vdSave(true);
    }
    srcItem = again
      ? document.querySelectorAll('.syl-item')[again.si] || null
      : (from || s).closest('.syl-item');
    var it = item(s);
    srcBox = boxFor(s);
    ctxs = contexts(s);
    tabs.textContent = '';
    ctxs.forEach(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = c.label;
      b.onclick = function () {
        show(i);
      };
      tabs.appendChild(b);
    });
    tabs.hidden = ctxs.length < 2;
    dlg.appendChild(tip);
    if (!dlg.open) dlg.showModal();
    document.documentElement.classList.add('vd-open');
    play(again && again.u !== it.u ? item(byU(again.u) || s) : it);
    if (ctxs.length) show(again ? Math.min(again.t, ctxs.length - 1) : 0);
    else {
      list.textContent = '';
      info.textContent = '';
      heading('', it.t);
    }
    dlg.querySelector('.vd-x').focus();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a.yt');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || dlg.contains(a)) return;
    var s = a.closest('.vid'),
      id = vid(a.href);
    if (s && id && NOEMBED.indexOf(id) >= 0) markSeen(id); // opens on YouTube: counts as viewed
    if (!s || !id || NOEMBED.indexOf(id) >= 0) return;
    e.preventDefault();
    open(s);
  });
  function byU(u) {
    return [].filter.call(document.querySelectorAll('.vid[data-u]'), function (v) {
      return v.dataset.u === u;
    })[0];
  }
  // Back/Forward onto a dialog entry reopens it; onto any other entry closes it
  vdState = function (vd) {
    var s = vd && document.querySelectorAll('.vid[data-u]')[vd.v];
    if (dlg.open && !s) {
      VD = null;
      dlg.close();
    }
    if (s) {
      VD = vd;
      open(s, null, vd);
    } else VD = null;
  };
  // closing by hand (X, Escape, a click outside, a link) adds an entry for the page without the dialog, at once,
  // before any jump the link makes; closing from Back/Forward doesn't
  function leave() {
    if (VD && canHist) {
      try {
        history.pushState({ y: window.scrollY, tab: TAB }, '', VD.back);
      } catch (_) {}
    }
    VD = null;
  }
  dlg.addEventListener('cancel', leave);
  dlg.addEventListener('close', function () {
    VD = null;
    clearInterval(tick2);
    yp = null;
    player.textContent = '';
    document.body.appendChild(tip);
    hideTip();
    document.documentElement.classList.remove('vd-open');
  });
  dlg.addEventListener('click', function (e) {
    if (e.target === dlg) {
      leave();
      dlg.close();
      return;
    }
    var a = e.target.closest('a[href^="#"]');
    // a link inside: the jump it makes is the next entry, and Back from there reopens this dialog
    if (a && !(a.classList.contains('term') && touch && tipFor !== a)) {
      VD = null;
      dlg.close();
    }
  });
  var hv = /^#video-([\w-]{11})$/.exec(location.hash);
  if (hv) {
    var s0 = [].filter.call(document.querySelectorAll('main .vid[data-u], .vid[data-u]'), function (v) {
      return vid(v.dataset.u) === hv[1];
    })[0];
    var st0 = (canHist && history.state) || {};
    if (st0.vd && document.querySelectorAll('.vid[data-u]')[st0.vd.v]) vdState(st0.vd);
    else if (s0) {
      try {
        history.replaceState({ y: 0, tab: TAB }, '', location.pathname + location.search);
      } catch (_) {}
      open(s0);
    }
  }
  q('.vd-x').onclick = function () {
    leave();
    dlg.close();
  };
})();
