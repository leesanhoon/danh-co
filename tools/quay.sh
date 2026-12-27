#!/bin/bash
# bash tools/quay.sh <thư mục> : mở Chrome tạm trên máy nhà (chỉ khi Hoon không dùng), quay và đo, rồi dọn
set -u; S=~/.hermes/skills/creative/browser-game-prototyping/scripts; out=$1; mkdir -p "$out"; cd "$(dirname "$0")/.."
ps() { timeout 60 ssh -n gamepc "powershell -NoProfile -ExecutionPolicy Bypass -File webgame-chrome.ps1 $1" | tr -d '\r'; }
# Máy vừa thức dậy thì mạng còn chập chờn: thử lại vài lần
noi=; for lan in 1 2 3 4 5; do timeout 30 scp -q -o ConnectTimeout=10 $S/webgame-chrome.ps1 $S/gamepc-presence.ps1 gamepc: && { noi=1; break; }; echo "chép lần $lan chưa được"; sleep 8; done
[ -n "$noi" ] || { echo "không nối được máy nhà"; exit 2; }
w= t= mo=
# Quay xong thì cho máy nhà ngủ lại (Garena và mic Maono giữ máy thức nên Windows không tự ngủ). Chưa mở được Chrome thì không đụng tới, vì có thể máy đang bận việc khác. Còn việc nữa: GIU_THUC=1
don() { kill ${g:-} $t $w 2>/dev/null; wait $t $w 2>/dev/null; ps stop; [ -n "$mo" ] && [ -z "${GIU_THUC:-}" ] && { sleep 3; ~/.local/bin/gamepc-sleep.sh; echo "cho ngu: $?"; }; }
trap 'r=$?; don; exit $r' EXIT # đặt trước khi mở, để mở lỗi vẫn dọn Chrome
r=$(ps "start${SONG_SONG:+ share ${MUC_NHO:-6500}}"); echo "chrome: $r"; # Máy vừa thức dậy thì lệnh mở có khi treo dù Chrome đã chạy: đã qua bước kiểm FREE mà cổng 9333 đang nghe, bộ canh người dùng đang chạy thì đi tiếp
case "$r" in *READY*) ;; *FREE*) k=$(timeout 40 ssh -n gamepc "powershell -NoProfile -Command \"if((Get-NetTCPConnection -LocalPort 9333 -State Listen -EA 0) -and ((Get-ScheduledTask WebGameWatch -EA 0).State -eq 'Running')){'MO'}\"" | tr -d '\r'); echo "kiem cong: ${k:-khong}"; [ "$k" = MO ] || exit 3;; *) exit 3;; esac
mo=1; python3 -m http.server 8197 --bind 127.0.0.1 -d game >/dev/null 2>&1 & w=$!
ssh -N -o ExitOnForwardFailure=yes -L 19333:127.0.0.1:9333 -R 8197:127.0.0.1:8197 gamepc & t=$!
for i in $(seq 20); do curl -s -m 2 http://127.0.0.1:19333/json/version >/dev/null && break; sleep .5; done
# SONG_SONG=1: Hoon đã đồng ý chạy lúc đang dùng máy. Bộ nhớ còn dưới 1,5 GB thì đóng Chrome thử ngay
if [ -n "${SONG_SONG:-}" ]; then (while sleep 8; do m=$(timeout 20 ssh -n gamepc "powershell -NoProfile -Command \"[int]((Get-CimInstance Win32_OperatingSystem).FreeVirtualMemory/1024)\"" | tr -dc 0-9); [ -n "$m" ] && [ "$m" -lt 1500 ] && { echo "THIEU BO NHO ${m}MB: dong Chrome thu"; ps stop; break; }; done) & g=$!; fi
timeout 540 node "${QUAY_JS:-tools/quay.cjs}" "$out" "${2:-}"
