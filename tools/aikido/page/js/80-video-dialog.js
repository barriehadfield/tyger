// Video dialog: player, our own controls, the other videos by style, and the technique notes.
// video dialog. A video link plays here instead of on YouTube, with every other video for the same technique
// (from the Techniques section) or the same table row / section beside it, by style, so you can compare without closing.
// Cmd/Ctrl/Shift-click still opens YouTube; videos whose owners block embedding (data-noembed) always do.
(function () {
  var dlg = document.getElementById('vd');
  if (!dlg || !dlg.showModal) return;
  var NOEMBED = (document.body.dataset.noembed || '').split(' ');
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
      dur: (s.querySelector('.dur') || {}).textContent || '',
      c: /vid-iw/.test(s.className) ? 'iw' : /vid-kai/.test(s.className) ? 'kai' : 'oth'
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
      names.querySelectorAll('.anchor').forEach(function (x) {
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
        var h = sectionHead(s);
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
  function upd() {
    if (!yp || !yp.getDuration) return;
    var d = yp.getDuration() || 0,
      c = yp.getCurrentTime() || 0;
    tdur.textContent = fmt(d);
    tnow.textContent = fmt(c);
    if (!dragging && d) seek.value = Math.round((c / d) * 1000);
    var st = yp.getPlayerState && yp.getPlayerState();
    bplay.textContent = st === 1 || st === 3 ? '\u275a\u275a' : '\u25b6';
    var r = yp.getPlaybackRate && yp.getPlaybackRate();
    ctl.querySelectorAll('[data-r]').forEach(function (b) {
      b.classList.toggle('on', +b.dataset.r === r);
    });
    if (yp.isMuted) bmute.textContent = yp.isMuted() ? '\ud83d\udd07' : '\ud83d\udd0a';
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
  ctl.querySelectorAll('[data-r]').forEach(function (b) {
    b.onclick = function () {
      if (yp && yp.setPlaybackRate) {
        yp.setPlaybackRate(+b.dataset.r);
        setTimeout(upd, 150);
      }
    };
  });
  function play(it) {
    cur = it.u;
    player.textContent = '';
    yp = null;
    seek.value = 0;
    tnow.textContent = '0:00';
    tdur.textContent = '';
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
    ttl.textContent = '';
    var b = document.createElement('b');
    b.textContent = it.t;
    ttl.appendChild(b);
    var l = document.createElement('span');
    l.className = it.lc;
    l.textContent = it.lt;
    ttl.appendChild(document.createTextNode(' '));
    ttl.appendChild(l);
    if (it.src) {
      var sr = document.createElement('span');
      sr.className = 'src';
      sr.textContent = ' ' + it.src;
      ttl.appendChild(sr);
    }
    yt.href = it.u;
    list.querySelectorAll('button').forEach(function (x) {
      x.classList.toggle('on', x.dataset.u === it.u);
    });
    markBtn();
  }
  // the one place a video's status is set: each click moves to the next state, back round to unmarked
  var bmark = q('.vd-mark');
  function markBtn() {
    var s = vstatus(vidId(cur)) || '0';
    bmark.textContent = VICON[s] + ' ' + VLABEL[s];
    if (s !== '0') bmark.dataset.vs = s;
    else delete bmark.dataset.vs;
  }
  bmark.onclick = function () {
    var s = vstatus(vidId(cur)) || '0';
    setVid(vidId(cur), VSTATES[(VSTATES.indexOf(s) + 1) % VSTATES.length]);
    markBtn();
  };
  function show(i) {
    var c = ctxs[i];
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
            window.open(it.u, '_blank', 'noopener');
            return;
          }
          play(it);
        };
        bt.classList.toggle('on', it.u === cur);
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
      var nm = document.createElement('h3');
      nm.innerHTML = c.label;
      info.appendChild(nm);
      if (sub && sub.classList.contains('sub')) info.appendChild(sub.cloneNode(true));
      var lab = document.createElement('label');
      lab.className = 'happy';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.dataset.techs = c.key;
      lab.appendChild(cb);
      lab.appendChild(document.createTextNode(' happy with it'));
      info.appendChild(lab);
      cb.checked = T(cb).every(on);
      cb.onchange = function () {
        var v = cb.checked ? '1' : '0';
        T(cb).forEach(function (k) {
          tick(TK + k, v);
        });
        paint();
      };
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
      var p = document.createElement('p');
      p.className = 'sub';
      p.textContent = c.title;
      info.appendChild(p);
    }
  }
  function open(s) {
    var it = item(s);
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
    dlg.showModal();
    document.documentElement.classList.add('vd-open');
    play(it);
    if (ctxs.length) show(0);
    else {
      list.textContent = '';
      info.textContent = '';
    }
    dlg.querySelector('.vd-x').focus();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a.yt');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || dlg.contains(a)) return;
    var s = a.closest('.vid'),
      id = vid(a.href);
    if (!s || !id || NOEMBED.indexOf(id) >= 0) return;
    e.preventDefault();
    open(s);
  });
  dlg.addEventListener('close', function () {
    clearInterval(tick2);
    yp = null;
    player.textContent = '';
    document.body.appendChild(tip);
    hideTip();
    document.documentElement.classList.remove('vd-open');
  });
  dlg.addEventListener('click', function (e) {
    if (e.target === dlg) {
      dlg.close();
      return;
    }
    var a = e.target.closest('a[href^="#"]');
    if (a && !(a.classList.contains('term') && touch && tipFor !== a)) dlg.close();
  });
  q('.vd-x').onclick = function () {
    dlg.close();
  };
})();
