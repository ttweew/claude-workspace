# 快的比較：訓練四份＋全部，用存好的特徵考（不重跑骨架）＋ EC3D、ALEX。bash quickseed.sh <專案> <資料表> <代號> <種子>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/act_exp; W=$1; R=$2; T=$3_s$4; export SEED=$4 DEPTH=${DEPTH:-10} LEAF=${LEAF:-12}
(for k in 0 1 2 3; do node folds_s.mjs $W $R $k $S/act_exp/${T}_$k.json & done; wait; node folds_s.mjs $W $R all $S/act_exp/${T}_all.json) > /dev/null
(node $S/accum_exp/rule1.mjs $W $T odd > $S/accum_exp/q_$T.txt & node ext2.mjs $W $S/act_exp/${T}_all.json > $S/accum_exp/e_$T.txt & wait)
