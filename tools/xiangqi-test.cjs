// node tools/xiangqi-test.cjs : đếm nước đi so với số chuẩn, thử luật riêng, cho máy đấu máy
const X = require('../game/xiangqi.js'); let bad = 0;
const t = (n, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? 'ĐẠT ' : 'SAI ', n, ok ? '' : `được ${JSON.stringify(got)}, cần ${JSON.stringify(want)}`); };
const sq = (r, c) => r * 9 + c, mv = (a, b) => a * 90 + b;
const p = new X.Pos();
[44, 1920, 79666, 3290240].forEach((n, i) => { const s = Date.now(); t(`thế đầu, sâu ${i + 1} (${n})`, p.perft(i + 1), n); if (i === 3) console.log('   ', Date.now() - s, 'ms'); });
t('fen đi về giống nhau', new X.Pos(p.fen()).fen(), X.START);
t('hai tướng đối mặt là bị chiếu', new X.Pos('4k4/9/9/9/9/9/9/9/9/4K4 w').inCheck(1), true);
t('không được rời quân chắn giữa hai tướng', new X.Pos('4k4/9/9/9/4R4/9/9/9/9/4K4 w').moves(sq(4, 4)).every(s => s % 9 === 4), true);
t('mã bị cản', new X.Pos('3k5/9/9/9/4P4/4H4/9/9/9/5K3 w').moves(sq(5, 4)).length, 6);
t('tượng bị cản và không qua sông', new X.Pos('3k5/9/9/9/9/2E6/3P5/9/9/5K3 w').moves(sq(5, 2)), [sq(7, 0)]);
t('pháo cần đúng một ngòi', new X.Pos('3k5/9/r8/9/p8/9/9/C8/9/5K3 w').moves(sq(7, 0)).includes(sq(2, 0)), true);
t('chiếu bí', new X.Pos('3k5/R8/1R7/9/9/9/9/9/9/4K4 w').result(), null);
{ const q = new X.Pos('3k5/R8/1R7/9/9/9/9/9/9/4K4 w'); q.make(mv(sq(2, 1), sq(0, 1))); t('xe đôi chiếu bí đen', q.result(), { win: 1, why: 'chieubi' }); }
{ const q = new X.Pos('3k5/R8/1R7/9/9/9/9/9/9/4K4 w'); for (let l = 2; l < 5; l++) { const r = X.think(q, l, () => 0.5); q.make(r.move); t(`mức ${l} tìm ra nước chiếu bí`, (q.result() || {}).win, 1); q.undo(); } }
{ const q = new X.Pos('3k5/9/9/9/9/9/9/9/R8/4K4 w'), a = sq(8, 0), b = sq(8, 3), c = sq(8, 0);
  // xe chiếu dài: d8 chiếu, tướng né, xe theo
  const cyc = [mv(sq(8, 0), sq(8, 3)), mv(sq(0, 3), sq(0, 4))]; let r = null;
  const s = new X.Pos('3k5/9/9/9/9/9/9/9/3R5/5K3 b'); const L = [mv(sq(0, 3), sq(0, 4)), mv(sq(8, 3), sq(8, 4)), mv(sq(0, 4), sq(0, 3)), mv(sq(8, 4), sq(8, 3))];
  for (let i = 0; i < 12 && !r; i++) { if (!s.isLegal(L[i % 4])) { r = 'nước sai ' + i; break; } s.make(L[i % 4]); r = s.result(); }
  t('chiếu dài thì bên chiếu thua', r, { win: -1, why: 'chieudai' }); }
{ const s = new X.Pos(), L = [mv(sq(9, 0), sq(8, 0)), mv(sq(0, 0), sq(1, 0)), mv(sq(8, 0), sq(9, 0)), mv(sq(1, 0), sq(0, 0))]; let r = null, i = 0; for (; i < 20 && !r; i++) { s.make(L[i % 4]); r = s.result(); } t('lặp lại 3 lần không chiếu thì hoà', [r, i], [{ win: 0, why: 'laplai' }, 8]); }
if (process.argv[2] !== 'nhanh') {
  let s = 7; const rng = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (const [lo, hi] of [[0, 2], [1, 3]]) { let w = 0, d = 0, n = 4;
    for (let g = 0; g < n; g++) { const q = new X.Pos(), hiSide = g % 2 ? -1 : 1; let r = null, k = 0; while (!(r = q.result()) && k++ < 200) q.make(X.search(q, { ...X.LEVELS[q.side === hiSide ? hi : lo], ms: q.side === hiSide ? 400 : 200, rng }).move); if (!r || !r.win) d++; else if (r.win === hiSide) w++; }
    console.log(`mức ${hi} gặp mức ${lo}: thắng ${w}, hoà/chưa xong ${d}, thua ${n - w - d}`); }
  for (let l = 0; l < 5; l++) { const r = X.think(new X.Pos(), l); console.log(X.LEVELS[l].name, 'sâu', r.depth, 'xét', r.nodes, 'thế,', r.ms, 'ms'); }
}
console.log(bad ? `${bad} LỖI` : 'TẤT CẢ ĐẠT'); process.exit(bad ? 1 : 0);
