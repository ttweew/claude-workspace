// 手機的「上一頁」先收起最上面那一層（12/22，js/ui/back.js）：用假的瀏覽紀錄跑，看多放的格子有沒有對、退得乾不乾淨
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBackStack } from '../js/ui/back.js';

// 假的瀏覽紀錄：entries 是每一格的 state，at 是現在在哪一格；back() 是使用者按「上一頁」；離開網站時 left 變 true
function browser(state = null) {
    const b = { entries: state ? [null, state] : [null], at: state ? 1 : 0, left: false, queue: [], heard: null };
    const go = n => {
        b.at += n;
        if (b.at < 0) { b.left = true; b.at = 0; return; }
        b.queue.push(() => b.heard());   // popstate 晚一點才到
    };
    b.history = {
        get state() { return b.entries[b.at]; },
        pushState(s) { b.entries.splice(b.at + 1); b.entries.push(s); b.at++; },
        go
    };
    b.flush = () => { while (b.queue.length) b.queue.shift()(); };
    b.back = () => { go(-1); b.flush(); };
    b.stack = createBackStack({ history: b.history, listen: fn => { b.heard = fn; }, later: fn => b.queue.push(fn) });
    b.flush();
    return b;
}
// 一層：open()、close()；back 時自己收起來
function layer(b, log, name, onBack) {
    let done = null;
    const me = {
        open() { log.push('+' + name); done = b.stack.push(() => { log.push('back ' + name); me.close(); if (onBack) onBack(); }); },
        close() { if (!done) return; log.push('-' + name); done(); done = null; },
        get isOpen() { return !!done; }
    };
    return me;
}

test('打開一層按「上一頁」：收起來、還在網站上；再按一次才離開', () => {
    const b = browser(), log = [], settings = layer(b, log, '設定');
    settings.open(); b.flush();
    assert.equal(b.at, 1);
    b.back();
    assert.deepEqual([settings.isOpen, b.at, b.left], [false, 0, false]);
    b.back();
    assert.equal(b.left, true);
});

test('用網站的按鈕收起來：多的那一格也退掉，不會要多按一次「上一頁」', () => {
    const b = browser(), log = [], settings = layer(b, log, '設定');
    settings.open(); b.flush();
    settings.close(); b.flush();
    assert.equal(b.at, 0);
    assert.deepEqual(log, ['+設定', '-設定'], '自己退的那一格不會被當成使用者按的');
    settings.open(); b.flush();
    assert.equal(b.at, 1);
    b.back();
    assert.deepEqual([settings.isOpen, b.at], [false, 0]);
});

test('整個流程：選 AI → 鏡頭 → 成績單 → 首頁，一格換一格；鏡頭開著按「上一頁」是結束這一組、看成績單', () => {
    const b = browser(), log = [];
    const result = layer(b, log, '成績單'), model = layer(b, log, '選 AI');
    const stage = layer(b, log, '鏡頭', () => result.open());
    model.open(); b.flush();
    stage.open(); model.close(); b.flush();       // 鏡頭蓋上來，選 AI 的那一層直接收
    assert.deepEqual([b.at, b.entries.length], [1, 2]);
    b.back();                                      // 運動中按「上一頁」
    assert.deepEqual([stage.isOpen, result.isOpen, b.left, b.at], [false, true, false, 1]);
    b.back();
    assert.deepEqual([result.isOpen, b.left, b.at], [false, false, 0]);
    b.back();
    assert.equal(b.left, true);
});

test('兩層疊著一起收：多的兩格一次退掉', () => {
    const b = browser(), log = [], one = layer(b, log, '一'), two = layer(b, log, '二');
    one.open(); b.flush(); two.open(); b.flush();
    assert.equal(b.at, 2);
    two.close(); one.close(); b.flush();
    assert.equal(b.at, 0);
    b.back();
    assert.equal(b.left, true);
});

test('開著一層時重新整理：網頁重來、那一格還在瀏覽紀錄裡，退掉它', () => {
    const b = browser({ layer: 1 }), log = [];
    assert.equal(b.at, 0);
    const settings = layer(b, log, '設定');
    settings.open(); b.flush();
    b.back();
    assert.deepEqual([settings.isOpen, b.left, b.at], [false, false, 0]);
});

test('收起來的函式叫兩次沒事；沒有層打開時按「上一頁」不會壞', () => {
    const b = browser(), done = b.stack.push(() => {});
    b.flush();
    done(); done(); b.flush();
    assert.equal(b.at, 0);
    b.heard();
    b.flush();
    assert.equal(b.at, 0);
});
