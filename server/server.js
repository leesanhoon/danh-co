// Máy chủ phòng chơi: tự kiểm luật, giữ nước đi, cho vào lại phòng bằng mã bí mật của từng người. node server/server.js --port 8108
'use strict';
const http = require('http'), crypto = require('crypto'), { WebSocketServer } = require('ws');
const XQ = require('../game/xiangqi.js'), CV = require('../game/chess.js'), CU = require('../game/up.js');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const PORT = +arg('port', 8108), HOST = arg('host', '127.0.0.1'), TTL = +arg('ttl', 30 * 60e3), MAX = 300;
const GAMES = { tuong: () => new XQ.Pos(), vua: () => new CV.Pos(), up: () => new CU.Pos() };
const rooms = new Map(), AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const code = () => { let c; do c = Array.from(crypto.randomBytes(5), b => AB[b % AB.length]).join(''); while (rooms.has(c)); return c; };
const clean = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || 'Khách';
const send = (ws, o) => ws && ws.readyState === 1 && ws.send(JSON.stringify(o));
function state(r) {
  for (const s of [1, -1]) { const p = r.p[s]; if (p) send(p.ws, { t: 'state', code: r.code, game: r.game, no: r.no, you: s, moves: r.deal ? CU.view(r.moves, s) : r.moves, deal: r.over && r.deal || undefined, names: { 1: r.p[1] && r.p[1].name, '-1': r.p[-1] && r.p[-1].name }, on: { 1: !!(r.p[1] && r.p[1].ws), '-1': !!(r.p[-1] && r.p[-1].ws) }, over: r.over, draw: r.draw, again: r.again }); }
}
function start(r) { r.pos = GAMES[r.game](); r.deal = r.game === 'up' ? CU.deal(() => crypto.randomInt(2 ** 32) / 2 ** 32) : null; // cờ úp: chỉ máy chủ biết quân úp là gì
  r.moves = []; r.over = null; r.draw = 0; r.again = 0; r.no++; }
function on(ws, m) {
  const r = ws.room, s = ws.side;
  if (m.t === 'create') {
    if (r) return; if (rooms.size >= MAX) return send(ws, { t: 'err', why: 'day' });
    const g = GAMES[m.game] ? m.game : 'tuong', n = { code: code(), game: g, p: {}, no: 0, at: Date.now() }; start(n); rooms.set(n.code, n);
    return seat(ws, n, m.side === -1 ? -1 : 1, m.name);
  }
  if (m.t === 'join') {
    if (r) return; const n = rooms.get(String(m.code || '').toUpperCase()); if (!n) return send(ws, { t: 'err', why: 'khongco' });
    for (const k of [1, -1]) if (n.p[k] && m.token && n.p[k].token === m.token) { const old = n.p[k].ws; n.p[k].ws = ws; ws.room = n; ws.side = k; if (old && old !== ws) { old.room = null; send(old, { t: 'err', why: 'noikhac' }); old.close(); } send(ws, { t: 'seat', code: n.code, token: m.token, side: k }); return state(n); }
    const free = !n.p[1] ? 1 : !n.p[-1] ? -1 : 0; if (!free) return send(ws, { t: 'err', why: 'dunguoi' });
    return seat(ws, n, free, m.name);
  }
  if (!r) return; r.at = Date.now();
  if (m.t === 'move') {
    if (r.over || !r.p[-s] || r.pos.side !== s || !Number.isInteger(m.m) || m.n !== r.moves.length || !r.pos.isLegal(m.m)) return state(r);
    const k = r.deal ? r.pos.fill(m.m, r.deal) : m.m; r.pos.make(k); r.moves.push(k); r.draw = 0; r.over = r.pos.result(); return state(r);
  }
  if (m.t === 'resign' && !r.over && r.p[-s]) { r.over = { win: -s, why: 'chiuthua' }; return state(r); }
  if (m.t === 'draw' && !r.over && r.p[-s]) { if (r.draw === -s) r.over = { win: 0, why: 'thoathuan' }; else r.draw = s; return state(r); }
  if (m.t === 'nodraw' && r.draw === -s) { r.draw = 0; return state(r); }
  if (m.t === 'again' && r.over) { if (r.again === -s) { const a = r.p[1], b = r.p[-1]; r.p = { 1: b, '-1': a }; for (const k of [1, -1]) if (r.p[k] && r.p[k].ws) r.p[k].ws.side = k; start(r); } else r.again = s; return state(r); }
  if (m.t === 'leave') { r.p[s] = null; ws.room = null; if (!r.over && r.p[-s] && r.moves.length) r.over = { win: -s, why: 'roiphong' }; if (!r.p[1] && !r.p[-1]) rooms.delete(r.code); else state(r); }
}
function seat(ws, r, side, name) { const token = crypto.randomBytes(12).toString('hex'); if (r.over || r.moves.length) start(r); r.p[side] = { ws, token, name: clean(name) }; ws.room = r; ws.side = side; r.at = Date.now(); send(ws, { t: 'seat', code: r.code, token, side }); state(r); }
const srv = http.createServer((q, s) => { s.writeHead(q.url === '/health' ? 200 : 404, { 'content-type': 'application/json' }); s.end(JSON.stringify({ ok: q.url === '/health', rooms: rooms.size })); });
const wss = new WebSocketServer({ server: srv, maxPayload: 1024 });
wss.on('connection', ws => {
  ws.alive = true; let n = 0, t = Date.now(); ws.on('pong', () => ws.alive = true); ws.on('error', () => { });
  ws.on('message', d => { if (Date.now() - t > 1000) { t = Date.now(); n = 0; } if (++n > 20) return ws.close(); let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return; if (m.t === 'ping') return send(ws, { t: 'pong' }); try { on(ws, m); } catch (e) { console.error(e); } });
  ws.on('close', () => { const r = ws.room; if (r && r.p[ws.side] && r.p[ws.side].ws === ws) { r.p[ws.side].ws = null; r.at = Date.now(); state(r); } });
});
setInterval(() => { for (const w of wss.clients) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } for (const [c, r] of rooms) if (!(r.p[1] && r.p[1].ws) && !(r.p[-1] && r.p[-1].ws) && Date.now() - r.at > TTL) rooms.delete(c); }, 25e3);
srv.listen(PORT, HOST, () => console.log('phòng chơi :' + srv.address().port));
