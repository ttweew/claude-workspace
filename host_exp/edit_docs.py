# 實測那天（#201）的文件。python3 edit_docs.py <專案>
import sys, os, re
os.chdir(sys.argv[1])
def line_after(p, start, add):
    t = open(p, encoding='utf-8').read(); i = t.index(start); j = t.index('\n', i) + 1
    assert t.count(start) == 1, (p, t.count(start), start); open(p, 'w', encoding='utf-8').write(t[:j] + add + t[j:])
line_after('docs/architecture.md', '| | `empty-set.js` |', '| | `set-check.js` | 實測的一組拍得好不好（12/23）：錄的時候兩成以上的時間看不到人、沒拍到全身、不是側面，按「這組做完」當場寫黃字請主持人重錄；只看拍得好不好，不看網站算幾下 |\n')
line_after('docs/architecture.md', '| `tests/empty-set.test.mjs` |', '| `tests/set-check.test.mjs` | 實測的一組要不要重錄（12/23）：拍得好、趴下準備的幾秒、不到兩成都不說；看不到人、拍不到腳、正面各說多少；按錯馬上停不說 |\n')
line_after('docs/architecture.md', '| `tests/browser/report.test.mjs` |', '| `tests/browser/host.test.mjs` | 實測那天的流程（12/23）：設定打開實測模式、填代號 → 錄三組（錄的時候不報數、不糾正，上面寫網站數到幾下；拍得不好當場說要重錄）→ 錄製檔 → 實測報表讀這支手機裡的檔案 |\n')
t = open('docs/roadmap.md', encoding='utf-8').read(); i = t.index('| 130 |'); j = t.index('\n', i) + 1
t = t[:j] + '| 131 | 實測那天：錄的時候網站不講話、拍不好當場說 | 第 2 週要錄組員。把流程從頭走一遍，發現錄的時候網站會報數、糾正動作，受測者會照網站數的做，故意做錯的也會跟著改正，資料就不準了 | 完成（12/23，#201）：錄的時候只由主持人數；按「這組做完」時，兩成以上的時間看不到人、拍不到腳、不是側面就請主持人重錄（`js/analysis/set-check.js`）。整個流程加了自動測試 |\n' + t[j:]
open('docs/roadmap.md', 'w', encoding='utf-8').write(t)
t = open('docs/devlog.md', encoding='utf-8').read(); a = '## 12/23（三）智慧課表：人一到位就開始數、先說下一個做什麼（#200）\n'; assert t.count(a) == 1
t = t.replace(a, '''## 12/23（三）實測那天：錄的時候網站不講話、拍不好當場說（#201）

**為什麼**：第 2 週要錄組員，這是最缺的資料。實測模式 10/20 用過一次，後來畫面改了很多，也沒有自動測試。所以讓模擬的主持人和受測者從頭走一遍：設定 → 三組深蹲 → 成績單 → 錄製檔 → 實測報表。

**找到的問題**
- 錄的時候網站照樣報數、糾正：「3 下」「胸口挺起來」。受測者會**照網站數的做**，網站少數一下，他就多做一下，報表看起來卻是「次數剛好」；故意做錯的聽到「胸口挺起來」也會跟著改正。
- 腳沒拍到、人是正面，要回去看報表才知道，那時候人已經走了。
- 首頁黃色提醒寫「到下面關掉」，12/22 改版以後已經搬到「設定」。

**怎麼改**
- **錄的時候網站不報數、不糾正**，數數由主持人來（主持人卡、受測者卡一起改）。只有走出畫面、太近這種站位還是會說。
- 上面寫「網站數到 9 下」，每一組從 0 開始，主持人看得到。
- 按「這組做完」時，兩成以上的時間看不到人、拍不到腳、不是側面，就寫黃字：「有 35% 的時間看不到腳，請往後退。調整好，按同一組再錄一次」。只看拍得好不好，**不看網站算幾下**：算錯正是要測的。

- 測試：`npm test`（新增 3 項）、新的瀏覽器測試（整個流程走一遍）、完整回歸測試。

''' + a); open('docs/devlog.md', 'w', encoding='utf-8').write(t)
print('ok')
