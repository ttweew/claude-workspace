#!/bin/bash
# 模型重新訓練好以後：報告重算（AI 那幾節會變）、AI 加真人前後的比較、每次留一位的分數。bash after.sh <專案> <輸出資料夾> <等哪一個檔出現 all done>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets; W=$1; O=$2; WAIT=$3; cd $W || exit 1
until grep -q "all done" $WAIT; do sleep 5; done
t() { local n=$1; shift; local a=$(date +%s); nice -n 15 "$@" > $O/$n.log 2>&1; echo "$n exit $? $(( $(date +%s) - a ))s"; }
Z=$D/zenodo_squat_18859797/data; E=$S/ec3d-data2/ec3d.json
t mendeley node tools/mendeley.mjs $D/mendeley/rec --out $O/mendeley.md
t alex node tools/alexgym.mjs $D/alexgym --out $O/alex.md
t ec3d node tools/ec3d.mjs $E --out $O/ec3d.md
t zenodo node tools/zenodo-squat.mjs $Z --out $O/zenodo.md
t mm_push node tools/mmfit.mjs $D/mmfit/labels $D/mmfit/rec --out $O/mm_push.md
t mm_squat node tools/mmfit.mjs $D/mmfit/labels $D/mmfit/rec --exercise squats --out $O/mm_squat.md
t mm_lunge node tools/mmfit.mjs $D/mmfit/labels $D/mmfit/rec --exercise lunges --out $O/mm_lunge.md
t realmix node tools/real-mix.mjs $D/mendeley/rec --mmfit $D/mmfit/rec,$D/mmfit/rec2 --alex $D/alexgym --zenodo $Z --ec3d $E --out $O/realmix.md
t loso node $S/score_exp/loso.mjs $W $O/loso.json
echo after done
