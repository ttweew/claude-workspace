// 讀 .npy（12/27，tools/npy.mjs）：自己做的小檔案
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNpy } from '../tools/npy.mjs';

function npy(values, shape, { descr = '<f8', order = 'False', version = 1 } = {}) {
    let head = `{'descr': '${descr}', 'fortran_order': ${order}, 'shape': (${shape.join(', ')}${shape.length === 1 ? ',' : ''}), }`;
    const fixed = version > 1 ? 12 : 10;
    head = head.padEnd(Math.ceil((fixed + head.length + 1) / 64) * 64 - fixed - 1) + '\n';
    const size = version > 1 ? Buffer.alloc(4) : Buffer.alloc(2);
    version > 1 ? size.writeUInt32LE(head.length) : size.writeUInt16LE(head.length);
    const data = Buffer.from((descr === '<f4' ? Float32Array : Float64Array).from(values).buffer);
    return Buffer.concat([Buffer.from([0x93]), Buffer.from('NUMPY'), Buffer.from([version, 0]), size, Buffer.from(head), data]);
}

test('.npy：小數陣列讀得出形狀和數字；檔案開頭沒對齊也可以；兩種版本、兩種小數', () => {
    const file = npy([1, 2.5, -3, 4, 5, 6], [2, 3]);
    assert.deepEqual([parseNpy(file).shape, [...parseNpy(file).data]], [[2, 3], [1, 2.5, -3, 4, 5, 6]]);
    const shifted = Buffer.concat([Buffer.alloc(3), file]).subarray(3);
    assert.deepEqual([...parseNpy(shifted).data], [1, 2.5, -3, 4, 5, 6]);
    assert.deepEqual([...parseNpy(npy([7, 8], [2], { version: 2, descr: '<f4' })).data], [7, 8]);
});

test('.npy：不是這種檔、可以藏程式碼的格式、欄優先、檔案只有一半，都說清楚', () => {
    assert.throws(() => parseNpy(Buffer.from('PK\x03\x04 not numpy at all')), /不是 \.npy/);
    assert.throws(() => parseNpy(npy([1], [1], { descr: '|O' })), /不支援/);
    assert.throws(() => parseNpy(npy([1, 2], [2, 1], { order: 'True' })), /不支援/);
    assert.throws(() => parseNpy(npy([1, 2, 3], [4])), /不完整/);
});
