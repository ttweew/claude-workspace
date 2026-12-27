// 運動模式（js/analysis/workouts.js、reps.js）：四個動作的次數、計時
// 用示範動畫（js/ui/demo.js）的側面火柴人做成假的骨架，經過和網站相同的處理流程（平滑、擋鬼點、角度、拍攝方向）
import test from 'node:test';
import assert from 'node:assert/strict';
import { HoldTimer } from '../js/analysis/reps.js';
import { P } from '../js/skeleton/landmarks.js';
import { demoLandmarks, squatPose } from './helpers.mjs';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { WORKOUTS, PLANK, formatSeconds } from '../js/analysis/workouts.js';
import { FRONT_INFO, KNEE_INFO } from '../js/analysis/front-count.js';
import { SAG, PIKE, bendDegrees } from '../js/analysis/form.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';

const W = 640, H = 480;

// 做幾下：每一下 depths[i]（0～1 的深度比例），30 格／秒，一下約 2.4 秒；前後站著 1 秒
function run(id, depths, opts = {}) {
    const pipeline = new PosePipeline();
    const counter = WORKOUTS[id].create();
    let t = 0;
    const prompts = new Set();
    const step = depth => {
        t += 33;
        const pose = pipeline.process(demoLandmarks(id, depth, opts), t, W, H);
        const out = counter.update(pose, t);
        if (out.prompt) prompts.add(out.prompt);
        return out;
    };
    for (let i = 0; i < 30; i++) step(0);
    for (const d of depths) {
        for (let i = 0; i <= 36; i++) step(d * (i / 36));
        for (let i = 0; i < 12; i++) step(d);
        for (let i = 36; i >= 0; i--) step(d * (i / 36));
        for (let i = 0; i < 15; i++) step(0);
    }
    return { counter, prompts, step };
}

test('深蹲（示範動畫）：3 下都算到，蹲到大腿平行是蹲到位、淺的是太淺；沒到位的寫還差幾度', () => {
    const { counter } = run('squat', [1, 1, 0.45]);
    assert.equal(counter.reps.length, 3);
    assert.deepEqual(counter.reps.map(r => r.depth), ['good', 'good', 'shallow']);
    assert.ok(Math.abs(counter.reps[0].min - 60) < 4 && Math.abs(counter.reps[0].level) < 4, '膝蓋最低 ' + counter.reps[0].min + '、大腿 ' + counter.reps[0].level);
    assert.equal(WORKOUTS.squat.toast(counter.reps[0]), '第 1 下 · 蹲到位');
    assert.match(WORKOUTS.squat.toast(counter.reps[2]), /^第 3 下 · 太淺，再低 (3|4)\d°$/);
    // 差幾度和深度計、圖表一樣，都是離平行幾度：大腿離水平 17° → 再低 17°；差 5.2° 還沒到位（要 5° 以內）
    assert.equal(WORKOUTS.squat.toast({ n: 5, min: 82, level: 17.2, depth: 'close' }), '第 5 下 · 再低 17°');
    assert.equal(WORKOUTS.squat.toast({ n: 6, min: 70, level: 5.2, depth: 'close' }), '第 6 下 · 再低 5°');
    // 正面數的那一下（12/14）：沒有角度，寫「只數次數」
    assert.equal(WORKOUTS.squat.toast({ n: 4, min: null, depth: null, front: true }), '第 4 下 · 只數次數');
    assert.equal(WORKOUTS.lunge.toast({ n: 2, min: null, depth: null, front: true }), '第 2 下 · 只數次數');
});

test('深蹲：連續做、站起來膝蓋只到約 153° 就蹲下一下，每一下都算（12/22 站直 160° → 150°）；站著膝蓋微彎、上下晃不算', () => {
    const pipeline = new PosePipeline(), counter = WORKOUTS.squat.create();
    let t = 0;
    const step = depth => counter.update(pipeline.process(demoLandmarks('squat', depth), t += 33, W, H), t);
    const go = (from, to, n) => { for (let i = 1; i <= n; i++) step(from + (to - from) * i / n); };
    for (let i = 0; i < 30; i++) step(0);
    // 深度 0.14 時膝蓋約 153°。Mendeley 的 s010 就是這樣：側面蹲 16 下，以前只數到 4 下
    let from = 0;
    for (let k = 0; k < 6; k++) {
        go(from, 1, 39);
        go(1, 1, 6);
        go(1, 0.14, 39);
        from = 0.14;
    }
    assert.equal(counter.reps.length, 6);
    // 休息：站著膝蓋微彎，每秒上下晃一次（膝蓋約 153° ↔ 141°，到不了 135°），晃 20 秒
    for (let k = 0; k < 20; k++) {
        go(0.14, 0.25, 15);
        go(0.25, 0.14, 15);
    }
    assert.equal(counter.reps.length, 6, '微彎晃動不算');
});

test('伏地挺身（示範動畫）：手肘 89° 到位；只下去一半是再低一點／太淺；下去不到 120° 不算', () => {
    const { counter } = run('pushup', [1, 0.75, 0.5, 0.3, 1]);
    assert.equal(counter.reps.length, 4, counter.reps.map(r => Math.round(r.min)).join(','));
    assert.deepEqual(counter.reps.map(r => r.depth), ['good', 'close', 'shallow', 'good']);
});

test('伏地挺身：站著彎手肘不算，提示趴下', () => {
    const pipeline = new PosePipeline();
    const counter = WORKOUTS.pushup.create();
    // 把伏地挺身的骨架轉 90°，再把身體扶正（變成站直了彎手肘）
    // 只轉不扶正的話，身體還斜著 15～23°、手撐在胸前的高度，那是推牆壁（12/27 起，斜著撐在東西上算撐好了：incline.js）
    let t = 0, prompt = null;
    const upright = depth => {
        const turned = demoLandmarks('pushup', depth).map(p => ({ ...p, x: 0.5 + (p.y - 0.5) * 0.75, y: 0.5 - (p.x - 0.5) * 1.333 }));
        const foot = turned[P.LEFT_ANKLE], neck = turned[P.LEFT_SHOULDER], slope = (neck.x - foot.x) / (neck.y - foot.y);
        return turned.map(p => ({ ...p, x: p.x - (p.y - foot.y) * slope }));
    };
    for (let k = 0; k < 3; k++) {
        for (let i = 0; i <= 80; i++) {
            const out = counter.update(pipeline.process(upright(Math.abs(Math.sin(i / 80 * Math.PI))), t += 33, W, H), t);
            if (out.prompt) prompt = out.prompt;
        }
    }
    assert.equal(counter.reps.length, 0);
    assert.match(prompt, /趴下/);
});

test('弓箭步（示範動畫）：兩腳都彎到約 90° 才到位；站起來時後腳還彎著也算站起來', () => {
    const { counter } = run('lunge', [1, 1, 0.5]);
    assert.equal(counter.reps.length, 3, counter.reps.map(r => Math.round(r.min)).join(','));
    assert.deepEqual(counter.reps.map(r => r.depth), ['good', 'good', 'shallow']);
});

test('正面拍：深蹲、弓箭步（看屁股的高度）、伏地挺身（看肩膀的高度，12/22）只數次數，沒有角度、深度，說明哪個方向看得到什麼', () => {
    for (const id of ['squat', 'lunge', 'pushup']) {
        const { counter, prompts } = run(id, [1, 1], { yaw: 1 });
        assert.equal(counter.reps.length, 2, id);
        assert.ok(counter.reps.every(r => r.front === true && r.min === null && r.depth === null), id);
        assert.deepEqual([...prompts], [id === 'squat' ? KNEE_INFO : FRONT_INFO], id);
    }
});

test('棒式：一直線時計時；屁股翹起來暫停；起身 3 秒結束這一次', () => {
    const pipeline = new PosePipeline();
    const timer = WORKOUTS.plank.create();
    let t = 0, out;
    const frame = lm => (out = timer.update(pipeline.process(lm, t += 33, W, H), t));
    const flat = demoLandmarks('plank', 0);
    for (let i = 0; i < 30 * 10; i++) frame(flat);                 // 撐 10 秒
    assert.ok(out.holding && Math.abs(out.seconds - 10) < 0.6, '撐 ' + out.seconds);
    // 屁股翹起來：髖部往上 0.08（髖部角度變小）
    const piked = flat.map((p, i) => (i === P.LEFT_HIP || i === P.RIGHT_HIP ? { ...p, y: p.y - 0.08 } : p));
    for (let i = 0; i < 30 * 3; i++) frame(piked);                 // 3 秒姿勢不對：不算
    assert.equal(out.holding, false);
    const paused = out.seconds;
    assert.ok(paused < 11.2, '姿勢不對不算秒數 ' + paused);
    for (let i = 0; i < 30 * 5; i++) frame(flat);                  // 再撐 5 秒：接著算
    assert.ok(Math.abs(out.seconds - paused - 5) < 0.6, '接著算 ' + out.seconds);
    // 起身（轉 90° 變成站著）4 秒：這一次結束
    const up = flat.map(p => ({ ...p, x: 0.5 + (p.y - 0.5) * 0.75, y: 0.5 - (p.x - 0.5) * 1.333 }));
    let hold = null;
    for (let i = 0; i < 30 * 4; i++) { frame(up); if (out.hold) hold = out.hold; }
    assert.ok(hold && Math.abs(hold.seconds - out.seconds) < 0.01 || hold, '結束一次');
    assert.equal(timer.holds.length, 1);
    assert.ok(Math.abs(timer.holds[0].seconds - 15) < 1.2, '總共 ' + timer.holds[0].seconds);
    assert.equal(formatSeconds(timer.holds[0].seconds), '0:' + String(Math.floor(timer.holds[0].seconds)).padStart(2, '0'));
    assert.match(out.prompt || '', /趴下/);
});

// 12/23：YOLO 常把趴著的人的膝蓋放到地板上（MM-Fit 伏地挺身撐在上面時膝蓋量到 118～150°），以前撐得很直也不計時
test('棒式用 YOLO：看肩、髖、腳踝是不是一直線，膝蓋的點掉到地板上照樣計時；屁股翹高不計時', () => {
    const flat = demoLandmarks('plank', 0);
    const knees = flat.map((p, i) => (i === P.LEFT_KNEE || i === P.RIGHT_KNEE ? { ...p, y: p.y + 0.09 } : p));
    const seconds = (lm, yolo) => {
        const pipeline = new PosePipeline(), timer = WORKOUTS.plank.create();
        pipeline.nearByFacing = yolo;
        let t = 0, out;
        for (let i = 0; i < 150; i++) out = timer.update(pipeline.process(lm, t += 33, W, H), t);
        return out.seconds;
    };
    assert.ok(seconds(knees, true) > 4, 'YOLO：' + seconds(knees, true));
    assert.equal(seconds(knees, false), 0, 'MediaPipe 的膝蓋是準的：膝蓋彎著不計時');
    const piked = knees.map((p, i) => (i === P.LEFT_HIP || i === P.RIGHT_HIP ? { ...p, y: p.y - 0.12 } : p));
    assert.equal(seconds(piked, true), 0);
});

// 直線從哪個方向拍都是直線：側面約 45° 以內都計時；YOLO 斜著拍時屁股的點偏高，要側面或斜側面
test('棒式：斜著拍（左右肩膀分開到軀幹的 ' + PLANK.WIDE + ' 倍以內）也計時，再偏正面就提示側身', () => {
    const run = (ratio, near = null, lying = true) => {
        const timer = WORKOUTS.plank.create(), lm = demoLandmarks(lying ? 'plank' : 'squat', 0);
        const pose = { landmarks: lm, width: W, height: H, near, angles: { LEFT_HIP: 176, RIGHT_HIP: 176, LEFT_KNEE: 175, RIGHT_KNEE: 175 }, view: { view: ratio < 0.3 ? 'oblique' : 'front', ratio, facing: 0 } };
        let out;
        for (let t = 0; t < 5000; t += 33) out = timer.update(pose, t);
        return [out.seconds > 4, out.prompt];
    };
    assert.deepEqual(run(0.25), [true, null]);
    assert.deepEqual(run(0.42), [true, null]);
    assert.deepEqual(run(0.5), [false, WORKOUTS.plank.create().config.frontPrompt]);
    assert.deepEqual(run(0.42, 'LEFT'), [false, WORKOUTS.plank.create().config.frontPrompt]);
    assert.equal(run(0.42, null, false)[0], false, '還站著：不是棒式');
});

test('自由模式不計算；秒數格式', () => {
    assert.equal(WORKOUTS.free.create, undefined);
    assert.equal(formatSeconds(0), '0:00');
    assert.equal(formatSeconds(83.7), '1:23');
});

// 直接給角度、拍攝方向、身體傾斜的假骨架（只測計次的規則，不經過骨架處理）
// lying：肩、髖接近水平（身體和地面約 10°）；不然肩在髖正上方（站著，90°），手舉高（和腳踝在同一點的話，會被當成手撐在地上，reps.js 的 handsDown）
function fakePose(angles, view, lying = false) {
    const landmarks = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.9 }));
    for (const side of ['LEFT', 'RIGHT']) {
        landmarks[P[side + '_SHOULDER']] = lying ? { x: 0.3, y: 0.5, z: 0, visibility: 0.9 } : { x: 0.5, y: 0.3, z: 0, visibility: 0.9 };
        landmarks[P[side + '_HIP']] = lying ? { x: 0.6, y: 0.55, z: 0, visibility: 0.9 } : { x: 0.5, y: 0.6, z: 0, visibility: 0.9 };
        if (!lying) landmarks[P[side + '_WRIST']] = { x: 0.5, y: 0.2, z: 0, visibility: 0.9 };
    }
    const a = {};
    for (const [k, v] of Object.entries(angles)) { a['LEFT_' + k] = v; a['RIGHT_' + k] = v; }
    return { angles: a, landmarks, view: { view }, width: W, height: H };
}

test('深蹲、弓箭步：太淺又不到 0.8 秒的不算（換姿勢：倒數完轉身、兩下之間很快的小蹲；10/20 實測）；蹲得深的快速深蹲照樣算', () => {
    for (const id of ['squat', 'lunge']) {
        const counter = WORKOUTS[id].create();
        let t = 0;
        const pose = id === 'squat' ? squatPose : (knee, view) => fakePose({ KNEE: knee, HIP: knee }, view);
        const run = (knee, ms) => { for (let e = 0; e < ms; e += 33) counter.update(pose(knee, 'side'), t += 33); };
        run(175, 600);
        run(120, 300); run(175, 600);     // 0.3 秒的小蹲：不算（不到 0.5 秒，本來就不算）
        assert.equal(counter.reps.length, 0, id + ' 0.3 秒');
        run(120, 600); run(175, 600);     // 約 0.6 秒、太淺（實測多算的那幾下 0.55～0.62 秒、膝蓋 129～139°）：不算
        assert.equal(counter.reps.length, 0, id + ' 太淺 0.6 秒');
        run(120, 1000); run(175, 600);    // 1 秒、太淺（實測最快的真的一下 1.02 秒）：算，標太淺
        assert.equal(counter.reps.length, 1, id + ' 太淺 1 秒');
        assert.equal(counter.reps[0].depth, 'shallow');
        run(80, 600); run(175, 600);      // 0.6 秒、蹲得深（快速深蹲）：算
        assert.equal(counter.reps.length, 2, id + ' 深 0.6 秒');
        // 很快的小蹲、站起來時被判斷成正面：一樣不算（正面拍時也用同一個規則）
        run(120, 550);
        for (let e = 0; e < 1200; e += 33) counter.update(pose(175, 'front'), t += 33);
        run(175, 600);
        assert.equal(counter.reps.length, 2, id + ' 正面站起來的小蹲');
    }
    // 伏地挺身不受影響：實測故意屁股太高時一下只要 0.67 秒
    const push = WORKOUTS.pushup.create();
    let t = 0;
    const run = (elbow, ms) => { for (let e = 0; e < ms; e += 33) push.update(fakePose({ ELBOW: elbow }, 'side', true), t += 33); };
    run(170, 600); run(100, 600); run(170, 400);
    assert.equal(push.reps.length, 1, '伏地挺身 0.6 秒的一下照樣算');
});

test('伏地挺身：做完起身（已經不是趴著）轉成正面、手撐一下地，不算一下；之後趴回去做的照樣算（10/20 實測）', () => {
    const counter = WORKOUTS.pushup.create();
    let t = 0;
    const run = (elbow, view, lying, ms) => { for (let e = 0; e < ms; e += 33) counter.update(fakePose({ ELBOW: elbow }, view, lying), t += 33); };
    run(170, 'side', true, 600);
    run(85, 'side', true, 800);
    run(170, 'side', true, 600);
    assert.equal(counter.reps.length, 1);
    run(110, 'side', true, 300);       // 起身前手肘彎一下（還算趴著）
    run(160, 'front', false, 1000);    // 站起來、面對鏡頭：以前這裡算成一下
    assert.equal(counter.reps.length, 1, '起身不算');
    run(170, 'side', true, 1000);      // 趴回去
    run(85, 'side', true, 800);
    run(170, 'side', true, 600);
    assert.equal(counter.reps.length, 2, '趴回去做的照樣算');
    assert.ok(Math.abs(counter.reps[1].min - 85) < 1 && counter.reps[1].end - counter.reps[1].start < 2, '第二下是新的一下（不是起身前那一下接著算）');
});

test('棒式的錯誤：做完起身時屁股翹起來不記；中途屁股翹高又放下來、塌腰都記（10/20 實測：做對的那組被記成屁股太高）', () => {
    const flat = demoLandmarks('plank', 0);
    const shift = dy => flat.map((p, i) => (i === P.LEFT_HIP || i === P.RIGHT_HIP ? { ...p, y: p.y + dy } : p));
    const piked = shift(-0.08), sagged = shift(0.06);
    const up = flat.map(p => ({ ...p, x: 0.5 + (p.y - 0.5) * 0.75, y: 0.5 - (p.x - 0.5) * 1.333 }));
    const session = steps => {
        const pipeline = new PosePipeline(), tracker = new WorkoutTracker('plank');
        let t = 0;
        for (const [lm, sec] of steps) for (let i = 0; i < sec * 30; i++) tracker.update(pipeline.process(lm, t += 33, W, H), t);
        return tracker.items;
    };
    // 撐 10 秒 → 屁股翹起來 2 秒 → 起身：這一次沒有錯誤（以前記成屁股太高）
    let holds = session([[flat, 10], [piked, 2], [up, 4]]);
    assert.equal(holds.length, 1);
    assert.deepEqual(holds[0].errors, [], '起身前屁股翹起來不記');
    // 撐 5 秒 → 屁股翹高 3 秒 → 放下來再撐 5 秒 → 起身：記屁股太高，也有最嚴重的數字
    holds = session([[flat, 5], [piked, 3], [flat, 5], [up, 4]]);
    assert.deepEqual(holds[0].errors, ['pike']);
    assert.ok(holds[0].peaks.pike > 0, JSON.stringify(holds[0].peaks));
    // 塌腰 3 秒（髖部角度還夠大時照樣計時）→ 記塌腰
    holds = session([[flat, 3], [sagged, 3], [flat, 3], [up, 4]]);
    assert.deepEqual(holds[0].errors, ['sag']);
    // 趴下準備時屁股先翹著（還沒一直線過）→ 放下來撐：不記（在調整姿勢）
    holds = session([[piked, 3], [flat, 8], [up, 4]]);
    assert.deepEqual(holds[0].errors, [], '開始前的紅字還沒消失也不記');
});

test('棒式：趴好就算開始這一次、一直線才計時；整次都沒一直線也記一次（0 秒＋錯誤）；趴不到 3 秒的不記（10/22）', () => {
    const flat = demoLandmarks('plank', 0);
    const piked = flat.map((p, i) => (i === P.LEFT_HIP || i === P.RIGHT_HIP ? { ...p, y: p.y - 0.08 } : p));
    const up = flat.map(p => ({ ...p, x: 0.5 + (p.y - 0.5) * 0.75, y: 0.5 - (p.x - 0.5) * 1.333 }));
    const session = steps => {
        const pipeline = new PosePipeline(), tracker = new WorkoutTracker('plank');
        let t = 0, shown = 0;
        for (const [lm, sec] of steps) for (let i = 0; i < sec * 30; i++) shown = tracker.update(pipeline.process(lm, t += 33, W, H), t).count.seconds;
        return { holds: tracker.items, shown };
    };
    // 10/20 受測者 B 故意屁股太高 10 秒：以前一直沒開始，紀錄裡沒有；現在記一次 0 秒＋屁股太高
    let { holds, shown } = session([[up, 1], [piked, 10], [up, 4]]);
    assert.equal(holds.length, 1, '屁股一直翹著也記一次');
    assert.equal(holds[0].seconds, 0, '沒有一直線不計時');
    assert.deepEqual(holds[0].errors, ['pike']);
    assert.ok(holds[0].peaks.pike > 0, JSON.stringify(holds[0].peaks));
    // 屁股翹著時畫面上的秒數停在 0
    ({ holds, shown } = session([[piked, 5]]));
    assert.equal(shown, 0);
    // 趴不到 3 秒就起來：不記（不管有沒有一直線）
    assert.equal(session([[flat, 2], [up, 4]]).holds.length, 0, '一直線 2 秒');
    assert.equal(session([[piked, 2], [up, 4]]).holds.length, 0, '屁股翹著 2 秒');
    // 一直線 10 秒：和以前一樣
    ({ holds } = session([[flat, 10], [up, 4]]));
    assert.equal(holds.length, 1);
    assert.ok(Math.abs(holds[0].seconds - 10) < 0.6, '撐 ' + holds[0].seconds);
    assert.deepEqual(holds[0].errors, []);
});

// 12/28 用 7 個模擬的人排練錄影日的「故意做錯」：從地上撐起來一定會「經過」一直線，之後一直翹著、塌著，
//   以前只看第一次到最後一次一直線之間，就只看了那 0.1 秒，後面 10 秒全部沒看：錯得越誇張越抓不到
test('棒式：一直線只是經過，之後（或之前）一直翹著、塌著的，那一段才是這一次的樣子；準備、起身照樣不算', () => {
    const flat = demoLandmarks('plank', 0);
    const shift = dy => flat.map((p, i) => (i === P.LEFT_HIP || i === P.RIGHT_HIP ? { ...p, y: p.y + dy } : p));
    const piked = shift(-0.12), sagged = shift(0.12);
    const up = flat.map(p => ({ ...p, x: 0.5 + (p.y - 0.5) * 0.75, y: 0.5 - (p.x - 0.5) * 1.333 }));
    // stop：最後不起身，直接按停止（tracker.interrupt）
    const session = (steps, stop = false) => {
        const pipeline = new PosePipeline(), tracker = new WorkoutTracker('plank');
        let t = 0;
        for (const [lm, sec] of steps) for (let i = 0; i < sec * 30; i++) tracker.update(pipeline.process(lm, t += 33, W, H), t);
        if (stop) tracker.interrupt();
        assert.equal(tracker.items.length, 1, JSON.stringify(steps.map(s => s[1])));
        const [item] = tracker.items;
        // 規則說有這種錯，AI 看的數字也要超過門檻；沒有這種錯就不能超過（同一段、同一把尺）
        assert.equal(item.errors.includes('pike'), item.features.pike > bendDegrees(PIKE), '屁股太高：' + JSON.stringify([item.errors, item.features]));
        assert.equal(item.errors.includes('sag'), item.features.sag > bendDegrees(SAG), '塌腰：' + JSON.stringify([item.errors, item.features]));
        for (const id of item.errors) assert.ok(item.peaks[id] > 0, id + JSON.stringify(item.peaks));
        return item.errors;
    };
    for (const stop of [true, false]) {
        const end = stop ? [] : [[up, 4]];
        assert.deepEqual(session([[up, 1], [flat, 0.2], [piked, 10], ...end], stop), ['pike'], '撐起來經過一直線，之後屁股翹著 10 秒');
        assert.deepEqual(session([[up, 1], [piked, 0.5], [flat, 0.2], [sagged, 10], ...end], stop), ['sag'], '撐起來時屁股先翹、經過一直線，之後塌腰 10 秒：只有塌腰');
        assert.deepEqual(session([[flat, 3], [piked, 8], ...end], stop), ['pike'], '一直線 3 秒，之後翹了 8 秒');
    }
    assert.deepEqual(session([[piked, 10], [flat, 0.2], [up, 4]]), ['pike'], '翹著 10 秒，放下來時經過一直線');
    assert.deepEqual(session([[piked, 1], [flat, 0.2], [sagged, 10], [flat, 0.2], [piked, 1.5], [up, 4]]), ['sag'], '前後都經過一直線：起身的翹高不算');
    // 做對的：準備、起身照樣不算
    assert.deepEqual(session([[piked, 2.4], [flat, 3.2], [piked, 2.4], [up, 4]]), [], '只撐 3 秒、準備和起身各 2.4 秒');
    assert.deepEqual(session([[piked, 6], [flat, 10], [piked, 2], [up, 4]]), [], '準備了 6 秒才撐好');
    assert.deepEqual(session([[flat, 10], [piked, 5], [up, 4]]), [], '撐完 10 秒，趴著休息時屁股翹著 5 秒');
});

test('棒式面對手機：人還站著時說怎麼開始，趴著才說「請側身」；看不出來時，這次已經撐過了就當作站起來了', () => {
    const run = (up, done) => {
        const timer = new HoldTimer({ position: () => '趴下撐好', good: () => false, frontPrompt: '請側身', upright: () => up }), pose = { view: { view: 'front' } };
        if (done) timer.holds.push({ n: 1, seconds: 10 });
        let out = null;
        for (let t = 0; t <= 1000; t += 100) out = timer.update(pose, t);
        return [out.prompt, out.promptKind];
    };
    assert.deepEqual(run(true, false), ['趴下撐好', '']);
    assert.deepEqual(run(false, false), ['請側身', 'warn']);
    assert.deepEqual(run(null, false), ['請側身', 'warn']);
    assert.deepEqual(run(null, true), ['趴下撐好', '']);
});
