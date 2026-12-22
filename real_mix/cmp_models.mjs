const [a, b] = process.argv.slice(2);
const A = (await import(a)).default, B = (await import(b)).default;
for (const w of ['squat', 'pushup', 'lunge', 'plank']) {
    const ma = A.models.find(m => m.workout === w), mb = B.models.find(m => m.workout === w);
    console.log(w, JSON.stringify(ma) === JSON.stringify(mb) ? 'SAME' : 'DIFFERENT');
}
console.log('old meta', JSON.stringify({ synthetic: A.synthetic, subjects: A.subjects, real: A.real }));
console.log('new meta', JSON.stringify({ synthetic: B.synthetic, subjects: B.subjects, real: B.real && Object.fromEntries(Object.entries(B.real).map(([w, r]) => [w, r.dataset + ' ' + r.subjects.length])) }));
