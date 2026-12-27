// 一次運動的計算：次數（棒式計時）＋動作錯誤，並把做每一下期間出現過的錯誤記到那一下（rep.errors，最嚴重的數字在 rep.peaks）、
// 和示範動作的相似度（rep.similarity，0～100，見 similarity.js）、動作穩定度（rep.sway，見 stability.js）、
// AI 模型的特徵（rep.features：每條規則量到的數字「持續 0.4 秒的最大值」，見 features.js）
// 鏡頭畫面（main.js）和重播分析（js/data/replay-core.js）共用，重播算出來的結果就和當時畫面上的一樣

import { WORKOUTS, isWorkout } from './workouts.js';
import { FormChecker, HOLD_WAIT_MS } from './form.js';
import { repSimilarity } from './similarity.js';
import { repStalls } from './fluency.js';
import { StabilityMeter } from './stability.js';
import { PhaseMeter } from './phases.js';
import { SideMeter } from './sides.js';
import { FeatureMeter, heldMax } from './features.js';
import { Calibrator, personalThresholds } from './calibrate.js';

// 站著做的動作才校正（伏地挺身、棒式是趴著，用不到站直的角度）
const CALIBRATED = ['squat', 'lunge'];

export class WorkoutTracker {
    constructor(workoutId) {
        this.workout = isWorkout(workoutId) ? WORKOUTS[workoutId] : WORKOUTS.free;
        this.counter = this.workout.create ? this.workout.create() : null;
        this.form = new FormChecker(this.workout.id);
        this.errors = new Set();   // 這一下（或這一次棒式）出現過的錯誤規則
        this.peaks = new Map();    // 這一下每種錯誤最嚴重的數字（度或 %，說出原因用，見 form.js 的 why）
        // 面對手機數的那一下（12/24）：屁股下去的時候看膝蓋。和上面分開記：側面數的那一下不用這個，正面數的只用這個
        this.faced = { errors: new Set(), peaks: new Map(), samples: [] };   // samples：屁股下去的每一格，兩膝比兩腳窄幾 %（沒有正對手機、看不到膝蓋的是 null）
        this.facesPhone = this.form.rules.some(r => r.front);   // 這個動作有沒有面對手機才看得到的錯誤（現在只有深蹲）
        // 棒式：姿勢跑掉（不在計時）時看到的錯誤先放這裡，之後又回到姿勢對才記；這一次就此結束（起身）就不記（見 collectHold）
        this.pending = new Set();
        this.pendingPeaks = new Map();
        // 棒式：趴好、還沒一直線過（準備）時看到的錯誤；之後一直線了就不記（在調整姿勢），整次都沒一直線才記
        this.prep = new Set();
        this.prepPeaks = new Map();
        this.timed = false;        // 這一次有沒有一直線（計時）過
        // 跪姿（12/14）：做這一下的期間趴著的格子有幾格、其中幾格跪著（form.js 的 KneelState），做完記在這一下（rep.kneel）
        this.posture = { all: 0, kneel: 0 };
        // 動作穩定度（10/30）：做這一下的期間每一格的重心（棒式：撐著時髖部彎幾度），做完算好就清掉
        this.stability = new StabilityMeter(this.workout.id);
        // 每一下分成下去、停、上來（12/24，phases.js）：看角度變化的速度，每一格都記
        this.phases = this.workout.kind === 'reps' ? new PhaseMeter() : null;
        // 弓箭步：這一下哪隻腳在前、屁股往下多少（12/24，sides.js），整組做完左右比一比
        this.sides = new SideMeter(this.workout.id);
        // AI 模型的資料（11/2，features.js）：做這一下的期間每條規則量到的數字，做完算出「持續 0.4 秒的最大值」（rep.features）
        this.featureMeter = new FeatureMeter(this.workout.id);
        // 個人校正（calibrate.js）：站直不動約 2 秒後，「站直」的門檻和上身前傾的判斷依這個人調整
        this.calibrator = CALIBRATED.includes(this.workout.id) ? new Calibrator() : null;
        this.waiting = false;     // 重播分析：知道後面哪一格才校正好，之前不要自己校正（waitBaseline）
        this.defaults = this.counter ? { up: this.counter.config.up, down: this.counter.config.down } : null;
    }

    // 站直的腿長（畫面高度的比例）：正面也數那邊一直在量（front-count.js）；還不知道是 null
    get standingLeg() {
        return (this.counter && this.counter.front && this.counter.front.leg) || null;
    }

    get baseline() {
        return this.calibrator ? this.calibrator.baseline : null;
    }

    // 校正結果套用到計次的門檻和錯誤判斷；baseline 是 null 時回到預設
    applyBaseline(baseline) {
        this.form.tilt = baseline ? baseline.tilt : 0;
        if (this.calibrator) this.counter.tilt = this.form.tilt;
        if (this.counter && this.defaults) Object.assign(this.counter.config, personalThresholds(this.defaults, baseline));
    }

    // 沿用已經有的校正結果（重播分析用錄製檔記下的 meta.calibration，結果才會和當時畫面上的一樣）
    // 錄到一半才校正好的（meta.calibratedAt，12/23）：之前那段先不要自己校正（waitBaseline），到了那一格再套用
    // 格式不對（例如舊檔案、手改過的檔案）就不用，改成從錄影裡站直不動的那段自己校正
    waitBaseline(baseline) {
        this.waiting = this.canUse(baseline);
        return this.waiting;
    }

    canUse(baseline) {
        return !!this.calibrator && !!baseline && Number.isFinite(baseline.knee) && Number.isFinite(baseline.tilt);
    }

    useBaseline(baseline) {
        this.waiting = false;
        if (!this.canUse(baseline)) return false;
        this.calibrator.baseline = { knee: baseline.knee, tilt: baseline.tilt };
        this.applyBaseline(this.calibrator.baseline);
        return true;
    }

    // 做完的每一下（棒式是每一次）
    get items() {
        if (!this.counter) return [];
        return this.workout.kind === 'hold' ? this.counter.holds : this.counter.reps;
    }

    reset() {
        if (this.counter) this.counter.reset();
        if (this.phases) this.phases.clear();
        this.sides.clear();
        this.form.reset();
        this.clearErrors();
        this.clearFaced();
        if (this.calibrator) this.calibrator.reset();
        this.applyBaseline(null);
    }

    // 鏡頭中斷（重開鏡頭）：進行中的這一下作廢，棒式撐到現在的算一次；已經做完的保留
    interrupt() {
        const hold = this.counter ? this.counter.interrupt() : null;
        if (hold) this.attach(hold);
        if (this.phases) this.phases.clear();
        this.sides.clear();
        this.form.reset();
        this.clearErrors();
        this.clearFaced();
        // 重開鏡頭（可能換了鏡頭、手機重放）：重新校正
        if (this.calibrator) this.calibrator.reset();
        this.applyBaseline(null);
        return hold;
    }

    // AI 全自動換動作（auto-mode.js 的 dropRecounted）：timeMs 之後才開始的那幾下拿掉，回傳拿掉幾下
    // 只拿掉計次的動作（棒式一次撐好幾秒，不拆開；撐到換動作時的照樣算一次）
    dropFrom(timeMs) {
        if (this.workout.kind !== 'reps' || !this.counter) return 0;
        const reps = this.counter.reps;
        const i = reps.findIndex(r => r.start * 1000 >= timeMs);
        return i < 0 ? 0 : reps.splice(i).length;
    }

    // 測驗（strict.js，12/24）倒數完：從第 1 下數起；站直的校正、現在的姿勢都留著，不用重新站好
    restart() {
        if (this.workout.kind === 'reps' && this.counter) this.counter.reps.length = this.counter.misses.length = 0;
    }

    // 剛做完的這一下不算（智慧課表換動作時多做的那一下，plan-start.js）：拿掉，這一格的結果（update 回傳的）改成沒有做完
    undo(result) {
        if (this.workout.kind !== 'reps' || !result.done) return;
        this.counter.reps.pop();
        result.count.rep = result.done = null;
        result.count.reps = this.counter.reps.length;
    }

    // 每一格：回傳 { form（這一格的錯誤，見 form.js）, count（計次／計時的結果，自由模式是 null）, done（剛完成的一下或一次，已經記上 errors），
    //   calibrated（這一格剛校正好時是校正結果） }
    update(pose, timeMs) {
        const calibrated = this.calibrator && !this.waiting ? this.calibrator.update(pose, timeMs) : null;
        if (calibrated) this.applyBaseline(calibrated);
        if (!this.counter) return { form: this.form.update(pose, timeMs), count: null, done: null, calibrated };
        if (pose) this.family = pose.family || null;
        const count = this.counter.update(pose, timeMs);
        if (this.phases) this.phases.add(count.value, timeMs);
        this.sides.add(pose, timeMs, this.standingLeg);
        // 太淺、沒有算的那一下弓箭步也量（12/27）：有一隻腳特別弱的人，弱的那幾下常常就是這樣，動作體檢要比左右
        if (count.missed && this.sides.on) Object.assign(count.missed, this.sides.take(count.missed, this.standingLeg));
        // 做這一下的期間：彎下去到站起來；棒式是這一次（趴好開始到起身結束）
        const hold = this.workout.kind === 'hold';
        const during = hold ? !!this.counter.current : count.state === 'down' || count.state === 'squat';
        // 畫面上的紅字和記到這一下的錯誤要是同一件事（12/23）：真的彎下去了（squat）才跳新的紅字，準備、起身、兩下之間不跳
        //   只看開始往下（down）不夠：起身時手肘會彎一點，MM-Fit 還有 14 組跳出來；棒式在計時才馬上說（form.js 的 HOLD_WAIT_MS）
        const low = this.facesPhone && !hold && !!this.counter.front && this.counter.front.deep;
        const facing = low && !!pose && !!pose.view && pose.view.view === 'front' && this.counter.front.facing(pose.width / pose.height);
        const form = this.form.update(pose, timeMs, hold ? (this.counter.lastGood === timeMs ? 0 : HOLD_WAIT_MS) : count.state === 'squat' ? 0 : Infinity, facing);
        // 畫面上出現過的才記
        const seen = form.bad.filter(e => form.errors.includes(e));
        if (low) this.faced.samples.push({ t: timeMs, v: facing && form.m && form.m.cave !== null ? form.m.cave * 100 : null, askew: !facing });
        if (facing) this.collect(form, seen.filter(e => e.front), this.faced.errors, this.faced.peaks);
        if (during && hold) this.collectHold(form, timeMs);
        // 畫面上出現過的才記（seen）：YOLO 在一下的頭尾（手肘還沒彎下去）常常把髖部估高，總結說「屁股太高」、當下卻沒有紅字
        else if (during) this.collect(form, seen.filter(e => !e.front), this.errors, this.peaks);
        // 棒式只記撐著（正在計時）的格子：趴下準備、姿勢跑掉的那幾秒不算晃動；面對手機時量不到身體彎幾度，也不記
        const counted = !hold || (this.counter.lastGood === timeMs && !count.front);
        if (during && counted) this.stability.add(pose, timeMs);
        if (during) this.featureMeter.add(form.m, timeMs, counted);
        // 跪姿（12/14，form.js 的 KneelState）：這一下有幾格是跪著做的（還不確定的格子算沒有跪）
        if (during && form.m && form.m.lying) {
            this.posture.all++;
            if (form.m.kneel) this.posture.kneel++;
        }
        const done = count.rep || count.hold || null;
        if (done) this.attach(done);
        else {
            if (!during) this.clearErrors();
            if (!low) this.clearFaced();
        }
        return { form, count, done, calibrated };
    }

    // 只記這一格真的做錯的（form.bad：持續夠久，而且這一格量到的數字超過門檻），記下的數字一定超過門檻
    //   紅字在姿勢改好之後還會多留 0.6 秒（form.js 的 FORM_HOLD.hideMs，免得紅字一閃一閃），那段不算做錯：
    //   11/10 實體測試（真人），伏地挺身兩下之間撐在上面休息時屁股翹高，紅字的尾巴碰到下一下的開頭，
    //   那一下（其實是平的）被記成「屁股太高」，總結寫「屁股往上翹 8°，超過 20° 算屁股太高」（15 段、74 下裡有 6 下）
    // 把這些錯誤（rules）記到 errors，最嚴重的數字記到 peaks
    collect(form, rules, errors, peaks) {
        for (const e of rules) {
            errors.add(e);
            const v = form.values[e.id];
            if (v !== undefined && !(peaks.get(e.id) >= v)) peaks.set(e.id, v);
        }
    }

    // 棒式的錯誤（10/20 實測：受測者 A、B 做對的那組，趴下準備、做完起身那幾秒屁股翹起來，也被記成「屁股太高」）：
    //   這一格姿勢對、正在計時：看到的錯誤直接記（例如塌腰：髖部角度還夠大，照樣計時）
    //   姿勢跑掉：看到的先放著；之後又回到姿勢對才記（中途屁股翹高、又放下來，是真的做錯）；這一次就此結束（起身）就不記
    //   趴好、還沒一直線過：在調整姿勢，之後一直線了就不記；整次都沒一直線（10/20 受測者 B 故意屁股太高的那組）才記（見 attach）
    //   只記這一格真的做錯的（form.bad）：紅字在姿勢改好之後還會多留一下（form.js 的 hideMs），那段不算
    collectHold(form, timeMs) {
        const goodNow = this.counter.lastGood === timeMs;
        const { bad } = form;
        if (goodNow) {
            this.timed = true;
            this.collect(form, bad, this.errors, this.peaks);
            this.merge(this.pending, this.pendingPeaks);
            this.prep.clear();
            this.prepPeaks.clear();
        } else if (this.timed) {
            this.collect(form, bad, this.pending, this.pendingPeaks);
        } else {
            this.collect(form, bad, this.prep, this.prepPeaks);
        }
    }

    // 先放著的錯誤記進這一次（放著的就清掉）
    merge(errors, peaks) {
        for (const e of errors) this.errors.add(e);
        for (const [id, v] of peaks) if (!(this.peaks.get(id) >= v)) this.peaks.set(id, v);
        errors.clear();
        peaks.clear();
    }

    clearFaced() {
        this.faced.errors.clear();
        this.faced.peaks.clear();
        this.faced.samples = [];
    }

    clearErrors() {
        this.posture = { all: 0, kneel: 0 };
        this.errors.clear();
        this.peaks.clear();
        this.pending.clear();
        this.pendingPeaks.clear();
        this.prep.clear();
        this.prepPeaks.clear();
        this.timed = false;
        this.stability.clear();
        this.featureMeter.clear();
    }

    // 完成的一下：記上錯誤；有角度曲線的（計次的動作）算和示範動作的相似度、中途卡住幾次（fluency.js），曲線算完就不留（省記憶體）
    attach(item) {
        // 棒式整次都沒一直線：趴著時看到的錯誤就是這一次的錯誤
        if (this.workout.kind === 'hold' && !this.timed) this.merge(this.prep, this.prepPeaks);
        // 正面數的那一下（12/14 正面也數）：側面的錯誤看不到，不記（轉身前、半蹲時看到的紅字不算在這一下）；
        //   只記面對手機看得到的（12/24，深蹲的膝蓋內夾）
        const faced = item.front ? this.faced : null, peaks = faced ? faced.peaks : this.peaks;
        item.errors = [...(faced ? faced.errors : this.errors)].map(e => e.id);
        // knees（12/24）：蹲下去時兩膝的距離是兩腳的幾 %（最窄、持續 0.4 秒的那一段，和判斷內夾同一個量法；做對的在 100 以上）
        //   有這個數字＝有看膝蓋。一半以上的格子沒有正對手機、看不到膝蓋的不算有看：真的報了內夾的除外（畫面上已經說了）
        if (faced && faced.samples.length) {
            const held = heldMax(faced.samples), seen = faced.samples.filter(s => s.v !== null).length;
            if (held !== null && (item.errors.length || seen * 2 >= faced.samples.length)) item.knees = Math.round(100 - held);
            // 夠低的時候大多是斜著站的（12/27）：動作體檢靠這個分「沒有正對手機」和「蹲得太淺，看不到膝蓋」（checkup.js）
            else if (faced.samples.filter(s => s.askew).length * 2 > faced.samples.length) item.askew = true;
        }
        // 最嚴重的數字取整數（畫面、總結、錄製檔都一樣）；只留這一下有出現的錯誤
        item.peaks = {};
        for (const id of item.errors) if (peaks.has(id)) item.peaks[id] = Math.round(peaks.get(id));
        Object.assign(item, this.stability.take(), this.featureMeter.take());
        // YOLO 量的（12/23）：AI 判斷用 YOLO 自己的模型（ai-judge.js）；MediaPipe 的不寫，格式和以前一樣
        if (this.family) item.family = this.family;
        // 一半以上的格子跪著：這一下（這一次）是跪姿，提示寫出來（身體的直線看肩到膝蓋，見 form.js）
        if (this.posture.all && this.posture.kneel * 2 >= this.posture.all) item.kneel = true;
        this.clearErrors();
        this.clearFaced();
        if (this.phases) this.phases.rep(item);
        if (this.sides.on) Object.assign(item, this.sides.take(item, this.standingLeg));
        if (item.samples) {
            item.similarity = repSimilarity(this.workout.id, item.samples);
            item.stalls = repStalls(this.workout.id, item.samples);
            delete item.samples;
        }
    }
}
