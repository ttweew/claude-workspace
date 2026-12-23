#!/bin/bash
# 三種大小各拍四張、拼成一張：bash sheets.sh <專案> <輸出資料夾（絕對路徑）>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
W=$1; O=$2; mkdir -p "$O"
q() { grep -v "agent-proxy\|unpkg\|If a host\|Use the Read" | cut -c1-600; }
(timeout 105 node $S/battle_exp/shots.mjs $W $O/l_ 844 390 2>&1 | q) &
(sleep 1; timeout 105 node $S/battle_exp/shots.mjs $W $O/p_ 390 844 2>&1 | q) &
(sleep 2; timeout 105 node $S/battle_exp/shots.mjs $W $O/s_ 568 320 2>&1 | q) &
wait
for k in l s p; do
  if [ $k != p ]; then F="[0][1]hstack[a];[2][3]hstack[b];[a][b]vstack"; else F="[0][1][2][3]hstack=4"; fi
  ffmpeg -y -loglevel error -i $O/${k}_1wait.png -i $O/${k}_2count.png -i $O/${k}_3race.png -i $O/${k}_4done.png -filter_complex "$F" $O/$k.png
done
