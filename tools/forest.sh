#!/bin/bash
# Cần: tools/npm i; assets-src/eztree (mã nguồn EZ-Tree src/lib và ảnh lá, vỏ)
set -e
cd "$(dirname "$0")/.."
for l in oak ash pine; do ffmpeg -v error -y -i assets-src/eztree/$l.png -vf "format=rgba,scale=512:512" -c:v libwebp -quality 82 assets-src/eztree/${l}_la.webp; done
for b in Bark001 Bark007 Bark012; do for k in "Color col" "NormalGL nor"; do set -- $k; ffmpeg -v error -y -i assets-src/eztree/${b}_$1.jpg -vf scale=512:512 -c:v libwebp -quality 80 assets-src/eztree/${b}_$2.webp; done; done
NODE_PATH=tools/node_modules tools/node_modules/.bin/esbuild tools/forest.mjs --bundle --platform=node --format=cjs --outfile=assets-src/eztree/forest.cjs --log-level=warning
node assets-src/eztree/forest.cjs
