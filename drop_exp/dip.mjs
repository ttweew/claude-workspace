import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync } from 'node:fs';
// 照 tests/front-count.test.mjs 的合成人：往下幾公分、手機哪個高度會算
const P = process.argv[2]; let t = readFileSync(P + '/tests/front-count.test.mjs', 'utf8'); t = t.replace(/^test\([\s\S]*?^\}\);/gm, '').replace(/from '\.\.\//g, `from '${pathToFileURL(P).href}/`).replace(/from '\.\/helpers/g, `from '${pathToFileURL(P).href}/tests/helpers`);
t += `\nfor (const [where, phone] of Object.entries(PHONES)) console.log(where, [8,10,11,12,13,14,15,16,18,20,22].map(cm => cm + 'cm:' + act('squat', phone, [stand(3, 1), ...times(5, () => [[1.5, u => ({ d: 3, dip: cm / 100 * hump(u) })], stand(3, 0.3)])])).join('  '));`;
writeFileSync('/tmp/dip_run.mjs', t);
