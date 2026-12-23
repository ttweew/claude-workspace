# 期末報告素材（整理到 12/24）

書面報告可以直接複製這裡的段落和表格。

- 每一個數字都能在網站的[研究成果頁](https://ttweew.github.io/claude-workspace/results.html)找到，圖也可以從那一頁截。
- 數字更新時先改研究成果頁，再改這裡（`tests/results.test.mjs` 會核對兩邊一樣）。
- 〔　〕是要你們自己補的。

## 一、摘要

一般人在家運動，旁邊沒有教練，不知道姿勢對不對。本專題做了一個網站，用手機或筆電的一支鏡頭就能分析深蹲、伏地挺身、弓箭步和棒式：即時畫出骨架、自動計次、指出七種常見的錯誤，每一下給 0～100 分，做完告訴使用者下次先改哪一件事。影像只在使用者自己的裝置上處理，不會上傳。

我們用五份公開資料（91 位真人和 21 段健身錄影）檢查：側面拍時剛好數到一下的有 99.5%，連續做約 10 下、整組次數全對的有 97.9%；網站有在判的錯誤抓得到 73.7%，做對的動作有 90.2% 沒有被說錯。用真人資料重新訓練之後，AI 判斷每一下是做對還是哪一種錯，猜對的比例伏地挺身 96%、弓箭步 96%，比我們自己訂的規則高；深蹲 76%，和規則一樣。

〔組員實測的結果、老師的意見〕

## 二、五個研究目標做到什麼

| 目標 | 做到什麼 | 量到的數字 | 還差什麼 |
|---|---|---|---|
| 1. 人體骨架辨識 | 手機、筆電即時畫出 33 個關節點；可以選 MediaPipe 或 YOLO；沒有網路也能用 | 四種裝置都有每秒 30 格；骨架落後身體 6.8 → 3.0 像素 | iPhone 的 Safari、錄 10 分鐘以上還沒試 |
| 2. 姿勢分析 | 關節角度、平衡與重心、動作流暢度、動作穩定度，四項都做了 | 側面拍時膝蓋角度最多差 4.1° | 平衡、穩定度只顯示數字，晃到多少算不穩還沒訂 |
| 3. AI 評分與建議 | 每一下判斷做對或哪一種錯、給 0～100 分、說明原因；做完給建議（固定句子或 Gemini）；不用選動作，AI 自己認 | 猜對的比例深蹲 76%、伏地挺身 96%、弓箭步 96%；64 組深蹲都會自己開始數 | 真的做錯的例子太少；棒式沒有真人資料 |
| 4. 疲勞分析 | 同一組的前段和後段比：變慢、變淺、錯誤變多就提醒 | 正常做的 6 組都判成「差不多」 | 門檻只用 2 位組員訂，要更多人做到累 |
| 5. 數據視覺化 | 成績單、每一下的圖、成長曲線、重播分析、實測報表、雲端同步 | 同一次運動，成績單、雲端、重播三個地方的數字一樣 | 老師看全班資料的頁面還沒做 |

## 三、文獻回顧：別人怎麼做、準不準

這一節的數字是別人的，不是我們量的。[ ] 裡的編號，出處在第八節。

### 市面上的產品

用一支鏡頭拍人、AI 抓骨架來看動作，在復健和健身已經有做得很大的產品：

| 產品 | 怎麼用 | 做到什麼程度 |
|---|---|---|
| Hinge Health（美國，復健） | 手機鏡頭抓身體 100 多個點，帶人在家做復健 [1] | 2025 年營收 5.88 億美元，會員約 78 萬人 [2] |
| Kaia Health（德國，復健） | 手機的前鏡頭即時看姿勢，用聲音和畫面糾正 [3] | 2026 年 1 月，同業 Sword Health 宣布用 2.85 億美元買下；在德國有健康保險給付 [4] |
| Kemtai（復健） | 用 App 或瀏覽器，打開手機、筆電的鏡頭就能用，不用戴感測器 [5] | 2022 年起放進遠距復健公司 RecoveryOne 的服務 [5] |
| Peloton IQ（美國，健身器材） | 器材上的鏡頭數次數、提醒姿勢、建議重量 [6] | 裝在它新款的腳踏車、跑步機和划船機上 [6] |
| Nex Playground（美國，體感遊戲機） | 鏡頭看身體的動作，不用拿搖桿 [7] | 公司 2026 年 3 月說，累計快要賣到 100 萬台 [7]。它 2018 年的第一個產品是用 AI 練投籃的 App HomeCourt，2019 年 NBA 投資 [8] |
| Uniigym（台灣，健身） | 手機鏡頭抓 20 個骨骼點，和老師的動作比對 [9] | 2021 年 11 月和中華電信一起推出 App [9]；現在的狀況查不到 |

也有做不下去的：Peloton 2022 年推出的鏡頭產品 Guide，2025 年 7 月底停賣 [10]。

### 真的用在專業場合

| 場合 | 怎麼用 |
|---|---|
| 體操世界錦標賽 | 富士通和國際體操總會的系統，從鏡頭畫面抓骨架、認出動作，輔助裁判；2023 年 10 個項目都正式使用 [11] |
| 2026 年世界盃足球賽 | 每座球場 16 台鏡頭，每秒約 50 次抓每位球員身上 29 個點，幫裁判判越位 [12] |
| 美國職棒 | 用兩支 iPhone 或 iPad 拍出 3D 動作，2023 年拿來評估選秀的球員 [13] |
| 中國哈爾濱的中考體育 | 2026 年開始實施的新規則，11 個統一測試項目第一次用 AI；引體向上下巴沒有過槓，那一下不算 [14] |

體操和足球的系統都是**幫**裁判判斷，不是取代裁判。

### 準不準：四篇研究

| 研究 | 怎麼做 | 結果 |
|---|---|---|
| Luna 等人，2021 [15] | 30 位成人做深蹲，拿 Kaia 的 App（2019 年 12 月版）和三位十年以上經驗的專家比 | App 和多數專家看法一樣的有 56.5%。專家說「蹲太淺」68 次，App 只說 12 次。三位專家看法全部一樣的，也只有 49% |
| Biebl 等人，2021 [3] | 24 位膝蓋或髖關節退化的病人，做 6 種復健動作 | App 和物理治療師一致 82.8%，兩位治療師彼此一致 83.3%。作者裡有 3 位是 Kaia 的員工 |
| Oliosi 等人，2026 [16] | 44 位大學生做深蹲或伏地挺身，手機放地上 12 種位置（正面、斜 45°、側面，離 0.9～3.6 公尺） | 次數剛好數對的影片，深蹲 61.5%、伏地挺身 61.1%。深蹲斜 45°、離 2 公尺最好（95.5%），側面最差（0～36%） |
| Hando 等人，2021 [17] | 美國空軍 1,570 位受訓學員，用 8 台鏡頭的系統檢查 | 系統給的受傷風險分數，幾乎猜不到誰會受傷（AUC 0.53，0.5 等於亂猜） |

從這四篇看到三件事：

- **判斷姿勢對不對，連專家都會不一樣。** 同一家的 App，一篇說和治療師差不多，另一篇說深蹲只有一半多一點判對；三位專家看同一下，也只有一半的時候看法完全一樣。
- **手機怎麼擺，差很多。** 同一套系統只換手機的位置，剛好數對的比例從 0% 到 95.5%。
- **量得到動作，不代表猜得到受傷。** 所以本專題只說姿勢，不說會不會受傷，也不做醫療診斷。

### 和本專題的關係

- 上面的產品，有的要買器材 [6][7]，有的靠健康保險給付 [4]；世界盃一座球場要 16 台鏡頭 [12]。本專題是免費的網頁，一支手機或一台筆電就能用，影像不會上傳。
- 判斷姿勢的標準都寫出來：每個動作照哪個專業標準、差多少算錯（第四節）。用什麼資料考、怎麼算也都公開，別人可以自己重算（第八節）。
- 手機的角度、高度、距離都換著試過。面對手機時量不準角度，就不判斷蹲多深，只數次數、看膝蓋有沒有往內夾。數得準不準在第五節的表 1；我們的影片、人、站的位置都和 [16] 不同，不能直接比誰高。
- 還比不上的：沒有在病人或選手身上試過，也沒有像 [15] 那樣，請幾位教練看同一批影片再和網站比。所以不能當成醫療或復健的工具。

## 四、系統怎麼運作

1. **鏡頭 → 骨架**：每一格畫面交給 AI 模型，找出 33 個關節點（MediaPipe；選 YOLO 是 17 個）。
2. **去掉抖動**：平滑、往前預測一點點，再把不像真人的「鬼骨架」藏起來。
3. **骨架 → 角度**：用三個點算關節彎幾度；先判斷是從側面、斜側面還是正面拍的，正面看不準角度就不用。
4. **計次**：側面看膝蓋或手肘彎下去再伸直；面對手機時改看屁股（伏地挺身看肩膀）往下多少再回來。
5. **抓錯誤**：七種（深蹲：上身前傾、腳跟離地，正對手機時看膝蓋往內夾；弓箭步：上身前傾、膝蓋超過腳尖；伏地挺身和棒式：腰塌、屁股太高），每一種有一條規則和門檻。
6. **AI 評分**：Random Forest 看這一下的角度、秒數、晃動和每種錯誤量到的數字，判斷做對還是哪一種錯。分數是三樣相乘：AI 有多確定做對 × 和示範動作有多像 × 夠不夠深。
7. **建議**：做完時挑出最該先改的一件事，用一句話告訴使用者。

### 動作標準：照專業的來

| 動作 | 專業的標準 | 網站怎麼判斷到位 |
|---|---|---|
| 深蹲 | 大腿和地面平行，屁股和膝蓋一樣高或更低（NSCA 期刊，Myer 等人，2014） | 大腿離水平 5° 以內 |
| 伏地挺身 | 手肘彎到 90°，身體一直線（Jansson 等人，2022；FITNESSGRAM） | 手肘 95° 以下 |
| 弓箭步 | 膝蓋彎到約 90°，上半身挺直（López-de-Celis 等人，2023） | 兩腳的膝蓋都 100° 以下 |
| 棒式 | 頭到腳跟一直線（美國陸軍體能測驗；Gál-Pottyondy 等人，2023） | 屁股塌下去約 9 公分、翹起來約 12 公分以內 |

網站多容許的那一點，是 AI 從影片量角度本來就有的誤差。每個標準的原文、怎麼換算，在 [standards.md](standards.md)；最下面的 10 個出處可以直接貼進參考文獻。

## 五、實驗結果

### 表 1：次數數得準不準

| 動作 | 怎麼拍 | 剛好數對 |
|---|---|---|
| 深蹲 | 側面 | 139／141 段 |
| 深蹲 | 面對手機 | 64／64 組 |
| 深蹲 | 斜前方 | 224／226 段 |
| 弓箭步 | 側面 | 126／127 段 |
| 弓箭步 | 各種角度 | 59／62 組 |
| 棒式 | 側面 | 103／103 段 |
| 伏地挺身 | 側面 | 39／40 組 |
| 伏地挺身 | 斜側面 | 6／6 組 |
| 伏地挺身 | 面對手機 | 19／19 組 |

### 表 2：AI 用真人訓練之後（只考沒看過的人）

| 猜對的比例 | 只看過火柴人 | 加上真人 | 自己訂的規則 |
|---|---|---|---|
| 深蹲 | 69% | 76% | 76% |
| 伏地挺身 | 92% | 96% | 92% |
| 弓箭步 | 92% | 96% | 89% |

### 表 3：用真人資料找到問題，改之前和改之後

| 項目 | 資料 | 以前 | 現在 |
|---|---|---|---|
| 面對手機做深蹲，整組全對 | MM-Fit 64 組 | 0 組 | 64 組 |
| 面對手機做深蹲，故意膝蓋內夾的抓得到 | EC3D 23 下 | 不判斷 | 22 下 |
| 弓箭步，整組全對 | MM-Fit 62 組 | 14 組 | 59 組 |
| 伏地挺身，整組全對 | MM-Fit 65 組 | 12 組 | 64 組 |
| 不用選動作，深蹲自己開始數 | MM-Fit 64 組 | 0 組 | 64 組 |
| 做對的深蹲，AI 評分的中位數 | EC3D 41 下 | 66 分 | 97 分 |
| 做對的弓箭步，AI 評分的中位數 | EC3D 46 下 | 53 分 | 93 分 |
| 雙人對戰，人還在走就開始比 | 模擬的兩個人 144 種走法 | 39 種 | 0 種 |
| 雙人對戰，每個人的次數剛好 | MM-Fit 兩段影片拼在一起，44 人次 | 沒考過 | 43 人次 |
| 影子跟練，還沒開始做影子就自己先動 | 模擬的人 288 種走法 | 54 種 | 0 種 |
| 影子跟練，照真人的動作幅度去跟，中位數 | MM-Fit、Mendeley 3,502 下 | 69～83 分 | 91～100 分 |
| 伏地挺身的 3D 上下移動，正面和側面兩支手機差幾公分 | Mendeley 23 人 | 17.2 公分 | 3.7 公分 |
| 智慧課表換到弓箭步就馬上做，數到幾下 | MM-Fit 62 組、624 下 | 503 下 | 624 下 |

### 表 4：組員實測（10/20，2 位）

| 項目 | 結果 |
|---|---|
| 知道正確次數的組，次數全對 | 15／15 |
| 故意做錯，抓得到 | 49／50 |
| 做對的，被說做錯 | 7／50 |
| 精確率、召回率、準確率、F1 | 87.5%、98%、92%、92.5% |

〔12 月之後的組員實測〕

## 六、討論：做的時候發現什麼

- **電腦畫的動作考 100 分，不代表真人也行。** AI 自動辨識動作用火柴人考是滿分，拿真人的錄影考，深蹲 64 組一組都不會自己開始數。之後每次改都用真人的資料重算。
- **公開資料也有看不到的地方。** 影片裡的人都是站好才開始錄。真的使用時是在手機旁邊按開始，再走到 3 公尺外。寫了一個模擬的人把整個流程走一遍，才找到側身站遠就整場沒有骨架的問題。
- **別人的資料也要先檢查，才能相信算出來的數字。** ALEX-GYM-1 附的骨架是作者自己算的，用它考，以為網站常常冤枉人說「腳跟離地」；用網站自己的 AI 從影格重算，誤報只有 6%。Mendeley 的 294 段影片裡，有 9 對其實是同一個檔案，有的還同時標成做對和做錯，比對檔案才找出來，拿掉以後全部重算。
- **量法要對得上標準。** 專業的標準說深蹲要蹲到大腿和地面平行，網站一開始看的卻是膝蓋彎到 90°。膝蓋 90° 時大腿通常還差 20° 左右，太淺的 270 下裡有 222 下也算到位。改成直接量大腿以後剩 40 下，夠深的 126 下還有 122 下算到位。
- **換一份資料就會露出新的問題。** 門檻用一份資料訂好，再拿沒用過的資料考，才知道是不是只在那一份準。
- **多找幾個人，比同一個人多做幾下有用。** 訓練時看過 1 位猜對 82%、2 位 84%、3 位 87%；同一群人每種做超過 4 下就不再變準。
- **看不準就不要說。** 面對手機時量不準角度，網站不顯示角度、不判斷深度，也不給分數；深蹲只看膝蓋有沒有往內夾，斜著站、看不準膝蓋時連這個也不說。YOLO 沒有腳跟的點，就不判斷腳跟離地。

## 七、限制和未來工作

- **還沒有在很多支真的手機上試。** 12 月改的東西是用公開影片、模擬的人和電腦的瀏覽器測的。
- **真的做錯的例子太少。** AI 看過的錯誤，大多是把做對的動作改出來的，不是真的有人做錯。組員每一種錯故意做 5 下最能補上。
- **深度要看手機放得平不平。** 專業的標準是大腿和地面平行，所以手機歪幾度，大腿就差幾度；膝蓋的夾角不受影響，但是分不出夠深和太淺。之後可以讀手機的陀螺儀來扣掉。
- **面對手機、斜著拍時不判斷深度。** 畫面上的大腿會變短，看起來比較淺。
- **膝蓋內夾還沒有用手機拍的例子考過。** EC3D 是好幾台相機算的骨架，比手機準；沒有內夾、被說內夾的比例，是看過這些資料以後才調好的。只看深蹲，而且要正對手機。
- **腳跟只抬一點點時會漏掉。** 教練說腳掌沒貼地的 56 下，網站抓到 38 下，漏掉的大多只抬 2～3 公分。
- **棒式**：EC3D 說做對的，屁股比一直線高約 13 公分，照專業的標準是太高，所以網站說它們做錯；面對手機時只計時，看不出腰有沒有塌；沒有真人資料可以訓練 AI。
- **蹲得很淺，面對手機時數不到**；彎腰、蹲下去撿東西會多算一下。
- **手撐在椅子或桌子上的伏地挺身**，面對手機時不數，側面拍可以。
- 未來：自己訓練 YOLO，加上腳跟、腳尖；更多動作；老師看全班的資料。

## 八、資料來源

| 資料 | 出處 | 授權、怎麼用 |
|---|---|---|
| EC3D | Zhao 等人，ACCV 2022 | 作者沒寫授權：只用來檢查，沒有拿來訓練 |
| MM-Fit | Strömbäck 等人，IMWUT 2020 | CC BY 4.0，檢查和訓練 |
| Zenodo 深蹲 | Dai Zhiqiang，2026 | CC BY 4.0，檢查 |
| ALEX-GYM-1 | Hassan 等人，ICINCO 2025 | 作者沒寫授權：只用來檢查，沒有拿來訓練 |
| Mendeley 健身影片 | Sai Prashanth 等人，2026 | CC BY 4.0，檢查和訓練 |

- 骨架模型：Google MediaPipe Pose Landmarker、Ultralytics YOLO。
- 教練怎麼說：四個動作各 10 部以上的教練影片，整理在 [coach-notes.md](coach-notes.md)。
- 網站的程式：<https://github.com/ttweew/claude-workspace>（AGPL-3.0）。
- 每個數字怎麼算、怎麼重算：[public-data.md](public-data.md)。

### 文獻回顧的出處

1. Hinge Health. *TrueMotion: turning a phone camera into a 3D motion lab*。[網頁](https://www.hingehealth.com/resources/articles/truemotion-turning-a-phone-camera-into-a-3d-motion-lab/)
2. Hinge Health. *Fourth quarter and full year 2025 financial results*（交給美國證券交易委員會的財報）。2026 年 2 月 10 日。[網頁](https://www.sec.gov/Archives/edgar/data/1673743/000162828026006826/hnge-2026210xex991.htm)
3. Biebl JT, Rykala M, Strobel M, et al. App-based feedback for rehabilitation exercise correction in patients with knee or hip osteoarthritis: Prospective cohort study. *Journal of Medical Internet Research*. 2021;23(7):e26658. doi:10.2196/26658。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC8317029)
4. Fierce Healthcare. *Sword Health buys Kaia Health in $285M deal to expand its footprint in US, Germany*。2026 年 1 月。[網頁](https://www.fiercehealthcare.com/ai-and-machine-learning/sword-health-buys-kaia-health-285m-deal-expand-its-footprint-us-germany)
5. RecoveryOne. *No need to wear a sensor with RecoveryOne's new Motion Trainer*。PR Newswire，2022 年 3 月 1 日。[網頁](https://www.prnewswire.com/news-releases/no-need-to-wear-a-sensor-with-recoveryones-new-motion-trainer-301491759.html)；和 Kemtai 合作的公告，2022 年 4 月 19 日。[網頁](https://www.prnewswire.com/news-releases/kemtai-partners-with-recoveryone-to-offer-sensor-free-virtual-physical-therapy-solution-301527084.html)
6. Peloton. *Peloton IQ*。[網頁](https://www.onepeloton.com/peloton-iq)（2026 年 12 月 24 日看的）
7. Nex. *Nex Playground set to exceed one million lifetime units sold this month*。2026 年 3 月。[網頁](https://www.nexplayground.com/blog/nex-playground-set-to-exceed-one-million-lifetime-units-sold-this-month-unveils-expanding-spring-lineup-at-gdc)
8. TechCrunch. *NEX raises $25M, launches Active Arcade to get people moving*。2021 年 9 月 21 日。[網頁](https://techcrunch.com/2021/09/21/nex-a-motion-based-entertainment-company-announces-25b-series-b-round-and-its-motion-game-app-active-arcade-launch/)
9. 中華電信.〈中華電信 5G 應用再升級「AR動滋動 x Uniigym」App 全新上線〉。2021 年 11 月 9 日。[網頁](https://www.cht.com.tw/zh-tw/home/cht/messages/2021/1109-1520)
10. Pelo Buddy. *Peloton Guide sale ending*。2025 年。[網頁](https://www.pelobuddy.com/guide-sale-ending/)
11. Fujitsu、國際體操總會. *Judging Support System* 用在 2023 年世界錦標賽全部 10 個項目。2023 年 10 月 5 日。[網頁](https://info.archives.global.fujitsu/global/about/resources/news/press-releases/2023/1005-02.html)
12. FIFA. *Semi-automated offside technology*。[網頁](https://inside.fifa.com/innovation/innovating-the-game/semi-automated-offside-technology)；2026 年世界盃的說明。[網頁](https://inside.fifa.com/innovation/news/offside-decisions-referee-body-cams-innovation-world-cup-2026)
13. TechCrunch. *Major League Baseball embraces 3D motion tracking to scout players*。2023 年 6 月 29 日。[網頁](https://techcrunch.com/2023/06/29/major-league-baseball-embraces-3d-motion-tracking-to-scout-players/)
14. 澎湃新聞.〈2026 年正式實施：哈市中考體育改革細則出爐，11 項統一測試項目規則詳解〉。2025 年 3 月。[網頁](https://m.thepaper.cn/newsDetail_forward_30427503)
15. Luna A, Casertano L, Timmerberg J, et al. Artificial intelligence application versus physical therapist for squat evaluation: A randomized controlled trial. *Scientific Reports*. 2021;11:18109. doi:10.1038/s41598-021-97343-y。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC8437936)
16. Oliosi E, Ferreira S, Giordano AP, et al. Evaluation of smartphone camera positioning on artificial intelligence pose estimation accuracy for exercise detection: Observational study. *JMIR mHealth and uHealth*. 2026;14:e82412. doi:10.2196/82412。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC12978916)
17. Hando BR, Scott WC, Bryant JF, et al. Association between markerless motion capture screenings and musculoskeletal injury risk for military trainees: A large cohort and reliability study. *Orthopaedic Journal of Sports Medicine*. 2021;9(10):23259671211041656. doi:10.1177/23259671211041656。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC8558809)

3、15、16、17 是免費公開的論文，12/24 下載全文、核對過上面的數字，書目也用 OpenAlex 對過。網頁 12/24 打開原文核對過，只有 **4、7、10** 這三個打不開（網站擋自動讀取），看的是搜尋結果的摘要：**貼進書面報告前，自己點開核對一次**。產品的營收、會員數、銷售量是公司自己說的。

## 九、你們要自己補的

- 〔組員、學校、指導老師〕、〔研究動機〕
- 〔文獻回顧〕：第三節先整理好了，第八節的 4、7、10 自己點開核對。骨架模型本身的論文還沒放，可以補 MediaPipe 用的 BlazePose（Bazarevsky 等人，2020，[arXiv:2006.10204](https://arxiv.org/abs/2006.10204)）
- 〔分工〕：書面報告要寫清楚哪些是組員做的、哪些是用 AI 工具（Claude）協助做的。學校如果有規定，照學校的格式寫。
- 〔12 月之後的實測〕：使用說明最上面的「先自己試 5 分鐘」、實測任務卡
- 〔老師的意見〕：深蹲從膝蓋 90° 換成大腿平行，先給老師看[動作標準](standards.md)的出處
