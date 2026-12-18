// 奶娃通道（v17，2026-12-18）：預購頁左上角的學生會標誌連按 5 下 → 輸入學號和姓名 → 比對奶娃名單
// → 視窗關掉，奶娃從畫面下面跳出來，頁面上的價格換成奶娃價；奶娃縮回去的時候，第一屏攝影棚裡的假人台換成奶娃。
//   奶娃只在切換成奶娃價之後出現；按「不用奶娃價」就換回假人台。
// 奶娃價只存在資料庫，比對通過才由伺服器回傳；這個檔案裡沒有價格，也沒有名單。
// 解鎖後奶娃價套在這筆訂單的最後幾條（每人幾條、用到什麼時候都在後台設定）。
(function () {
  const GS = window.GS, O = GS.Order, $ = GS.$;
  if (!O) return;
  const IMG = 'assets/img/naiwa.webp?v=2';
  // 第一屏攝影棚：假人台、桿子、底座和垂下來的領巾拿掉，奶娃站在原本的位置（開場第一格做的，寬版和直版跟 intro.js 一樣挑）
  const STAGE = { wide: 'assets/img/naiwa-stage-w.webp?v=1', tall: 'assets/img/naiwa-stage-t.webp?v=1' };
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WHY = {
    nomatch: '對不上奶娃名單。請確認學號和姓名和登記的一樣（姓名要寫全名）。',
    limited: '試太多次了，請一小時後再試；或私訊學生會確認名單。',
    off: '奶娃價目前沒有開放。',
    closed: '預購還沒開放，開賣後再來。',
  };

  // ---------- 入口：標誌 2.5 秒內連按 5 下 ----------
  let taps = [];
  function knock(ev) {
    const now = Date.now();
    taps = taps.filter((t) => now - t < 2500); taps.push(now);
    if (taps.length >= 5) { taps = []; ev.preventDefault(); open('logo'); }
  }
  document.querySelectorAll('.sa-cap img, .m-cap img').forEach((img) => {
    img.style.touchAction = 'manipulation';   // 連按不要被手機當成放大
    img.addEventListener('click', knock);
  });
  // 試作頁：「說明」裡多一個按鈕，直接打開
  if (GS.api.isTest) {
    const acts = $('.teststrip .acts');
    if (acts) {
      acts.insertAdjacentHTML('beforeend', '<button type="button" class="linkbtn" id="t-naiwa" style="display:inline-flex;align-items:center">看奶娃通道</button>');
      $('#t-naiwa').addEventListener('click', () => open('test'));
    }
  }

  // ---------- 視窗：輸入學號和姓名 ----------
  function open(from) {
    if (document.querySelector('dialog.naiwa-dlg')) return;
    new Image().src = IMG; new Image().src = stageSrc();   // 先載好奶娃，解鎖時才不會晚出來
    const d = document.createElement('dialog');
    d.className = 'ask naiwa-dlg';
    d.setAttribute('aria-labelledby', 'naiwa-h');
    const testHint = GS.api.isTest ? '<p class="small muted naiwa-test">試作頁：學號 000000001、姓名「測試奶娃」（奶娃價是測試數字）</p>' : '';
    d.innerHTML = `<form novalidate>
<h3 class="h3" id="naiwa-h">奶娃通道</h3>
<p class="naiwa-sub">奶娃專用，輸入學號姓名對上奶娃名單就會切換成奶娃價</p>
<div class="field"><label for="naiwa-sid">學號</label><input class="input" id="naiwa-sid" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false"></div>
<div class="field"><label for="naiwa-name">姓名</label><input class="input" id="naiwa-name" maxlength="20" autocomplete="off" spellcheck="false"></div>
<p class="err" id="naiwa-err" role="alert" hidden></p>${testHint}
<div class="row"><button type="button" class="btn btn-ghost" data-r="0">取消</button><button class="btn btn-primary" id="naiwa-go">確認</button></div>
</form>`;
    document.body.appendChild(d);
    const close = () => { d.close(); d.remove(); };
    d.querySelector('[data-r="0"]').addEventListener('click', close);
    d.addEventListener('cancel', (ev) => { ev.preventDefault(); close(); });
    const f = d.querySelector('form'), er = d.querySelector('#naiwa-err'), go = d.querySelector('#naiwa-go');
    const sidIn = d.querySelector('#naiwa-sid'), nameIn = d.querySelector('#naiwa-name');
    [sidIn, nameIn].forEach((x) => x.addEventListener('input', () => { er.hidden = true; }));
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const sid = GS.normSid ? GS.normSid(sidIn.value) : sidIn.value.trim().toUpperCase(), name = nameIn.value.trim();
      if (!sid) { er.textContent = '請輸入學號。'; er.hidden = false; sidIn.focus(); return; }
      if (!name) { er.textContent = '請輸入姓名。'; er.hidden = false; nameIn.focus(); return; }
      go.disabled = true; go.textContent = '比對中…';
      let r = null;
      try { r = await GS.api.naiwaCheck(sid, name); } catch (x) { r = { ok: false, reason: 'error', msg: x && x.message }; }
      go.disabled = false; go.textContent = '確認';
      GS.track('naiwa_check', { result: r && r.ok ? 'ok' : (r && r.reason) || 'error', from });
      if (!r || !r.ok) {
        er.textContent = r && r.reason === 'used' ? `你的奶娃價名額（${r.qty} 條）已經用過了。要改訂單請私訊學生會。` : WHY[r && r.reason] || `連線有問題，請再試一次${r && r.msg ? '（' + r.msg + '）' : ''}。`;
        er.hidden = false;
        return;
      }
      close();
      unlocked({ ...r, sid });
    });
    d.showModal(); sidIn.focus();
  }

  // ---------- 解鎖：奶娃探頭，價格換成奶娃價 ----------
  const shown = (el) => { if (!el || !el.offsetParent) return false; const b = el.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight && b.width > 0; };
  function unlocked(r) {
    // 一般是從第一屏的標誌進來，價格就在畫面上；從別的地方進來就先捲到商品區的價格
    let wait = 0;
    if (!['#m-gen', '#mp-gen', '#pp-gen'].some((k) => shown($(k)))) {
      const t = $('#pp-gen'); if (t) { t.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' }); wait = 600; }
    }
    if (calm()) { O.setNaiwa(r, { anim: false }); stage(false); return; }
    setTimeout(() => {
      peek();
      setTimeout(() => O.setNaiwa(r, { anim: true }), 650);   // 奶娃跳出來之後，價格才換
      setTimeout(() => stage(true), 2300);                   // 縮回去的時候，假人台換成奶娃
    }, wait);
  }
  // ---------- 攝影棚裡的假人台換成奶娃 ----------
  const film = $('#film');
  const stageSrc = () => { const b = film ? film.getBoundingClientRect() : { width: innerWidth, height: innerHeight }; return b.width / Math.max(1, b.height) > 1.25 ? STAGE.wide : STAGE.tall; };
  function stage(anim) {
    if (!film) return;
    let im = film.querySelector('.naiwa-stage');
    if (!im) {
      im = document.createElement('img'); im.className = 'naiwa-stage'; im.alt = ''; im.setAttribute('aria-hidden', 'true'); im.decoding = 'async';
      film.appendChild(im);
    }
    im.src = stageSrc();
    if (anim && !calm()) { im.classList.remove('on'); void im.offsetWidth; }
    requestAnimationFrame(() => im.classList.add('on'));
  }
  function unstage() { const im = film && film.querySelector('.naiwa-stage'); if (im) { im.classList.remove('on'); setTimeout(() => { if (!im.classList.contains('on')) im.remove(); }, 700); } }
  if (film) {
    // 視窗比例變了（轉手機方向、拉視窗）就換寬版／直版
    addEventListener('resize', () => { const im = film.querySelector('.naiwa-stage'); if (im) { const s = stageSrc(); if (!im.src.endsWith(s)) im.src = s; } });
  }
  document.addEventListener('gs:naiwa', (ev) => { if (!(ev.detail && ev.detail.on)) unstage(); });
  function peek() {
    const old = document.querySelector('.naiwa'); if (old) old.remove();
    const p = document.createElement('div');
    p.className = 'naiwa'; p.setAttribute('aria-hidden', 'true');
    p.innerHTML = `<img src="${IMG}" alt="" width="480" height="507" draggable="false">`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 3200);
  }

  // ---------- 重新整理：這個分頁之前解鎖過，再跟伺服器確認一次 ----------
  const saved = O.naiwaSaved && O.naiwaSaved();
  if (saved && saved.sid && saved.name) {
    (O.ready || Promise.resolve()).then(() => GS.api.naiwaCheck(saved.sid, saved.name)).then((r) => {
      if (r && r.ok) { O.setNaiwa({ ...r, sid: saved.sid }); stage(false); } else O.setNaiwa(null);
    }).catch(() => { /* 連線問題：先不套，送出時伺服器也會再比對 */ });
  }
})();
