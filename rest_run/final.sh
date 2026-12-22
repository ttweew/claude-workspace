#!/bin/bash
# 新舊兩版網站，五份資料的報告都重算（old_*、F_*），兩邊同時各跑一條
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; T=$S/rest_run/trial; M=$S/datasets/mmfit
one() { cd $1; p=$2
  node tools/mendeley.mjs $S/datasets/mendeley/rec --out $T/${p}_mendeley.md
  node tools/ec3d.mjs $S/ec3d-data/ec3d.json --out $T/${p}_ec3d.md
  node tools/alexgym.mjs $S/datasets/alexgym --out $T/${p}_alex.md
  node tools/zenodo-squat.mjs $S/datasets/zenodo_squat_18859797/data --out $T/${p}_zen.md
  node tools/mmfit.mjs $M/labels $M/rec_ab --out $T/${p}_mm_pushups.md
  node tools/mmfit.mjs $M/labels $M/rec2_ab --exercise lunges --out $T/${p}_mm_lunges.md; }
[ "$1" = both ] && { one $S/rest_run/site old > /dev/null 2>&1 & }
one /home/user/claude-workspace F > $T/F.log 2>&1
wait; echo final done
