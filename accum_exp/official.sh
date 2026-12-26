# 正式重做：資料表 → 模型（docs/activity.md「怎麼重跑」的兩個指令）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets; cd $S/wt_split
node tools/real-activity.mjs --sets $D/mmfit/rec,$D/mmfit/rec2 --rests $D/mmfit_rest/rec --clips $S/rest_run/clips.json --mendeley $D/mendeley/rec --sim --rows tools/data/activity-rows.json > $S/accum_exp/official_rows.txt 2>&1 &&
node tools/train-activity.mjs --synthetic A,B,C,D,E,F,G,H --test I,J,K --real tools/data/activity-rows.json --folds --module js/analysis/activity-model.js > $S/accum_exp/official_train.txt 2>&1; echo "結束 $?" >> $S/accum_exp/official_train.txt
