#!/bin/bash
# 第二部分：lite、full 各一個程序、低優先順序；最後轉成專案工具讀的格式
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets/coco_kp; cd $S/angle_exp; export NODE_PATH=/opt/node22/lib/node_modules
for m in "$@"; do nice -n 19 node coco.mjs $S/wt_review $m 0 1 $D/bent.json $D/img_bent out/bent_$m.json 2>&1 | tail -1
node -e "const fs=require('fs');const r=JSON.parse(fs.readFileSync('out/bent_$m.json')).out;for(const v of Object.values(r))if(v){v.view=v.view.view;v.points=v.pts;delete v.pts;}fs.writeFileSync('$S/datasets/coco/bent-$m.json',JSON.stringify(r));"; done; echo 好了
