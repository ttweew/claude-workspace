# 換種子重訓（全部的人），只考 EC3D、ALEX：bash extseeds.sh <代號> <種子>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; W=$S/t_actE; N=$1; K=$2; cd $S/act_exp; O=$S/act_exp/ext_${N}_$K.json
[ -s $O ] || SEED=$K DEPTH=10 LEAF=12 node folds_s.mjs $W $S/act_exp/rows_$N.json all $O > /dev/null
echo "$N 種子 $K：$(node ext.mjs $W $O | awk '{printf "%s %s %s  ", $1, $2, $3}')"
