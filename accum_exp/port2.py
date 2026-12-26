W='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_split/'
def edit(name, pairs):
    p=W+name; s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(name,s.count(a),a[:70]); s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
edit('tools/real-activity.mjs',[
 ("//   split、和模擬的分腿蹲、手撐桌子、抬腿、走路、深蹲一起「弄亂」","//   split、和模擬的分腿蹲、手撐桌子、抬腿、從地上站起來、走路、深蹲一起「弄亂」"),
 ("//   棒式（plank 手肘撐、hands 手撐直）300 → 440 份","//     getup 單膝跪著站起來（答案是休息）：練過分腿蹲的 AI，會把做完伏地挺身站起來那一下認成弓箭步（模擬的人 96 種放法有 34 種）\n//   棒式（plank 手肘撐、hands 手撐直）300 → 440 份")])
edit('tests/real-activity.test.mjs',[
 ("test('模擬的分腿蹲、手撐桌子、抬腿（12/27）：答案分別是弓箭步、伏地挺身、休息；分腿蹲、手撐桌子不練面對手機的'","test('模擬的分腿蹲、手撐桌子、抬腿、從地上站起來（12/27）：答案分別是弓箭步、伏地挺身、休息、休息；分腿蹲、手撐桌子不練面對手機的'"),
 ("raises = await one('raise'), middle","raises = await one('raise'), getups = await one('getup'), middle"),
 ("[raises, 'stand']]) {","[raises, 'stand'], [getups, 'stand']]) {"),
 ("`屁股 ${middle(raises, 'hipMove')}、腳 ${middle(raises, 'ankleTurn')}`);\n","`屁股 ${middle(raises, 'hipMove')}、腳 ${middle(raises, 'ankleTurn')}`);\n    // 從地上站起來：屁股從跪著的高度上來，有好幾段看得到\n    assert.ok(getups.filter(r => r.x.hipMove > 0.6 && r.x.legsMin < 0.8 && r.x.legsEnd > 1.2).length >= 5, '站起來的那一段 ' + getups.map(r => r.x.hipMove));\n")])
