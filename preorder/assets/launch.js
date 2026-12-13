// 12/13：開賣前倒數。只有預購頁（index.html）載入，LINE 查單頁不用。
// （同一天試過的價格刮刮卡，22:15 會長說不要，已拿掉）
(function () {
  const GS = window.GS, $ = GS.$;

  // ---------- 開賣倒數 ----------
  // 時間到了重新讀開賣狀態（不重整頁面，填到一半的表單不動）；onOpen：真的開了要做的事
  GS.Countdown = (cat, onOpen) => {
    const at = Date.parse(cat.preorder_open_at || '');
    const box = $('#cdown');
    if (!at || !box) return;
    $('#cd-at').textContent = `${GS.dt(cat.preorder_open_at)} 開放預購`;
    box.hidden = false;
    const two = (v) => String(v).padStart(2, '0');
    const fmt = (ms) => {
      const s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400);
      return (d ? `${d} 天 ` : '') + `${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
    };
    const outs = () => GS.$$('[data-cd]');
    // 12/13 會長：對齊伺服器時間（開賣資訊裡的 now），同學手機時間快幾秒也不會歸零了還開不了
    const skew = cat.now ? Date.parse(cat.now) - Date.now() : 0;
    let timer = 0;
    const tick = () => {
      const left = at - (Date.now() + skew), s = fmt(left);
      outs().forEach((o) => { o.textContent = s; });
      if (left <= 0) { clearInterval(timer); opened(); }
    };
    const opened = async () => {
      box.classList.add('zero'); $('#cd-lab').textContent = '開放中，確認一下…';
      // 歸零後每 1.5 秒問一次，最多 30 秒（伺服器時間還差一點點、或剛好連線不穩）
      for (let i = 0; i < 20; i++) {
        try {
          const c = await GS.Order.refresh();
          if (c && c.is_open) { $('#cd-lab').textContent = '開放預購了'; box.classList.add('live'); onOpen(c); GS.track('countdown_open'); return; }
        } catch (x) { /* 連線問題：等一下再試 */ }
        await new Promise((r) => setTimeout(r, 1500));
      }
      $('#cd-lab').textContent = '重新整理頁面就能預購';
    };
    tick(); timer = setInterval(tick, 1000);
  };
})();
