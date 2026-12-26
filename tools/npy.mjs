// 讀 NumPy 的陣列檔（.npy）：公開資料集的動捕、骨架常常用這種格式（12/27，rehab24.mjs、rehab26.mjs）
//   只認得小數（<f8、<f4）、照列排的；別的格式（可以藏程式碼的 object 陣列、欄優先）一律不讀
import { readFile } from 'node:fs/promises';

const KINDS = new Map([['<f8', Float64Array], ['<f4', Float32Array]]);
// 回傳 { shape: [格數, …], data: 一整條數字 }
export function parseNpy(buffer) {
    if (buffer.length < 12 || buffer.toString('latin1', 0, 6) !== '\x93NUMPY') throw new Error('這不是 .npy 檔');
    const long = buffer[6] > 1, start = long ? 12 : 10, size = long ? buffer.readUInt32LE(8) : buffer.readUInt16LE(8), head = buffer.toString('latin1', start, start + size);
    const kind = /'descr':\s*'([^']+)'/.exec(head), shape = /'shape':\s*\(([\d,\s]*)\)/.exec(head), Kind = kind && KINDS.get(kind[1]);
    if (!Kind || !shape || !/'fortran_order':\s*False/.test(head)) throw new Error('不支援的 .npy：' + head.trim().slice(0, 120));
    const dims = shape[1].split(',').map(s => s.trim()).filter(Boolean).map(Number), n = dims.reduce((a, b) => a * b, 1), from = start + size;
    if (buffer.length - from < n * Kind.BYTES_PER_ELEMENT) throw new Error('.npy 檔不完整');
    // 複製一份：陣列的起點要對齊 8 的倍數，檔案讀進來的位置不一定是
    return { shape: dims, data: new Kind(buffer.buffer.slice(buffer.byteOffset + from, buffer.byteOffset + from + n * Kind.BYTES_PER_ELEMENT)) };
}
export const readNpy = async file => parseNpy(await readFile(file));
