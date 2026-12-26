#!/bin/bash
# three.sh <工作資料夾> <名字> <測試檔…>：同樣的測試在三種瀏覽器同時跑
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; W=$1; N=$2; shift 2
(cd $W && PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=$S/a11y/node_modules/axe-core/axe.min.js timeout 170 node --test --test-reporter=tap "$@" > $S/webkit/out/${N}_c.txt 2>&1) &
for b in webkit firefox; do (timeout 170 $S/webkit/run.sh $b $W --test --test-reporter=tap "$@" > $S/webkit/out/${N}_${b:0:1}.txt 2>&1) & done; wait
python3 -I $S/webkit/fails.py $S/webkit/out/${N}_c.txt $S/webkit/out/${N}_w.txt $S/webkit/out/${N}_f.txt | cut -c1-420
