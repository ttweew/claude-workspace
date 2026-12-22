import { evaluate } from './eval.mjs';
for (const hands of [Infinity, 1]) for (const margin of [0, .05, .1, .2, 1]) evaluate({ hands, margin }, `手≤${hands} 外${margin}`);
