#!/bin/bash
# 和 bt.sh 一樣，但是字型換成比較寬的 DejaVu Sans（GitHub 的電腦就是這種）：bash btf.sh <專案> <名字…>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
export FONTCONFIG_FILE=$S/act_exp/fc/fonts.conf; W=$1; shift; cd $W || exit 1
for n in "$@"; do t0=$(date +%s); PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=$S/a11y/node_modules/axe-core/axe.min.js node --test tests/browser/$n.test.mjs > $S/act_exp/btf_$n.txt 2>&1
  echo "$n ok $(grep -c '^ok' $S/act_exp/btf_$n.txt) not ok $(grep -c '^not ok' $S/act_exp/btf_$n.txt) $(( $(date +%s) - t0 ))s"; grep -A14 '^not ok' $S/act_exp/btf_$n.txt | grep -E "^not ok|error|!==|[0-9]+$" | cut -c1-170 | head -6; done
