S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
for s in 1 2 3 4 5; do bash $S/act_exp/evalseed.sh $S/wt_split $S/wt_split/tools/data/activity-rows.json last $s; done
(cd $S/wt_split && node tools/rehab24.mjs $S/datasets/rehab24 --out $S/split_exp/r24_last.md > $S/split_exp/r24_last.log 2>&1)
echo finished > $S/accum_exp/final_eval.done
