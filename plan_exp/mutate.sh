#!/bin/bash
# 故意改壞智慧課表的程式，看測試抓不抓得到：bash mutate.sh <專案>
W=$1; D=$(mktemp -d); cp -r $W/js $W/tests $W/package.json $D/; cd $D
try() { local name=$1 file=$2 from=$3 to=$4; cp $file $file.bak
    python3 - "$file" "$from" "$to" <<'PY'
import sys
p,a,b=sys.argv[1:]; t=open(p,encoding='utf-8').read(); assert t.count(a)==1,(t.count(a),a); open(p,'w',encoding='utf-8').write(t.replace(a,b))
PY
    if [ $? -ne 0 ]; then echo "沒改到 $name"; elif node --test tests/plan-start.test.mjs tests/plan.test.mjs tests/speech.test.mjs > out.txt 2>&1; then echo "沒抓到 $name"; else echo "抓到了 $name（$(grep -c '^not ok' out.txt) 項）"; fi; mv $file.bak $file; }
A=js/analysis/plan-start.js
try 不等站直 $A "this.open = LYING.includes(next);" "this.open = true;"
try 站直不用持續 $A "now - this.upSince >= STAND_MS" "now >= this.upSince"
try 不看上身直不直 $A "Math.abs(tilt) < TILT" "true"
try 不看腿多長 $A "m.leg >= LEGS * long(pose, m)" "true"
try 不檢查腳 $A ">= FEET * from.long" ">= 0"
try 腳的門檻太大 $A "const FEET = 0.12;" "const FEET = 3;"
try 一直檢查 $A "        this.check = false;
" ""
try 所有換法都檢查 $A "prev === 'squat' && next === 'lunge'" "true"
try 沒看到腳就不算 $A "if (!this.first.length || !low.length) return true;" "if (!this.first.length || !low.length) return false;"
try 拿掉的留在紀錄 js/analysis/tracker.js "        this.counter.reps.pop();
        result.count.rep" "        result.count.rep"
try 沒站直就算到位 js/analysis/plan.js "if (posed && (!this.start || this.start.open))" "if (posed)"
try 卡片不寫趴好就開始 js/analysis/plan.js "if (!this.arrived) return head" "if (false) return head"
try 語音會被換掉 js/ui/speech-plan.js "plan: 3.5" "plan: 2.5"
try 只講錯誤時不講 js/ui/speech-plan.js " || kind === 'plan'" ""
rm -r "$D"
