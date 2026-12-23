#!/bin/bash
# 故意改壞，看單元測試抓不抓得到：bash mutate.sh <專案>
W=$1; S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
M=(
"js/analysis/lineup.js|const FOOT_LINE = 0.97;|const FOOT_LINE = 1.5;"
"js/analysis/lineup.js|readyMs: 1500|readyMs: 0"
"js/analysis/lineup.js|stillMs: 800, moved: 0.12, grown: 0.1 |stillMs: 0, moved: 9, grown: 9 "
"js/analysis/lineup.js|awayMs: 500|awayMs: 60000"
"js/analysis/lineup.js|earlyMs: 300|earlyMs: 60000"
"js/analysis/lineup.js|giveUpMs: 6000|giveUpMs: 600000"
"js/analysis/lineup.js|sayMs: 400|sayMs: 0"
"js/analysis/lineup.js|else if (lying && !posed) [say, enough] = [SAY.lie, false];|"
"js/analysis/battle.js|done.length === SIDES.length ? 'tie' : done[0]|done[0]"
"js/analysis/battle.js|if (count >= this.target) p.doneAt = nowMs;|if (count > this.target) p.doneAt = nowMs;"
"js/analysis/battle.js|wins.left + wins.right < 2|wins.left + wins.right < 9"
)
one() { local i=$1 IFS='|'; read -r f a b <<< "${M[$i]}"; local d=$S/battle_exp/mut_$i; mkdir -p $d && cp -r $W/js $W/tests $W/package.json $d/ && python3 - "$d/$f" "$a" "$b" <<'PY'
import sys
p,a,b=sys.argv[1:4]; t=open(p,encoding='utf-8').read(); assert t.count(a)==1,(t.count(a),a); open(p,'w',encoding='utf-8').write(t.replace(a,b))
PY
  (cd $d && node --test tests/battle.test.mjs tests/lineup.test.mjs 2>&1 | grep -E "^# fail" | sed "s/^/$i /; s|\$| ← $a|" | cut -c1-120); }
for i in "${!M[@]}"; do one $i & [ $(( (i+1) % 4 )) = 0 ] && wait; done; wait
