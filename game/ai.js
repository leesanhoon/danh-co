/* Máy nghĩ ở luồng riêng để hình không khựng */
importScripts('xiangqi.js' + self.location.search, 'chess.js' + self.location.search, 'up.js' + self.location.search);
onmessage = e => { const { id, moves, level, co } = e.data, L = co === 'vua' ? CV : co === 'up' ? CU : XQ, p = new L.Pos(); for (const m of moves) p.make(m); const r = L.think(p, level); postMessage({ id, move: r && r.move, score: r && r.score, depth: r && r.depth }); };
