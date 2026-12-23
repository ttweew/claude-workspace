def edit(p, pairs):
    t=open(p,encoding='utf8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:80]); t=t.replace(a,b)
    open(p,'w',encoding='utf8').write(t)
edit('js/pages/main.js',[
("""        const reached = !!call && call.kind === 'done' && !!plan && plan.reached(workout.id, result.seconds);
        if (reached && planReached()) return null;
        if (call) sayGoal(call);
""","""        const reached = !!call && call.kind === 'done' && !!plan && plan.reached(workout.id, result.seconds);
        // 破紀錄（12/24）：比以前最久的那一次還久的那一秒說；正在倒數「3、2、1」時不插話，等「時間到」一起說
        const broke = breaksRecord(Math.floor(result.seconds)) && !(call && call.kind === 'countdown') && recordWatch.take();
        if (broke) showRepToast(['新紀錄', '', '以前最久 ' + formatSeconds(recordWatch.best)], 'good');
        if (reached && planReached()) return null;
        if (call) sayGoal(broke ? { ...call, text: call.text + '，新紀錄' } : call);
        else if (broke && canSpeak('count')) speech.offer('count', '新紀錄', performance.now());
"""),
("""// 你這一下 vs 標準動作（11/12，js/ui/pose-compare.js）：最近 8 秒每一格的骨架""","""// 這一刻破紀錄了沒（12/24，js/analysis/record.js）；示範影片、實測不存紀錄，不看。新的一組（或換了動作）重新拿以前最多的來比
let recordFor = '';
function breaksRecord(value) {
    const now = workout.id + sessionStart;
    if (now !== recordFor) recordWatch.start(demo || testMode.on ? null : bestBefore(workout.id, loadHistory()));
    recordFor = now;
    return recordWatch.update(value, tracker.items);
}

// 你這一下 vs 標準動作（11/12，js/ui/pose-compare.js）：最近 8 秒每一格的骨架"""),
("""    const wrong = [shorts.join('、'), tired ? TIRED_WORDS[tired] : '', fast ? FAST.short : ''].filter(Boolean).join(' · ');
    showRepToast([workout.toast(rep), wrong, (stall + similar).replace(/^ · /, '')], kind, ai,
        rateText(synced) || null);
    sayRep(rep, depth, { tired, score, fast });
""","""    const wrong = [shorts.join('、'), tired ? TIRED_WORDS[tired] : '', fast ? FAST.short : ''].filter(Boolean).join(' · ');
    // 破紀錄（12/24）：做錯、太淺的那一下不說，等做好的那一下
    const record = workout.kind === 'reps' && breaksRecord(rep.n) && !wrong && depth !== 'shallow' && recordWatch.take();
    showRepToast([workout.toast(rep), wrong, (stall + similar).replace(/^ · /, '')], kind, ai,
        rateText(synced) || null, record ? '新紀錄，以前最多 ' + recordWatch.best + ' 下' : null);
    sayRep(rep, depth, { tired, score, fast, record });
"""),
("""function sayRep(rep, depth, { tired = null, score = null, fast = false } = {}) {""","""// record：這一下破紀錄（12/24）
function sayRep(rep, depth, { tired = null, score = null, fast = false, record = false } = {}) {"""),
("""            if (!(plan && !workoutLocked)) sayGoal({ kind: 'done', text: done });
""","""            if (!(plan && !workoutLocked)) sayGoal({ kind: 'done', text: done + (record ? '，新紀錄' : '') });
"""),
("""        line = repLine(voiceMode, rep.n, depth, words, scoreVoiceOn ? score : null);
""","""        line = repLine(voiceMode, rep.n, depth, words, scoreVoiceOn ? score : null, record);
"""),
("""// shadow：影子跟練那一行（12/1，「跟練 92 分」），沒有時 null
""","""// shadow：影子跟練那一行（12/1，「跟練 92 分」），沒有時 null；record：破紀錄那一行（12/24），沒有時 null
"""),
("""function showRepToast([main, wrong, more], kind, ai = null, shadow = null) {""","""function showRepToast([main, wrong, more], kind, ai = null, shadow = null, record = null) {"""),
("""        line.textContent = shadow;
        repToast.append(' ', line);
    }
""","""        line.textContent = shadow;
        repToast.append(' ', line);
    }
    if (record) {
        const line = document.createElement('span');
        line.className = 'record-toast';
        line.textContent = record;
        repToast.append(' ', line);
    }
"""),
("""    if (workout.kind === 'hold' && tracker.counter.current) tracker.interrupt();
    const s = summarize(""","""    if (workout.kind === 'hold' && tracker.counter.current) tracker.interrupt();
    const record = recordFor === workout.id + sessionStart && recordWatch.broken;   // 這一組破紀錄了：智慧課表換下一項時講
    const s = summarize("""),
("""        aiAutoLast = { text: did + (average === null ? '' : '，AI 評分平均 ' + average + ' 分'), average };
""","""        aiAutoLast = { text: did + (average === null ? '' : '，AI 評分平均 ' + average + ' 分'), average, record };
"""),
("""    const result = aiAutoLast && aiAutoLast.average !== null ? '。剛才平均 ' + aiAutoLast.average + ' 分' : '';
""","""    const said = aiAutoLast ? [aiAutoLast.average !== null ? '平均 ' + aiAutoLast.average + ' 分' : '', aiAutoLast.record ? '破紀錄了' : ''].filter(Boolean) : [];
    const result = said.length ? '。剛才' + said.join('，') : '';
"""),
])
t=open('js/pages/main.js',encoding='utf8').read()
import re
m=re.search(r"import \{([^}]*)\} from '../analysis/score-card.js';",t); print(m.group(0)[:200])
