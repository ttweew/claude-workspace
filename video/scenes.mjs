// 每一幕：從錄到的哪裡到哪裡、右邊寫什麼
export default ({ at, said }) => {
    const warn = /胸口|前傾/;
    return {
        OPEN: 3, END: 5, HIDE: [],
        scenes: [
            { from: at('home'), to: at('picked') - 3000, no: '1', head: '選一個動作', sub: '深蹲、伏地挺身、棒式、弓箭步' },
            { from: at('picked') - 3000, to: at('start') + 120, no: '2', head: '選哪一個 AI 來看', sub: 'MediaPipe 或 YOLO，按「開始」就開鏡頭' },
            { from: at('start') + 120, to: at('rep1') - 300, no: '3', head: '側身站好', sub: '手機放在旁邊 2～3 公尺，它會說「站好了」' },
            { from: at('rep1') - 300, to: at('rep3') + 1500, no: '4', head: '自己數，<br>還看蹲得夠不夠低', sub: '大腿和地面平行才算到位' },
            { from: at('rep3') + 1500, to: at('rep5') - 200, no: '5', head: '做錯了，<br>畫面馬上標紅', sub: '這兩下故意把上身往前趴', warn },
            { from: at('rep5') - 200, to: at('rep5') + 2600, no: '5', head: '連續兩下<br>一樣的錯，才開口', sub: '偶爾一下沒做好，不會一直唸', warn },
            { from: at('rep5') + 2600, to: at('stop') + 100, no: '6', head: '改好了，也會說', sub: '做的人才知道，這樣就對了', warn },
            { from: at('stop') + 100, to: at('reps') - 100, no: '7', head: '做完看成績單', sub: '幾下到位、幾分，下次先改哪一件事', voice: false, zoom: 1.3 },
            { from: at('reps') - 100, to: at('worst') + 3500, no: '8', head: '點開最差的那一下', sub: '和標準動作疊在一起，看差在哪裡', voice: false, zoom: 1.3 }
        ]
    };
};
