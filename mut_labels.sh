S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
run() { # 名字 檔案 舊 新
  cp $S/wt_cmp/$2 $S/mut_site/$2
  python3 - "$S/mut_site/$2" "$3" "$4" <<'PY'
import sys
p,a,b=sys.argv[1:]; t=open(p,encoding='utf-8').read(); assert t.count(a)>=1,a; open(p,'w',encoding='utf-8').write(t.replace(a,b,1))
PY
  echo "== $1：$(cd $S/wt_cmp && SITE_ROOT=$S/mut_site PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=$S/a11y/node_modules/axe-core/axe.min.js timeout 200 node --test --test-concurrency=1 tests/browser/labels.test.mjs 2>&1 | grep -E '^# (pass|fail)|error: ' | sed 's/^ *//' | cut -c1-170 | sort | uniq -c | tr '\n' '；')"
  cp $S/wt_cmp/$2 $S/mut_site/$2
}
run 點的位置沒算鏡像 js/ui/labels.js "const p = toScreen(point, rect, mirrored);
        const d" "const p = toScreen(point, rect, false);
        const d"
run 標籤不錯開 js/ui/labels.js "for (const shift of [0, -1, 1, -2, 2, -3, 3])" "for (const shift of [0])"
run 左右名稱寫反 js/skeleton/landmarks.js "['LEFT_KNEE', '左膝']" "['LEFT_KNEE', '右膝']"
run 點了不會收起來 js/pages/main.js "until: performance.now() + 3000" "until: performance.now() + 300000"
