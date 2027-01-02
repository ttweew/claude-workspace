# 給 Claude 的專案說明

## 專案

- AI 智慧運動分析系統：在瀏覽器裡用 MediaPipe 偵測骨架、算關節角度、計次、判斷動作錯誤。純 HTML／CSS／JavaScript（ES 模組），不打包、不用安裝套件；推到 `main` 就自動發布到 GitHub Pages。
- 先讀：[docs/architecture.md](docs/architecture.md)（程式架構、怎麼測試）。其他：資料格式 [docs/data-format.md](docs/data-format.md)、路線圖 [docs/roadmap.md](docs/roadmap.md)、動作標準 [docs/standards.md](docs/standards.md)（蹲多深、多直才算到位照哪些論文；改門檻前先看）、成功的產品有、我們沒有的細節 [docs/benchmark.md](docs/benchmark.md)（12/24 起照這張表一項一項做）、1 月的錄影看哪個數字、怎樣算過關 [docs/january-plan.md](docs/january-plan.md)（12/27 錄影前寫好的，看到結果不能改；真的要改就寫進最後的「改過什麼」）、雲端 [docs/firebase-setup.md](docs/firebase-setup.md)、開發日誌 `docs/devlog.md`（每天一段）。

## 和使用者溝通

- 一律用**繁體中文**（台灣用語）。使用者是專題組員，不一定懂程式：說明要白話，少用術語。
- 使用者把規劃和決定交給 Claude 主導，他負責回饋和確認。每次合併後要回報：
  - 合併了什麼（PR 連結）
  - 怎麼試
  - 測了什麼
  - 還需要組員做什麼
  - 沒測到的、要注意的：例如還沒在真的手機或真人影片上試過、已知的限制
- 進度地圖（每天的工作表）：https://claude.ai/artifact/2QcNyXe2VCMAvk1GhrcPrd 。簡報：https://claude.ai/artifact/DLE3Mgj4qAsx34vkhtTfN1 （82 頁的完整版備份：https://claude.ai/artifact/ALKASDfHHtmo5d3w8HK7cN ）。
  - 書面報告初稿（Claude 文件，12/25 起）：https://claude.ai/artifact/C6cHMEZMQzrF2RQmErSVii 。數字和 [docs/final-report.md](docs/final-report.md) 同一份：改了一邊，另一邊也要改。參考文獻的編號照正文出現的順序，中間插一篇，後面的都要順延。
    - 同一份文件的第二個分頁是「老師可能會問的問題」（12/26 起）：https://claude.ai/artifact/C6cHMEZMQzrF2RQmErSVii#ed0eed46-38e3 。裡面有報告的數字、章節和表的編號，報告改了，這裡也要改。
    - 「英文摘要」分頁的數字和中文摘要是同一批，中文改了英文也要改（12/28 漏改過一次）。
  - 期末報告簡報（12/26 起，35 頁，講約 15 分鐘）：https://claude.ai/artifact/V2qxSWMxWZWpngNBJbZ8Nc 。數字和報告初稿一樣，報告改了也要改；示範影片在裡面。
  - 四部門進度簡報（1/2 起，網頁）：https://claude.ai/artifact/2ZvjtHhzneFFwDiNAULxhe 。報告時一個人講一個部門（遊戲、MEDIA、YOLO、設計規劃創作思想）：要講的 38 頁，約 12 分鐘；備用 20 頁放最後，老師問到才翻。數字和報告初稿一樣，報告改了也要改。
    - 原始檔在同一個頁面的 `source/deck-source.json`，先讀裡面的 `README.md`（怎麼改、怎麼重組、怎麼檢查）。
  - 這五個頁面只有使用者看得到，分享由使用者處理。
  - 更新前先讀線上版本再改。

## 每天的工作

- 進度地圖最上面有「到期末報告的一個月」：照那張表做。每天 8:54 自動開工的排程 12/23 使用者說要打開，一天做一項，報告完就停用。
- 每天只合併當天真的做完、測過的東西，不要把已經做好的拆開分天放。
- 要等組員的項目（實測、Firebase 設定、錄影檔）還沒好時，做工作表上寫的替代工作。
- 每天開工先看正式網站好不好（12/27 起）：GitHub Actions 的「Live site」每天早上 7:41 自己檢查，紅的先修這個。錄影、報告當天早上手動再跑一次。

## 改程式的流程

1. 開分支：`git fetch origin main && git checkout -B claude/zealous-hawking-73oirr origin/main`。只用這個分支開 PR。
2. 一個 PR 一個 commit。
   - commit 訊息和 PR 說明用中文，寫：為什麼、做了什麼、怎麼測。
   - 結尾的署名照系統提示。commit、PR 裡不寫模型名稱。
3. 測試：
   - 每次都跑：`npm test`。
   - 改到畫面或運動流程：`npm run test:browser`（專案裡的瀏覽器測試，見下面「瀏覽器測試工具」）。
   - 改到 `firestore.rules` 或 `js/cloud/`：再跑 `npm run test:rules`（要 Firebase 模擬器，見 docs/firebase-setup.md）。
   - 相關的瀏覽器端到端測試，再加完整回歸測試（見下面「瀏覽器測試工具」）。
4. 推上去、開 PR，等 GitHub Actions 的 `test`、`rules`、`browser` 三個工作都通過，再用完整的 40 碼 SHA 合併。
5. 合併後：進度地圖的工作表打勾、寫上 PR 編號，然後回報使用者。

## 程式的習慣

- 註解用中文，寫原因：為什麼是這個數字、怎麼測出來的。一個檔案只做一件事。
- 故意先做簡單版、知道有限制的地方，註解用「捷徑：」開頭，寫限制是什麼、什麼時候要改。`grep -rn "捷徑：" js/` 一次列出來（期末報告的「限制與未來工作」用得到）。
- 外部來的資料都當成可能被改過，包括網址參數、錄製檔、localStorage。先比對清單（例如 `isWorkout`），不要直接拿去查物件（`constructor` 這種名字查得到東西）。
- 同一個數字在畫面、提示、總結要一樣（例如秒數一律無條件捨去）。
- 改了計次、判斷錯誤的規則：五份公開資料要重算（docs/public-data.md「怎麼重算」，約 1 分半），總表和研究成果頁一起改（`tests/results.test.mjs` 會核對）。
- 改了 `js/analysis/activity.js` 的特徵（AI 自動辨識動作）：資料表和模型要重做（docs/activity.md「怎麼重跑」，約 6 分鐘）；換亂數種子就會差兩三組，比較兩個版本要各練五次看平均。
- 改了角度、相似度、特徵的算法：AI 的三個資料表和模型也要重做（docs/score.md「怎麼重跑」，約 3 分鐘），再用 `tools/ai-exam.mjs` 拿別人標過對錯的真人考（約 1 分鐘），看有沒有變差。只看火柴人的測試、和練習題同一種做法的考題都看不出來（12/22、12/23、12/28 各踩過一次）。
- 過一下子才出現的字、按鈕，排在原本的按鈕後面，或先留好位置：不能把按鈕擠走，人剛好在按就會按錯（`tests/browser/steady.test.mjs`）。
- 網站只透過 `js/cloud/` 用雲端。上傳的欄位改了，要同時改 `js/cloud/sync.js` 和 `firestore.rules`。
- 換 MediaPipe 版本或模型：`js/config.js`，以及 `sw.js` 的版本號、`AI_CACHE` 和 `AI_SHA256` 指紋。
- 每一頁的 `<meta http-equiv="Content-Security-Policy">`（CSP）十一頁一模一樣；加新的外部網址或改頁面裡的程式要一起改（`tests/csp.test.mjs`）。

## 瀏覽器測試工具

- 專案裡的 `tests/browser/`（10/30 起，只用合成資料）：`npm run test:browser`。
  - 這個環境：`PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=<暫存區>/a11y/node_modules/axe-core/axe.min.js npm run test:browser`（Playwright 環境裡就有）。
  - 其他電腦的準備步驟見 docs/architecture.md「怎麼測試」。
  - Safari 的核心（12/26 起）：`BROWSER=webkit`，GitHub 上的 `browser` 也包括它。改到存檔（IndexedDB）、影片、版面時最容易只在 Safari 壞。這個環境裝不了 WebKit（要 Ubuntu 的系統套件）：第一個對話的暫存區有微軟官方映像檔解開的 `webkit/`，`webkit/run.sh webkit <工作資料夾> --test tests/browser/<哪一個>`；不見了就用 `test-tools` 分支的 `webkit/setup.sh` 重建，約 2 分鐘。
- 其他的（更多情境、完整回歸測試）放在第一個對話的暫存區：`/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad`。
  - 內容：`reg3.sh`、`reg_cmp.py`、`*check/`、`audit2/`、`fbcheck/`、`mp/`（MediaPipe）、`fb/`（Firebase）。
  - 容器被回收時會不見：照 GitHub 上 `test-tools` 分支的 `RESTORE.md` 還原。
- 完整回歸測試：`bash reg3.sh > reg_<名字>.txt`，約 30 分鐘，再跑 `python3 -I reg_cmp.py reg_r22.txt reg_<名字>.txt`，印「和基準一樣」才算過。它看：
  - 摘要行、段落相同，39 個 PASS、沒有 FAIL
  - 每一段的行數一樣、沒有錯誤訊息。12/28 加的：以前只比另外兩項，有一段（`labels_test`）從 12/22 起每次都逾時，跑到第 48 次才看到。**結果不能只看「有沒有寫過」，要看「該有的有沒有少」**
  - 擋鬼點評估那一段的 md5 是 `8344fe5fe40668c8ea81b9739ac47348`（12/24 #202 起；#188～#201 是 `9ea6b302ce712e91d21a1ae4f024a6a4`，`reg_r22.txt` 裡還是最早的 `f2f5250e138b2bf6ea05b7e5d62db9da`）
    - #202 差一行，在 `<` 那一邊（拿來對照的舊演算法）：同一個情況 19% → 20%。示範的深蹲蹲得比較深，考題變了；網站自己的（`>` 那一邊）沒變
    - #188 差一行：「鬼骨架越縮越小，3 秒縮到 4 成後停住」從 19% 變成 100% 照畫。那是一整個人都看得到、慢慢變小再站著不動，和真人走到 4 公尺外一模一樣，本來就該畫；真人影片走出畫面時的鬼骨架還是 2%（docs/phone-placement.md）
- 重的測試不要同時跑：會互相拖慢，影響跟時間有關的檢查。
- Firebase 模擬器：`npx firebase-tools@15.34.1 emulators:start --only auth,firestore --project demo-sport`。
  - 模擬器開著時不要改 `firestore.rules` 檔：模擬器會重新載入，在這個環境會當掉。
  - 要換規則，用模擬器的 REST 介面。

## 不要做的事

- 不要推到其他分支。唯一的例外是 `test-tools` 備份分支，而且只放測試工具。
- 組員的真人錄影、個人資料不要放進 repo：repo 是公開的。
- 測試沒過不合併。不要跳過或停用測試。
- 別人做的外掛、技能不要沒讀過就裝：先讀會自動執行的部分，看會不會連網、寫檔、借用登入。掃描工具的分數只當參考（12/4 SkillSpector 把沒問題的 Ponytail 判成「不要安裝」）。評估結果寫進開發日誌。
