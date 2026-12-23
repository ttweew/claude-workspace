# 動作標準：照專業的來

12/23 組員決定：深蹲要蹲多深、棒式屁股多高，照學術界、體育界的標準，不用我們自己訂。
這份寫每個標準的出處（論文、測驗規定的原文），還有怎麼換成網站量得到的數字。研究成果頁的「動作標準」是這份的摘要（`tests/results.test.mjs` 會核對）。

## 總表

| 動作 | 專業的標準 | 網站怎麼判斷 | 以前 |
|---|---|---|---|
| 深蹲 | 大腿和地面平行，屁股和膝蓋一樣高或更低 | 大腿離水平 5° 以內「到位」、30° 以內「再低一點」、超過「太淺」 | 膝蓋 90° 以下到位（老師 10/12 定的） |
| 伏地挺身 | 手肘彎到 90°、上臂和地面平行；腳、屁股、肩膀一直線 | 手肘 95° 以下到位；腰塌、屁股太高會提醒 | 一樣 |
| 弓箭步 | 後腳膝蓋快碰到地，膝蓋彎到約 90°，上半身挺直 | 兩腳的膝蓋都 100° 以下到位；上半身前傾超過 30° 會提醒 | 一樣 |
| 棒式 | 頭、背、屁股、腿到腳跟一直線 | 屁股離「肩膀到腳踝的直線」：往下 7%（約 9 公分）、往上 9%（約 12 公分）以上才說做錯 | 一樣 |

只有深蹲改了量法。另外三個動作原本就和專業的標準一致，只是現在寫得出根據。

## 深蹲：大腿和地面平行

**出處**

- 美國肌力與體能協會（NSCA）的期刊，教練評分用的深蹲標準 [1]：
  > descend until the top of the thigh is at least parallel with ground and the hip joint is at least level with or slightly below the knee joint
- 深蹲的回顧文章 [2]：把深度分成四種，「平行」就是大腿和地面平行，這時膝蓋的夾角約 60～70°；膝蓋 80～100° 叫「半蹲」（half squat）。
- 物理治療的回顧文章 [3]：膝蓋彎 90° 以內（夾角 90° 以上）是「淺」，「大腿和地面平行」是「中等」。
- 量膝蓋受力的研究 [4]：膝蓋夾角 90° 那一種，他們直接叫「平行以上」（above parallel），還沒到平行。
- 健力比賽（國際健力總會 IPF）更嚴：大腿上緣在髖部的地方要比膝蓋頂端低，沒有就算失敗。我們是一般人運動，不用比賽的標準。

**為什麼不能只看膝蓋**

膝蓋的夾角 ＝ 大腿倒多少 ＋ 小腿往前傾多少。每個人小腿傾的程度不一樣，同樣是膝蓋 80～90°，一半的人大腿還差 13～23° 才平行。真人側面拍的資料：

| 膝蓋最低 | 大腿離水平（中位數） |
|---|---|
| 60～70° | 差 2°（平行） |
| 70～80° | 差 11° |
| 80～90° | 差 18° |
| 90～100° | 差 25° |
| 100～110° | 差 32° |

（四份公開資料、側面拍的 933 下，MediaPipe。平行時膝蓋 60～70°，和回顧文章 [2] 寫的一樣。）

所以網站改成直接量大腿：髖部到膝蓋的那條線，離水平幾度（`js/analysis/squat.js` 的 `thighLevel`）。

**5°、30° 怎麼來的**

- 5°：AI 量大腿的誤差。同一段影片用 MediaPipe 和 YOLO 各量一次，差的中位數 1°、一半的下數差在 4° 以內。再嚴一點，真的蹲到平行的人會被說沒到。
- 30°：真人的膝蓋彎到 100° 時，大腿大約差 30°。100° 是論文裡「半蹲」（80～100°）最淺的那一邊 [2]，比這還淺就說「太淺」。
- 標了深度的三份真人資料，夠深的 126 下有 122 下算到位（97%），太淺的 270 下只有 40 下（15%）；用膝蓋 90° 時是 125 下和 222 下（82%）。每一份的數字在 [public-data.md](public-data.md)「深蹲蹲多深」。

**要注意的**

- 手機要放側面。斜著拍時，畫面上的大腿會變短，沒蹲到平行的看起來會更斜、量成更淺；已經平行的還是平的，所以不會把太淺的說成到位。面對手機數次數、看膝蓋有沒有往內夾（[knees.md](knees.md)），不判斷深度。
- **手機要放平**：看的是大腿和地面，手機歪幾度，大腿就差幾度（膝蓋的夾角不會，老師 10/12 選夾角就是這個原因）。站直時髖部到腳踝的線歪超過 12°，網站會當成手機歪了、自動扣掉；12° 以內分不出是手機歪還是人站得前傾，不扣。手機底邊放在桌上、地上就是平的。
- 手機往上仰、往下斜沒關係：模擬斜 20°，大腿只差 1°（膝蓋的夾角會差到 5°）。放在地上到腰的高度，正側面拍差 2° 以內；放到櫃子那麼高（1.5 公尺）會差 2～4°，看起來比較深（[phone-placement.md](phone-placement.md)）。
- 老師 10/12 選的是膝蓋 90°，當時也知道大腿平行約 60～70°。現在換掉，要跟老師說一聲，給他看這一頁的出處和下面三份資料的數字。
- **計次沒有變**：什麼時候算一下，還是看膝蓋（彎到 135° 以下、再站到 150° 以上）。
- 會看到比較多「再低一點」：Mendeley 裡標「做對」的深蹲，一半以上也沒蹲到平行（見下面「真人做得到嗎」）。

## 伏地挺身：手肘 90°、身體一直線

- 手機 App 的體能測驗研究 [5]：
  > lowering the body until the elbows bent 90-degrees and the upper arms were parallel to the floor, while keeping the correct posture (i.e., straight line from the toes to hips and to the shoulders)
- 美國學生的體適能測驗 FITNESSGRAM [6]：手肘要彎到 90° 再完全伸直；彎不到 90° 或沒伸直，測驗就停。
- 網站的 95° 是 90° 加上 5° 的量測誤差，沒有改。

## 弓箭步：膝蓋彎到約 90°、上半身挺直

- 弓箭步的肌電研究 [7]：
  > lowering the rear knee until it almost touches the ground, reaching a hip and knee flexion close to 90°
  - 同一篇也要求上半身保持直立（keep the trunk upright）。
- 網站看「彎得比較少的那一腳」，100° 以下算到位：兩腳都要彎到差不多 90°。沒有改。

## 棒式：頭到腳跟一直線

- 美國陸軍體能測驗的棒式 [8]：頭、肩、背、屁股、腿到腳跟要在一直線上；姿勢跑掉會先提醒一次，第二次就停。
- 棒式疲勞的研究 [9]：後頸、上背、薦椎、膝、踝排成一直線；**屁股往上或往下 5 公分，測驗就停**。
- 棒式的常模研究 [10]：膝蓋、髖部伸直，脊椎維持中立；提醒兩次還做不到就停。

**網站為什麼比 5 公分寬**

- 肩膀到腳踝約 130 公分，網站的門檻：往下 7% 是約 9 公分、往上 9% 是約 12 公分。
- AI 量屁股的位置本來就會飄：真人伏地挺身撐直的時候（標「做對」的影片），量出來在直線上下約 4 公分；每個人屁股的厚度也不一樣。5 公分的規定加上這些誤差，就是 9～12 公分。
- 再嚴的話，身體已經直的人會被說做錯。所以標準是「一直線」，網站等到明顯不直才開口。
- 公開資料 EC3D 標「做對」的棒式，屁股比直線高約 13 公分。照專業的標準那是屁股太高，所以網站說它們做錯（33 次裡 25 次），我們不跟著放寬。

## 一下要做多快：快慢不算做錯

- 美國運動醫學會（ACSM）2026 年把 137 篇回顧整理在一起：一下做 0.5 秒還是 8 秒，長肌肉的效果沒有差；肌肉出力多久，對其他結果也沒有一致的影響 [11]。
- 另一篇專門看速度的回顧說，下去慢一點、上來快一點「可能」最好，但是結果還不一致 [12]。
- 所以網站寫出每一下**下去、停、上來**各幾秒，不拿快慢當錯誤、不扣分。只有快到像掉下去才提醒：深蹲、弓箭步下去不到 0.35 秒，伏地挺身不到 0.25 秒（從站直自由落到深蹲的底部要 0.29 秒），那時候控制不住姿勢。
- 真人聽得到幾次：標「做對」的深蹲 515 下裡 14 下、伏地挺身 527 下裡 11 下（Mendeley）；整組會被教練建議提到的，Mendeley、MM-Fit 合起來 356 組裡 8 組。

## 做幾組、休息多久、累不累

- **做兩組以上**：兩組比一組有效，所以建議每個動作至少 2 組；再多可能更有效，但是效果一組比一組少 [11]。智慧課表可以選做 1～3 輪。
- **不用做到沒力**：做到完全沒力氣，力量、肌肉都不會多長，姿勢還容易跑掉；留 2～3 下的力氣就夠 [11]。所以做完問「還能再做幾下」：剩 0～1 下，下一組少做、下次不加；剩 4 下以上才多加。
- **自己猜得準嗎**：不管練多久，猜「還能再做幾下」平均只少猜約 1 下 [13][14]。所以問「0～1、2～3、4 以上」三個範圍，不問精確的數字。
- **休息**：不到 1 分鐘還是超過 1 分鐘，對力量沒有差 [11]；長肌肉短的、長的也都可以 [15]。網站照累不累排 1 分、1 分半、2 分，課表每輪中間 1 分（手腳輪流練，已經有休息到）；都可以跳過。
- **一週幾天**：想變壯，每週至少 2 天 [11]。每週目標預設 2 天，看最近 7 天，不算「連續幾天」。
- 我們自己訂的：多兩成、少兩成、休息幾分鐘這些整數沒有研究直接這樣做；上面的研究多半是舉重，不是徒手動作。

## 真人做得到嗎

照同一把尺重算公開資料裡標「做對」的深蹲：

| 資料 | 標「做對」的 | 到位 |
|---|---|---|
| EC3D（實驗室，4 位） | 41 下 | 41 下 |
| Zenodo（側面、斜側面的 3 位） | 34 下 | 34 下 |
| Mendeley（一般人，側面） | 236 下 | 92 下 |

Mendeley 的「做對」沒有要求蹲多深，中間的那一下差 10°；134 下是「再低一點」、10 下「太淺」。網站會說還差幾度，不算做錯，AI 評分扣一點分。以前用膝蓋 90° 時，這 236 下有 208 下算到位。

## 出處

1. Myer GD, Kushner AM, Brent JL, et al. The back squat: A proposed assessment of functional deficits and technical factors that limit performance. *Strength and Conditioning Journal*. 2014;36(6):4–27. doi:10.1519/SSC.0000000000000103。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC4262933)
2. Rojas-Jaramillo A, Cuervo-Arango DA, Quintero JD, et al. Impact of the deep squat on articular knee joint structures, friend or enemy? A scoping review. *Frontiers in Sports and Active Living*. 2024;6:1477796. doi:10.3389/fspor.2024.1477796。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC11618833)
3. Straub RK, Powers CM. A biomechanical review of the squat exercise: Implications for clinical practice. *International Journal of Sports Physical Therapy*. 2024;19(4):490–501. doi:10.26603/001c.94600。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC10987311)
4. Cotter JA, Chaudhari AM, Jamison ST, Devor ST. Knee joint kinetics in relation to commonly prescribed squat loads and depths. *Journal of Strength and Conditioning Research*. 2013;27(7):1765–1774. doi:10.1519/JSC.0b013e3182773319。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC4064719)
5. Jansson AK, Lubans DR, Duncan MJ, et al. Validity of muscular fitness self-assessments in the ecofit smartphone application: A correlation study. *PLoS One*. 2022;17(12):e0278374. doi:10.1371/journal.pone.0278374。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC9714846)
6. Burns RD, Brusseau TA. Muscular strength and endurance and cardio-metabolic health in disadvantaged Hispanic children from the U.S. *Preventive Medicine Reports*. 2017;5:21–26. doi:10.1016/j.pmedr.2016.11.004。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC5118611)
7. López-de-Celis C, Labata-Lezaun N, Romaní-Sánchez S, et al. Effect of load distribution on trunk muscle activity with lunge exercises in amateur athletes: Cross-sectional study. *Healthcare*. 2023;11(6):916. doi:10.3390/healthcare11060916。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC10048665)
8. U.S. Army. Army Fitness Test: Plank。[測驗規定](https://www.goarmy.com/how-to-join/requirements/fitness/aft-plank)
9. Gál-Pottyondy A, Petró B, Takács M, et al. Compensatory muscle activation and spinal curve changes in response to fatigue among adolescent male athletes. *BMC Sports Science, Medicine and Rehabilitation*. 2023;15:57. doi:10.1186/s13102-023-00668-6。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC10103397)
10. Strand SL, Hjelm J, Shoepe TC, Fajardo MA. Norms for an isometric muscle endurance test. *Journal of Human Kinetics*. 2014;40:93–102. doi:10.2478/hukin-2014-0011。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC4096102)
11. Currier BS, D'Souza AC, Singh MAF, et al. American College of Sports Medicine position stand. Resistance training prescription for muscle function, hypertrophy, and physical performance in healthy adults: An overview of reviews. *Medicine and Science in Sports and Exercise*. 2026;58(4). doi:10.1249/MSS.0000000000003897。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823)
12. Wilk M, Zajac A, Tufano JJ. The influence of movement tempo during resistance training on muscular strength and hypertrophy responses: A review. *Sports Medicine*. 2021;51(8):1629–1650. doi:10.1007/s40279-021-01465-2。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC8310485)
13. Halperin I, Malleron T, Har-Nir I, et al. Accuracy in predicting repetitions to task failure in resistance exercise: A scoping review and exploratory meta-analysis. *Sports Medicine*. 2022;52(2):377–390. doi:10.1007/s40279-021-01559-x。
14. Refalo MC, Helms ER, Hamilton DL, Fyfe JJ. Influence of resistance training proximity-to-failure, determined by repetitions-in-reserve, on neuromuscular fatigue in resistance-trained males and females. *Sports Medicine - Open*. 2023;9:10. doi:10.1186/s40798-023-00554-y。[全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC9908800)
15. Grgic J, Lazinica B, Mikulic P, Krieger JW, Schoenfeld BJ. The effects of short versus long inter-set rest intervals in resistance training on measures of muscle hypertrophy: A systematic review. *European Journal of Sport Science*. 2017;17(8):983–993. doi:10.1080/17461391.2017.1340524。

1～7、9、10 是免費公開的論文，12/23 下載全文、核對過上面引用的句子；11、12、14 是 12/24 核對的。13 要付費，書目核對過，「平均少猜約 1 下」是從 14 引用它的句子看到的；15 看的是摘要。8 是官方網頁，從搜尋結果看到的摘要；IPF 的規則也是（[2026 年規則修正案](https://www.powerlifting.sport/fileadmin/ipf/data/rules/technical-rules/english/IPF_TECHNICAL_RULE_BOOK_CHANGES_PROPOSAL_v2_2026_v2-2.pdf)）。寫進期末報告前，自己再點開核對一次。
