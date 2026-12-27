#!/bin/bash
# 等瀏覽器測試跑完 → 切照片 → 原樣、打馬賽克各跑一次（PREREG_face.md）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/live_exp; export NODE_PATH=/opt/node22/lib/node_modules PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium
until [ "$(grep -c '第 [123] 組' $S/auto_flake/full/refind230.log)" = 3 ]; do sleep 5; done; cat $S/auto_flake/full/refind230.log; date +%H:%M:%S
cut() { mkdir -p frames_mm/$1; [ -n "$(ls frames_mm/$1 | head -1)" ] || ffmpeg -v error -threads 1 -i $S/datasets/mmfit/clips2/$1.mp4 -vf fps=15 -q:v 4 frames_mm/$1/%05d.jpg; }; export -f cut; export S
xargs -a face_list.txt -P 4 -I{} bash -c 'cut {}'; du -sh frames_mm; date +%H:%M:%S
for p in 0 1 2 3; do (node mosaic.mjs face_list.txt eng/face_raw $p 4 off; BOX=facebox node mosaic.mjs face_list.txt eng/face_mosaic $p 4 off) > facerun_$p.log 2>&1 & done; wait; date +%H:%M:%S; ls eng/face_raw eng/face_mosaic | grep -c json
