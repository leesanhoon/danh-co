// node tools/chess-test.cjs [nhanh]: kiểm luật cờ vua bằng số thế cờ chuẩn (perft), hoà, phong cấp, máy đánh
const C = require('../game/chess.js'); let bad = 0; const fast = process.argv[2] === 'nhanh';
const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ĐẠT ' : 'SAI ', n, x); };
const sq = s => (8 - +s[1]) * 8 + 'abcdefgh'.indexOf(s[0]), mv = u => sq(u.slice(0, 2)) * 64 + sq(u.slice(2, 4)) + (u[4] ? '.kqbnrp'.indexOf(u[4]) * 4096 : 0);
const PERFT = [
  ['thế khai cuộc', C.START, [20, 400, 8902, 197281]],
  ['kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862, 4085603]],
  ['tàn cuộc xe tốt', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238, 674624]],
  ['phong cấp', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467, 422333]],
  ['thế 5', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379, 2103487]],
  ['thế 6', 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', [46, 2079, 89890]],
];
for (const [n, f, l] of PERFT) l.forEach((want, i) => { if (fast && want > 1e5) return; const p = new C.Pos(f), a = p.fen(), h = [p.h1, p.h2, p.mg, p.eg, p.ph].join(), got = p.perft(i + 1); ok(`${n} sâu ${i + 1}`, got === want && p.fen() === a && [p.h1, p.h2, p.mg, p.eg, p.ph].join() === h, got + (got === want ? '' : ' cần ' + want)); });
const play = (f, l) => { const p = new C.Pos(f); for (const u of l.split(' ').filter(Boolean)) { if (!p.isLegal(mv(u))) throw new Error('nước sai ' + u + ' ' + p.fen()); p.make(mv(u)); } return p; };
const why = p => { const r = p.result(); return r && r.win + r.why; };
ok('chiếu hết nhanh nhất', why(play(C.START, 'f2f3 e7e5 g2g4 d8h4')) === '-1chieubi');
ok('hết nước mà không bị chiếu là hoà', why(new C.Pos('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')) === '0hetnuoc');
ok('lặp 3 lần là hoà', why(play(C.START, 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8')) === '0laplai');
ok('lặp 2 lần thì chưa hoà', why(play(C.START, 'g1f3 g8f6 f3g1 f6g8')) === null);
ok('50 lượt không ăn quân là hoà', why(play('4k3/8/8/8/8/8/8/R3K3 w - - 99 80', 'a1a2')) === '0-50nuoc'.replace('-', ''));
for (const [n, f, v] of [['vua với vua', '4k3/8/8/8/8/8/8/4K3', true], ['vua mã với vua', '4k3/8/8/8/8/8/8/4KN2', true], ['tượng cùng màu ô', '4kb2/8/8/8/8/8/8/2B1K3', true], ['tượng khác màu ô', '2b1k3/8/8/8/8/8/8/2B1K3', false], ['còn một tốt', '4k3/8/8/8/8/8/P7/4K3', false]]) ok('không đủ quân: ' + n, new C.Pos(f + ' w - - 0 1').bare() === v);
{ const p = play(C.START, 'e2e4 a7a6 e4e5 d7d5'), i = p.info(mv('e5d6')); ok('bắt tốt qua đường', p.isLegal(mv('e5d6')) && i.ep && i.cap === sq('d5') && (p.make(mv('e5d6')), !p.b[sq('d5')])); }
{ const p = new C.Pos('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'), i = p.info(mv('e1g1')); p.make(mv('e1g1')); ok('nhập thành', i.rook + '' === [sq('h1'), sq('f1')] + '' && p.b[sq('f1')] === C.R && p.cr === 12); }
ok('không nhập thành qua ô bị chiếu', !new C.Pos('4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1').isLegal(mv('e1g1')));
ok('phong cấp có 4 lựa chọn', new C.Pos('8/P6k/8/8/8/8/8/K7 w - - 0 1').legal().filter(m => C.promo(m)).length === 4);
// Máy đánh
const best = (f, ms = 3000) => { const r = C.search(new C.Pos(f), { depth: 8, ms, noise: 0 }); return 'abcdefgh'[C.from(r.move) & 7] + (8 - (C.from(r.move) >> 3)) + 'abcdefgh'[C.to(r.move) & 7] + (8 - (C.to(r.move) >> 3)); };
ok('máy thấy chiếu hết 1 nước', best('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1') === 'a1a8');
{ const r = C.search(new C.Pos('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1'), { depth: 6, ms: 3000, noise: 0 }); ok('máy ăn f7 chiếu hết', C.to(r.move) === sq('f7') && r.score > 29000); }
{ const r = C.search(new C.Pos('kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1'), { depth: 6, ms: 5000, noise: 0 }); ok('máy giải bài chiếu hết 2 nước', r.score === 29997, JSON.stringify(r)); }
let sd = 7; const rng = () => (sd = sd * 16807 % 2147483647) / 2147483647, N = fast ? 4 : 12; let win = 0;
for (let g = 0; g < N; g++) { const p = new C.Pos(), hi = g % 2 ? -1 : 1; let r = null; for (let i = 0; i < 300 && !(r = p.result()); i++) { const o = p.side === hi ? { depth: 3, ms: 400, noise: 8, rng } : { depth: 1, ms: 200, noise: 120, rng }; p.make(C.search(p, o).move); } win += r ? r.win === hi ? 1 : r.win ? 0 : .5 : .5; }
ok('mức cao thắng mức thấp', win / N > .8, win + '/' + N);
{ const r = C.think(new C.Pos(), 4); ok('mức rất khó nghĩ đủ sâu', r.depth >= 6, JSON.stringify(r)); }
console.log(bad ? bad + ' LỖI' : 'TẤT CẢ ĐẠT'); process.exit(bad ? 1 : 0);
