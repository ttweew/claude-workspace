# 只重做「組」和「模擬」兩份題目（休息、Mendeley 沿用 sp1 的），訓練全部，看單數的人：bash quick.sh <專案> <代號>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets; W=$1; N=$2; T=$S/act_exp/tmp_rows$N; mkdir -p $T; cd $W
node tools/real-activity.mjs --sets $D/mmfit/rec,$D/mmfit/rec2 --rows $T/a.json > $T/a.log 2>&1 & node tools/real-activity.mjs --sim --rows $T/d.json > $T/d.log 2>&1 & wait
cat $T/a.log $T/d.log | cut -c1-200
python3 -I - $T $S/act_exp/tmp_rows $S/act_exp/rows_$N.json <<'PY'
import json,sys
T,B,out=sys.argv[1:]; d=None
for f in (f'{B}/c.json',f'{T}/a.json',f'{B}/b.json',f'{T}/d.json'):
    j=json.load(open(f))
    if d is None: d=j
    else: d['rows']+=j['rows']
json.dump(d,open(out,'w')); print(len(d['rows']))
PY
cd $S/act_exp; DEPTH=10 LEAF=12 node folds.mjs $W $S/act_exp/rows_$N.json all $S/act_exp/${N}_all.json
for e in 5 6; do node $S/split_exp/auto24.mjs $W $e odd $S/act_exp/${N}_all.json > $S/split_exp/n${N}_$e.txt & done; wait; cat $S/split_exp/n${N}_5.txt $S/split_exp/n${N}_6.txt | cut -c1-260
