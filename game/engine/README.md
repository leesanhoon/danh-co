# Bộ máy của mức "Siêu khó"

Cả ba phát hành theo GNU GPL v3 (`COPYING.txt`), không kèm bảo đảm nào.

- `stockfish.js`, `stockfish.wasm`: Stockfish.js 19.0.2, bản lite một luồng, giữ nguyên. Mã nguồn: https://github.com/nmrugg/stockfish.js (thẻ v19.0.2).
- `kuihuafish.js`, `kuihuafish.wasm`: KuihuaFish, bản sửa của Pikafish, lấy từ gói npm `xiaokuihua-engine-xiangqi` 1.0.1, giữ nguyên. Mã nguồn và bản vá: `kuihuafish-SOURCE.md`. `xiangqi-net.data`: mạng đánh giá, CC0 (`NNUE-LICENSE.md`).
- `abjchess.js`, `abjchess.wasm`, `abjchess-20261215.nnue`: AB-JChess của Huorongrong và Laoxu (Kouza), dựa trên jqe của Devin O'Keefe (MIT). Mã nguồn: https://github.com/lxsgx23/AB-JChess, commit a231caae033a26ebc4a493f3a6e604bc105761f0, thêm `abjchess-web.patch` (chạy một luồng, gọi từng lệnh UCI từ trang web). Mạng đánh giá lấy từ bản phát hành AB-JChess-20261215, giữ nguyên. Tác giả ghi: miễn phí, cấm bán lại. Biên dịch: `git apply` bản vá, vào `abjchess/src` rồi chạy bằng emscripten/emsdk:3.1.74:

```sh
em++ -std=c++20 -O3 -flto -DNDEBUG -ffp-contract=off -msimd128 -mssse3 -include nobmi.h -I. \
  tables.cpp position.cpp eval.cpp nnue_small.cpp hnnue.cpp threats.cpp search.cpp uci.cpp selfplay.cpp bitboard.cpp position_ref.cpp web.cpp -o abjchess.js \
  -sMODULARIZE=1 -sEXPORT_NAME=AbjChess -sENVIRONMENT=web,worker,node -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=134217728 \
  -sSTACK_SIZE=8388608 -sEXPORTED_RUNTIME_METHODS=cwrap,FS -sFORCE_FILESYSTEM=1
```
