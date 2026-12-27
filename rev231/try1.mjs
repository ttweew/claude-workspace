const { ASKS, readSurveys, surveyLines, surveySummary, surveyText } = await import(process.argv[2] + '/js/data/survey.js');
const asks = Object.fromEntries(ASKS.map(a => [a.id, a.options[0]]));
const t = (code, did, phone, note = '') => surveyText({ code, asks, sus: [5, 1, 5, 1, 5, 1, 5, 1, 5, 1], note }, { did, phone });
// 1. LINE「傳送聊天記錄」匯出的檔：好幾行的訊息前後有引號
const chat = '2027/1/3（日）\n14:02\t小明\t"' + t('AAAA', '深蹲 5 下', 'iOS 18.2 · Safari 18') + '"\n14:05\t小華\t"' + t('BBBB', '深蹲 5 下', 'iOS 18.2 · Safari 18', '很好用') + '"\n';
const a = readSurveys(chat).people;
console.log('1', a.map(p => [p.phone, p.note]), surveyLines(surveySummary(a)).at(-1));
// 2. 兩支手機完全沒數到
const b = readSurveys([t('AAAA', '深蹲 5 下', 'x'), t('BBBB', '', 'y'), t('CCCC', '', 'z')].join('\n')).people;
console.log('2', surveyLines(surveySummary(b)).at(-2));
