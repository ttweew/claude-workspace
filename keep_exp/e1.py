import sys
p='js/analysis/plan.js'; t=open(p,encoding='utf8').read()
def rep(a,b,n=1):
    global t
    assert t.count(a)==n,(t.count(a),a[:70]); t=t.replace(a,b)
rep("""import { judgedCount, kneesCount } from './session.js';
""","""import { judgedCount, kneesCount } from './session.js';
import { SET_RANGE, amountOf, formOf, lastBest, nextTime, savedEffort } from './sets.js';
""")
rep("""// 課表每一項的範圍：四項連著做，單項不排太多（紀錄裡做過 50 下的人，課表也只排到 30 下）；
// 棒式最少 10 秒：最後 5 秒要倒數，太短倒數講不完
export const PLAN_RANGE = { reps: [3, 30], hold: [10, 120] };
""","""// 課表每一項的範圍：四項連著做，單項不排太多（紀錄裡做過 50 下的人，課表也只排到 30 下）
export const PLAN_RANGE = SET_RANGE;
""")
rep("""// 做得好：八成以上到位、八成以上沒有錯誤（和教練建議「做得好」的說法一致）；一半以上有錯誤算要先把動作做好
const GOOD = 0.8;
const POOR = 0.5;
""","")
a=t.index("    const last = recent(workoutId, history)[0];"); b=t.index("// 整套課表：照固定的順序")
t=t[:a]+"""    // 看上次運動那天做得最多的一組；多做幾下、少做幾下的規則在 sets.js（成績單寫的「下次做幾下」是同一個數字）
    const found = lastBest(workoutId, history);
    if (!found) return { workout: workoutId, goal: PLAN_START[workoutId], why: '還沒有紀錄，先從 ' + PLAN_START[workoutId] + unit + '開始', focus };
    const last = found.best, done = amountOf(last), judged = judgedCount(last), form = formOf(last), effort = savedEffort(last);
    const goal = clamp(nextTime(last), range), good = form === 'good';
    const step = why => ({ workout: workoutId, goal, why, focus });
    if (hold) {
        const head = '上次最久 ' + done + ' 秒';
        // 面對手機、只計時的（12/23）沒判斷姿勢：不知道撐得穩不穩，撐一樣久
        if (!judged) return step(head + '，只計時、看不到姿勢；這次側身做，網站才能判斷');
        if (goal > done) return step(head + (good && done >= range[0] ? (effort === 'easy' ? '、你說還很輕鬆，這次 ' : '、撐得穩，這次 ') : '，這次試試 ') + goal + ' 秒');
        if (done >= range[1]) return step(head + (good ? '、撐得穩' : '') + '；課表每一項最多 ' + range[1] + ' 秒');
        return step(head + (good ? '、你說撐不住了，這次 ' + goal + ' 秒就好' : '、姿勢有跑掉，這次 ' + goal + ' 秒、撐穩一點'));
    }
    const head = '上次' + (found.sets > 1 ? '最多的一組 ' : ' ') + done + ' 下';
    // 只數次數的那幾下（12/14 正面也數）沒判斷姿勢，比例只算有判斷的；全部都是就不知道做得好不好，做一樣多
    if (!judged) return step(head + '都' + (kneesCount(last) ? '面對手機做；這次側身，才看得到蹲多深' : '只數次數、看不到姿勢；這次側身做，網站才能判斷'));
    const bad = judged - last.clean;
    if (done > range[1]) return step(head + '；課表每一項最多 ' + range[1] + ' 下');
    if (goal > done) return step(good ? head + (effort === 'easy' ? '、你說還很輕鬆，多 ' : '、做得不錯，多 ') + (goal - done) + ' 下' : head + '，這次試試 ' + goal + ' 下');
    if (goal < done) return step(head + '有 ' + bad + ' 下要注意，先少做幾下、把動作做好');
    if (good && effort === 'hard') return step(head + '、你說快做到底了，這次一樣多就好');
    if (good) return step(head + '、做得不錯；課表每一項最多 ' + range[1] + ' 下');
    if (form === 'poor') return step(head + '有 ' + bad + ' 下要注意，這次做一樣多、把動作做好');
    return step(head + '，這次做一樣多、做得更好');
}

"""+t[b:]
open(p,'w',encoding='utf8').write(t)
