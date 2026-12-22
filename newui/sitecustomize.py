# 第二輪打磨 1～6（12/22）的新畫面：舊的回歸測試照原本的寫法按按鈕，這裡先把擋在前面的東西打開（或收起來），不用一支一支改
#   手機直拿時編號、數據、全螢幕、換鏡頭收在「更多」裡；做完按「結束」會蓋上成績單（按「開始」前先按「完成」）；
#   一下都沒數到、鏡頭打不開時會跳出說明的小視窗（按別的東西前先按「知道了」）
# 用法：PYTHONPATH=<這個資料夾> python3 …（reg3.sh 會設）
try:
    from playwright.sync_api import Page
except Exception:
    Page = None
if Page is not None:
    IN_MENU = ('#dataBtn', '#labelBtn', '#fullscreenBtn', '#cameraSelect')
    click, select, focus = Page.click, Page.select_option, Page.focus
    def ready(pg, selector):
        try:
            if pg.evaluate("!!document.getElementById('notice') && document.getElementById('notice').open"):
                click(pg, '#noticeClose')
            if selector == '#startBtn' and pg.is_visible('#resultScreen'):
                click(pg, '#rsDone')
            if selector in IN_MENU and not pg.is_visible(selector) and pg.is_visible('#moreBtn'):
                click(pg, '#moreBtn')
        except Exception as e:
            print('newui:', str(e)[:120])
    def smart_click(self, selector, *a, **kw):
        ready(self, selector)
        return click(self, selector, *a, **kw)
    def smart_select(self, selector, *a, **kw):
        ready(self, selector)
        return select(self, selector, *a, **kw)
    def smart_focus(self, selector, *a, **kw):
        ready(self, selector)
        return focus(self, selector, *a, **kw)
    Page.click, Page.select_option, Page.focus = smart_click, smart_select, smart_focus
