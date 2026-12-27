// 體檢：蹲得淺的人會不會卡住。node stuck.mjs <專案>
import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { checkScript, runCheck } = await imp('tests/checkup.mjs'), { PHONES } = await imp('tests/person.mjs'), { verdict, CHECK } = await imp('js/analysis/checkup.js');
for (const phone of ['椅子上', '桌上']) for (const deep of [58, 84, 100, 108, 112, 116, 120, 126, 132, 138, 144]) {
    const { run, at } = runCheck(checkScript({ deep }), PHONES[phone]);
    console.log(phone, '膝蓋', deep + '°', run.finished ? '做完' : '卡在第 ' + (run.index + 1) + ' 項', at.join('、'), '｜', CHECK.map(c => { const v = verdict(c.id, run.rows[c.id]); return c.name + ' ' + v.value; }).join('；'));
}
