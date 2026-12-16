(function () {
'use strict';
/* تحدي الحروف v2 — تصنيفات، مؤقت، مساعدات، تحدي دقيقة، تحدي صديق بكود، شارات، مشاركة صورة */
function el(i) { return document.getElementById(i) }
var $ = function (s) { return document.querySelector(s) };
var KEY = 'wk_state';
var S;
try { S = JSON.parse(localStorage.getItem(KEY) || 'null') } catch (e) { S = null }
S = Object.assign({ lvl: 0, pts: 0, hints: 3, found: {}, streak: 0, lastDay: '', badges: {}, days: {}, best: 0, cat: 'main', sound: true, big: false }, S || {});
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch (e) { } }
function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) }

/* ---------- معاني الكلمات ---------- */
var MEAN = {};
for (var ck in WORDBANK) WORDBANK[ck].words.forEach(function (x) { MEAN[x[0]] = x[1] });

/* ---------- شارات ---------- */
var BADGES = [
  { id: 'first', ic: '🎯', t: 'أول كلمة', d: 'لاقيت أول كلمة', chk: function (s) { return s.wordsFound >= 1 } },
  { id: 'lvl3', ic: '🚀', t: '٣ مراحل', d: 'خلّصت ٣ مراحل', chk: function (s) { return (s.levelsDone || 0) >= 3 } },
  { id: 'lvl10', ic: '🏅', t: '١٠ مراحل', d: 'خلّصت ١٠ مراحل', chk: function (s) { return (s.levelsDone || 0) >= 10 } },
  { id: 'streak3', ic: '🔥', t: 'مداوم ٣ أيام', d: 'لعبت ٣ أيام ورا بعض', chk: function (s) { return (s.streak || 0) >= 3 } },
  { id: 'streak7', ic: '⚡', t: 'أسبوع كامل', d: 'لعبت ٧ أيام ورا بعض', chk: function (s) { return (s.streak || 0) >= 7 } },
  { id: 'minute', ic: '⏱️', t: 'دقيقة ذهب', d: 'جبت ٨ كلمات في تحدي الدقيقة', chk: function (s) { return (s.best || 0) >= 8 } },
  { id: 'cats', ic: '📚', t: 'موسوعي', d: 'لعبت في ٥ تصنيفات', chk: function (s) { return Object.keys(s.catsPlayed || {}).length >= 5 } },
  { id: 'friend', ic: '🤝', t: 'تحدي صاحب', d: 'لعبت تحدي صديق بكود', chk: function (s) { return (s.friends || 0) >= 1 } }
];
function checkBadges() {
  var got = [];
  BADGES.forEach(function (b) { if (!S.badges[b.id] && b.chk(S)) { S.badges[b.id] = today(); got.push(b) } });
  if (got.length) save();
  return got;
}

/* ---------- صوت ---------- */
function beep(ok) {
  if (!S.sound) return;
  try {
    var AC = window.AudioContext || window.webkitAudioContext, ctx = beep._c || (beep._c = new AC());
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = ok ? 720 : 240;
    g.gain.setValueAtTime(.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(.2, ctx.currentTime + .03);
    g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .25);
    o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + .27);
  } catch (e) { }
}
function toast(m) { var t = el('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show') }, 1700) }

/* ---------- الصفحات ---------- */
function show(id) {
  ['home', 'game', 'stats', 'badges', 'settings', 'result', 'room', 'text'].forEach(function (k) { var n = el('scr-' + k); if (n) n.hidden = (k !== id) });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function home() {
  show('home');
  var lv = S.lvl + 1, tot = 0; for (var k in WORDBANK) tot += WORDBANK[k].words.length;
  el('homePts').textContent = S.pts;
  el('homeStreak').textContent = S.streak || 0;
  el('homeLvl').textContent = lv;
  el('catGrid').innerHTML = Object.keys(WORDBANK).map(function (k) {
    return '<button class="catcard" data-c="' + k + '"><span>' + WORDBANK[k].icon + '</span><b>' + WORDBANK[k].ar + '</b><small>' + WORDBANK[k].words.length + ' كلمة</small></button>';
  }).join('');
  document.querySelectorAll('.catcard').forEach(function (b) { b.onclick = function () { startCat(b.dataset.c) } });
  el('homeHint').textContent = 'المساعدات: ' + S.hints + ' · مراحلك: ' + (S.levelsDone || 0) + ' · كلماتك: ' + (S.wordsFound || 0);
}
function startCat(cat) {
  S.cat = cat; save();
  S.catsPlayed = S.catsPlayed || {}; S.catsPlayed[cat] = (S.catsPlayed[cat] || 0) + 1;
  playLevel(S.lvl);
}
/* ---------- اللعب ---------- */
var LVL = null, sel = [], selCells = [], TIMER = null, tleft = 0, totalTime = 0, mode = 'normal', foundCount = 0, MULT = 1;
function buildFor(cat, n, seedOverride, sizeOverride) {
  var src = WORDBANK[cat] || WORDBANK.deen;
  var size = sizeOverride || Math.min(14, 6 + Math.floor((n) / 2));
  var count = Math.min(12, 4 + Math.floor((n) / 2));
  var pool = GEN.shuffle(src.words.map(function (x) { return x[0] }), GEN.rng((seedOverride || 0) + n * 977 + src.words.length * 31)).slice(0, count);
  return GEN.makeLevel(pool, size, (seedOverride || 0) + n * 977 + src.words.length * 31);
}
function playLevel(n, opts) {
  opts = opts || {};
  mode = opts.mode || 'normal';
  var cat = S.cat in WORDBANK ? S.cat : 'deen';
  LVL = buildFor(cat, n, opts.seed || 0, opts.size || 0);
  if (!LVL.words.length) { toast('مش قادر أولّد مرحلة — جرّب تصنيف تاني'); return }
  S.found = {};
  totalTime = opts.time || (40 + LVL.size * 12);
  tleft = totalTime;
  foundCount = 0;
  MULT = (opts.mult || 1);
  show('game');
  ['hintBtn', 'revealBtn'].forEach(function (id) { var b = el(id); if (b) b.hidden = (opts.helps === false) });
  document.body.classList.toggle('big', !!opts.big);
  el('gCat').textContent = (WORDBANK[cat] ? WORDBANK[cat].icon + ' ' + WORDBANK[cat].ar : '');
  el('gLvl').textContent = mode === 'friend' ? 'تحدي صديق' : mode === 'minute' ? 'تحدي الدقيقة' : mode === 'room' ? ('غرفة ' + (ROOM.code || '')) : mode === 'strict' ? 'صارم ×٢' : mode === 'expert' ? '١٥×١٥' : 'مرحلة ' + (n + 1);
  el('gPts').textContent = S.pts;
  el('gHints').textContent = S.hints;
  renderBoard();
  startTimer();
}
function renderBoard() {
  var wb = el('wordbar');
  wb.innerHTML = LVL.words.map(function (w, i) {
    var got = !!S.found[w.w];
    return '<button class="wchip' + (got ? ' found' : '') + '" data-w="' + esc(w.w) + '">' + esc(w.w) + '<small>' + w.w.length + '</small></button>';
  }).join('');
  wb.querySelectorAll('.wchip').forEach(function (b) {
    b.onclick = function () { var w = b.dataset.w; toast(w + ': ' + (MEAN[w] || 'كلمة من التصنيف')); };
  });
  var board = el('board');
  board.style.gridTemplateColumns = 'repeat(' + LVL.size + ', minmax(0,1fr))';
  board.className = 'board s' + LVL.size;
  board.innerHTML = '';
  for (var r = 0; r < LVL.size; r++) {
    for (var c = 0; c < LVL.size; c++) {
      var d = document.createElement('div');
      d.className = 'cell'; d.dataset.r = r; d.dataset.c = c; d.textContent = LVL.grid[r][c];
      d.onclick = (function (rr, cc) { return function () { tap(rr, cc) } })(r, c);
      board.appendChild(d);
    }
  }
  paintFound();
  sel = []; selCells = [];
  el('built').textContent = '';
}
function paintFound() {
  LVL.words.forEach(function (w) {
    if (!S.found[w.w]) return;
    w.cells.forEach(function (rc) {
      var n = document.querySelector('.cell[data-r="' + rc[0] + '"][data-c="' + rc[1] + '"]');
      if (n) n.classList.add('found');
    });
  });
}
function cellAt(r, c) { return document.querySelector('.cell[data-r="' + r + '"][data-c="' + c + '"]') }
function tap(r, c) {
  var i = selCells.findIndex(function (x) { return x[0] === r && x[1] === c });
  if (i > -1) { selCells.splice(i); sel.splice(i) }
  else { if (sel.length >= 14) return; selCells.push([r, c]); sel.push(LVL.grid[r][c]) }
  document.querySelectorAll('.cell.sel').forEach(function (n) { n.classList.remove('sel') });
  selCells.forEach(function (rc) { var n = cellAt(rc[0], rc[1]); if (n) n.classList.add('sel') });
  el('built').textContent = sel.join('');
  check();
}
function check() {
  if (sel.length < 2) return;
  var word = sel.join(''), rev = sel.slice().reverse().join('');
  var hit = LVL.words.filter(function (w) { return !S.found[w.w] && (w.w === word || w.w === rev) })[0];
  if (!hit) return;
  S.found[hit.w] = 1; S.pts += 10 * MULT; S.wordsFound = (S.wordsFound || 0) + 1; foundCount++;
  beep(true);
  el('msg').textContent = hit.w + ' +' + (10 * MULT) + ' · ' + (MEAN[hit.w] || '');
  save();
  el('gPts').textContent = S.pts;
  renderBoard();
  var left = LVL.words.filter(function (w) { return !S.found[w.w] });
  if (!left.length) finish(true);
}
function startTimer() {
  clearInterval(TIMER);
  el('timer').textContent = fmt(tleft);
  el('timer').classList.remove('low');
  TIMER = setInterval(function () {
    tleft--;
    el('timer').textContent = fmt(tleft);
    if (tleft <= 10) el('timer').classList.add('low');
    if (tleft <= 0) { clearInterval(TIMER); finish(false) }
  }, 1000);
}
function fmt(s) { s = Math.max(0, s); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') }
function finish(won) {
  clearInterval(TIMER);
  var found = LVL.words.filter(function (w) { return S.found[w.w] }).length;
  var stars = found === LVL.words.length ? 3 : found >= Math.ceil(LVL.words.length * .7) ? 2 : found >= Math.ceil(LVL.words.length * .4) ? 1 : 0;
  var res = { won: won, found: found, total: LVL.words.length, stars: stars, pts: S.pts, secs: totalTime - Math.max(0, tleft) };
  if (mode === 'minute') { S.best = Math.max(S.best || 0, found); }
  else if (won) { S.levelsDone = (S.levelsDone || 0) + 1; S.lvl = Math.max(S.lvl || 0, S.lvl + 1); }
  var d = today();
  if (S.lastDay !== d) {
    var y = new Date(); y.setDate(y.getDate() - 1);
    var ystr = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
    S.streak = (S.lastDay === ystr) ? (S.streak || 0) + 1 : 1;
    S.lastDay = d;
  }
  save();
  if (mode === 'room' && ROOM.code) { Net.roomAnswer(ROOM.code, found, 1).catch(function () { }); setTimeout(roomStandings, 1200); }
  else if (Net.tok()) { Net.score({ mode: mode, cat: S.cat, points: S.pts, found: found, total: LVL.words.length }).catch(function () { }); }
  var gained = checkBadges();
  showResult(res, gained);
}

/* ---------- شاشة النتيجة ---------- */
function resultCard(res) {
  var W = 1080, H = 1080, c = document.createElement('canvas'); c.width = W; c.height = H;
  var x = c.getContext('2d');
  var g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#1f2937'); g.addColorStop(.55, '#111827'); g.addColorStop(1, '#0b1220');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#facc15'; x.font = 'bold 66px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('تحدي الحروف', W / 2, 130);
  x.fillStyle = '#fff'; x.font = 'bold 190px system-ui,sans-serif'; x.fillText(String(res.found), W / 2, 400);
  x.fillStyle = '#facc15'; x.font = '48px system-ui,sans-serif'; x.fillText('كلمة من ' + res.total, W / 2, 510);
  x.fillStyle = '#e5e7eb'; x.font = 'bold 60px system-ui,sans-serif';
  x.fillText('★'.repeat(res.stars) + '☆'.repeat(3 - res.stars), W / 2, 620);
  x.fillStyle = '#9ca3af'; x.font = '40px system-ui,sans-serif';
  x.fillText('النقاط: ' + res.pts + ' · الوقت: ' + res.secs + ' ثانية', W / 2, 710);
  x.fillStyle = '#6ee7b7'; x.font = 'bold 44px system-ui,sans-serif';
  x.fillText((S.cat && WORDBANK[S.cat] ? WORDBANK[S.cat].icon + ' ' + WORDBANK[S.cat].ar : ''), W / 2, 800);
  x.fillStyle = '#ffffffaa'; x.font = '34px system-ui,sans-serif';
  x.fillText('kalima.itqan-ifrs.com', W / 2, 900);
  x.fillStyle = '#ffffff66'; x.font = '30px system-ui,sans-serif';
  x.fillText('تقدر تلاقي أكتر؟', W / 2, 960);
  return c;
}
function shareResult(res) {
  try {
    resultCard(res).toBlob(function (b) {
      if (!b) { toast('مش قادر أعمل الصورة'); return }
      var f = new File([b], 'kalima.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        navigator.share({ files: [f], text: 'لاقيت ' + res.found + ' كلمة في تحدي الحروف — تقدر تغلبني؟', url: 'https://kalima.itqan-ifrs.com/' }).catch(function () { });
      } else {
        var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'kalima.png'; a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href) }, 3000);
        toast('نزلت الصورة');
      }
    }, 'image/png');
  } catch (e) { toast('مش قادر أعمل الصورة') }
}
function showResult(res, gained) {
  show('result');
  el('resIcon').textContent = res.won ? '🎉' : '⏰';
  el('resTitle').textContent = res.won ? 'خلّصت المرحلة!' : (mode === 'minute' ? 'خلص الوقت' : 'الوقت خلص — حاول تاني');
  el('resStars').textContent = '★'.repeat(res.stars) + '☆'.repeat(3 - res.stars);
  el('resSub').textContent = 'لاقيت ' + res.found + ' من ' + res.total + ' كلمة · ' + res.pts + ' نقطة';
  el('resBadges').innerHTML = (gained || []).map(function (b) { return '<span>' + b.ic + ' ' + b.t + '</span>' }).join('');
  el('resShare').onclick = function () { shareResult(res) };
  el('resAgain').onclick = function () { playLevel(S.lvl) };
  el('resHome').onclick = home;
  el('resNext').hidden = !(res.won && mode === 'normal');
  el('resNext').onclick = function () { playLevel(S.lvl) };
}
/* ---------- تحدي الدقيقة ---------- */
function minuteChallenge(secs) {
  var cat = S.cat in WORDBANK ? S.cat : 'deen';
  playLevel(6, { mode: 'minute', time: secs || 60 });
}
/* ---------- تحدي صديق بكود ---------- */
function friendChallenge(code) {
  var c = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length < 4) { toast('الكود لازم ٤ حروف على الأقل'); return }
  S.friends = (S.friends || 0) + 1; save(); checkBadges();
  playLevel(5, { mode: 'friend', seed: hash(c), time: 180 });
  el('gLvl').textContent = 'تحدي صديق: ' + c;
}
/* ---------- الإحصائيات ---------- */
function statsScreen() {
  show('stats');
  var acc = S.wordsFound ? Math.round((S.wordsFound / Math.max(1, S.wordsFound + (S.misses || 0))) * 100) : 0;
  el('stPts').textContent = S.pts;
  el('stWords').textContent = S.wordsFound || 0;
  el('stLvls').textContent = S.levelsDone || 0;
  el('stStreak').textContent = S.streak || 0;
  el('stBest').textContent = S.best || 0;
  el('stAcc').textContent = acc + '%';
  el('stCats').innerHTML = Object.keys(WORDBANK).map(function (k) {
    var n = (S.catsPlayed && S.catsPlayed[k]) || 0;
    return '<li><span>' + WORDBANK[k].icon + ' ' + WORDBANK[k].ar + '</span><i>' + n + ' جولة</i></li>';
  }).join('');
}
/* ---------- الشارات ---------- */
function badgesScreen() {
  show('badges');
  el('bgList').innerHTML = BADGES.map(function (b) {
    var got = !!S.badges[b.id];
    return '<div class="bgcard' + (got ? ' got' : '') + '"><span>' + b.ic + '</span><b>' + b.t + '</b><small>' + b.d + '</small>' + (got ? '<i>' + S.badges[b.id] + '</i>' : '') + '</div>';
  }).join('');
}
/* ---------- الإعدادات ---------- */
function settingsScreen() {
  show('settings');
  el('setSound').textContent = S.sound ? '🔊 شغال' : '🔇 مقفول';
  el('setBig').textContent = S.big ? '🔠 خط كبير' : '🔡 خط عادي';
  el('setSound').onclick = function () { S.sound = !S.sound; save(); settingsScreen() };
  el('setBig').onclick = function () { S.big = !S.big; save(); document.body.classList.toggle('big', S.big); settingsScreen() };
  el('setReset').onclick = function () {
    if (!confirm('هتمسح النقاط والمراحل والشارات. متأكد؟')) return;
    S.pts = 0; S.lvl = 0; S.found = {}; S.badges = {}; S.levelsDone = 0; S.wordsFound = 0; S.streak = 0; S.best = 0; S.catsPlayed = {};
    save(); home();
  };
}




/* ---------- إملاء / سلسلة / بطولة أسبوعية ---------- */
function arVoice() {
  try {
    var vs = window.speechSynthesis ? speechSynthesis.getVoices() : [];
    return vs.filter(function (v) { return /^ar/i.test(v.lang) })[0] || null;
  } catch (e) { return null }
}
function say(txt) {
  try {
    var v = arVoice();
    var u = new SpeechSynthesisUtterance(txt);
    u.lang = 'ar-SA'; if (v) u.voice = v; u.rate = .85;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
    return true;
  } catch (e) { return false }
}
function startDictation() {
  var ws = pickWords(8), i = 0, pts = 0, ok = 0;
  var hasVoice = !!arVoice();
  function step() {
    if (i >= ws.length) return done();
    var it = ws[i];
    show('text');
    el('scr-text').innerHTML = '<div class="gamebar"><button class="back" id="dcBack">→</button><span class="pill">إملاء</span><span class="pill gold" id="dcPts">' + pts + '</span><span class="pill" id="dcCount">' + (i + 1) + '/' + ws.length + '</span></div>' +
      '<div class="card"><p class="msg">' + (hasVoice ? 'اسمع الكلمة واكتبها' : 'جهازك مش فيه صوت عربي — بنعرض المعنى بدل الصوت') + '</p>' +
      '<button class="btn ghost" id="dcPlay">🔊 اسمع تاني</button>' +
      (hasVoice ? '' : '<p class="msg" style="color:#9ca3af">' + esc(it[1]) + '</p>') +
      '<input id="dcInput" class="inp" placeholder="اكتب اللي سمعته" style="width:100%;margin:10px 0">' +
      '<button class="btn" id="dcOk">تأكيد</button><p class="msg" id="dcMsg"></p></div>';
    el('dcBack').onclick = home;
    el('dcPlay').onclick = function () { if (hasVoice) say(it[0]); else toast(it[1]) };
    if (hasVoice) say(it[0]);
    function submit() {
      var v = el('dcInput').value; if (!v.trim()) return;
      if (normAr(v) === normAr(it[0])) { pts += 10; ok++; el('dcMsg').textContent = '✅ صح: ' + it[0]; beep(true) }
      else { el('dcMsg').textContent = '❌ الصح: ' + it[0]; beep(false) }
      el('dcPts').textContent = pts;
      el('dcInput').disabled = true; el('dcOk').textContent = 'التالي ▶';
      el('dcOk').onclick = function () { i++; step() };
      el('dcInput').onkeydown = null;
    }
    el('dcOk').onclick = submit;
    el('dcInput').onkeydown = function (e) { if (e.key === 'Enter') submit() };
  }
  function done() {
    S.pts += pts; S.wordsFound = (S.wordsFound || 0) + ok; save();
    showResult({ won: ok >= 5, found: ok, total: ws.length, stars: ok >= ws.length ? 3 : ok >= 6 ? 2 : ok >= 4 ? 1 : 0, pts: S.pts, secs: 0 }, checkBadges());
  }
  step();
}
function startChain() {
  var all = [];
  Object.keys(WORDBANK).forEach(function (k) { WORDBANK[k].words.forEach(function (x) { all.push(x[0]) }) });
  function firstL(w) { return w.slice(0, 1).replace(/[أإآا]/, 'ا').replace(/[ةه]/, 'ه').replace(/[ىي]/, 'ي') }
  function lastL(w) { return firstL(w.slice(-1)) }
  function hasStart(c) { return all.some(function (w) { return firstL(w) === c }) }
  var pool = GEN.shuffle(all, GEN.rng(Date.now())).filter(function (w) { return hasStart(lastL(w)) });
  if (!pool.length) { toast('مش قادر أبدأ السلسلة'); return }
  var cur = pool[0], used = {}, pts = 0, count = 0, LIMIT = 8;
  function step() {
    if (count >= LIMIT) return finish();
    var need = lastL(cur);
    if (!hasStart(need)) return finish();
    show('text');
    el('scr-text').innerHTML = '<div class="gamebar"><button class="back" id="chBack">→</button><span class="pill">تحدي السلسلة</span><span class="pill gold" id="chPts">' + pts + '</span><span class="pill">' + count + '/' + LIMIT + '</span></div>' +
      '<div class="card"><p class="msg">اكتب كلمة تبدأ بحرف <b style="font-size:22px">' + esc(need) + '</b><br><small style="opacity:.7">آخر حرف في «' + esc(cur) + '»</small></p>' +
      '<input id="chInput" class="inp" placeholder="كلمتك" style="width:100%;margin:10px 0">' +
      '<button class="btn" id="chOk">تأكيد</button><p class="msg" id="chMsg"></p></div>';
    el('chBack').onclick = home;
    function submit() {
      var v = (el('chInput').value || '').trim();
      if (!v) return;
      if (all.indexOf(v) === -1) { el('chMsg').textContent = '❌ الكلمة مش في قاموس اللعبة'; beep(false); return }
      if (firstL(v) !== need) { el('chMsg').textContent = '❌ لازم تبدأ بـ«' + need + '»'; beep(false); return }
      if (used[v]) { el('chMsg').textContent = '❌ استخدمت الكلمة دي قبل كده'; beep(false); return }
      used[v] = 1; cur = v; pts += 10; count++; beep(true);
      el('chMsg').textContent = '✅ ' + v + ' +10';
      setTimeout(step, 450);
    }
    el('chOk').onclick = submit;
    el('chInput').onkeydown = function (e) { if (e.key === 'Enter') submit() };
  }
  function finish() {
    S.pts += pts; save();
    showResult({ won: count >= 5, found: count, total: LIMIT, stars: count >= 8 ? 3 : count >= 6 ? 2 : count >= 4 ? 1 : 0, pts: S.pts, secs: 0 }, checkBadges());
  }
  step();
}
function weeklyBoard() {
  show('text');
  el('scr-text').innerHTML = '<div class="gamebar"><button class="back" id="wbBack">→</button><span class="pill">بطولة الأسبوع</span></div><div id="wbList"><p class="msg">بيحمّل…</p></div>';
  el('wbBack').onclick = home;
  Net.top().then(function (r) {
    if (!r || !r.ok) { el('wbList').innerHTML = '<div class="card"><p class="msg">مش قادر أجيب الترتيب دلوقتي.</p></div>'; return }
    var list = r.list || [];
    el('wbList').innerHTML = '<div class="card"><h3>ترتيب الأسبوع</h3>' +
      (list.length ? '<ul class="plain">' + list.map(function (x, i) { return '<li><span>' + (i + 1) + '. ' + esc(x.name) + '</span><i>' + x.points + '</i></li>' }).join('') + '</ul>' : '<p class="msg">لسه مفيش نتايج الأسبوع ده — كن أول واحد.</p>') +
      '</div>';
  }).catch(function () { el('wbList').innerHTML = '<div class="card"><p class="msg">مفيش نت</p></div>' });
}

/* ---------- أوضاع إضافية ---------- */
function mixedLevel() {
  var keys = Object.keys(WORDBANK);
  S.cat = keys[Math.floor(Math.random() * keys.length)];
  save();
  playLevel(S.lvl, { mode: 'mixed', time: 180 });
}
function strictChallenge() {
  playLevel(S.lvl, { mode: 'strict', mult: 2, helps: false, time: 150 });
}
function expertLevel() {
  playLevel(9, { mode: 'expert', size: 15, time: 300 });
}
function kidsLevel() {
  var cat = S.cat in WORDBANK ? S.cat : 'animals';
  var easy = WORDBANK[cat].words.filter(function (x) { return x[0].length <= 5 });
  var pool = GEN.shuffle(easy.length >= 5 ? easy : WORDBANK[cat].words, GEN.rng(Date.now())).slice(0, 5).map(function (x) { return x[0] });
  LVL = GEN.makeLevel(pool, 7, Date.now());
  mode = 'kids'; MULT = 1; S.found = {};
  show('game');
  ['hintBtn', 'revealBtn'].forEach(function (id) { var b = el(id); if (b) b.hidden = false });
  document.body.classList.add('big');
  el('gCat').textContent = '🧒 وضع الأطفال';
  el('gLvl').textContent = 'كلمات سهلة';
  el('gPts').textContent = S.pts;
  el('gHints').textContent = S.hints;
  renderBoard();
  tleft = 240; totalTime = 240; startTimer();
}
function dailyWord() {
  var all = [];
  Object.keys(WORDBANK).forEach(function (k) { WORDBANK[k].words.forEach(function (x) { all.push({ w: x[0], m: x[1], cat: k }) }) });
  var d = new Date();
  var idx = Math.floor(hash(d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()) % all.length);
  var pick = all[idx];
  show('text');
  el('scr-text').innerHTML = '<div class="gamebar"><button class="back" id="dwBack">→</button><span class="pill">كلمة اليوم</span></div>' +
    '<div class="card"><h3 style="font-size:26px;text-align:center">' + esc(pick.w) + '</h3>' +
    '<p class="msg">' + esc(pick.m) + '</p>' +
    '<p class="msg" style="color:#9ca3af">' + WORDBANK[pick.cat].icon + ' ' + WORDBANK[pick.cat].ar + ' · ' + d.getDate() + '/' + (d.getMonth() + 1) + '</p>' +
    '<button class="btn" id="dwPlay">العب ١٠ كلمات من نفس التصنيف</button></div>';
  el('dwBack').onclick = home;
  el('dwPlay').onclick = function () { S.cat = pick.cat; save(); playLevel(S.lvl); };
}

/* ---------- أوضاع كتابة: من المعنى / حروف ناقصة ---------- */
function normAr(t){ return String(t||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[\u064B-\u0652]/g,'').replace(/\s+/g,' ').trim() }
function textQuiz(o) {
  var items = o.items, i = 0, pts = 0, ok = 0, tq = null;
  function head() {
    return '<div class="gamebar"><button class="back" id="tqBack">→</button><span class="pill">' + esc(o.title) + '</span><span class="pill gold" id="tqPts">' + pts + '</span><span class="pill" id="tqCount">' + (i + 1) + '/' + items.length + '</span></div>';
  }
  function step() {
    if (i >= items.length) return done();
    var it = items[i];
    show('text');
    el('scr-text').innerHTML = head() +
      '<div class="card"><div class="q" style="font-size:20px">' + esc(it.prompt) + '</div>' +
      (it.hint ? '<p class="msg" style="color:#9ca3af">' + esc(it.hint) + '</p>' : '') +
      '<input id="tqInput" class="inp" autocomplete="off" autocorrect="off" placeholder="اكتب الكلمة" style="width:100%;margin:10px 0">' +
      '<button class="btn" id="tqOk">تأكيد</button><p class="msg" id="tqMsg"></p></div>';
    el('tqBack').onclick = function () { home() };
    var inp = el('tqInput'); try { inp.focus() } catch (e) { }
    function submit() {
      var v = inp.value;
      if (!v.trim()) return;
      var good = normAr(v) === normAr(it.answer);
      if (good) { pts += 10; ok++; el('tqMsg').textContent = '✅ صح: ' + it.answer; beep(true) }
      else { el('tqMsg').textContent = '❌ الصح: ' + it.answer; beep(false) }
      el('tqPts').textContent = pts;
      inp.disabled = true; el('tqOk').textContent = 'التالي ▶';
      el('tqOk').onclick = function () { i++; step() };
      inp.onkeydown = null;
    }
    el('tqOk').onclick = submit;
    inp.onkeydown = function (e) { if (e.key === 'Enter') submit() };
  }
  function done() {
    S.pts += pts; S.wordsFound = (S.wordsFound || 0) + ok; save();
    var gained = checkBadges();
    var res = { won: ok >= Math.ceil(items.length * .6), found: ok, total: items.length, stars: ok >= items.length ? 3 : ok >= items.length * .7 ? 2 : ok >= items.length * .4 ? 1 : 0, pts: S.pts, secs: 0 };
    showResult(res, gained);
  }
  step();
}
function pickWords(n) {
  var cat = S.cat in WORDBANK ? S.cat : 'deen';
  return GEN.shuffle(WORDBANK[cat].words, GEN.rng(Date.now())).slice(0, n);
}
function startReverse() {
  var ws = pickWords(10);
  textQuiz({ title: 'اكتب الكلمة من معناها', items: ws.map(function (x) { return { prompt: x[1], answer: x[0], hint: x[0].length + ' حروف' } }) });
}
function startMissing() {
  var ws = pickWords(10);
  textQuiz({
    title: 'حروف ناقصة', items: ws.map(function (x) {
      var w = x[0], out = '';
      for (var k = 0; k < w.length; k++) out += (k % 2 === 0 ? w[k] : 'ـ');
      return { prompt: out, answer: w, hint: x[1] };
    })
  });
}

/* ---------- غرفة المجموعة (٣–٨ لاعبين) ---------- */
var ROOM = { code: '', host: false, poll: null, last: '', started: false };
function roomScreen() {
  show('room');
  el('roomName').textContent = localStorage.getItem('kalima_name') || '';
  el('roomLobby').hidden = true;
  var entry = el('roomEntry'); entry.hidden = false;
  if (!Net.tok()) {
    entry.innerHTML = '<div class="card"><h3>اسمك في الغرفة</h3>' +
      '<p class="msg">الاسم بيظهر لأعضاء الغرفة بس. مفيش إيميل ولا رقم.</p>' +
      '<input id="roomNameInput" class="inp" maxlength="20" placeholder="اكتب اسمك">' +
      '<button class="btn" id="btnRoomReg">تسجيل ودخول</button></div>';
    el('btnRoomReg').onclick = function () {
      var n = (el('roomNameInput').value || '').trim();
      if (n.length < 2) return toast('اكتب اسم حرفين على الأقل');
      Net.register(n).then(function (r) {
        if (r && r.ok) { localStorage.setItem('kalima_name', r.name || n); toast('تم ✓'); roomScreen() }
        else toast('مش قادر أسجل — جرّب تاني');
      }).catch(function () { toast('مفيش نت') });
    };
    return;
  }
  entry.innerHTML = '<div class="card"><h3>اعمل غرفة</h3>' +
    '<p class="msg">٣ لـ٨ لاعبين على نفس الشبكة، والترتيب بيتحدّث لحظيًا.</p>' +
    '<button class="btn" id="btnRoomCreate">إنشاء غرفة 🎮</button>' +
    '<div class="joinrow"><input id="roomCodeInput" class="inp" maxlength="6" placeholder="كود الغرفة" dir="ltr"><button class="btn ghost" id="btnRoomJoin">دخول</button></div></div>';
  el('btnRoomCreate').onclick = roomCreate;
  el('btnRoomJoin').onclick = roomJoin;
}
function roomRegister() {
  var n = prompt('اكتب اسمك في الغرفة (مرة واحدة)');
  if (!n) return;
  Net.register(n).then(function (r) {
    if (r && r.ok) { localStorage.setItem('kalima_name', r.name || n); roomScreen(); }
    else toast('مش قادر أسجل — جرّب تاني');
  }).catch(function () { toast('مفيش نت') });
}
function roomCreate() {
  var cat = S.cat in WORDBANK ? S.cat : 'deen';
  Net.roomCreate({ cat: cat, n: 8, ids: [] }).then(function (r) {
    if (!r || !r.ok) return toast('مش قادر أعمل غرفة');
    roomLobby(r.code, true);
  }).catch(function () { toast('مفيش نت') });
}
function roomJoin() {
  var c = (el('roomCodeInput').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length < 4) return toast('اكتب كود الغرفة صح');
  Net.roomJoin(c).then(function (r) {
    if (!r || !r.ok) return toast(r && r.error === 'room_full' ? 'الغرفة كاملة (٨ لاعبين)' : r && r.error === 'room_not_found' ? 'الغرفة مش موجودة' : 'مش قادر أدخل');
    roomLobby(c, false);
  }).catch(function () { toast('مفيش نت') });
}
function roomLobby(code, isHost) {
  ROOM.code = code; ROOM.host = isHost; ROOM.started = false; ROOM.last = '';
  clearInterval(ROOM.poll);
  el('roomEntry').hidden = true;
  el('roomLobby').hidden = false;
  el('roomCode').textContent = code;
  function render(room) {
    var mem = Object.keys(room.members || {}).map(function (k) { return room.members[k] });
    el('roomMembers').innerHTML = mem.map(function (m) {
      return '<li><span>' + esc(m.name) + '</span><i>' + (m.found || 0) + '</i></li>';
    }).join('');
    el('roomCount').textContent = mem.length + '/8';
    el('roomStartBtn').hidden = !isHost;
    el('roomWait').hidden = isHost;
    if (room.started && !ROOM.started) {
      ROOM.started = true;
      clearInterval(ROOM.poll);
      var seed = hash(code);
      S.cat = room.cat in WORDBANK ? room.cat : 'deen';
      playLevel(5, { mode: 'room', seed: seed, time: 180 });
    }
  }
  function tick() {
    Net.roomState(code).then(function (r) {
      if (!r || !r.ok) return;
      var sig = JSON.stringify(r.room);
      if (sig !== ROOM.last) { ROOM.last = sig; render(r.room) }
    }).catch(function () { });
  }
  el('roomStartBtn').onclick = function () { Net.roomStart(code).catch(function () { }) };
  tick(); ROOM.poll = setInterval(tick, 3000);
}
function roomStandings() {
  if (!ROOM.code) return;
  Net.roomState(ROOM.code).then(function (r) {
    if (!r || !r.ok) return;
    var mem = Object.keys(r.room.members || {}).map(function (k) { return r.room.members[k] });
    mem.sort(function (a, b) { return (b.found || 0) - (a.found || 0) });
    el('roomStand').innerHTML = '<div class="card"><h3>ترتيب الغرفة</h3><ul class="plain">' +
      mem.map(function (m, i) { return '<li><span>' + (i + 1) + '. ' + esc(m.name) + '</span><i>' + (m.found || 0) + ' كلمة</i></li>' }).join('') +
      '</ul><button class="btn ghost" id="roomAgain">تحديث الترتيب</button></div>';
    var b = el('roomAgain'); if (b) b.onclick = roomStandings;
  }).catch(function () { });
}

/* ---------- الإقلاع ---------- */
function boot() {
  document.body.classList.toggle('big', !!S.big);
  el('btnMinute').onclick = function () { minuteChallenge(60) };
  var b3 = el('btnMinute3'); if (b3) b3.onclick = function () { minuteChallenge(180) };
  el('btnStats').onclick = statsScreen;
  el('btnBadges').onclick = badgesScreen;
  el('btnSettings').onclick = settingsScreen;
  var rb = el('btnRoom'); if (rb) rb.onclick = roomScreen;
  var brv = el('btnReverse'); if (brv) brv.onclick = startReverse;
  var bst = el('btnStrict'); if (bst) bst.onclick = strictChallenge;
  var bmx = el('btnMixed'); if (bmx) bmx.onclick = mixedLevel;
  var bex = el('btnExpert'); if (bex) bex.onclick = expertLevel;
  var bkd = el('btnKids'); if (bkd) bkd.onclick = kidsLevel;
  var bdw = el('btnDailyWord'); if (bdw) bdw.onclick = dailyWord;
  var bdc = el('btnDictation'); if (bdc) bdc.onclick = startDictation;
  var bch = el('btnChain'); if (bch) bch.onclick = startChain;
  var bwb = el('btnWeekly'); if (bwb) bwb.onclick = weeklyBoard;
  var bms = el('btnMissing'); if (bms) bms.onclick = startMissing;
  var rbk = el('back-room'); if (rbk) rbk.onclick = function () { clearInterval(ROOM.poll); home() };
  el('btnFriend').onclick = function () {
    var c = prompt('اكتب كود صاحبك (أو اعمله هو وابعتهولك)');
    if (c) friendChallenge(c);
  };
  el('btnShareCode').onclick = function () {
    var c = Math.random().toString(36).slice(2, 6).toUpperCase();
    var url = location.origin + location.pathname + '?c=' + c;
    if (navigator.share) navigator.share({ title: 'تحدي الحروف', text: 'العب نفس المرحلة معايا — الكود: ' + c, url: url }).catch(function () { });
    else { try { navigator.clipboard.writeText('العب معايا نفس المرحلة في تحدي الحروف: ' + url); toast('اتنسخ — ابعته لصاحبك') } catch (e) { toast(url) } }
  };
  ['stats', 'badges', 'settings'].forEach(function (k) {
    var b = el('back-' + k); if (b) b.onclick = home;
  });
  var gb = el('gameBack'); if (gb) gb.onclick = function () { clearInterval(TIMER); home() };
  el('clearBtn').onclick = function () { sel = []; selCells = []; el('built').textContent = ''; document.querySelectorAll('.cell.sel').forEach(function (n) { n.classList.remove('sel') }) };
  el('undoBtn').onclick = function () { if (!selCells.length) return; selCells.pop(); sel.pop(); document.querySelectorAll('.cell.sel').forEach(function (n) { n.classList.remove('sel') }); selCells.forEach(function (rc) { var n = cellAt(rc[0], rc[1]); if (n) n.classList.add('sel') }); el('built').textContent = sel.join('') };
  el('hintBtn').onclick = function () {
    if (S.hints <= 0) { toast('مفيش تلميحات — اكسب غيرها'); return }
    var left = LVL.words.filter(function (w) { return !S.found[w.w] });
    if (!left.length) return;
    var w = left[0];
    S.hints--; S.pts = Math.max(0, S.pts - 3); save();
    el('gHints').textContent = S.hints; el('gPts').textContent = S.pts;
    var rc = w.cells[0], n = cellAt(rc[0], rc[1]);
    if (n) { n.classList.add('hint'); setTimeout(function () { n.classList.remove('hint') }, 3200) }
    el('msg').textContent = 'الكلمة ' + w.w.length + ' حروف · ' + (MEAN[w.w] || '') + ' · بتبدأ من الخانة اللي بتنوّر';
  };
  el('revealBtn').onclick = function () {
    var left = LVL.words.filter(function (w) { return !S.found[w.w] });
    if (!left.length) return;
    if (S.pts < 15) { toast('محتاج ١٥ نقطة لكشف حرف'); return }
    var w = left[0];
    S.pts -= 15; save(); el('gPts').textContent = S.pts;
    var shown = w.cells.slice(0, Math.max(1, Math.ceil(w.w.length / 2)));
    shown.forEach(function (rc) { var n = cellAt(rc[0], rc[1]); if (n) { n.classList.add('hint'); n.textContent = LVL.grid[rc[0]][rc[1]] } });
    setTimeout(function () { document.querySelectorAll('.cell.hint').forEach(function (n) { n.classList.remove('hint') }) }, 2600);
    el('msg').textContent = 'كشفت ' + shown.length + ' حرف من الكلمة';
  };
  /* كود صديق من اللينك */
  var m = /[?&]c=([A-Za-z0-9]{4,10})/.exec(location.search);
  home();
  if (m) setTimeout(function () { friendChallenge(m[1]) }, 400);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () { });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
