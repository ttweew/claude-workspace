// 專家評分（12/24，rate.html）：請懂運動的人看影片，一下一下按做對或哪裡錯，再和網站比（docs/benchmark.md「證據：三種考法」）
// 為什麼要：「提示有沒有用」的對錯是網站自己算的，等於自己考、自己改考卷；Kaia 的研究也是請 3 位專家看影片當標準答案
//   （Luna 等人 2021，docs/final-report.md 的 [15]）
// 這裡只有「評分檔長什麼樣子」：按得到哪些、看檔名是誰的第幾組、每位專家的順序不一樣、讀寫檔案。怎麼比在 js/data/expert-report.js
import { FORM_RULES } from '../analysis/form.js';
import { isWorkout, WORKOUTS } from '../analysis/workouts.js';
import { subjectCode } from './test-mode.js';

export const RATING_FORMAT = 'ai-sport-ratings';
export const RATING_MAX = { videos: 500, marks: 200 };   // 被改過的檔案不會讓網頁跑很久

// 評得了的動作：一下一下的（棒式沒有「一下」）
export const RATE_WORKOUTS = Object.keys(WORKOUTS).filter(id => WORKOUTS[id].kind === 'reps');

// 每做完一下按一個：做對、太淺、網站也看得出來的那幾種錯、其他錯（那篇研究的專家另外寫了 8 種清單上沒有的）
//   只選最要緊的一個：一下有兩種錯時，專家說要先改的那一種
const DEEP = { squat: '太淺', lunge: '太淺', pushup: '下得不夠低' };
export function rateChoices(workoutId) {
    if (!RATE_WORKOUTS.includes(workoutId)) return [];
    return [{ id: 'good', name: '做對' }, { id: 'shallow', name: DEEP[workoutId] },
        ...FORM_RULES[workoutId].map(r => ({ id: r.id, name: r.short })), { id: 'other', name: '其他錯' }];
}
export const rateName = (workoutId, id) => (rateChoices(workoutId).find(c => c.id === id) || { name: '' }).name;

// 評分前要看的標準：什麼算做對（和網站同一個標準，docs/standards.md）；專家之間看法才不會差太多
export const RATE_STANDARD = {
    squat: '做對：蹲到大腿差不多和地面平行，上身沒有太往前倒，腳跟踩著。',
    lunge: '做對：後腳膝蓋靠近地面，上身挺直，前腳膝蓋沒有推過腳尖太多。',
    pushup: '做對：胸口下到快碰到地，頭到腳一直線，腰沒有往下沉、屁股沒有翹高。'
};

// 檔名看得出是誰的第幾組：A1、a-3、B2_1（代號 B2 的第 1 組）、或網站自己的檔名 test_A_squat_try3_…；看不出來是 null
export function videoWho(fileName) {
    const name = String(fileName).split(/[\\/]/).pop().replace(/\.[^.]*$/, '').trim();
    const own = /^test_([A-Z0-9]{1,8})_[a-z]+_try([123])(?:_|$)/.exec(name);
    if (own) return { subject: own[1], trial: Number(own[2]) };
    const m = /^([A-Za-z0-9]{1,8}?)[-_ ]?([123])$/.exec(name);
    return m ? { subject: m[1].toUpperCase(), trial: Number(m[2]) } : null;
}

// 每位專家看的順序都不一樣，同一位每次打開都一樣（才接得下去）：照代號洗牌。不讓人從順序猜出哪一段是前測、哪一段是後測
export function shuffled(n, code) {
    let s = 7;
    for (const ch of 'order|' + code + '|' + n) s = (s * 31 + ch.codePointAt(0)) % 2147483647;
    const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    random(); random();
    const list = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
}

// 同一個影片檔：名字、大小都一樣（關掉再打開要接著評；也用來對出不同專家評的是同一段）
export const videoKey = v => v.name + '|' + v.size;

// 評分檔。videos：[{ name, size, marks: [{ t（影片的第幾秒）, label }] }]
export function ratingText({ rater, workout, videos }) {
    return JSON.stringify({
        format: RATING_FORMAT, version: 1, rater, workout, savedAt: new Date().toISOString(),
        videos: videos.map(v => ({ name: v.name, size: v.size, marks: [...v.marks].sort((a, b) => a.t - b.t).map(m => ({ t: Math.round(m.t * 100) / 100, label: m.label })) }))
    }, null, 1);
}

// 是不是評分檔（實測報表一次讀很多種檔案，先看開頭）
export const looksLikeRatings = text => typeof text === 'string' && text.slice(0, 200).includes('"' + RATING_FORMAT + '"');

// 讀評分檔：外面來的檔案可能被改過，每一個欄位都比對；不對的丟出錯誤，說得出哪裡不對
export function readRatings(text) {
    const bad = why => { throw new Error('評分檔' + why); };
    let d;
    try { d = JSON.parse(text); } catch (err) { bad('不完整或格式不正確'); }
    if (!d || typeof d !== 'object' || d.format !== RATING_FORMAT) bad('格式不正確');
    const rater = subjectCode(d.rater);
    if (!rater || rater !== d.rater) bad('的評分者代號不正確');
    if (!isWorkout(d.workout) || !RATE_WORKOUTS.includes(d.workout)) bad('的動作不正確');
    if (!Array.isArray(d.videos) || !d.videos.length || d.videos.length > RATING_MAX.videos) bad('裡沒有影片');
    const labels = new Set(rateChoices(d.workout).map(c => c.id));
    const videos = d.videos.map(v => {
        if (!v || typeof v !== 'object' || typeof v.name !== 'string' || !v.name || v.name.length > 300 || !Array.isArray(v.marks) || v.marks.length > RATING_MAX.marks) bad('有一段影片的資料壞掉了');
        const marks = v.marks.map(m => {
            if (!m || typeof m !== 'object' || typeof m.t !== 'number' || !Number.isFinite(m.t) || m.t < 0 || !labels.has(m.label)) bad('有一下的資料壞掉了');
            return { t: m.t, label: m.label };
        }).sort((a, b) => a.t - b.t);
        return { name: v.name, size: Number.isFinite(v.size) ? v.size : 0, marks, who: videoWho(v.name) };
    });
    return { rater, workout: d.workout, savedAt: Date.parse(d.savedAt) || 0, videos };
}
