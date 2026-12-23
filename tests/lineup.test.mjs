// 雙人對戰開賽前（12/23，js/analysis/lineup.js）：用模擬的兩個人（tests/person.mjs）照真的用法走一遍
//   在手機旁邊按開始 → 走到定位 → 站好 → 倒數 → 比賽；手機橫放、每秒 12 格（手機跑 YOLO 大概的速度）
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../js/analysis/battle.js';
import { Lineup, LINEUP, SAY, needWords } from '../js/analysis/lineup.js';
import { squat, lunge, pushup, walk, between, hump, ease, shoot, PHONES, WIDE } from './person.mjs';

const FPS = 12;
// 雜訊：可以重現的亂數（約 1.5 個像素）；YOLO 沒有腳跟、腳尖、手指
let seed = 5;
const uni = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rnd = () => Math.sqrt(-2 * Math.log(uni() + 1e-12)) * Math.cos(2 * Math.PI * uni());
const NO_YOLO = new Set([1, 3, 4, 6, 9, 10, 17, 18, 19, 20, 21, 22, 29, 30, 31, 32]);
function seen(at, phone) {
    const landmarks = shoot(at.pose, at, phone, { frame: WIDE }).map(([x, y, , v], i) => ({ x: x + rnd() * 1.5 / WIDE.w, y: y + rnd() * 1.5 / WIDE.h, z: 0, visibility: NO_YOLO.has(i) ? 0 : v }));
    const ok = landmarks.filter(q => q.visibility > 0.5);
    if (ok.length < 4) return null;
    const xs = ok.map(q => q.x), ys = ok.map(q => q.y);
    return { landmarks, box: [Math.max(0, Math.min(...xs) - 0.012), Math.max(0, Math.min(...ys) - 0.035), Math.min(1, Math.max(...xs) + 0.012), Math.min(1, Math.max(...ys) + 0.035)] };
}
const heading = (a, b) => Math.atan2(-(b.z - a.z), b.x - a.x) * 180 / Math.PI;
// 一個人：leave 秒後從手機旁邊 near 走到 x、離手機 d 公尺，轉成側面；go 之後 0.35 秒開始做，每下 sec 秒
function player({ near, x, d = 3, leave, sec, workout = 'squat', yaw = 0 }) {
    const lying = workout === 'pushup', place = { x: x - (lying ? 0.65 : 0), z: d }, dist = Math.hypot(place.x - near.x, place.z - near.z) / 1.1, away = heading(near, place), down = lying ? 1.6 : 0;
    const top = lying ? pushup() : squat(), arrive = leave + 1.4 + dist + down;
    let began = null;
    const at = (t, go) => {
        let u = t - leave;
        if (u < 0) return { pose: squat(), ...near, yaw: 90 };
        if (u < 0.7) return { pose: walk(u * 6, 0.4), ...near, yaw: 90 + (((away - 90 + 540) % 360) - 180) * u / 0.7 };
        u -= 0.7;
        if (u < dist) return { pose: walk(u * 6), x: near.x + (place.x - near.x) * u / dist, z: near.z + (place.z - near.z) * u / dist, yaw: away };
        u -= dist;
        if (u < 0.7) return { pose: walk(u * 6, 0.4), ...place, yaw: away + (((yaw - away + 540) % 360) - 180) * u / 0.7 };
        u -= 0.7;
        if (u < down) return { pose: between(squat(), top, ease(u / down)), ...place, yaw };
        if (began === null && go !== null && t >= go + 0.35) began = t;
        const k = began === null ? 0 : (t - began) / sec, v = hump(k % 1);
        at.done = Math.floor(k + 0.3);   // 快站直時網站就會算一下
        return { pose: began === null ? top : workout === 'squat' ? squat({ knee: 174 - 92 * v }) : lying ? pushup({ bend: v }) : lunge({ u: v, step: v, front: Math.floor(k) % 2 ? 'LEFT' : 'RIGHT' }), ...place, yaw };
    };
    return { at, arrive };
}
const pair = (workout, { d, leave = [1.2, 1.6] } = {}) => {
    const gap = workout === 'pushup' ? 0.95 : 0.75;
    return [player({ near: { x: -0.15, z: 0.5 }, x: -gap, d, leave: leave[0], sec: 2.2, workout }), player({ near: { x: 0.55, z: 1 }, x: gap, d, leave: leave[1], sec: 2.6, workout })];
};
// 從按開始跑到分出勝負（或 maxS 秒）；change(t, [左, 右]) 可以改這一格的人
function play(workout, { d = 3, leave, phone = PHONES.椅子上, maxS = 45, change = (t, p) => p } = {}) {
    seed = 5;
    const [L, R] = pair(workout, { d, leave }), battle = new Battle(workout, 5), lineup = new Lineup(battle), log = [];
    let go = null, r = null;
    for (let i = 0; i / FPS < maxS && !battle.winner; i++) {
        const t = i / FPS, people = change(t, [L.at(t, go), R.at(t, go)]).map(p => p && seen(p, phone)).filter(Boolean);
        battle.update(t * 1000, people, WIDE.w, WIDE.h);
        if (go !== null) continue;
        r = lineup.update(t * 1000);
        if (r.event) log.push({ t, ...r });
        if (r.event === 'go') {
            go = t;
            battle.start(t * 1000);
        }
    }
    return { battle, go, log, last: r, arrive: Math.max(L.arrive, R.arrive), done: { left: L.at.done, right: R.at.done } };
}

test('照真的用法：兩個人都走到定位、停下來了才倒數；倒數 3、2、1 之後才開始；次數都對、贏家對', () => {
    for (const [workout, d] of [['squat', 3], ['lunge', 3], ['pushup', 3], ['squat', 4]]) for (const leave of [[1.2, 1.6], [6, 1.5]]) {
        const { battle, go, log, arrive, done } = play(workout, { d, leave }), name = [workout, d + ' 公尺', '出發 ' + leave].join(' ');
        const first = log.find(e => e.event === 'count');
        assert.ok(first.t > arrive, name + '：站好（' + arrive.toFixed(1) + ' 秒）之後才倒數（' + first.t.toFixed(1) + ' 秒）');
        assert.ok(go - arrive < 7, name + '：站好以後不用等太久，' + (go - arrive).toFixed(1) + ' 秒');
        assert.deepEqual(log.slice(-4).map(e => e.event + (e.count ?? '')), ['count3', 'count2', 'count1', 'go'], name);
        assert.equal(battle.winner, 'left', name);
        assert.deepEqual([battle.players.left.count, battle.players.right.count], [done.left, done.right], name + '：和真的做的一樣');
    }
});

test('腳在畫面外：一直請他往後退，不會開始（以前弓箭步兩個人都做完 5 下，一下都沒數）', () => {
    for (const workout of ['squat', 'lunge']) {
        const { go, last } = play(workout, { d: 2.5, phone: PHONES.桌上, maxS: 20 });
        assert.equal(go, null, workout);
        assert.deepEqual([last.shown.left.say, last.shown.right.say], [SAY.feet, SAY.feet]);
        assert.equal(needWords(last.shown), '兩位，往後退，拍到腳');
    }
});

test('伏地挺身：還站著時說「趴下，手撐好」', () => {
    const up = play('pushup', { maxS: 12, change: (t, [l, r]) => [{ ...l, pose: squat() }, r] });
    assert.equal(up.go, null);
    assert.equal(up.last.shown.left.say, SAY.lie);
    assert.equal(up.last.shown.right.ok, true);
    assert.equal(needWords(up.last.shown), '左邊，趴下，手撐好');
});

test('倒數中：先蹲下去是偷跑、走出畫面不算，都重新來；AI 漏掉 0.3 秒照常倒數', () => {
    const start = play('squat').log.find(e => e.event === 'count').t;
    const early = play('squat', { change: (t, [l, r]) => [l, t > start + 1 && t < start + 2 ? { ...r, pose: squat({ knee: 100 }) } : r] }).log.find(e => e.event === 'cancel');
    assert.deepEqual([early.why, early.side], ['early', 'right']);
    const away = play('squat', { change: (t, [l, r]) => [t > start + 1 && t < start + 3 ? null : l, r] }).log;
    assert.deepEqual([away.find(e => e.event === 'cancel').why, away.find(e => e.event === 'cancel').side], ['away', 'left']);
    assert.equal(away.at(-1).event, 'go', '回來站好之後會再倒數');
    const blink = play('squat', { change: (t, [l, r]) => [t > start + 1 && t < start + 1.3 ? null : l, r] }).log;
    assert.ok(!blink.some(e => e.event === 'cancel'));
});

test('只差站得有點遠：等 6 秒就照他們的意思開始；畫面上的字要穩，點跳一格不會閃', () => {
    const far = play('squat', { d: 5.8, maxS: 40 });
    assert.ok(far.go !== null, '數得到就讓他們比');
    assert.ok(far.go - far.arrive > LINEUP.giveUpMs / 1000, '先請他們往前一點：' + (far.go - far.arrive).toFixed(1));
    assert.ok(far.log.some(e => e.shown.left.say === SAY.near));
    // 站好之後，有 3 格（0.25 秒）突然少了腳：字不換；真的少了腳（一直看不到）才換
    const says = new Set();
    seed = 5;
    const battle = new Battle('squat', 5), lineup = new Lineup(battle), at = x => ({ pose: squat(), x, z: 3, yaw: 0 });
    let last = '';
    for (let i = 0; i < 70; i++) {
        const people = [at(-0.75), at(0.75)].map(p => seen(p, PHONES.椅子上));
        if ((i >= 25 && i < 28) || i >= 45) for (const k of [27, 28]) people[0].landmarks[k] = { ...people[0].landmarks[k], y: 1.2, visibility: 0.1 };
        battle.update(i * 1000 / FPS, people, WIDE.w, WIDE.h);
        last = lineup.update(i * 1000 / FPS).shown.left.say;
        if (i > 20 && i < 45) says.add(last);
    }
    assert.deepEqual([...says], [SAY.ok]);
    assert.notEqual(last, SAY.ok, '一直看不到腳：字要換');
});

test('語音那一句：差一樣的說「兩位」、不一樣的各說各的、都站好了不說', () => {
    const s = (say, ok = false) => ({ ok, say });
    assert.equal(needWords({ left: s(SAY.away), right: s(SAY.away) }), '兩位，站進畫面');
    assert.equal(needWords({ left: s(SAY.back), right: s(SAY.ok, true) }), '左邊，往後退');
    assert.equal(needWords({ left: s(SAY.stand), right: s(SAY.away) }), '左邊，站直。右邊，站進畫面');
    assert.equal(needWords({ left: s(SAY.ok, true), right: s(SAY.ok, true) }), '');
    assert.equal(needWords({ left: s(SAY.wait), right: s(SAY.ok, true) }), '', '偵測中：再等一下，不用說');
});
