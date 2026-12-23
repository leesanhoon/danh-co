/* Máy nghĩ ở luồng riêng để hình không khựng */
importScripts('xiangqi.js' + self.location.search);
onmessage = e => { const { id, moves, level } = e.data, p = new XQ.Pos(); for (const m of moves) p.make(m); const r = XQ.think(p, level); postMessage({ id, move: r && r.move, score: r && r.score, depth: r && r.depth }); };
