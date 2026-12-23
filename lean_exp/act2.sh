#!/bin/bash
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets; W=$1; O=$2; cd $W || exit 1
a=$(date +%s); nice -n 15 node tools/real-activity.mjs --sets $D/mmfit/rec,$D/mmfit/rec2 --rests $D/mmfit_rest/rec --clips $S/rest_run/clips.json --mendeley $D/mendeley/rec --sim --rows tools/data/activity-rows.json > $O/rows_act2.log 2>&1; echo "rows $? $(( $(date +%s) - a ))s"
nice -n 15 node tools/train-activity.mjs --synthetic A,B,C,D,E,F,G,H --test I,J,K --real tools/data/activity-rows.json --folds --module js/analysis/activity-model.js > $O/train_act2.log 2>&1; echo "train $? $(( $(date +%s) - a ))s"
nice -n 19 bash $S/act_exp/evalall.sh $W $W/tools/data/activity-rows.json clean2 > $O/evalall2.txt 2>&1; echo "eval $? $(( $(date +%s) - a ))s"
