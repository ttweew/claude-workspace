// 12 個模擬的人（只拿來看畫面，不是結果）：存成檔案給報表頁讀
import { writeFile, mkdir } from 'node:fs/promises';
const W = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_power/', OUT = process.argv[2];
const { examSet } = await import(W + 'tests/exam-sets.mjs');
await mkdir(OUT, { recursive: true });
const yes = [[96, 70, 80], [84, 62, 66], [104, 80, 92], [78, 58, 62], [90, 72, 74], [100, 66, 84]], no = [[92, 94, 90], [80, 78, 82], [100, 98, 96], [74, 74, 72], [88, 90, 88], [96, 92, 94]];
const A = ['A', 'D', 'E', 'H', 'I', 'L'], B = ['B', 'C', 'F', 'G', 'J', 'K'];
for (const [names, list, coach] of [[A, yes, true], [B, no, false]]) for (const [i, s] of names.entries()) for (const t of [0, 1, 2]) {
    const f = examSet(s, 'try' + (t + 1), { knee: list[i][t], wrong: t === 0 && i === 2 ? 2 : 0, low: t === 0 && i === 5 ? 3 : 0, coach: coach && t === 1, minute: i * 4 + t });
    await writeFile(OUT + '/' + f.name, f.text);
}
