#!/bin/bash
# 先跑全部的瀏覽器測試，再跑完整回歸（不同時跑）
cd /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_ck && bash /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/auto_flake/full.sh /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_ck ck234
echo "瀏覽器跑完 $(TZ=Asia/Taipei date +%H:%M)"
bash /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/proof_exp/chain.sh reg $(cat /tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/act_exp/sha_234.txt) ck234
echo "回歸跑完 $(TZ=Asia/Taipei date +%H:%M)"
