#!/bin/bash
# rows.sh <專案> <輸出資料夾>：AI 的三個資料表重做，和專案裡的比
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $1; O=$2; mkdir -p $O; M=$S/datasets/mendeley/rec; F=$S/datasets/mmfit/rec,$S/datasets/mmfit/rec2
nice -n 5 node tools/real-mix.mjs $M --rows $O/mendeley-rows.json > $O/m.log 2>&1 & nice -n 5 node tools/real-mix.mjs --mmfit $F --rows $O/mmfit-rows.json > $O/f.log 2>&1 & nice -n 5 node tools/real-mix.mjs $M --mmfit $F --yolo --rows $O/yolo-rows.json > $O/y.log 2>&1 & wait
for f in mendeley mmfit yolo; do cmp -s $O/$f-rows.json tools/data/$f-rows.json && echo "$f 一樣" || echo "$f 不一樣 $(wc -c < tools/data/$f-rows.json) → $(wc -c < $O/$f-rows.json)"; done
