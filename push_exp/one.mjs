import { evaluate } from './eval.mjs';
const o = JSON.parse(process.argv[3]); evaluate(o, process.argv[3], process.argv[4] === 'd');
