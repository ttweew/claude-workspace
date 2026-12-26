S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; N=$1; W=$S/t_act${N#sp}
bash $S/split_exp/quick_d.sh $W $N; cp $S/act_exp/rows_$N.json $S/act_exp/rows_${N#sp}.json
for e in 3 4; do node $S/split_exp/auto24.mjs $W $e odd $S/act_exp/${N}_all.json & done | cut -c1-230; wait
for s in 1 2; do bash $S/split_exp/fold3.sh $S/act_exp/rows_${N#sp}.json ${N#sp} $s 40 & done; wait
