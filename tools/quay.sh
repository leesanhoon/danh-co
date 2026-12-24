#!/bin/bash
# bash tools/quay.sh <thư mục> : mở Chrome tạm trên máy nhà (chỉ khi Hoon không dùng), quay và đo, rồi dọn
set -u; S=~/.hermes/skills/creative/browser-game-prototyping/scripts; out=$1; mkdir -p "$out"; cd "$(dirname "$0")/.."
ps() { timeout 90 ssh -n gamepc "powershell -NoProfile -ExecutionPolicy Bypass -File webgame-chrome.ps1 $1" | tr -d '\r'; }
timeout 60 scp -q $S/webgame-chrome.ps1 $S/gamepc-presence.ps1 gamepc: || { echo "không nối được máy nhà"; exit 2; }
r=$(ps start); echo "chrome: $r"; case "$r" in *READY*) ;; *) exit 3;; esac
python3 -m http.server 8197 --bind 127.0.0.1 -d game >/dev/null 2>&1 & w=$!
ssh -N -o ExitOnForwardFailure=yes -L 19333:127.0.0.1:9333 -R 8197:127.0.0.1:8197 gamepc & t=$!
trap 'kill $t $w 2>/dev/null; ps stop' EXIT
for i in $(seq 20); do curl -s -m 2 http://127.0.0.1:19333/json/version >/dev/null && break; sleep .5; done
timeout 540 node tools/quay.cjs "$out" "${2:-}"
