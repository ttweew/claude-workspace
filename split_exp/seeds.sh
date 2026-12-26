# 換亂數種子重訓，看差多少是運氣：bash seeds.sh <專案> <資料表> <代號> <種子>；考 EC3D、ALEX、REHAB24-6 單數的人（3 桌邊伏地挺身 4 抬腿 5 分腿蹲 6 深蹲）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; W=$1; R=$2; N=$3; K=$4; cd $S/act_exp; O=$S/split_exp/seed_${N}_$K.txt
SEED=$K DEPTH=10 LEAF=12 node folds_s.mjs $W $R all $S/act_exp/${N}_s$K.json > /dev/null
{ node ext.mjs $W $S/act_exp/${N}_s$K.json; for e in 3 4 5 6; do echo "- $e"; node $S/split_exp/auto24.mjs $W $e odd $S/act_exp/${N}_s$K.json; done; } > $O
