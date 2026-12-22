#!/bin/bash
# 虛擬鏡頭的影片 → 真的 MediaPipe lite、YOLO（模型對照頁）→ 骨架；4 個同時跑，先做走出畫面、4、5 公尺，最後 3 公尺
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; V=$S/datasets/mmfit_cam
L=$(ls $V/clips/out_*.mp4 $V/clips/away4_*.mp4 $V/clips/away5_*.mp4 | awk '{print (NR*7919)%104729, $0}' | sort -n | cut -d' ' -f2; ls $V/clips/away3_*.mp4)
for k in 0 1 2 3; do
  ( cd $S/mmfit_run; echo "$L" | awk -v k=$k 'NR % 4 == k' | xargs nice -n 10 node $S/rest_run/compare_run_cam.mjs $S/rest_run/site $V/rec ) > $S/flow_exp/cam_run_$k.log 2>&1 &
done; wait; echo "done $(ls $V/rec | grep -c _run.json)"
