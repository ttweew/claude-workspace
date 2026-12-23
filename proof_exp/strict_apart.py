# 測驗和平常的一組分開比（#209）：一次把每個地方改好
import re
def edit(p, pairs):
    s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        assert s.count(old)==1,(p,s.count(old),old[:90])
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)

edit('js/analysis/strict.js',[
("export const strictName = s =>", """// 平常的一組和測驗分開比、分開排：測驗是一分鐘做越多越好，拿來說「比上次少 15 下」、排下次的課表都不對
export const isTest = s => savedStrict(s) !== null;
export const sameSort = (s, x) => !!x && x.workout === s.workout && isTest(x) === isTest(s);
// 都做對了，下次測驗的小目標：多一成，至少多 1 下
export const nextValid = valid => valid + Math.max(1, Math.round(valid * 0.1));

export const strictName = s =>"""),
("const same = (Array.isArray(earlier) ? earlier : []).filter(x => x && x.workout === s.workout).map(savedStrict).filter(t => t && t.seconds === now.seconds);",
 "const same = (Array.isArray(earlier) ? earlier : []).filter(x => sameSort(s, x)).map(savedStrict).filter(t => t.seconds === now.seconds);"),
])
edit('js/analysis/score-card.js',[
("import { minuteText, savedStrict, strictNews } from './strict.js';","import { isTest, minuteText, sameSort, savedStrict, strictNews } from './strict.js';"),
("// 今天連著做的第幾組：「第 2 組」；第一組不寫\nexport function setText(s, earlier) {\n    const n = setNumber(s, earlier);",
 "// 今天連著做的第幾組：「第 2 組」；第一組、測驗不寫\nexport function setText(s, earlier) {\n    const n = isTest(s) ? 1 : setNumber(s, earlier);"),
("    const same = earlier.filter(x => x.workout === s.workout);\n    if (!same.length) return { trend: 'first', record: false, text: '第一次做' + w.name + '，下次就有得比了' };",
 "    const same = earlier.filter(x => sameSort(s, x));      // 測驗不算（12/24）\n    if (!same.length) return { trend: 'first', record: false, text: (earlier.some(x => x.workout === s.workout) ? '上次是測驗' : '第一次做' + w.name) + '，下次就有得比了' };"),
])
s=open('js/analysis/session.js',encoding='utf-8').read()
m=re.search(r"import \{([^}]*)\} from './strict.js';",s); print('session imports', m.group(0))
s=s.replace(m.group(0),"import { minuteText, sameSort, savedStrict, strictName, strictNews } from './strict.js';")
old="const MAX = 50;"; i=s.index(old); print(s[max(0,i-400):i+60])
open('js/analysis/session.js','w',encoding='utf-8').write(s)
