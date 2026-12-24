#!/usr/bin/env bash
# Vẽ ảnh khuôn mặt nhìn thẳng cho từng quân (Gemini, qua ~/douyin-vi/gen_image.py). Bỏ qua ảnh đã có.
OUT="$(cd "$(dirname "$0")/.." && pwd)/assets-src/mat"; mkdir -p "$OUT"
cd ~/douyin-vi && . .venv/bin/activate
BASE="Photorealistic game character face texture reference, perfectly frontal orthographic view, face centered and filling most of the square frame, head perfectly upright and symmetrical, eyes open looking straight at the camera, mouth closed, completely flat even shadowless lighting, no highlights, sharp skin pores, crisp clearly defined eyes with visible iris, well defined eyebrows, nose and lips, plain neutral grey background, no text, no watermark, no hands, square image. Subject: "
draw() { [ -s "$OUT/$1.png" ] && { echo "co san $1"; return; }; for i in 1 2 3; do python gen_image.py "$BASE$2" "$OUT/$1.png" && [ -s "$OUT/$1.png" ] && { echo "xong $1"; return; }; sleep 20; done; echo "HONG $1"; }
draw linh "a stern ancient Chinese foot soldier, man about 30, tanned skin, thick straight black eyebrows, short black moustache and small chin beard, bare head with hair pulled back, no helmet."
draw vua "a dignified ancient Chinese emperor, man about 50, light skin, strong black eyebrows, long thin black moustache and neat goatee, bare head with hair pulled back, no hat, no beads."
draw si "a handsome young ancient Chinese swordsman scholar, man about 25, fair skin, sharp sword-shaped black eyebrows, clean shaven, black hair pulled back off the face."
draw cv_vua "an old medieval European king, about 65, weathered skin with wrinkles, piercing blue eyes, bushy grey eyebrows, thick grey moustache and full grey beard, no crown."
draw cv_hau "a proud beautiful medieval European queen, about 30, fair skin, green eyes, thin arched auburn eyebrows, red lips, auburn hair pulled back off the face, no crown."
draw cv_tuong "a wise old wizard, about 75, wrinkled skin, bright grey-blue eyes, very bushy white eyebrows, long white moustache and white beard, no hat."
draw cv_tot "a tough medieval European town guard, man about 35, rugged skin, brown eyes, dark brown eyebrows, short dark stubble beard, bare head, no helmet."
ls -la "$OUT"
