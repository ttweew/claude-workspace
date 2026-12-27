#!/bin/bash
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/live_exp; export NODE_PATH=/opt/node22/lib/node_modules PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium; date +%H:%M:%S; for p in 0 1 2; do nice -n 10 node mmrun.mjs mm_jobs.json eng/mm_on $p 3 2>&1 & done; wait; echo "完成 $(ls eng/mm_on | wc -l) $(date +%H:%M:%S)"
