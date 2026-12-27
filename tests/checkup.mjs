// 動作體檢的模擬的人（12/24）：側面深蹲 5 下 → 轉過來面對手機深蹲 5 下 → 轉回側面弓箭步 6 下 → 趴下撐棒式
//   tests/checkup.test.mjs、tests/browser/checkup.test.mjs 用同一段
import { between, crouch, ease, film, FRAME, hump, lunge, lyingAt, plank, squat } from './person.mjs';
import { CheckRun } from '../js/analysis/checkup.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';

const lerp = (a, b, u) => a + (b - a) * u;
export const SPOT = { x: 0, z: 2.6 };
// n：側面深蹲幾下；cave：面對手機的每一下各往內夾幾公尺；deep：深蹲膝蓋彎到幾度；weak：弓箭步右腳在前淺幾公尺；hold：棒式撐幾秒；legs：弓箭步每一下哪隻腳在前；wrong：先忘了轉身，側面多做幾下
export function checkScript({ n = 5, cave = [0, 0, 0, 0, 0], deep = 58, weak = 0, hold = 32, wrong = 0, lean = null, legs = 'RLRLRL' } = {}) {
    const stand = (sec, yaw = 0) => [sec, () => ({ pose: squat(), ...SPOT, yaw })];
    const turn = (from, to) => [0.9, u => ({ pose: squat(), ...SPOT, yaw: lerp(from, to, ease(u)) })];
    const down = (yaw, c = 0) => [[2.6, u => ({ pose: squat({ knee: lerp(174, deep, hump(u)), cave: c * hump(u), lean: lean === null ? null : lean * hump(u) }), ...SPOT, yaw })], stand(0.4, yaw)];
    const step = leg => [[2.8, u => ({ pose: lunge({ u: hump(u), step: hump(u), front: leg === 'L' ? 'LEFT' : 'RIGHT', drop: leg === 'L' ? 0.33 : 0.33 - weak }), ...SPOT, yaw: 0 })], stand(0.4)];
    const floor = lyingAt(2.6), move = (sec, a, b) => [sec, u => ({ pose: between(a, b, ease(u)), ...floor })];
    return [
        stand(4), ...Array.from({ length: n + wrong }, () => down(0)).flat(), turn(0, 90), stand(0.6, 90),
        ...cave.flatMap(c => down(90, c)), turn(90, 0), stand(0.6),
        ...[...legs].flatMap(step),
        move(0.8, squat(), crouch()), move(0.8, crouch(), plank()), [hold, () => ({ pose: plank(), ...floor })],
        move(0.8, plank(), crouch()), move(0.8, crouch(), squat()), stand(6)
    ];
}

// 照首頁的做法一格一格跑（js/pages/main.js）：回傳 { run（量到的）, said（方向不對、停住時講的）, at（每一項在第幾秒做完） }
export function runCheck(script, phone) {
    const { frames } = film(script, phone), pipe = new PosePipeline(), run = new CheckRun(), said = [], at = [];
    let tracker = new WorkoutTracker(run.step.workout);
    run.introduced = true;
    for (const f of frames) {
        if (run.finished) break;
        const pose = pipe.process(f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), f.t, FRAME.w, FRAME.h);
        const tracked = tracker.update(run.counting(pose, f.t) ? pose : null, f.t), count = tracked.count, hold = run.step.workout === 'plank';
        if (tracked.done && !run.counts(tracked.done)) { if (run.wrongView(tracked.done)) said.push(run.refuse()); tracker.undo(tracked); }
        const one = tracked.done || count.missed, wrong = count.missed ? run.miss(count.missed) : '';
        if (wrong) said.push(wrong);
        let done = hold ? count.seconds >= run.step.goal || (count.hold && run.stopped(count.hold)) : one && run.reached(run.step.workout, count.reps, tracker.items);
        if (one && !done && run.more(count.reps)) said.push(run.more(count.reps));
        const stuck = done ? null : run.idle(f.t, !!pose, hold ? count.lying === true : count.state === 'down' || count.state === 'squat', hold ? tracker.items.length : run.tries(tracker.items.length));
        if (stuck && stuck.say) said.push(stuck.say);
        if (stuck && stuck.next) done = true;
        if (!done) continue;
        if (hold && tracker.counter.current) tracker.interrupt();
        run.record(tracker.items);
        at.push(Math.round(f.t / 1000));
        run.advance(f.t);
        if (run.step) tracker = new WorkoutTracker(run.step.workout);
    }
    return { run, said, at };
}
