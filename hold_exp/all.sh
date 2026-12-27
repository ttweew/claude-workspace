#!/bin/bash
# 改了棒式以後要重算的：五份公開資料的報告、總表的大數字、AI 考真人。all.sh <專案> <輸出資料夾>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets; W=$1; O=$2; mkdir -p $O; cd $W || exit 1
E="--ec3d $S/ec3d-data2/ec3d.json --zenodo $D/zenodo_squat_18859797/data --alex $D/alexgym --mendeley $D/mendeley/rec --rehab24 $D/rehab24"
node tools/totals.mjs $E --mmfit $D/mmfit/labels $D/mmfit/rec $D/mmfit/rec2 --rest $D/mmfit_rest/rec $S/rest_run/clips.json --out $O/totals.md > $O/totals.log 2>&1; echo "totals $?"
node tools/ai-exam.mjs $E --out $O/exam.md > $O/exam.log 2>&1; echo "exam $?"
