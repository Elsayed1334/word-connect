/**
 * تحدي الحروف (kalima) — backend مستقل تمامًا عن جاوب
 * Apps Script Web App + Google Sheet خاص بـkalima. لا مفاتيح في الكود.
 * Deploy: Web app · Execute as: Me · Who has access: Anyone
 */
var SH = 'data';
function book_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SS_ID');
  if (!id) {
    var ss = SpreadsheetApp.create('kalima-data');
    ss.getSheets()[0].setName(SH).appendRow(['key', 'json']);
    try { ss.setSpreadsheetTimeZone('Asia/Riyadh'); } catch (e) {}
    props.setProperty('SS_ID', ss.getId());
    id = ss.getId();
  }
  return SpreadsheetApp.openById(id);
}
function sheet_() { return book_().getSheetByName(SH); }
function readAll_() {
  var v = sheet_().getDataRange().getValues(), o = {};
  for (var i = 1; i < v.length; i++) if (v[i][0]) { try { o[String(v[i][0])] = JSON.parse(v[i][1]); } catch (e) {} }
  return o;
}
function put_(key, val) {
  var sh = sheet_(), v = sh.getDataRange().getValues(), row = 0;
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === key) { row = i + 1; break; }
  var json = JSON.stringify(val);
  if (row) sh.getRange(row, 2).setValue(json); else sh.appendRow([key, json]);
}
function tz_() { try { return book_().getSpreadsheetTimeZone() || 'Asia/Riyadh' } catch (e) { return 'Asia/Riyadh' } }
function today_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd') }
function weekStart_() { var d = new Date(); var day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day); return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd') }
function tok_() { var a = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = ''; for (var i = 0; i < 32; i++) s += a.charAt(Math.floor(Math.random() * a.length)); return s }
function code_() { var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = ''; for (var i = 0; i < 5; i++) s += a.charAt(Math.floor(Math.random() * a.length)); return s }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON) }
function auth_(db, pid, token) { var p = (db.players || {})[pid]; return p && p.token === token ? p : null }

function handle_(p) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var a = String(p.action || ''), db = readAll_();
    db.players = db.players || {}; db.scores = db.scores || []; db.words = db.words || [];

    if (a === 'register') {
      var pid = String(p.pid || '').slice(0, 40);
      if (!pid) return { ok: false, error: 'no_pid' };
      var pl = db.players[pid];
      if (!pl) { pl = db.players[pid] = { token: tok_(), name: String(p.name || 'لاعب').slice(0, 24), created: today_(), points: 0, streak: 0, lastDay: '' } }
      else if (p.name) pl.name = String(p.name).slice(0, 24);
      put_('players', db.players);
      return { ok: true, token: pl.token, name: pl.name, points: pl.points || 0, streak: pl.streak || 0 };
    }
    if (a === 'score') {
      var pl2 = auth_(db, String(p.pid), String(p.token));
      if (!pl2) return { ok: false, error: 'forbidden' };
      var pts = Math.max(0, Math.min(5000, Number(p.points) || 0));
      db.scores.push({ pid: String(p.pid), name: pl2.name, mode: String(p.mode || 'level').slice(0, 16), cat: String(p.cat || '').slice(0, 12), points: pts, found: Number(p.found) || 0, total: Number(p.total) || 0, day: today_(), ts: Date.now() });
      if (db.scores.length > 4000) db.scores = db.scores.slice(-3000);
      pl2.points = (pl2.points || 0) + pts;
      var t = today_();
      if (pl2.lastDay !== t) {
        var y = new Date(Date.now() - 86400000), ystr = Utilities.formatDate(y, tz_(), 'yyyy-MM-dd');
        pl2.streak = (pl2.lastDay === ystr) ? (pl2.streak || 0) + 1 : 1;
        pl2.lastDay = t;
      }
      put_('players', db.players); put_('scores', db.scores);
      return { ok: true, points: pl2.points, streak: pl2.streak };
    }
    if (a === 'top') {
      var from = weekStart_(), by = {};
      db.scores.forEach(function (s) { if (s.day >= from) by[s.pid] = (by[s.pid] || 0) + s.points });
      var arr = Object.keys(by).map(function (k) { return { name: (db.players[k] && db.players[k].name) || 'لاعب', points: by[k] } });
      arr.sort(function (x, y) { return y.points - x.points });
      return { ok: true, from: from, list: arr.slice(0, 20) };
    }
    /* ---------- غرفة مجموعة (٣–٨ لاعبين) ---------- */
    if (a === 'roomCreate') {
      var pl3 = auth_(db, String(p.pid), String(p.token));
      if (!pl3) return { ok: false, error: 'forbidden' };
      var c = code_();
      var room = { code: c, host: String(p.pid), cat: String(p.cat || 'deen').slice(0, 12), n: Math.min(20, Number(p.n) || 8), ids: p.ids || [], created: Date.now(), started: 0, members: {} };
      room.members[String(p.pid)] = { name: pl3.name, found: 0, done: 0, ts: Date.now() };
      put_('room:' + c, room);
      return { ok: true, code: c, room: room };
    }
    if (a === 'roomJoin') {
      var c2 = String(p.code || '').toUpperCase().trim(), r2 = db['room:' + c2];
      if (!r2) return { ok: false, error: 'room_not_found' };
      var pl4 = auth_(db, String(p.pid), String(p.token));
      if (!pl4) return { ok: false, error: 'forbidden' };
      var cnt = Object.keys(r2.members || {}).length;
      if (!r2.members[String(p.pid)] && cnt >= 8) return { ok: false, error: 'room_full' };
      r2.members[String(p.pid)] = r2.members[String(p.pid)] || { name: pl4.name, found: 0, done: 0, ts: Date.now() };
      put_('room:' + c2, r2);
      return { ok: true, room: r2 };
    }
    if (a === 'roomState') {
      var c3 = String(p.code || '').toUpperCase().trim(), r3 = db['room:' + c3];
      if (!r3) return { ok: false, error: 'room_not_found' };
      return { ok: true, room: r3, serverTime: Date.now() };
    }
    if (a === 'roomStart') {
      var c4 = String(p.code || '').toUpperCase().trim(), r4 = db['room:' + c4];
      if (!r4) return { ok: false, error: 'room_not_found' };
      if (String(p.pid) !== r4.host) return { ok: false, error: 'forbidden' };
      r4.started = Date.now();
      put_('room:' + c4, r4);
      return { ok: true, room: r4 };
    }
    if (a === 'roomAnswer') {
      var c5 = String(p.code || '').toUpperCase().trim(), r5 = db['room:' + c5];
      if (!r5) return { ok: false, error: 'room_not_found' };
      var m = r5.members[String(p.pid)];
      if (!m) return { ok: false, error: 'not_member' };
      m.found = Math.max(m.found || 0, Number(p.found) || 0);
      m.done = Number(p.done) || 0;
      m.ts = Date.now();
      put_('room:' + c5, r5);
      return { ok: true, room: r5 };
    }
    /* ---------- كلمات مضافة من لوحة التحكم ---------- */
    if (a === 'words') return { ok: true, custom: db.words };
    if (a === 'addWord') {
      var key = String(p.key || ''), real = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY') || '';
      if (!real || key !== real) return { ok: false, error: 'forbidden' };
      var w = p.w || {};
      if (!w.w || !w.m) return { ok: false, error: 'bad_word' };
      db.words.push({ id: 'w' + Date.now(), w: String(w.w).slice(0, 20), m: String(w.m).slice(0, 80), cat: String(w.cat || 'custom').slice(0, 12) });
      put_('words', db.words);
      return { ok: true, count: db.words.length };
    }
    if (a === 'stats') {
      var tot = db.scores.reduce(function (x, s) { return x + s.points }, 0);
      return { ok: true, players: Object.keys(db.players).length, games: db.scores.length, avg: db.scores.length ? Math.round(tot / db.scores.length) : 0, words: db.words.length };
    }
    return { ok: false, error: 'unknown_action' };
  } finally { try { lock.releaseLock() } catch (e) {} }
}
function doPost(e) {
  var p = {};
  try { p = JSON.parse(e.postData.contents) } catch (err) { p = e.parameter || {} }
  return json_(handle_(p));
}
function doGet(e) { var p = e.parameter || {}; if (!p.action) p.action = 'stats'; return json_(handle_(p)); }
