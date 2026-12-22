#!/bin/bash
# 研究成果頁（#38）：用現在的程式把五份公開資料重算一次（一次一個、最低優先權，不影響正在跑的回歸測試）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
R=$S/results_run; D=$S/datasets; cd $S/wt_results || exit 1
t() { local name=$1; shift; local a=$(date +%s); nice -n 19 "$@" > $R/$name.log 2>&1; echo "$name exit $? $(( $(date +%s) - a ))s"; }
t ec3d node tools/ec3d.mjs $S/ec3d-data2/ec3d.json --out $R/ec3d.md
t zenodo node tools/zenodo-squat.mjs $D/zenodo_squat_18859797/data --out $R/zenodo.md
t alex node tools/alexgym.mjs $D/alexgym --out $R/alex.md
t mm_push node tools/mmfit.mjs $D/mmfit/labels $D/mmfit/rec --out $R/mm_push.md
t mm_squat node tools/mmfit.mjs $D/mmfit/labels $D/mmfit/rec2 --exercise squats --out $R/mm_squat.md
t mm_lunge node tools/mmfit.mjs $D/mmfit/labels $D/mmfit/rec2 --exercise lunges --out $R/mm_lunge.md
t mendeley node tools/mendeley.mjs $D/mendeley/rec --out $R/mendeley.md
echo done
