#!/bin/bash
# 其他三個模型，一個接一個跑（低優先順序）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets/coco_kp; cd $S/angle_exp; export NODE_PATH=/opt/node22/lib/node_modules
for m in "$@"; do for p in 0 1 2; do nice -n 19 node coco.mjs $S/wt_review $m $p 3 $D/people.json $D/img out/${m}_$p.json 2>&1 | tail -1 & done; wait; done
