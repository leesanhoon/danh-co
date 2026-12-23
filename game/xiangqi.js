/* Luật cờ tướng + máy đánh. Không đụng DOM: chạy ở trình duyệt, Worker và node (máy chủ phòng chơi).
   Ô = hàng*9 + cột, hàng 0 là đáy phe đen, hàng 9 là đáy phe đỏ. Quân đỏ > 0, đen < 0. Nước đi = từ*90 + đến. */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.XQ = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const K = 1, A = 2, E = 3, H = 4, R = 5, C = 6, P = 7;
  const LET = '.KAEHRCP';
  const START = 'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w';
  const row = s => (s / 9) | 0, col = s => s % 9;
  const inPalace = (r, c, side) => c >= 3 && c <= 5 && (side > 0 ? r >= 7 : r <= 2);

  // Bảng đi tính sẵn
  const RAYS = [], KING = { 1: [], '-1': [] }, ADV = { 1: [], '-1': [] }, ELE = { 1: [], '-1': [] },
    PAWN = { 1: [], '-1': [] }, HORSE = [], HORSE_ATT = [];
  const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]], DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ok = (r, c) => r >= 0 && r < 10 && c >= 0 && c < 9;
  for (let s = 0; s < 90; s++) {
    const r = row(s), c = col(s);
    RAYS.push(ORTH.map(([dr, dc]) => { const o = []; for (let i = 1; ok(r + dr * i, c + dc * i); i++) o.push((r + dr * i) * 9 + c + dc * i); return o; }));
    for (const side of [1, -1]) {
      KING[side].push(ORTH.filter(([a, b]) => ok(r + a, c + b) && inPalace(r + a, c + b, side)).map(([a, b]) => s + a * 9 + b));
      ADV[side].push(DIAG.filter(([a, b]) => ok(r + a, c + b) && inPalace(r + a, c + b, side)).map(([a, b]) => s + a * 9 + b));
      ELE[side].push(DIAG.filter(([a, b]) => ok(r + 2 * a, c + 2 * b) && (side > 0 ? r + 2 * a >= 5 : r + 2 * a <= 4)).map(([a, b]) => [s + 2 * (a * 9 + b), s + a * 9 + b]));
      const f = -side, crossed = side > 0 ? r <= 4 : r >= 5, p = [];
      if (ok(r + f, c)) p.push(s + f * 9);
      if (crossed) { if (c > 0) p.push(s - 1); if (c < 8) p.push(s + 1); }
      PAWN[side].push(p);
    }
    const h = [];
    for (const [a, b] of ORTH) for (const t of [-1, 1]) {
      const rr = r + 2 * a + (a ? 0 : t), cc = c + 2 * b + (b ? 0 : t);
      if (ok(rr, cc)) h.push([rr * 9 + cc, s + a * 9 + b]);
    }
    HORSE.push(h); HORSE_ATT.push([]);
  }
  for (let s = 0; s < 90; s++) for (const [t, leg] of HORSE[s]) HORSE_ATT[t].push([s, leg]);

  // Khoá băm 2 x 32 bit, hạt giống cố định
  let seed = 20261223;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) | 0; };
  const Z1 = new Int32Array(15 * 90), Z2 = new Int32Array(15 * 90);
  for (let i = 0; i < Z1.length; i++) { Z1[i] = rnd(); Z2[i] = rnd(); }
  const ZS1 = rnd(), ZS2 = rnd();

  // Giá trị quân + vị trí (nhìn từ phe đỏ)
  const VAL = [0, 0, 120, 120, 270, 600, 285, 30, 170, 170, 110, 130, 250, 550, 260, 50]; // từ 8 trở đi là quân úp (cờ tướng úp, xem up.js)
  const PST = Array.from({ length: 8 }, () => new Int16Array(90));
  for (let s = 0; s < 90; s++) {
    const r = row(s), c = col(s), mid = 4 - Math.abs(c - 4), adv = 9 - r;
    PST[P][s] = r <= 4 ? (r === 0 ? 10 : 35 + mid * 7 + (r <= 3 ? 12 : 0)) : (c === 4 ? 6 : 0) + (r === 5 ? 5 : 0);
    PST[H][s] = mid * 5 + (adv >= 2 && adv <= 7 ? 12 : 0) + (adv >= 5 && adv <= 7 ? 12 : 0) - (r === 9 ? 12 : 0) - (r === 8 && c === 4 ? 25 : 0);
    PST[R][s] = mid * 3 + (adv >= 5 ? 14 : 0) + (r === 1 ? 8 : 0) - (r === 9 && (c === 0 || c === 8) ? 10 : 0);
    PST[C][s] = (c === 4 ? 16 : 0) + (r === 0 ? 12 : 0) + (r === 7 ? 4 : 0) + mid;
    PST[E][s] = c === 4 ? 12 : (c === 0 || c === 8 ? -8 : 0);
    PST[A][s] = c === 4 ? 8 : 0;
    PST[K][s] = r === 9 ? (c === 4 ? 12 : 4) : r === 8 ? -12 : -30;
  }

  class Pos {
    constructor(fen) { this.b = new Int8Array(90); this.load(fen || START); }
    load(fen) {
      const [bd, sd] = fen.split(' ');
      this.b.fill(0); this.h1 = 0; this.h2 = 0; this.sc = 0; this.k = { 1: -1, '-1': -1 }; this.st = [];
      bd.split('/').forEach((ln, r) => { let c = 0; for (const ch of ln) { if (ch >= '1' && ch <= '9') { c += +ch; continue; } const t = LET.indexOf(ch.toUpperCase()); this._put(r * 9 + c++, ch === ch.toUpperCase() ? t : -t); } });
      this.side = sd === 'b' ? -1 : 1;
      if (this.side < 0) { this.h1 ^= ZS1; this.h2 ^= ZS2; }
      return this;
    }
    fen() {
      let o = '';
      for (let r = 0; r < 10; r++) { let n = 0; if (r) o += '/'; for (let c = 0; c < 9; c++) { const p = this.b[r * 9 + c]; if (!p) { n++; continue; } if (n) { o += n; n = 0; } const l = LET[Math.abs(p)]; o += p > 0 ? l : l.toLowerCase(); } if (n) o += n; }
      return o + (this.side > 0 ? ' w' : ' b');
    }
    _val(p, s) { return p > 0 ? VAL[p] + PST[p][s] : -(VAL[-p] + PST[-p][89 - s]); }
    _put(s, p) { this.b[s] = p; const i = (p + 7) * 90 + s; this.h1 ^= Z1[i]; this.h2 ^= Z2[i]; this.sc += this._val(p, s); if (p === 1) this.k[1] = s; else if (p === -1) this.k[-1] = s; }
    _del(s) { const p = this.b[s], i = (p + 7) * 90 + s; this.b[s] = 0; this.h1 ^= Z1[i]; this.h2 ^= Z2[i]; this.sc -= this._val(p, s); if (p === 1) this.k[1] = -1; else if (p === -1) this.k[-1] = -1; }
    make(m) {
      const f = (m / 90) | 0, t = m % 90, p = this.b[f], x = this.b[t];
      this.st.push(m, x, this.h1, this.h2);
      if (x) this._del(t);
      this._del(f); this._put(t, p);
      this.side = -this.side; this.h1 ^= ZS1; this.h2 ^= ZS2;
      return x;
    }
    undo() {
      const h2 = this.st.pop(), h1 = this.st.pop(), x = this.st.pop(), m = this.st.pop(), f = (m / 90) | 0, t = m % 90, p = this.b[t];
      this._del(t); this._put(f, p); if (x) this._put(t, x);
      this.side = -this.side; this.h1 = h1; this.h2 = h2;
      return m;
    }
    // Tướng phe side có đang bị chiếu không (gồm cả hai tướng đối mặt)
    inCheck(side) {
      const b = this.b, k = this.k[side]; if (k < 0) return true;
      for (let d = 0; d < 4; d++) {
        const ray = RAYS[k][d]; let n = 0;
        for (let i = 0; i < ray.length; i++) {
          const p = b[ray[i]]; if (!p) continue;
          const q = -p * side;
          if (n === 0) { if (q === R || q === K) return true; if (q === P && i === 0 && PAWN[-side][ray[0]].includes(k)) return true; n = 1; }
          else { if (q === C) return true; break; }
        }
      }
      for (const [s, leg] of HORSE_ATT[k]) if (b[s] === -side * H && !b[leg]) return true;
      return false;
    }
    pseudo(capOnly) {
      const b = this.b, sd = this.side, out = [];
      const add = (f, t) => { const x = b[t] * sd; if (x < 0 || (x === 0 && !capOnly)) out.push(f * 90 + t); };
      for (let s = 0; s < 90; s++) {
        const p = b[s] * sd; if (p <= 0) continue;
        if (p === K) for (const t of KING[sd][s]) add(s, t);
        else if (p === A) for (const t of ADV[sd][s]) add(s, t);
        else if (p === P) for (const t of PAWN[sd][s]) add(s, t);
        else if (p === E) { for (const [t, e] of ELE[sd][s]) if (!b[e]) add(s, t); }
        else if (p === H) { for (const [t, l] of HORSE[s]) if (!b[l]) add(s, t); }
        else for (let d = 0; d < 4; d++) {
          const ray = RAYS[s][d]; let n = 0;
          for (let i = 0; i < ray.length; i++) {
            const t = ray[i], x = b[t];
            if (p === R) { if (x) { if (x * sd < 0) out.push(s * 90 + t); break; } if (!capOnly) out.push(s * 90 + t); }
            else if (n === 0) { if (x) n = 1; else if (!capOnly) out.push(s * 90 + t); }
            else if (x) { if (x * sd < 0) out.push(s * 90 + t); break; }
          }
        }
      }
      return out;
    }
    legal() { const sd = this.side; return this.pseudo().filter(m => { this.make(m); const bad = this.inCheck(sd); this.undo(); return !bad; }); }
    isLegal(m) { return this.legal().includes(m); }
    moves(f) { return this.legal().filter(m => ((m / 90) | 0) === f).map(m => m % 90); }
    // Hết ván? {win: 1|-1|0, why}
    result() {
      if (!this.legal().length) return { win: -this.side, why: this.inCheck(this.side) ? 'chieubi' : 'hetnuoc' };
      let atk = false; for (const p of this.b) if (Math.abs(p) >= H) { atk = true; break; }
      if (!atk) return { win: 0, why: 'hetquan' };
      const st = this.st, n = st.length / 4; let quiet = 0;
      for (let i = n - 1; i >= 0 && !st[i * 4 + 1]; i--) quiet++;
      let rep = 1, first = -1;
      for (let i = n - 2; i >= n - quiet && i >= 0; i -= 2) if (st[i * 4 + 2] === this.h1 && st[i * 4 + 3] === this.h2) { rep++; first = i; }
      if (rep >= 3) { const c = this._perpetual(first); return c ? { win: -c, why: 'chieudai' } : { win: 0, why: 'laplai' }; }
      if (quiet >= 120) return { win: 0, why: '60nuoc' };
      return null;
    }
    // Trong đoạn lặp, phe nào nước nào cũng chiếu thì phe đó thua; cả hai cùng chiếu thì hoà
    _perpetual(from) {
      const n = this.st.length / 4, back = [], all = { 1: true, '-1': true };
      while (this.st.length / 4 > from) { const mover = -this.side; if (!this.inCheck(this.side)) all[mover] = false; back.push(this.undo()); }
      while (back.length) this.make(back.pop());
      return all[1] === all[-1] ? 0 : all[1] ? 1 : -1;
    }
    perft(d) { if (!d) return 1; const l = this.legal(); if (d === 1) return l.length; let n = 0; for (const m of l) { this.make(m); n += this.perft(d - 1); this.undo(); } return n; }
  }

  // ---- Máy đánh: alpha-beta sâu dần, bảng nhớ, tìm tiếp nước ăn quân ----
  const MATE = 30000, TTN = 1 << 19;
  const ttK = new Int32Array(TTN), ttM = new Int16Array(TTN), ttS = new Int16Array(TTN), ttD = new Int8Array(TTN), ttF = new Uint8Array(TTN);
  const STOP = { stop: true };
  const LEVELS = [
    { name: 'Tập chơi', depth: 1, ms: 200, noise: 90 },
    { name: 'Dễ', depth: 2, ms: 400, noise: 35 },
    { name: 'Vừa', depth: 4, ms: 900, noise: 10 },
    { name: 'Khó', depth: 7, ms: 2200, noise: 0 },
    { name: 'Rất khó', depth: 30, ms: 5000, noise: 0 },
  ];
  function search(pos, opt) {
    const t0 = Date.now(), end = t0 + opt.ms, hist = new Int32Array(8100), kill = [];
    let nodes = 0;
    const base = pos.st.length;
    const evalp = () => pos.sc * pos.side + 3;
    const order = (l, hash, ply) => {
      const b = pos.b, k = kill[ply] || 0;
      const s = l.map(m => { const x = b[m % 90]; return m === hash ? 1e9 : x ? 1e7 + VAL[Math.abs(x)] * 16 - VAL[Math.abs(b[(m / 90) | 0])] : m === k ? 9e6 : hist[m]; });
      return l.map((m, i) => i).sort((p, q) => s[q] - s[p]).map(i => l[i]);
    };
    const tick = () => { if ((++nodes & 1023) === 0 && Date.now() > end) throw STOP; };
    const repeated = () => { const st = pos.st; for (let i = st.length - 8; i >= 0; i -= 8) { if (st[i + 1] || st[i + 5]) return false; if (st[i + 2] === pos.h1 && st[i + 3] === pos.h2) return true; } return false; };
    function qs(a, b, ply) {
      tick();
      const chk = pos.inCheck(pos.side); let best = -MATE + ply;
      if (!chk || ply > 40) { best = evalp(); if (best >= b || ply > 40) return best; if (best > a) a = best; }
      for (const m of order(pos.pseudo(!chk), 0, 63)) {
        const sd = pos.side; pos.make(m); if (pos.inCheck(sd)) { pos.undo(); continue; }
        let v; try { v = -qs(-b, -a, ply + 1); } finally { pos.undo(); }
        if (v > best) { best = v; if (v > a) a = v; if (a >= b) break; }
      }
      return best;
    }
    function ab(d, a, b, ply, nul) {
      if (ply && repeated()) return 0;
      const chk = pos.inCheck(pos.side); if (chk && ply < 40) d++;
      if (d <= 0) return qs(a, b, ply);
      tick();
      const i = pos.h1 & (TTN - 1); let hash = 0;
      if (ttK[i] === pos.h2 && ttF[i]) {
        hash = ttM[i]; let v = ttS[i]; if (v > MATE - 200) v -= ply; else if (v < -MATE + 200) v += ply;
        if (ply && ttD[i] >= d && (ttF[i] === 1 || (ttF[i] === 2 && v >= b) || (ttF[i] === 3 && v <= a))) return v;
      }
      if (nul && !chk && d >= 3 && ply && b < MATE - 200) {
        let big = 0; for (const p of pos.b) if (p * pos.side >= H && p * pos.side !== P) big++;
        if (big > 1) {
          pos.side = -pos.side; pos.h1 ^= ZS1; pos.h2 ^= ZS2; pos.st.push(0, 1, 0, 0);
          let v; try { v = -ab(d - 3, -b, -b + 1, ply + 1, false); } finally { pos.st.length -= 4; pos.side = -pos.side; pos.h1 ^= ZS1; pos.h2 ^= ZS2; }
          if (v >= b) return v > MATE - 200 ? b : v;
        }
      }
      const a0 = a; let best = -MATE + ply, bm = 0, n = 0;
      for (const m of order(pos.pseudo(), hash, ply)) {
        const sd = pos.side, x = pos.make(m); if (pos.inCheck(sd)) { pos.undo(); continue; }
        n++; let v;
        try {
          if (n === 1) v = -ab(d - 1, -b, -a, ply + 1, true);
          else {
            const red = d >= 3 && n > 4 && !x && !chk ? (n > 14 ? 2 : 1) : 0;
            v = -ab(d - 1 - red, -a - 1, -a, ply + 1, true);
            if (v > a && (red || v < b)) v = -ab(d - 1, -b, -a, ply + 1, true);
          }
        } finally { pos.undo(); }
        if (v > best) { best = v; bm = m; if (v > a) a = v; if (a >= b) { if (!x) { kill[ply] = m; hist[m] += d * d; } break; } }
      }
      let sv = best; if (sv > MATE - 200) sv += ply; else if (sv < -MATE + 200) sv -= ply;
      ttK[i] = pos.h2; ttM[i] = bm; ttS[i] = sv; ttD[i] = d; ttF[i] = best >= b ? 2 : best > a0 ? 1 : 3;
      return best;
    }
    const root = pos.legal(); if (!root.length) return null;
    // Không đi nước làm lặp lại lần thứ 3 nếu còn nước khác
    let list = root.filter(m => { pos.make(m); const r = pos.result(); pos.undo(); return !(r && r.win !== -0 && r.why === 'chieudai'); });
    if (!list.length) list = root;
    let best = list[0], score = 0, depth = 0, scored = list.map(m => ({ m, v: 0 }));
    try {
      for (let d = 1; d <= opt.depth; d++) {
        let a = -MATE; const cur = [];
        for (const { m } of scored) {
          pos.make(m); let v;
          try {
            if (opt.noise || opt.full || !cur.length) v = -ab(d - 1, -MATE, opt.noise || opt.full ? MATE : -a, 1, true);
            else { v = -ab(d - 1, -a - 1, -a, 1, true); if (v > a) v = -ab(d - 1, -MATE, -a, 1, true); }
          } finally { pos.undo(); }
          cur.push({ m, v }); if (v > a) { a = v; best = m; score = v; }
        }
        // sắp xếp ổn định: nước tốt nhất lên đầu cho lượt sâu hơn
        const bi = cur.findIndex(x => x.m === best); cur.unshift(cur.splice(bi, 1)[0]);
        scored = cur; depth = d;
        if (Math.abs(a) > MATE - 200 || list.length === 1) break;
      }
    } catch (e) { if (e !== STOP) throw e; }
    if (pos.st.length !== base) throw new Error('lệch ngăn xếp nước đi');
    if (opt.noise && depth) { let top = -1e9; for (const x of scored) { const v = x.v + (Math.abs(x.v) > MATE - 200 ? 0 : (opt.rng || Math.random)() * opt.noise); if (v > top) { top = v; best = x.m; score = x.v; } } }
    return { move: best, score, depth, nodes, ms: Date.now() - t0, scored };
  }
  const think = (pos, level, rng) => search(pos, Object.assign({ rng }, LEVELS[level]));
  return { K, A, E, H, R, C, P, START, Pos, LEVELS, search, think, row, col, _: { RAYS, KING, ADV, PAWN, HORSE, HORSE_ATT, PST, LET, ZS1, ZS2 } };
});
