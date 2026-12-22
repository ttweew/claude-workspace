// 弓箭步、棒式的模型和 main 上的一模一樣嗎；弓箭步的相似度新舊一樣嗎
import { pathToFileURL } from 'node:url';
const S = process.argv[2];
const O = (await import(pathToFileURL(S + '/rest_run/site/js/analysis/ai-model.js').href)).default, N = (await import(pathToFileURL('/home/user/claude-workspace/js/analysis/ai-model.js').href)).default;
for (const w of ['squat', 'pushup', 'lunge', 'plank']) console.log(w, JSON.stringify(O.models.find(m => m.workout === w)) === JSON.stringify(N.models.find(m => m.workout === w)) ? '一樣' : '不一樣');
