// 找有引入卻沒用到的、用到卻沒引入的（只看具名引入；粗略但夠用）
import { readFileSync } from 'node:fs';
for (const f of process.argv.slice(2)) { const t = readFileSync(f, 'utf8');
    for (const m of t.matchAll(/import\s*\{([^}]+)\}\s*from/g)) for (const n of m[1].split(',').map(s => s.trim().split(/\s+as\s+/).pop()).filter(Boolean))
        if ((t.match(new RegExp('(?<![\\w$])' + n.replace(/\$/g, '\\$') + '(?![\\w$])', 'g')) || []).length < 2) console.log(f, '沒用到', n);
    for (const n of ['levelText', 'depthOf', 'depthScale', 'depthValue', 'toGo', 'DEPTH_RULE', 'DEPTH_TEXT', 'SQUAT_CONFIG', 'thighLevel', 'goodHeight', 'depthHeight', 'DEPTH_LINES', 'DEPTH_BAR'])
        if (new RegExp('(?<![\\w$.])' + n + '(?![\\w$])').test(t.replace(/\/\/.*$/gm, '').replace(/'[^'\n]*'/g, '')) && !new RegExp('(import\\s*\\{[^}]*\\b' + n + '\\b|(const|function|let)\\s+' + n + '\\b)').test(t)) console.log(f, '沒引入', n);
}
