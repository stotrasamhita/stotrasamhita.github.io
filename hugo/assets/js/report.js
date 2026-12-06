/* Report a correction: select a word (or a few) in a text and open a GitHub
   issue about it in the repo the text is typeset from (#report-src, set by
   page.html from the page's source_file). The issue gives the selection in
   Devanagari whatever script is showing (script-switcher.js keeps the
   originals), a few words around it, a link to the verse, the .tex file and
   the script shown. Opening the issue needs a GitHub account; nothing is
   sent until the reader submits it. */
(function () {
  var src = document.getElementById('report-src');
  if (!src) return;
  var m = /^(https:\/\/github\.com\/[^/]+\/[^/]+)\//.exec(src.dataset.url || '');
  if (!m) return;
  var NEW = m[1] + '/issues/new';
  var BLOCK = '.verse-block-wrapper, .stotra-article p, .stotra-article li, .stotra-article td';
  var LINE = '.line, p, li, td, br';

  var btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'report-btn'; btn.hidden = true;
  btn.innerHTML = '<span aria-hidden="true">✎</span> शोधनं सूचय';
  btn.setAttribute('aria-label', 'Report a correction on GitHub');
  btn.setAttribute('data-notr', '');   // stays in Devanagari
  document.body.appendChild(btn);

  var split = function (s) { return s.split(/\s+/).filter(Boolean); };
  var orig = function (n) { return window.ssScript && window.ssScript.original ? window.ssScript.original(n) : n.nodeValue; };

  /* The block's text twice (as shown, and in Devanagari), with a space between
     lines so words at a line end don't run together, and the selection's
     offsets in the shown text. */
  function read(block, range) {
    var shown = '', deva = '', start = -1, end = -1, lastLine = null;
    var w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      var line = n.parentElement.closest(LINE);
      if (lastLine && line !== lastLine) { shown += ' '; deva += ' '; }
      lastLine = line;
      if (range && range.intersectsNode(n)) {
        if (start < 0) start = shown.length + (n === range.startContainer ? range.startOffset : 0);
        end = shown.length + (n === range.endContainer ? range.endOffset : n.nodeValue.length);
      }
      shown += n.nodeValue; deva += orig(n);
    }
    return { shown: shown, deva: deva, start: start, end: end };
  }

  function current() {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    var r = sel.getRangeAt(0), el = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
    var block = el && el.closest(BLOCK);
    if (!block || !block.closest('.stotra-article')) return null;
    var t = read(block, r);
    if (t.start < 0) return null;
    var pre = t.shown.slice(0, t.start);
    var from = split(pre).length - (pre && !/\s$/.test(pre) ? 1 : 0);
    var to = split(t.shown.slice(0, t.end)).length - 1;
    if (to < from) return null;
    return { block: block, t: t, from: from, to: to };
  }

  var cur = null, timer = null;
  function place() {
    cur = current();
    if (!cur) { btn.hidden = true; return; }
    var rect = window.getSelection().getRangeAt(0).getBoundingClientRect();
    btn.hidden = false;
    var w = btn.offsetWidth, x = Math.min(Math.max(8, rect.left + rect.width / 2 - w / 2), document.documentElement.clientWidth - w - 8);
    btn.style.left = (x + window.scrollX) + 'px';
    btn.style.top = (rect.bottom + window.scrollY + 10) + 'px';
  }
  document.addEventListener('selectionchange', function () { clearTimeout(timer); timer = setTimeout(place, 250); });

  // the block's own id, else the last id before it in the text
  function anchor(block) {
    if (block.id) return block.id;
    var ids = document.querySelectorAll('.stotra-article [id]'), id = '';
    for (var k = 0; k < ids.length; k++) {
      if (ids[k].compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING) id = ids[k].id; else break;
    }
    return id;
  }
  function devaText(el) {
    var out = '', w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) out += orig(n);
    return out.trim();
  }

  btn.addEventListener('mousedown', function (ev) { ev.preventDefault(); });   // keep the selection
  btn.addEventListener('click', function () {
    var c = cur || current(); if (!c) return;
    var dw = split(c.t.deva), sw = split(c.t.shown);
    var same = dw.length === sw.length;   // a script change keeps the spaces; if not, give what is shown
    var words = same ? dw : sw;
    var sel = words.slice(c.from, c.to + 1).join(' ');
    var before = words.slice(Math.max(0, c.from - 4), c.from).join(' '), after = words.slice(c.to + 1, c.to + 5).join(' ');
    var id = anchor(c.block);
    var page = location.origin + location.pathname + (id ? '#' + id : '');
    var h1 = document.querySelector('main h1');
    var book = document.querySelector('main .rhead .kicker');
    var name = (book ? devaText(book) + ' · ' : '') + (h1 ? devaText(h1) : document.title);
    var script = window.ssScript ? window.ssScript.current() : 'devanagari';
    var title = 'शोधनम्: ' + name.slice(0, 40) + ': ' + sel.replace(/[॒॑᳚᳛]/g, '').slice(0, 50);
    var body = [
      '**Text:** ' + sel,
      '',
      '**Context:** … ' + before + ' **' + sel + '** ' + after + ' …',
      '',
      '**Where:** ' + name + ' — ' + page,
      '**Source:** [' + src.dataset.file + '](' + src.dataset.url + ')',
      '**Script:** ' + script + (script !== 'devanagari' && same ? ' (selected as: ' + sw.slice(c.from, c.to + 1).join(' ') + ')' : ''),
      '',
      '**Correction / comment:**',
      '',
      ''
    ].join('\n');
    window.open(NEW + '?title=' + encodeURIComponent(title) + '&labels=correction&body=' + encodeURIComponent(body), '_blank', 'noopener');
    btn.hidden = true;
  });
})();
