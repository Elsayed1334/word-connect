/* kalima — طبقة الشبكة: باك-إند Apps Script مستقل (لا مفاتيح في الكود) */
'use strict';
var KALIMA_API = 'https://script.google.com/macros/s/AKfycbzBKZGoteNNiP48a8EKzoOTnkjp1t1L8PZrhotQgUh-TzXv14NMfAlBSidNosf7pY7V/exec';
var Net = (function () {
  var cache = {};
  function call(payload) {
    return fetch(KALIMA_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json() });
  }
  function pid() {
    var v = localStorage.getItem('kalima_pid');
    if (!v) { v = 'k' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); localStorage.setItem('kalima_pid', v) }
    return v;
  }
  function tok() { return localStorage.getItem('kalima_tok') || '' }
  function register(name) {
    return call({ action: 'register', pid: pid(), name: name }).then(function (r) { if (r && r.ok) localStorage.setItem('kalima_tok', r.token); return r });
  }
  function score(o) { if (!tok()) return Promise.resolve({ ok: false }); return call(Object.assign({ action: 'score', pid: pid(), token: tok() }, o)) }
  function top() {
    var k = 'top_' + new Date().toISOString().slice(0, 10);
    if (cache[k]) return Promise.resolve(cache[k]);
    return call({ action: 'top' }).then(function (r) { if (r && r.ok) cache[k] = r; return r });
  }
  function stats() { return call({ action: 'stats' }) }
  function roomCreate(o) { return call(Object.assign({ action: 'roomCreate', pid: pid(), token: tok() }, o)) }
  function roomJoin(code) { return call({ action: 'roomJoin', code: code, pid: pid(), token: tok() }) }
  function roomState(code) { return call({ action: 'roomState', code: code }) }
  function roomStart(code) { return call({ action: 'roomStart', code: code, pid: pid() }) }
  function roomAnswer(code, found, done) { return call({ action: 'roomAnswer', code: code, pid: pid(), found: found, done: done }) }
  return { call: call, pid: pid, tok: tok, register: register, score: score, top: top, stats: stats, roomCreate: roomCreate, roomJoin: roomJoin, roomState: roomState, roomStart: roomStart, roomAnswer: roomAnswer };
})();
