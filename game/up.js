/* Luật cờ tướng úp + máy đánh, dựng trên xiangqi.js. Chạy ở trình duyệt, Worker và node.
   Quân úp = ±8 (chưa ai biết là gì) hoặc ±(8 + loại) khi máy giả định một cách chia quân để tính.
   Quân úp đi theo vai của ô đang đứng; đi xong thì lật. Sĩ, tượng đã lật được đi khắp bàn, qua sông được.
   Nước đi = từ*90 + đến + lật*8100 + ăn*64800. lật: loại quân vừa lật; ăn: loại quân úp bị ăn, chỉ bên ăn được biết. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./xiangqi.js')); else root.CU = make(root.XQ);
})(typeof self !== 'undefined' ? self : this, function (XQ) {
  'use strict';
  const { K, A, E, H, R, C, P } = XQ, { RAYS, KING, ADV, PAWN, HORSE, HORSE_ATT, PST, ZS1, ZS2 } = XQ._, LET = '.KAEHRCPX', U = 8, B1 = 8100, B2 = 64800;
  const START = 'xxxxkxxxx/9/1x5x1/x1x1x1x1x/9/9/X1X1X1X1X/1X5X1/9/XXXXKXXXX w';
  const ROLE = new XQ.Pos().b.map(Math.abs), HOME = { 1: [], '-1': [] };
  new XQ.Pos().b.forEach((p, s) => { if (p && Math.abs(p) !== K) HOME[p > 0 ? 1 : -1].push(s); });
  const base = m => m % B1, from = m => ((m % B1) / 90) | 0, to = m => m % 90, flip = m => ((m / B1) | 0) % 8, cap = m => (m / B2) | 0;
  // Sĩ, tượng đã lật: đi khắp bàn
  const FADV = [], FELE = [];
  for (let s = 0; s < 90; s++) { const r = (s / 9) | 0, c = s % 9, a = [], e = []; for (const x of [-1, 1]) for (const y of [-1, 1]) { const ok = k => r + x * k >= 0 && r + x * k < 10 && c + y * k >= 0 && c + y * k < 9, d = x * 9 + y; if (ok(1)) a.push(s + d); if (ok(2)) e.push([s + 2 * d, s + d]); } FADV.push(a); FELE.push(e); }
  const VAL = [0, 0, 110, 135, 270, 600, 285, 55]; const HID = VAL.map(v => Math.round(v * .92)); HID[0] = 160;
  const mid = s => 4 - Math.abs(s % 9 - 4), worth = (a, s) => a >= U ? HID[a - U] : VAL[a] + (a === A || a === E ? mid(s) * 4 + (s < 45 ? 10 : 0) : PST[a][s]);
  let seed = 88172645; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const Z1 = Int32Array.from({ length: 31 * 90 }, rnd), Z2 = Int32Array.from({ length: 31 * 90 }, rnd);
  const shuffle = (a, rng) => { for (let i = a.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const SET = [A, A, E, E, H, H, R, R, C, C, P, P, P, P, P];
  // Chia quân: ô xuất phát -> loại thật
  function deal(rng = Math.random) { const d = new Array(90).fill(0); for (const s of [1, -1]) { const l = shuffle(SET.slice(), rng); HOME[s].forEach((q, i) => d[q] = l[i]); } return d; }

  class Pos extends XQ.Pos {
    constructor(fen) { super(fen || START); }
    load(fen) {
      const [bd, sd] = fen.split(' '); this.b.fill(0); this.h1 = this.h2 = this.sc = 0; this.k = { 1: -1, '-1': -1 }; this.st = [];
      bd.split('/').forEach((ln, r) => { let c = 0; for (const ch of ln) { if (ch >= '1' && ch <= '9') { c += +ch; continue; } const t = LET.indexOf(ch.toUpperCase()); this._put(r * 9 + c++, ch === ch.toUpperCase() ? t : -t); } });
      this.side = sd === 'b' ? -1 : 1; if (this.side < 0) { this.h1 ^= ZS1; this.h2 ^= ZS2; } return this;
    }
    fen() { let o = ''; for (let r = 0; r < 10; r++) { let n = 0; if (r) o += '/'; for (let c = 0; c < 9; c++) { const p = this.b[r * 9 + c]; if (!p) { n++; continue; } if (n) { o += n; n = 0; } const l = LET[Math.min(U, Math.abs(p))]; o += p > 0 ? l : l.toLowerCase(); } if (n) o += n; } return o + (this.side > 0 ? ' w' : ' b'); }
    _val(p, s) { return p > 0 ? worth(p, s) : -worth(-p, 89 - s); }
    _put(s, p) { this.b[s] = p; const i = (p + 15) * 90 + s; this.h1 ^= Z1[i]; this.h2 ^= Z2[i]; this.sc += this._val(p, s); if (p === 1) this.k[1] = s; else if (p === -1) this.k[-1] = s; }
    _del(s) { const p = this.b[s], i = (p + 15) * 90 + s; this.b[s] = 0; this.h1 ^= Z1[i]; this.h2 ^= Z2[i]; this.sc -= this._val(p, s); if (p === 1) this.k[1] = -1; else if (p === -1) this.k[-1] = -1; }
    make(m) {
      const f = from(m), t = to(m), p = this.b[f], a = Math.abs(p), x = this.b[t]; this.st.push(m * 16 + a, x, this.h1, this.h2);
      if (x) this._del(t); this._del(f); this._put(t, a >= U ? (flip(m) || a - U || U) * (p > 0 ? 1 : -1) : p);
      this.side = -this.side; this.h1 ^= ZS1; this.h2 ^= ZS2; return x;
    }
    undo() {
      const h2 = this.st.pop(), h1 = this.st.pop(), x = this.st.pop(), w = this.st.pop(), m = Math.floor(w / 16), a = w % 16, f = from(m), t = to(m), sg = this.b[t] > 0 ? 1 : -1;
      this._del(t); this._put(f, a * sg); if (x) this._put(t, x); this.side = -this.side; this.h1 = h1; this.h2 = h2; return m;
    }
    inCheck(side) {
      const b = this.b, k = this.k[side]; if (k < 0) return true; const eff = s => { const q = -b[s] * side; return q >= U ? ROLE[s] : q; };
      for (let d = 0; d < 4; d++) { const ray = RAYS[k][d]; let n = 0; for (let i = 0; i < ray.length; i++) { if (!b[ray[i]]) continue; const q = eff(ray[i]); if (!n) { if (q === R || q === K) return true; if (q === P && !i && PAWN[-side][ray[0]].includes(k)) return true; n = 1; } else { if (q === C) return true; break; } } }
      for (const [s, leg] of HORSE_ATT[k]) if (!b[leg] && b[s] && eff(s) === H) return true;
      for (const s of FADV[k]) if (b[s] === -side * A) return true;
      for (const [s, eye] of FELE[k]) if (b[s] === -side * E && !b[eye]) return true;
      return false;
    }
    pseudo(capOnly) {
      const b = this.b, sd = this.side, out = [], add = (f, t) => { const x = b[t] * sd; if (x < 0 || (x === 0 && !capOnly)) out.push(f * 90 + t); };
      for (let s = 0; s < 90; s++) {
        const q = b[s] * sd; if (q <= 0) continue; const hid = q >= U, p = hid ? ROLE[s] : q;
        if (p === K) for (const t of KING[sd][s]) add(s, t);
        else if (p === A) for (const t of hid ? ADV[sd][s] : FADV[s]) add(s, t);
        else if (p === P) for (const t of PAWN[sd][s]) add(s, t);
        else if (p === E) { for (const [t, e] of FELE[s]) if (!b[e]) add(s, t); }
        else if (p === H) { for (const [t, l] of HORSE[s]) if (!b[l]) add(s, t); }
        else for (let d = 0; d < 4; d++) { const ray = RAYS[s][d]; let n = 0; for (let i = 0; i < ray.length; i++) { const t = ray[i], x = b[t]; if (p === R) { if (x) { if (x * sd < 0) out.push(s * 90 + t); break; } if (!capOnly) out.push(s * 90 + t); } else if (!n) { if (x) n = 1; else if (!capOnly) out.push(s * 90 + t); } else if (x) { if (x * sd < 0) out.push(s * 90 + t); break; } } }
      }
      return out;
    }
    isLegal(m) { return this.legal().includes(base(m)); }
    result() { const r = super.result(); if (r && r.why !== 'hetquan') return r; let n = 0; for (const p of this.b) if (p) n++; return n > 2 ? (r ? this._quiet() : null) : { win: 0, why: 'hetquan' }; }
    // xiangqi.js dừng sớm khi chỉ còn sĩ, tượng; ở cờ úp chúng vẫn chiếu được nên chỉ xét lặp nước và 60 lượt
    _quiet() { const st = this.st, n = st.length / 4; let q = 0, rep = 1; for (let i = n - 1; i >= 0 && !st[i * 4 + 1]; i--) q++; for (let i = n - 2; i >= n - q && i >= 0; i -= 2) if (st[i * 4 + 2] === this.h1 && st[i * 4 + 3] === this.h2) rep++; return rep >= 3 ? { win: 0, why: 'laplai' } : q >= 120 ? { win: 0, why: '60nuoc' } : null; }
    // Ghi thêm vào nước đi: quân lật ra là gì, quân úp bị ăn là gì
    fill(m, d) { m = base(m); const f = from(m), t = to(m); return m + (Math.abs(this.b[f]) >= U ? d[f] * B1 : 0) + (Math.abs(this.b[t]) >= U ? d[t] * B2 : 0); }
    // Quân đã mất của từng bên, 0 = quân úp mà người xem không được biết. viewer: 1, -1, 0 (không ai) hoặc 2 (hết ván, xem hết)
    lost(viewer, d) { const o = { 1: [], '-1': [] }; for (let i = 0; i < this.st.length; i += 4) { const x = this.st[i + 1], a = Math.abs(x); if (x) o[x > 0 ? 1 : -1].push(a < U ? a : viewer === 2 || viewer === (x > 0 ? -1 : 1) ? cap(Math.floor(this.st[i] / 16)) || (d ? d[to(Math.floor(this.st[i] / 16))] : 0) : 0); } return o; }
  }
  // Những gì một bên được phép thấy
  const view = (moves, side) => moves.map((m, i) => (i % 2 ? -1 : 1) === side ? m : m % B2);

  // ---- Máy: không biết quân úp là gì. Bốc nhiều cách chia hợp với những gì đã lộ, tính từng cách rồi lấy trung bình ----
  function guess(pos, me, rng) {
    const d = new Array(90).fill(0), pool = { 1: SET.slice(), '-1': SET.slice() }, take = (sd, q, t) => { d[q] = t; pool[sd].splice(pool[sd].indexOf(t), 1); };
    for (let i = 0; i < pos.st.length; i += 4) { const m = Math.floor(pos.st[i] / 16), sd = i % 8 ? -1 : 1; if (flip(m)) take(sd, from(m), flip(m)); if (Math.abs(pos.st[i + 1]) >= U && sd === me && cap(m)) take(-sd, to(m), cap(m)); }
    for (const s of [1, -1]) { shuffle(pool[s], rng); for (const q of HOME[s]) if (!d[q]) d[q] = pool[s].pop(); } return d;
  }
  function assume(pos, d) { const p = new Pos(); for (let s = 0; s < 90; s++) if (Math.abs(p.b[s]) === U) { const sg = p.b[s] > 0 ? 1 : -1; p._del(s); p._put(s, sg * (U + d[s])); } for (let i = 0; i < pos.st.length; i += 4) p.make(Math.floor(pos.st[i] / 16) % B1); return p; }
  const LEVELS = [{ depth: 1, ms: 200, n: 3, noise: 90 }, { depth: 2, ms: 500, n: 6, noise: 35 }, { depth: 3, ms: 1000, n: 8, noise: 8 }, { depth: 5, ms: 2600, n: 10, noise: 0 }, { depth: 30, ms: 5000, n: 14, noise: 0 }].map((l, i) => Object.assign({ name: XQ.LEVELS[i].name }, l));
  function search(pos, opt) {
    const rng = opt.rng || Math.random, t0 = Date.now(), sum = new Map(); let depth = 0;
    for (let i = 0; i < opt.n; i++) { const left = opt.ms - (Date.now() - t0); if (i && left < 5) break; const r = XQ.search(assume(pos, guess(pos, pos.side, rng)), { depth: opt.depth, ms: left / (opt.n - i), full: true }); if (!r) return null; if (!r.depth) continue; depth += r.depth; for (const { m, v } of r.scored) { const e = sum.get(m) || [0, 0]; e[0] += Math.max(-2500, Math.min(2500, v)); e[1]++; sum.set(m, e); } }
    let best = -1, top = -1e9, score = 0; for (const [m, [v, n]] of sum) { const w = v / n + (opt.noise ? rng() * opt.noise : 0); if (w > top) { top = w; best = m; score = v / n; } }
    if (best < 0) best = pos.legal()[0]; return { move: best, score, depth: depth / opt.n, ms: Date.now() - t0 };
  }
  const think = (pos, level, rng) => search(pos, Object.assign({}, LEVELS[level], { rng }));
  return { K, A, E, H, R, C, P, U, START, HOME, SET, Pos, LEVELS, search, think, deal, view, guess, base, from, to, flip, cap };
});
