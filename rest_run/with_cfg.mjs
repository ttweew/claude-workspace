// 用別的門檻跑網站的工具（只在記憶體裡改，檔案不動）：node with_cfg.mjs "squat.up=150,squat.down=135,pushup.up=140" mendeley.mjs 參數…
import { pathToFileURL } from 'node:url';
const repo = process.env.REPO || '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/rest_run/site';
const [cfg, tool, ...args] = process.argv.slice(2);
const { SQUAT_CONFIG } = await import(pathToFileURL(repo + '/js/analysis/squat.js').href);
const { PUSHUP_CONFIG, LUNGE_CONFIG } = await import(pathToFileURL(repo + '/js/analysis/workouts.js').href);
const { HEEL_BASE } = await import(pathToFileURL(repo + '/js/analysis/form.js').href);
const all = { squat: SQUAT_CONFIG, pushup: PUSHUP_CONFIG, lunge: LUNGE_CONFIG, heel: HEEL_BASE };
for (const part of cfg.split(',').filter(Boolean)) {
    const m = /^(squat|pushup|lunge|heel)\.(up|down|standKnee)=(\d+)$/.exec(part);
    if (!m) throw new Error('看不懂 ' + part);
    all[m[1]][m[2]] = Number(m[3]);
}
process.argv = [process.argv[0], repo + '/tools/' + tool, ...args];
await import(pathToFileURL(process.argv[1]).href);
