/* गीताभ्यासः: practice for reciting the Gītā by heart (layouts/abhyasa.html).
   Verses come from /data/gita-verses.json (scripts/gita_verses.py): chapter, number,
   speaker, pādas. Each verse has a place in a Leitner scheme kept in this browser
   (localStorage gita-abhyasa): a verse not yet met is asked straight away; a verse
   recalled well comes back after 1, 3, 7, 16, 35, 90
   days, one recalled badly comes back at once. Questions are in Devanagari; the
   site's script picker turns them into the reader's script (script-switcher.js
   watches for new text). */
(function () {
  var root = document.getElementById('ga');
  if (!root) return;
  var KEY = 'gita-abhyasa', DAY = 864e5, IV = [0, 1, 3, 7, 16, 35, 90];
  var TYPES = [
    ['cont', 'Continue the verse', 'from its first pāda'],
    ['chap', 'Which chapter', 'from any one pāda'],
    ['next', 'The next verse', 'from the whole verse before it'],
    ['gap', 'The missing pāda', 'one pāda left out'],
    ['num', 'From its number', '२.४७ → the verse'],
    ['last', 'From the last pāda', 'back to its beginning'],
    ['fork', 'Which pāda comes next', 'at the verse’s most confusable turn', 1],
    ['walk', 'Through the whole verse', 'choose each pāda in turn', 1]
  ];
  // line icons (24×24, drawn with currentColor), one per kind of question
  var ICON = {
    cont: 'M3 7h11M3 12h6M12 12h8M17 9l3 3-3 3',
    chap: 'M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1v13c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6.5v13',
    next: 'M4 4h16M4 8h11M12 12v8M8.5 16.5 12 20l3.5-3.5',
    gap: 'M4 6h16M4 18h12M4 12h3M10.5 12h3M17 12h3',
    num: 'M10 4 8 20M16 4l-2 16M4.5 9h15.5M4 15h15.5',
    last: 'M20 5v6a3 3 0 0 1-3 3H6M9.5 10.5 6 14l3.5 3.5M4 20h7',
    fork: 'M12 21v-7M12 14V4M12 14c0-4-6-5-6-10M12 14c0-4 6-5 6-10',
    walk: 'M3 20h5v-5h5v-5h5V5h3'
  };
  var icon = function (t) { return '<svg class="ga-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[t] + '"/></svg>'; };
  var DIG = '०१२३४५६७८९';
  var dn = function (n) { return String(n).replace(/\d/g, function (d) { return DIG[d]; }); };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  var store = { p: {}, cfg: {} };
  try { store = JSON.parse(localStorage.getItem(KEY)) || store; store.p = store.p || {}; store.cfg = store.cfg || {}; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }

  var D, all = [];          // every verse: {c, v, s, p, id, k, ch, i}
  fetch(root.dataset.src).then(function (r) { return r.json(); }).then(function (data) {
    D = data;
    data.chapters.forEach(function (ch) {
      ch.verses.forEach(function (v) {
        v.c = ch.n; v.ch = ch; v.k = ch.n + '.' + v.v; v.i = all.length; all.push(v);
      });
    });
    setup();
  }).catch(function () { $('ga-status').textContent = 'The verses could not be loaded.'; });

  // ---------- setup ----------
  function setup() {
    var cfg = store.cfg, chosen = cfg.chaps || [1];
    $('ga-chaps').innerHTML = '<button type="button" class="ga-all" data-all="1">All</button>' + D.chapters.map(function (ch) {
      return '<label class="ga-chap"><input type="checkbox" value="' + ch.n + '"' + (chosen.indexOf(ch.n) >= 0 ? ' checked' : '') + '>'
        + '<span><b>' + dn(ch.n) + '</b> ' + esc(ch.name) + '</span></label>';
    }).join('');
    var types = cfg.types || ['cont', 'chap', 'next', 'gap'];
    var chip = function (t) {
      return '<label class="ga-type"><input type="checkbox" value="' + t[0] + '"' + (types.indexOf(t[0]) >= 0 ? ' checked' : '') + '>'
        + icon(t[0]) + '<span><b>' + t[1] + '</b><small>' + t[2] + '</small></span></label>';
    };
    $('ga-types').innerHTML = TYPES.filter(function (t) { return !t[3]; }).map(chip).join('');
    $('ga-tough').innerHTML = TYPES.filter(function (t) { return t[3]; }).map(chip).join('');
    if (cfg.count !== undefined) $('ga-count').value = cfg.count;
    if (cfg.order) $('ga-order').value = cfg.order;
    $('ga-chaps').addEventListener('click', function (ev) {
      if (!ev.target.closest('[data-all]')) return;
      var boxes = $('ga-chaps').querySelectorAll('input'), on = Array.prototype.some.call(boxes, function (b) { return !b.checked; });
      boxes.forEach(function (b) { b.checked = on; });
    });
    $('ga-go').addEventListener('click', start);
    $('ga-stop').addEventListener('click', finish);
    $('ga-export').addEventListener('click', exportProgress);
    $('ga-import').addEventListener('change', importProgress);
    $('ga-reset').addEventListener('click', function () {
      if (!confirm('Clear the progress of every verse on this device?')) return;
      store.p = {}; save(); map();
    });
    $('ga-map').addEventListener('click', function (ev) {
      var c = ev.target.closest('[data-i]'); if (!c) return;
      peek(all[+c.dataset.i]);
    });
    map();
  }
  function readCfg() {
    var pick = function (id) { return Array.prototype.filter.call($(id).querySelectorAll('input'), function (b) { return b.checked; }).map(function (b) { return b.value; }); };
    store.cfg = { chaps: pick('ga-chaps').map(Number), types: pick('ga-types').concat(pick('ga-tough')), count: +$('ga-count').value, order: $('ga-order').value };
    save();
    return store.cfg;
  }

  // ---------- progress ----------
  function st(v) { return store.p[v.k]; }                 // [box, due, seen, lapses] or undefined
  function level(v) { var s = st(v); return s ? Math.min(6, s[0]) : -1; }
  function map() {
    var now = Date.now(), known = 0, heart = 0, due = 0, seen = 0;
    $('ga-map').innerHTML = D.chapters.map(function (ch) {
      return '<div class="ga-mrow"><span class="ga-mn">' + dn(ch.n) + '</span><span class="ga-cells">' + ch.verses.map(function (v) {
        var s = st(v), b = s ? s[0] : -1;
        if (s) { seen++; if (s[1] <= now) due++; }
        if (b >= 3) known++; if (b >= 5) heart++;
        return '<i class="b' + (b < 0 ? 0 : b >= 5 ? 5 : b >= 3 ? 3 : 1) + '" data-i="' + v.i + '" title="' + v.k + '"></i>';
      }).join('') + '</span></div>';
    }).join('');
    $('ga-sum').textContent = '· ' + known + ' of ' + all.length + ' known, ' + heart + ' by heart';
    $('ga-due').textContent = due ? due + ' due for review' : (seen ? 'nothing due now' : '');
  }
  function grade(v, q) {          // q: 0 again, 1 hard, 2 good, 3 easy
    var now = Date.now(), s = st(v) || [0, now, 0, 0], b = s[0];
    s[2]++;
    if (q === 0) { if (b > 0) s[3]++; b = 0; s[1] = now + 60e3; }
    else if (b === 0 && q < 3) { b = q === 1 ? 0 : 1; s[1] = now + (b ? DAY : 3 * 60e3); }
    else {
      b = Math.min(6, b + (q === 1 ? 0 : q === 2 ? 1 : 2));
      s[1] = now + Math.max(1, IV[b] * (q === 1 ? 0.5 : 1)) * DAY;
    }
    s[0] = b; store.p[v.k] = s; save();
  }

  // ---------- a session ----------
  var S = null;
  function start() {
    var cfg = readCfg();
    if (!cfg.chaps.length || !cfg.types.length) { $('ga-status').textContent = 'Choose at least one chapter and one kind of question.'; return; }
    var scope = all.filter(function (v) { return cfg.chaps.indexOf(v.c) >= 0; });
    S = { cfg: cfg, scope: scope, n: 0, ok: 0, recent: [], introduced: 0 };
    $('ga-setup').hidden = true; $('ga-play').hidden = false;
    next();
  }
  function finish() {
    var s = S; S = null;
    $('ga-play').hidden = true; $('ga-setup').hidden = false;
    $('ga-status').textContent = s && s.n ? 'Last round: ' + s.ok + ' of ' + s.n + ' recalled.' : '';
    map();
    window.scrollTo(0, 0);
  }
  function choose() {
    var now = Date.now(), scope = S.scope, recent = S.recent;
    var fresh = function (v) { return recent.indexOf(v.k) < 0; };
    var due = scope.filter(function (v) { var s = st(v); return s && s[1] <= now && fresh(v); })
      .sort(function (a, b) { return st(a)[1] - st(b)[1]; });
    if (due.length) return due[0];
    var unseen = scope.filter(function (v) { return !st(v); });
    if (unseen.length && S.introduced < 5 + S.n / 4) {
      return S.cfg.order === 'rand' ? unseen[Math.floor(Math.random() * unseen.length)] : unseen[0];
    }
    // nothing due: review ahead among verses already met, the least known and soonest due first
    var pool = scope.filter(function (v) { return st(v) && fresh(v); }).sort(function (a, b) {
      return (level(a) - level(b)) || (st(a)[1] - st(b)[1]);
    });
    if (!pool.length) {          // few verses met so far: anything but the one just asked
      var last = recent[recent.length - 1];
      pool = scope.filter(function (v) { return st(v) && v.k !== last; });
    }
    if (!pool.length) return unseen.length ? unseen[0] : scope[0];
    pool = pool.slice(0, Math.max(3, Math.ceil(pool.length / 5)));
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function next() {
    if (!S) return;
    if (S.cfg.count && S.n >= S.cfg.count) return summary();
    var v = choose();
    S.recent.push(v.k); if (S.recent.length > Math.min(6, S.scope.length - 1)) S.recent.shift();
    if (!st(v)) S.introduced++;
    var types = S.cfg.types.filter(function (t) { return TYPES.some(function (x) { return x[0] === t; }); }).filter(function (t) { return usable(t, v); });
    var t = types[Math.floor(Math.random() * types.length)] || 'cont';
    S.n++;
    ask(t, v);
  }
  function usable(t, v) {
    if (t === 'next') return !!all[v.i + 1];
    if (t === 'gap') return v.p.length > 2;
    if (t === 'fork') return v.p.length > 1 || !!all[v.i + 1];
    return true;
  }
  function counter() {
    $('ga-count-now').textContent = S.cfg.count ? S.n + ' / ' + S.cfg.count : String(S.n);
    $('ga-meter').style.width = S.cfg.count ? (100 * S.n / S.cfg.count) + '%' : '0';
  }

  // ---------- cards ----------
  function where(v) {
    var sp = v.s !== null && v.s !== undefined ? D.speakers[v.s] + ' उवाच' + (v.u ? ', ' + D.speakers[v.u[1]] + ' उवाच' : '') : '';
    return '<div class="ga-where"><span class="ga-ref">' + dn(v.c) + '.' + dn(v.v) + '</span> ' + esc(v.ch.name)
      + (sp ? ' · ' + esc(sp) : '') + ' · <a href="' + v.ch.url + (v.id ? '#' + v.id : '') + '" target="_blank" rel="noopener">see it in the text</a></div>';
  }
  function verse(v, opts) {     // opts.ans: indices of pādas to highlight as the answer
    opts = opts || {};
    var lines = [], p = v.p;
    // an anuṣṭubh half-verse on one line; the long pādas of a triṣṭubh one to a line, as in the text
    var long = p.some(function (x) { return syl(x) > 9; });
    if (long) return '<div class="ga-verse ga-long">' + p.map(function (x, j) {
      var cls = (opts.ans || []).indexOf(j) >= 0 ? ' class="ga-ans"' : '';
      return uv(v, j) + '<span class="ga-l"><span' + cls + '>' + esc(x) + '</span>' + (j === p.length - 1 ? ' ॥' + dn(v.v) + '॥' : j % 2 ? ' ।' : '') + '</span>';
    }).join('') + '</div>';
    for (var i = 0; i < p.length; i += 2) {
      lines.push(uv(v, i));
      var half = [i, i + 1].filter(function (j) { return j < p.length; }).map(function (j) {
        var cls = (opts.ans || []).indexOf(j) >= 0 ? ' class="ga-ans"' : '';
        return '<span' + cls + '>' + esc(p[j]) + '</span>';
      }).join(p[i] && /-$/.test(p[i]) ? '' : ' ');
      lines.push('<span class="ga-l">' + half.replace(/-<\/span>( ?)<span([^>]*)>-/g, '</span>$1<span$2>') + (i + 2 >= p.length ? ' ॥' + dn(v.v) + '॥' : ' ।') + '</span>');
    }
    return '<div class="ga-verse">' + lines.join('') + '</div>';
  }
  // where another speaker takes up the verse (1.21, 1.28: "u": [pāda, speaker])
  function uv(v, j) { return v.u && v.u[0] === j ? '<span class="ga-uv">' + esc(D.speakers[v.u[1]]) + ' उवाच</span>' : ''; }
  var clean = function (s) { return s.replace(/^-|-$/g, '…'); };
  function shell(kind, prompt, body) {
    counter();
    $('ga-card').innerHTML = '<div class="ga-kind">' + (ICON[kind] ? icon(kind) + TYPES.filter(function (x) { return x[0] === kind; })[0][1] : kind) + '</div><div class="ga-q">' + prompt + '</div>' + (body || '');
    var f = $('ga-card').querySelector('button'); if (f) f.focus({ preventScroll: true });
    var top = $('ga-play').getBoundingClientRect().top;
    if (top < 0 || top > innerHeight / 2) window.scrollBy(0, top - 90);
  }
  function ask(t, v) {
    var name = t;
    var p = v.p, n = p.length;
    if (t === 'fork') return fork(v);
    if (t === 'walk') return walk(v);
    if (t === 'chap') {
      var j = Math.floor(Math.random() * n);
      shell(name, '<div class="ga-cue">' + esc(clean(p[j])) + '</div>',
        '<div class="ga-choices ga-ch">' + D.chapters.map(function (ch) {
          return '<button type="button" data-c="' + ch.n + '"><b>' + dn(ch.n) + '</b> ' + esc(ch.name) + '</button>'; }).join('') + '</div>');
      return act(function (k, el) {
        if (!el || !el.dataset.c) return;
        var right = +el.dataset.c === v.c;
        mark(el, right, '[data-c="' + v.c + '"]');
        result(v, right, verse(v, { ans: [j] }));
      });
    }
    var cue, ans, show = verse(v), shownV = v;
    if (t === 'cont') { cue = '<div class="ga-cue">' + esc(clean(p[0])) + ' …</div>'; show = verse(v, { ans: range(1, n) }); }
    if (t === 'last') { cue = '<div class="ga-cue">… ' + esc(clean(p[n - 1])) + '</div><p class="ga-hint">Say the whole verse from its beginning.</p>'; show = verse(v, { ans: range(0, n - 1) }); }
    if (t === 'num') { cue = '<div class="ga-cue ga-big">' + dn(v.c) + '.' + dn(v.v) + '</div><p class="ga-hint">' + esc(v.ch.name) + '</p>'; show = verse(v); }
    if (t === 'gap') {
      var g = 1 + Math.floor(Math.random() * (n - 1));
      var masked = { p: p.map(function (x, i) { return i === g ? '＿＿＿＿＿' : x; }), v: v.v, u: v.u };
      cue = verse(masked); show = verse(v, { ans: [g] });
    }
    if (t === 'next') {
      var w = all[v.i + 1];
      cue = verse(v) + '<p class="ga-hint">' + (w.c !== v.c ? 'The next chapter begins:' : 'And then?') + '</p>';
      show = verse(w); shownV = w;
    }
    shell(name, cue, '<div class="ga-btns"><button type="button" class="ga-main" data-k="show">Show the answer <kbd>space</kbd></button></div>');
    act(function (k) {
      if (k !== 'show') return;
      $('ga-card').querySelector('.ga-btns').outerHTML = '<div class="ga-reveal">' + show + where(shownV) + '</div>'
        + '<p class="ga-hint">How well did you recall it?</p><div class="ga-btns ga-grade">'
        + '<button type="button" data-q="0">Not at all <kbd>1</kbd></button><button type="button" data-q="1">With effort <kbd>2</kbd></button>'
        + '<button type="button" data-q="2" class="ga-main">Well <kbd>3</kbd></button><button type="button" data-q="3">Easily <kbd>4</kbd></button></div>';
      $('ga-card').querySelector('[data-q="2"]').focus({ preventScroll: true });
      act(function (k, el) {
        if (!el || el.dataset.q === undefined) return;
        var q = +el.dataset.q;
        grade(shownV, q); if (q >= 2) S.ok++;
        next();
      });
    });
  }
  function range(a, b) { var r = []; for (var i = a; i < b; i++) r.push(i); return r; }
  function mark(el, right, sel) {
    $('ga-card').querySelectorAll('.ga-choices button').forEach(function (b) { b.disabled = true; });
    el.classList.add(right ? 'ok' : 'no');
    var r = $('ga-card').querySelector(sel); if (r) r.classList.add('ok');
  }
  function result(v, right, show) {
    grade(v, right ? 2 : 0); if (right) S.ok++;
    $('ga-card').insertAdjacentHTML('beforeend', '<div class="ga-reveal ' + (right ? 'is-ok' : 'is-no') + '"><div class="ga-verdict">'
      + (right ? '✓ Right' : '✗ Not this time') + '</div>' + show + where(v) + '</div>'
      + '<div class="ga-btns"><button type="button" class="ga-main" data-k="next">Next <kbd>↵</kbd></button></div>');
    $('ga-card').querySelector('[data-k="next"]').focus({ preventScroll: true });
    act(function (k) { if (k === 'next') next(); });
  }
  // ---------- look-alike pādas ----------
  // Every junction in the text: a pāda (q) and the pāda that follows it (a), within a verse
  // or from a verse's last pāda to the next verse's first. Wrong choices for "what follows q"
  // are the pādas that follow look-alikes of q: the same pāda elsewhere, a pāda ending in
  // the same word, then the same ending; a choice that starts like the answer is preferred.
  var JX = null;
  var bare = function (s) { return s.replace(/^-|-$/g, ''); };
  var lastw = function (s) { var w = bare(s).split(' '); return w[w.length - 1]; };
  var firstw = function (s) { return bare(s).split(' ')[0]; };
  // syllables: vowels standing alone, and consonants not closed by a virāma (8 in an anuṣṭubh pāda, 11 in a triṣṭubh)
  var syl = function (s) { return (s.match(/[\u0905-\u0914]|[\u0915-\u0939\u0958-\u095F](?!\u094D)/g) || []).length; };
  function junctions() {
    if (JX) return JX;
    JX = [];
    all.forEach(function (v) {
      v.p.forEach(function (q, j) {
        var w = j + 1 < v.p.length ? v : all[v.i + 1], k = j + 1 < v.p.length ? j + 1 : 0;
        if (w) JX.push({ v: v, j: j, q: q, w: w, k: k, a: w.p[k], lw: lastw(q), n: syl(w.p[k]) });
      });
    });
    return JX;
  }
  function suffix(a, b) { var n = 0; while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++; return n; }
  function rivals(x) {            // the pādas most easily mistaken for x.a, best first
    var seen = {}, out = [], qb = bare(x.q), fa = firstw(x.a), hy = /^-/.test(x.a);
    seen[x.a] = 1;
    junctions().forEach(function (y) {
      if (y === x || seen[y.a]) return;
      var sc = 0;
      if (bare(y.q) === qb) sc += 100;
      else if (y.lw === x.lw) sc += 40;
      else sc += 3 * Math.min(6, suffix(y.lw, x.lw));
      if (/^-/.test(y.a) === hy) sc += hy ? 60 : 4;          // a broken word needs its other half
      if (firstw(y.a) === fa) sc += 15;
      if (y.w.c === x.w.c) sc += 2;
      if (y.k % 2 === x.k % 2) sc += 5;                       // the same place in its half-verse
      if (Math.abs(y.n - x.n) > 1) sc -= 30;                   // and the same metre
      if (sc > 0) out.push({ y: y, sc: sc + Math.random() * 4 });
    });
    out.sort(function (a, b) { return b.sc - a.sc; });
    var r = [];
    out.forEach(function (o) { if (r.length < 3 && !seen[o.y.a]) { seen[o.y.a] = 1; r.push(o); } });
    return r;
  }
  function jx(v, j) { return junctions().filter(function (x) { return x.v === v && x.j === j; })[0]; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // the verse so far, the last pāda shown marked, then a gap for the answer
  function sofar(v, j, cross) {
    var vis = { p: v.p.slice(0, j + 1).concat(cross ? [] : ['？']), v: v.v, u: v.u };
    return cross ? verse(vis, { ans: [j] }) : verse(vis, { ans: [j] }).replace(/ ॥[^॥]*॥/, '');
  }
  function choices(x, rs) {
    var opts = shuffle([{ a: x.a, right: 1 }].concat(rs.map(function (o) { return { a: o.y.a, from: o.y }; })));
    return { opts: opts, html: '<div class="ga-choices ga-pick">' + opts.map(function (o, i) {
      return '<button type="button" data-o="' + i + '"><kbd>' + (i + 1) + '</kbd> ' + esc(clean(o.a)) + '</button>';
    }).join('') + '</div>' };
  }
  function slip(o) {               // where a wrong choice belongs
    var y = o.from;
    return '<div class="ga-slip"><p class="ga-hint">“' + esc(clean(o.a)) + '” follows “' + esc(clean(y.q)) + '” in '
      + '<span class="ga-ref">' + dn(y.w.c) + '.' + dn(y.w.v) + '</span>:</p>' + verse(y.w, { ans: [y.k] }) + '</div>';
  }
  function confused(o) {           // the verse the wrong choice came from comes up again soon
    var w = o.from.w, s = st(w);
    if (s && s[1] > Date.now() + 60e3) { s[1] = Date.now() + 60e3; save(); }
  }
  function fork(v) {
    // the turn with the strongest look-alikes (by a little chance among the best two)
    var xs = v.p.map(function (q, j) { return jx(v, j); }).filter(Boolean).map(function (x) {
      var rs = rivals(x); return { x: x, rs: rs, sc: rs.reduce(function (t, o) { return t + o.sc; }, 0) };
    }).sort(function (a, b) { return b.sc - a.sc; });
    var c = xs[Math.random() < 0.7 || xs.length < 2 ? 0 : 1], x = c.x, cross = x.w !== v;
    var ch = choices(x, c.rs);
    shell('fork', sofar(v, x.j, cross) + '<p class="ga-hint">' + (cross ? 'Which pāda begins the next verse?' : 'Which pāda comes next?') + '</p>', ch.html);
    act(function (k, el) {
      if (!el || el.dataset.o === undefined) return;
      var o = ch.opts[+el.dataset.o], right = !!o.right;
      mark(el, right, '[data-o="' + ch.opts.indexOf(ch.opts.filter(function (z) { return z.right; })[0]) + '"]');
      if (!right) confused(o);
      result(x.w, right, verse(x.w, { ans: [x.k] }) + (right ? '' : slip(o)));
    });
  }
  function walk(v) {
    var j = 0, wrong = 0, slips = '';
    function step() {
      var x = jx(v, j), ch = choices(x, rivals(x));
      shell('walk', sofar(v, j, false) + '<p class="ga-hint">Pāda ' + dn(j + 2) + ' of ' + dn(v.p.length) + (wrong ? ' · ' + wrong + ' slip' + (wrong > 1 ? 's' : '') : '') + '</p>', ch.html);
      act(function (k, el) {
        if (!el || el.dataset.o === undefined) return;
        var o = ch.opts[+el.dataset.o], right = !!o.right;
        mark(el, right, '[data-o="' + ch.opts.indexOf(ch.opts.filter(function (z) { return z.right; })[0]) + '"]');
        if (!right) { wrong++; confused(o); slips += slip(o); }
        if (++j < v.p.length - 1) {
          if (right) return setTimeout(step, 450);
          $('ga-card').insertAdjacentHTML('beforeend', slip(o) + '<div class="ga-btns"><button type="button" class="ga-main" data-k="go">Go on <kbd>↵</kbd></button></div>');
          $('ga-card').querySelector('[data-k="go"]').focus({ preventScroll: true });
          return act(function (k) { if (k === 'go') step(); });
        }
        // the whole verse done: no slip is Well, one is With effort, more is Not at all
        var q = wrong ? (wrong > 1 ? 0 : 1) : 2;
        grade(v, q); if (q >= 2) S.ok++;
        $('ga-card').insertAdjacentHTML('beforeend', '<div class="ga-reveal ' + (wrong ? 'is-no' : 'is-ok') + '"><div class="ga-verdict">'
          + (wrong ? '✗ ' + wrong + ' slip' + (wrong > 1 ? 's' : '') + ' in this verse' : '✓ The whole verse, without a slip') + '</div>'
          + verse(v) + where(v) + slips + '</div><div class="ga-btns"><button type="button" class="ga-main" data-k="next">Next <kbd>↵</kbd></button></div>');
        $('ga-card').querySelector('[data-k="next"]').focus({ preventScroll: true });
        act(function (k) { if (k === 'next') next(); });
      });
    }
    step();
  }

  function summary() {
    counter();
    var known = all.filter(function (v) { return S.scope.indexOf(v) >= 0 && level(v) >= 3; }).length;
    $('ga-card').innerHTML = '<div class="ga-kind">Round complete</div><div class="ga-q"><div class="ga-cue ga-big">' + S.ok + ' / ' + S.n + '</div>'
      + '<p class="ga-hint">recalled well. In the chapters chosen, ' + known + ' of ' + S.scope.length + ' verses are known.</p></div>'
      + '<div class="ga-btns"><button type="button" class="ga-main" data-k="more">Ten more <kbd>↵</kbd></button><button type="button" data-k="done">Finish</button></div>';
    $('ga-card').querySelector('.ga-main').focus({ preventScroll: true });
    act(function (k) { if (k === 'more') { S.cfg.count = S.n + 10; next(); } else if (k === 'done') finish(); });
  }

  // one handler at a time for the card's buttons and keys
  var handler = null;
  function act(fn) { handler = fn; }
  $('ga-card').addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b || b.disabled || !handler) return;
    handler(b.dataset.k, b);
  });
  document.addEventListener('keydown', function (ev) {
    if (!S || !handler || ev.target.matches('input, select, textarea') || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    var card = $('ga-card'), b = null;
    if (ev.key === ' ' || ev.key === 'Enter') b = card.querySelector('.ga-btns .ga-main');
    else if (/^[1-4]$/.test(ev.key)) b = card.querySelector('[data-q="' + (ev.key - 1) + '"], .ga-pick button:not(:disabled)[data-o="' + (ev.key - 1) + '"]');
    if (b) { ev.preventDefault(); b.click(); }
  });

  // a verse from the map
  function peek(v) {
    var s = st(v), box = $('ga-peek');
    if (!box) { box = document.createElement('div'); box.id = 'ga-peek'; box.className = 'ga-peek'; $('ga-map').after(box); }
    box.innerHTML = verse(v) + where(v) + '<p class="ga-hint">' + (s ? 'Seen ' + s[2] + ' times; ' + (s[1] <= Date.now() ? 'due now' : 'next on ' + new Date(s[1]).toLocaleDateString()) : 'Not yet asked') + '</p>';
  }

  // installable (static/gita/abhyasa/manifest.webmanifest, sw.js): works offline once opened
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/gita/abhyasa/sw.js', { scope: '/gita/abhyasa/' }).catch(function () {});
    // this page's own bundles (fingerprinted names) and fonts, so the first visit already works offline
    if (window.caches) navigator.serviceWorker.ready.then(function () {
      var urls = Array.prototype.map.call(document.querySelectorAll('link[rel=stylesheet][href], script[src]'), function (el) { return el.href || el.src; })
        .filter(function (u) { return u.indexOf(location.origin) === 0 || u.indexOf('https://fonts.googleapis.com/') === 0; });
      if (window.SS_SANSCRIPT) urls.push(window.SS_SANSCRIPT);
      caches.open('gita-abhyasa-v1').then(function (c) { urls.forEach(function (u) { c.match(u).then(function (hit) { if (!hit) c.add(u).catch(function () {}); }); }); });
    });
  }
  var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (ev) { ev.preventDefault(); deferred = ev; $('ga-install').hidden = false; });
  $('ga-install').addEventListener('click', function () {
    if (!deferred) return;
    deferred.prompt(); deferred.userChoice.finally(function () { deferred = null; $('ga-install').hidden = true; });
  });
  window.addEventListener('appinstalled', function () { $('ga-install').hidden = true; });
  if (!standalone && /iPad|iPhone|iPod/.test(navigator.userAgent)) $('ga-ios').hidden = false;

  // progress to and from a file (to carry it to another device)
  function exportProgress() {
    var blob = new Blob([JSON.stringify({ app: 'gita-abhyasa', saved: new Date().toISOString(), p: store.p })], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'gita-abhyasa-progress.json';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function importProgress(ev) {
    var f = ev.target.files[0]; if (!f) return;
    f.text().then(function (t) {
      var d = JSON.parse(t); if (!d || d.app !== 'gita-abhyasa' || !d.p) throw 0;
      Object.keys(d.p).forEach(function (k) { var a = store.p[k], b = d.p[k]; if (!a || (b[2] || 0) > (a[2] || 0)) store.p[k] = b; });
      save(); map(); $('ga-status').textContent = 'Progress loaded.';
    }).catch(function () { $('ga-status').textContent = 'That file is not a saved progress.'; });
    ev.target.value = '';
  }
})();
