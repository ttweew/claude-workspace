// 把算好的結果填進 docs/angle-accuracy.md：node write_doc.mjs <專案>；數字全部從 tools/coco.mjs 來，不手抄
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], D = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/coco';
const T = await import(pathToFileURL(join(W, 'tools/coco.mjs')).href), J = f => JSON.parse(readFileSync(join(D, f), 'utf8')), has = readdirSync(D);
const people = J('people.json'), bent = J('bent.json'), all = (start, k) => Object.assign({}, ...has.filter(f => f === start + k + '.json' || new RegExp('^' + start + k + '-\\d+\\.json$').test(f)).map(J));
const KEYS = ['lite', 'full', 'yolo-n', 'yolo-s'].filter(k => has.some(f => f.startsWith('seen-' + k))), R = Object.fromEntries(KEYS.map(k => [k, T.compareAll(people, all('seen-', k))]));
const B = Object.fromEntries(['lite', 'full'].filter(k => has.some(f => f.startsWith('bent-' + k))).map(k => [k, T.compareBentAll(bent, all('bent-', k))]));
const lines = T.reportLines(people, KEYS.map(k => ({ key: k, result: R[k] })), Object.keys(B).map(k => ({ key: k, result: B[k] })), bent);
const near = lines.join('\n'), deg = v => v.toFixed(1) + '°', noise = near.match(/中位數差 ([\d.]+)°、平均 ([\d.]+)°、九成在 ([\d.]+)° 以內/);
console.log(near); writeFileSync('/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/angle_exp/numbers.json', JSON.stringify({ R: Object.fromEntries(KEYS.map(k => [k, { ...R[k], rows: undefined }])), B: Object.fromEntries(Object.entries(B).map(([k, v]) => [k, { ...v, rows: undefined }])), noise: noise && noise.slice(1).map(Number) }, null, 1));
// ---- 文件 ----
const NAME = { lite: 'MediaPipe lite（預設）', full: 'MediaPipe full', 'yolo-n': 'YOLO26n', 'yolo-s': 'YOLO26s' }, L = R.lite.groups, b = B.lite, f = B.full, n = noise.slice(1).map(Number);
const bn = near.match(/同樣這些腿，一個人標的：膝蓋中位數差 ([\d.]+)°、平均 ([\d.]+)°；大腿中位數差 ([\d.]+)°、平均 ([\d.]+)°/).slice(1).map(Number), pct = v => Math.round(v * 100) + '%', sign = v => (v >= 0 ? '+' : '−') + deg(Math.abs(v));
const row = (t, s) => `| ${t} | ${s.n} | ${deg(s.median)} | ${deg(s.mean)} | ${deg(s.p90)} | ${pct(s.within10)} | ${sign(s.bias)} |`, HEADS = '| | 幾條腿 | 中位數 | 平均 | 九成在 | 10° 以內 | 固定偏 |\n|---|---|---|---|---|---|---|';
// 第一部分彎的那幾條，改成對到同一條腿再比
const seenLite = all('seen-', 'lite'), byId = new Map(people.map(p => [p.id, p])), bentRows = R.lite.rows.filter(r => r.ai !== null && r.joint === 'knee' && r.near && (r.view === 'side' || r.view === 'oblique') && r.truth < 120);
const matched = bentRows.map(r => [r, T.compareBent(byId.get(r.id), seenLite[r.id])]).filter(([, m]) => typeof m === 'object'), swapped = { changed: matched.filter(([r, m]) => m.side !== r.side).length, bias: T.summary(matched.map(([, m]) => m.knee)).bias };
if (matched.length !== bentRows.length) throw new Error('有幾條對不到');
const doc = `# 角度準不準：和人工標的關節比（12/26，#221）

**一句話**：拿一般人的照片，和人工一點一點標的關節比。網站算的膝蓋角度，一半差在 ${deg(L.all.median)} 以內；深蹲判斷用的「大腿離水平幾度」，拿 ${b.thigh.n} 個蹲著、坐著的人考，一半差在 ${deg(b.thigh.median)} 以內，沒有固定偏大或偏小。人工標的自己也差這麼多，所以這份資料只能說「和人標的差不多」，說不出更細的。

## 為什麼做

- 老師一定會問「你們的角度準不準」。11/12 用量角器對照過，擺好不動時幾乎一樣，但是沒有一筆一筆記下來；要拍的 10 張側面照，組員還沒拍。
- COCO 這份公開資料的照片，肩、髖、膝、踝都是人工標的。照一樣的方法算夾角，就能和網站比。

## 用什麼比

- **COCO**（Common Objects in Context）的人體關節點。標註的授權是 CC BY 4.0；照片是網路上一般人的照片，各有授權，只下載來算，不放進專案。
- 是生活照、運動照（打棒球、網球、滑雪、滑板），不是照網站的說明拍的，比真的用的時候難：衣服蓋住腿、動作糊掉、兩條腿交疊。
- 照片給網站自己的 AI 看：把人的框往外放大 25% 裁下來，做法和「照片量角器」那一頁一樣（同一張看 3 次，用最後一次）。角度用網站同一套程式算。
- MediaPipe 的[論文](https://arxiv.org/abs/2006.10204)寫它用 8 萬 5 千張人工標的照片訓練（其中 2 萬 5 千張是健身動作），沒有提到 COCO。YOLO26 是用 COCO 的 train2017 訓練的，標法也一樣，會比較佔便宜。

## 第一部分：一般的人

**怎麼算（跑之前寫好的）**：
- val2017 裡，同一側的肩、髖、膝、踝都標「看得到」、框高至少 200 像素、不是一群人：${people.length} 個人、${new Set(people.map(p => p.file)).size} 張照片。
- 不算的：AI 沒找到人（${R.lite.none} 個）、找到旁邊的人（肩、髖平均差超過框高的 15%，${R.lite.other} 個）、網站自己說看不清楚、不給角度的（${R.lite.unseen} 條腿）。真的用的時候，這些網站本來就不會用。
- 主要看膝蓋、每個人一條腿：網站挑的靠近鏡頭那一側，而且網站判斷是側面或斜側面（只有這時候網站才看角度）。

**結果**（差幾度＝網站算的－人工標的；預設的 MediaPipe lite）：

${HEADS}
${row('**膝蓋：靠近鏡頭那一側、側面或斜側面（主要）**', L.main)}
${row('　只看側面', L.side)}
${row('　膝蓋彎的（人工標的不到 120°）', L.bent)}
${row('　膝蓋直的（120° 以上）', L.straight)}
${row('膝蓋：所有方向、兩條腿', L.all)}
${row('　拿掉左右腳認反的（事後加的）', L.notSwapped)}
${row('髖：靠近鏡頭那一側、側面或斜側面', L.hip)}
${row('手肘：靠近鏡頭那一側、側面或斜側面', L.elbow)}

每個模型的膝蓋：

| 模型 | 主要：中位數／平均 | 所有方向：中位數／平均 | 沒找到人 |
|---|---|---|---|
${KEYS.map(k => `| ${NAME[k]} | ${deg(R[k].groups.main.median)}／${deg(R[k].groups.main.mean)}（${R[k].groups.main.n} 條） | ${deg(R[k].groups.all.median)}／${deg(R[k].groups.all.mean)}（${R[k].groups.all.n} 條） | ${R[k].none} 個 |`).join('\n')}

**人工標的自己差幾度**：COCO 官方量過不同的人標同一個關節會差多少（評分程式 [cocoeval.py](https://github.com/cocodataset/cocoapi/blob/master/PythonAPI/pycocotools/cocoeval.py) 的 \`kpt_oks_sigmas\`）。照那個誤差換算同樣這 ${L.main.n} 條腿，一個人標的膝蓋角度，中位數會差 ${deg(n[0])}、平均 ${deg(n[1])}。網站和人工標的差 ${deg(L.main.median)}、平均 ${deg(L.main.mean)}，沒有比較大。
  - 捷徑：換算時把誤差當成常態分布。真的標錯多半是平常很小、偶爾很大，所以中位數會算得偏大；平均比較可靠。

## 第二部分：蹲著的人

**為什麼加**：第一部分膝蓋彎的只有 ${L.bent.n} 條，網站算的偏大 ${deg(L.bent.bias)}。網站在意的正是彎的時候，${L.bent.n} 條看不出是真的偏大還是湊巧。

**怎麼算（看過第一部分才加的，但是挑人和算法在跑之前寫好）**：
- 換一批沒看過的照片（train2017），挑兩個膝蓋人工標的都是 50°～120° 的人：${bent.length} 個（真的蹲著的，也有坐著、騎車的）。YOLO26 用這批照片訓練過，不能考。
- 兩條腿交疊時，AI 說的左腳常常是人工標的右腳。所以和位置比較近的那一條比，不管左右。
- 不算的：AI 沒找到人 ${b.none}、找到旁邊的人 ${b.other}、網站判斷是正面 ${b.front}、網站說看不清楚 ${b.unseen}、對到的那條腿人也沒有全部看到 ${b.hidden}。

**結果**：

| | 幾個人 | 中位數 | 平均 | 九成在 | 10° 以內 | 固定偏 |
|---|---|---|---|---|---|---|
${row('lite：膝蓋', b.knee)}
${row('**lite：大腿離水平幾度（網站判斷深蹲看的）**', b.thigh)}
${row('full：膝蓋', f.knee)}
${row('full：大腿離水平幾度', f.thigh)}

- **沒有固定算大或算小**：膝蓋只偏 ${sign(b.knee.bias)}，大腿 ${sign(b.thigh.bias)}。第一部分那 ${L.bent.n} 條，有 ${swapped.changed} 條是 AI 和人標的不是同一條腿；對到同一條再比，偏差從 ${sign(L.bent.bias)} 剩 ${sign(swapped.bias)}。
- **看大腿比看膝蓋準**：大腿只要找對髖和膝兩個點，膝蓋的角度要找對三個點。12/24 深蹲從看膝蓋改成看大腿（[standards.md](standards.md)），這裡也支持。
- 照同樣的換算，一個人標的：膝蓋中位數會差 ${deg(bn[0])}、平均 ${deg(bn[1])}；大腿 ${deg(bn[2])}、平均 ${deg(bn[3])}。網站和人工標的差，和這個差不多大。
- full 比 lite 準一點。預設還是 lite：手機跑得快、每秒看的格子多，比單張照片準一點重要。

## 看照片找原因（事後看的）

- 差最多的：兩條腿交疊，AI 和人標的不是同一條；裙子、滑雪褲蓋住腿；揮棒、跑步糊掉。有幾張是人工標的比較怪。
- 差一般的（6°～8°）：AI 標的位置常常不輸人工標的，髖差幾個像素，角度就差這麼多。

## 能說什麼、不能說什麼

- 能說：一般人的照片裡，網站算的角度和人工標的差不多，沒有固定偏大或偏小。
- 不能說「網站只差 ${Math.round(L.all.median)}°」：人工標的自己就會差這麼多，分不出是誰的錯。
- 不能當成照說明拍的時候的誤差。真的用的時候是側面、2～3 公尺、只有一個人，而且看的是連續的影片，前後幾格會平滑；應該比較準，但是沒有量過。
- 要更準的答案，還是要拿[照片量角器](https://ttweew.github.io/claude-workspace/protractor.html)量自己拍的側面照：膝蓋彎一半、蹲到底各拍幾張，慢慢把三個圈拖到關節中心，會比 COCO 標得仔細。

## 怎麼重跑

1. 下載 [COCO 的標註](https://cocodataset.org/#download)（\`annotations_trainval2017.zip\`，241 MB），解開。
2. 挑人：\`node tools/coco.mjs pick person_keypoints_val2017.json --out datasets/coco/people.json\`、\`node tools/coco.mjs bent person_keypoints_train2017.json --out datasets/coco/bent.json\`。
3. 照片只下載用得到的 ${new Set(people.map(p => p.file)).size} ＋ ${new Set(bent.map(p => p.file)).size} 張。給網站的 AI 看：\`test-tools\` 分支的 \`angle_exp/coco.mjs\`，約 5 分鐘。
4. \`node tools/coco.mjs datasets/coco --out datasets/coco/report.md\`（約 1 秒）。
`;
writeFileSync(join(W, 'docs/angle-accuracy.md'), doc); console.log('寫好了 ' + doc.length + ' 字');
