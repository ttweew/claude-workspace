// 棒式的 AI 看的是不是那個數字：塌腰、屁股太高、晃動各種組合，離標準 3° 以上的，答案對不對。node grid.mjs <程式> <模型檔>…
const [W, ...MODELS] = process.argv.slice(2), m = p => import(W + '/' + p);
const J = await m('js/analysis/ai-judge.js'), { SAG, PIKE, bendDegrees } = await m('js/analysis/form.js');
const S = bendDegrees(SAG), K = bendDegrees(PIKE);
for (const f of MODELS) {
    const model = (await import(f)).default.models.find(x => x.workout === 'plank'); const tab = {};
    for (const holdSway of [null, 0.3, 1, 3, 8]) for (let sag = -40; sag <= 40; sag += 2) for (let pike = -40; pike <= 40; pike += 2) {
        if (sag + pike > 2 || Math.abs(sag - S) < 3 || Math.abs(pike - K) < 3) if (!(sag > S + 3 !== pike > K + 3)) continue;   // 兩邊都超過的不看
        const truth = sag > S ? 'sag' : pike > K ? 'pike' : 'good'; if (sag > S && pike > K) continue; if (Math.abs(sag - S) < 3 || Math.abs(pike - K) < 3) continue;
        const a = J.voteOf(model, { holdSway, sag, pike }), k = truth + (holdSway === null ? '（量不到晃動）' : '（晃動 ' + holdSway + '）'); (tab[k] ||= [0, 0])[1]++; if (a.label === truth) tab[k][0]++;
    }
    console.log(f.replace(/.*scratchpad\//, '')); console.log('  ', Object.entries(tab).map(([k, [a, b]]) => k + ' ' + Math.round(a / b * 100) + '%').join('  '));
}
