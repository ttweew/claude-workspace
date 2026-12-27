# 測試工具備份（test-tools 分支）

這個分支只放開發時用的瀏覽器測試工具（Playwright 腳本、假鏡頭、假 AI、回歸測試的基準），**不會合併到 main，也不會發布到網站**。
放這裡是因為雲端開發環境（容器）被回收時，暫存區的檔案會不見。之後會逐步把常用的測試正式整理進專案的 `tests/browser/`。

## 沒有放進來的東西

- 組員的真人錄影（例如 10/6 的 iPad 錄影）：專案是公開的，個人資料不放 GitHub。
- MediaPipe 套件、AI 模型檔、測試用的照片：都是官方公開的檔案，下面的指令會重新下載。
- 測試自己產生的大檔（例如 20 分鐘的錄製檔）、截圖：重跑測試會再產生。

## 還原

腳本裡寫死了原本的暫存區路徑，還原到同一個地方：

```
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad
mkdir -p $S
cd /home/user/claude-workspace && git fetch origin test-tools && git archive origin/test-tools | tar -x -C $S

# MediaPipe（測試時代替 CDN）、模型、照片
mkdir -p $S/mp && cd $S/mp && npm init -y >/dev/null && npm install --no-audit --no-fund @mediapipe/tasks-vision@1.0.1
M=https://storage.googleapis.com/mediapipe-models/pose_landmarker
curl -sSLo pose_landmarker_lite.task $M/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
curl -sSLo pose_landmarker_full.task $M/pose_landmarker_full/float16/1/pose_landmarker_full.task
curl -sSLo pose.jpg https://storage.googleapis.com/mediapipe-assets/pose.jpg
cp pose.jpg $S/ghost2/pose.jpg
mkdir -p $S/throttle/__test $S/throttle/model && cp pose.jpg $S/throttle/__test/ && cp pose_landmarker_lite.task $S/throttle/model/
for f in portrait.jpg male_full_height_hands.jpg man-woman-okay.jpg; do curl -sSLo $S/ghost2/$f https://storage.googleapis.com/mediapipe-assets/$f; done
curl -sSLo $S/deck13shots/room.jpg https://storage.googleapis.com/mediapipe-assets/room.jpg

# Firebase（雲端同步的瀏覽器測試）
mkdir -p $S/fb && cd $S/fb && npm init -y >/dev/null && npm install --no-audit --no-fund firebase@12.19.0 firebase-tools@15.32.1
```

瀏覽器用環境裡的 Chromium（`/opt/pw-browsers/chromium`）。

Python 的 Playwright（10/30 還原時沒有）：環境裡的 `python3` 是 3.11，要用 `python3 -m pip` 裝（`pip` 指令是別的版本的 Python），版本和環境的 Chromium 一樣：

```
python3 -m pip install --break-system-packages playwright==1.63.0
```

無障礙的測試要 axe-core：`mkdir -p $S/a11y && cd $S/a11y && npm init -y >/dev/null && npm install axe-core@4.14.0`。實測報表的測試先 `mkdir -p $S/report21/files && node $S/report21/make_files.mjs /home/user/claude-workspace $S/report21/files`。

10/30 起專案裡也有 `tests/browser/`（合成資料、不用連網路）：`PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium AXE_CORE=$S/a11y/node_modules/axe-core/axe.min.js npm run test:browser`。

`fbreal/browser_real.py`（真的 Firebase 專案，經過環境的代理連網）要讓 Chromium 信任代理的憑證；這個環境原本的瀏覽器憑證庫是空的，要自己加（只加代理的 3 張）：

```
apt-get install -y libnss3-tools
python3 -c "import re;p=re.findall(r'-----BEGIN CERTIFICATE-----.*?-----END CERTIFICATE-----',open('/root/.ccr/ca-bundle.crt').read(),re.S);[open(f'/tmp/proxy{i}.pem','w').write(c+'\\n') for i,c in enumerate(p[-3:])]"
for i in 0 1 2; do certutil -d sql:/root/.pki/nssdb -A -t "C,," -n "proxy$i" -i /tmp/proxy$i.pem; done
```

## 主要的測試

- **12/28 起**：跑 `bash reg3.sh > reg_<名字>.txt`，再用 `python3 -I reg_cmp.py reg_r22.txt reg_<名字>.txt` 比，印「和基準一樣」才算過（`proof_exp/chain.sh` 會自己跑、自己比）。它比下面三項，再加上每一段的行數、有沒有錯誤訊息：`labels_test` 從 12/22 起每次都逾時，只比下面三項看不出來，跑到第 48 次才看到。
  - `labels_test.py`：手機那一次的人放大到站在 2～3 公尺的樣子（以前太小，網站會說「離太遠了」），等不到就印 FAIL。`r3/core_same.mjs`：和 10 月的舊版比角度、平滑、拍攝方向；計次那一欄 11 月起故意加了欄位，不比。
  - `mut_labels.sh`：把網站故意改壞四種，看 `tests/browser/labels.test.mjs` 抓不抓得到。
- `cross/check3.py`、`cross/abstract.py`（12/28）：報告、問答、簡報的每一個數字在專案文件裡找不找得到；英文摘要和中文摘要的數字是不是同一批。
- `hold_exp/acts.mjs`（12/28）：20 種「故意做錯」的演法，深蹲、弓箭步、伏地挺身抓不抓得到。
- `reg2.sh`：完整回歸測試，約 50 分鐘。結果和 `reg_r22.txt` 比對：
  - 摘要行要一樣：用 `grep -a -E "ALL PASS|ALLOK|ALL OK|SOME|^FAIL|通過 \|"` 取出比較。
  - 要有 39 個 PASS。
  - 擋鬼點評估那一段（`awk '/^5,6c5,6/,/擋鬼點評估差異如上/'`）的 md5 要是 `f2f5250e138b2bf6ea05b7e5d62db9da`。
- 各功能的測試：`prBcheck`～`prHcheck`、`pr9check`～`pr11check`、`audit2/`（惡意輸入、亂按、畫面停住、長時間運行）、`fbcheck/`（雲端同步，要先開 Firebase 模擬器）。
- 首頁（10/19 改版）：`home19/home_check.py`（四個大按鈕、雲端同步的詢問、實測任務卡、手機版面；要先開 Firebase 模擬器）。
- 無障礙（10/19）：`a11y/maint19.py`、`a11y/axe_more.py`（要先 `cd a11y && npm init -y && npm install axe-core@4.14.0`，maint19 要開 Firebase 模擬器）。錯誤說出原因：`why19/why_check.py <網站資料夾>`。
- 教練影片分析（10/19）：`coach/`。`node an.mjs <錄製檔.json> squat <每秒摘要.txt>` 重算次數和錯誤；`trace.mjs` 逐格看計次狀態；`python3 sheet.py <檔> <開始秒> <結束秒> <間隔> <輸出.png>` 畫骨架縮圖；`heelall.mjs`／`leanall.mjs 名稱=檔案 …` 列出每一下的腳跟、前傾；`sim_stand.mjs`、`sim_two.mjs` 試改計次；`frontcount.mjs` 試算正面計次。錄製檔是網路教練影片，不放進這個分支。
- 10/20：
  - `voice20/voice_check.py`：語音提示、說話規則、計次準確率、複製手機資訊（51 項；用假的講話記下每一句的時間）。`voice20/pick_only.py`：首頁語音三選一。
  - `maint20/check.py <網站資料夾> [old]`：小手機上狀態列變高時，大字（入鏡提示、紅字、每一下的提示）在狀態列下面 8px；加 `old` 在舊程式上跑，預期失敗。`maint20/shot.py <網站資料夾> <old|new>`：紅字出現時拍照比較。
  - `test20/test_check.py [網站資料夾]`：實測模式、主持人卡、受測者卡（56 項；要先裝 axe-core，見上面）。`test20/overflow.py <網站資料夾> <port>`：使用說明 320 寬是誰超出畫面。
  - 教練影片：`coach/sim_real.mjs <錄製檔>`（專案的程式和第二個資料夾的程式各算一次，比次數和錯誤；第二個資料夾寫死在 `wt-maint`，換成要比的程式）、`coach/knee_window.mjs <錄製檔> <開始秒> <結束秒>`（每 0.2 秒的膝蓋角度、方向、計次狀態，新舊並排）、`coach/sim_stand2.mjs`、`coach/heelmag.mjs`。
  - `home19/home_check.py`、`a11y/maint19.py`、`audit2/chaos.py`：改成新的語音三選一；首頁測試的任務卡改用 10/20 的項目。
  - 錄影像手機一樣＋錄製檔清單（10/20 晚上）：`lib20/check.py [網站資料夾]`（錄影控制列、暫停、存成一段一段、首頁和鏡頭畫面的清單、一個個下載、一次下載、zip、刪除、重新整理還在、重播頁讀手機裡的錄製檔；51 項；要先裝 axe-core）；`lib20/toolbar.py`（工具列在 320～1280 寬、各種狀態都排得下一行）；`lib20/smoke.py`（拍照看樣子）；`node lib20/zipcheck.mjs` 做出 zip 再用 Python `zipfile` 和 `unzip -t` 檢查；`lib20/axe_old.py`（舊程式本來就有的兩個無障礙問題）。
  - `r9/countdown.py`、`r10/reclimit.py`、`test20/test_check.py`：錄完之後的按鈕字改成「● 錄下一段」；實測模式改成存進錄製檔、可選「每組做完也馬上下載」。
  - `fix20/check.py [網站資料夾]`：數據面板開著時按「錄影」控制列要出現（8 種螢幕大小）、綠框只在看得到時亮、數據面板的「看錄製檔」（82 項；舊程式 12 項失敗）。`fix20/repro.py`：重現使用者回報的「按了沒反應」。
- 10/21：
  - `home21/check.py [網站資料夾]`：首頁版面整理（設定卡片、黃色提醒、實測模式在外面、錄製檔沒下載變黃；320～1920 八種寬度；axe-core）。`home21/shot.py <網站資料夾> <before|after> <port>`：首頁改前改後拍照。
  - `maint21/axe_pages.py <網站資料夾> <port>`：三個頁面整頁 axe-core（390、1280）。
  - `report21/make_files.mjs <網站資料夾> <輸出資料夾>` 做合成的實測檔（示範資料加上實測資訊），`report21/check.py <網站資料夾> <port>`：實測報表頁。
  - `real20/`：重算實測檔的工具（實測檔本身是組員的錄影，不放進這個分支）。`table.mjs <資料夾>` 每一組的次數和錯誤（`ROOT=<程式資料夾>` 指定用哪一份程式，改前改後比較）；`trace_win.mjs <檔> <動作> <開始秒> <結束秒>` 逐格看計次狀態；`plank_timeline.mjs <檔>` 棒式每 0.5 秒的狀態；`heelbase.mjs`、`heelrise.mjs`、`heelrise2.mjs` 三種腳跟量法比較；`coach_cmp.mjs <教練影片資料夾>`。
  - 10/21 下午：`report21/check.py` 加上「算的時候又拖檔案進來」「390 以上表格放得進框裡」，CSV 用 `newline=''` 讀（保留 \r\n）；`report21/real_report.mjs <資料夾>`（`ROOT=<程式資料夾>`）用報表的程式跑實測檔、印每一組和總結。`real20/quick.mjs <資料夾>` 列出不到 1 秒的那幾下（時間、最低角度、深度）；`real20/coach_rep.mjs <教練影片.json>` 列出 160～200 秒的每一下。`step5/replay_squat.py`：表格超過 2 列才點（10/14 起沒有 nolab 那一列）。
- 10/22：
  - `plank22/`：棒式趴好就算開始（`node make_fake.mjs <網站資料夾>` 做出屁股一直翹著 10 秒再起身的假 AI，`python3 check.py <網站資料夾>`：秒數停在 0:00、紅字、提示、講的話、總結；背景執行緒和主畫面）。
  - `prop22/check.py <網站資料夾> <port>`：照片量角器（真的 AI 看 `mp/pose.jpg`：拖圈、方向鍵、換關節、記下來、使用說明的表格和 CSV、沒有人的照片 `empty.png`、不是照片 `notes.txt`、AI 下載失敗、版面、axe-core）。
  - `real20/plank_holds.mjs <資料夾>`（`ROOT=<程式資料夾>`）：棒式實測檔每一次的開始、結束、秒數、錯誤。
  - `prEcheck/validate.py`：每一下的錯誤 10/19 起後面有數字（「塌腰 19°」），改成比開頭（以前這兩項一直失敗，不在完整回歸測試裡所以沒發現）。
  - `reg2_from10.sh`：容器重開、回歸測試跑到一半斷掉時，從第 10 行（squat）接著跑；前面的輸出要逐段和 `reg_r22.txt` 比對行數，確定是完整的再接起來。
- 10/24（10/23 颱風假）：
  - `heel24/`：腳跟離地改成和站直時比（`node make_fake.mjs <網站資料夾>` 做出深蹲 4 下、後 2 下腳跟往上移 25% 的假 AI，`python3 check.py <網站資料夾>`：每一下的提示、說出原因、連續兩下才講、總結；背景執行緒和主畫面）。`real20/heelrise3.mjs 名稱=檔案 …`（`ROOT=<程式資料夾>`）：兩種腳跟量法每一下的最大值。
  - `sec24/fuzz_history.mjs <網站資料夾>`：存在手機上的運動紀錄改成 43 種奇怪的值，看總結、比較、雲端上傳會不會出錯或出現 NaN、[object Object]。
  - `prop22/check.py`：加上檔案很小、寫很大的圖 `huge.png`（8000×8000，7.8 KB）要說「照片太大」。
  - `prCcheck/form.py`：跟上 10/19（紅字多一行說出原因）、10/20（講「3 下，收緊腹部」）、10/24（腳跟離地的新量法）。
  - `bal24/`：平衡與重心。`node make_fake.mjs <網站資料夾>` 做出站直 → 往前倒 15° → 正面的假 AI，也算出網站應該算的重心（`expected.json`）和重播用的 `stand.json`；`python3 check.py <網站資料夾>`：數據面板、畫面上的記號、重播分析（36 項）。`real.mjs 檔案 …`（`ROOT=<程式資料夾>`）：實測檔每一下最低時、站直時的重心和前後晃動；`com.mjs`、`com_ankle.mjs`、`ratio.mjs`：比較「腳跟 0%～腳尖 100%」和「以腳踝、小腿長為準」兩種寫法。
- 10/25：
  - `goal25/`：四個動作自訂目標。`node make_fake.mjs <網站資料夾>` 做出棒式一直線撐 22 秒、深蹲 4 下的假 AI；`python3 check.py <網站資料夾> [old]`：首頁「目標」卡片（自己填、填錯、重新整理還在、320 寬、axe-core）、棒式報時和倒數（完整語音、只講錯誤、不講話的嗶聲、沒設目標不報）、深蹲「3 下，完成目標」、總結（35 項；加 `old` 在舊程式上跑，預期失敗，「沒設目標和以前一樣」那項舊程式也要通過）。`hud_shot.py <網站資料夾>`：直拿 320～390 寬、橫拿時次數框上面的「目標」字樣不會和左右兩組重疊（拍照看）。
  - `r10/reclimit.py`：改成等錄到第一格再往後跳時間（錄製的開始時間是第一格畫面進來時才記，以前偶爾第一格還沒進來就跳，「剩 30 秒」不會出現）。`r10/race_proof.py`：刻意讓按錄製和跳時間同時發生，重現這個失敗。
  - `csv25/check.py <網站資料夾> <port> [old]`：運動紀錄下載 CSV（首頁放 13 次紀錄＋1 筆壞掉的：按鈕寫全部幾次、檔名、BOM、表頭、13 列、深蹲和棒式那一列、axe-core、320／390 寬；加 `old` 確認舊程式沒有這個按鈕）。
- 10/26：
  - `main26/check.py <網站資料夾> <port> <實測檔資料夾>`：實測報表頁（真的瀏覽器）讀 10/20 的實測檔，整體的數字和寫進使用說明的一樣；使用說明「第一次實測的結果」320～1280 寬、axe-core（實測檔是組員的錄影，不放進這個分支）。
  - `prop26/`：示範模式（用一段影片代替鏡頭）。先 `bash prep.sh <網站資料夾>`（用 goal25 做假的 AI、改成一直重複，再用 `make_videos.py` 在 Chromium 裡錄 WebM 測試影片：容器沒有 ffmpeg、Chromium 也不能播 mp4），再 `python3 check.py <網站資料夾> <port> [old]`（25 項：計次、講話、播完的總結不存、「選擇動作」照常、壞檔案、實測模式、真的 AI、版面、axe-core；加 `old` 確認舊程式沒有這個按鈕）。
  - `reg2.sh`：「手機轉向」（`r3/rotate.py`）的完整輸出另外存在 `r3/rotate_last.txt`（10/21 失敗過一次、當時只看得到「1 FAILED」）；畫面上的輸出不變，比對方法不變。
  - 套件檢查（不用工具）：在暫存資料夾寫只有那幾個套件的 `package.json`，`npm install --package-lock-only --ignore-scripts` 再 `npm audit`；方法寫在專案的 `docs/architecture.md` 第八節。
- 10/27：
  - `main27/check.py <網站資料夾> <port> [old]`：運動總結的「每一下」圖表（19 項，假的 AI 用 `../goal25` 的 `fake_*.mjs`，先跑那裡的 `make_fake.mjs`）：深蹲 4 下關鏡頭後兩張圖（深度、秒數）、顏色、說明、最深的數字和總結的「最低」一樣、平均線和「每下約幾秒」一樣、數字畫在圖裡、表格；棒式目標 18 秒的目標線；320、390 寬不超出、表格在自己的框裡；axe-core；加 `old` 確認舊程式沒有圖。
  - `main27/mixed.py <網站資料夾> <port>`：只拍照（不判斷）：三種深度顏色混在一起、30 下（橫軸編號隔開）、壞掉的那一下（編號空一格）。
  - `maint27/check.py <網站資料夾> <port> [old]`：重播分析用同一套圖（20 項）：首頁鏡頭畫面錄 4 下假的深蹲（不倒數）→ 下載 JSON（存成 `maint27/rec_squat.json`，是假的 AI，不是真人）→ 重播分析讀同一個檔，每一下的角度、深度、秒數、平均線和首頁一樣；和重播頁原本的表格對得起來；換動作收起來、換回來又出現；合成示範資料選了深蹲才有圖；320、390 寬；axe-core；加 `old` 確認舊程式的重播頁沒有圖。
- 10/28：
  - `fat28/real.mjs`、`real2.mjs`：`ROOT=<網站資料夾> node real.mjs <實測檔資料夾>`。10/20 的實測檔每一組前三分之一和後三分之一差多少（訂疲勞分析的門檻用），`real2.mjs` 用網站的疲勞分析跑每一組、運動中會不會提醒（實測檔是組員的錄影，不放進這個分支）。
  - `main28/`：疲勞分析。先 `node make_fake.mjs <網站資料夾>`（tired：6 下正常＋6 下又淺又慢；steady：8 下一樣），再 `python3 check.py <網站資料夾> <port> [old]`（18 項：總結、數字和每一下的表格對得起來、第 8 下提醒一次、只講錯誤、差不多、4 下、棒式、320／390、axe-core；4 下深蹲、棒式用 `../goal25` 的假 AI）。
  - `maint28/`：極端情況。先 `node make_fake.mjs <網站資料夾>`（9 下、站著休息 35 秒、再 9 下），再 `python3 check.py <網站資料夾> <port> [old]`（25 項：假資料直接畫 100 下、停住 40 秒、1 下、中途休息；假的 AI 休息後再提醒；`old` 是 4 項：320 寬會疊、縱軸到 40 秒）。
  - `prop28/check.py <網站資料夾> <port>`：研究成果頁（21 項：三種寬度、大數字、表格不捲動、axe-core、錨點和連結、數字和使用說明一樣）。
- 10/29：
  - `flu29/`：訂動作流暢度的門檻用。`ROOT=<網站資料夾> node dump.mjs <實測檔資料夾>` 把每一下的角度曲線存成 `reps.json`，`node an.mjs [速度比例 0.2] [毫秒 150] [邊緣 0.15]` 用不同條件算每一組卡住幾下，`ROOT=<網站資料夾> node real.mjs <實測檔資料夾>` 用網站的 fluency.js 跑每一組（實測檔和 `reps.json` 是組員的錄影算出來的，不放進這個分支）；`curvecheck.mjs` 看單元測試的假曲線長怎樣。
  - `main29/`：動作流暢度。先 `node make_fake.mjs <網站資料夾>`（6 下，第 3 下下去到一半停 0.5 秒），再 `python3 check.py <網站資料夾> <port> [old]`（13 項：只有第 3 下的提示寫「卡了一下」、不講話、總結、平均和「每下約幾秒」一樣、表格的「順不順」、深度圖的說明、4 下、棒式、320 寬、axe-core；4 下深蹲、棒式用 `../goal25` 的假 AI；`old` 確認舊程式沒有）。
  - `maint29/`：運動 30 分鐘。先 `node make_fake.mjs <網站資料夾>`（一直重複做深蹲，每 10 下約 32.7 秒），再 `python3 soak30.py <網站資料夾> <port> [分鐘，預設 30]`（每 2 分鐘量記憶體、畫面元素、事件監聽、排著的長計時器、每秒幾格、主畫面忙碌、次數；第 10～12 分鐘打開數據面板；最後關鏡頭看總結；不到 10 分鐘時每 30 秒量一次）。`heapsample.py <網站資料夾> <port> [分鐘]`：記憶體取樣，前半和全部各拍一次，列出留最多、變多的程式位置（`draw :8` 是測試工具的假鏡頭，不是網站的）。`repsize.mjs`（`node --expose-gc`）：一下的資料大約多大。
  - `prop29/`：加到手機主畫面。`make_icons.py <輸出資料夾>` 用 Chromium 畫四張圖示；`check.py <網站資料夾> <port> [old]`（29 項：六頁的 manifest、圖示大小、捷徑、Chrome 說可以安裝、按鈕什麼時候出現、從主畫面打開不出現、使用說明、320 寬、axe-core；`old` 2 項）。Playwright 一般的視窗算無痕，Chrome 不讓無痕安裝，「可以安裝」要用 `launch_persistent_context`；這版 Chromium 的 CDP 不能假裝 display-mode，改在網頁裡假裝。
- 10/30：
  - `main30/`：動作穩定度。先 `node make_fake.mjs <網站資料夾>`（fake_sway：深蹲 6 下、後 3 下前後晃 ±13 像素；fake_plank：棒式 26 秒、後半髖部上下晃；fake_pushup：伏地挺身 3 下），再 `python3 check.py <網站資料夾> <port> [old]`（17 項：表格「晃動」、那一句的平均／最多的一下／前段後段、棒式、伏地挺身沒有、320 寬、axe-core；`old` 也印出舊程式 320 寬的表格寬度和 axe-core）。`proto.mjs`、`ref.mjs`、`ref2.mjs`、`ref3.mjs <網站資料夾>`：示範動畫加雜訊、前後晃、底部停幾格時算出來的數字（訂說明裡的參考數字用）。
  - `maint30/`：無障礙。`aria.py <網站資料夾> <port> [plank]`：運動完的總結，印出螢幕閱讀器拿到的（Playwright 的 aria snapshot，用 `../main30` 的假 AI）；`pixdiff.py <舊的網站資料夾> <新的網站資料夾>`：重播分析、實測報表、量角器三頁 320／1280 寬整頁拍照，PNG 一樣才算一樣（這個環境 python3 的 PIL 壞的，用檔案的 md5 比）。
  - `main28/check.py`：疲勞分析每一項的名稱後面多了「：」（10/30），比名稱時去掉；`main29/check.py`：表格「順不順」後面多一欄「晃動」（10/30）。
- 10/31：
  - Firebase AI 的程式（AI 教練用）：`fb/node_modules/firebase/` 裡的 `firebase-app.js`、`firebase-ai.js` 就是 gstatic 上的同一份（12.19.0）；這個環境連不到 gstatic、firebase.google.com，測試時用 route 換成這兩個檔。
  - `main31/real_sdk.py <網站資料夾> <port>`：AI 教練（主線），真的 Firebase AI 程式、假的 Gemini 伺服器（firebasevertexai.googleapis.com），3 種：正常、`disabled_403.json`（10/31 真的打一次拿到的 403，AI Logic 還沒開）、模型 404；12 項。用 `../main30` 的 fake_sway（先跑那裡的 `make_fake.mjs`）。`shot.mjs`：總結的教練建議拍照（320、1280 寬）。
  - `maint31/real_sdk.py <網站資料夾> <port> [情況…]`：AI 教練的失敗情況（取代上面那個），12 種：ok（列點的回答整理好）、disabled、busy429、model404、safety、promptblock、promptblock2（擋下但沒附 safetyRatings，firebase-ai.js 自己出錯）、english、number、abort、hang（等 10 秒）、offline（按結束前 `set_offline`）。Playwright Python 的 route 處理函式只能有一個參數（兩個的話第二個會被塞 request）。
  - `maint31/flaky_sway.mjs <網站資料夾> <慢幾倍…>`：CPU 調慢（CDP `Emulation.setCPUThrottlingRate`）時，瀏覽器算的晃動、node 每秒 30 格算的、照瀏覽器真的拿到的格子（`usedFrames`）重算的差多少（10/31 CI 失敗的原因：慢 8 倍時每秒 30 格的差到 0.8，照拿到的格子 0.0）。`fps_sway.mjs`：只用 node，假裝每秒 10～30 格、時間抖動時算出來的晃動。
  - `maint31/chain.sh`：合併前在主要資料夾依序跑（專案的瀏覽器測試 → real_sdk → main28／29／30 → voice20 → 完整回歸），一次一個。
  - `main28/check.py`、`main29/check.py`：關鏡頭後的教練建議會說「放慢」「卡了一下」，檢查「運動中沒講」時不算「教練建議：」開頭的那句。
  - 安全規則測試要先開模擬器，再帶 `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npm run test:rules`（沒帶會全部跳過）。
- 11/1：
  - `main1101/cloud_growth.py <網站資料夾>`：成長曲線讀雲端的紀錄，用真的 Firebase 程式＋本機模擬器＋專案的 firestore.rules（10 項：只在雲端的畫進來、管理者權限塞的被改過的那筆不算、另一個匿名帳號讀不到別人的、規則全部拒絕時先畫這台裝置的、規則恢復後再打開讀得到）。先開模擬器、先跑 `node make_records.mjs <網站資料夾> > records.json`（6 次深蹲的合成紀錄＋預期的那一句）。
  - `main1101/shot.mjs <輸出資料夾>`：成長曲線拍照（320、1280 寬，14 天的合成紀錄）。`rec_try.mjs`：在 node 用重播的同一套程式算合成錄製檔（js/data/synth.js）的疲勞、流暢度、穩定度。
  - `main1101/chain.sh`、`chain_m.sh`：主線、保養合併前在主要資料夾依序跑的腳本（模擬器用 `pkill -f "[f]irebase emulators:start"` 關：不加括號的話 pkill 會連自己的 shell 一起砍掉）。
  - 專案裡新增 `tests/browser/growth.test.mjs`（成長曲線、重播的三段）、`consistency.test.mjs`（同一次運動手機上、雲端、重播的數字一樣）；假的 Firebase 多了匿名登入和 Firestore（`window.__fakeCloud`）。
  - `maint1101/`：資料一致性。`node tround.mjs <小數幾位> <幾次>`：同一串棒式，時間用原本的（有小數）和四捨五入到幾位各算一次，看動作穩定度那一句一不一樣（整數毫秒 60 次有 2 次不一樣，第 1、2 位都 0 次 → 錄製檔的時間改成存到第 2 位）；`cround.mjs`：座標存到小數第 5 位前後（加很多位小數的雜訊，40 次都一樣）；`findseed.mjs`：找一組「整數毫秒會差、第 2 位不會差」的時間（單元測試 `tests/consistency.test.mjs` 用的 seed 7）；`debug_plank.mjs`：首頁做一組棒式（邊做邊錄），把首頁真的拿到的格子（usedFrames）和錄製檔一格一格比、兩邊在 node 各算一次（11/1 找到還在撐就停止錄製時首頁多算 0.3 秒）。
- 11/2：
  - `main1102/equiv.mjs`：合成的實測檔（專案的 `tests/synthetic-sets.mjs`）每一下每條規則，「規則報錯 ⇔ 特徵 > 門檻」（`SUBJ=A,B` 選受測者；11/2 四位 504 個全部對得上，專案裡的 `tests/features.test.mjs` 也有）。`plank_dbg.mjs`：棒式合成組故意做錯的程度、撐了幾秒、特徵（11/2 用它發現受測者代號直接當亂數起點時每個人一樣）。`try_synth.mjs`：合成組的下數、抓到幾下、特徵（`W=lunge` 只看一個動作；調弓箭步故意做錯的幅度用的）。
  - `main1102/old_axe.mjs`：`SITE_ROOT=<改之前的資料夾>` 打開實測報表、載入合成的實測檔後整頁 axe-core（11/2 確認 landmark-unique 是 10/30 起就有的）。
  - `main1102/chain.sh`、`chain_m.sh <資料夾> <標記>`、`chain_m2.sh`：主線、保養合併前依序跑（自動測試 → 專案的瀏覽器測試 → report21 → 完整回歸）。保養在 git worktree 先跑瀏覽器測試（等主線的 GitHub 測試時），程式和主要資料夾逐檔 cmp 一模一樣後，主要資料夾只跑自動測試和完整回歸。
  - 專案裡的命令列：`node tools/dataset.mjs --synthetic A,B,C --test C --out x.csv`：合成的 AI 模型資料、照受測者分訓練和測試。
- 11/3：
  - `main1103/explore.mjs`：合成的受測者（`SUBJ=A,B,…`，預設 A～H）每個動作每種標記，每個特徵的範圍、規則抓到幾下（11/3 用它發現合成資料做對、做錯完全分得開，加上每個人本來的樣子）。
  - `main1103/chain.sh`（主線）、`chain_mw.sh`（保養在 git worktree 跑自動測試、瀏覽器測試）、`chain_m2.sh`（等 worktree 的瀏覽器測試跑完，主要資料夾跑自動測試＋完整回歸）。
  - 專案裡的命令列：`node tools/train.mjs --synthetic A,B,C,D,E,F,G,H --test G,H`（一種分法）、`--cv`（交叉驗證，每一位輪流當測試）、`--out models.json`（存模型）。
- 真的 Firebase 專案：專案裡的 `npm run test:live`（在這個環境要加 `NODE_USE_ENV_PROXY=1`）；瀏覽器版 `fbreal/browser_real.py`（見上面的憑證）。`fbreal/emu_util.py`：模擬器換規則、清空、看剩下的資料。
- 用法：`cd $S/<資料夾> && python3 <腳本>.py /home/user/claude-workspace`
- 11/3 下午（11/4～11/8 的工作提前做）：
  - `main1104/chain.sh`：主線（AI 模型放進網站）合併前在主要資料夾依序跑：自動測試 → 專案的瀏覽器測試 → report21 → maint27 → 完整回歸。`main1104/shot_ai.mjs <輸出資料夾>`：重播分析的 AI 判斷（390、1280 寬）、實測報表 AI 模型那一行拍照。
  - `main1104/draft/apply_maint.py`：保養（整合測試）的草稿套到主要資料夾（`tests/browser/ai-site.test.mjs`、harness 的 `serve(root)`、資料一致性多一項、文件）；把裡面的 `W` 換成 git worktree 的路徑，就能先在 worktree 跑。
  - `main1105/chain.sh`：保養＋凍結檢查，依序：自動測試 → 瀏覽器測試 → 模擬器（安全規則、`fbcheck/cloud.py`）→ 真的 Firebase（test:live）→ report21 → maint27 → 完整回歸。安全規則的測試要用 `npx firebase-tools@15.34.1 emulators:exec --only auth,firestore --project demo-sport "npm run test:rules"`（或自己帶 `FIRESTORE_EMULATOR_HOST`），不然全部跳過（11/3 第一次寫漏了，另外補跑）。
  - `main1106/`（簡報、進度地圖、示範影片；都不放進專案）：
    - `render.mjs <slides 資料夾> <輸出資料夾> id…`：簡報每一頁放進 1920×1080 檢查有沒有超出（本機的文泉驛正黑，中文字寬和 Noto Sans TC 一樣）。改簡報、進度地圖的腳本（`slides_week3.py`、`map_edit.py`、`timing.py`）裡面有這兩頁的文字，只放在暫存區、不備份到這裡（這兩頁只有使用者看得到；要改時先用 Artifact 的 `read` 讀線上版本）。
    - `shot_slide.mjs <輸出資料夾>`：第 29 頁的截圖（合成受測者 K 故意屁股太高的伏地挺身，seed 112＝實測報表的那一組），也照 PR 的「怎麼試」走一次。`kpick.mjs`：K 的 9 組每一下 AI 和規則的判斷、哪幾組不一樣、K 全部各猜對幾下。
    - `record_demo.mjs <輸出資料夾>`：錄示範影片（Playwright 的 recordVideo，1280×720：首頁深蹲 6 下、總結、重播分析的 AI 判斷、研究成果頁），再用 `ffmpeg -c:v libx264 -pix_fmt yuv420p` 轉成 mp4。
  - 10/18 第一次備份時順手放進來的簡報、進度地圖（`artifact-files/`），和裡面有這兩頁文字的腳本（`main1102/map/map_edit.py` 等），11/3 刪掉了：不是測試工具，這兩頁只有使用者看得到；最新的版本在線上，要改先用 Artifact 的 `read` 讀。
- 11/7～11/8（更多 AI：即時 AI 判斷、AI 自動辨識動作、手勢控制、AI 全自動、AI 評分、AI 解釋、對照圖、整合測試、追加 3 項）：
  - `main1107*/chain.sh`、`main1108a/chain.sh`、`main1113/chain.sh`：每一項合併前在主要資料夾依序跑（自動測試 → 專案的瀏覽器測試 → report21 → maint27 → 完整回歸），一次一個。
  - `n2dev/`：AI 評分、AI 解釋設計時的試算（`scores.mjs` 合成受測者每一下的分數、`explain.mjs` AI 的界線、`explore.mjs` 特徵的範圍）。
- 11/8 保養（全部 AI 一起開 30 分鐘）：
  - `maint1108/make_fake_ai.mjs <網站資料夾>`（在 maint1108 裡跑）：做出一直重複的假 AI（fake_ai.mjs／.js，一輪 104 秒：深蹲 8 下 → 舉手開始錄影 → 深蹲 4 下 → 舉手結束 → 伏地挺身 8 下 → 弓箭步 8 下）。
  - `maint1108/soak_ai.py <網站資料夾> <port> [分鐘] [off]`：AI 全自動、手勢錄影、每一下的 AI 判斷一起開，每 2 分鐘量記憶體、畫面元素、事件監聽、長計時器、每秒格數、忙碌比例、換了幾次動作、錄了幾段（`off`：都關、只選深蹲，比較用）。事件監聽、畫面元素會跟著錄製檔清單變多（每錄一段 4 個、約 22 個），看的時候要扣掉；結果在 `soak30_ai.txt`（30 分鐘）、`soak6_final.txt`（最後的程式 6.5 分鐘）。
  - `maint1108/keep_probe.mjs`、`trim_probe.mjs`、`trim_probe_new.mjs`、`grid2.mjs`、`debug_ls.mjs <網站資料夾>`：AI 全自動換動作時的次數（示範動畫三個動作兩兩互換、中間停 0～6 秒，合成受測者 K、I、J；幾種做法比較，找到同一下兩個動作都算到）。
  - `maint1108/record_ai_demo.mjs <輸出資料夾>`：錄「這週的 AI」合成示範影片（兩段，再用 ffmpeg 接起來轉 mp4）。
  - `maint1108/chain.sh`：合併前依序跑（自動測試 → 瀏覽器測試 → report21 → maint27 → 完整回歸，最後比對摘要行、PASS 數、md5）。
- 11/9 保養（AI 全自動和 AI 教練一起用、安全複查）：
  - `maint1109/speech_probe.mjs <網站資料夾> [coach]`：AI 全自動換動作時講了什麼、什麼時候被打斷（假的講話每個字 180 毫秒才講完，記下開始、講完、取消；`coach`：打開 AI 教練、假的 Gemini 3 秒才回答）。11/9 用它找到換動作時 Gemini 的回答切斷「開始數伏地挺身」、蓋掉報數。
  - `maint1109/fuzz_replay.mjs <網站資料夾>`：56 個被改壞的錄製檔（動作名稱、實測資訊、座標、時間、3D 座標、meta 放 HTML）× 5 種分析的動作丟進重播分析，看程式錯誤、alert、NaN、undefined；`fuzz_check_base.mjs`：原本的檔案 AI 的幾段真的有寫。`fuzz_home.mjs`：首頁運動中假的 AI 偶爾給壞掉的座標。其中 8 個檔案放進專案的 `tests/browser/ai-safety.test.mjs`。
  - `maint1109/chain.sh`：合併前依序跑（自動測試 → 瀏覽器測試 → report21 → maint27 → 完整回歸，最後比對）。
  - `worker/robust.py` 修正（11/9）：要讓下載卡住的情境（`hang`，例如 `restarthang`）開新分頁時不用 Service Worker。網站的 Service Worker 有時在測試動手之前就把 AI 檔案存起來，重新啟動直接用存好的、不經過網路（Playwright 的 page.route 也攔不到 Service Worker 發的請求），「網路卡住」就沒發生、等不到「AI 無法使用」的提示，完整回歸只有 36 個 PASS（11/9 連兩次）。

- 11/10 保養（照現場示範的腳本跑一遍、彩排準備）：都是示範動畫的火柴人改的合成骨架，不是真人；在 maint1110 裡跑
  - `maint1110/demo_frames.mjs`：合成骨架（側面站、正面站（面向或背對鏡頭）、側面走過畫面、正面走向手機／走遠）和照現場示範排好的一整段 `demoScript(哪幾下前傾)`。
  - `maint1110/walk_probe.mjs`：上面幾種站、走路照重播分析的 AI 全自動分段（和首頁同一套）一格一格跑，印出每 0.5 秒畫面上 AI 猜的、有沒有換、每一段幾下。`side_probe.mjs`：正面站之後轉側身，幾秒後畫面上寫「站著」（3.5 秒）。`plank_probe.mjs`：伏地挺身做完撐著停 0～8 秒，幾秒會換成棒式（5 秒以上）。
  - `maint1110/demo_dryrun.mjs`：手機寬度（390×844）照現場示範跑一整段（`PATTERNS=00010,00011` 選哪幾下前傾），記下卡片的字、講的話和第一下開始差幾秒、每一下提示的第二行、總結（AI 判斷、AI 評分、AI 解釋、對照圖、教練建議），再跑第二段（深蹲 4 下 → 伏地挺身 4 下）。結果在 `dryrun2.txt`。11/14、11/15 凍結後再跑一次，確定報告當天的流程照常。
  - `maint1110/record_ai_demo2.mjs <輸出資料夾>`：照 11/10 的腳本（最後 2 下故意前傾）錄備案的合成示範影片，兩段再用 `ffmpeg -filter_complex "[0:v][1:v]concat=n=2:v=1:a=0,fps=30,format=yuv420p[v]" -c:v libx264` 接成 mp4。
  - `maint1110/chain.sh`：合併前依序跑（自動測試 → 瀏覽器測試 → report21 → maint27 → 完整回歸，最後比對摘要行、PASS 數、md5）。
- 11/10 下午（組員實體測試的錄製檔，真人）：真人的錄製檔、分析結果只放暫存區的 `real1110/raw`、`real1110/result*.txt`，**不備份到這裡**（repo 是公開的）；這裡只放分析用的程式，給錄製檔的資料夾就能跑：
  - `real1110/meta.py <資料夾>`（`python3 -I`）：每個檔案的動作、秒數、格數、校正、有沒有實測資訊（只讀 meta，不印座標）。
  - `real1110/analyze.mjs <資料夾>`：照重播分析同一套算每一段：次數、每一下的規則錯誤和最嚴重數字、AI 判斷、AI 評分、AI 猜的動作、拍攝品質（每秒幾格、幾成畫面有人、側面／斜側面／正面），最後一張總表。`summary.mjs <檔案>`：運動總結的句子。`agree.mjs <資料夾>`：AI 判斷和規則一樣幾下、AI 自動辨識動作每一段最常猜的對不對。
  - `real1110/timeline.mjs <檔案> [從] [到]`：每 0.25 秒的手肘／膝蓋／髖部角度、身體和地面夾角、側面還是正面、計次狀態和提示、AI 猜的。`formline.mjs <檔案> <規則> <從> <到>`：某條錯誤規則每一格的數字、真的做錯、紅字有沒有亮（11/10 用它找到紅字的尾巴算進下一下）。
  - `real1110/framing.mjs <資料夾>`：伏地挺身、棒式趴著時頭、肩、手肘、手腕、腳踝看得到／看不清楚／在畫面外各幾成。`dips.mjs <資料夾>`：不用網站的計次，自己數手肘伸直 → 彎下去 → 伸直幾次，和網站比。
  - `real1110/chain.sh`：#137 合併前依序跑的測試（自動測試 → 瀏覽器測試 → report21 → maint27 → 完整回歸）。
- 11/10 晚上總體檢（外部套件、真手機效能、程式和網站、後台）：
  - 新版 MediaPipe 先比輸出（`audit1110/tools/mp_compare.mjs [lite|full] [CPU|GPU]`）：同一批 150 格畫面（`mp/pose.jpg` 平移、縮放）給每個版本算，比骨架座標、關節角度、每格毫秒。準備：`cd $S/audit1110/mpver && for v in 1.0.1 1.2.2; do mkdir -p pack_$v v$v && (cd pack_$v && npm pack --silent @mediapipe/tasks-vision@$v && tar -xzf *.tgz -C ../v$v --strip-components=1); done`，再把 `mp/pose.jpg`、`mp/pose_landmarker_lite.task`、`mp/pose_landmarker_full.task` 複製到 `audit1110/mpver/`（`compare.html` 已經在裡面）；要比的版本寫在腳本的 `VERS`。11/10 的結果：1.0.1、1.1.1、1.2.0、1.2.2 完全一樣。
  - AI 教練用真的 Firebase AI 程式（`audit1110/tools/ai_sdk_check.mjs <firebase 套件資料夾> [網站資料夾]`）：Firebase 的程式從 npm 套件給（這個環境連不到 gstatic），Google 的伺服器換成假的，13 項（送出去的網址和設定、只送數字、讀回答、每種錯誤說的原因）。現在的版本：`node ai_sdk_check.mjs $S/fb/node_modules/firebase`。試新版 Firebase：另外裝一份（`mkdir fb13 && cd fb13 && npm init -y && npm install --ignore-scripts firebase@13.2.0`），網站要用複本並把 `js/cloud/config.js` 的 `FIREBASE_VERSION` 改成新版（Firebase 的檔案裡寫死自己版本的網址，只換檔案不換網址會出現「Service AI is not available」）；雲端同步檢查同理（`fbcheck/cloud.py` 的 `FB`、`SDK` 兩個常數改成新版，網站資料夾給複本）。
  - `audit1110/tools/site_check.py <網站資料夾>`：不開瀏覽器的結構檢查（重複的 id、label／aria 指到的 id、連結和錨點、import 的檔案、程式用到的畫面元素每一頁有沒有、沒被載入的 JS）。
  - 靜態檢查：`mkdir -p $S/audit1110/lint && cd $S/audit1110/lint && npm init -y && npm install --ignore-scripts eslint@9 globals`，設定檔 `audit1110/lint/eslint.config.mjs`（只開會是 bug 的規則）；ESLint 不檢查設定檔資料夾以外的檔案，先把專案的 `js/`、`sw.js`、`tests/`、`tools/` 複製到 `lint/src/` 再 `node_modules/.bin/eslint -c eslint.config.mjs src`。
  - `real1110/perf.py <錄製檔資料夾>`（`python3 -I`）：真手機的每秒格數、兩格的間隔（中位數、95%、最大）、卡頓次數、AI 每格毫秒、運算方式（只讀 meta 和時間）。
  - 離線功能：`cd $S/sw && python3 sw_test.py /home/user/claude-workspace`（7 項）。套件的安全檢查照 `docs/architecture.md` 第八節（`npm install --package-lock-only --ignore-scripts` 再 `npm audit`）。
  - `audit1110/chain.sh`：合併前依序跑（自動測試 → 瀏覽器測試 → 安全規則（emulators:exec）→ report21 → maint27 → 完整回歸）。
- 11/17 大翻查（安全、隱藏的 bug、網站改版）和 App Check：
  - `maint31/real_sdk2.py <網站資料夾> <port> [情況…]`：`real_sdk.py` 加上 App Check（取代它）。真的 Firebase 程式（firebase-app、firebase-ai、firebase-app-check），reCAPTCHA Enterprise 的程式、換通行證的伺服器（content-firebaseappcheck.googleapis.com）、Gemini 的伺服器都換成假的；14 種：原本的 12 種，加上 `recaptcha_blocked`（reCAPTCHA 的程式載不到：6 秒放棄、不問 Gemini）、`exchange403`（Google 不給通行證：馬上放棄）。每一種都檢查問 Gemini 時有沒有附上通行證（`X-Firebase-AppCheck`）、通行證只換一次、用網站的金鑰和看不見的小框。假的 reCAPTCHA 一定要呼叫 render 時給的 `callback`：App Check 的程式靠它確認成功，沒呼叫就當作失敗。
  - `audit1117/shots.mjs <網站資料夾> <輸出資料夾>`：六頁 × 手機（390）、電腦（1280）的截圖（用專案的 `tests/browser/harness.mjs`、假的 AI）。`pair.mjs <改之前> <改之後> <輸出>`：同名的截圖左右並排（環境的 PIL 壞掉時用這個；`pair.py` 是 PIL 版）。
  - `audit1117/contrast.mjs`：研究成果頁 320 寬只跑 axe-core 的顏色對比（要 `AXE_CORE`）。`protractor_smoke.mjs <照片>`：量角器選照片後畫出兩條線、用鍵盤移一個點，線跟著動（畫線改成 createElementNS 之後的確認）。
  - 沒有放進來的：網站改版用的 `audit1117/redesign.py`（改 CSS 的工具，不是測試）、改進度地圖的腳本（裡面有那一頁的文字）。
  - 合併前依序跑：專案的瀏覽器測試 → 完整回歸（一次一個）；完整回歸這次約 30 分鐘。
- 11/18 老師在白板寫的四個指標（精確率 precision、準確率 accuracy、召回率 recall、F1）：
  - `metrics1118/four.mjs`（在專案資料夾跑：`node $S/metrics1118/four.mjs`）：用 11/3 的交叉驗證（合成受測者 A～H 輪流當測試，504 下）算 AI 模型、規則、DTW 的四個指標，「做錯」當作要抓的那一類；也算「分到對的那一種」和每一種平均的 F1（macro-F1）。11/18 的結果：AI 98.4%（四個都是）、規則 精確率 94.0%／召回率 78.9%／準確率 86.7%／F1 85.8%、DTW 51.5%／73.3%／52.1%／60.5%。
  - 真人：10/20 規則（研究成果頁的數字：抓到 49、漏掉 1、誤報 7、沒事 43）精確率 87.5%、召回率 98%、準確率 92%、F1 92.5%；11/10 AI 認動作（real1110 的 15 段，用錄的時候選的動作當答案）準確率 73%，伏地挺身 89%／89%、深蹲 50%／100%、弓箭步 100%／50%、棒式召回率 0%。
- 11/18 YOLO26n-pose 小試驗（老師要 MediaPipe 和 YOLO 兩個模型讓使用者選；只在暫存區，網站沒改）：在 `$S/yolo` 跑，`yolo1118/` 的檔案複製過去
  - 準備（約 15 分鐘，venv 約 6 GB）：`cd $S/yolo && python3 -m venv venv && venv/bin/pip install ultralytics onnx onnxslim onnxruntime`（torch 從 PyPI 裝，會帶 CUDA 的套件；download.pytorch.org 連不到）。模型：`mkdir -p weights && curl -sSLo weights/yolo26n-pose.pt https://github.com/ultralytics/assets/releases/download/v8.4.0/yolo26n-pose.pt`（sha256 開頭 eb3bb8268828aeaf；api.github.com 查不到這個 repo 的 release，直接用網址）。網頁執行：`mkdir web && cd web && npm init -y && npm install onnxruntime-web@1.31.1`。MediaPipe：`ln -s $S/mp mp && cp $S/mp/pose.jpg .`
  - `export.py`（`venv/bin/python export.py`）：轉成 ONNX（640、320），`nms=False` 才是一對一的輸出 `[1,300,57]`（每一列 x1 y1 x2 y2 分數 類別 + 17 點 × x y 可信度）；不加的話是 `[1,56,8400]` 要自己做 NMS。256：把 `(640, 320)` 改成 `(256,)`。int8：`onnxruntime.quantization.quantize_dynamic(…, weight_type=QuantType.QUInt8)`。模型是 Ultralytics 的 AGPL-3.0，**不放進這裡**。
  - `bench.mjs <onnx 檔…>`：用 `server.py`（加上跨來源隔離的標頭，才能多執行緒）開 `bench.html`，同一張照片每個 YOLO 和 MediaPipe lite、full 各跑 15 次（先暖機 3 次）印中位數；`THREADS=4` 多執行緒、`NO_MP=1` 不跑 MediaPipe；`kpts_<大小>.png` 畫出 YOLO 的 17 點。`compare.mjs`：`compare/side_by_side.png`，同一張照片左邊 MediaPipe 33 點（紅圈＝腳跟、腳尖）、右邊 YOLO 17 點。
  - 11/18 的結果（這台 4 核 2.1 GHz、無頭 Chromium、WASM、每張毫秒中位數）：YOLO 640 418.6、320 125.2、256 94.7、int8-320 112.1（分數從 0.94 掉到 0.77）、4 執行緒 320 114.7／640 433；MediaPipe（IMAGE 模式、CPU）lite 69.2、full 83.8。320 抓的點和 640 幾乎一樣。
- 11/21 YOLO 研究（用法、網頁上的跑法、和網站的銜接；只在暫存區，網站沒改）：`yolo1121/` 的檔案複製到 `$S/yolo`（`wk/` 複製到 `$S/yolo/wk/`），先照上面 11/18 的步驟準備 venv、weights、web、mp
  - LiteRT 轉檔工具：`cd $S/yolo && venv/bin/pip install "litert-torch>=0.10.0" "ai-edge-litert>=2.3.0,<2.4.0" "ai-edge-quantizer==0.10.*"`（約 2 分鐘；會把 torch 換成 2.14.x，litert-torch 0.10 只接受 torch < 2.15）。`venv/bin/python export2.py`：LiteRT fp32、w8a32（壓縮，3.3 MB）和 ONNX fp16（6 MB），輸入 320。`export3.py`：YOLO26n 640 的 LiteRT、YOLO26s 320 的 LiteRT（先 `curl -sSLo weights/yolo26s-pose.pt https://github.com/ultralytics/assets/releases/download/v8.4.0/yolo26s-pose.pt`，sha256 開頭 a083adb42303728a）。這版 LiteRT 檔的輸入是 `[1,3,320,320]`（和 PyTorch 一樣），輸出 `[1,300,57]` 的座標是 320 裡的像素（有的匯出是 0～1，程式看最大值判斷）。
  - LiteRT.js：`mkdir -p $S/yolo/pkg/lrweb && cd $S/yolo/pkg/lrweb && npm init -y && npm install @litertjs/core@2.6.0`。網頁用 import map 對到 `pkg/lrweb/node_modules/@litertjs/...`（jsDelivr 在這個環境連不到）。
  - `check_models.py <照片>`（`venv/bin/python`）：每個轉好的檔案的輸入輸出形狀、和 fp32 ONNX 差幾像素（11/18 的 int8 ONNX 平均差 6.9 像素、w8a32 2.0、fp16 0.2）。
  - `bench2.mjs '<參數>' …`：同一張照片比 `rt=ort|litert|mp`、`model=…`、`ep=wasm|webgpu`、`threads=`、`runs=`；用 `server.py`（127.0.0.1 才有 `navigator.gpu`；這裡的 WebGPU 是軟體模擬，只能確認跑得起來）。一次只跑一組比較穩（`for c in …; do timeout 240 node bench2.mjs "$c"; done`）；LiteRT 的 w8a32＋4 執行緒在這版會卡住。
  - 伏地挺身影片：`mkdir -p $S/yolo/data_dl/posevid && curl -sSLo $S/yolo/data_dl/posevid/solution_ci_pose_demo.mp4 https://github.com/ultralytics/assets/releases/download/v0.0.0/solution_ci_pose_demo.mp4`（Ultralytics 測試用的，2 秒 60 格，640×360；別人的作品，只放暫存區），`mkdir -p $S/yolo/frames && ffmpeg -i …mp4 -start_number 0 $S/yolo/frames/pu_%03d.png`。
  - `vid.mjs <輸出資料夾> 'm=lite' 'm=full' 'm=yolo&model=weights/x.tflite[&roi=1][&size=640]'`：60 格重複 3 次，MediaPipe（VIDEO 模式）或 YOLO（LiteRT）一格一格跑，存每一格的點；`roi=1` 是先框出人（上一格的框放大 25%、裁成正方形）再縮到 320。
  - `vid_analyze.mjs <資料夾>`、`vid_angles.mjs <資料夾>`（在專案資料夾跑）：換成網站的錄製檔，用網站的重播分析（`js/data/replay-core.js`）算伏地挺身幾下、每一下最低幾度、和 MediaPipe lite 每一格差幾度、近／遠那一側的可信度；撐在上面、最低點（第 36～43 格）的肘、髖、膝中位數。YOLO 的 17 點照 parked/f3_movenet.patch 的 keypoints.js 換成 33 點。11/21 的結果：MediaPipe lite 2 下（上面 157/177/169，最低 57/179/171）；YOLO26n 320 0 下（145/158/147）；先框出人 2 下；640 2 下；YOLO26s 2 下（163/174/162）。
  - `vid_draw.py`、`vid_zoom.py`（`venv/bin/python -I`，系統的 PIL 壞掉）：同一格畫兩個模型的骨架、放大手臂。
  - `wk/yolo-worker.js`＋`wk/test.html`：背景執行緒裡跑 LiteRT.js。要用一般的 Worker（LiteRT.js 用 importScripts 載入引擎，module worker 不行）；引擎的 .wasm 會照背景程式的位置找，所以 wasm 要放在同一個資料夾：`cd $S/yolo/wk && sed 's#from "@litertjs/wasm-utils"#from "../pkg/lrweb/node_modules/@litertjs/wasm-utils/dist/index.js"#' ../pkg/lrweb/node_modules/@litertjs/core/dist/index.js > litert-core.js && for f in ../pkg/lrweb/node_modules/@litertjs/core/wasm/*; do ln -sf "$f" .; done`。11/21：啟動 0.3 秒、主畫面最多晚 6 毫秒。
  - 研究結果整理在使用者的研究頁（不備份到這裡）。
  - 兩個模型同時跑（11/21 晚上）：`yolo1121/wk/mp-worker.js`（MediaPipe 在一般的 Worker 裡，importScripts `mp/node_modules/@mediapipe/tasks-vision/vision_bundle.js`，和網站的 pose-worker.js 一樣用 `self.Vision`）＋`yolo-worker.js`，`dual.html?yolo=<weights 裡的檔名>` 開 `http://127.0.0.1:8790/wk/dual.html`（`server.py`）：鏡頭每秒 30 格、每個模型閒著才接下一格，只跑 MediaPipe／只跑 YOLO／兩個一起各 8 秒，印每格毫秒、每秒算到幾格、主畫面最多晚幾毫秒。結果：MediaPipe lite 32 → 一起跑 30 毫秒，YOLO26n 壓縮版 44 → 44，主畫面最多晚 1.4～4.7 毫秒（4 核心，兩個背景執行緒各用一個核心）。
- 11/21 讓使用者自己選模型（第 2～6 步，PR #143、#144、#145）的真模型實測：`model1121/` 的檔案（先照上面 11/18、11/21 的步驟準備 `$S/yolo` 的 venv、weights、`pkg/lrweb`、`frames/`，和 `$S/mp`）
  - 示範影片 8 秒：`cd $S/p4e2e && ffmpeg -hide_banner -loglevel error -y -stream_loop 3 -i $S/yolo/data_dl/posevid/solution_ci_pose_demo.mp4 -t 8 -c:v libvpx-vp9 -b:v 600k -an pushup_x4.webm`（別人的作品，只放暫存區）。
  - `real.mjs <網站資料夾> <情境…>`（放在 `$S/p2e2e`）：首頁照常的流程，真的 LiteRT 引擎、真的 YOLO、真的 MediaPipe（jsDelivr、Google 的網址轉到暫存區的檔案），鏡頭換成 `frames/pu_*.png` 重複播。情境 `yolo-n`、`yolo-s`、`lite`（數伏地挺身 14 秒，印就緒時間、每格毫秒、次數、總結）、`switch`（開著鏡頭 lite → YOLO26n → full → YOLO26n → lite，每次幾秒、次數有沒有接著數）、`gpu`（加 `--enable-unsafe-webgpu`）。11/21：YOLO26n 每格 64～73 毫秒、26s 104 毫秒；換模型每次 0.7～1.8 秒、次數接著數、沒有錯誤。
  - `gpucheck.mjs`＋`gpucheck.html`（放進網站複本 `$S/p2gpu`）：同一張照片 WebGPU 和 CPU 各跑一次 YOLO26n，比分數和點差幾像素（11/21：分數一樣、最多差 0.0002 像素）。
  - `compare_real.mjs <網站資料夾> [A] [B]`（放在 `$S/p4e2e`；環境變數 `OUT` 輸出資料夾、`WORKOUT` 動作，預設伏地挺身）：模型對照頁跑 `pushup_x4.webm`，印卡片、每一下、角度差、曲線預設的關節，下載兩份錄製檔和 CSV、整頁截圖。11/21：lite 對 YOLO26n 240 格 36 秒，兩邊 3 下，每一下最低的手肘 YOLO 大 11～19°。
  - 校正：`node tools/calibrate-models.mjs <OUT>/rec_A.json <OUT>/rec_B.json`（A 用 full）。
  - 自己訓練（放在 `$S/p6e2e`）：`venv/bin/python -I tools/yolo-dataset.py $S/p4e2e/pushup_x4.webm <full 的 rec_A.json> --out $S/p6e2e/datasets/feet3`；`draw_label.py <資料夾> <輸出.png> [第幾張] ['*_roi.jpg']` 把標記畫在圖上看對不對；`cd $S/p6e2e/train && venv/bin/python -I tools/yolo-train.py <data.yaml> --model $S/yolo/weights/yolo26n-pose.pt --epochs 30 --batch 8 --name feet30d`（CPU 約 7 分鐘）。
  - 除錯：`head_diff.py <yolo26n-pose.pt>`（17 點和 21 點的模型哪些參數形狀不一樣）、`check_transfer.py <tools/yolo-train.py> <yolo26n-pose.pt>`（搬完參數：前 17 點和官方一樣、新的 4 點等於腳踝）、`check_pt.py <best.pt> <資料夾>`（Ultralytics 自己的 predict：每個點和標記差多少）。
  - 放進網站的複本：`python3 -I make_site.py <網站資料夾> <best.tflite> $S/p6site`（加一個 `yolo-f`：feet: true、kpts: 21），`OUT=… node compare_real.mjs $S/p6site full yolo-f`，`node check_feet.mjs rec_A.json rec_B.json`（腳跟、腳尖看不看得到、和 MediaPipe 差幾像素）。11/21 結果：沒搬 17 點的參數 → 腳跟腳尖差 200 多像素；搬了但訓練資料只有整個畫面 → 70% 的格子找到人、差 23～25 像素（網站不框出人時 100%、3～4 像素）；加上框出人的那一塊 → 100%、3 下、差 4～8 像素。
- 11/22 讓 YOLO 更好用（PR #147：挑靠近鏡頭的那一側、AI 判斷寫出量不到腳的錯、多人時跟著同一個人、準確度比賽）的實驗和真模型實測：`yolo1122/` 的檔案。程式裡的網站資料夾寫死成 `/home/user/claude-workspace` 或暫存區的 `wt_ai`、`wt_all`，換成要測的那一份。
  - `side_check.mjs <資料夾>`（資料夾裡放模型對照頁存的兩份錄製檔）：兩個模型每一格左右兩側的可信度加總、網站照可信度挑哪一側、兩側的手肘角度。11/22：伏地挺身示範影片 MediaPipe lite 兩側 3.05、3.91，240 格都挑靠近鏡頭的右側；YOLO26n 3.87、3.93（差不到換邊的門檻 0.4），237 格都停在預設的左側（被身體擋住的那一側）。
  - `facing_check.mjs <錄製檔…>`：pipeline 每一格判斷的面向，會不會左右跳。
  - `heel_missing.mjs`：合成受測者 I、J、K（AI 模型沒看過）故意墊腳跟的深蹲、前膝超過腳尖的弓箭步，照常算一次 AI 判斷，再把腳的特徵改成 null（像 YOLO）算一次。11/22（改之前）：看不到腳時兩種都 15 下全判做對（把握 89%、93%）。
  - `null_feet.mjs`：合成的錄製檔（MediaPipe，有腳跟腳尖）每一下腳的數字有沒有 null（11/22：沒有，AI 訓練時沒看過量不到腳的情況）。
  - `nofeet_exp.mjs`：A～H 訓練、I、J、K 測試，測試時腳的特徵改成 null：一般的 AI 模型和「不看腳」的模型（不用腳的特徵、不判腳的錯）比。11/22：每一下判的一模一樣，所以網站沒有另外放模型，改成那一句寫出沒判斷的錯。
  - `reanalyze.mjs <網站資料夾> <錄製檔…>`：同一份錄製檔用那一版網站的重播分析算次數、每一下最低的手肘（改之前、改之後各跑一次比）。11/22：伏地挺身示範（YOLO26n）改前改後都是 3 下、69／72／75°（被擋住那一側的手臂本來就被擋鬼點擋掉）。
  - `arm_zoom.py <$S/yolo> <輸出.png>`（`$S/yolo/venv/bin/python -I`，要先有 11/21 `vid.mjs` 的 `vidout/`）：伏地挺身最低點兩個模型的手臂畫在同一張、放大。
  - 兩個人的影片（別人的作品合成的，只放暫存區）：`mkdir -p $S/mp_real/vid && cd $S/mp_real/vid && ffmpeg -v error -y -stream_loop 2 -i $S/p4e2e/pushup_x4.webm -filter_complex "[0:v]split[a][b];[a]trim=0:16,setpts=PTS-STARTPTS,pad=1024:360:0:0:color=0x808080[ap];[b]trim=1:17,setpts=PTS-STARTPTS,hflip,scale=384:216[bs];[ap][bs]overlay=640:144[out]" -map "[out]" -r 30 -c:v libvpx -b:v 2M -an two_people.webm`：左邊是原本的人，右邊是同一段影片晚 1 秒、左右翻轉、縮小的另一個人（比較遠、比較小）。
  - `two_people.mjs <網站資料夾> <影片>`（放在 `$S/mp_real`；真的 LiteRT、YOLO、MediaPipe，準備同上面 11/21 的 `real.mjs`）：模型對照頁 lite 和 YOLO26n 各數幾下；首頁示範模式選 YOLO26n，印骨架跟著誰，點另一個人、點空白處、點回來，存三張截圖。`TAPS=x1,y1,x2,y2` 是另一個人、原本的人在鏡頭畫面上的比例座標（11/22 用 `0.81,0.82,0.31,0.62`）；`SKIP_COMPARE=1` 跳過模型對照。11/22：兩個模型都 7 下；一開始跟著左邊的人，點右邊的人改跟他（之後 4 秒都在他身上），點空白處寫「點的地方沒有找到人」，點回左邊改回來。
  - `what_at.mjs`：首頁開著鏡頭時，鏡頭畫面上幾個位置點下去會點到什麼（瀏覽器測試找「點了不會點到按鈕」的位置用）。
- 11/27 手機選 YOLO 沒有骨架（PR #152：手機的 GPU 半精度算出一整片 0）的診斷：`yolo1127/` 的檔案複製到 `$S/yphone`（`raw/raw.html` 放 `$S/yphone/raw/`）。要先照上面 11/21 的步驟準備 `$S/yolo`（`pkg/lr/wasm/` 的 LiteRT 引擎：`mkdir -p $S/yolo/pkg/lr && cd $S/yolo/pkg && npm pack @litertjs/core@2.6.0 && tar -xzf litertjs-core-2.6.0.tgz -C lr --strip-components=1`；`pose.jpg` 從 `$S/mp` 複製）。
  - `gpu_probe2.cjs`（`NODE_PATH=/opt/node22/lib/node_modules node gpu_probe2.cjs`）：無頭 Chromium 加 `--enable-unsafe-webgpu`，在 127.0.0.1 的網頁才有 `navigator.gpu`（about:blank 沒有）；這裡是軟體模擬的 GPU（swiftshader，fallback，**不支援 shader-f16**）。
  - `raw.mjs [?engine=litert_wasm_compat_internal][&model=/models/yolo/<檔名>]`：網站的 `vendor/litertjs/litert-core.js`＋本機的引擎，同一個模型用 CPU、GPU（預設、`precision: 'fp32'`、`'fp16'`）各算全灰的畫面、全黑的畫面、真人照片，印最高分數、不是 0 的數字有幾個、框和點的平均大小、分數最高那一列。11/27 結果：CPU、GPU 預設、GPU fp32 一模一樣（真人照片 0.939、17100 個裡 16800 個不是 0）；**GPU fp16 每個數字都是 0、不會報錯**；相容版引擎和一般版一樣；YOLO26s（w8a32）CPU 和 GPU 真人照片框重疊 0.997、點差不到框對角線的 0.3%，全灰的畫面最高分數 0.22、0.42。
  - `diag.mjs <寬> <高> [cpu|gpu] [forcegpu] [fp16] [blind] [old] [yolo-s] [截圖.png]`：真的網站（`index.html?workout=squat&model=yolo-n`）、真的 YOLO、真的引擎，假鏡頭畫 `pose.jpg` 裁成那個長寬比（直的 480 640、720 1280），印背景執行緒回報的運算方式、送出幾格、幾格找到人、運算標籤點開的字、GPU 對答案的訊息（`mode`）。`gpu`：軟體 GPU 也當作真的（網頁平常不試）；`forcegpu`：比 CPU 慢也用 GPU；`fp16`：GPU 強制半精度（模擬手機算壞）；`blind`：GPU 啟動時正常、畫面上有東西時給 0；`old`：用改之前的 `yolo-worker.js`（先 `git -C /home/user/claude-workspace show 0625579:js/ai/yolo-worker.js > $S/yphone/old-worker.js`），GPU 半精度、選 GPU。11/27 結果：直的、橫的 CPU 每一格都找到人；改之前的程式＋GPU 半精度 0／75 格（「未偵測到人體，請站進畫面」，就是組員遇到的）；改之後 GPU 正常 23／23（3 格對過答案後只用 GPU）、半精度 350／350（啟動時就改用 CPU）、blind 324／324（第 2 格改用 CPU）。
  - 專案裡的瀏覽器測試（`tests/browser/yolo-gpu.test.mjs`，假的 GPU）也可以拿改之前的程式跑：`git archive 0625579 | tar -x -C <資料夾>`，`SITE_ROOT=<資料夾> node --test tests/browser/yolo-gpu.test.mjs`（11/27：3 項都沒過，GPU 算錯的兩項一下都數不到）。
- 12/9 公開資料集 MM-Fit（PR：`tools/mmfit.mjs`、`docs/mmfit.md`）：`mmfit_run/` 的檔案放回 `$S/mmfit_run`。
  - 要先準備：`$S/mp`（上面的 MediaPipe 套件和模型）；LiteRT 引擎 `mkdir -p $S/lrweb && cd $S/lrweb && npm init -y && npm install @litertjs/core@2.6.0`（模型對照頁的 YOLO 用，jsDelivr 在這個環境連不到，改成本機的同一個版本）。
  - 標註：專案網站（https://mmfit.github.io）的 `mm-fit.zip`（1.7 GB，MD5 `cd7456492da79a2fab31439ae8a09afe`），21 個 `wXX/wXX_labels.csv` 放到 `$S/datasets/mmfit/labels/`。影片 `wXX_rgb.mp4` 在 Zenodo（https://zenodo.org/records/7672767，CC BY 4.0），`md5.txt` 是 Zenodo 上寫的 MD5。預設環境的允許清單要有 `zenodo.org`、`mmfit.github.io`。
  - `fetch_cut.sh`：每一段錄影下載（對 MD5、斷了接著下載）→ 照標註剪出每一組伏地挺身（前後各多 2 秒、每一格都是完整的畫面）→ 刪掉整段影片（w19 留著）。剪好的在 `$S/datasets/mmfit/clips/`，做完一段寫 `wXX.done`，可以中斷後重跑。
  - `compare_run.mjs <網站資料夾> <輸出資料夾> <片段.mp4…>`：網站自己架在本機，CDN 的 MediaPipe、LiteRT、模型檔改成本機的同一個版本，其他外部網址擋掉；模型對照頁選伏地挺身、A MediaPipe lite、B YOLO26n、每秒 30 格，存兩份錄製檔（`<片段>_A.json`、`_B.json`）和 `<片段>_run.json`（花幾秒、結果卡片的字）。一組約 1～1.5 分鐘。
  - `compare_loop.sh`：照順序等每一段剪好，沒算過的丟進 `compare_run.mjs`（和 `fetch_cut.sh` 同時在背景跑）。12/9：65 組約 2 小時。
  - 報告：`node tools/mmfit.mjs $S/datasets/mmfit/labels <只放 _A、_B 的資料夾>`（`_run.json` 會被當成檔名不對而跳過，所以另外做一個只放 `_A.json`、`_B.json` 的資料夾，12/9 用連結 `rec_ab/`）。
  - 診斷（`node <檔> <網站資料夾> <錄製檔…>`，`diag.mjs`、`peaks.mjs`、`check_one.mjs` 是早期的版本）：
    - `diag2.mjs`：網站計次用的手肘角度（RepCounter 看到的那個數字）每一格記下來：看不到、正面、沒趴好的格數，高點、低點的中位數，有幾個高點到 150°、低點到 120°。12/9：w02、w07、w09 第一組、w15 的高點只有約 135～149°；w17 用 YOLO 低點約 126～147°。
    - `sim_up.mjs <網站資料夾> <標註> <錄製檔資料夾> [門檻,…]`：伸直的門檻換成別的數字各算一次（工具報告的第 2 段做一樣的事）。
    - `unseen_why.mjs`、`unseen_why2.mjs`、`unseen_why3.mjs`：看不到手肘的格子是哪一條規則擋掉的（可信度、肢體太短、平滑後）、哪一個點沒把握。12/9：w00、w01、w02、w04、w07 是靠近鏡頭那隻手的手腕可信度不到 0.65、遠的那隻手被擋住。
- 12/9 第二輪：MM-Fit 的深蹲、弓箭步＋試算「正面也數」（PR #171：`tools/mmfit.mjs --exercise`、`tools/hip-count.mjs`、`docs/mmfit.md`）。
  - `mmfit_run/fetch_cut2.sh [wXX…]`：和 `fetch_cut.sh` 一樣，改剪深蹲、弓箭步（`$S/datasets/mmfit/clips2/`）。可以只做指定的幾段：背景工作最多跑 2 小時，一批 4 段約 1 小時。
  - `mmfit_run/compare_loop2.sh [wXX…]`：等那幾段剪好，丟進 `compare_run.mjs`（照檔名選動作），存到 `$S/datasets/mmfit/rec2/`；剪片的程式結束了還沒剪好的那段跳過。12/9：126 組約 3 小時（最多 4 個同時跑）。
  - 報告：做一個只放 `_A.json`、`_B.json` 的資料夾（12/9 用連結 `rec2_ab/`），`node tools/mmfit.mjs $S/datasets/mmfit/labels <那個資料夾> --exercise squats`（或 `lunges`）。
  - `front_exp/`：正面也數的試算。
    - `PREREG.md`、`PREREG.sha256`：12/9 選好門檻時記下來的（時間、做法、在 w00～w08 的結果、程式的 SHA-256），之後才看 w09～w20 和 Zenodo。
    - `front_squat.py <MM-Fit 資料夾> A|B`、`front_lunge.py`：最早的版本（Python，`python3 -I`），試 4 組門檻；工具 `tools/hip-count.mjs` 的數字和它一模一樣。
    - `zenodo_hip.py <Zenodo 資料夾>`：Zenodo 深蹲每個檔數幾下（工具報告的第 5 段做一樣的事）。
    - 診斷（`node <檔> <網站資料夾> …`）：`lunge_misses.mjs`（看屁股的高度數錯的組）、`w18_why.mjs`、`w18_why2.mjs`（w18 MediaPipe 蹲到最低時腳踝的可信度掉下去：YOLO 量到最低的格子 MediaPipe 393 格裡 389 格量不到）、`w13_why2.mjs`（每一下的最低點：一邊腳蹲得比較淺，0.77～0.81 倍）、`synth_check.mjs`（火柴人的深蹲、弓箭步看屁股的高度數幾下）。
- 12/14 正面也數放進網站（PR #174 計次、#175 打開）：
  - `front_exp/DESIGN_front_count.md`：設計（邊做邊數、轉身不重複數、第 2 步要改的地方）。
  - `front_exp/online_check.mjs <暫存區>`：網站的做法（FrontCounter 邊做邊數）和試算比（MM-Fit、Zenodo、Mendeley）；`variants.mjs`、`start_effect.mjs`、`debug_one.mjs`：平滑、開頭的影響、單一段。
  - `front_exp/step2_cmp/run.sh`：打開前（主要資料夾）、打開後（工作資料夾）用 `tools/mmfit.mjs`、`zenodo-squat.mjs`（資料夾給到 `data/`）、`mendeley.mjs` 各跑一次。
  - `front_exp/rule_cmp/`：正面數完的那一下要怎樣才算，四種條件（`FRONT_RULE=cur|any|0.3|0.5`，要用當時改過的 `reps.js`，見 #175）跑三份資料；`summ.py <資料夾> cur,any,0.3,0.5` 整理成 `summary.txt`；`final.sh` 確認最後的程式和 any 一模一樣。
  - 診斷：`diag_alone.mjs <錄製檔>`（FrontCounter 自己數 vs 放進 RepCounter）、`diag_timeline.mjs <錄製檔>`（每 0.5 秒的拍攝角度和每一下是哪邊數的，w15 弓箭步左右腳輪流判成正面、斜側面）、`share_dist.mjs <暫存區> lunges`（正面數到的每一下，正面的格子佔幾成）、`zen_diag.mjs <Zenodo data> <網站資料夾> p01`（漏的段是不是一格都量不到）。
  - `front_exp/mutate.py`、`mutate_b.py <工作資料夾>`、`mutate_c.py`：故意改壞，看測試抓不抓得到（20、30、10 個）。
  - `run_174.sh`、`run_175.sh`：合併前的完整測試（npm → 瀏覽器 → reg2，一個接一個）。
- 12/9 公開資料集 Mendeley 七種健身動作影片（https://data.mendeley.com/datasets/kgbb3yn47p/3，CC BY 4.0）：下載的地方有「確認你是真人」的檢查，程式不能下載，請組員用瀏覽器下載、放到自己的 Google 雲端硬碟（知道連結的任何人）。
  - `mendeley_run/fetch.sh <檔案 ID>`：從雲端硬碟下載 `Dataset Exercise-wise.zip`（斷了接著下載），對大小 3113452092 和 SHA-256（Mendeley 檔案清單寫的）。預設環境的允許清單要有 `drive.google.com`、`drive.usercontent.google.com`。下載完請組員把共用改回「限制」。檔案 ID 不要寫進 repo。
- 12/10 Mendeley 的深蹲、伏地挺身 294 段 → 模型對照頁的錄製檔（報告的工具在 repo：`node tools/mendeley.mjs datasets/mendeley/rec`，見 docs/mendeley.md）：
  - `mendeley_run/loop_ll.sh <清單> <名字>`：清單每行一段影片的路徑（只用檔名，影片從 `datasets/mendeley/videos/` 讀）。
    - 每一段先無損轉檔成每一格都是完整畫面的影片（畫素一模一樣，約 140 MB，算完就刪）：當時模型對照頁跳格三次有一次拿到前一格（#172 修好）。
    - 再用 `mendeley_run/compare_run_m.mjs` 自動開模型對照頁（A MediaPipe lite、B YOLO26n、每秒 15 格），錄製檔存到 `datasets/mendeley/rec/`。
    - 1 小時 40 分後不開始新的一段（背景工作最多 2 小時）；再跑一次會接著做（算過的、有 `_run.json` 的跳過）。4 個清單同時跑約 3 小時。
    - 要先照上面還原 `mp/`（MediaPipe）、`lrweb/`（LiteRT）；`compare_run_m.mjs` 照 `model1121/real.mjs` 把 CDN 換成本機的同一個版本。
  - 看為什麼漏數：
    - `node mendeley_run/knee_series.mjs <錄製檔> [squat|pushup]`：每 0.5 秒的左右膝角度、網站數到的每一下（s010 做對：站起來只到 148～156°，網站要 160°）。
    - 截圖（人放大）：`ffmpeg -i 影片.mp4 -vf "crop=$(python3 -I mendeley_run/sheet.py 錄製檔_A.json),fps=4,scale=-2:96,tile=20x7" -frames:v 1 截圖.jpg`。
  - 解壓縮只取深蹲、伏地挺身：路徑和檔名照 `Dataset Exercise-wise/<動作>/<good|bad>/<front|side|diagonal>/subject_XXX_<動作>_<good|bad>_<角度>.mp4` 比對過才寫（294 段，每段約 30 秒、每秒 15 格）。
    - `knees.mjs <標註> <錄製檔資料夾>`：每一組的膝蓋中位數（跪姿 71～75°、標準 150° 以上）；`sidecount.mjs`：正側面的 w16～w19 每個模型數對幾組、有沒有多數。
- 12/15 AI 加真人資料（#179、#180，`docs/real-mix.md`）：`real_mix/` 的檔案放回 `$S/real_mix`。
  - `proto.mjs`：四種訓練法的第一版試算（正式的是 repo 的 `tools/real-mix.mjs`）；`cmp_models.mjs`、`size.mjs`：新舊模型檔比、樹的大小。
  - `mut.py`、`mut2.py`：故意改壞（10、6 個），看測試抓不抓得到。
- 12/22 計次的門檻放寬（#181，`docs/mmfit.md`「門檻放寬」）：`rest_run/` 的檔案放回 `$S/rest_run`。
  - 休息的片段：不用下載整段錄影，只抓要的那幾段。
    - `sizes.json`（21 段錄影的大小）用 Zenodo 的 API 做：`https://zenodo.org/api/records/7672767` 的 `files[].key`、`size`，存成 `{ "w00": 位元組, … }`。
    - `python3 -I windows.py <標註資料夾> clips.json`：每一組前後要剪哪幾秒（209 段）。`clips.json` 是從標註算出來的，標註沒寫授權，不要放上來。
    - `python3 -I range_proxy.py sizes.json <暫存資料夾> 8791`：本機的小伺服器，ffmpeg 要哪一段就向 Zenodo 抓那一段（8 MB 一塊，最多 6 個同時抓）。剪出來的和整段下載剪的一模一樣（12/22 用 w19 核對過每一格）。剪完就可以刪掉暫存資料夾。
    - `cut.sh <同時幾段>`：剪片。12/22 21 段約 45 分鐘（Zenodo 每次要等 4～8 秒才開始傳）。
  - `loop_r.sh <第幾個> <共幾個>`：片段丟進模型對照頁（`compare_run_r.mjs`，每秒 15 格），錄製檔在 `$S/datasets/mmfit_rest/rec/`；網站用 `rest_run/site`（`git worktree add --detach`，改程式時才不會影響正在算的）。4 個同時跑約 1 小時。
  - `grid.mjs <squat|pushup> <輸出> <錄製檔…>`：一次試很多組門檻（骨架只算一次）；`sum_grid.py <S>`：Mendeley、MM-Fit 的下數表；`rest_eval.py <S> <深蹲> <伏地挺身> ["門檻;門檻"]`：休息時多數幾下、在哪幾秒。
  - `with_cfg.mjs "squat.up=150,squat.down=135,pushup.up=140,heel.standKnee=150" <工具> <參數…>`：只在記憶體裡換門檻，跑 repo 的工具（`REPO=` 指定哪一份網站）。
  - `metrics.mjs <舊> <新> <錄製檔…>`：同一下的秒數、相似度、晃動、AI 判斷新舊差多少。`final.sh both`：新舊兩版把五份資料的報告都重算，**改到特徵的算法一定要跑**（12/22 弓箭步的 AI 就是這樣才發現壞掉的）。
  - `typical.mjs <錄製檔…>`：真人沒報錯的每一下，數字的第 10、50、90 百分位（`tests/ai-judge.test.mjs` 的真人典型數字）；`lunge_same.mjs <S>`：哪幾個動作的模型和 main 上的一樣。
  - `mut.py <暫存資料夾>`：故意改壞 10 個地方。`sim_doc.mjs`、`sim_shallow.mjs`、`demo_angles.mjs`、`alex_two.mjs`：註解裡引用的數字怎麼量的。
- 12/22 第二輪打磨 1～6 之後的完整回歸（#184 起）：**改跑 `bash reg3.sh`**，和 `reg_r22.txt` 比對的方法一樣（11 行摘要、39 個 PASS、擋鬼點評估的 md5）。
  - `reg3.sh`：和 `reg2.sh` 同一套，先載入 `newui/sitecustomize.py`：舊測試照原本的寫法按按鈕，它先把「更多」打開、把成績單和說明的小視窗收起來。
  - `newui/` 放回 `$S/newui`。畫面又改位置時只改這一個檔，不用一支一支改測試。
- 12/22 設計打磨的截圖、量測（`design_1222/`，放回 `$S/design_1222`）：都用專案的 `tests/browser/harness.mjs`（合成的火柴人），沒有真人。
  - `audit.mjs`：按鈕大小、落單的字、左右超出（後來做成 `tests/browser/detail.test.mjs`）。
  - `live.mjs`、`live_states.mjs`、`homes.mjs`、`settings.mjs`、`place.mjs`、`cards.mjs`、`share.mjs`、`states.mjs`、`ba.mjs`、`compose.mjs`：每一種畫面各種寬度截圖、改之前和之後並排。
  - `heel_rate3.mjs`：假骨架墊腳在每秒 8～30 格都抓得到；`tiltcheck.mjs`：手機斜幾度，膝蓋少量幾度。
  - `css_*.py`、`docs_p0.py`、`home_html.py`、`arch_docs.py`、`help_docs.py`、`vt_fix.py`：當時一次改很多地方用的，跑過就沒用了，留著看改了什麼。
- 12/22 研究成果頁（#185，`docs/public-data.md`）：`results_run/` 放回 `$S/results_run`。
  - `run_all.sh`：五份公開資料用現在的程式重算（資料要先照各自的文件下載好）。
  - `parts.mjs`、`shot.mjs`、`side.mjs`、`pdf.mjs`、`replay_shot.mjs`：一段一段截圖、並排、存成 PDF 看列印的樣子。
  - `mut.py`、`mut2.py`：故意改壞（15、8 個），看測試抓不抓得到。`build_page.py`：那一次怎麼把內容放進 `results.html`。
  - `full.sh`：整套瀏覽器測試（三組同時）→ 完整回歸，一個接一個。
- 12/22～12/23 伏地挺身哪個方向都數（#186）、深蹲弓箭步看屁股（#187）、照真的用法走一遍（#188）、當下的紅字（#189）：四個資料夾放回 `$S/` 同名的位置。都要先有各份公開資料算好的錄製檔（`datasets/`，照 repo 的 docs 下載、重算）。
  - `push_exp/pub.sh <專案> <輸出資料夾>`：**五份公開資料一次重算**（約 50 秒），改了計次、判斷錯誤就跑，和上一版的報告 `diff`。`push_exp/runall.sh <專案> <輸出> x`：伏地挺身的組、休息、Mendeley。
  - `lunge_exp/check.sh <專案> <名字>`：Zenodo、MM-Fit 深蹲弓箭步、休息、走路，約 10 秒。`PREREG*.md` 是看沒看過的資料之前先寫下來的門檻。
  - `flow_exp/`：模擬的人（repo 的 `tests/person.mjs`）
    - `matrix.mjs <專案> <動作> <person.mjs>`：手機四種高度 × 距離 × 方向，數對幾種（docs/phone-placement.md 的表）；`posecells.mjs`：看得到姿勢的有幾下；`hold.mjs`：停在最低點；`wf2.mjs`、`wp.mjs`：把一種情況一格一格印出來。
    - 真人影片縮小成站遠：`cam.py`（決定怎麼縮、怎麼走出畫面）→ `render.sh`（ffmpeg）→ `fast_mp.mjs`（只跑 MediaPipe，一段約 6 秒，要設 `NODE_PATH`）→ `cam_eval.mjs`（畫得出來的比例、次數，新舊兩版比）。
    - `rowcmp.py <新> <舊>`：AI 的資料表，規則抓到幾下、哪一段變了。
  - `depth_exp/`：`when.mjs <專案> <動作> <A|B> <資料夾::檔名規則>`：當下跳出來的紅字是什麼時候跳的、總結有沒有記（docs/mmfit.md「當下跳出來的紅字」）；`unseen.mjs`：總結有記、當下沒出現過的；`live.mjs`、`livep.mjs`：同樣的事用模擬的人看；`pairs.mjs`、`fit.py`、`cls.py`：肩膀下去幾成和手肘角度的關係。
  - `results_run/fulltest.sh <commit> <名字>`：整套瀏覽器測試（三組同時）→ 完整回歸（`reg3.sh`）。主資料夾要沒有沒存的東西。
  - `deck_dec.py <deck.json> <輸出> <圖片網址 json>`：簡報 12 月的 8 頁；`slidecheck/shot2.cjs <輸出> <頁…>`：截圖、檢查有沒有超出邊界。
  - `flow_exp/live_vs_replay2.mjs`：首頁當下算的和重播分析算的一不一樣（模擬很多次，#188 找到校正晚到的問題）；`flow_exp/tables.mjs`：320 寬時哪個表格超出去。
- 12/23 AI 評分照真人改（#190，`docs/score.md`）：`score_exp/` 放回 `$S/score_exp`。`real.mjs`、`real2.mjs <專案> <輸出>`：真人每一下的分數；`loso.mjs`、`oof2.mjs`：沒看過的人；`sim_angle.mjs`：手機換位置分數差多少；`yolo3.mjs`、`lunge_ai.mjs`、`push_ai.mjs`：加哪一份資料比較好；`cmp.py`、`depth.py`、`calib.py`、`agree.py`、`sum.py`：整理成表。
- 12/23 AI 自動辨識動作認得真人（#191，`docs/activity.md`）：`act_exp/` 放回 `$S/act_exp`。
  - `evalall.sh <專案> <資料表> <代號>`：訓練四份＋全部，考全部（約 1 分鐘）；`auto.mjs`＋`auto.py`：打開 AI 全自動，真人錄影會不會自己開始數、休息時會不會亂換；`lead.mjs`：還在準備就認成別的；`pairs.mjs`：做完一個接著做另一個；`ext.mjs`：EC3D、ALEX-GYM-1；`sim_auto.mjs`：模擬的人從按開始走到按結束。
  - `fastrows.sh`：四個一起跑、快一點做資料表（試的時候用）；`windows2.mjs`、`feat.mjs`、`cv3.mjs`、`extra.mjs`：一開始試特徵用的。
- 12/23 重播分析先看結論（#192）、慢的手機（#193，`docs/mmfit.md`「手機慢的時候」）：都在 `act_exp/`。
  - `bash act_exp/bt.sh <專案> <名字…>`：一次跑幾個瀏覽器測試檔，寫每一檔幾項、幾秒。
  - `bash act_exp/btf.sh <專案> <名字…>`：一樣，但是字型換成 GitHub 那台電腦的（比較寬的 DejaVu Sans）。本機過、GitHub 沒過，而且說畫面寬出去時用這個。
  - `node act_exp/sim_auto_fps.mjs`：模擬的人整套走一遍，每秒只有 6 格時「AI 全自動」認不認得出動作。
  - 截圖：`shot_replay.mjs`、`shot_full.mjs`（重播分析）、`shot_report.mjs`（實測報表）、`shot_try.mjs`（首頁開著 AI 全自動、使用說明的「先自己試」）、`shot_auto.mjs`（AI 全自動從開鏡頭到成績單）、`shot_pages.mjs`（其他頁）；`tile.mjs` 把幾張排成一排。
  - 慢的手機：`lowfps.mjs <專案> <每秒幾格> <pushups|squats|lunges> [A|B]`（MM-Fit 抽格重數）、`lowfps_rest.mjs`（休息時）、`lowfps_score.mjs`（AI 評分、錯誤）、`auto_fps.mjs`（AI 全自動，環境變數 `FPS`、`SIDE`、`SRC`）、`flow_exp/matrix_fps.mjs`（模擬的人整套走一遍）。
  - `loadperf.mjs <專案…>`：首頁打開多久能按（CPU 放慢 4 倍）。
  - `sw/sw_test.py`：按「結束」後多等 0.8 秒再換頁。網站會退掉「上一頁」多記的那一層，馬上換頁會互相打斷，離線的後三項就沒結果（新舊兩版都會）。
  - `press_depth.mjs <專案>`：面對手機時肩膀下去多少能不能代替手肘角度（docs/mendeley.md「試過沒用的」）。
- 12/23 棒式：撐起來才計時（#194，`docs/mmfit.md`「棒式：撐起來了嗎」）：`plank_exp/` 放回 `$S/plank_exp`。
- 12/23 腳跟離地（#195，`docs/alexgym.md`「12/23 用網站自己的 AI 重算」）：`heel_exp/` 放回 `$S/heel_exp`。用網站的 MediaPipe 從影格重算 ALEX-GYM-1 的骨架：`alex/ls.py`、`alex/get.py` 下載影格（深蹲、弓箭步同一支） → `alex_mp.mjs` → `merge_own.mjs`；看畫面確認腳跟的三版和標準在 `PREREG.md`。影格、裁切圖、算出來的骨架都不放（作者沒寫授權條款、有真人）。
  - `prop.mjs <專案> <資料夾> <關鍵字> <A|B>`：真人的伏地挺身，撐在上面當「撐著」、最低點當「趴低」，每一格判對幾成；`rest_time.mjs`：選棒式時，真人休息、走動會算進幾秒。
  - `flat_sim.mjs`（撐 10 秒再趴 10 秒）、`kneel_sim.mjs`（跪姿）、`front_flow.mjs`（整套走一遍）：模擬的人，手機各種擺法算到幾秒。
  - `ec3d_time.mjs`、`ec3d_prop.mjs`：EC3D 真人的棒式，用虛擬鏡頭從各方向拍。
  - `shot_plank.mjs <專案> <輸出前面> <寬> <高> [kneel]`：從頭到尾的截圖。
- 12/23 上身前傾、Mendeley 放錯的影片（#196，`docs/mendeley.md`）：`lean_exp/` 放回 `$S/lean_exp`。
  - `dump_mend.mjs`、`look1.mjs`、`stand.mjs`、`thr.mjs`、`pick_lean.mjs`：每一下前傾幾度、站直時幾度、門檻試算、挑哪幾下看截圖。
  - `dups.mjs`、`dup_alex.mjs`、`dup_ec3d.py`：找數字一模一樣的錄影（同一支影片放了兩次）；用影片檔的 md5 確認。
  - `recompute.sh <專案> <輸出資料夾>`：報告、三個資料表、兩個 AI 模型全部重做（約 5 分鐘）；`after.sh`、`act2.sh`：換模型之後的檢查；`auto_sub.py`、`loso_sum.py`：整理數字。
  - `map_195.py <進度地圖 html> <輸出 json> <PR 編號>`：進度地圖打勾；`../deck_dec_v4.py`：簡報 12 月那幾頁的數字。
- 12/23 雙人對戰（#197，`docs/mmfit.md`「雙人對戰」）：`battle_exp/` 放回 `$S/battle_exp`。
  - 真人：`pairs.mjs <專案>`（挑兩段影片配成一場）→ ffmpeg 左右拼起來 → `yolo_all.mjs`（真的 YOLO26n 一格一格找人）→ `judge.mjs <專案> <資料夾>`（照網站的規則各數幾下）。拼好的影片、骨架是真人，不放進來。
  - 模擬的兩個人走到定位：`flow.mjs`（一場）、`flow_grid.mjs <專案> <now|new> [每秒幾格]`（144 種走法；now 是 12/23 以前的規則，new 是站好才開始）、`peek.mjs`（看某一格的狀態）。
  - 畫面：`sheets.sh <專案> <輸出資料夾>`（三種大小各四張、拼成一張）、`foot.mjs <專案> [輸出]`（比完時七種大小有沒有疊在一起）；`mutate.sh <專案>`：故意改壞 11 個地方，看單元測試抓不抓得到。
- 12/23 影子跟練（#198，`docs/mmfit.md`「影子跟練」）：`shadow_exp/` 放回 `$S/shadow_exp`。
  - 模擬的人：`flow.mjs <專案> [細節]`（走到定位再跟著做，288 種走法：影子有沒有自己先動、每一下幾分）、`one.mjs`（只看一種）、`nums.mjs`（慢幾秒、蹲多淺、快一倍各幾分）、`simratio.mjs`（面對手機到位時屁股剩幾成高）。
  - 真人：`real2.mjs <專案> <動作> <錄製檔資料夾> <檔名包含>`（影子什麼時候開始、自己做幾分、真人的幅度去跟幾分）、`ratio.mjs`、`trace.mjs`；`real.mjs` 是改之前的規則。錄製檔不放進來。
  - `shot.mjs <專案> <輸出前面> <動作> <方向> <寬> <高> [慢幾秒]`：截圖；`mutate.sh <專案>`：故意改壞 17 個地方。
- 12/23 3D 動作實驗室（#199，`docs/mendeley.md`「3D 移動距離」）：`lab3d_exp/` 放回 `$S/lab3d_exp`。
  - `cams.mjs <專案> <動作> <檔名中間> <第幾份> <共幾份>` → `sum.py <輸出前面>`：三支手機同時拍同一下，算出來的公分差多少；`floor.mjs`：手和腳在 3D 裡差多高；`shot.mjs`：截圖（真人的骨架，只在暫存區看）。
- `battle_exp/map_197.py <進度地圖> <輸出> <197～201>`：這幾個 PR 合併後進度地圖加的那幾列。
- 12/23 智慧課表（#200，`docs/mmfit.md`「智慧課表」）：`plan_exp/` 放回 `$S/plan_exp`。
  - 模擬的人：`plan_flow.mjs <專案> <ready|prep|none> [哪一種換法] [細節]`（看網站的反應照課表做，378 種做法；`FPS=8` 是慢手機）、`page.mjs <專案> ready <課表> <輸出資料夾>`（真的頁面、照真的講話速度，列出第幾秒講什麼、畫面寫什麼）、`blink.mjs`（次數框有沒有閃）、`mutate.sh <專案>`（故意改壞 14 個地方）。
  - 真人（錄製檔不放進來）：`real_switch.mjs`（多做一下、從頭就做）→ `rs_sum.py`；`real_rest.mjs`（做完在休息會不會亂數）→ `rr_sum.py`；`still.mjs`、`feet.mjs`、`tall.mjs`：兩下之間停多久、腳有沒有動、站直時多高。
- 12/23 實測那天（#201）：`host_exp/host.mjs <專案> <輸出資料夾>`（設定 → 三組 → 成績單 → 錄製檔 → 報表，每一步截圖）、`warn.mjs`（要重錄的黃字）。
- `flake_exp/scroll.mjs <專案> <電腦慢幾倍> <次數>`：重播分析點一列以後幾毫秒捲到定位（12/23 修測試用的）。
- 12/24 深蹲、棒式的標準照專業的來（#202，專案的 `docs/standards.md`）：`std_exp/` 放回 `$S/std_exp`、`deck_std/` 放回 `$S/deck_std`。
  - `node std_exp/check1.mjs <新專案> $S <舊專案> <第幾份> <共幾份>`：Mendeley 588 個錄製檔，新、舊兩版的次數、秒數、角度、錯誤是不是一樣（分 4 份同時跑約 25 秒）。
  - `node std_exp/levels.mjs <專案> <mendeley|other>`：四份公開資料每一下的膝蓋、大腿角度（文件和註解的數字）。
  - `node std_exp/phone.mjs <專案>`：模擬的人蹲到平行，手機放四種高度、斜幾度，大腿和膝蓋各量差幾度。
  - `node std_exp/loso3.mjs <專案>`：沒看過的人的 AI 評分（Mendeley 深蹲，約 40 秒）。`cmp_sc.mjs`、`flip2.mjs`：兩次分數一下一下比。
  - `bash std_exp/retrain.sh <專案>`：重做認動作的資料表和兩個模型；`SKIP_ROWS=1` 只重新訓練。
  - `bash std_exp/browser3.sh <專案> <名字>`：整套瀏覽器測試分三組同時跑（約 15 分鐘，不跑完整回歸）。
  - `node std_exp/unused.mjs <檔案…>`：找引入了沒用到、用到沒引入的名字。
  - `og21.mjs`＋`ogshot.mjs`：分享預覽圖的火柴人照 `demo.js` 重畫、截圖。`shot_*.mjs`：研究成果頁、首頁、成績單的截圖。
  - `std_exp/map_202.py`、`deck_std/make.py`：進度地圖、簡報最後一頁的更新。
- 12/24 向前輩學的細節、證據工具（#204～#210）：`knee_exp/`、`detail2/`、`keep_exp/`、`teach_exp/`、`proof_exp/`、`check_exp/`、`lit_exp/` 都放回 `$S/` 底下（只有程式，資料集要另外下載）。
  - `bash proof_exp/units.sh <專案> <名字>`：單元測試分三組同時跑（約 70 秒）。`bash results_run/fulltest.sh <commit> <名字>`：全部瀏覽器測試＋完整回歸（約 1 小時）。
  - `node proof_exp/shards.mjs <三個輸出檔>`：瀏覽器測試每個檔案花多久、分幾組會多不平均。
  - `bash flake_exp/recheck.sh <專案> <輸出資料夾> <基準>`：改了計次、錯誤規則以後，五份公開資料重算、和基準比。
  - `node detail2/retest.mjs <專案>`、`node check_exp/noise.mjs <專案> <thigh|knees|sides>`、`node check_exp/place_noise.mjs <專案>`：同一個人量兩次會差多少（進步要大過這個才說）。
  - `node proof_exp/place_sim.mjs <專案>`：模擬的人照論文的 12 種手機擺法走一遍。`node check_exp/try.mjs <專案> '<選項>'`：模擬的人做一次動作體檢。
  - `*/shot_*.mjs`：各功能的截圖。`proof_exp/map_next.py <PR> <地圖> <輸出>`：進度地圖 #206～#210 的更新。
  - `/usr/bin/python3 -I keep_exp/oa.py <doi…>`：用 OpenAlex 查論文的書目。
  - `bash proof_exp/chain.sh full <commit> <名字> …`：完整測試一個接一個跑，跑完自己和基準比（有鎖，不會同時跑兩個：兩個一起跑會切掉對方的網站資料夾）。
  - `bash proof_exp/restack.sh <改好的那一層> <改之前的 commit> <上面的層…>`：疊著的 PR 跟著搬。`bash proof_exp/openpr.sh <編號> <資料夾> <分支現在的 commit> <標題>`：開 PR。
  - `deck_loop/make.py <project 資料夾>`：簡報「一圈一圈練」那一頁。
- 12/25 書面報告初稿（#212，初稿的連結在專案的 `CLAUDE.md`）：`report_draft/` 放回 `$S/report_draft`。
  - `node report_draft/shots.mjs <專案> <輸出資料夾> [home,live,card,growth]`：報告圖 3-3、3-4 的手機畫面。鏡頭裡是電腦畫的人，跟著同一串骨架動，沒有真人；畫面改了就重拍（約 40 秒，要 `PLAYWRIGHT_CHROMIUM`）。
  - 核對數字：用 Claude_Docs 讀整份文件（結果會存成一個檔）→ `python3 -I doctext.py <那個檔> doc.xml` → `python3 -I xml2txt.py doc.xml > doc.txt` → `python3 -I numcheck.py doc.txt <專案的 docs>`：列出文件裡找不到的數字，再自己看。
  - `python3 -I refs_show.py <資料夾>`：把 OpenAlex、arXiv 抓下來的書目和摘要印出來。
- 12/25 首頁載入時跳一下（#213）：`jump_exp/` 放回 `$S/jump_exp`。
  - `node jump_exp/stages.mjs <專案>`：六種寬度，載入 AI 的每一個階段那一行多高、下面的卡片在哪。`node jump_exp/margin.mjs <專案>`：最長的幾句在 320 寬還剩多少空間。
  - 完整回歸的基準 `reg_r22.txt` 改了一行：S10 的狀態從「AI 準備中：下載 AI 檔案…」變成「下載 AI 檔案…」（#213 改的字）。
- 12/25 保養（#214）：`maint1225/` 放回 `$S/maint1225`（都是合成資料；要 `PLAYWRIGHT_CHROMIUM`）。
  - `node maint1225/heights.mjs <專案> <寬度,…>`：把主程式擋住，量首頁每一塊「還沒填」和「填好」的高度、位置（第一次、第二次打開）。`lonely.mjs <專案> <寬度,…>`：每一頁落單的字、載入時誰在跳。`lastcard.mjs`：「上次的成績」每一種字會多高。
  - `node maint1225/soak.mjs <專案> record|sets <幾組>`：同一頁連續錄幾十組、做幾十組，記憶體、元素、監聽有沒有一直長（40 組約 6 分鐘）。
  - `node maint1225/bigday.mjs <專案>`：錄影那天的量（88 段、54 MB），電腦放慢 4 倍：實測報表、zip 要多久。
  - `node maint1225/fuzz_storage.mjs <專案> <第幾份> <共幾份>`：每一個存在瀏覽器裡的設定換成壞掉的值，每一頁打不打得開。
  - `FAKE_NOW=2027-01-01T00:10:00+08:00 NODE_OPTIONS="--import $S/maint1225/shift.mjs" npm test`：假裝今天是別天。
  - `python3 -I maint1225/links.py <專案>`：頁面和文件裡指到專案裡的連結都在不在（`./`、`/claude-workspace/` 是對的）。`sweep.mjs <專案> <寬x高,…>`：每一頁有沒有左右超出。
- 12/25 慢的電腦、慢的手機（#215、#216）：`flake_exp/` 多了幾個（真人資料要另外下載，這裡只有程式）。
  - `bash flake_exp/slow_all.sh <專案> 6 <名字>`：全部瀏覽器測試，把網頁調慢 6 倍跑一次（三組同時跑，約 45 分鐘），找出會忽過忽不過的。單一個測試：`SLOW_CPU=6 node --test …`。
  - `node flake_exp/pace_slow.mjs <專案> 1,6,12`：弓箭步那個測試在慢幾倍時，每秒幾格、每一下量到幾秒。
  - `node flake_exp/fast_sim.mjs <專案> lunge,squat`：模擬的人 0.2～0.7 秒下去，每秒 6～30 格，量到幾秒、說太快的比例。
  - `node flake_exp/fast_real.mjs <專案> <輸出> <第幾份/共幾份>` → `fr30_show.mjs`、`std_nums.mjs <輸出…>`：真人的「下去太快」新舊算法各報幾下（`docs/standards.md` 的數字）。`curve.mjs`：兩種算法差很多的那幾下，角度的曲線長什麼樣子。
- 12/26 Safari 的核心（#218）：`webkit/` 放回 `$S/webkit`。這個環境裝不了 WebKit 要的系統套件，所以用微軟官方的 Playwright 映像檔，解開來用 chroot 跑。
  - `bash webkit/setup.sh 1.66.0`：下載、核對、解開、裝好 Playwright，約 2 分鐘、2.5 GB（要能連 mcr.microsoft.com 和 registry.npmjs.org）。版本照專案 `.github/workflows/test.yml` 的 `safari-part`。解開的 `root/` 不放進備份。機器重開過，測試寫 `spawn … pw_run.sh ENOENT`：是 `/dev`、`/proc` 的掛載不見了，再跑一次 `setup.sh` 就好（做過的會跳過）。
  - `webkit/run.sh webkit <專案> --test tests/browser/<哪一個>`：跑一個檔；`webkit/all.sh webkit <專案> <名字>`：全部，分三組同時跑（約 15 分鐘），結果在 `webkit/out/`；`python3 -I webkit/fails.py <輸出檔…>`：只列沒過的。`WK=<別的資料夾>`：換另一版。
  - 瀏覽器自己當掉、卡死的時候：
    - `webkit/crash_loop.sh <專案> <第幾個> <幾次> <測試檔>`：同一個測試一直重跑。先執行 `echo /tmp/core.%e.%p.%s > /proc/sys/kernel/core_pattern`，當掉的現場會留在 `root/tmp/`，用 gdb 看。
    - `webkit/stress4.sh <webkit 的資料夾> plain 300 bitmap`：小網頁把影片一格一格截圖交給背景執行緒畫，四個同時跑 5 分鐘，印出當掉幾次（先把 `camera.webm` 放進 `root/opt/`）。1.63：當掉 3 次、卡死 1 次；1.66：跑 15 分鐘當掉 0 次、卡死 1 次（影片倒回去重播的那一刻，測試用 5 分鐘的長片段避開）。換 Playwright 版本以前先跑這個。
  - `webkit/look/shots.mjs`：每一頁在兩種核心各截一張、左右並排。`webkit/sim_*.mjs`：不開瀏覽器，用模擬的格子看「電腦慢、停住」會不會少數一下。
- 12/26 瀏覽器測試忽過忽不過（#220，電腦突然停住）：`auto_flake/` 放回 `$S/auto_flake`。
  - `bash auto_flake/full.sh <專案> <名字> FREEZE=900`：全部瀏覽器測試（Chromium）放在每 5 秒停 0.9 秒的電腦上跑，分三組。Safari 核心：`FREEZE=900 bash webkit/all.sh webkit <專案> <名字>`。
  - `node auto_flake/stall.mjs <專案>`、`limit.mjs <專案> <0｜1｜2> 60`：不開瀏覽器，看換動作的時候停多久會少數一下。
  - `node auto_flake/stalls.mjs <專案>/tests/browser/harness.mjs 40`：停住的時候是整個網頁停，還是鏡頭的畫面沒送來（要用沒有 `STEADY` 的舊版 harness 才看得到）。`steady.mjs`：測試裡的碼表有沒有用、時間有沒有倒退。
- 12/26 角度準不準：和 COCO 的人工標註比（#221，`docs/angle-accuracy.md`）：`angle_exp/` 放回 `$S/angle_exp`。算分在專案的 `tools/coco.mjs`，這裡只有「把照片給網站的 AI 看」和事後找原因的程式。照片、標註、每個人的結果都不放進備份（一般人的照片，各有授權）。
  - `PREREG.md`、`pick.py`、`pick_bent.py` 放到 `$S/datasets/coco_kp/`：跑之前寫好的算法，和挑出來的照片清單。標註：`https://s3.amazonaws.com/images.cocodataset.org/annotations/annotations_trainval2017.zip`；照片一張一張下載：同一個網址後面換成 `val2017/<檔名>`、`train2017/<檔名>`。
  - `bash angle_exp/rest.sh lite full yolo-n yolo-s`（第一部分，一個模型分三份同時跑，約 4 分鐘）、`bash angle_exp/bent.sh lite full`（第二部分）。會把電腦用滿，不要和瀏覽器測試一起跑。
  - `node angle_exp/write_doc.mjs <專案>`：把四個模型的結果寫成 `docs/angle-accuracy.md`。`score.py`、`human.py`：用另一套程式（Python）算一遍，和專案的工具對過，一樣。`look.py`、`look_bent.py`、`swap.py`：看差最多的照片、是不是左右腳認反。
- 12/26 錄影日的彩排（#219）：`rehearsal/` 放回 `$S/rehearsal`。`node rehearsal/make.mjs`（合成的 8 個人、144 組＋3 份評分檔）→ `node rehearsal/run.mjs`（真的頁面讀進去，和 `tools/exam-report.mjs` 算的對一遍；專案的資料夾寫死在第二行，先改）。
- 12/26 想抓到更多的錯（#219，試過、不改）：`acc_exp/` 放回 `$S/acc_exp`：規則和 AI 一起判（`pool.mjs` → `combo.py`）、門檻放低（`mm_sag.mjs`、`mm_knee.mjs`）、看照片（`look.py`）。真人資料要另外下載。
- 12/26 示範影片（54 秒）：`video/` 放回 `$S/video`。`node video/record.mjs <專案> video/rec1`（把網站走一遍，錄手機畫面；成績單以後的動作寫在 `after.mjs`）→ `node video/compose.mjs video/rec1 <輸出.mp4>`（右邊加說明，用 ffmpeg 接起來；說明的字在 `scenes.mjs`）。鏡頭裡是電腦畫的人，沒有真人。
- 12/26 核對數字：`python3 -I cross/check.py`：報告初稿、問答、簡報裡的每一個分數和百分比，在專案的文件裡找不找得到。`deck_final/render.mjs <頁面名字…>`：簡報每一頁在本機截圖。
- `proof_exp/updatepr.sh <編號> <資料夾>`：開著的 PR 換成新的內容（還是一個 commit）。`fb_help/key.mjs`：問 Firebase 的金鑰是不是只有我們的網站能用（只讀）。
- 12/27 沒看過的考題（#222，`docs/rehab24.md`）：`rehab_exp/` 放回 `$S/rehab_exp`。影片、骨架是非營利授權，不放進備份，要自己下載；算分在專案的 `tools/rehab24.mjs`、`rehab26.mjs`，這裡只有「把影片給網站的 AI 看」和找原因的程式。
  - `PREREG24.md`、`PREREG26.md`：跑之前寫好的算法（`.sha256` 是當時的指紋）；`PLAN2.md`、`PLAN3.md`：看過成績以後打算改什麼、怎麼再考。放回 `$S/datasets/rehab24/PREREG.md`、`$S/datasets/rehab26/PREREG.md`。
  - `get24.sh`：下載 REHAB24-6（大檔用 `zip64.py`、`zsearch.py` 只抓需要的部分）。`truth.py`：動作捕捉 → 每一段的標準答案。`run2.sh <工作清單> <輸出> 3 lite`：影片給網站的 AI 看（三個同時跑，全部約 1.5 小時；每 12 段重新整理網頁，不然跑到第 25 段左右會抓不到檔案）。
  - 找原因：`miss.mjs`、`why.mjs`（哪一下沒數到、差在哪一個條件）、`false4.mjs`、`kind.mjs`（抬腿被算成深蹲）、`cave26.mjs`、`r26_dir.mjs`（膝蓋內夾、換方向差幾度）、`holdsim.mjs`、`lunsim.mjs`（模擬的人）、`cavechk.mjs`（模擬的人夾幾公分、網站看到窄多少）。
  - 改規則時一次重算：`drop_exp/hold.sh`、`drop_exp/mc.mjs`（腳有沒有動、往後走會不會被當成蹲著）、`rehab_exp/lun2.sh`、`hipmin.sh`（弓箭步、腿抬起來）、`push_exp/pub.sh`（五份公開資料）、`rehab_exp/rows.sh` → `rowdiff.py`（AI 的三個資料表差哪幾列）、`lunge_exp/gridfps.mjs`、`flow_exp/matrix_fps.mjs`（慢的手機）。
  - `split_exp/feat.mjs <專案> 5`：分腿蹲在「AI 全自動」看的 22 個數字上，和訓練資料差在哪裡。
- 12/27 手撐桌子、AI 全自動認得分腿蹲（#223，`docs/activity.md`「分腿蹲、手撐桌子」、`docs/rehab24.md`）：`incline_exp/`、`split_exp/`、`accum_exp/` 放回 `$S/` 底下（只有程式和筆記；真人的骨架、畫面不放）。`split_exp/PLAN.md` 是每一步的紀錄。
  - 比較兩個模型：`bash accum_exp/quickseed.sh <專案> <資料表> <代號> <種子>`（40 秒，用 `accum_exp/steps.mjs` 存好的特徵）、`bash act_exp/evalseed.sh …`（完整流程，2 分半），各跑 5 個種子，再用 `accum_exp/qsum.py`、`split_exp/seedsum.py` 看平均。**改過示範動畫，要先刪掉 `act_exp/fire_22.json`**（火柴人的題目存在那裡，12/27 就是被舊的騙了）。
  - `split_exp/auto24.mjs`、`exam_new.sh`：REHAB24-6 打開 AI 全自動從頭放；`accum_exp/daily.mjs`：繫鞋帶、撿東西、坐下站起來會不會自己開始數；`accum_exp/getup_sim.mjs`：做完伏地挺身單膝跪著站起來。
  - `incline_exp/match.mjs`：手撐桌子剛好數對幾下；`final_same.sh`：趴在地上的、休息的、別的動作下數有沒有變。
- 12/27 AI 全自動「像、也真的數得到才開始」（#224，`docs/activity.md`「兩種證據一起看」、`docs/mmfit.md`「選深蹲，人卻去做伏地挺身」）：`conf_exp/`、`stuck_exp/` 放回 `$S/` 底下，`conf_exp/PLAN.md` 寫了試過哪些規則、怎麼重跑。要用到 `act_exp/fin3_s1_0～3.json`（沒看過的人用的四個模型，照 `act_exp/evalseed.sh` 重練）。
- 12/27 練習卡教的每一種做法考一次（#225，`docs/drills-check.md`）：`drill_exp/` 放回 `$S/` 底下（只有程式；真人的骨架、畫面不放）。
  - 模擬的人：`run.mjs <專案>` 每一種做法 × 手機四種高度 × 側面／斜／正面，數到幾下、有沒有被冤枉；`auto_all.mjs <專案>` 同樣的動作改成不選動作（AI 全自動）；`resid.mjs <專案>`、`kneel_scan.mjs`、`kneel_plank.mjs`：跪著、小腿翹 4～90°；`desk_sag.mjs`、`desk_pike.mjs`：手撐桌子塌腰、翹屁股；`score_knee.mjs`、`score_plank.mjs`：AI 給幾分。
  - 真人：`errs.mjs <專案> <骨架資料夾> <名字裡有> <A|B>` 印出每一段幾下、塌腰、太高、棒式計到幾秒（JSON），改規則前後各跑一次，用 `cmp.mjs` 比；A 是 MediaPipe、B 是 YOLO（一定要 `pipe.nearByFacing = true`，忘了的話 YOLO 的數字全錯，12/27 就踩過一次）；`hold_any.mjs`：做深蹲、弓箭步的人選了棒式，會不會亂計時。
- 12/27 疲勞分析（#227，`docs/fatigue.md`）、和別人的做法比（#228，`docs/baseline.md`）、試用問卷（#226）：`fat_exp/`、`base_exp/`、`qr/` 放回 `$S/` 底下（只有程式；真人的骨架、畫面不放）。專案裡已經有 `tools/fatigue.mjs`、`baseline.mjs`、`ablation.mjs`、`totals.mjs`，平常用那些就好。
  - `fat_exp/dump.mjs <專案> <骨架資料夾> <動作> [A|B]`：每一下的開始、到底、往下多少（找門檻用）；`new.mjs`、`old.mjs`：改規則前後，每一組說不說累；`item.mjs`：單獨看一組。
  - `base_exp/sweep.mjs`：把別人的門檻用答案調到最好；`calib.mjs`：手機歪幾度、有沒有個人校正；`paths.sh`：五份資料的路徑（`. base_exp/paths.sh` 以後用 `$P`）。
  - `base_exp/slide.cjs <簡報的 project 資料夾> <輸出> <投影片名稱…>`：把投影片畫成圖，順便看有沒有超出版面。
  - `qr/survey.cjs`：做問卷頁的 QR code 再讀回來確認；`qr/shot.cjs <專案> <頁面> <輸出.png> <寬> <高> [full]`：網頁截圖。
- 12/27 iPhone 的瀏覽器核心算出來一樣嗎、骨架亂掉時重新找人（#230，`docs/angle-accuracy.md`）、每天自動檢查正式網站的試跑（#229）：`live_exp/` 放回 `$S/live_exp`（只有程式和清單；真人的影片、畫面、骨架不放）。
  - 先把影片切成照片：`ffmpeg -i <影片> -vf fps=15,scale=480:-2 -q:v 3 frames/<名字>/%05d.jpg`（Mendeley）；原始大小放 `frames_big/`、MM-Fit 休息的片段放 `frames_rest/`。MediaPipe 放 `$S/mp`。
  - `eng.mjs`：同一批照片給 Chromium、WebKit 各算一次（`eng_run.sh`）；`engcmp.mjs <專案> <A> <B>`：每一格差幾度、每一下判斷一不一樣。
  - `refind.mjs <清單> <輸出> <第幾份> <共幾份> [off]`：跑網站真正的規則（把專案的 `js/ai/refind.js` 複製成 `live_exp/refind_core.mjs`），`off` 是不重找。`wkrun.sh`（WebKit）、`chbig.sh`、`chrun.sh`（Chromium）是一次跑完的指令。
  - 看結果：`onoff.mjs`（關、開各亂掉幾秒，和 YOLO 對到幾下）、`restcmp.mjs`（休息時多數幾下）、`tri.mjs`（幾個資料夾各數到幾下）、`trig.mjs`（現成的骨架會觸發幾次）、`tl.mjs`（一段影片每一秒看得清不清楚）。
  - **`ov.mjs <A> <B> <畫面資料夾> <輸出.jpg> <秒…>`：把兩副骨架畫回影片。猜原因之前先看這個**（這次看數字猜錯，畫出來才知道是上下顛倒）。圖有真人，不要放進 repo。
  - 改計次：`jeval.mjs <專案> <骨架資料夾> <名字裡有> <專案…>`（幾個版本各和 YOLO 對到幾下，只列有差的）、`fdbg.mjs <專案> <檔案> <從> <到>`（面對手機的計次每 0.25 秒在想什麼）、`reps.mjs`（每一下在第幾秒）、`rcpar.sh <專案> <輸出>`（五份公開資料重算，四份同時跑，約 1 分鐘）。
  - 每天的正式網站檢查：`dry.mjs`、`wk.mjs`、`wk2.mjs`、`pages.mjs`：不連外面，用本機的檔案試一次。
  - 臉打馬賽克會不會比較容易亂掉（`PREREG_face.md`，跑之前寫好；答案是不會）：`facebox.py` 算每一格臉在哪裡、`mosaic.mjs` 打上馬賽克再給 AI 看、`facecmp.mjs` 比兩次、`facerun.sh` 一次跑完（約 5 分鐘）。`trig24.mjs`：REHAB24-6 會觸發幾次。
- 12/27 錄影日的數字、「太淺，沒有算」（#231、#232）：`rev231/` 放回 `$S/rev231`。`missed*.mjs` 拿真人的錄製檔看會不會亂說、`auto_shy.mjs` 看 AI 全自動、`panel_sim.mjs` 模擬三位專家、`shots*.mjs` 拍手機大小的畫面。只有程式，真人的資料不放。
- 12/27 側面深蹲沒有完全站直就再蹲（#233，`docs/mendeley.md`）：`top_exp/` 放回 `$S/top_exp`（只有程式）。`cmp.mjs <舊專案> <新專案> <骨架資料夾> <名字裡有> <動作>`：兩個版本各數到幾下，只列有差的；`curve.mjs <專案> <檔案>`：膝蓋、屁股的曲線和每一下畫成文字；`gapdist.mjs`、`valley.mjs`：起來多久又往下（分得出骨架跳一下和真的又蹲）；`variants.sh`：三種寫法各跑一次五份資料。
- 12/27 動作體檢走不走得完、弓箭步哪隻腳在前（#234，`docs/mmfit.md`）：`ck_exp/` 放回 `$S/ck_exp`（只有程式；真人算出來的特徵不放，照 `lead_feat.mjs` 重做）。`stuck.mjs`：模擬的人從頭做體檢，看停在哪一項；`real_items.mjs`：真人的片段走不走得完；`lead_*.mjs`：試各種看前腳的方法；`lead_r24.mjs <專案> <rehab24>`：沒調過的考題。
- 12/27 「提示有沒有用」要幾個人（#236，`docs/january-plan.md`，正式的程式是專案的 `tools/power.mjs`）、手機放多高（#237，`docs/phone-placement.md`「放多高」）：`plan_exp2/` 放回 `$S/plan_exp2`（只有程式）。
  - 真人的誤差：`real_front.mjs`＋`noise.mjs`（MM-Fit 沒有提示連做三組，正面換算）、`side_noise.mjs`（Mendeley 側面）、`side_r24.mjs`（REHAB24-6 側面，只拿來考試）。
  - 手機高度：`height.mjs`、`yaw.mjs`（整套流程）、`heights4.mjs`（四個動作，只算幾何）、`lean.mjs`（往後仰）、`r26_height.mjs`（和 REHAB26 真人比）、`camheight.mjs`（從兩腳的高低估公開影片的手機放多高）。
  - 看畫面：`make_demo.mjs <資料夾>` 做 12 個模擬的人，`shot_report.mjs <專案> <資料夾> <輸出>` 拍報表卡片；`shot_home.mjs <專案> <輸出>` 拍首頁「手機怎麼擺」。
- 12/27 網頁少一個檔案（#238）、按鈕自己跳開（#239）：`load_exp/` 放回 `$S/load_exp`。`probe.mjs <專案> <檔案> <503|cut> [頁面]`：第一次少一個檔案，看使用者看到什麼；`count.mjs`：每一頁要幾個檔案；`jump.mjs <專案> <寬> <高>`：每按一個按鈕，3 秒內有沒有別的按鈕自己移動；`infobar.mjs`：狀態列什麼時候多了什麼；`reach.mjs`：很矮的畫面，數據面板按不按得到；`dl.mjs`：一直錄、一直下載，抓按空的那一次；`save_time.mjs`：錄多久要存多久；`shot.mjs`、`panel_shot.mjs`：截圖。
- **錄影、報告前的最後檢查是一個指令（12/28）**：`bash final_check/run.sh [commit]`，約 50 分鐘，放背景跑，最後一行寫「可以錄了」或哪幾項沒過；每一項的輸出在 `final_check/out_<日期>/`。要 `plan_exp2/`、`jan_exp/`、`proof_exp/chain.sh`、`reg_cmp.py` 都放回 `$S`。`verdict.mjs`：報表的數字和模擬的人真的做的比（大腿差 1° 以內、棒式差 1.5 公分以內、次數和對錯全部要對）。12/28 對 #245 的 main 跑過：報表 28.7°、真的 28.6°；做錯的 60 下全抓到、做對的 40 下都沒被說錯。
- **12/31 最後檢查、錄影日彩排（上面那個指令會叫這兩支）**：`node plan_exp2/rehearse.mjs <專案> <輸出資料夾> A B C D`（要 `PLAYWRIGHT_CHROMIUM`）：模擬的人在真的網頁上照流程走一遍（設定 → 選組 → 倒數 → 錄 → 這組做完 → 匯出 zip），每人約 6 分鐘，一起跑；再 `node tools/exam-report.mjs <輸出資料夾>`。第 1 組真的差 28.6°（`truth.mjs` 算的），報表要在 1° 以內。
- 12/28 匯出不把手機塞爆（#240）、私密瀏覽（#241）：`zip_exp/mem.mjs`：幾十段一起壓縮，瀏覽器多用多少記憶體；`load_exp/priv.mjs`：私密、一般的分頁各問一次；`round_exp/`：小數點怎麼捨去。
- 12/28 AI 和規則用同一把尺（#242，`docs/score.md`）：`ruler_exp/`、`retrain_exp/` 放回 `$S/` 底下（只有程式）。`ruler_exp/pub.sh <專案> <輸出>`：五份公開資料的報告全部重算（約 1 分半）；`cartoon_only.mjs`、`cartoon_r24.mjs`：以前只看火柴人的 AI 考同一批真人；`retrain_exp/`：1 月的人加進去重新教有沒有用（沒有用，草稿留著）。
- 12/28 棒式哪幾段算、棒式的 AI 抄捷徑（#243，`docs/ec3d.md`、`docs/score.md`）：`hold_exp/` 放回 `$S/hold_exp`（只有程式）。
  - `cases.mjs <專案>`：各種開頭、結尾，記到什麼錯；`fuzz2.mjs <專案>`：模擬的人亂做 3,000 次，超過標準的漏幾次、做對的被說錯幾次；`ec3d_diff.mjs <新> <舊> <ec3d.json>`：哪幾段結果變了，把身體彎幾度畫出來。
  - `seeds.mjs <專案>`：換 10 個亂數種子重練，AI 看的是不是對的數字；`grid.mjs <專案> <模型檔…>`、`proxy.mjs <專案>`：四個動作都檢查。
  - `all.sh <專案> <輸出>`：總表的大數字、AI 考真人（約 2 分鐘）。
- 12/28 錄影日的棒式（#244，`docs/january-plan.md`）：`jan_exp/` 放回 `$S/jan_exp`。**12/31 最後檢查也要跑**：`node jan_exp/plank_rehearse.mjs <專案> <輸出>`（要 `PLAYWRIGHT_CHROMIUM`，約 5 分鐘）：7 個模擬的人在真的網頁上撐三次、匯出 zip；再 `node tools/exam-report.mjs <輸出>`，7 個人都要在「棒式的門檻要不要調」的表裡。`hold_exp/recount.mjs <程式> <有報表工具的專案> <輸出>`：同一批錄影換一版程式再算。`plank_line.mjs`、`labels.mjs`：只調門檻、重新教 AI 哪一個有用。
