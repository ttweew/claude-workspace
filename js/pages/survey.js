// 試用問卷頁（survey.html，12/27）：先自己用一次 → 回答 → 傳給找他來的人；找人來的人貼上大家的結果，馬上算平均
// 題目、計分、傳出去的文字在 js/data/survey.js。答到一半存在這台裝置（去做深蹲再回來，答案要還在），不上傳
import { setupOffline } from '../platform/offline.js';
import { describeDevice } from '../platform/support.js';
import { loadHistory } from '../analysis/session.js';
import { shareOrCopy } from '../ui/share.js';
import { copyText } from '../ui/copy.js';
import { ASKS, HEAD, NOTE_MAX, SUS, SUS_ENDS, readSurveys, recentWork, surveyLines, surveySummary, surveyText, unanswered } from '../data/survey.js';

const $ = id => document.getElementById(id);
const KEY = 'surveyDraft';
const EARLIER_MS = 2 * 3600 * 1000;        // 先做完深蹲才打開這一頁的人：兩小時內做的也算
// LINE 看到網址有這個參數，會改用 Safari、Chrome 打開：在 LINE 自己的瀏覽器裡開不了鏡頭
const LINK = 'https://ttweew.github.io/claude-workspace/survey.html?openExternalBrowser=1';

// 編號：同一份傳兩次時只算一次。不用 0、1、I、O（唸給別人聽會弄錯）
function newCode() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return [...crypto.getRandomValues(new Uint8Array(4))].map(v => letters[v % letters.length]).join('');
}
// since：這個時間以後做的運動才算他的；sent、sentAt：這一份傳出去的文字、時間（還沒傳是空字串）；last：上一份傳出去的，沒傳成功可以再傳一次
const blank = (since, last = '') => ({ code: newCode(), since, asks: {}, sus: Array(SUS.length).fill(null), note: '', sent: '', sentAt: 0, last });
// 下一位：上一位傳出去以後做的才算他的
const next = v => blank(Number.isFinite(v.sentAt) ? Math.min(v.sentAt, Date.now()) : Date.now(), v.sent);

// 存的答案可能被改過：一項一項比對，看不懂的就當作還沒答
function load() {
    const fresh = blank(Date.now() - EARLIER_MS);
    try {
        const v = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (!v || typeof v !== 'object' || !/^[A-Z0-9]{4}$/.test(v.code)) return fresh;
        // 傳過的那一份不再放回來（12/27）：手機常常自己把分頁關掉，下一位打開會看到上一位的答案，編號也一樣，傳出去就把上一位的蓋掉了
        const old = x => (typeof x === 'string' && x.startsWith(HEAD) && x.length < 2000 ? x : '');
        if (old(v.sent)) return next(v);
        fresh.last = old(v.last);
        for (const a of ASKS) if (v.asks && a.options.includes(v.asks[a.id])) fresh.asks[a.id] = v.asks[a.id];
        fresh.sus = SUS.map((_, i) => (Array.isArray(v.sus) && Number.isInteger(v.sus[i]) && v.sus[i] >= 1 && v.sus[i] <= 5 ? v.sus[i] : null));
        return { ...fresh, code: v.code, since: Number.isFinite(v.since) ? v.since : fresh.since, note: typeof v.note === 'string' ? v.note.slice(0, NOTE_MAX) : '' };
    } catch (err) { return fresh; }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch (err) { /* 不能存（無痕模式）：這次照樣能填 */ } }

let me = load(), phone = '';

// 手機的型號、系統：iPhone 不告訴網頁是哪一支；Android 的 Chrome 問得到型號（識別字串裡的 Android 版本是假的，一律寫 10）
async function phoneName() {
    const d = describeDevice();
    let os = [d.os, d.osVersion].filter(Boolean).join(' '), model = '';
    try {
        const h = await navigator.userAgentData.getHighEntropyValues(['model', 'platformVersion']);
        model = h.model || '';
        if (d.os === 'Android' && h.platformVersion) os = 'Android ' + h.platformVersion.split('.')[0];
    } catch (err) { /* 沒有這個功能（iPhone、Firefox）：只寫系統和瀏覽器 */ }
    return [model, os, d.browser].filter(Boolean).join(' · ');
}

// ---------- 題目 ----------
// 一題：fieldset ＋ 單選。cells：[{ value, text（按鈕上的字）, extra（只唸不顯示） }]
function question(id, legend, cells, picked, onPick, scale) {
    const set = document.createElement('fieldset'), title = document.createElement('legend'), row = document.createElement('div');
    set.id = id;
    set.className = scale ? 'sus' : 'ask';
    title.textContent = legend;
    row.className = 'survey-row';
    for (const c of cells) {
        const label = document.createElement('label'), input = document.createElement('input'), text = document.createElement('span');
        Object.assign(input, { type: 'radio', name: id, value: String(c.value), checked: picked === c.value });
        if (c.extra) input.setAttribute('aria-label', c.text + ' ' + c.extra);
        text.textContent = c.text;
        input.addEventListener('change', () => { set.classList.remove('left'); onPick(c.value); update(); });
        label.append(input, text);
        row.append(label);
    }
    set.append(title, row);
    if (scale) {
        const ends = document.createElement('p');
        ends.className = 'survey-ends';
        ends.setAttribute('aria-hidden', 'true');
        ends.append(...SUS_ENDS.map(t => Object.assign(document.createElement('span'), { textContent: t })));
        set.append(ends);
    }
    return set;
}
function render() {
    const ask = a => question('ask-' + a.id, a.q, a.options.map(o => ({ value: o, text: o })), me.asks[a.id], v => { me.asks[a.id] = v; });
    $('askFirst').replaceChildren(...ASKS.slice(0, 2).map(ask));
    $('susList').replaceChildren(...SUS.map((q, i) => question('sus-' + i, (i + 1) + '. ' + q,
        [1, 2, 3, 4, 5].map(v => ({ value: v, text: String(v), extra: v === 1 ? SUS_ENDS[0] : v === 5 ? SUS_ENDS[1] : '' })), me.sus[i], v => { me.sus[i] = v; }, true)));
    $('askLast').replaceChildren(...ASKS.slice(2).map(ask));
    $('noteInput').value = me.note;
    $('nextBtn').hidden = !me.sent;
    $('lastRow').hidden = !me.last;
    update();
}
const did = () => recentWork(loadHistory(), me.since);
const text = () => surveyText(me, { did: did(), phone });
function update() {
    save();
    const left = unanswered(me).length, d = did();
    $('didNote').textContent = d ? '看到了：你剛才做了' + d + '。接著回答下面的問題' : '做完回到這一頁，這裡會寫你剛才做了什麼';
    $('preview').textContent = left ? '還有 ' + left + ' 題沒答' : text();
}

$('noteInput').addEventListener('input', () => { me.note = $('noteInput').value; update(); });
$('form').addEventListener('submit', async e => {
    e.preventDefault();
    const left = unanswered(me), status = $('sendStatus');
    status.classList.toggle('error', left.length > 0);
    if (left.length) {
        const sets = left.map(x => $(x.kind === 'sus' ? 'sus-' + x.at : 'ask-' + ASKS[x.at].id));
        for (const s of sets) s.classList.add('left');
        status.textContent = '還有 ' + left.length + ' 題沒答，已經幫你捲到第一個';
        sets[0].scrollIntoView({ block: 'center' });
        sets[0].querySelector('input').focus({ preventScroll: true });
        return;
    }
    // 先記成傳過了，再打開分享選單：切到 LINE 時手機可能就把這一頁關掉。自己關掉選單的不算
    const words = text();
    Object.assign(me, { sent: words, sentAt: Date.now() });
    save();
    if (await shareOrCopy(words, $('sendBtn'), status) === 'cancelled') Object.assign(me, { sent: '', sentAt: 0 });
    save();
    $('nextBtn').hidden = !me.sent;
});
$('againBtn').addEventListener('click', () => shareOrCopy(me.last, $('againBtn'), $('againStatus')));
// 換下一位：同一支手機給下一個人填；之前做的運動不算他的
$('nextBtn').addEventListener('click', () => {
    me = next(me);
    $('sendStatus').textContent = '';
    render();
    $('tryTitle').scrollIntoView({ block: 'start' });
});
// 去首頁做完深蹲再回來：把剛才做了幾下寫出來
addEventListener('pageshow', update);
document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });

// ---------- 找人來填的人 ----------
$('linkBtn').addEventListener('click', () => copyText(LINK, $('linkBtn'), $('linkStatus')));
let lines = [];
$('pasteBox').addEventListener('input', () => {
    const { people, bad } = readSurveys($('pasteBox').value), s = surveySummary(people);
    lines = [...surveyLines(s), ...(s ? s.notes.map(n => '意見：' + n) : [])];
    $('hostStatus').textContent = !$('pasteBox').value.trim() ? '' : (people.length ? '讀到 ' + people.length + ' 份' : '沒有讀到問卷的結果：要連「' + '【試用問卷】' + '」那一行一起貼') + (bad ? '；' + bad + ' 份不完整，沒有算' : '');
    $('hostLines').replaceChildren(...lines.map(t => Object.assign(document.createElement('li'), { textContent: t })));
    $('copyLines').hidden = !lines.length;
});
$('copyLines').addEventListener('click', () => copyText(lines.join('\n'), $('copyLines'), $('copyStatus')));

render();
$('result').hidden = false;
phoneName().then(t => { phone = t; update(); });
setupOffline();
