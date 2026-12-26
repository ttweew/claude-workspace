# 第 3 份（w14～w19 沒看過）換種子、換幾棵樹：bash fold3.sh <資料表> <代號> <種子> <幾棵樹>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/act_exp; O=$S/act_exp/f3_$2_$3_$4.json
SEED=$3 TREES=$4 DEPTH=10 LEAF=12 node folds_s.mjs $S/t_actE $1 3 $O > /dev/null; echo "$2 種子 $3 樹 $4：$(node $S/split_exp/sub.mjs $S/t_actE $O '^w(17_squats|18_lunges)_[0-9]+_[AB].json$')"
