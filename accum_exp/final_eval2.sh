S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; A=$S/act_exp; X=$S/accum_exp
bash $S/split_exp/exam_new.sh even > $S/split_exp/exam_even3.txt; bash $S/split_exp/exam_new.sh odd > $S/split_exp/exam_odd3.txt
(cd $S/wt_split && node tools/rehab24.mjs $S/datasets/rehab24 --out $S/split_exp/r24_fin3.md > $S/split_exp/r24_fin3.log 2>&1) &
for s in 1 2; do bash $A/evalseed.sh $S/wt_split $S/wt_split/tools/data/activity-rows.json fin3 $s; done
wait
for s in 3 4 5; do bash $A/evalseed.sh $S/wt_split $S/wt_split/tools/data/activity-rows.json fin3 $s; done
for s in 1 2 3 4 5; do echo $s; done | xargs -P4 -n1 bash -c 'node '$X'/daily.mjs '$S'/t_get '$A'/fin3_s$0_all.json > '$X'/daily_fin3_$0.txt; node '$X'/getup_sim.mjs '$S'/t_get '$A'/fin3_s$0_all.json > '$X'/getup_fin3_$0.txt'
echo finished > $X/final_eval2.done
