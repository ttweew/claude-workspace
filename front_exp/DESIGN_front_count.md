# 正面也數（網站）：設計筆記（12/10 凌晨寫，組員 12/9 晚上說「正面也數可以做，都做都做」）

## 目標
- 深蹲、弓箭步面對鏡頭時也數次數（看屁股離腳踝多高，tools/hip-count.mjs 的做法；門檻 HIP_RULES：深蹲 0.75／0.90、弓箭步 0.80／0.92）。
- 正面只數次數：不判斷姿勢、不算深度（畫面說「正面只數次數，側身才看得到姿勢」，是說明不是警告）。
- 側面、斜側面照舊用角度數（現在的 RepCounter），不能重複數同一下。

## 證據（#171）
- MM-Fit 沒看過的 w09～w20：深蹲 37 組 36 組剛好（兩個模型）；弓箭步 30～32／36。
- Zenodo 深蹲 197／226 下剛好 1 下，沒有多數；25 個檔一隻腳踝被擋住量不到。
- Mendeley（12/10 算）：正面兩個模型數的常常一樣；側面網站數的比正面少很多。

## 要改的地方
1. `js/analysis/front-count.js`（新）：HIP_RULES、hipHeight(pose)（用 pose.landmarks、isVisible）、FrontCounter（5 格平均、站直的高度邊做邊量、兩個門檻）。tools/hip-count.mjs 改成用這個（同一份門檻）。
   - 站直的高度：最近幾秒（暫定 5 秒）平均後的最大值，或第 95 百分位；開頭還沒站直過時不數。用 MM-Fit、Zenodo 重測（要寫清楚這是看過資料以後改的做法）。
   - 腳踝看不到：先照試算（兩邊都要看到）；備案（只看一邊）另外試。
2. `js/analysis/reps.js` RepCounter：config.front（HIP_RULES 的那一組）。
   - 正面（持續 frontMs）時改用 FrontCounter 的事件：低於 down 開始這一下、回到 up 以上完成這一下（rep.front = true、min/depth 是 null）。
   - 交接：角度那邊數到一下 → FrontCounter 要重新站直才開始下一下；FrontCounter 數到一下 → 角度那邊 abandon。轉身中的一下只算一次。
   - 提示：frontPrompt 改成說明（promptKind ''）：「正面只數次數，側身才看得到姿勢」。
3. 用到 rep.min／rep.depth 的地方（toast、main.js finishRep 的語音、replay 的表、summary、session.js、rep-series、similarity、ai-judge、features、test-report、growth、shadow…）：front 的那幾下跳過或寫「正面」。逐一列出來再改。
4. 測試：tests/reps.test.mjs（正面的合成骨架：只有上下移動屁股；轉身交接；看不到腳踝）、瀏覽器測試（正面的火柴人）、重播分析一致。
5. 驗證：用網站的重播算法（analyzeRecording）重算 MM-Fit、Zenodo、Mendeley 的正面錄製檔，和標註比（MM-Fit）、和試算比。

## 順序
- 先 #172（模型對照頁跳格）、#173（Mendeley 工具、文件）合併。
- 再分 PR：(a) front-count.js＋RepCounter＋單元測試（重播也會數，畫面先不改字）；(b) 畫面、語音、總結、文件；(c) 用三份資料驗證、寫進文件。

## 12/14 進度
- (a) 做好（PR #174，還沒打開）：js/analysis/front-count.js（FrontCounter：最近 20 秒第 95 百分位、最近 5 格平均、MIN_SAMPLES 15、看可信度不看擋鬼點）、
  RepCounter 的 config.front／frontInfo、finishFront（rep.front=true、min/depth=null、minRatio）、clearLow＋waitUp（角度數了要重新站直）。
  和試算比：MM-Fit 深蹲一樣、弓箭步 A 31 vs 32、B 30 vs 30；Zenodo 196 vs 197；Mendeley 79/199 一樣（6 秒後 136/199，差在開頭）。
  驗證腳本：front_exp/online_check.mjs、variants.mjs、start_effect.mjs、debug_one.mjs；故意改壞：front_exp/mutate.py（20/20）。
## (b) 要改的地方（打開 SQUAT_CONFIG／LUNGE_CONFIG 的 front 之前）
- 雲端：session.js 的總結 s.good+close+shallow 要等於 count、best/average 是角度 → 正面的幾下要另外記（s.front），best/average 只算有角度的；
  全部都是正面時 best/average 怎麼辦 → sync.js、firestore.rules（d.good + d.close + d.shallow == d.count 要加 front；best/average 可以沒有）＋ npm run test:rules（模擬器）＋ docs/firebase-setup.md／data-format.md。
- workouts.js 三個 toast（Math.round(rep.min)）→ 正面寫「正面（只數次數）」。
- main.js finishRep(result.rep, result.rep.depth)：語音照深度說 → 正面只報數。
- replay.js:476 表格 Math.round(r.min)、depth-xxx class → 正面寫「正面」。
- rep-chart.js（r.angle、r.depth）、rep-series.js:56（depth 從角度推 → 正面跳過）。
- tracker.js attach：samples [] → repSimilarity／repStalls 要接受空的（回 null）；features 正面沒有 → ai-judge 跳過。
- 其他讀 reps 的：auto-mode、auto-segments、battle（雙人對戰要不要正面數？先不要：battle 用自己的設定）、fatigue、fluency、model-compare（模型對照頁）、
  stability、voice-reply、data/labels、library、replay-core、report-core（實測報表）、compare.js、help.js、report.js、library-list.js、growth、share-text、coach。
- tests/analysis.test.mjs「深蹲：正面拍不計算」要改成會數；瀏覽器測試加正面的火柴人。
