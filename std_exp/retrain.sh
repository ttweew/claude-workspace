#!/bin/bash
# 重做認動作的資料表和兩個模型：bash retrain.sh 專案
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets; cd $1 || exit 1
( node tools/train.mjs --synthetic A,B,C,D,E,F,G,H --real tools/data/mendeley-rows.json,tools/data/mmfit-rows.json --yolo tools/data/yolo-rows.json --cv --module js/analysis/ai-model.js > $S/std_exp/train_ai.log 2>&1; echo "ai $?" ) &
( [ -n "$SKIP_ROWS" ] || node tools/real-activity.mjs --sets $D/mmfit/rec,$D/mmfit/rec2 --rests $D/mmfit_rest/rec --clips $S/rest_run/clips.json --mendeley $D/mendeley/rec --sim --rows tools/data/activity-rows.json > $S/std_exp/rows_act.log 2>&1; echo "rows $?"
  node tools/train-activity.mjs --synthetic A,B,C,D,E,F,G,H --test I,J,K --real tools/data/activity-rows.json --folds --module js/analysis/activity-model.js > $S/std_exp/train_act.log 2>&1; echo "act $?" ) &
wait; git diff --stat -- tools/data js/analysis/ai-model.js js/analysis/activity-model.js
