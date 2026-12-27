# AI 智慧運動分析系統

打開網頁、架好手機，AI 就幫你數次數、看姿勢。不用裝 App，影像不會離開你的手機。

**[打開網站](https://ttweew.github.io/claude-workspace/)**　·　[研究成果](https://ttweew.github.io/claude-workspace/results.html)　·　[使用說明](https://ttweew.github.io/claude-workspace/help.html)

![四個手機畫面：數到第 3 下、蹲到位；上身太前傾時跳出紅字；做完的成績單，寫下次先改哪一件事；點開其中一下，和標準動作的骨架疊在一起比](docs/images/screens.png)

畫面裡的人是電腦畫的，沒有真人。

## 做得到什麼

- **四個動作**：深蹲、伏地挺身、弓箭步自動計次，棒式自動計時。
- **看姿勢**：深蹲夠不夠低（大腿和地面平行）、上身前傾、腳跟離地、膝蓋往內夾、膝蓋超過腳尖、腰塌、屁股太高。同一種錯連續兩下才開口，改好了也會說。
- **打分數**：每一下 0～100 分。做完看成績單，寫清楚下次先改哪一件事；點開最差的那一下，和標準動作疊在一起比。
- **AI 自己選**：Google 的 MediaPipe，或 Ultralytics 的 YOLO26。打開「AI 全自動」，連動作都不用選。
- **沒有網路也能用**：打開過一次之後，頁面和 AI 都存在手機裡。

## 準不準

用五份公開資料（91 位真人和 21 段健身錄影）檢查：

| | 結果 |
|---|---|
| 側面拍，剛好數到一下 | 99.7%（664／666 段） |
| 連續做約 10 下，整組次數全對 | 98.4%（188／191 組） |
| 做對的，沒有被說做錯 | 91.2%（798／875 下） |
| 做錯的，網站抓得到 | 72.5%（121／167 下） |

12/27 又找了兩份**從來沒看過**的資料考。和動作捕捉比：側面拍的深蹲 98 下全部數對，大腿的角度一半差在 3.1° 以內；弓箭步比較弱，88 下數到 67 下，找到原因改了以後 82 下（[docs/rehab24.md](docs/rehab24.md)）。

怎麼算的、哪裡還不夠好，寫在[研究成果](https://ttweew.github.io/claude-workspace/results.html)頁和 [docs/public-data.md](docs/public-data.md)。這是看動作，不是醫療診斷。

## 怎麼試

1. 用手機打開[網站](https://ttweew.github.io/claude-workspace/)。要 iOS 15 以上，或新版的 Chrome。在 LINE、Instagram 裡面打開的話用不了鏡頭，請改用 Safari 或 Chrome 打開。
2. 按「深蹲」，再按「開始深蹲」。
3. 手機立直放在 2～3 公尺外的椅子上（大約膝蓋的高度），人側面對著鏡頭。聽到「站好了」就開始做，做完按「結束」。

## 怎麼做的

純 HTML、CSS、JavaScript，不用安裝套件，也不用打包。鏡頭的每一格畫面在使用者的手機上處理：AI 找出身上 33 個點 → 算關節角度 → 數次數、抓錯誤 → 畫面和語音提醒。推到 `main` 就自動發布；每次修改都先跑自動測試，瀏覽器測試在 Chrome 和 iPhone 用的 Safari 核心各跑一遍。

| 想知道 | 看哪裡 |
|---|---|
| 程式怎麼組成、怎麼測試、想改什麼要改哪裡 | [docs/architecture.md](docs/architecture.md)（第一次看程式先讀這份） |
| 在自己的電腦上跑、測試用的網址、支援哪些手機、離線怎麼做 | [docs/developer-notes.md](docs/developer-notes.md) |
| 動作標準照哪些論文 | [docs/standards.md](docs/standards.md)、[docs/coach-notes.md](docs/coach-notes.md)（50 部教練影片） |
| 每一份公開資料怎麼考、結果 | [EC3D](docs/ec3d.md)、[ALEX-GYM-1](docs/alexgym.md)、[Mendeley](docs/mendeley.md)、[MM-Fit](docs/mmfit.md)、[Zenodo](docs/zenodo-squat.md)、[膝蓋內夾](docs/knees.md)、[角度準不準](docs/angle-accuracy.md)、[沒看過的考題](docs/rehab24.md)、[AI 評分](docs/score.md)、[自動認動作](docs/activity.md) |
| 和別人的做法比、每一步值多少、誤差多大 | [docs/baseline.md](docs/baseline.md) |
| 用真人資料訓練 AI、自己訓練 YOLO | [docs/real-mix.md](docs/real-mix.md)、[docs/yolo-training.md](docs/yolo-training.md) |
| 手機放哪裡、站多遠；練習卡教的做法數不數得到 | [docs/phone-placement.md](docs/phone-placement.md)、[docs/drills-check.md](docs/drills-check.md) |
| 錄製檔的格式、驗證實驗 | [docs/data-format.md](docs/data-format.md) |
| 雲端同步怎麼設定 | [docs/firebase-setup.md](docs/firebase-setup.md) |
| 做了什麼、接下來要做什麼 | [docs/devlog.md](docs/devlog.md)（每天一段）、[docs/roadmap.md](docs/roadmap.md) |
| 期末報告的素材、向別的產品學什麼 | [docs/final-report.md](docs/final-report.md)、[docs/benchmark.md](docs/benchmark.md) |

## 授權

| 部分 | 授權 | 放在哪 |
|---|---|---|
| MediaPipe Tasks Vision、骨架模型（Google） | Apache-2.0 | 從 jsDelivr／unpkg、Google 的網址下載，不放在這裡 |
| LiteRT.js（Google） | Apache-2.0 | `vendor/litertjs/`（改過一行，見那裡的 README.md）；AI 引擎從 jsDelivr／unpkg 下載 |
| YOLO26 姿勢模型（Ultralytics） | **AGPL-3.0** | `models/yolo/`（全文、來源、轉檔方法見那裡的 README.md） |
| 這個專案自己的程式 | **AGPL-3.0**（11/22 組員決定） | 根目錄的 [LICENSE](LICENSE) |

整個專案從 11/22 起用 **GNU AGPL-3.0**（全文：[LICENSE](LICENSE)）：用了 YOLO（Ultralytics 的說法是用了 YOLO 的整個專案都要用 AGPL-3.0 開放原始碼），組員決定整個專案一起標成 AGPL-3.0。可以自由使用、修改、再發布；用它提供網路服務（像這個網站）時，要讓使用的人拿得到原始碼：這個網站的原始碼全部公開在這個 GitHub 專案，首頁、使用說明、研究成果的頁尾都有「原始碼」連結。上表的套件和模型維持自己的授權（Apache-2.0 可以和 AGPL-3.0 一起用）。
