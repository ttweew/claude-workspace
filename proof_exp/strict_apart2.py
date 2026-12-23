def edit(p, pairs):
    s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        assert s.count(old)==1,(p,s.count(old),old[:90])
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)
edit('js/analysis/session.js',[
("// 紀錄存在這台裝置上（最多 50 次）；打開","// 紀錄存在這台裝置上（最多 300 次）；打開"),
("const MAX = 50;\n","// 這台裝置留幾次。一次開鏡頭做的每個動作各算一次：智慧課表四個動作做 3 輪就是 12 次，以前留 50 次，練四天就把上禮拜的擠掉了，\n//   「比上次測驗多 2 下」「最近 7 天」就沒得比。一次約 0.6 KB，300 次不到 200 KB（瀏覽器給 5 MB）\nexport const HISTORY_MAX = 300;\n"),
("JSON.stringify(list.slice(-MAX))","JSON.stringify(list.slice(-HISTORY_MAX))"),
("    const previous = [...list].reverse().find(x => x.workout === s.workout) || null;\n","    const previous = previousOf(s, list);\n"),
("export function saveSession(s) {","// 上一次同一個動作的；測驗和平常的分開找（12/24，strict.js 的 sameSort）。list：這一次以前的，舊的在前面\nexport const previousOf = (s, list) => [...list].reverse().find(x => sameSort(s, x)) || null;\n\nexport function saveSession(s) {"),
("    if (!s || !previous) return [];\n    const out = [], word = lastWord(s, previous);","    if (!s || !previous) return [];\n    if (savedStrict(s)) return [strictNews(s, [previous]).text];\n    const out = [], word = lastWord(s, previous);"),
])
edit('js/analysis/sets.js',[
("import { judgedCount } from './session.js';","import { judgedCount } from './session.js';\nimport { isTest } from './strict.js';"),
("//   為什麼不看最後一組：連著做好幾組，後面累了本來就會少幾下，照最後一組排只會越排越少\n",
 "//   為什麼不看最後一組：連著做好幾組，後面累了本來就會少幾下，照最後一組排只會越排越少\n//   測驗不看（12/24，strict.js）：一分鐘做越多越好的下數，拿來排平常的一組太多了\n"),
("    const list = (Array.isArray(history) ? history : []).filter(s => s && s.workout === workoutId).reverse();\n    if (!list.length) return null;\n    const day",
 "    const list = (Array.isArray(history) ? history : []).filter(s => s && s.workout === workoutId && !isTest(s)).reverse();\n    if (!list.length) return null;\n    const day"),
])
edit('js/analysis/plan.js',[
("    if (!found) return { workout: workoutId, goal: PLAN_START[workoutId], why: '還沒有紀錄，先從 '","    if (!found) return { workout: workoutId, goal: PLAN_START[workoutId], why: (recent(workoutId, history).length ? '只做過測驗，先從 ' : '還沒有紀錄，先從 ')"),
])
edit('js/analysis/coach.js',[
("import { SET_RANGE, amountOf, nextTime, savedEffort } from './sets.js';","import { SET_RANGE, amountOf, nextTime, savedEffort } from './sets.js';\nimport { nextValid, savedStrict } from './strict.js';"),
("    f.next = { goal: nextTime(best), now: amountOf(best), sets, effort: savedEffort(best) };\n",
 "    // 測驗（12/24，strict.js）：下次再考一次，合格的多一點；不是「下次做 28 下」\n    const test = savedStrict(s);\n    f.next = test ? { goal: nextValid(test.valid), now: test.valid, sets: 1, effort: null } : { goal: nextTime(best), now: amountOf(best), sets, effort: savedEffort(best) };\n    if (test) f.test = test;\n"),
("function nextStep(f) {\n","function nextStep(f) {\n    if (f.test) return '測驗合格 ' + f.next.goal + ' 下';\n"),
])
edit('js/cloud/ai-coach.js',[
("    if (f.next) data[f.kind === 'hold' ? '下次撐幾秒' : '下次做幾下'] = f.next.goal;\n",
 "    //   測驗（12/24，js/analysis/strict.js）：講清楚是考一分鐘、不到位的不算\n    if (f.test) Object.assign(data, { 這組是: f.test.seconds + ' 秒測驗，不到位或有錯誤的不算', 合格幾下: f.test.valid });\n    if (f.next) data[f.test ? '下次測驗合格幾下' : f.kind === 'hold' ? '下次撐幾秒' : '下次做幾下'] = f.next.goal;\n"),
])
edit('js/ui/start-pick.js',[
("    return Number.isFinite(s.count) && s.count > 0 ? '上次 ' + s.count + ' 下' : '';","    const test = savedStrict(s);      // 上次是測驗：寫合格幾下（12/24）\n    if (test) return '上次測驗 ' + test.valid + ' 下';\n    return Number.isFinite(s.count) && s.count > 0 ? '上次 ' + s.count + ' 下' : '';"),
])
edit('js/analysis/growth.js',[
("        { id: 'similarity', name: '和示範動作相似', unit: '%' }\n    ],","        { id: 'similarity', name: '和示範動作相似', unit: '%' },\n        { id: 'test', name: '測驗合格幾下', unit: '下' }\n    ],"),
("//   一次最多幾下、最久撐幾秒：那天最好的一組（「我最多能做幾下」）\n","//   一次最多幾下、最久撐幾秒：那天最好的一組（「我最多能做幾下」）；測驗合格幾下（12/24）：那天考最好的一次，沒考的天不畫\n"),
("        case 'best': return Math.max(...list.map(s => s.best));","        case 'test': {\n            const tests = list.map(savedStrict).filter(Boolean);\n            return tests.length ? Math.max(...tests.map(t => t.valid)) : null;\n        }\n        case 'best': return Math.max(...list.map(s => s.best));"),
("import { changed, rateChanged } from './progress.js';","import { changed, rateChanged } from './progress.js';\nimport { isTest, savedStrict } from './strict.js';"),
("// 有紀錄的動作（照首頁的順序）","// 這個動作可以看哪些數字：沒考過測驗的不列「測驗合格幾下」\nexport const metricsOf = (records, id) => METRICS[WORKOUTS[id].kind].filter(m => m.id !== 'test' || records.some(s => s.workout === id && isTest(s)));\n\n// 有紀錄的動作（照首頁的順序）"),
("只在雲端的有幾筆：這台裝置只留最近 50 次、或清除過紀錄","只在雲端的有幾筆：這台裝置只留最近 300 次、或清除過紀錄"),
])
edit('js/ui/growth-chart.js',[
("（這台裝置只留最近 50 次、清除過紀錄）也畫進來","（這台裝置只留最近 300 次、清除過紀錄）也畫進來"),
("import { loadHistory } from '../analysis/session.js';","import { HISTORY_MAX, loadHistory } from '../analysis/session.js';"),
("import { METRICS, mergeRecords, growthWorkouts, growthSeries, growthLine } from '../analysis/growth.js';","import { metricsOf, mergeRecords, growthWorkouts, growthSeries, growthLine } from '../analysis/growth.js';"),
("        const metrics = id ? METRICS[WORKOUTS[id].kind] : [];","        const metrics = id ? metricsOf(records, id) : [];"),
("清除過、超過 50 次的舊紀錄也會畫進來'","清除過、超過 ' + HISTORY_MAX + ' 次的舊紀錄也會畫進來'"),
])
edit('js/data/history-csv.js',[
("（最多 50 次，js/analysis/session.js）","（最多 300 次，js/analysis/session.js）"),
("'自己數的', '計次準確率', '分鐘'];","'自己數的', '計次準確率', '分鐘', '測驗合格'];"),
("        isNum(s.minutes) && s.minutes >= 0 ? Math.round(s.minutes * 10) / 10 : ''\n    ];","        isNum(s.minutes) && s.minutes >= 0 ? Math.round(s.minutes * 10) / 10 : '',\n        test ? test.valid : ''\n    ];"),
("    const goal = validGoal(s.workout, s.goal) ? s.goal : null;\n    const done","    const goal = validGoal(s.workout, s.goal) ? s.goal : null, test = savedStrict(s);\n    const done"),
("import { validGoal, goalText } from '../analysis/goal.js';","import { validGoal, goalText } from '../analysis/goal.js';\nimport { savedStrict } from '../analysis/strict.js';"),
])
edit('js/cloud/sync.js',[("const MAX = 500;   // 本機紀錄最多 50 次，記 500 個代號綽綽有餘","const MAX = 500;   // 要比本機紀錄的上限多（session.js 的 HISTORY_MAX，300 次）：不然記不住的會一直重傳")])
edit('js/cloud/cloud.js',[("這台裝置只留最近 50 次","這台裝置只留最近 300 次")])
edit('js/pages/main.js',[
("CSV 是全部（最多 50 次）","CSV 是全部（最多 300 次）"),
("    showSummary(s, [...earlier].reverse().find(x => x.workout === s.workout) || null, {","    showSummary(s, previousOf(s, earlier), {"),
])
edit('index.html',[("這台裝置上的全部紀錄（最多 50 次）","這台裝置上的全部紀錄（最多 300 次）")])
edit('docs/data-format.md',[("這台裝置上的全部紀錄（最多 50 次）","這台裝置上的全部紀錄（最多 300 次；12/24 以前是 50 次）")])
