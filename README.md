# Đánh Cờ 3D

Cờ tướng 3D trên chiến trường và cờ vua 3D trong đại sảnh phù thuỷ: https://danhco.tanninh.id.vn (cờ úp: `?co=up`, cờ vua: `?co=vua`). Đánh với máy, hai người chung máy, hoặc mời bạn qua link.

- `game/`: trang tĩnh (GitHub Pages). `server/server.js`: phòng chơi qua mạng, cổng 8108.
- `npm test`: kiểm luật rồi chơi thật bằng trình duyệt ẩn.

Mẫu 3D: mint.gg và 3dassets.dev (CC0 1.0). Động tác: Quaternius Universal Animation Library (CC0). Trời, vân đá: Poly Haven (CC0). Chữ Hán: Noto Serif TC (OFL). Hình quân cờ vua: DejaVu Sans. Ảnh khuôn mặt quân cờ: vẽ bằng Gemini (`tools/draw-faces.sh`, `tools/faces.py`).

Mức "Siêu khó" dùng Stockfish (cờ vua), KuihuaFish/Pikafish (cờ tướng) và AB-JChess (cờ úp), đều GPL v3: xem `game/engine/README.md`. `tools/match.cjs`, `tools/match-web.cjs`: cho mức này đấu với mức "Rất khó".
