#!/bin/bash
# Mendeley 清掉放錯的影片以後，全部重做：報告、三個資料表、AI 評分的模型、認動作的模型。bash recompute.sh <專案> <輸出資料夾>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets; W=$1; O=$2; mkdir -p $O; cd $W || exit 1
t() { local n=$1; shift; local a=$(date +%s); nice -n 15 "$@" > $O/$n.log 2>&1; echo "$n exit $? $(( $(date +%s) - a ))s"; }
t mendeley_before node tools/mendeley.mjs $D/mendeley/rec --out $O/mendeley_oldai.md
t rows_mend node tools/real-mix.mjs $D/mendeley/rec --rows tools/data/mendeley-rows.json
t rows_yolo node tools/real-mix.mjs $D/mendeley/rec --mmfit $D/mmfit/rec,$D/mmfit/rec2 --yolo --rows tools/data/yolo-rows.json
t train node tools/train.mjs --synthetic A,B,C,D,E,F,G,H --real tools/data/mendeley-rows.json,tools/data/mmfit-rows.json --yolo tools/data/yolo-rows.json --cv --module js/analysis/ai-model.js
t rows_act node tools/real-activity.mjs --sets $D/mmfit/rec,$D/mmfit/rec2 --rests $D/mmfit_rest/rec --clips $S/rest_run/clips.json --mendeley $D/mendeley/rec --sim --rows tools/data/activity-rows.json
t train_act node tools/train-activity.mjs --synthetic A,B,C,D,E,F,G,H --test I,J,K --real tools/data/activity-rows.json --folds --module js/analysis/activity-model.js
echo all done
