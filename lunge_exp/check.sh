# 一次看全部：bash check.sh <專案> <名字>：Zenodo、MM-Fit 全部組、休息、Mendeley 合計、走路
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/lunge_exp; W=$1; N=$2; O=$S/lunge_exp/chk; mkdir -p $O
nice -n 12 node zall.mjs $W $O/z_$N.json > /dev/null 2>&1 & for e in lunges squats; do for s in A B; do nice -n 12 node grid.mjs $W $e all $s $S/lunge_exp/only.mjs d > $O/g_${e}_${s}_$N.txt 2>&1 & done; done; wait
for e in lunges squats; do for s in A B; do nice -n 12 node restgrid.mjs $W $e $s $S/lunge_exp/only.mjs d > $O/r_${e}_${s}_$N.txt 2>&1 & done; done; wait
python3 -I - z_old.json $O/z_$N.json <<'PY'
import json,sys
a,b=[{r[0]:r for r in json.load(open(p))} for p in sys.argv[1:3]]
print('Zenodo 剛好 1 下', sum(r[2]==1 for r in a.values()),'->', sum(r[2]==1 for r in b.values()), ' 多', sum(r[2]>1 for r in a.values()),'->', sum(r[2]>1 for r in b.values()), ' 沒數到', sum(r[2]==0 for r in a.values()),'->', sum(r[2]==0 for r in b.values()))
print('  變差：', ' '.join(f"{k[:-4]}({a[k][2]}→{b[k][2]})" for k in a if abs(b[k][2]-1)>abs(a[k][2]-1)))
PY
for e in lunges squats; do for s in A B; do echo "$e $(cat $O/g_${e}_${s}_$N.txt | cut -c1-260)"; done; done; for e in lunges squats; do for s in A B; do echo "$e $(cut -c1-420 $O/r_${e}_${s}_$N.txt)"; done; done; node walk.mjs $W | grep -v "0/5/0  0/5/0  0/5/0  0/5/0  0/5/0  0/5/0  0/5/0  0/5/0" | head -8; echo 走路檢查完
