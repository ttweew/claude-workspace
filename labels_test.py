# 「顯示編號」（關節編號標籤）：開、關、點一個關節只看那一個、標籤不重疊；電腦、手機、後鏡頭各一次
#   12/28：手機那一次的照片以前縮得太小，人只佔畫面長邊兩成多，12/22 #188 之後網站會說「離太遠了」，等不到「已偵測到全身」就逾時了。
#   改成人站在 2～3 公尺外的大小（剪掉照片空的地方）；而且每一項自己判斷，不對就印 FAIL，不再只印數字給人看
from playwright.sync_api import sync_playwright
from audit_common import *
import sys
base = serve(8790, sys.argv[1] if len(sys.argv) > 1 else "/home/user/claude-workspace")
CHIP = """(sel) => { const e = [...document.querySelectorAll('.joint-label')].find(x => !x.hidden && x.textContent.startsWith(sel));
  if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }"""
VIS = "[...document.querySelectorAll('.joint-label')].filter(x => !x.hidden).map(x => x.textContent)"
OVER = """(() => { const r = [...document.querySelectorAll('.joint-label')].filter(x => !x.hidden).map(x => x.getBoundingClientRect());
  let n = 0; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++)
    if (r[i].left < r[j].right && r[i].right > r[j].left && r[i].top < r[j].bottom && r[i].bottom > r[j].top) n++; return n; })()"""
# 照片裡有人的那一塊（x、y、寬、高），放滿直的畫面的寬度
CROP = (150, 200, 700, 467)
def cam_crop(w, h):
    s = min(w / CROP[2], h / CROP[3]); dw, dh = CROP[2] * s, CROP[3] * s
    old = "g.drawImage(im, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);"
    src = cam_script(w, h)
    assert src.count(old) == 1
    return src.replace(old, "g.drawImage(im, %d, %d, %d, %d, %f, %f, %f, %f);" % (CROP + ((w - dw) / 2, (h - dh) / 2, dw, dh)))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
    for name, vp, cw, ch, dsf, rear in [("laptop", (1280, 720), 1280, 720, 1, False), ("phone", (390, 844), 720, 1280, 3, False), ("rear", (1280, 720), 1280, 720, 1, True)]:
        ctx = b.new_context(viewport={"width": vp[0], "height": vp[1]}, device_scale_factor=dsf); pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
        mock_network(pg); pg.add_init_script(cam_crop(cw, ch) if name == "phone" else cam_script(cw, ch))
        if rear: pg.add_init_script("""const _g = navigator.mediaDevices.getUserMedia; navigator.mediaDevices.getUserMedia = async c => { const s = await _g(c); const t = s.getVideoTracks()[0]; const gs = t.getSettings.bind(t); t.getSettings = () => ({...gs(), facingMode: 'environment'}); return s; };""")
        pg.goto(base + "index.html"); pg.wait_for_function(READY, timeout=60000)
        pg.click("#startBtn")
        try: pg.wait_for_function("document.getElementById('poseStatus').textContent === '已偵測到全身'", timeout=30000)
        except Exception: print(f"FAIL [{name}] 等不到「已偵測到全身」，狀態列寫「{pg.evaluate('poseStatus.textContent')}」"); ctx.close(); continue
        n0 = len(pg.evaluate(VIS))
        pg.click("#labelBtn"); pg.wait_for_timeout(600)
        vis = pg.evaluate(VIS); over = pg.evaluate(OVER); pg.screenshot(path=f"lbl2_{name}_on.png")
        knee = pg.evaluate(CHIP, "25"); sc = pg.evaluate(CHIP, "肩膀中心")
        pg.click("#labelBtn"); pg.wait_for_timeout(400); n_off = len(pg.evaluate(VIS))
        # 點選左膝（標籤在點的外側）與肩膀中心（標籤在點的正下方）
        results = []
        mir = pg.evaluate("document.getElementById('video').classList.contains('mirrored')")
        kx = knee[0] + knee[2] + 10 if mir else knee[0] - 10
        for tx, ty in [(kx, knee[1] + knee[3] / 2), (sc[0] + sc[2] / 2, sc[1] - 10)]:
            pg.mouse.click(tx, ty); pg.wait_for_timeout(300); results.append(pg.evaluate(VIS))
        pg.screenshot(path=f"lbl2_{name}_pick.png")
        pg.wait_for_timeout(3300); after = pg.evaluate(VIS)
        print(f"[{name}] 關閉時 {n0} 個 | 開啟 {len(vis)} 個 {vis} | 重疊 {over} 組 | 再關閉 {n_off} 個 | 點左膝→{results[0]} 點肩膀中心→{results[1]} | 3 秒後 {after} | 錯誤 {errs}")
        ctx.close()
    b.close()
