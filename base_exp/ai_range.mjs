// AI 猜對的比例加 95% 範圍：每一位（一段錄影）留下來當測試的成績，照人重抽
import { pathToFileURL } from 'node:url'; import { readFile } from 'node:fs/promises'; import { join } from 'node:path';
const W = process.argv[2], load = p => import(pathToFileURL(join(W, p)).href);
const { crossValidate } = await load('tools/train.mjs'), { spanOf, sum, spanText } = await load('tools/totals.mjs');
const args = process.argv.slice(3); console.log(args);
