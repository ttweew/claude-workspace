// 假裝今天是別天：NODE_OPTIONS="--import <這個檔案>" FAKE_NOW=2027-01-01T00:10:00+08:00 npm test
const shift = new Date(process.env.FAKE_NOW).getTime() - Date.now(), Real = Date;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } }
globalThis.Date = Fake;
