# 考雙數的人（定案以後只考一次）：現在網站的模型（wt_rehab）、新的（wt_split 正式重做的）。計次的程式兩邊都用新的，只差模型
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; W=$S/wt_split; WHO=$1; O=$S/split_exp/exam_$WHO; mkdir -p $O
node -e "const f=process.argv[1];import(f).then(m=>require('fs').writeFileSync(process.argv[2],JSON.stringify(m.default)))" $S/wt_rehab/js/analysis/activity-model.js $S/act_exp/site_old.json
node -e "const f=process.argv[1];import(f).then(m=>require('fs').writeFileSync(process.argv[2],JSON.stringify(m.default)))" $W/js/analysis/activity-model.js $S/act_exp/site_new.json
for m in old new; do for e in 3 5; do node $S/split_exp/auto24.mjs $W $e $WHO $S/act_exp/site_$m.json > $O/${m}_$e.txt & done; wait; for e in 4 6; do node $S/split_exp/auto24.mjs $W $e $WHO $S/act_exp/site_$m.json > $O/${m}_$e.txt & done; wait; done
for e in 5 3 4 6; do for m in old new; do echo "== 動作 $e $m"; cut -c1-230 $O/${m}_$e.txt; done; done
