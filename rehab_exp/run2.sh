#!/bin/bash
# run.sh <工作清單> <輸出資料夾> <同時幾個> [lite|full]：低優先順序跑完全部
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/rehab_exp; export NODE_PATH=/opt/node22/lib/node_modules
for p in $(seq 0 $(($3-1))); do nice -n 15 node mp2.mjs $1 $2 $p $3 ${4:-lite} 2>&1 & done; wait; echo 跑完了 $(ls $2 | wc -l) 個
