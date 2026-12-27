#!/bin/bash
# Safari 的核心（GPU）、網站真正的 js/ai/refind.js：25 段側面深蹲
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/live_exp; date +%H:%M:%S; for p in 0 1 2; do MPD=/mp DEL=GPU FRAMES=frames nice -n 5 $S/webkit/run.sh webkit $S/wt_live /live_exp/refind.mjs /live_exp/squat25.txt /live_exp/eng/wk_site $p 3 2>&1 & done; wait; echo "完成 $(ls eng/wk_site | wc -l) $(date +%H:%M:%S)"
