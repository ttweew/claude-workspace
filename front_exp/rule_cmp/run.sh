#!/bin/bash
cd /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_exp || exit 1
for r in cur any 0.3 0.5; do
  for ex in squats lunges; do FRONT_RULE=$r nice -n 10 node tools/mmfit.mjs /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/mmfit/labels /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/mmfit/rec2 --exercise $ex --out /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/front_exp/rule_cmp/${r}_mmfit_$ex.md > /dev/null 2>&1; echo "$r mmfit $ex $? $(date -u +%H:%M)"; done
  FRONT_RULE=$r nice -n 10 node tools/zenodo-squat.mjs /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/zenodo_squat_18859797/data --out /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/front_exp/rule_cmp/${r}_zenodo.md > /dev/null 2>&1; echo "$r zenodo $? $(date -u +%H:%M)"
  FRONT_RULE=$r nice -n 10 node tools/mendeley.mjs /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/mendeley/rec --out /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/front_exp/rule_cmp/${r}_mendeley.md > /dev/null 2>&1; echo "$r mendeley $? $(date -u +%H:%M)"
done
