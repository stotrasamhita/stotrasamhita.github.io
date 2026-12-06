/* Stotra-mañjarī reading order. On a /stotramanjari-N/ page, the volume's order
   is kept in this browser; on a text in that order, a bar at the foot of the
   page gives the previous and next text. × hides the bar until a volume page
   is opened again. */
(function () {
  var KEY = 'manjari-reading';
  function get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function set(v) { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) {} }

  var list = document.getElementById('manjari');
  if (list) {
    var links = list.querySelectorAll('a[data-t]');
    set({ vol: list.dataset.vol, title: list.dataset.title, home: location.pathname,
          items: Array.prototype.map.call(links, function (a) { return [a.getAttribute('href'), a.dataset.t]; }) });
    return;
  }
  var r = get();
  if (!r) return;
  var here = location.pathname, k = -1;
  for (var i = 0; i < r.items.length; i++) if (r.items[i][0] === here) { k = i; break; }
  if (k < 0) return;
  var prev = r.items[k - 1], next = r.items[k + 1];
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var bar = document.createElement('nav');
  bar.className = 'mj-bar'; bar.setAttribute('aria-label', 'Stotra-mañjarī');
  bar.innerHTML = (prev ? '<a class="p" href="' + esc(prev[0]) + '">← ' + esc(prev[1]) + '</a>' : '<span class="p"></span>')
    + '<a class="h" href="' + esc(r.home) + '">' + esc(r.title) + ' · ' + (k + 1) + '/' + r.items.length + '</a>'
    + (next ? '<a class="n" href="' + esc(next[0]) + '">' + esc(next[1]) + ' →</a>' : '<span class="n"></span>')
    + '<button type="button" class="x" aria-label="Hide">×</button>';
  bar.querySelector('.x').addEventListener('click', function () { set(null); bar.remove(); document.body.classList.remove('has-mj-bar'); });
  document.body.appendChild(bar);
  document.body.classList.add('has-mj-bar');
})();
