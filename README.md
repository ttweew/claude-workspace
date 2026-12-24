# AI 智慧運動分析系統

用一支鏡頭，即時看見你的運動姿勢。

網站：https://ttweew.github.io/claude-workspace/

## 檔案結構

程式依功能分在不同資料夾，一個檔案只做一件事。每個檔案在做什麼、鏡頭的一格畫面經過哪些程式，詳見 **[docs/architecture.md](docs/architecture.md)**（第一次看程式碼建議先讀這份）。

```
index.html / replay.html / help.html   三個頁面：首頁＋鏡頭畫面、錄製資料重播分析、使用說明（report.html 實測報表、compare.html 模型對照、rate.html 專家評分在重播分析底下；protractor.html 照片量角器在使用說明「驗證實驗」底下）
sw.js                 離線功能（Service Worker）
css/                  樣式：style.css（全站）、replay.css（重播分析頁）、report.css（實測報表）、protractor.css（照片量角器）
js/
  config.js           全站設定：MediaPipe 版本、模型位置、網址參數
  pages/              每一頁的主程式：main.js（鏡頭頁）、replay.js、help.js、hero-art.js
  ai/                 AI 模型：載入 MediaPipe、背景執行緒偵測骨架、FPS
  skeleton/           骨架處理：處理流程、平滑、擋鬼點、往前預測、3D 座標穩定化、33 點對照表
  analysis/           動作判斷：關節角度、拍攝方向、入鏡提示、深蹲次數
  ui/                 畫面元件：骨架、編號標籤、大字儀表板、數據表、曲線圖
  platform/           裝置功能：鏡頭、螢幕保持亮著、離線、GPU、這支手機能不能用
  data/               錄製與重播：匯出 CSV／JSON、讀檔重算、合成示範資料
  cloud/              雲端同步（Firebase）：預設關閉，打開才存運動總結的數字；之後換伺服器只改這裡
models/yolo/          YOLO 姿勢模型（11/21，實驗；AGPL-3.0，見那裡的 README.md）
vendor/litertjs/      LiteRT.js（Google，Apache-2.0）：在瀏覽器裡執行 YOLO
tools/                命令列工具：訓練 AI 模型（train.mjs）、YOLO 轉檔（export-yolo.py）、兩個模型的校正（calibrate-models.mjs）、自己訓練 YOLO（yolo-dataset.py、yolo-train.py，見 docs/yolo-training.md）
firestore.rules       雲端資料庫的安全規則（firebase.json：本機模擬器的設定）
tests/                自動測試（npm test；雲端的安全規則：npm run test:rules）
LICENSE               授權全文：GNU AGPL-3.0（11/22 起整個專案；見最後的「授權」）
docs/                 文件：architecture.md（程式架構）、data-format.md（資料格式與驗證實驗）、
                      design-plan.md（版面規劃）、roadmap.md（日後改進）、firebase-setup.md（雲端同步）、
                      devlog.md（開發日誌，每天一段）、yolo-training.md（YOLO 的校正和自己訓練）、
                      final-report.md（期末報告素材：五個研究目標、文獻回顧、表格、限制、資料來源，寫書面報告時直接複製）、
                      benchmark.md（向前輩學什麼、可以申請的補助和比賽）、
                      public-data.md（五份公開資料的總表：用現在的網站重算，研究成果頁的出處）、
                      standards.md（動作標準的出處：深蹲蹲多深、棒式多直，照哪些論文和測驗規定、怎麼換成網站的門檻）、
                      ec3d.md（公開資料集 EC3D：第一次用真人資料算準確率）、coach-notes.md（教練知識庫：教練影片怎麼說，和網站比）、
                      zenodo-squat.md（公開資料集 Zenodo 深蹲：17 位真人的 MediaPipe 骨架）、
                      mmfit.md（公開資料集 MM-Fit：21 段真人錄影的伏地挺身、深蹲、弓箭步，網站數得準不準、正面也數的試算）、
                      alexgym.md（公開資料集 ALEX-GYM-1：45 人的深蹲、弓箭步，教練評分對網站的規則）、
                      score.md（AI 評分在真人身上準不準：做對的有沒有比較高分）、
                      activity.md（AI 自動辨識動作，真人認不認得）、
                      mendeley.md（公開資料集 Mendeley：三支手機同時拍的深蹲、伏地挺身，拍攝角度、站直的門檻試算）
.github/workflows/    自動化：deploy.yml（發布網站）、test.yml（每個 PR、每次合併到 main 都跑測試）
```

外部套件：MediaPipe Tasks Vision（Google 官方骨架偵測），由 `js/config.js` 指定的 CDN 網址載入，不需要安裝。設定了兩個下載來源（jsDelivr、unpkg），第一個連不上時自動改用第二個。
11/21 起也可以選 YOLO（Ultralytics 的 YOLO26 姿勢模型，實驗中）：模型檔放在 `models/yolo/`，用放在 `vendor/litertjs/` 的 LiteRT.js 執行，AI 引擎一樣從 jsDelivr、unpkg 下載。兩家的差別（YOLO 沒有腳跟、腳尖、手指和 3D 座標）寫在 `js/ai/models.js` 的能力表，網站照這張表決定哪些判斷做不了、在畫面上寫出來。
雲端同步用 Firebase（Authentication＋Cloud Firestore），一樣從官方網址載入；只有使用者在首頁打開「雲端同步」開關才會下載。Firebase 專案的設定和測試方式見 [docs/firebase-setup.md](docs/firebase-setup.md)。

## 測試用網址參數

| 網址 | 作用 |
|---|---|
| `?debug` | 一打開就顯示主要關節的編號與名稱（也可以用工具列的「編號」按鈕切換，網站會記住上次的選擇；直接點畫面上任一點可查看該點）；點開運算標籤時另外顯示各階段載入秒數（下載／啟動／暖機） |
| `?cpu` | 強制使用 CPU，方便和 GPU 比較速度 |
| `?model=full`、`?model=lite`、`?model=auto`、`?model=yolo-n`、`?model=yolo-s` | 直接指定 AI 模型，方便測試（不會記住）。YOLO（實驗）沒有腳跟、腳尖：深蹲的腳跟離地、弓箭步的前膝超過腳尖不判斷。平常用首頁「進階設定」裡的「AI 模型」選單選：lite（較快，預設）、full（鬼點較少，但運算約慢 1.5 倍、多下載 3.6 MB）、自動（先用 full，量到這台裝置跟不上就改用 lite 並記住）；開著鏡頭時點運算標籤也能切換，不用重新載入網頁 |
| `?workout=squat`（或 `pushup`、`plank`、`lunge`、`free`） | 直接指定運動模式，方便測試（不會記住）。平常在首頁「支援的運動」卡片按「開始」，或開鏡頭後按右上角選。以前的 `?lab=squat` 也還能用（等於深蹲）；重播分析頁會用錄製檔記下的動作分析，也可以加 `?workout=` 指定 |
| `?worker=0` | AI 改回在主畫面運算（預設在背景執行緒），用手機比較順暢度與 FPS |
| `?predict=0` | 關掉骨架往前預測，比較動作中骨架「跟手」的差別 |
| `?sw=0` | 移除離線功能（Service Worker）和存在手機裡的檔案，萬一出問題時打開一次就好 |
| `?res=720`、`?res=1080` | 改用較高的鏡頭解析度（預設 640×480），方便比較速度差距 |
| `?fps=60`、`?fps=90`、`?fps=120`、`?fps=auto` | 直接指定每秒格數，方便測試（不會記住）。平常用首頁「進階設定」裡的「畫面流暢度」選單選，開著鏡頭時點運算標籤也能切換；選 60 格以上時運算標籤分開顯示「鏡頭 60 · AI 42 FPS」（鏡頭送來幾格、AI 算了幾格）。`auto`（自動）依 AI 實際的速度在 30～60 格之間調整 |

## 支援的裝置

AI（MediaPipe）就算用 CPU 計算，處理影像時也需要瀏覽器支援 **WebGL2**，這是硬性門檻（實測：沒有 WebGL2 時開鏡頭後 AI 直接中止）。網站一開始就會檢查，不支援時馬上說明原因與怎麼辦。

| 裝置 | 能不能用 | 說明 |
|---|---|---|
| iPhone、iOS 17 以上 | 可以，最順 | AI 在背景執行緒用 GPU 運算 |
| iPhone、iOS 15～16 | 可以 | AI 在主畫面運算（按鈕反應會慢一點）；iOS 16.4 以前螢幕可能自動變暗 |
| iPhone、iOS 14 以下 | 不行 | Safari 15 才預設開啟 WebGL2；iPhone 6 以前的機型無法更新到 iOS 15 |
| Android、最新版 Chrome | 大部分可以 | 少數舊手機的 GPU 被 Chrome 停用時沒有 WebGL2 |
| LINE、Instagram 等 App 內建瀏覽器 | 通常不行 | 不允許使用相機，請改用 Chrome 或 Safari |

iPhone 上所有瀏覽器（包括 Chrome）都用 Safari 的核心，所以看的是 **iOS 版本**，不是瀏覽器。實際的速度（每秒分析幾格）要用真手機測：開啟鏡頭後左上角會顯示，例如「GPU · 30 FPS」。使用說明頁的「檢查這支手機」可以一鍵列出功能支援情況並複製結果；開鏡頭約 10 秒後，在「數據」按「複製手機資訊」會連 AI 每格幾毫秒一起複製（實測時記錄各手機的速度）。

## 背景運算（讓畫面不被 AI 卡住）

AI 偵測每一格要花幾十毫秒。以前在主畫面運算，這段時間按鈕、文字、骨架都要等它算完。現在 MediaPipe 在**背景執行緒**（`js/ai/pose-worker.js`）運算，主畫面只負責把鏡頭畫面送過去、把結果畫出來：

| | 主畫面運算（`?worker=0`） | 背景運算（預設） |
|---|---|---|
| 主執行緒忙碌時間 | 88～97% | 16～17% |
| 按按鈕的反應延遲（中位數） | 27～32 ms | 4 ms |
| 每秒偵測格數 | 27～30 | 29～30 |

（測試電腦、CPU 模式；手機上的實際數字請用 `?worker=0` 對照）

會自動選擇最適合的方式：背景執行緒能用 GPU → 背景 GPU；不能（例如較舊的 iPhone）→ 主畫面 GPU；沒有 GPU → 背景 CPU。背景執行緒當掉、卡住、GPU 被收回時會自動換一個新的。

## 離線使用（第二次打開不用再下載）

第一次打開時，網站載入完會在背景把 AI 檔案（MediaPipe 程式、AI 引擎、骨架模型，約 18 MB）存在手機裡：

- **第二次打開**：AI 檔案直接用存起來的，不用再下載，幾乎馬上就緒（測試：AI 檔案下載次數 0）
- **沒有網路**：之前打開過的頁面（首頁、重播分析頁）照樣能用，AI 也能偵測
- **網站更新**：網站自己的檔案有網路時一定抓最新的，不會卡在舊版；只有斷網時才用上次存的
- **萬一出問題**：網址加 `?sw=0` 打開一次，就會移除離線功能和存起來的檔案，回到和沒有這功能時一樣

換 MediaPipe 版本時（`js/config.js`），要把 `sw.js` 裡的版本號和 `AI_CACHE` 名稱一起改，舊的檔案會自動清掉。

## 錄製資料重播分析

網站首頁最下方的「錄製資料重播分析」（`replay.html`）：

1. 在鏡頭畫面按「數據」→「開始錄製」（會先倒數，預設 5 秒、每秒唸一個數字（首頁「語音提示」選不講話時是嗶一聲），一個人錄也來得及走到定位；可改 3、10 秒或不倒數），做完動作後下載 JSON（或 CSV）
2. 打開重播分析頁，選擇剛下載的檔案
3. 會用和鏡頭畫面**完全相同**的處理重算一次，顯示：角度曲線、每一格的拍攝方向（色條）、點曲線可看那一格的骨架、統計（最小／最大／平均／抖動）
4. 可以下載每一格的角度 CSV，用 Excel 畫圖
5. 檔案有 3D 座標時，多一張「3D 檢查」：大腿、小腿的 3D 長度（原始 vs 網站處理過，可以填捲尺量的長度比較誤差），以及 3D 膝蓋角度和側面拍畫面角度差多少；曲線圖可以按「3D 膝角」一起畫。這是驗證實驗 D、H 用的

一般錄影：鏡頭畫面工具列按「錄影」，下方出現和手機相機一樣的按鈕（紅色大圓鈕開始／結束、❚❚ 暫停）；每一段自動存進這支手機的「錄製檔」（首頁、鏡頭畫面左下角），可以一段一段下載、勾選的一次下載、壓縮成 zip，重播分析頁也能直接打開，不用上傳雲端。

實測那天一組一組錄時，首頁打開「實測模式」、填受測者代號（A、B、C…；開著時首頁最上面有黃色提醒）：鏡頭畫面上方按「這組要做的」（例如深蹲「故意腳跟離地 5 下」）就倒數、自動錄製，按「這組做完」存進手機的「錄製檔」（也可以設定每組馬上下載）。錄的時候網站不報數、不糾正（數數由主持人來），拍得不好會當場請主持人重錄。檔名是 `test_A_squat_heel_日期_時間.json`，重播分析也會寫出是哪一組（格式見 [docs/data-format.md](docs/data-format.md)）。

實測做完：重播分析頁的「實測報表」（`report.html`）一次讀很多個實測檔（選很多個 JSON、錄製檔清單壓的 zip，或直接讀這支手機裡的錄製檔），每一組比對應該做的和網站算的：次數對不對、故意做錯抓到幾下、做對的被誤報幾下；同一組重錄的以最後一次為準；可以下載 CSV。網站算的和鏡頭畫面上當時看到的一樣（重播分析同一套算法）。

角度準不準（驗證實驗 A）沒有量角器時：使用說明「驗證實驗」底下的「照片量角器」（`protractor.html`），拍一張側面照，在照片上把三個圈拖到關節中心，和 AI 在同一張照片上算的比；記下來的和鏡頭畫面「記下角度」在同一個表格，一起算平均誤差、下載 CSV。

還沒有錄影時，可以先按「側面拍深蹲」「正面拍深蹲」看合成示範資料（網址加 `?demo` 直接載入）。正面拍的示範可以看到：實際蹲到 80°，畫面上的膝蓋角度最低只到 160° 左右，這就是為什麼要側面拍。12/14 起深蹲、弓箭步正面拍也會數次數（看屁股的高度），但深蹲正對手機時也看膝蓋有沒有往內夾（12/24），不量角度、不判斷深度。

## 在自己電腦上測試

程式分成多個檔案後，瀏覽器的安全規則不允許直接雙擊 `index.html` 開啟，需要透過網址開啟：

- 使用 VS Code 的 Live Server 擴充功能，或
- 在專案資料夾執行 `python -m http.server`，再打開 http://localhost:8000

鏡頭功能只能在 `https://` 或 `localhost` 網址下使用。

## 自動測試

```
npm test
```

只需要 Node.js 20 以上，不用安裝任何套件，約 2 秒跑完。測試內容包括平滑、擋鬼點、3D 座標穩定化、角度、深蹲判斷、CSV／JSON 格式、壞掉的檔案、裝置判斷，見 [docs/architecture.md](docs/architecture.md) 的「怎麼測試」。每次推送到 GitHub 時也會自動跑一次（Actions 頁面的「Tests」），同時在 Firebase 的本機模擬器上測雲端的安全規則（`npm run test:rules`，指令見 [docs/firebase-setup.md](docs/firebase-setup.md)）。真的 Firebase 專案的設定用 `npm run test:live` 檢查。

## 更新網站

合併到 `main` 分支後，GitHub Actions 會自動發布到 GitHub Pages，約 1 分鐘生效。

發布時會在每個 CSS、JS 檔名後面加上版本號（例如 `js/pages/main.js?v=1a2b3c4d`），瀏覽器一定拿到同一個版本的全部檔案，不會新舊混在一起而出錯。首頁本身仍可能被暫存最多 10 分鐘，看到舊畫面時按 Ctrl + F5（手機可用無痕模式）。

## 授權

| 部分 | 授權 | 放在哪 |
|---|---|---|
| MediaPipe Tasks Vision、骨架模型（Google） | Apache-2.0 | 從 jsDelivr／unpkg、Google 的網址下載，不放在這裡 |
| LiteRT.js（Google） | Apache-2.0 | `vendor/litertjs/`（改過一行，見那裡的 README.md）；AI 引擎從 jsDelivr／unpkg 下載 |
| YOLO26 姿勢模型（Ultralytics） | **AGPL-3.0** | `models/yolo/`（全文、來源、轉檔方法見那裡的 README.md） |
| 這個專案自己的程式 | **AGPL-3.0**（11/22 組員決定） | 根目錄的 [LICENSE](LICENSE) |

整個專案從 11/22 起用 **GNU AGPL-3.0**（全文：[LICENSE](LICENSE)）：用了 YOLO（Ultralytics 的說法是用了 YOLO 的整個專案都要用 AGPL-3.0 開放原始碼），組員決定整個專案一起標成 AGPL-3.0。可以自由使用、修改、再發布；用它提供網路服務（像這個網站）時，要讓使用的人拿得到原始碼：這個網站的原始碼全部公開在這個 GitHub 專案，首頁、使用說明、研究成果的頁尾都有「原始碼」連結。上表的套件和模型維持自己的授權（Apache-2.0 可以和 AGPL-3.0 一起用）。
