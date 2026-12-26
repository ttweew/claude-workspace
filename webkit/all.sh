#!/bin/bash
# all.sh <webkit|firefox> <工作資料夾> <名字>：全部瀏覽器測試分三組同時跑
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/webkit; mkdir -p out; export WK
F=$(cd $2 && ls tests/browser/*.test.mjs)
for p in 1 2 3; do (./run.sh $1 $2 --test --test-timeout=600000 --test-concurrency=1 --test-shard=$p/3 --test-reporter=tap $F > out/$3_$p.txt 2>&1; echo "$3 第 $p 組：過 $(grep -c '^ok' out/$3_$p.txt) 沒過 $(grep -c '^not ok' out/$3_$p.txt)") & done; wait
