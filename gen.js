/* توليد شبكة كلمات — يرجّع شبكة مليانة والكلمات موضوعة فيها */
(function (root) {
  var AR = 'ابتثجحخدذرزسشصضطظعغفقكلمنهويأإءة';
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  function shuffle(a, r) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t } return a }
  var DIRS = [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]];

  function makeLevel(list, size, seed) {
    var r = rng(seed || 1);
    var grid = [];
    for (var i = 0; i < size; i++) { grid.push(new Array(size).fill('')) }
    var words = shuffle(list, r).sort(function (a, b) { return b.length - a.length });
    var placed = [];
    words.forEach(function (w) {
      var chars = w.split('');
      if (chars.length > size) return;
      var tries = 0, done = false;
      while (tries++ < 400 && !done) {
        var d = DIRS[Math.floor(r() * DIRS.length)];
        var r0 = Math.floor(r() * size), c0 = Math.floor(r() * size);
        var r1 = r0 + d[0] * (chars.length - 1), c1 = c0 + d[1] * (chars.length - 1);
        if (r1 < 0 || r1 >= size || c1 < 0 || c1 >= size) continue;
        var ok = true, cells = [];
        for (var k = 0; k < chars.length; k++) {
          var rr = r0 + d[0] * k, cc = c0 + d[1] * k, cur = grid[rr][cc];
          if (cur && cur !== chars[k]) { ok = false; break }
          cells.push([rr, cc]);
        }
        if (!ok) continue;
        cells.forEach(function (rc, k) { grid[rc[0]][rc[1]] = chars[k] });
        placed.push({ w: w, cells: cells });
        done = true;
      }
    });
    for (var rr2 = 0; rr2 < size; rr2++) {
      for (var cc2 = 0; cc2 < size; cc2++) {
        if (!grid[rr2][cc2]) grid[rr2][cc2] = AR[Math.floor(r() * AR.length)];
      }
    }
    return { size: size, grid: grid.map(function (row) { return row.join('') }), words: placed };
  }
  function buildLevel(n, cat) {
    /* صعوبة متدرجة: المقاس يكبر كل ٣ مراحل، وعدد الكلمات يزيد */
    var size = Math.min(14, 6 + Math.floor((n - 1) / 2));
    var count = Math.min(12, 4 + Math.floor((n - 1) / 2));
    var pool = cat.words.map(function (x) { return x[0] });
    var seed = n * 977 + cat.words.length * 31;
    var lv = makeLevel(shuffle(pool, rng(seed)).slice(0, count), size, seed);
    return lv;
  }
  root.GEN = { makeLevel: makeLevel, buildLevel: buildLevel, rng: rng, shuffle: shuffle };
  if (typeof module !== 'undefined') module.exports = root.GEN;
})(typeof window !== 'undefined' ? window : global);
