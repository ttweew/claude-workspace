# 換亂數種子重訓四份＋全部，考全部：bash evalseed.sh <專案> <資料表> <代號> <種子>（DEPTH=10 LEAF=12，TREES 可改）→ split_exp/seed_eval_<代號>_<種子>.txt
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/act_exp; W=$1; R=$2; T=$3_s$4; export SEED=$4 DEPTH=10 LEAF=12
O=$S/split_exp/seed_eval_$T.txt
(for k in 0 1 2 3; do node folds_s.mjs $W $R $k $S/act_exp/${T}_$k.json & done; wait; node folds_s.mjs $W $R all $S/act_exp/${T}_all.json) > /dev/null
(for i in 0 1 2 3; do node auto.mjs $W $S/act_exp/auto_${T}_$i.json $i 4 $S/act_exp/${T}_ & done; wait) > /dev/null 2>&1
{ python3 -I auto.py auto_$T; node ext2.mjs $W $S/act_exp/${T}_all.json; } > $O
