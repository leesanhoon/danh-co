// node tools/up-test.cjs [nhanh] : luật cờ tướng úp, chuyện ai được biết gì, máy đấu máy
const U = require('../game/up.js'); let bad = 0;
const t = (n, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? 'ĐẠT ' : 'SAI ', n, ok ? '' : `được ${JSON.stringify(got)}, cần ${JSON.stringify(want)}`); };
const sq = (r, c) => r * 9 + c, mv = (a, b) => a * 90 + b; let sd = 7; const rng = () => (sd = sd * 16807 % 2147483647) / 2147483647;
t('fen đi về giống nhau', new U.Pos().fen(), U.START);
{ const p = new U.Pos(), d = Array.from(new (require('../game/xiangqi.js').Pos)().b, Math.abs); let n = 0; for (const m of p.legal()) { p.make(p.fill(m, d)); n += p.legal().length; p.undo(); } t('chia đúng chỗ thì hai nước đầu như cờ tướng', n, 1920); }
{ const d = U.deal(rng); for (const s of [1, -1]) t('chia đủ 15 quân bên ' + s, U.HOME[s].map(q => d[q]).sort(), U.SET.slice().sort()); }
{ const p = new U.Pos(), d = U.deal(rng); d[sq(7, 1)] = U.A; d[sq(0, 1)] = U.R; let m = p.fill(mv(sq(7, 1), sq(0, 1)), d); t('pháo úp ăn mã úp là nước hợp lệ', p.isLegal(m), true); p.make(m); t('đi xong thì lật ra sĩ', p.b[sq(0, 1)], U.A);
  t('bên ăn biết ăn được xe', p.lost(1)[-1], [U.R]); t('bên mất không biết', p.lost(-1)[-1], [0]); t('gửi cho đen thì giấu quân bị ăn', [U.cap(U.view([m], -1)[0]), U.flip(U.view([m], -1)[0]), U.cap(U.view([m], 1)[0])], [0, U.A, U.R]);
  t('đi lại trả về quân úp', [p.undo() === m, p.fen()], [true, U.START]); }
t('sĩ đã lật đi khắp bàn', new U.Pos('3k5/9/9/9/4A4/9/9/9/9/5K3 w').moves(sq(4, 4)).length, 4);
t('sĩ úp chỉ đi trong cung', new U.Pos('3k5/9/9/9/9/9/9/9/9/3X1K3 w').moves(sq(9, 3)), [sq(8, 4)]);
t('tượng đã lật qua sông được', new U.Pos('3k5/9/9/9/9/2E6/9/9/9/5K3 w').moves(sq(5, 2)).length, 4);
t('sĩ chiếu được tướng', new U.Pos('3k5/4A4/9/9/9/9/9/9/9/5K3 b').inCheck(-1), true);
t('tượng chiếu được, bị cản thì không', [new U.Pos('3k5/9/5E3/9/9/9/9/9/9/5K3 b').inCheck(-1), new U.Pos('3k5/4p4/5E3/9/9/9/9/9/9/5K3 b').inCheck(-1)], [true, false]);
t('chỉ còn hai tướng thì hoà', new U.Pos('3k5/9/9/9/9/9/9/9/9/5K3 w').result(), { win: 0, why: 'hetquan' });
t('còn sĩ tượng thì đánh tiếp', new U.Pos('3k5/9/9/9/9/9/9/9/3A5/5K3 w').result(), null);
// Đi bừa: băm, điểm và quân phải khớp sau khi đi rồi rút hết; máy đoán không được trái điều đã lộ
{ let ok = true, g2 = true; for (let g = 0; g < 60; g++) { const p = new U.Pos(), d = U.deal(rng); let n = 0; while (n < 150 && !p.result()) { const l = p.legal(); p.make(p.fill(l[rng() * l.length | 0], d)); n++; }
    const q = new U.Pos(p.fen()); if (q.h1 !== p.h1 || q.sc !== p.sc) ok = false; for (const s of [1, -1]) { const e = U.guess(p, s, rng); p.b.forEach((x, i) => { }); for (let i = 0; i < p.st.length; i += 4) { const m = Math.floor(p.st[i] / 16); if (U.flip(m) && e[U.from(m)] !== U.flip(m)) g2 = false; } for (const k of [1, -1]) if (JSON.stringify(U.HOME[k].map(i => e[i]).sort()) !== JSON.stringify(U.SET.slice().sort())) g2 = false; }
    while (p.st.length) p.undo(); const z = new U.Pos(); if (p.fen() !== U.START || p.h1 !== z.h1 || p.h2 !== z.h2 || p.sc !== z.sc) ok = false; } t('60 ván bừa: đi rồi rút khớp hết', ok, true); t('cách đoán luôn hợp với quân đã lộ', g2, true); }
// Máy không nhìn trộm: hai cách chia khác nhau, cùng thông tin thì ra cùng nước
{ const mk = d => { const p = new U.Pos(); for (const m of [mv(sq(6, 0), sq(5, 0)), mv(sq(3, 0), sq(4, 0))]) p.make(p.fill(m, d)); return p; }, a = U.deal(rng), b = U.deal(rng); for (const s of [sq(6, 0), sq(3, 0)]) { const j = b.findIndex((x, i) => x === a[s] && (i < 45) === (s < 45)); [b[s], b[j]] = [b[j], b[s]]; } const run = d => { sd = 99; return U.search(mk(d), { depth: 2, ms: 1e9, n: 4, noise: 0, rng }).move; }; t('máy không nhìn trộm quân úp', run(a), run(b)); }
{ const p = new U.Pos('3k5/R8/1R7/9/9/9/9/9/9/4K4 w'); t('máy tìm ra nước chiếu bí', (p.make(U.XQmove || require('../game/xiangqi.js').search(p, { depth: 3, ms: 2000 }).move), p.result()), { win: 1, why: 'chieubi' }); }
if (process.argv[2] !== 'nhanh') {
  for (const [lo, hi] of [[0, 2], [1, 3]]) { let w = 0, dr = 0, L = 0; for (let g = 0; g < 6; g++) { const p = new U.Pos(), d = U.deal(rng), hs = g % 2 ? -1 : 1; let r = null, k = 0; while (!(r = p.result()) && k++ < 220) { const l = p.side === hs ? hi : lo; p.make(p.fill(U.search(p, { ...U.LEVELS[l], ms: l === hi ? 500 : 200, rng }).move, d)); } if (!r || !r.win) dr++; else r.win === hs ? w++ : L++; } console.log(`mức ${hi} gặp mức ${lo}: thắng ${w}, hoà/chưa xong ${dr}, thua ${L}`); }
  for (let l = 0; l < 5; l++) { const r = U.think(new U.Pos(), l); console.log(U.LEVELS[l].name, 'sâu', r.depth, r.ms, 'ms'); }
}
console.log(bad ? `${bad} LỖI` : 'TẤT CẢ ĐẠT'); process.exit(bad ? 1 : 0);
