#!/bin/bash
# 48 段側面的深蹲、伏地挺身：Chrome（CPU）三個一起跑，再換 Safari 的核心（GPU）三個一起跑
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/live_exp; export NODE_PATH=/opt/node22/lib/node_modules PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium; date +%H:%M:%S
for p in 0 1 2; do nice -n 10 node eng.mjs list.txt eng/chrome_cpu $p 3 CPU 2>&1 & done; wait; echo "chrome $(ls eng/chrome_cpu | wc -l) $(date +%H:%M:%S)"
for p in 0 1 2; do MPD=/mp nice -n 10 $S/webkit/run.sh webkit $S/wt_live /live_exp/eng.mjs /live_exp/list.txt /live_exp/eng/webkit_gpu $p 3 GPU 2>&1 & done; wait; echo "webkit $(ls eng/webkit_gpu | wc -l) $(date +%H:%M:%S)"
