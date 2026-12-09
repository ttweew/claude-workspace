// 讀 Excel 檔（.xlsx）的第一個工作表 → 每一列是一個文字陣列（12/9，ALEX-GYM-1 的評分表用）
// 不裝套件：.xlsx 是 zip，裡面的 xl/sharedStrings.xml（文字）、xl/worksheets/sheet1.xml（格子）是 XML，用 node 內建的 zlib 解壓縮
// 只支援用得到的：文字（共用字串、行內字串）、數字；公式只讀算好的值，日期、合併儲存格不處理
// 外面來的檔案可能被改過：檔案數、每個檔解開後的大小都有上限，格子的位置要是 A1 這種寫法，不對的整份不讀
// 捷徑：只讀第一個工作表（sheet1.xml）、只認得無壓縮和 deflate 兩種壓縮法；要讀別的工作表時再加
import { inflateRawSync } from 'node:zlib';

const MAX_ENTRIES = 500;
const MAX_BYTES = 20e6;      // 每個檔解開後最多 20 MB（ALEX-GYM-1 的評分表解開後約 0.3 MB）
const MAX_ROWS = 100000, MAX_COLS = 200;

// zip 的目錄（檔案最後面）→ { 名稱: { method, offset, size, packed } }
function entries(buf) {
    let end = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
        if (buf.readUInt32LE(i) === 0x06054b50) { end = i; break; }
    }
    if (end < 0) throw new Error('不是 zip 檔');
    const count = buf.readUInt16LE(end + 10), dirOffset = buf.readUInt32LE(end + 16);
    if (count > MAX_ENTRIES) throw new Error('檔案太多');
    const out = new Map();
    let p = dirOffset;
    for (let n = 0; n < count; n++) {
        if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new Error('zip 的目錄壞掉');
        const method = buf.readUInt16LE(p + 10), packed = buf.readUInt32LE(p + 20), size = buf.readUInt32LE(p + 24);
        const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
        const offset = buf.readUInt32LE(p + 42);
        const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
        out.set(name, { method, packed, size, offset });
        p += 46 + nameLen + extraLen + commentLen;
    }
    return out;
}

function readEntry(buf, entry) {
    const p = entry.offset;
    if (p + 30 > buf.length || buf.readUInt32LE(p) !== 0x04034b50) throw new Error('zip 的檔案壞掉');
    const start = p + 30 + buf.readUInt16LE(p + 26) + buf.readUInt16LE(p + 28);
    if (entry.size > MAX_BYTES || start + entry.packed > buf.length) throw new Error('檔案太大或不完整');
    const data = buf.subarray(start, start + entry.packed);
    if (entry.method === 0) return data.toString('utf8');
    if (entry.method !== 8) throw new Error('不認得的壓縮法');
    // 解開後的大小以目錄寫的為準，多出來的不收（防止很小的檔解開變得很大）
    return inflateRawSync(data, { maxOutputLength: Math.max(entry.size, 1) }).toString('utf8');
}

const unescape = s => s.replace(/&(lt|gt|quot|apos|amp|#\d+|#x[0-9a-fA-F]+);/g, (_, e) => {
    if (e[0] === '#') {
        const code = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    return { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[e];
});
// 一段 XML 裡所有 <t> 的文字接起來（有粗體、顏色時一格文字會分成好幾段 <r><t>…</t></r>）
const texts = xml => [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>|<t(?:\s[^>]*)?\/>/g)].map(m => unescape(m[1] || '')).join('');

// 欄的字母 → 第幾欄（A → 0、Z → 25、AA → 26）
function columnOf(ref) {
    const m = /^([A-Z]{1,3})(\d{1,7})$/.exec(ref);
    if (!m) throw new Error('格子的位置不對：' + ref.slice(0, 10));
    let col = 0;
    for (const ch of m[1]) col = col * 26 + ch.charCodeAt(0) - 64;
    return col - 1;
}

// Buffer → [[文字, …], …]（空的格子是 ''）
export function readXlsx(buf) {
    if (!Buffer.isBuffer(buf)) throw new Error('不是檔案內容');
    const list = entries(buf);
    const sheet = list.get('xl/worksheets/sheet1.xml');
    if (!sheet) throw new Error('沒有工作表');
    const shared = [];
    const strings = list.get('xl/sharedStrings.xml');
    if (strings) for (const m of readEntry(buf, strings).matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(texts(m[1]));
    const rows = [];
    for (const r of readEntry(buf, sheet).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>|<row\b[^>]*\/>/g)) {
        if (rows.length >= MAX_ROWS) throw new Error('列太多');
        const row = [];
        for (const c of (r[1] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
            const ref = /\br="([^"]*)"/.exec(c[1]);
            const type = (/\bt="([^"]*)"/.exec(c[1]) || [])[1];
            const col = ref ? columnOf(ref[1]) : row.length;
            if (col >= MAX_COLS) throw new Error('欄太多');
            const body = c[2] || '';
            let value = '';
            if (type === 's') {
                const i = Number((/<v>([^<]*)<\/v>/.exec(body) || [])[1]);
                if (!Number.isInteger(i) || i < 0 || i >= shared.length) throw new Error('文字的編號不對');
                value = shared[i];
            } else if (type === 'inlineStr') {
                value = texts(body);
            } else {
                value = unescape((/<v>([^<]*)<\/v>/.exec(body) || [])[1] || '');
            }
            while (row.length < col) row.push('');
            row[col] = value;
        }
        rows.push(row);
    }
    return rows;
}
