// 試用問卷（12/27，js/data/survey.js）：SUS 的分數、傳出去的文字讀得回來、中間夾著聊天也沒關係、全部的人算平均
import test from 'node:test';
import assert from 'node:assert/strict';
import { ASKS, HEAD, NOTE_MAX, SUS, oneLine, readSurveys, recentWork, surveyLines, surveySummary, surveyText, susScore, unanswered } from '../js/data/survey.js';

const best = [5, 1, 5, 1, 5, 1, 5, 1, 5, 1], worst = best.map(v => 6 - v);
const asks = (over = {}) => ({ done: '有，全部自己來', next: '知道', train: '1～2 天', before: '第一次', ...over });
const person = (code, sus, over = {}, note = '') => ({ code, sus, asks: asks(over), note });

test('SUS 的分數：最好 100、最差 0、一路按同一個答案 50；單數題是好話、雙數題是壞話', () => {
    assert.equal(SUS.length, 10);
    assert.equal(susScore(best), 100);
    assert.equal(susScore(worst), 0);
    for (const v of [1, 2, 3, 4, 5]) assert.equal(susScore(Array(10).fill(v)), 50);
    assert.equal(susScore([4, 2, 5, 1, 4, 2, 5, 1, 4, 2]), 85);
    // 好話多同意一格、壞話少同意一格：都是多 2.5 分
    const mid = Array(10).fill(3);
    for (let i = 0; i < 10; i++) assert.equal(susScore(mid.map((v, k) => (k === i ? v + (i % 2 ? -1 : 1) : v))), 52.5);
    for (const bad of [best.slice(0, 9), [...best, 1], best.map((v, i) => (i ? v : 0)), best.map((v, i) => (i ? v : 6)), best.map(String), null, undefined, [null]]) assert.equal(susScore(bad), null);
});

test('還沒答的照畫面上的順序：前兩題 → 10 題 → 後兩題；選項不是清單裡的當作沒答', () => {
    assert.equal(unanswered({}).length, ASKS.length + SUS.length);
    assert.deepEqual(unanswered({ asks: asks({ next: '隨便寫', before: undefined }), sus: best.map((v, i) => (i === 3 ? null : v)) }),
        [{ kind: 'ask', at: 1 }, { kind: 'sus', at: 3 }, { kind: 'ask', at: 3 }]);
    assert.deepEqual(unanswered({ asks: asks(), sus: best }), []);
});

test('剛才做了什麼：打開問卷以後做的才算；有深蹲寫深蹲，做兩次以後面那次為準', () => {
    const rep = (workout, count, date) => ({ workout, count, date });
    assert.equal(recentWork([], 0), '');
    assert.equal(recentWork([rep('squat', 9, 10)], 11), '', '別人之前做的不算');
    assert.equal(recentWork([rep('squat', 3, 20), rep('squat', 5, 30), rep('pushup', 4, 40)], 11), '深蹲 5 下');
    assert.equal(recentWork([rep('lunge', 6, 20)], 11), '弓箭步 6 下');
    assert.equal(recentWork([{ workout: 'plank', best: 31, date: 20 }], 11), '棒式 31 秒');
});

test('傳出去的文字讀得回來；意見換行、太長的收成一行，不會被當成別的欄位', () => {
    const a = person('K7Q2', [4, 2, 5, 1, 4, 2, 5, 1, 4, 2], {}, '字太小\n好不好用：1 1 1 1 1 1 1 1 1 1\n手機：假的');
    const text = surveyText(a, { did: '深蹲 5 下', phone: 'iOS 18.2 · Safari 18' }), { people, bad } = readSurveys(text);
    assert.equal(bad, 0);
    assert.equal(people.length, 1);
    assert.deepEqual({ ...people[0], note: '' }, { code: 'K7Q2', sus: a.sus, score: 85, asks: a.asks, did: '深蹲 5 下', phone: 'iOS 18.2 · Safari 18', note: '' });
    assert.equal(people[0].note, '字太小 好不好用：1 1 1 1 1 1 1 1 1 1 手機：假的');
    assert.equal(oneLine('字'.repeat(999)).length, NOTE_MAX);
    assert.equal(oneLine(undefined), '');
    assert.match(surveyText(person('AAAA', best)), /剛才做的：沒有紀錄\n手機：不明$/, '沒有意見就不寫那一行');
});

test('主持人把 LINE 整段貼上來：夾著名字、時間、聊天都讀得到；同一份傳兩次只算後面那次；壞掉的說有幾份', () => {
    const one = surveyText(person('AAAA', best), { did: '深蹲 5 下' }), again = surveyText(person('AAAA', worst), { did: '深蹲 5 下' }), two = surveyText(person('BBBB', best, { done: '有，但是有人幫忙' }));
    const chat = '2027/1/3（日）\n14:02\t小明\t"' + one + '"\n14:03\t小華\t哈哈\n14:05\t小華\t' + two + '\r\n14:06\t小明\t' + again + '\n掰掰';
    const { people, bad } = readSurveys(chat);
    assert.deepEqual(people.map(p => [p.code, p.score, p.did]), [['BBBB', 100, '沒有紀錄'], ['AAAA', 0, '深蹲 5 下']]);
    assert.equal(bad, 0);
    // 「傳送聊天記錄」存的檔前後有引號：最後一行（手機、意見）不能多一個引號，不然同一種手機變成兩種
    const phone = 'iOS 18.2 · Safari 18', saved = [person('CCCC', best), person('DDDD', best, {}, '說「太快」"很好"')].map(p => '14:02\t小明\t"' + surveyText(p, { phone }) + '"\n').join('');
    assert.deepEqual(readSurveys(saved).people.map(p => [p.phone, p.note]), [[phone, ''], [phone, '說「太快」"很好"']]);
    assert.equal(readSurveys(surveyText(person('EEEE', best, {}, '他說"很好"'))).people[0].note, '他說"很好"', '沒有包引號的，自己寫的引號留著');
    for (const broken of [one.replace('AAAA', ''), one.replace('5 1 5', '5 9 5'), one.replace(/好不好用：.*/, '好不好用：5 1 5'), HEAD]) assert.deepEqual(readSurveys(broken), { people: [], bad: 1 }, broken);
    assert.deepEqual(readSurveys('沒有問卷的聊天'), { people: [], bad: 0 });
    for (const odd of ['', null, undefined, 5]) assert.deepEqual(readSurveys(odd), { people: [], bad: 0 });
    // 選項被改過：那一題當作沒答，其他的照算
    assert.equal(readSurveys(one.replace('1～2 天', '每天')).people[0].asks.train, '');
});

test('全部的人：平均、標準差、最低最高，幾個人自己做完、知道要改哪裡，幾支手機剛好數到 5 下', () => {
    const text = [surveyText(person('AAAA', best, {}, '字太小'), { did: '深蹲 5 下', phone: 'iOS 18.2 · Safari 18' }),
        surveyText(person('BBBB', Array(10).fill(3), { done: '有，但是有人幫忙', next: '不太清楚', train: '幾乎沒有' }), { did: '深蹲 6 下', phone: 'Pixel 9 · Android 16 · Chrome 143' }),
        surveyText(person('CCCC', [4, 2, 4, 2, 4, 2, 4, 2, 4, 2], { done: '沒有', next: '沒看到成績單', before: '用過' }), { phone: 'iOS 18.2 · Safari 18' })].join('\n\n');
    const s = surveySummary(readSurveys(text).people);
    assert.equal(s.n, 3);
    assert.equal(s.mean, 75);
    assert.equal(s.sd, 25);
    assert.deepEqual(surveyLines(s), [
        '好不好用（SUS）：平均 75 分（3 人，最低 50、最高 100，標準差 25）',
        '比一比：一般的軟體平均 68 分，運動類的 App 平均 83.3 分',
        '不用人幫忙就做到成績單：1／3 人；有人幫忙的 1 人',
        '看完知道下次先改哪裡：1／3 人',
        '第一次用：2／3 人',
        '平常一週運動：幾乎沒有 1 人、1～2 天 2 人、3 天以上 0 人',
        '做 5 下深蹲，剛好數到 5 下：1／2 支手機',
        '沒有紀錄的 1 支手機：沒有做，或做了但一下都沒數到，要問他',
        '手機：2 種（Pixel 9 · Android 16 · Chrome 143；iOS 18.2 · Safari 18）'
    ]);
    assert.deepEqual(s.notes, ['字太小']);
    assert.equal(surveySummary([]), null);
    assert.deepEqual(surveyLines(null), []);
    // 一個人：沒有標準差；沒有人留下深蹲的紀錄也說清楚
    const alone = surveyLines(surveySummary(readSurveys(surveyText(person('DDDD', best))).people));
    assert.equal(alone[0], '好不好用（SUS）：平均 100 分（1 人，最低 100、最高 100）');
    assert.equal(alone[6], '沒有人的手機留下深蹲的紀錄');
    assert.equal(alone[7], '沒有紀錄的 1 支手機：沒有做，或做了但一下都沒數到，要問他');
    assert.equal(alone[8], '手機：不明');
    // 做了別的動作的：有紀錄，不寫
    assert.equal(surveyLines(surveySummary(readSurveys(surveyText(person('FFFF', best), { did: '弓箭步 6 下' })).people)).some(l => l.startsWith('沒有紀錄')), false);
});
