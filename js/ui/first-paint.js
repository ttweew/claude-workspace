// 畫第一個畫面之前（12/22 第二輪打磨 3）：這台裝置有運動紀錄、選過動作的話，在 <html> 上記一下，
// css/home.css 先把「上次的成績」「開始深蹲」、實測模式的黃色提醒的位置留好；等主程式（模組，晚一點才跑）填進內容時，下面的東西不會往下跳
// 要在畫面出來之前跑完，所以不是模組、放在 <head>、越短越好；讀不到（無痕視窗、被擋）就當作沒有
(function () {
    try {
        var root = document.documentElement, picked = new URLSearchParams(location.search).get('workout') || localStorage.getItem('workout');
        var list = JSON.parse(localStorage.getItem('workoutHistory') || '[]');
        if (Array.isArray(list) && list.length) {
            root.classList.add('has-last');
            // 這張卡片上次多高（要改的地方字比較長時是兩行）：js/ui/score-card.js 記的「螢幕寬:高」
            var size = (localStorage.getItem('lastCardSize') || '').split(':');
            if (+size[0] === innerWidth && +size[1] > 80 && +size[1] < 200) root.style.setProperty('--last-h', +size[1] + 'px');
        }
        if (['squat', 'pushup', 'plank', 'lunge'].indexOf(picked) >= 0 || localStorage.getItem('aiAuto') === '1') root.classList.add('has-pick');
        if (JSON.parse(localStorage.getItem('testMode') || '{}').on === true) root.classList.add('has-test');
    } catch (e) { /* 當作第一次來 */ }
})();
