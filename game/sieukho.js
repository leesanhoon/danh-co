/* Mức "Siêu khó": nối ván cờ với bộ máy mạnh (Stockfish, KuihuaFish, AB-JChess) qua UCI. Chạy ở trình duyệt; phần đổi nước đi chạy được cả ở node */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./up.js')); else root.SK = make(root.CU); })(typeof self !== 'undefined' ? self : this, function (CU) {
  'use strict';
  const MS = { vua: 2000, tuong: 2500, up: 4000 };
  const sq = (s, vua) => vua ? 'abcdefgh'[s % 8] + (8 - (s >> 3)) : 'abcdefghi'[s % 9] + (9 - ((s / 9) | 0));
  const uci = (m, vua) => vua ? sq((m >> 6) & 63, 1) + sq(m & 63, 1) + ['', '', 'q', 'b', 'n', 'r'][m >> 12] : sq(((m % 8100) / 90) | 0) + sq(m % 90);
  const parse = (t, vua) => { const w = vua ? 8 : 9, un = x => ((vua ? 8 : 9) - +x[1]) * w + 'abcdefghi'.indexOf(x[0]); return un(t) * (vua ? 64 : 90) + un(t.slice(2, 4)) + (t[4] ? { q: 2, b: 3, n: 4, r: 5 }[t[4]] * 4096 : 0); };
  // Thế cờ úp theo đúng những gì bên `me` được biết: quân nào còn úp, trong túi còn những loại nào
  function fenUp(pos, me) {
    const L = '.KABNRCPX'; let o = ''; for (let r = 0; r < 10; r++) { let e = 0; if (r) o += '/'; for (let c = 0; c < 9; c++) { const p = pos.b[r * 9 + c]; if (!p) { e++; continue; } if (e) { o += e; e = 0; } const l = L[Math.abs(p)]; o += p > 0 ? l : l.toLowerCase(); } if (e) o += e; }
    const bag = { 1: [0, 0, 2, 2, 2, 2, 2, 5], '-1': [0, 0, 2, 2, 2, 2, 2, 5] }; let q = 0;
    for (let i = 0; i < pos.st.length; i += 4) { const m = Math.floor(pos.st[i] / 16), sd = i % 8 ? -1 : 1, x = pos.st[i + 1]; if (CU.flip(m)) bag[sd][CU.flip(m)]--; if (Math.abs(x) >= 8 && sd === me && CU.cap(m)) bag[-sd][CU.cap(m)]--; q = x ? 0 : q + 1; }
    const s = k => [5, 2, 6, 7, 4, 3].map(t => bag[k][t] ? (k > 0 ? L[t] : L[t].toLowerCase()) + bag[k][t] : '').join('');
    return `${o} ${pos.side > 0 ? 'w' : 'b'} ${s(1) + s(-1) || '-'} ${q} ${1 + (pos.st.length >> 3)}`;
  }
  // moves: các nước đã đi (cờ úp: chỉ phần máy được thấy)
  const position = (co, moves) => { if (co === 'up') { const p = new CU.Pos(); for (const m of moves) p.make(m); return 'position fen ' + fenUp(p, p.side); } return 'position startpos' + (moves.length ? ' moves ' + moves.map(m => uci(m, co === 'vua')).join(' ') : ''); };
  // Mở bộ máy. onProgress(0..1) khi đang tải. Trả về { think(moves) -> Promise<nước đi>, stop() }
  function mo(co, ver, onProgress) {
    const vua = co === 'vua', q = ver ? '?v=' + ver : ''; let W, hear = null, fail = null, dead = null, tail = Promise.resolve();
    const die = e => { dead = e instanceof Error ? e : new Error(String(e)); if (fail) fail(dead); };
    const ask = (cmds, re, ms) => new Promise((ok, no) => { if (dead) return no(dead); const t = setTimeout(() => { die('bộ máy không trả lời'); }, ms); fail = e => { clearTimeout(t); no(e); }; hear = l => { if (re.test(l)) { clearTimeout(t); hear = fail = null; ok(l); } }; for (const c of cmds) W.postMessage(c); });
    const boot = (async () => {
      let url = 'engine/uci.js?co=' + co + (ver ? '&v=' + ver : '');
      if (vua) { const r = await fetch('engine/stockfish.wasm' + q); if (!r.ok) throw new Error('HTTP ' + r.status); const rd = r.body.getReader(), a = []; let n = 0; for (;;) { const x = await rd.read(); if (x.done) break; a.push(x.value); n += x.value.length; onProgress(Math.min(1, n / 1845971)); } url = 'engine/stockfish.js' + q + '#' + encodeURIComponent(URL.createObjectURL(new Blob(a, { type: 'application/wasm' }))); }
      W = new Worker(url); W.onerror = e => die(e.message || 'không mở được bộ máy'); W.onmessage = e => { const d = e.data; if (typeof d === 'string') { if (hear) hear(d); } else if (d && d.err) die(d.err); else if (d && d.p !== undefined) onProgress(d.p); };
      await ask(['uci'], /^uciok/, 90000); await ask(['setoption name Hash value 32', 'isready'], /^readyok/, 30000); onProgress(1);
    })().catch(e => { die(e); throw dead; }); boot.catch(() => { });
    return {
      ready: boot, get dead() { return dead; }, stop() { die('đã đóng'); W && W.terminate(); },
      think(moves, still) { const run = tail.then(async () => { await boot; if (still && !still()) return null; if (moves.length < 2) await ask(['ucinewgame', 'isready'], /^readyok/, 30000); const l = await ask([position(co, moves), 'go movetime ' + MS[co]], /^bestmove/, MS[co] + 12000); return parse(l.split(' ')[1], vua); }); tail = run.catch(() => { }); return run; }
    };
  }
  // Bộ máy treo hoặc hỏng giữa ván: đóng, mở lại rồi hỏi lại đúng nước đó một lần
  function open(co, ver, onProgress) {
    let e = mo(co, ver, onProgress), closed = false;
    return {
      ready: e.ready, get dead() { return e.dead; }, stop() { closed = true; e.stop(); },
      async think(moves, still) {
        const c = e; await c.ready;
        try { return await c.think(moves, still); } catch (err) {
          if (closed) throw err; if (e === c) { console.warn('mở lại bộ máy', err); c.stop(); e = mo(co, ver, onProgress); }
          return e.think(moves, still);
        }
      }
    };
  }
  return { MS, uci, parse, fenUp, position, open };
});
