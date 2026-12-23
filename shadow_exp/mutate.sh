#!/bin/bash
# 故意改壞，看單元測試抓不抓得到：bash mutate.sh <專案>
W=$1; S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
M=(
"js/analysis/shadow.js|if (!still ||if (|"
"js/analysis/shadow.js|export const ARM_MS = 800;|export const ARM_MS = 1;"
"js/analysis/shadow.js|if (g.phase === 'top' && !this.moved) {|if (false) {"
"js/analysis/shadow.js|const EARLY_MS = -100, LATE_MS = 350|const EARLY_MS = 0, LATE_MS = 0"
"js/analysis/shadow.js|(DEPTH_BASE + (1 - DEPTH_BASE) * deep)|1"
"js/analysis/shadow.js|if (out.hip) return|if (false) return"
"js/analysis/shadow.js|out.off \|\| out.state === 'wait'|false"
"js/analysis/shadow.js|const SLEW = 4;|const SLEW = 400;"
"js/analysis/shadow.js|high > REST_FILL|false"
"js/analysis/shadow.js|if (this.timed && this.startAt === null) this.armed = true;|"
"js/analysis/shadow.js|START_FILL_FRONT = 0.35|START_FILL_FRONT = 0.12"
"js/analysis/shadow.js|this.rest = fills[fills.length >> 1];|this.rest = 0;"
"js/ui/shadow-view.js|const drop = leg * (1 - ghostRatio(workoutId, d))|const drop = 0 * (1 - ghostRatio(workoutId, d))"
"js/ui/shadow-view.js|const drop = tall * (1 - ghostRatio('pushup', d))|const drop = 0 * (1 - ghostRatio('pushup', d))"
"js/analysis/settled.js|Math.abs(q.len - at.len) <= SETTLED.grown * long|true"
"js/analysis/settled.js|Math.hypot(q.x - at.x, q.y - at.y) <= SETTLED.moved * long|true"
"js/analysis/placing.js|(anyView \|\||(false \|\|"
)
one() { local i=$1 line f a b; line="${M[$1]}"; line="${line//\\|/$'\x01'}"; IFS='|' read -r f a b <<< "$line"; a="${a//$'\x01'/|}"; b="${b//$'\x01'/|}"; [ "$i" = 0 ] && { a="if (!still || high"; b="if (high"; }
  local d=$S/shadow_exp/mut_$i; mkdir -p $d && cp -r $W/js $W/tests $W/package.json $d/ && python3 - "$d/$f" "$a" "$b" <<'PY' || { echo "$i 改不到：$a"; return; }
import sys
p,a,b=sys.argv[1:4]; t=open(p,encoding='utf-8').read()
if t.count(a)!=1: sys.exit(1)
open(p,'w',encoding='utf-8').write(t.replace(a,b))
PY
  (cd $d && node --test tests/shadow.test.mjs tests/lineup.test.mjs tests/placing.test.mjs tests/settled.test.mjs 2>&1 | grep -E "^# fail" | sed "s/^/$i /"; echo "   $i ← $a" | cut -c1-110); }
for i in "${!M[@]}"; do one $i & [ $(( (i+1) % 4 )) = 0 ] && wait; done; wait
