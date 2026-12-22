const { realRows } = await import(process.argv[2] + '/tools/real-mix.mjs');
const { rows } = await realRows(process.argv[3]);
const slim = rows.map(r => ({ s: r.subject, w: r.workout, c: r.condition, f: r.file.replace(/_good_side_A\.json/, ''), n: r.n, x: r.features, e: r.ruleErrors }));
console.log('rows', rows.length, 'json bytes', JSON.stringify(slim).length, 'sample', JSON.stringify(slim[0]), JSON.stringify(rows[0]).length);
