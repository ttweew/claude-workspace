p='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_split/tests/real-activity.test.mjs'
s=open(p,encoding='utf-8').read()
a="        assert.deepEqual(kinds, ['m03 0 hold stand', 'm03 0 rest stand', 'm03 0 set squat', 's007 1 hold plank', 's007 1 set pushup']);\n"
assert s.count(a)==1
s=s.replace(a,"""        // arms：手換位置再練一次的（12/27），只有深蹲、弓箭步，而且只取一半
        assert.deepEqual(kinds, ['m03 0 arms squat', 'm03 0 hold stand', 'm03 0 rest stand', 'm03 0 set squat', 's007 1 hold plank', 's007 1 set pushup']);
        const many = k => rows.filter(r => r.k === k && r.l === 'squat').length;
        assert.equal(many('arms'), Math.ceil(many('set') / 2));
""")
open(p,'w',encoding='utf-8').write(s)
