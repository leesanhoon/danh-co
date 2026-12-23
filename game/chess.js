/* Luật cờ vua + máy đánh. Không đụng DOM: chạy ở trình duyệt, Worker và node (máy chủ phòng chơi).
   Ô = hàng*8 + cột, hàng 0 là đáy phe đen, hàng 7 là đáy phe trắng. Trắng > 0, đen < 0.
   Nước đi = từ*64 + đến + phong*4096 (phong: 0 hoặc loại quân Q, B, N, R). */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.CV = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const K = 1, Q = 2, B = 3, N = 4, R = 5, P = 6, LET = '.KQBNRP';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const row = s => s >> 3, col = s => s & 7, from = m => (m >> 6) & 63, to = m => m & 63, promo = m => m >> 12;
  const ok = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
  const JUMP = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const RAYS = [], KING = [], KNIGHT = [], PATT = { 1: [], '-1': [] }; // PATT[phe][ô]: các ô mà tốt phe đó ăn được
  for (let s = 0; s < 64; s++) {
    const r = row(s), c = col(s), step = L => L.filter(([a, b]) => ok(r + a, c + b)).map(([a, b]) => s + a * 8 + b);
    RAYS.push(DIRS.map(([a, b]) => { const o = []; for (let i = 1; ok(r + a * i, c + b * i); i++) o.push(s + (a * 8 + b) * i); return o; }));
    KING.push(step(DIRS)); KNIGHT.push(step(JUMP)); PATT[1].push(step([[-1, -1], [-1, 1]])); PATT[-1].push(step([[1, -1], [1, 1]]));
  }
  // Quyền nhập thành: 1 trắng gần, 2 trắng xa, 4 đen gần, 8 đen xa. Vua, xe rời ô gốc hoặc xe bị ăn thì mất quyền
  const CR = new Uint8Array(64).fill(15); CR[60] = 12; CR[63] = 14; CR[56] = 13; CR[4] = 3; CR[7] = 11; CR[0] = 7;

  let seed = 20261224;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) | 0; };
  const tab = n => Int32Array.from({ length: n }, rnd), Z1 = tab(13 * 64), Z2 = tab(13 * 64), C1 = tab(16), C2 = tab(16), E1 = tab(9), E2 = tab(9), ZS1 = rnd(), ZS2 = rnd();
  const epk = e => e < 0 ? 8 : col(e);

  // Giá trị quân + vị trí (nhìn từ phe trắng), riêng cho khai/trung cuộc và tàn cuộc
  const VAL = [0, 0, 950, 335, 320, 500, 100], VEG = [0, 0, 940, 320, 300, 530, 125], PH = [0, 0, 4, 1, 1, 2, 0];
  const MG = Array.from({ length: 7 }, () => new Int16Array(64)), EG = Array.from({ length: 7 }, () => new Int16Array(64));
  for (let s = 0; s < 64; s++) {
    const r = row(s), c = col(s), adv = 7 - r, cen = 3 - Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5)) + .5, cc = 3.5 - Math.abs(c - 3.5);
    MG[P][s] = (c === 3 || c === 4 ? [0, -14, 6, 24, 30, 36, 60, 0][adv] : c === 2 || c === 5 ? [0, 0, 4, 10, 16, 26, 52, 0][adv] : [0, 6, 2, 0, 6, 18, 45, 0][adv]);
    EG[P][s] = [0, 0, 5, 15, 35, 70, 120, 0][adv];
    MG[N][s] = cen * 14 - 22 - (r === 7 ? 10 : 0) + (adv === 4 || adv === 5 ? 8 : 0); EG[N][s] = cen * 12 - 18;
    MG[B][s] = cen * 7 - 6 - (r === 7 ? 10 : 0) + ((c === 1 || c === 6) && r === 6 ? 14 : 0); EG[B][s] = cen * 6 - 6;
    MG[R][s] = (adv === 6 ? 22 : 0) + (r === 7 ? cc * 3 : 0); EG[R][s] = adv === 6 ? 14 : adv === 7 ? 8 : 0;
    MG[Q][s] = cen * 3 - (adv >= 2 && adv <= 4 ? 4 : 0); EG[Q][s] = cen * 9;
    MG[K][s] = r === 7 ? [22, 34, 8, -8, 0, -8, 36, 22][c] : r === 6 ? -14 : -30 - adv * 8; EG[K][s] = cen * 16 - 24;
    for (const t of [Q, B, N, R, P]) { MG[t][s] += VAL[t]; EG[t][s] += VEG[t]; }
  }

  const W = 7; // số ô nhớ mỗi nước trong ngăn xếp
  class Pos {
    constructor(fen) { this.b = new Int8Array(64); this.load(fen || START); }
    load(fen) {
      const [bd, sd, cr, ep, hf] = fen.split(' ');
      this.b.fill(0); this.h1 = 0; this.h2 = 0; this.mg = 0; this.eg = 0; this.ph = 0; this.k = { 1: -1, '-1': -1 }; this.st = [];
      bd.split('/').forEach((ln, r) => { let c = 0; for (const ch of ln) { if (ch >= '1' && ch <= '8') { c += +ch; continue; } const t = LET.indexOf(ch.toUpperCase()); this._put(r * 8 + c++, ch === ch.toUpperCase() ? t : -t); } });
      this.side = sd === 'b' ? -1 : 1; this.cr = 0; for (const [i, l] of ['K', 'Q', 'k', 'q'].entries()) if ((cr || '').includes(l)) this.cr |= 1 << i;
      this.ep = ep && ep !== '-' ? (8 - +ep[1]) * 8 + 'abcdefgh'.indexOf(ep[0]) : -1; if (this.ep >= 0 && !this._epOk(this.ep, this.side)) this.ep = -1; this.half = +hf || 0;
      if (this.side < 0) { this.h1 ^= ZS1; this.h2 ^= ZS2; }
      this.h1 ^= C1[this.cr] ^ E1[epk(this.ep)]; this.h2 ^= C2[this.cr] ^ E2[epk(this.ep)];
      return this;
    }
    fen() {
      let o = '';
      for (let r = 0; r < 8; r++) { let n = 0; if (r) o += '/'; for (let c = 0; c < 8; c++) { const p = this.b[r * 8 + c]; if (!p) { n++; continue; } if (n) { o += n; n = 0; } const l = LET[Math.abs(p)]; o += p > 0 ? l : l.toLowerCase(); } if (n) o += n; }
      return `${o} ${this.side > 0 ? 'w' : 'b'} ${'KQkq'.split('').filter((_, i) => this.cr >> i & 1).join('') || '-'} ${this.ep < 0 ? '-' : 'abcdefgh'[col(this.ep)] + (8 - row(this.ep))} ${this.half} ${1 + (this.st.length / W >> 1)}`;
    }
    // Có tốt của phe side đứng cạnh để bắt qua đường ở ô e không
    _epOk(e, side) { for (const s of PATT[-side][e]) if (this.b[s] === side * P) return true; return false; }
    _score(p, s, g) { if (p > 0) { this.mg += g * MG[p][s]; this.eg += g * EG[p][s]; this.ph += g * PH[p]; } else { this.mg -= g * MG[-p][s ^ 56]; this.eg -= g * EG[-p][s ^ 56]; this.ph += g * PH[-p]; } }
    _put(s, p) { this.b[s] = p; const i = (p + 6) * 64 + s; this.h1 ^= Z1[i]; this.h2 ^= Z2[i]; this._score(p, s, 1); if (p === 1) this.k[1] = s; else if (p === -1) this.k[-1] = s; }
    _del(s) { const p = this.b[s], i = (p + 6) * 64 + s; this.b[s] = 0; this.h1 ^= Z1[i]; this.h2 ^= Z2[i]; this._score(p, s, -1); if (p === 1) this.k[1] = -1; else if (p === -1) this.k[-1] = -1; }
    // Trả về quân bị ăn (0 nếu không). Ô quân bị ăn: xem info()
    make(m) {
      const f = from(m), t = to(m), pr = promo(m), sd = this.side, p = this.b[f], a = p * sd, isEp = a === P && t === this.ep, cs = isEp ? t + sd * 8 : t, x = this.b[cs];
      this.st.push(m, x, this.h1, this.h2, this.cr, this.ep, this.half);
      this.h1 ^= C1[this.cr] ^ E1[epk(this.ep)]; this.h2 ^= C2[this.cr] ^ E2[epk(this.ep)];
      if (x) this._del(cs); this._del(f); this._put(t, pr ? pr * sd : p);
      if (a === K && Math.abs(t - f) === 2) { const rf = t > f ? f + 3 : f - 4, rt = (f + t) >> 1, r = this.b[rf]; this._del(rf); this._put(rt, r); }
      this.cr &= CR[f] & CR[t]; this.half = x || a === P ? 0 : this.half + 1; this.ep = a === P && Math.abs(t - f) === 16 && this._epOk((f + t) >> 1, -sd) ? (f + t) >> 1 : -1;
      this.side = -sd; this.h1 ^= ZS1 ^ C1[this.cr] ^ E1[epk(this.ep)]; this.h2 ^= ZS2 ^ C2[this.cr] ^ E2[epk(this.ep)];
      return x;
    }
    undo() {
      const st = this.st, half = st.pop(), ep = st.pop(), cr = st.pop(), h2 = st.pop(), h1 = st.pop(), x = st.pop(), m = st.pop(), f = from(m), t = to(m), sd = -this.side, q = this.b[t], p = promo(m) ? P * sd : q;
      if (p * sd === K && Math.abs(t - f) === 2) { const rf = t > f ? f + 3 : f - 4, rt = (f + t) >> 1, r = this.b[rt]; this._del(rt); this._put(rf, r); }
      this._del(t); this._put(f, p); if (x) this._put(p * sd === P && t === ep ? t + sd * 8 : t, x);
      this.side = sd; this.cr = cr; this.ep = ep; this.half = half; this.h1 = h1; this.h2 = h2; return m;
    }
    // Chi tiết của nước m trước khi đi, để diễn hình: ô bị ăn, xe nhập thành, loại quân phong cấp
    info(m) {
      const f = from(m), t = to(m), a = this.b[f] * this.side, ep = a === P && t === this.ep, cap = ep ? t + this.side * 8 : this.b[t] ? t : -1;
      return { from: f, to: t, promo: promo(m), cap, ep, rook: a === K && Math.abs(t - f) === 2 ? [t > f ? f + 3 : f - 4, (f + t) >> 1] : null };
    }
    // Ô s có bị phe by đánh tới không
    hit(s, by) {
      const b = this.b; for (const q of KNIGHT[s]) if (b[q] === by * N) return true; for (const q of KING[s]) if (b[q] === by * K) return true; for (const q of PATT[-by][s]) if (b[q] === by * P) return true;
      for (let d = 0; d < 8; d++) { const ray = RAYS[s][d]; for (let i = 0; i < ray.length; i++) { const p = b[ray[i]]; if (!p) continue; const a = p * by; if (a === Q || a === (d < 4 ? R : B)) return true; break; } }
      return false;
    }
    inCheck(side) { return this.k[side] < 0 || this.hit(this.k[side], -side); }
    pseudo(capOnly) {
      const b = this.b, sd = this.side, out = [], last = sd > 0 ? 0 : 7, home = sd > 0 ? 6 : 1;
      const pawn = (f, t) => { if (row(t) === last) { out.push(f * 64 + t + Q * 4096); if (!capOnly) for (const x of [N, R, B]) out.push(f * 64 + t + x * 4096); } else out.push(f * 64 + t); };
      for (let s = 0; s < 64; s++) {
        const p = b[s] * sd; if (p <= 0) continue;
        if (p === P) { const f = s - sd * 8; if (!b[f] && (!capOnly || row(f) === last)) { pawn(s, f); if (!capOnly && row(s) === home && !b[f - sd * 8]) out.push(s * 64 + f - sd * 8); } for (const t of PATT[sd][s]) if (b[t] * sd < 0 || t === this.ep) pawn(s, t); }
        else if (p === N || p === K) { for (const t of (p === N ? KNIGHT : KING)[s]) { const x = b[t] * sd; if (x < 0 || (!x && !capOnly)) out.push(s * 64 + t); } }
        else for (let d = p === B ? 4 : 0, e = p === R ? 4 : 8; d < e; d++) { const ray = RAYS[s][d]; for (let i = 0; i < ray.length; i++) { const t = ray[i], x = b[t] * sd; if (x) { if (x < 0) out.push(s * 64 + t); break; } if (!capOnly) out.push(s * 64 + t); } }
      }
      if (!capOnly) { const k = sd > 0 ? 60 : 4, c = sd > 0 ? this.cr : this.cr >> 2; if (c & 3 && b[k] === sd * K && !this.hit(k, -sd)) {
        if (c & 1 && b[k + 3] === sd * R && !b[k + 1] && !b[k + 2] && !this.hit(k + 1, -sd)) out.push(k * 64 + k + 2);
        if (c & 2 && b[k - 4] === sd * R && !b[k - 1] && !b[k - 2] && !b[k - 3] && !this.hit(k - 1, -sd)) out.push(k * 64 + k - 2); } }
      return out;
    }
    legal() { const sd = this.side; return this.pseudo().filter(m => { this.make(m); const bad = this.inCheck(sd); this.undo(); return !bad; }); }
    isLegal(m) { return this.legal().includes(m); }
    moves(f) { return [...new Set(this.legal().filter(m => from(m) === f).map(to))]; }
    // Không đủ quân để chiếu hết: chỉ còn vua, một quân nhẹ, hoặc toàn tượng đi cùng một màu ô
    bare() { let minor = 0, knight = 0, light = 0, dark = 0; for (let s = 0; s < 64; s++) { const a = Math.abs(this.b[s]); if (!a || a === K) continue; if (a === Q || a === R || a === P) return false; minor++; if (a === N) knight++; else if ((row(s) + col(s)) & 1) dark++; else light++; } return minor <= 1 || (!knight && (!light || !dark)); }
    result() {
      if (!this.legal().length) return this.inCheck(this.side) ? { win: -this.side, why: 'chieubi' } : { win: 0, why: 'hetnuoc' };
      if (this.bare()) return { win: 0, why: 'hetquan' };
      const st = this.st, n = st.length / W; let rep = 1; for (let i = n - 2; i >= 0 && i >= n - this.half; i -= 2) if (st[i * W + 2] === this.h1 && st[i * W + 3] === this.h2) rep++;
      if (rep >= 3) return { win: 0, why: 'laplai' };
      return this.half >= 100 ? { win: 0, why: '50nuoc' } : null;
    }
    perft(d) { if (!d) return 1; const l = this.legal(); if (d === 1) return l.length; let n = 0; for (const m of l) { this.make(m); n += this.perft(d - 1); this.undo(); } return n; }
  }

  // ---- Máy đánh: alpha-beta sâu dần, bảng nhớ, tìm tiếp nước ăn quân ----
  const MATE = 30000, TTN = 1 << 19;
  const ttK = new Int32Array(TTN), ttM = new Int16Array(TTN), ttS = new Int16Array(TTN), ttD = new Int8Array(TTN), ttF = new Uint8Array(TTN);
  const STOP = { stop: true };
  const LEVELS = [
    { name: 'Tập chơi', depth: 1, ms: 200, noise: 120 },
    { name: 'Dễ', depth: 2, ms: 400, noise: 50 },
    { name: 'Vừa', depth: 4, ms: 900, noise: 12 },
    { name: 'Khó', depth: 7, ms: 2200, noise: 0 },
    { name: 'Rất khó', depth: 30, ms: 5000, noise: 0 },
  ];
  const ORD = [0, 0, 950, 335, 320, 500, 100], fileW = new Int8Array(8), fileB = new Int8Array(8);
  // Điểm cấu trúc: tốt chồng, tốt lẻ, tốt thông, đôi tượng, xe cột mở, lá chắn vua
  function shape(pos) {
    const b = pos.b; fileW.fill(0); fileB.fill(0); let v = 0, bw = 0, bb = 0; const wp = [], bp = [];
    for (let s = 0; s < 64; s++) { const p = b[s]; if (p === P) { fileW[col(s)]++; wp.push(s); } else if (p === -P) { fileB[col(s)]++; bp.push(s); } else if (p === B) bw++; else if (p === -B) bb++; }
    if (bw > 1) v += 32; if (bb > 1) v -= 32;
    for (let c = 0; c < 8; c++) { if (fileW[c] > 1) v -= 14 * (fileW[c] - 1); if (fileB[c] > 1) v += 14 * (fileB[c] - 1); if (fileW[c] && !(c && fileW[c - 1]) && !(c < 7 && fileW[c + 1])) v -= 13; if (fileB[c] && !(c && fileB[c - 1]) && !(c < 7 && fileB[c + 1])) v += 13; }
    const PASS = [0, 5, 10, 20, 38, 65, 100, 0];
    for (const s of wp) if (!bp.some(q => Math.abs(col(q) - col(s)) < 2 && row(q) < row(s))) v += PASS[7 - row(s)]; for (const s of bp) if (!wp.some(q => Math.abs(col(q) - col(s)) < 2 && row(q) > row(s))) v -= PASS[row(s)];
    for (let s = 0; s < 64; s++) { if (b[s] === R && !fileW[col(s)]) v += fileB[col(s)] ? 10 : 20; else if (b[s] === -R && !fileB[col(s)]) v -= fileW[col(s)] ? 10 : 20; }
    if (pos.ph > 10) for (const [sd, F] of [[1, fileW], [-1, fileB]]) { const k = pos.k[sd], c = col(k); let bad = 0; for (let i = Math.max(0, c - 1); i <= Math.min(7, c + 1); i++) if (!F[i]) bad++; v -= sd * bad * 14; }
    return v;
  }
  function evaluate(pos) { const ph = Math.min(24, pos.ph); let v = (pos.mg * ph + pos.eg * (24 - ph)) / 24 + shape(pos);
    // Dồn vua địch ra góc khi hơn hẳn quân ở tàn cuộc
    if (ph < 10 && Math.abs(v) > 350) { const w = v > 0 ? 1 : -1, l = pos.k[-w], a = pos.k[w], e = Math.max(Math.abs(row(l) - 3.5), Math.abs(col(l) - 3.5)), d = Math.max(Math.abs(row(l) - row(a)), Math.abs(col(l) - col(a))); v += w * (e * 14 - d * 7); }
    return Math.round(v * pos.side) + 8; }
  function search(pos, opt) {
    const t0 = Date.now(), end = t0 + opt.ms, hist = new Int32Array(8192), kill = [], base = pos.st.length; let nodes = 0;
    const order = (l, hash, ply) => {
      const b = pos.b, k = kill[ply] || 0;
      const s = l.map(m => { const x = b[to(m)]; return m === hash ? 1e9 : x || promo(m) ? 1e7 + (x ? ORD[Math.abs(x)] * 16 : 0) - ORD[Math.abs(b[from(m)])] + ORD[promo(m)] * 16 : m === k ? 9e6 : hist[((b[from(m)] + 6) * 64 + to(m))]; });
      return l.map((m, i) => i).sort((p, q) => s[q] - s[p]).map(i => l[i]);
    };
    const tick = () => { if ((++nodes & 1023) === 0 && Date.now() > end) throw STOP; };
    const drawn = () => { if (pos.half >= 100) return true; const st = pos.st, n = st.length / W; for (let i = n - 4; i >= 0 && i >= n - pos.half; i -= 2) if (st[i * W + 2] === pos.h1 && st[i * W + 3] === pos.h2) return true; return pos.ph < 3 && pos.bare(); };
    function qs(a, b, ply) {
      tick(); const chk = pos.inCheck(pos.side); let best = -MATE + ply;
      if (!chk || ply > 40) { best = evaluate(pos); if (best >= b || ply > 40) return best; if (best > a) a = best; }
      for (const m of order(pos.pseudo(!chk), 0, 63)) {
        const sd = pos.side; pos.make(m); if (pos.inCheck(sd)) { pos.undo(); continue; }
        let v; try { v = -qs(-b, -a, ply + 1); } finally { pos.undo(); }
        if (v > best) { best = v; if (v > a) a = v; if (a >= b) break; }
      }
      return best;
    }
    function nullMove() { pos.st.push(0, 1, pos.h1, pos.h2, pos.cr, pos.ep, pos.half); pos.h1 ^= ZS1 ^ E1[epk(pos.ep)] ^ E1[8]; pos.h2 ^= ZS2 ^ E2[epk(pos.ep)] ^ E2[8]; pos.ep = -1; pos.half = 0; pos.side = -pos.side; }
    function unNull() { const st = pos.st; pos.half = st.pop(); pos.ep = st.pop(); st.pop(); pos.h2 = st.pop(); pos.h1 = st.pop(); st.length -= 2; pos.side = -pos.side; }
    function ab(d, a, b, ply, nul) {
      if (ply && drawn()) return 0;
      const chk = pos.inCheck(pos.side); if (chk && ply < 40) d++;
      if (d <= 0) return qs(a, b, ply);
      tick(); const i = pos.h1 & (TTN - 1); let hash = 0;
      if (ttK[i] === pos.h2 && ttF[i]) {
        hash = ttM[i]; let v = ttS[i]; if (v > MATE - 200) v -= ply; else if (v < -MATE + 200) v += ply;
        if (ply && ttD[i] >= d && (ttF[i] === 1 || (ttF[i] === 2 && v >= b) || (ttF[i] === 3 && v <= a))) return v;
      }
      if (nul && !chk && d >= 3 && ply && b < MATE - 200 && pos.ph > 4) { nullMove(); let v; try { v = -ab(d - 3, -b, -b + 1, ply + 1, false); } finally { unNull(); } if (v >= b) return v > MATE - 200 ? b : v; }
      const a0 = a; let best = -MATE + ply, bm = 0, n = 0;
      for (const m of order(pos.pseudo(), hash, ply)) {
        const sd = pos.side, hk = (pos.b[from(m)] + 6) * 64 + to(m), x = pos.make(m) || promo(m); if (pos.inCheck(sd)) { pos.undo(); continue; }
        n++; let v;
        try {
          if (n === 1) v = -ab(d - 1, -b, -a, ply + 1, true);
          else { const red = d >= 3 && n > 4 && !x && !chk ? (n > 12 ? 2 : 1) : 0; v = -ab(d - 1 - red, -a - 1, -a, ply + 1, true); if (v > a && (red || v < b)) v = -ab(d - 1, -b, -a, ply + 1, true); }
        } finally { pos.undo(); }
        if (v > best) { best = v; bm = m; if (v > a) a = v; if (a >= b) { if (!x) { kill[ply] = m; hist[hk] = Math.min(8e6, hist[hk] + d * d); } break; } }
      }
      if (!n) return chk ? -MATE + ply : 0; // hết nước mà không bị chiếu: hoà
      let sv = best; if (sv > MATE - 200) sv += ply; else if (sv < -MATE + 200) sv -= ply;
      ttK[i] = pos.h2; ttM[i] = bm; ttS[i] = sv; ttD[i] = d; ttF[i] = best >= b ? 2 : best > a0 ? 1 : 3;
      return best;
    }
    const list = pos.legal(); if (!list.length) return null;
    let best = list[0], score = 0, depth = 0, scored = order(list, 0, 0).map(m => ({ m, v: 0 }));
    try {
      for (let d = 1; d <= opt.depth; d++) {
        let a = -MATE; const cur = [];
        for (const { m } of scored) {
          pos.make(m); let v;
          try { if (opt.noise || !cur.length) v = -ab(d - 1, -MATE, opt.noise ? MATE : -a, 1, true); else { v = -ab(d - 1, -a - 1, -a, 1, true); if (v > a) v = -ab(d - 1, -MATE, -a, 1, true); } } finally { pos.undo(); }
          // hai lần lặp đã bị coi là hoà trong ab; ở gốc xét thêm thế lặp lần 3
          cur.push({ m, v }); if (v > a) { a = v; best = m; score = v; }
        }
        const bi = cur.findIndex(x => x.m === best); cur.unshift(cur.splice(bi, 1)[0]); scored = cur; depth = d;
        if (Math.abs(a) > MATE - 200 || list.length === 1) break;
      }
    } catch (e) { if (e !== STOP) throw e; }
    if (pos.st.length !== base) throw new Error('lệch ngăn xếp nước đi');
    if (opt.noise && depth) { let top = -1e9; for (const x of scored) { const v = x.v + (Math.abs(x.v) > MATE - 200 ? 0 : (opt.rng || Math.random)() * opt.noise); if (v > top) { top = v; best = x.m; score = x.v; } } }
    return { move: best, score, depth, nodes, ms: Date.now() - t0 };
  }
  const think = (pos, level, rng) => search(pos, Object.assign({ rng }, LEVELS[level]));
  return { K, Q, B, N, R, P, START, Pos, LEVELS, search, think, row, col, from, to, promo };
});
