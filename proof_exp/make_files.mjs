import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
const [, , root, out] = process.argv;
const { examSet } = await import(pathToFileURL(root + '/tests/exam-sets.mjs').href);
const save = s => writeFileSync(out + '/' + s.name, s.text);
const PEOPLE = [['A', true, 6, 2, 1], ['B', false, 5, 5, 4], ['C', false, 4, 5, 5], ['D', true, 7, 2, 2], ['E', true, 5, 3, 1], ['F', false, 6, 5, 6], ['G', false, 3, 3, 2], ['H', true, 8, 4, 3]];
for (const [s, coach, a, b, c] of PEOPLE) { save(examSet(s, 'try1', { wrong: a, minute: 1 })); save(examSet(s, 'try2', { wrong: b, coach, minute: 2 })); save(examSet(s, 'try3', { wrong: c >> 1, shallow: c - (c >> 1), minute: 3 })); }
for (const workout of ['squat', 'pushup']) for (const a of ['side', 'diag', 'front']) for (const cm of [90, 180, 200, 360]) save(examSet('A', a + cm, { workout, minute: 5 }));
