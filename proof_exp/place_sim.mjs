// 12 種擺法 × 手機往後仰幾度：模擬的人各做 5 下，數到幾下、每一下什麼時候
import { pathToFileURL } from 'node:url';
const root = process.argv[2], show = process.argv[3] || '';
const m = p => import(pathToFileURL(root + '/' + p).href);
const { film, FRAME, WIDE, hump, squat, pushup, lyingAt } = await m('tests/person.mjs');
const { analyzeRecording, parseRecording } = await m('js/data/replay-core.js');
const YAW = { side: 0, diag: 45, front: 90 };
async function run(workout, angle, cm, pitch, frame = WIDE, h = 0.1) {
    const d = cm / 100, at = workout === 'pushup' ? lyingAt(d, YAW[angle]) : { x: 0, z: d, yaw: YAW[angle] };
    const top = workout === 'pushup' ? pushup() : squat();
    const still = s => [s, () => ({ pose: top, ...at })];
    const rep = [2.4, u => ({ pose: workout === 'pushup' ? pushup({ bend: hump(u) }) : squat({ knee: 174 - 116 * hump(u) }), ...at })];
    const rec = film([still(2.5), ...Array.from({ length: 5 }, () => [rep, still(0.3)]).flat(), still(1.5)], { h, pitch }, { frame, workout });
    const seen = rec.frames[10].landmarks.filter(p => p[3] > 0.5).length;
    const r = await analyzeRecording(parseRecording(JSON.stringify(rec)), frame.w, frame.h, { workout });
    return { n: r.reps.length, seen, at: r.reps.map(x => x.start.toFixed(1)), front: r.reps.filter(x => x.front).length };
}
for (const workout of ['squat', 'pushup']) for (const [name, frame] of [['橫放', WIDE], ['直放', FRAME]]) for (const pitch of (process.env.PITCH || "0,12,20,30").split(",").map(Number)) {
    console.log('== ' + workout + ' ' + name + ' 往後仰 ' + pitch + '°');
    for (const angle of ['side', 'diag', 'front']) {
        const out = [];
        for (const cm of [90, 180, 200, 360]) { const r = await run(workout, angle, cm, pitch, frame); out.push(r.n + '下(看到' + r.seen + '點' + (r.front ? ',正面' + r.front : '') + ')' + (show ? r.at.join('/') : '')); }
        console.log('  ' + angle.padEnd(6) + out.join('  '));
    }
}
