#!/bin/bash
# PR #174（正面也數第 1 步）合併前的完整測試：npm test → 瀏覽器測試 → 完整回歸測試（一個接一個，不同時跑）
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
cd /home/user/claude-workspace || exit 1
echo "start $(date -u +%H:%M) $(git log --oneline -1)"
npm test > $S/npm_174.txt 2>&1; echo "npm exit $? $(date -u +%H:%M)"
PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=$S/a11y/node_modules/axe-core/axe.min.js npm run test:browser > $S/browser_174.txt 2>&1; echo "browser exit $? $(date -u +%H:%M)"
cd $S && bash reg2.sh > reg_174.txt 2>&1; echo "reg exit $? $(date -u +%H:%M)"
