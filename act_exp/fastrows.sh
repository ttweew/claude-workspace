# 四個一起跑再合起來（試的時候用；正式的用一個指令跑）：bash fastrows.sh <專案> <輸出>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; D=$S/datasets; T=$S/act_exp/tmp_rows; mkdir -p $T; cd $1
node tools/real-activity.mjs --sets $D/mmfit/rec,$D/mmfit/rec2 --rows $T/a.json > $T/a.log 2>&1 &
node tools/real-activity.mjs --rests $D/mmfit_rest/rec --clips $S/rest_run/clips.json --rows $T/b.json > $T/b.log 2>&1 &
node tools/real-activity.mjs --mendeley $D/mendeley/rec --rows $T/c.json > $T/c.log 2>&1 &
node tools/real-activity.mjs --sim --rows $T/d.json > $T/d.log 2>&1 &
wait; cat $T/*.log
python3 -I - $T $2 <<'PY'
import json,sys
T,out=sys.argv[1:]; d=None
for k in 'cabd':
    j=json.load(open(f'{T}/{k}.json'))
    if d is None: d=j
    else: d['rows']+=j['rows']
json.dump(d,open(out,'w')); print(len(d['rows']))
PY
