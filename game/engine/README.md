# Bộ máy của mức "Siêu khó"

Cả ba phát hành theo GNU GPL v3 (`COPYING.txt`), không kèm bảo đảm nào.

- `stockfish.js`, `stockfish.wasm`: Stockfish.js 19.0.2, bản lite một luồng, giữ nguyên. Mã nguồn: https://github.com/nmrugg/stockfish.js (thẻ v19.0.2).
- `kuihuafish.js`, `kuihuafish.wasm`: KuihuaFish, bản sửa của Pikafish, lấy từ gói npm `xiaokuihua-engine-xiangqi` 1.0.1, giữ nguyên. Mã nguồn và bản vá: `kuihuafish-SOURCE.md`. `xiangqi-net.data`: mạng đánh giá, CC0 (`NNUE-LICENSE.md`).
- `pikajieqi.js`, `pikajieqi.wasm`: PikaJieQi, https://github.com/brianhliou/pikafish-jieqi-wasm, commit bcc83f88ee18760e60903d1a3aaa61ef6f70f2c9, thêm `pikajieqi-motluong.patch` (bỏ luồng phụ để chạy trên trang tĩnh). Biên dịch: `git apply` bản vá rồi `docker run --rm -v "$PWD:/src" -w /src emscripten/emsdk:3.1.74 bash wasm/build.sh`.
