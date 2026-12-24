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
  // on staging (/staging/) progress is kept apart from the live page's, starting from a copy of it
  var STG = !!root.dataset.staging, KEY = STG ? 'gita-abhyasa-staging' : 'gita-abhyasa', DAY = 864e5, IV = [0, 1, 3, 7, 16, 35, 90];
  var TYPES = [
    ['cont', 'Continue the verse', 'from its first pāda'],
    ['chap', 'Which chapter', 'from any one pāda'],
    ['next', 'The next verse', 'from the whole verse before it'],
    ['gap', 'The missing pāda', 'one pāda left out'],
    ['prev', 'The previous verse', 'from the verse after it'],
    ['num', 'From its number', '2.47 → the verse'],
    ['last', 'From the last pāda', 'back to its beginning'],
    ['ant', 'Antyākṣarī', 'a verse from the last syllable'],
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
    walk: 'M3 20h5v-5h5v-5h5V5h3',
    prev: 'M4 16h16M4 20h11M12 12V4M8.5 7.5 12 4l3.5 3.5',
    ant: 'M18 4H9a4 4 0 0 0 0 8h6a4 4 0 0 1 0 8H6M9 17l-3 3 3 3',
    learn: 'M4 19V6a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2M8 8h7M8 12h4'
  };
  var icon = function (t) { return '<svg class="ga-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[t] + '"/></svg>'; };
  var DIG = '०१२३४५६७८९';
  var SITE = root.dataset.base.replace(/gita\/abhyasa\/$/, '');   // the site's root: / live, /staging/ on staging
  // numbers in Devanagari (१२.५) or as 12.5, as the reader chooses (store.cfg.num)
  var dn = function (n) { return store.cfg.num === 'en' ? String(n) : String(n).replace(/\d/g, function (d) { return DIG[d]; }); };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  var store = { p: {}, cfg: {} };
  try { store = JSON.parse(localStorage.getItem(KEY) || (STG && localStorage.getItem('gita-abhyasa'))) || store; store.p = store.p || {}; store.cfg = store.cfg || {}; } catch (e) {}
  // problem verses: cf {verse: {verse it was mixed up with: [times, its pāda, the other's pāda]}},
  // sl {verse: {pāda: slips}}, pb {verse: weight when it last left the list}, pc {verse: [good days, last good day]}
  // tm {verse: [last time to recall, best], in ms}
  ['cf', 'sl', 'pb', 'pc', 'tm'].forEach(function (k) { store[k] = store[k] || {}; });
  delete store.auto; delete store.autofix;      // "auto" (each answer played as shown) is gone: a tap on ▶ plays
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }

  // share: the phone's share sheet where there is one, else the blurb and the link copied
  (function () {
    var b = $('ga-share'); if (!b) return;
    b.addEventListener('click', function () {
      var text = b.dataset.text, url = b.dataset.url, say = function (m) { $('ga-shared').textContent = m; };
      if (navigator.share) return navigator.share({ title: 'गीताभ्यासः', text: text, url: url }).catch(function () {});
      var all = text + '\n' + url;
      (navigator.clipboard ? navigator.clipboard.writeText(all) : Promise.reject()).then(function () { say('Copied: paste it in a message.'); },
        function () { window.prompt('Copy this to share:', all); });
    });
  })();

  var D, all = [], byKey = {};          // every verse: {c, v, s, p, id, k, ch, i}
  fetch(root.dataset.src).then(function (r) { return r.json(); }).then(function (data) {
    D = data;
    data.chapters.forEach(function (ch) {
      ch.verses.forEach(function (v) {
        v.c = ch.n; v.ch = ch; v.k = ch.n + '.' + v.v; v.i = all.length; all.push(v); byKey[v.k] = v;
      });
    });
    setup();
  }).catch(function () { $('ga-status').textContent = 'The verses could not be loaded.'; });

  // ---------- setup ----------
  function setup() {
    var cfg = store.cfg;
    drawChoices();
    $('ga-setup').addEventListener('change', function (ev) {
      if (ev.target.id === 'ga-num') { store.cfg.num = ev.target.value; save(); drawChoices(true); map(); resumeOffer(); }
      folds();
    });
    if (cfg.count !== undefined) $('ga-count').value = cfg.count;
    if (cfg.order) $('ga-order').value = cfg.order;
    if (cfg.num) $('ga-num').value = cfg.num;
    $('ga-chaps').addEventListener('click', function (ev) {
      if (!ev.target.closest('[data-all]')) return;
      var boxes = $('ga-chaps').querySelectorAll('input'), on = Array.prototype.some.call(boxes, function (b) { return !b.checked; });
      boxes.forEach(function (b) { b.checked = on; });
      folds();
    });
    $('ga-go').addEventListener('click', function () { start(false); });
    $('ga-res').addEventListener('click', resume);
    resumeOffer();
    setupRest();
  }
  // the chapters and kinds of question, keeping what is ticked (or, at first, what was chosen last time)
  function drawChoices(keep) {
    var cfg = store.cfg, ticked = function (id) { return Array.prototype.filter.call($(id).querySelectorAll('input'), function (b) { return b.checked; }).map(function (b) { return b.value; }); };
    var chosen = keep ? ticked('ga-chaps').map(Number) : cfg.chaps || [1];
    var types = keep ? ticked('ga-types').concat(ticked('ga-tough')) : cfg.types || ['cont', 'chap', 'next', 'gap'];
    $('ga-chaps').innerHTML = '<button type="button" class="ga-all" data-all="1">All</button>' + D.chapters.map(function (ch) {
      return '<label class="ga-chap"><input type="checkbox" value="' + ch.n + '"' + (chosen.indexOf(ch.n) >= 0 ? ' checked' : '') + '>'
        + '<span><b>' + dn(ch.n) + '</b> ' + esc(ch.name) + '</span></label>';
    }).join('');
    var chip = function (t) {
      return '<label class="ga-type"><input type="checkbox" value="' + t[0] + '"' + (types.indexOf(t[0]) >= 0 ? ' checked' : '') + '>'
        + icon(t[0]) + '<span><b>' + t[1] + '</b><small>' + t[2].replace(/\d+/g, dn) + '</small></span></label>';
    };
    $('ga-types').innerHTML = TYPES.filter(function (t) { return !t[3]; }).map(chip).join('');
    $('ga-tough').innerHTML = TYPES.filter(function (t) { return t[3]; }).map(chip).join('');
    folds();
  }
  // the one-line summaries the folded choices show
  function folds() {
    var cs = Array.prototype.filter.call($('ga-chaps').querySelectorAll('input'), function (b) { return b.checked; }).map(function (b) { return +b.value; });
    // "Which chapter" has only one answer when one chapter is chosen: greyed out, and left out of the round
    var ch = $('ga-types').querySelector('input[value="chap"]');
    if (ch) {
      ch.disabled = cs.length === 1;
      ch.closest('label').title = ch.disabled ? 'Choose two or more chapters for this question' : '';
      ch.closest('label').querySelector('small').textContent = ch.disabled ? 'needs two or more chapters' : TYPES[1][2];
    }
    var ts = Array.prototype.filter.call($('ga-setup').querySelectorAll('.ga-types input'), function (b) { return b.checked && !b.disabled; }).map(function (b) { return b.value; });
    $('ga-chsum').textContent = !cs.length ? 'none chosen' : cs.length === D.chapters.length ? 'all ' + dn(cs.length)
      : cs.length === 1 ? dn(cs[0]) + ' ' + D.chapters.filter(function (c) { return c.n === cs[0]; })[0].name : cs.map(dn).join(', ');
    $('ga-tysum').textContent = !ts.length ? 'none chosen' : TYPES.filter(function (t) { return ts.indexOf(t[0]) >= 0; }).map(function (t) { return t[1]; }).join(' · ');
  }
  function setupRest() {
    var cfg = store.cfg;
    $('ga-drill').addEventListener('click', function () { start(true); });
    if (cfg.mix === false) $('ga-mix').checked = false;
    if (cfg.lnum) $('ga-lnum').value = cfg.lnum;
    $('ga-learn').addEventListener('click', startLearn);
    $('ga-probs').addEventListener('click', function (ev) {
      var c = ev.target.closest('[data-i]'); if (c) peek(all[+c.dataset.i]);
    });
    $('ga-stop').addEventListener('click', finish);
    $('ga-later').addEventListener('click', later);
    $('ga-export').addEventListener('click', exportProgress);
    $('ga-import').addEventListener('change', importProgress);
    $('ga-reset').addEventListener('click', function () {
      if (!confirm('Clear the progress of every verse on this device?')) return;
      store.p = {}; ['cf', 'sl', 'pb', 'pc', 'tm'].forEach(function (k) { store[k] = {}; }); save(); map();
    });
    $('ga-map').addEventListener('click', function (ev) {
      var c = ev.target.closest('[data-i]'); if (!c) return;
      peek(all[+c.dataset.i]);
    });
    map();
  }
  function readCfg() {
    var pick = function (id) { return Array.prototype.filter.call($(id).querySelectorAll('input'), function (b) { return b.checked; }).map(function (b) { return b.value; }); };
    store.cfg = { chaps: pick('ga-chaps').map(Number), types: pick('ga-types').concat(pick('ga-tough')), count: +$('ga-count').value, order: $('ga-order').value, mix: $('ga-mix').checked, typed: !!(store.cfg && store.cfg.typed), lnum: +$('ga-lnum').value, num: $('ga-num').value };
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
        return '<i class="b' + (b < 0 ? 0 : b >= 5 ? 5 : b >= 3 ? 3 : 1) + (isProb(v) ? ' pv' : '') + '" data-i="' + v.i + '" title="' + v.k + '"></i>';
      }).join('') + '</span></div>';
    }).join('');
    $('ga-sum').textContent = '· ' + known + ' of ' + all.length + ' known, ' + heart + ' by heart';
    $('ga-due').textContent = due ? due + ' due for review' : (seen ? 'nothing due now' : '');
    problems();
  }

  // ---------- problem verses ----------
  var PROB = 3, CURE = 3;
  function mixups(v) { var c = store.cf[v.k] || {}; return Object.keys(c).reduce(function (t, k) { return t + c[k][0]; }, 0); }
  function weight(v) { var s = st(v); return (s ? s[3] : 0) + mixups(v); }
  function isProb(v) { return weight(v) - (store.pb[v.k] || 0) >= PROB; }
  function probList() {
    return all.filter(isProb).sort(function (a, b) {
      return ((store.pc[a.k] || [0])[0] - (store.pc[b.k] || [0])[0]) || (weight(b) - weight(a));
    });
  }
  function worstMix(v) {          // the verse it is most often mixed up with
    var c = store.cf[v.k] || {}, ks = Object.keys(c).filter(function (k) { return byKey[k]; }).sort(function (a, b) { return c[b][0] - c[a][0]; });
    return ks.length ? { w: byKey[ks[0]], r: c[ks[0]] } : null;
  }
  var ref = function (v) { return dn(v.c) + '.' + dn(v.v); };
  function problems() {
    var ps = probList();
    $('ga-pbox').hidden = !ps.length;
    if (!ps.length) return;
    $('ga-psum').textContent = '· ' + ps.length;
    $('ga-probs').innerHTML = ps.slice(0, 12).map(function (v) {
      var s = st(v), lapses = s ? s[3] : 0, m = worstMix(v), good = (store.pc[v.k] || [0])[0], dots = '';
      for (var i = 0; i < CURE; i++) dots += '<span class="' + (i < good ? 'on' : '') + '"></span>';
      return '<button type="button" class="ga-prob" data-i="' + v.i + '"><span class="ga-ref">' + ref(v) + '</span> '
        + '<span class="ga-pf">' + esc(clean(v.p[0]).replace(/…$/, '')) + ' …</span><small>'
        + (lapses ? 'forgotten ' + lapses + '×' : '') + (lapses && m ? ' · ' : '')
        + (m ? 'mixed up with <span class="ga-ref">' + ref(m.w) + '</span>' + (m.r[0] > 1 ? ' (' + m.r[0] + '×)' : '') : '')
        + '</small><span class="ga-dots" title="good days">' + dots + '</span></button>';
    }).join('') + (ps.length > 12 ? '<p class="ga-hint">and ' + (ps.length - 12) + ' more</p>' : '');
  }
  function today() { return new Date().toDateString(); }
  function cureStep(v, q) {        // called before a grade is recorded
    if (!isProb(v)) { delete store.pc[v.k]; return; }
    var pc = store.pc[v.k] || [0, ''];
    if (q === 0) pc = [0, ''];
    else if (q >= 2 && pc[1] !== today()) pc = [pc[0] + 1, today()];
    if (pc[0] >= CURE) { store.pb[v.k] = weight(v); delete store.pc[v.k]; if (S) S.cured++; }
    else store.pc[v.k] = pc;
  }
  function weakPada(v) {           // the pāda most often missed in the look-alike questions (not the first)
    var c = store.sl[v.k] || {}, ks = Object.keys(c).filter(function (k) { return +k > 0 && +k < v.p.length; })
      .sort(function (a, b) { return c[b] - c[a]; });
    return ks.length ? +ks[0] : -1;
  }
  function compare(v) {            // keep apart a verse and the one it gets mixed up with
    var m = worstMix(v), w = m.w, ka = m.r[1], kb = m.r[2];
    var hl = function (k) { return k > 0 ? [k - 1, k] : [k]; };
    var cue = ka > 0 ? '“' + esc(clean(v.p[ka - 1])) + '” goes on to “' + esc(clean(v.p[ka])) + '”' : '';
    counter();
    $('ga-card').innerHTML = '<div class="ga-kind">' + icon('fork') + 'Keep these apart</div>'
      + '<p class="ga-hint">' + (cue ? 'In <span class="ga-ref">' + ref(v) + '</span> ' + cue + ', but in <span class="ga-ref">' + ref(w) + '</span> it is “' + esc(clean(w.p[kb])) + '”.'
        : 'These two get mixed up: read them side by side, out loud.') + '</p>'
      + '<div class="ga-pair"><div>' + verse(v, { ans: hl(ka) }) + where(v) + '</div><div>' + verse(w, { ans: hl(kb) }) + where(w) + '</div></div>'
      + '<div class="ga-btns"><button type="button" class="ga-main" data-k="go">Now the verse itself <kbd>↵</kbd></button></div>';
    $('ga-card').querySelector('[data-k="go"]').focus({ preventScroll: true });
    act(function (k) { if (k === 'go') next(); });
  }
  function grade(v, q) {          // q: 0 again, 1 hard, 2 good, 3 easy
    cureStep(v, q);
    if (S && !st(v) && q >= 2) S.knew = (S.knew || 0) + 1;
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
  function start(drill) {
    var cfg = readCfg();
    if (drill) return startDrill(cfg);
    var kinds = cfg.types.filter(function (t) { return t !== 'chap' || cfg.chaps.length > 1; });
    if (!cfg.chaps.length || !kinds.length) {
      $('ga-status').textContent = cfg.chaps.length && cfg.types.length ? 'With one chapter, “Which chapter” has only one answer: choose another kind of question too.'
        : 'Choose at least one chapter and one kind of question.';
      $(cfg.chaps.length ? 'ga-ftypes' : 'ga-fchaps').open = true;
      return;
    }
    var scope = all.filter(function (v) { return cfg.chaps.indexOf(v.c) >= 0; });
    S = { cfg: cfg, scope: scope, n: 0, ok: 0, recent: [], introduced: 0, knew: 0, asked: {}, cured: 0, times: [] };
    delete store.res; save();
    $('ga-setup').hidden = true; $('ga-play').hidden = false;
    next();
  }
  // a drill: for each problem verse (the eight furthest from leaving the list) the verse it gets
  // mixed up with beside it, then the whole verse pāda by pāda; later the pāda it slips at
  function startDrill(cfg) {
    var ps = probList().slice(0, 8);
    if (!ps.length) return;
    var q = [];
    ps.forEach(function (v) { if (worstMix(v)) q.push({ t: 'cmp', v: v }); q.push({ t: 'walk', v: v }); });
    ps.forEach(function (v) { q.push({ t: 'gap', v: v, g: weakPada(v) }); });
    var graded = q.filter(function (x) { return x.t !== 'cmp'; }).length;
    S = { cfg: { count: graded, types: ['walk', 'gap'], mix: false }, scope: ps, n: 0, ok: 0, recent: [], introduced: 0, cured: 0, drill: q, times: [] };
    $('ga-setup').hidden = true; $('ga-play').hidden = false;
    next();
  }
  function finish() {
    var s = S; S = null;
    if (s && !s.drill && !s.learn) { delete store.res; save(); }
    resumeOffer();
    $('ga-play').hidden = true; $('ga-setup').hidden = false;
    $('ga-status').textContent = s && s.n ? 'Last round: ' + s.ok + ' of ' + s.n + ' recalled.' : '';
    map();
    window.scrollTo(0, 0);
  }
  // leave the round for now: it stays saved (as after every question) and Resume offers it
  function later() {
    S = null;
    resumeOffer();
    $('ga-play').hidden = true; $('ga-setup').hidden = false;
    $('ga-status').textContent = 'Your place is kept: tap Resume when you come back. Closing the page keeps it too.';
    window.scrollTo(0, 0);
  }
  function choose() {
    var now = Date.now(), scope = S.scope, recent = S.recent;
    var near = recent.slice(-6), fresh = function (v) { return near.indexOf(v.k) < 0; };
    var asked = S.asked || {}, times = function (v) { return asked[v.k] || 0; };
    if (S.cfg.mix !== false && S.n % 5 === 4) {     // one question in five: a problem verse
      var pv = probList().filter(function (v) { return fresh(v) && scope.indexOf(v) >= 0; });
      if (pv.length) return pv[0];
    }
    var due = scope.filter(function (v) { var s = st(v); return s && s[1] <= now && fresh(v); })
      .sort(function (a, b) { return st(a)[1] - st(b)[1]; });
    if (due.length) return due[0];
    var unseen = scope.filter(function (v) { return !st(v); });
    // new verses a few at a time, but those recalled well at first sight do not count: one who
    // already knows the chapter meets new verses all the round
    if (unseen.length && S.introduced - (S.knew || 0) < 5 + S.n / 4) {
      return S.cfg.order === 'rand' ? unseen[Math.floor(Math.random() * unseen.length)] : unseen[0];
    }
    // nothing due: review ahead among verses already met and not asked in the last dozen questions,
    // those asked least in this round first, then the least known and soonest due
    var pool = scope.filter(function (v) { return st(v) && recent.indexOf(v.k) < 0; }).sort(function (a, b) {
      return (times(a) - times(b)) || (level(a) - level(b)) || (st(a)[1] - st(b)[1]);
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
    S.qslip = {};
    if (S.drill) {
      var it = S.drill.shift();
      if (!it) return summary();
      if (it.t === 'cmp') return compare(it.v);
      S.n++;
      return it.t === 'gap' ? ask('gap', it.v, it.g) : ask(it.t, it.v);
    }
    if (S.cfg.count && S.n >= S.cfg.count) return summary();
    var v = choose();
    S.recent.push(v.k); if (S.recent.length > Math.min(12, S.scope.length - 1)) S.recent.shift();
    if (!st(v)) S.introduced++;
    S.asked = S.asked || {}; S.asked[v.k] = (S.asked[v.k] || 0) + 1;
    var types = S.cfg.types.filter(function (t) { return TYPES.some(function (x) { return x[0] === t; }); }).filter(function (t) { return usable(t, v); });
    var t = types[Math.floor(Math.random() * types.length)] || 'cont';
    S.n++;
    keep(v, t);
    ask(t, v);
  }
  // ---------- an unfinished round, to resume (only the latest; offered for a week) ----------
  function keep(v, t) {
    store.res = { cfg: S.cfg, n: S.n, ok: S.ok, recent: S.recent, introduced: S.introduced, knew: S.knew || 0, asked: S.asked,
      cured: S.cured, times: S.times.slice(-100), k: v.k, t: t, at: Date.now() };
    save();
  }
  function resumable() {
    var r = store.res;
    if (!r || !byKey[r.k] || Date.now() - r.at > 7 * DAY) return null;
    if (r.cfg.count && r.n > r.cfg.count) return null;
    return r;
  }
  function resumeOffer() {
    var r = resumable();
    $('ga-resume').hidden = !r;
    if (!r) return;
    $('ga-resinfo').textContent = 'the round left at ' + (r.cfg.count ? dn(r.n - 1) + ' of ' + dn(r.cfg.count) : dn(r.n - 1))
      + ' · ch. ' + (r.cfg.chaps.length === D.chapters.length ? 'all' : r.cfg.chaps.map(dn).join(', '));
  }
  function resume() {
    var r = resumable(); if (!r) return resumeOffer();
    var v = byKey[r.k];
    S = { cfg: r.cfg, scope: all.filter(function (w) { return r.cfg.chaps.indexOf(w.c) >= 0; }), n: r.n, ok: r.ok, recent: r.recent || [],
      introduced: r.introduced || 0, knew: r.knew || 0, asked: r.asked || {}, cured: r.cured || 0, times: r.times || [] };
    S.cfg.typed = store.cfg.typed;
    S.qslip = {};
    $('ga-setup').hidden = true; $('ga-play').hidden = false;
    ask(r.t, v);
  }
  function usable(t, v) {
    if (t === 'chap') return !(S.cfg.chaps && S.cfg.chaps.length < 2);   // one chapter: nothing to ask
    if (t === 'next') return !!all[v.i - 1];     // v is the verse recalled, from the one before it
    if (t === 'prev') return !!all[v.i + 1];     // or from the one after it
    if (t === 'ant') return !!antKey(v);
    if (t === 'gap') return v.p.length > 2;
    if (t === 'fork') return v.p.length > 1 || !!all[v.i + 1];
    return true;
  }
  function counter() {
    $('ga-later').hidden = !!(S.drill || S.learn || !store.res);   // only an ordinary round is kept
    $('ga-count-now').textContent = S.cfg.count ? S.n + ' / ' + S.cfg.count : String(S.n);
    $('ga-meter').style.width = S.cfg.count ? (100 * S.n / S.cfg.count) + '%' : '0';
  }

  // ---------- cards ----------
  // ---------- the chanted verse (stotrasamhita/gita-vani: one mp3 a verse, with the śruti drone) ----------
  // Fetched ahead as a blob, so a tap plays at once (and inside the tap, as phones require);
  // the offline worker keeps what has been heard. One audio element, reused.
  var VANI = root.dataset.vani, AU = null, AUK = null, ready = {}, getting = {};
  var aurl = function (v) { var c = (v.c < 10 ? '0' : '') + v.c; return VANI + 'audio/' + c + '/' + c + '.' + ('00' + v.v).slice(-3) + '.mp3'; };
  function warm(v) {
    if (!VANI || !v || ready[v.k] || getting[v.k]) return;
    getting[v.k] = fetch(aurl(v)).then(function (r) { if (!r.ok) throw r.status; return r.blob(); })
      .then(function (b) { ready[v.k] = URL.createObjectURL(b); }).catch(function () { delete getting[v.k]; });
  }
  function sayBtn(v) {
    if (!VANI) return '';
    return '<button type="button" class="ga-say' + (AUK === v.k && AU && !AU.paused ? ' on' : '') + '" data-say="' + v.k + '" title="Listen (p)" aria-label="Listen to ' + v.k + '">'
      + '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="pl" d="M8 5v14l11-7z"/><path class="st" d="M7 7h10v10H7z"/></svg></button>';
  }
  function marks() { document.querySelectorAll('.ga-say').forEach(function (b) { b.classList.toggle('on', !!AU && !AU.paused && b.dataset.say === AUK); }); }
  function say(k) {
    if (!AU) {
      AU = new Audio(); AU.preload = 'auto';
      ['play', 'pause', 'ended'].forEach(function (e) { AU.addEventListener(e, marks); });
      AU.addEventListener('error', function () { if (AUK) fail(AUK, null); });
    }
    if (AUK === k && !AU.paused) { AU.pause(); return; }
    AUK = k; AU.src = ready[k] || aurl(byKey[k]);
    var pr = AU.play(); if (pr && pr.catch) pr.catch(function (e) { fail(k, e); });
    warm(byKey[k]);
  }
  // when the browser will not play: the blob once more as the file itself, then say why on the button
  function fail(k, e) {
    if (e && e.name === 'AbortError') return;          // another verse was started
    if (AU.src.indexOf('blob:') === 0) { delete ready[k]; AU.src = aurl(byKey[k]); var pr = AU.play(); if (pr && pr.catch) pr.catch(function (e2) { fail(k, e2); }); return; }
    var why = (e && (e.name + (e.message ? ': ' + e.message : ''))) || (AU.error ? 'media error ' + AU.error.code : 'unknown');
    document.querySelectorAll('.ga-say[data-say="' + k + '"]').forEach(function (b) { b.classList.add('err'); b.title = 'Could not play here (' + why + ')'; });
    var w = $('ga-card').querySelector('.ga-where'); if (w && !w.querySelector('.ga-auerr')) w.insertAdjacentHTML('beforeend', '<span class="ga-auerr"> · could not play here: ' + esc(why) + '</span>');
  }
  function hush() { if (AU && !AU.paused) AU.pause(); }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('.ga-say'); if (!b) return;
    ev.preventDefault(); ev.stopPropagation(); say(b.dataset.say);
  }, true);
  // a new question: the last answer stops
  if (VANI) new MutationObserver(function () {
    if (!$('ga-card').querySelector('.ga-say')) hush();
  }).observe($('ga-card'), { childList: true, subtree: true });

  // ---------- the meaning (Mahadeva Sastri, 1901; data/gita-meaning.json), shown on asking ----------
  var MEAN = root.dataset.mean, TR = null, trGet = null;
  function meanBtn() { return MEAN ? '<button type="button" class="ga-mbtn' + (store.mean ? ' on' : '') + '" title="Show the meaning in English">meaning</button>' : ''; }
  function meaning(v) {
    if (!MEAN || !store.mean) return '';
    if (!TR) { loadTr(); return '<p class="ga-tr" data-tr="' + v.k + '"></p>'; }
    var m = TR.v[v.k]; if (!m) return '<p class="ga-tr ga-tr-none">No meaning for this verse yet.</p>';
    return '<p class="ga-tr" data-tr="' + v.k + '">' + esc(m[0]) + (m[1] ? ' <span class="ga-trg">(' + m[1].replace('-', '–') + ', rendered together)</span>' : '')
      + ' <span class="ga-trg">— after Mahādeva Śāstrī (1901), in modern English' + (m[2] === 2 ? '; may have OCR errors or be incomplete' : m[2] ? '; draft' : '') + '</span></p>';
  }
  function loadTr() {
    if (trGet) return;
    trGet = fetch(MEAN).then(function (r) { return r.json(); }).then(function (d) {
      TR = d;
      document.querySelectorAll('.ga-tr[data-tr]').forEach(function (p) { p.outerHTML = meaning(byKey[p.dataset.tr]); });
    }).catch(function () { trGet = null; });
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('.ga-mbtn'); if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    store.mean = !store.mean; save();
    document.querySelectorAll('.ga-mbtn').forEach(function (x) { x.classList.toggle('on', !!store.mean); });
    document.querySelectorAll('.ga-tr').forEach(function (p) { p.remove(); });
    if (store.mean) document.querySelectorAll('.ga-where').forEach(function (w) {
      var s = w.querySelector('.ga-say'), k = s ? s.dataset.say : null; if (k) w.insertAdjacentHTML('afterend', meaning(byKey[k]));
    });
  }, true);
  if (MEAN && store.mean) loadTr();

  function where(v) {
    var sp = v.s !== null && v.s !== undefined ? D.speakers[v.s] + ' उवाच' + (v.u ? ', ' + D.speakers[v.u[1]] + ' उवाच' : '') : '';
    return '<div class="ga-where">' + sayBtn(v) + '<span class="ga-ref">' + dn(v.c) + '.' + dn(v.v) + '</span> ' + esc(v.ch.name)
      + (sp ? ' · ' + esc(sp) : '') + ' · <a href="' + SITE + v.ch.url.replace(/^\//, '') + (v.id ? '#' + v.id : '') + '" target="_blank" rel="noopener">see it in the text</a>' + meanBtn() + '</div>' + meaning(v);
  }
  function verse(v, opts) {     // opts.ans: indices of pādas to highlight as the answer
    opts = opts || {};
    var lines = [], p = v.p;
    // opts.word: draw each word (learn mode); the hyphens of a word broken across pādas then go
    var txt = function (x, j) { return opts.word ? x.split(' ').map(function (w) { return opts.word(w, j); }).join(' ') : esc(x); };
    // an anuṣṭubh half-verse on one line; the long pādas of a triṣṭubh one to a line, as in the text
    var long = p.some(function (x) { return syl(x) > 9; });
    if (long) return '<div class="ga-verse ga-long">' + p.map(function (x, j) {
      var cls = (opts.ans || []).indexOf(j) >= 0 ? ' class="ga-ans"' : '';
      return uv(v, j) + '<span class="ga-l"><span' + cls + '>' + txt(x, j) + '</span>' + (j === p.length - 1 ? ' ॥' + dn(v.v) + '॥' : j % 2 ? ' ।' : '') + '</span>';
    }).join('') + '</div>';
    for (var i = 0; i < p.length; i += 2) {
      lines.push(uv(v, i));
      var d = rejoin(p[i], p[i + 1], (v.j || []).indexOf(i) >= 0);
      var half = [i, i + 1].filter(function (j) { return j < p.length; }).map(function (j) {
        var cls = (opts.ans || []).indexOf(j) >= 0 ? ' class="ga-ans"' : '';
        return '<span' + cls + '>' + txt(d[j - i], j) + '</span>';
      }).join(d[2] ? '' : ' ');    // one word across the break: दुर्बुद्धेर्|युद्धे, वाक्यम्|इदमाह, वाक्य-|-मिदम्
      lines.push('<span class="ga-l">' + half.replace(/-<\/span>( ?)<span([^>]*)>-/g, '</span>$1<span$2>') + (i + 2 >= p.length ? ' ॥' + dn(v.v) + '॥' : ' ।') + '</span>');
    }
    return '<div class="ga-verse">' + lines.join('') + '</div>';
  }
  // a half-verse as printed: the pādas are cut at the word (वाक्यम् | इदमाह, बुद्धिर् | एकेह,
  // जिघ्रन्न् | अश्नन्), and the line joins them in sandhi again: वाक्य|मिदमाह, जिघ्रन्|नश्नन्
  // -> [a, b, joined without a space?]. v.j lists the pādas so joined; the rest keep their space,
  // as the text prints some (नित्यम् | अनुतिष्ठन्ति)
  var MATRA = { 'अ': '', 'आ': 'ा', 'इ': 'ि', 'ई': 'ी', 'उ': 'ु', 'ऊ': 'ू', 'ऋ': 'ृ', 'ॠ': 'ॄ', 'ए': 'े', 'ऐ': 'ै', 'ओ': 'ो', 'औ': 'ौ' };
  function rejoin(a, b, joined) {
    if (b === undefined || !joined) return [a, b, /-$/.test(a)];
    var m = /([\u0915-\u0939\u0958-\u095f]\u093c?)\u094d$/.exec(a);   // a final consonant
    if (m && MATRA[b.charAt(0)] !== undefined) {
      return [a.slice(0, m.index), m[1] + MATRA[b.charAt(0)] + b.slice(1), true];
    }
    return [a, b, true];
  }
  // where another speaker takes up the verse (1.21, 1.28: "u": [pāda, speaker])
  function uv(v, j) { return v.u && v.u[0] === j ? '<span class="ga-uv">' + esc(D.speakers[v.u[1]]) + ' उवाच</span>' : ''; }
  var clean = function (s) { return s.replace(/^-|-$/g, '…'); };
  function shell(kind, prompt, body) {
    counter();
    S.t0 = Date.now();
    $('ga-card').innerHTML = '<div class="ga-kind">' + (ICON[kind] ? icon(kind) + TYPES.filter(function (x) { return x[0] === kind; })[0][1] : kind) + '</div><div class="ga-q">' + prompt + '</div>' + (body || '');
    var f = $('ga-card').querySelector('button'); if (f) f.focus({ preventScroll: true });
    var top = $('ga-play').getBoundingClientRect().top;
    if (top < 0 || top > innerHeight / 2) window.scrollBy(0, top - 90);
  }
  function ask(t, v, g0) {
    var name = t;
    warm(v); if (all[v.i + 1]) warm(all[v.i + 1]); if (v.i) warm(all[v.i - 1]);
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
      // the pāda it slips at, when there is one (always in a drill, half the time otherwise)
      var weak = g0 !== undefined ? g0 : (Math.random() < 0.5 ? weakPada(v) : -1);
      var g = weak > 0 ? weak : 1 + Math.floor(Math.random() * (n - 1));
      var masked = { p: p.map(function (x, i) { return i === g ? '＿＿＿＿＿' : x; }), v: v.v, u: v.u, j: (v.j || []).filter(function (k) { return k !== g && k + 1 !== g; }) };
      cue = verse(masked); show = verse(v, { ans: [g] });
    }
    // the next (or previous) verse: v, the verse chosen, is the one to recall (and the one whose
    // progress is kept); the verse before (or after) it is the cue
    if (t === 'next') {
      var w = all[v.i - 1];
      cue = verse(w) + '<p class="ga-hint">' + (w.c !== v.c ? 'The next chapter begins:' : 'And then?') + '</p>';
    }
    if (t === 'prev') {
      var u = all[v.i + 1];
      cue = verse(u) + '<p class="ga-hint">' + (u.c !== v.c ? 'The chapter before ends:' : 'And before it?') + '</p>';
    }
    if (t === 'ant') return antyakshari(v);
    // the answer, when typed: the pāda (or the opening pāda of the verse) asked for
    var want = t === 'cont' ? p[1] : t === 'gap' ? p[g] : shownV.p[0];
    var typed = function () {
      typedAsk(name, cue, want, t === 'cont' || t === 'gap' ? 'pada' : 'open', function (right, chosen) {
        var tm = took(); timeRec(shownV, tm);
        result(shownV, right, (right ? '' : '<p class="ga-hint">You chose “' + esc(clean(chosen || '…')) + '”.</p>') + show + clock(tm));
      }, aloud);
    };
    function aloud() {
    shell(name, cue, '<div class="ga-btns"><button type="button" class="ga-main" data-k="show">Show the answer <kbd>space</kbd></button>' + SWITCH_TYPE + '</div>');
    act(function (k) {
      if (k === 'type') { setTyped(true); return typed(); }
      if (k !== 'show') return;
      var tm = took(); timeRec(shownV, tm);
      $('ga-card').querySelector('.ga-btns').outerHTML = '<div class="ga-reveal">' + show + where(shownV) + clock(tm) + '</div>'
        + '<p class="ga-hint">How well did you recall it?</p><div class="ga-btns ga-grade">'
        + '<button type="button" data-q="0">Not at all <kbd>1</kbd></button><button type="button" data-q="1">With effort <kbd>2</kbd></button>'
        + '<button type="button" data-q="2" class="ga-main">Well <kbd>3</kbd></button><button type="button" data-q="3">Easily <kbd>4</kbd></button></div>';
      $('ga-card').querySelector('[data-q="2"]').focus({ preventScroll: true });
      act(function (k, el) {
        if (!el || el.dataset.q === undefined) return;
        var q = +el.dataset.q;
        grade(shownV, q); if (q >= 2) win(); else S.run = 0;
        next();
      });
    });
    }
    (S.cfg.typed ? typed : aloud)();
  }
  // answering by typing or aloud: switched on the card, remembered for the next questions
  var SWITCH_TYPE = '<button type="button" class="ga-switch" data-k="type" title="Answer by typing, with suggestions (t)">⌨ Type it</button>';
  var SWITCH_ALOUD = '<button type="button" class="ga-switch" data-k="aloud" title="Say the answer, then reveal it">🗣 Say it instead</button>';
  function setTyped(on) { S.cfg.typed = on; if (store.cfg) store.cfg.typed = on; save(); }
  function range(a, b) { var r = []; for (var i = a; i < b; i++) r.push(i); return r; }
  function mark(el, right, sel) {
    $('ga-card').querySelectorAll('.ga-choices button').forEach(function (b) { b.disabled = true; });
    el.classList.add(right ? 'ok' : 'no');
    var r = $('ga-card').querySelector(sel); if (r) r.classList.add('ok');
  }
  // ---------- a right answer: counted, and a little confetti (more for five in a row) ----------
  function win() {
    S.ok++; S.run = (S.run || 0) + 1;
    confetti(S.run % 5 === 0 ? 120 : 28);
  }
  var FX = null;
  function confetti(n) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!FX) {
      var c = document.createElement('canvas'); c.className = 'ga-fx'; c.setAttribute('aria-hidden', 'true');
      document.body.appendChild(c);
      var cs = getComputedStyle(document.documentElement), col = function (v, d) { return (cs.getPropertyValue(v) || '').trim() || d; };
      FX = { c: c, x: c.getContext('2d'), bits: [], on: false,
        cols: [col('--accent', '#8C2B70'), col('--gold', '#B07A12'), '#E8742A', '#2F8F5B', '#D64F7E', '#3C6FD0'] };
    }
    var W = innerWidth, H = innerHeight, big = n > 60;
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * (big ? 2.2 : 1.5), sp = (big ? 9 : 7) * (0.55 + Math.random() * 0.6);
      FX.bits.push({ x: W * (big ? 0.15 + 0.7 * Math.random() : 0.5 + (Math.random() - 0.5) * 0.2), y: H * (big ? 0.75 : 0.42),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: Math.random() * 6.3, vr: (Math.random() - 0.5) * 0.4,
        w: 5 + Math.random() * 5, h: 3 + Math.random() * 3, c: FX.cols[i % FX.cols.length], t: 0, life: 70 + Math.random() * 40 });
    }
    if (!FX.on) { FX.on = true; requestAnimationFrame(frame); }
  }
  function frame() {
    var c = FX.c, x = FX.x, dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(innerWidth * dpr) || c.height !== Math.round(innerHeight * dpr)) { c.width = Math.round(innerWidth * dpr); c.height = Math.round(innerHeight * dpr); }
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
    FX.bits = FX.bits.filter(function (b) {
      b.t++; b.vy += 0.22; b.vx *= 0.985; b.vy *= 0.985; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      x.globalAlpha = Math.max(0, Math.min(1, (b.life - b.t) / 20));
      x.save(); x.translate(b.x, b.y); x.rotate(b.r); x.fillStyle = b.c; x.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.t / 6))); x.restore();
      return b.t < b.life && b.y < innerHeight + 20;
    });
    if (FX.bits.length) requestAnimationFrame(frame); else { FX.on = false; x.clearRect(0, 0, innerWidth, innerHeight); }
  }

  function result(v, right, show) {
    grade(v, right ? 2 : 0); if (right) win(); else S.run = 0;
    if (show.indexOf('ga-clock') < 0) { var tm = took(); timeRec(v, tm); show += clock(tm); }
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
  // a pāda's last word, its visarga as it stands before a pause (बुद्धिर्|… is बुद्धिः)
  var lastw = function (s) { var w = bare(s).split(' '); return w[w.length - 1].replace(/[रसशष]्$/, 'ः'); };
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
    var vis = { p: v.p.slice(0, j + 1).concat(cross ? [] : ['？']), v: v.v, u: v.u, j: (v.j || []).filter(function (k) { return k < j; }) };
    return cross ? verse(vis, { ans: [j] }) : verse(vis, { ans: [j] }).replace(/ ॥[^॥]*॥/, '');
  }
  // the verse so far could also begin another verse (१८.३० and १६.७ both open प्रवृत्तिं च निवृत्तिं च):
  // then the card names the verse, and the other verse's pāda is a fair wrong choice
  function twin(v, j) {
    var pre = v.p.slice(0, j + 1).map(bare).join('|');
    return all.some(function (w) { return w !== v && w.p.length > j + 1 && w.p.slice(0, j + 1).map(bare).join('|') === pre; });
  }
  function named(v, j) {
    return twin(v, j) ? '<p class="ga-hint ga-named">In <span class="ga-ref">' + ref(v) + '</span> · ' + esc(v.ch.name) + ':</p>' : '';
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
  function confused(o, x) {        // remember the slip; the verse the wrong choice came from comes up again soon
    var a = x.w, w = o.from.w, s = st(w);
    var sl = store.sl[a.k] = store.sl[a.k] || {};
    sl[x.k] = (sl[x.k] || 0) + 1;
    if (w !== a) {                 // at most one mix-up a question for each verse
      var cf = store.cf[a.k] = store.cf[a.k] || {}, r = cf[w.k] || [0], once = S.qslip = S.qslip || {};
      cf[w.k] = [r[0] + (once[a.k] ? 0 : 1), x.k, o.from.k];
      once[a.k] = 1;
    }
    if (s && s[1] > Date.now() + 60e3) s[1] = Date.now() + 60e3;
    save();
  }
  function fork(v) {
    // the turn with the strongest look-alikes (by a little chance among the best two)
    var xs = v.p.map(function (q, j) { return jx(v, j); }).filter(Boolean).map(function (x) {
      var rs = rivals(x); return { x: x, rs: rs, sc: rs.reduce(function (t, o) { return t + o.sc; }, 0) };
    }).sort(function (a, b) { return b.sc - a.sc; });
    var c = xs[Math.random() < 0.7 || xs.length < 2 ? 0 : 1];
    var wk = weakPada(v), wx = xs.filter(function (z) { return z.x.w === v && z.x.k === wk; })[0];
    if (wx && Math.random() < 0.7) c = wx;                   // where it has slipped before
    var x = c.x, cross = x.w !== v;
    var ch = choices(x, c.rs);
    shell('fork', named(v, x.j) + sofar(v, x.j, cross) + '<p class="ga-hint">' + (cross ? 'Which pāda begins the next verse?' : 'Which pāda comes next?') + '</p>', ch.html);
    act(function (k, el) {
      if (!el || el.dataset.o === undefined) return;
      var o = ch.opts[+el.dataset.o], right = !!o.right;
      mark(el, right, '[data-o="' + ch.opts.indexOf(ch.opts.filter(function (z) { return z.right; })[0]) + '"]');
      if (!right) confused(o, x);
      result(x.w, right, verse(x.w, { ans: [x.k] }) + (right ? '' : slip(o)));
    });
  }
  function walk(v) {
    var j = 0, wrong = 0, slips = '';
    S.w0 = Date.now();
    function step() {
      var x = jx(v, j), ch = choices(x, rivals(x));
      shell('walk', named(v, j) + sofar(v, j, false) + '<p class="ga-hint">Pāda ' + dn(j + 2) + ' of ' + dn(v.p.length) + (wrong ? ' · ' + wrong + ' slip' + (wrong > 1 ? 's' : '') : '') + '</p>', ch.html);
      act(function (k, el) {
        if (!el || el.dataset.o === undefined) return;
        var o = ch.opts[+el.dataset.o], right = !!o.right;
        mark(el, right, '[data-o="' + ch.opts.indexOf(ch.opts.filter(function (z) { return z.right; })[0]) + '"]');
        if (!right) { wrong++; confused(o, x); slips += slip(o); }
        if (++j < v.p.length - 1) {
          if (right) return setTimeout(step, 450);
          $('ga-card').insertAdjacentHTML('beforeend', slip(o) + '<div class="ga-btns"><button type="button" class="ga-main" data-k="go">Go on <kbd>↵</kbd></button></div>');
          $('ga-card').querySelector('[data-k="go"]').focus({ preventScroll: true });
          return act(function (k) { if (k === 'go') step(); });
        }
        // the whole verse done: no slip is Well, one is With effort, more is Not at all
        var q = wrong ? (wrong > 1 ? 0 : 1) : 2, tm = Date.now() - S.w0;
        grade(v, q); if (q >= 2) win(); else S.run = 0; timeRec(v, tm);
        $('ga-card').insertAdjacentHTML('beforeend', '<div class="ga-reveal ' + (wrong ? 'is-no' : 'is-ok') + '"><div class="ga-verdict">'
          + (wrong ? '✗ ' + wrong + ' slip' + (wrong > 1 ? 's' : '') + ' in this verse' : '✓ The whole verse, without a slip') + '</div>'
          + verse(v) + where(v) + clock(tm, 'the whole verse in') + slips + '</div><div class="ga-btns"><button type="button" class="ga-main" data-k="next">Next <kbd>↵</kbd></button></div>');
        $('ga-card').querySelector('[data-k="next"]').focus({ preventScroll: true });
        act(function (k) { if (k === 'next') next(); });
      });
    }
    step();
  }

  // ---------- time to recall ----------
  function took() { return S && S.t0 ? Date.now() - S.t0 : 0; }
  function secs(ms) { return ms < 60e3 ? (Math.round(ms / 100) / 10) + ' s' : Math.floor(ms / 60e3) + ' min ' + Math.round(ms % 60e3 / 1e3) + ' s'; }
  function timeRec(v, ms) {
    if (!ms || !v) return;
    if (S && S.times) S.times.push(ms);
    var t = store.tm[v.k]; store.tm[v.k] = [ms, t ? Math.min(t[1], ms) : ms]; save();
  }
  function clock(ms, what) { return ms ? '<p class="ga-hint ga-clock">⏱ ' + (what || 'recalled in') + ' ' + secs(ms) + '</p>' : ''; }

  // ---------- typed answers, with suggestions ----------
  // A loose spelling for matching: consonants only, retroflex = dental, aspirates and ह dropped,
  // ś ṣ s alike, nasals and anusvāra as n; from Devanagari or from any roman typing
  // (karmanyevadhikaraste, karmaNyevAdhikAraste, kármaṇyevā…, कर्मण्येवा… all agree).
  var DEVL = { 'क': 'k', 'ख': 'k', 'ग': 'g', 'घ': 'g', 'ङ': 'n', 'च': 'c', 'छ': 'c', 'ज': 'j', 'झ': 'j', 'ञ': 'n',
    'ट': 't', 'ठ': 't', 'ड': 'd', 'ढ': 'd', 'ण': 'n', 'त': 't', 'थ': 't', 'द': 'd', 'ध': 'd', 'न': 'n',
    'प': 'p', 'फ': 'p', 'ब': 'b', 'भ': 'b', 'म': 'n', 'य': 'y', 'र': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v',
    'श': 's', 'ष': 's', 'स': 's', 'ह': '', 'ऋ': 'r', 'ृ': 'r', 'ं': 'n', 'ँ': 'n' };
  function loose(s) {
    s = s.replace(/[ऀ-ॿ]/g, function (c) { return DEVL[c] !== undefined ? DEVL[c] : ''; });
    s = s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/x/g, 'ks').replace(/dny|gy/g, 'jn').replace(/w/g, 'v').replace(/z/g, 's').replace(/q/g, 'k').replace(/f/g, 'p').replace(/m/g, 'n');
    return s.replace(/[^bcdgjklnprstvy]/g, '');
  }
  var PADAS = null, OPENS = null;
  function pool(kind) {
    if (!PADAS) {
      var seen = {}; PADAS = []; OPENS = [];
      all.forEach(function (v) {
        v.p.forEach(function (x, j) { if (!seen[x]) { seen[x] = 1; PADAS.push({ t: x, l: loose(x), v: v }); } if (!j) OPENS.push({ t: x, l: loose(x), v: v }); });
      });
    }
    return kind === 'open' ? OPENS : PADAS;
  }
  function suggest(kind, q) {
    var l = loose(q); if (l.length < 2) return [];
    var inScope = function (x) { return S.scope.indexOf(x.v) >= 0 ? 0 : 1; };
    return pool(kind).filter(function (x) { return x.l.indexOf(l) === 0; })
      .sort(function (a, b) { return inScope(a) - inScope(b) || a.v.i - b.v.i; }).slice(0, 6);
  }
  function typedAsk(name, cue, want, kind, done, alt) {
    shell(name, cue, '<div class="ga-type-in"><input type="text" id="ga-in" autocomplete="off" autocapitalize="off" spellcheck="false" lang="sa"'
      + ' placeholder="' + (kind === 'open' ? 'Type the verse’s opening' : 'Type the pāda') + ' (any script)">'
      + '<div class="ga-sugg" id="ga-sugg"></div></div>'
      + '<div class="ga-btns"><button type="button" data-k="dunno">I don’t know</button>' + (alt ? SWITCH_ALOUD : '') + '</div>');
    var inp = $('ga-in'), list = [], fin = false;
    inp.focus({ preventScroll: true });
    function draw() {
      list = suggest(kind, inp.value);
      $('ga-sugg').innerHTML = list.map(function (x, i) { return '<button type="button" data-s="' + i + '">' + esc(clean(x.t)) + '</button>'; }).join('')
        || (loose(inp.value).length >= 2 ? '<p class="ga-hint">No pāda begins like that.</p>' : '');
    }
    function pick(x) {
      if (fin) return; fin = true;
      inp.disabled = true; $('ga-card').querySelector('.ga-type-in').outerHTML = '<div class="ga-cue ga-typed">' + esc(clean(x ? x.t : '…')) + '</div>';
      var b = $('ga-card').querySelector('[data-k="dunno"]'); if (b) b.parentNode.remove();
      done(!!x && (typeof want === 'function' ? want(x) : bare(x.t) === bare(want)), x && x.t);
    }
    inp.addEventListener('input', draw);
    inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && list.length) { ev.preventDefault(); pick(list[0]); } });
    act(function (k, el) {
      if (k === 'dunno') return pick(null);
      if (k === 'aloud' && alt && !fin) { setTyped(false); return alt(); }
      if (el && el.dataset.s !== undefined) pick(list[+el.dataset.s]);
    });
  }

  // ---------- antyākṣarī ----------
  // from the last consonant of a verse, a verse that begins with it (if none in the Gītā does, the one before)
  var STARTS = null;
  function firstLetter(x) { var m = bare(x).match(/[अ-औक-ह]/); return m ? m[0] : ''; }
  function antKey(v) {
    if (!STARTS) { STARTS = {}; all.forEach(function (w) { var c = firstLetter(w.p[0]); (STARTS[c] = STARTS[c] || []).push(w); }); }
    var cs = bare(v.p[v.p.length - 1]).match(/[क-ह]/g) || [];
    for (var i = cs.length - 1; i >= 0; i--) if (STARTS[cs[i]]) return cs[i];
    return '';
  }
  function antyakshari(v) {
    var c = antKey(v), ws = STARTS[c].filter(function (w) { return w !== v; });
    var mine = ws.filter(function (w) { return S.scope.indexOf(w) >= 0; });
    var cue = verse(v) + '<p class="ga-hint">Now a verse that begins with <b class="ga-ak">' + c + '</b>' + (mine.length ? '' : ' (from any chapter)') + '.</p>';
    var shown = (mine.length ? mine : ws).slice(0, 6);
    var answers = function (extra) {
      return '<div class="ga-reveal"><p class="ga-hint">' + (extra || '') + 'Verses that begin with ' + c + (mine.length ? ' in the chapters chosen' : '') + ':</p>'
        + shown.map(function (w) { return '<p class="ga-op"><span class="ga-ref">' + ref(w) + '</span> ' + esc(clean(w.p[0])) + ' …</p>'; }).join('')
        + ((mine.length || ws.length) > 6 ? '<p class="ga-hint">and ' + ((mine.length || ws.length) - 6) + ' more</p>' : '') + '</div>';
    };
    var after = function (right, html) {
      if (right) win(); else S.run = 0;
      $('ga-card').insertAdjacentHTML('beforeend', '<div class="ga-reveal ' + (right ? 'is-ok' : 'is-no') + '"><div class="ga-verdict">' + (right ? '✓ Right' : '✗ Not this time') + '</div>' + html + '</div>'
        + '<div class="ga-btns"><button type="button" class="ga-main" data-k="next">Next <kbd>↵</kbd></button></div>');
      $('ga-card').querySelector('[data-k="next"]').focus({ preventScroll: true });
      act(function (k) { if (k === 'next') next(); });
    };
    var typed = function () {
      typedAsk('ant', cue, function (x) { return firstLetter(x.t) === c; }, 'open', function (right, chosen) {
        var tm = took(), w = chosen && OPENS.filter(function (x) { return x.t === chosen; })[0];
        after(right, (w ? '<p class="ga-hint">“' + esc(clean(chosen)) + '” opens <span class="ga-ref">' + ref(w.v) + '</span>.</p>' : '') + answers() + clock(tm));
      }, aloud);
    };
    // said aloud: the reader says whether one came
    function aloud() {
    shell('ant', cue, '<div class="ga-btns"><button type="button" class="ga-main" data-k="show">Show verses with ' + c + ' <kbd>space</kbd></button>' + SWITCH_TYPE + '</div>');
    act(function (k) {
      if (k === 'type') { setTyped(true); return typed(); }
      if (k !== 'show') return;
      var tm = took();
      $('ga-card').querySelector('.ga-btns').outerHTML = answers() + clock(tm)
        + '<div class="ga-btns"><button type="button" data-q="0">I had none <kbd>1</kbd></button><button type="button" class="ga-main" data-q="2">I said one <kbd>3</kbd></button></div>';
      $('ga-card').querySelector('[data-q="2"]').focus({ preventScroll: true });
      act(function (k, el) { if (el && el.dataset.q !== undefined) { if (+el.dataset.q) win(); else S.run = 0; next(); } });
    });
    }
    (S.cfg.typed ? typed : aloud)();
  }

  // ---------- learn: new verses, with the words fading ----------
  // read the verse aloud; say it with every third word hidden; with only the first syllable of
  // each word; from its first pāda alone. Then from the first verse of the batch to this one.
  var AKS = /^(?:[क-हक़-य़]़?्)*[क-हक़-य़]़?[ा-ौॢॣ]?[ँ-ः]?|^[अ-औॠॡ][ँ-ः]?/;
  function faded(v, mode, off, reveal) {    // mode 0 all, 1 every third word, 2 first syllables, 3 first pāda, 4 nothing
    var gi = 0;
    var hid = function (t) { return '<span class="ga-hid' + (reveal ? ' ga-shown' : '') + '">' + esc(t) + '</span>'; };
    return verse(v, { word: function (w, j) {
      var i = gi++, t = w.replace(/^-|-$/g, '');
      if (!t || mode === 0) return esc(t);
      if (mode === 1) return (i + off) % 3 === 2 ? hid(t) : esc(t);
      if (mode === 3) return j === 0 ? esc(t) : hid(t);
      if (mode === 4) return hid(t);
      var m = t.match(AKS), a = m ? m[0] : t.slice(0, 1);
      return esc(a) + (t.length > a.length ? hid(t.slice(a.length)) : '');
    } });
  }
  function startLearn() {
    var cfg = readCfg();
    if (!cfg.chaps.length) { $('ga-status').textContent = 'Choose a chapter to learn from.'; return; }
    var batch = all.filter(function (v) { return cfg.chaps.indexOf(v.c) >= 0 && !st(v); }).slice(0, cfg.lnum || 3);
    if (!batch.length) { $('ga-status').textContent = 'Every verse in the chapters chosen has been met already.'; return; }
    var steps = [];
    batch.forEach(function (v, i) {
      [0, 1, 2, 3].forEach(function (m) { steps.push({ v: v, m: m }); });
      if (i) steps.push({ v: v, link: batch.slice(0, i + 1) });
    });
    S = { cfg: { count: steps.length, types: [] }, scope: batch, n: 0, ok: 0, recent: [], times: [], learn: steps, batch: batch, peeked: {} };
    $('ga-setup').hidden = true; $('ga-play').hidden = false;
    learnStep();
  }
  var STAGE = ['Read it aloud, twice', 'Say it, with every third word hidden', 'Say it from the first syllables', 'Say it from its first pāda'];
  function learnStep() {
    var it = S.learn[S.n];
    if (!it) return learnDone();
    S.n++;
    var v = it.v, k = 'learn';
    warm(v); if (S.learn[S.n]) warm(S.learn[S.n].v);
    var title = icon('learn') + 'Learn · ' + ref(v);
    if (it.link) return learnCard(title, function (reveal) {   // the first pāda of the batch's first verse, nothing more
      return '<p class="ga-hint">Now all of them together, from ' + ref(it.link[0]) + ' to ' + ref(v) + ', without stopping.</p>'
        + it.link.map(function (w, i) { return faded(w, i ? 4 : 3, 0, reveal); }).join('');
    }, v, true);
    var off = S.batch.indexOf(v);
    learnCard(title, function (reveal) {
      return '<p class="ga-hint">' + STAGE[it.m] + '.</p>' + faded(v, it.m, off, reveal) + (it.m === 0 ? where(v) : '');
    }, v, false, it.m);
  }
  function learnCard(title, body, v, link, m) {
    counter(); S.t0 = Date.now();
    var draw = function (reveal) {
      $('ga-card').innerHTML = '<div class="ga-kind">' + title + '</div><div class="ga-q">' + body(reveal) + '</div>'
        + '<div class="ga-btns">' + (m === 0 ? '' : '<button type="button" data-k="peek"' + (reveal ? ' disabled' : '') + '>Show the hidden words <kbd>2</kbd></button>')
        + '<button type="button" class="ga-main" data-k="said">' + (m === 0 ? 'Read it twice' : 'Said it') + ' <kbd>↵</kbd></button></div>';
      $('ga-card').querySelector('[data-k="said"]').focus({ preventScroll: true });
    };
    draw(false);
    act(function (k) {
      if (k === 'peek') { if (m === 3 || link) S.peeked[v.k] = 1; draw(true); }
      else if (k === 'said') {
        if (m === 3) grade(v, S.peeked[v.k] ? 1 : 2);   // learnt: back tomorrow (or within the round, if it needed a look)
        learnStep();
      }
    });
  }
  function learnDone() {
    var b = S.batch, peeked = b.filter(function (v) { return S.peeked[v.k]; });
    $('ga-card').innerHTML = '<div class="ga-kind">' + icon('learn') + 'Learnt</div><div class="ga-q"><div class="ga-cue">' + b.map(ref).join(', ') + '</div>'
      + '<p class="ga-hint">' + (b.length - peeked.length ? (b.length - peeked.length) + ' verse' + (b.length - peeked.length > 1 ? 's' : '') + ' will come back for review tomorrow. ' : '')
      + (peeked.length ? peeked.map(ref).join(', ') + ' needed a look at the end, and will come back in your next round. ' : '') + '</p></div>'
      + '<div class="ga-btns"><button type="button" class="ga-main" data-k="more">Learn more <kbd>↵</kbd></button><button type="button" data-k="done">Finish</button></div>';
    act(function (k) { if (k === 'more') startLearn(); else if (k === 'done') finish(); });
  }

  function summary() {
    counter();
    if (S.ok && !S.cheered) { S.cheered = 1; confetti(S.ok >= S.n * 0.7 ? 160 : 70); }
    if (!S.drill && !S.learn) { delete store.res; save(); }
    var known = all.filter(function (v) { return S.scope.indexOf(v) >= 0 && level(v) >= 3; }).length;
    var left = probList().length;
    var avg = S.times && S.times.length ? S.times.reduce(function (a, b) { return a + b; }, 0) / S.times.length : 0;
    $('ga-card').innerHTML = '<div class="ga-kind">Round complete</div><div class="ga-q"><div class="ga-cue ga-big">' + S.ok + ' / ' + S.n + '</div>'
      + (avg ? '<p class="ga-hint">On average ' + secs(avg) + ' to recall a verse.</p>' : '')
      + (S.drill ? '<p class="ga-hint">recalled well. ' + (S.cured ? S.cured + ' verse' + (S.cured > 1 ? 's' : '') + ' left the problem list. ' : '')
          + (left ? left + ' problem verse' + (left > 1 ? 's' : '') + ' remain; a verse leaves after good recall on three different days.' : 'No problem verses remain.') + '</p></div>'
        : '<p class="ga-hint">recalled well. In the chapters chosen, ' + known + ' of ' + S.scope.length + ' verses are known.'
          + (S.cured ? ' ' + S.cured + ' verse' + (S.cured > 1 ? 's' : '') + ' left the problem list.' : '') + '</p></div>')
      + '<div class="ga-btns"><button type="button" class="ga-main" data-k="more">Ten more <kbd>↵</kbd></button><button type="button" data-k="done">Finish</button></div>';
    $('ga-card').querySelector('.ga-main').focus({ preventScroll: true });
    if (S.drill) {
      var b = $('ga-card').querySelector('[data-k="more"]');
      if (left) b.firstChild.textContent = 'Again '; else b.remove();
      if (!left) $('ga-card').querySelector('[data-k="done"]').classList.add('ga-main');
    }
    act(function (k) {
      if (k === 'more') { S.cheered = 0; if (S.drill) startDrill(); else { S.cfg.count = S.n + 10; next(); } }
      else if (k === 'done') finish();
    });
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
    else if (ev.key === 't') b = card.querySelector('[data-k="type"]');
    else if (ev.key === 'p') { var sb = card.querySelector('.ga-say'); if (sb) { ev.preventDefault(); say(sb.dataset.say); } return; }
    else if (/^[1-4]$/.test(ev.key)) b = card.querySelector('[data-q="' + (ev.key - 1) + '"], .ga-pick button:not(:disabled)[data-o="' + (ev.key - 1) + '"]' + (ev.key === '2' ? ', [data-k="peek"]:not(:disabled)' : ''));
    if (b) { ev.preventDefault(); b.click(); }
  });

  // a verse from the map
  function peek(v) {
    var s = st(v), box = $('ga-peek');
    if (!box) { box = document.createElement('div'); box.id = 'ga-peek'; box.className = 'ga-peek'; $('ga-map').after(box); }
    var m = isProb(v) && worstMix(v);
    box.innerHTML = verse(v) + where(v) + '<p class="ga-hint">' + (s ? 'Seen ' + s[2] + ' times; ' + (s[1] <= Date.now() ? 'due now' : 'next on ' + new Date(s[1]).toLocaleDateString()) : 'Not yet asked')
      + (isProb(v) ? '. A problem verse' + (m ? ', mixed up with ' + ref(m.w) : '') : '')
      + (store.tm[v.k] ? '. Recalled last in ' + secs(store.tm[v.k][0]) + ', at best in ' + secs(store.tm[v.k][1]) : '') + '</p>' + (m ? verse(m.w, { ans: m.r[2] > 0 ? [m.r[2] - 1, m.r[2]] : [m.r[2]] }) + where(m.w) : '');
  }

  // installable (static/gita/abhyasa/manifest.webmanifest, sw.js): works offline once opened
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(root.dataset.base + 'sw.js', { scope: root.dataset.base }).catch(function () {});
    // this page's own bundles (fingerprinted names) and fonts, so the first visit already works offline
    if (window.caches) navigator.serviceWorker.ready.then(function () {
      var urls = Array.prototype.map.call(document.querySelectorAll('link[rel=stylesheet][href], script[src]'), function (el) { return el.href || el.src; })
        .filter(function (u) { return u.indexOf(location.origin) === 0 || u.indexOf('https://fonts.googleapis.com/') === 0; });
      if (window.SS_SANSCRIPT) urls.push(window.SS_SANSCRIPT);
      caches.open(STG ? 'gaabhyasa-staging-v1' : 'gita-abhyasa-v1').then(function (c) { urls.forEach(function (u) { c.match(u).then(function (hit) { if (!hit) c.add(u).catch(function () {}); }); }); });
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
    var blob = new Blob([JSON.stringify({ app: 'gita-abhyasa', saved: new Date().toISOString(), p: store.p, cf: store.cf, sl: store.sl, pb: store.pb, pc: store.pc, tm: store.tm })], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'gita-abhyasa-progress.json';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function importProgress(ev) {
    var f = ev.target.files[0]; if (!f) return;
    f.text().then(function (t) {
      var d = JSON.parse(t); if (!d || d.app !== 'gita-abhyasa' || !d.p) throw 0;
      Object.keys(d.p).forEach(function (k) { var a = store.p[k], b = d.p[k]; if (!a || (b[2] || 0) > (a[2] || 0)) store.p[k] = b; });
      // problem verses: the larger count of each mix-up and slip, the later point of leaving the list
      Object.keys(d.cf || {}).forEach(function (k) { var c = store.cf[k] = store.cf[k] || {}; Object.keys(d.cf[k]).forEach(function (w) { if (!c[w] || d.cf[k][w][0] > c[w][0]) c[w] = d.cf[k][w]; }); });
      Object.keys(d.sl || {}).forEach(function (k) { var c = store.sl[k] = store.sl[k] || {}; Object.keys(d.sl[k]).forEach(function (j) { c[j] = Math.max(c[j] || 0, d.sl[k][j]); }); });
      Object.keys(d.pb || {}).forEach(function (k) { store.pb[k] = Math.max(store.pb[k] || 0, d.pb[k]); });
      Object.keys(d.tm || {}).forEach(function (k) { if (!store.tm[k]) store.tm[k] = d.tm[k]; else store.tm[k][1] = Math.min(store.tm[k][1], d.tm[k][1]); });
      Object.keys(d.pc || {}).forEach(function (k) { if (!store.pc[k] || d.pc[k][0] > store.pc[k][0]) store.pc[k] = d.pc[k]; });
      save(); map(); $('ga-status').textContent = 'Progress loaded.';
    }).catch(function () { $('ga-status').textContent = 'That file is not a saved progress.'; });
    ev.target.value = '';
  }
})();
