// 畢業領巾預購：LINE 官方帳號「我的訂單」頁（https://nccusa.tw/scarf/line/，LIFF 2013151780-R5stZ98e）
// 放在 preorder/ 外面（preorder/ 會被 build_preorder.sh 整個刪掉重建）；共用 preorder/assets/ 的 config.js、api.js、common.js、base.css、order.css
// 2026-12-13 04:05 會長同意後上線（資料庫 gs_97_line_v1、Edge Function gs-line）；09:14 套 v2（gs_98_line_v2、gs-line v2）。
// 流程：
//   在 LINE 裡打開 → liff.init → 拿 LINE 的 ID token → Edge Function gs-line 驗證後，回傳這個 LINE 帳號綁過的訂單
//   綁過 1 筆：直接打開那筆訂單（order.html，進度、付款資訊、領取碼都在那一頁）
//   綁過 2 筆以上：列出來讓同學選
//   沒綁過：請同學輸入下單時填的手機和 Email，綁定一次；綁好只有 1 筆就直接打開那筆訂單（12/13 04:17 會長同意）
//   網址加 ?list=1（https://liff.line.me/2013151780-R5stZ98e?list=1）：不自動打開，顯示清單、綁定其他訂單、解除綁定
//   網址加 ?bind=1（預購完成頁的「用 LINE 綁定這筆訂單」）：綁過的人也先顯示綁定表單，綁新的訂單
//   v2（12/13 Antigravity 審查）：只顯示明確綁定的訂單，之後新下的訂單要再綁一次
// 隱私：LIFF 只要 openid 權限，拿不到 LINE 名稱、大頭貼、好友；資料庫只存 LINE 使用者編號的雜湊。
// 設定：LIFF ID 和 Edge Function 網址可以在 config.js 加 line: { liffId, fn } 蓋過，沒加就用下面的預設值。
(function () {
  const C = window.GS_CONFIG, GS = window.GS, $ = GS.$, e = GS.esc;
  const L = Object.assign({ liffId: '2013151780-R5stZ98e', fn: C.supabase.url + '/functions/v1/gs-line' }, C.line || {});
  const view = $('#view');
  const S = C.seller;
  // ?list=1、?bind=1 要在 liff.init 之後才讀：從 https://liff.line.me/<LIFF ID>?list=1 打開時，LINE 先把它包在 liff.state 裡，init 才還原
  let manage = false, wantBind = false;
  $('#foot').innerHTML = `<div class="in"><div class="sa"><img src="../preorder/assets/sa-mark.svg" alt="" width="34" height="34"><span><strong>${e(S.name)}</strong>（賣方）</span></div><p>Email <a href="mailto:${e(S.email)}">${e(S.email)}</a>・IG <a href="${e(S.instagramUrl)}" target="_blank" rel="noopener">${e(S.instagram)}</a></p></div>`;

  const head = (title, lede) => `<section class="ohead"><p class="lbl">畢業領巾預購</p><h1 class="h1">${e(title)}</h1>${lede ? `<p class="lede">${lede}</p>` : ''}</section>`;
  const orElse = '<p class="small" style="margin-top:24px">也可以<a href="../preorder/order.html">用手機和 Email 查訂單</a>。</p>';
  const NOT_FOUND = '找不到訂單。請確認手機和 Email 是下單時填的；還是找不到的話，私訊學生會 IG，告訴我們你的姓名和大約下單時間。';

  async function call(action, extra) {
    const idt = window.liff && window.liff.getIDToken();
    if (!idt) { const x = new Error('LINE 登入過期了，請關掉這個畫面，再點一次「我的訂單」'); x.code = 'relogin'; throw x; }
    let r;
    try {
      r = await fetch(L.fn, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ action, id_token: idt }, extra || {})) });
    } catch (x) { throw new Error('連不上伺服器，請確認網路後再試一次'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const x = new Error(j.message || '暫時讀不到訂單，請稍後再試'); x.code = j.code; throw x; }
    return j;
  }

  const listHtml = (list) => `<ul class="olist">${list.map((o) => `<li><a href="../preorder/order.html#t=${e(o.token)}"><span><b class="num">${e(o.order_no)}</b>　${o.qty} 條・${o.delivery === 'ship' ? '寄送' : '辦公室領取'}<br><span class="muted small">${GS.dt(o.created_at)} 下單</span></span><span class="r">${e(o.status_label)}<br><b class="num">${GS.money(o.total)}</b></span></a></li>`).join('')}</ul>`;

  function openOrder(o) { location.replace('../preorder/order.html#t=' + encodeURIComponent(o.token)); }

  function errorView(err) {
    const relogin = err && err.code === 'relogin';
    view.innerHTML = head('我的訂單') + `<p class="err box" role="alert">${e(err.message)}</p>`
      + (relogin && window.liff && window.liff.isInClient() ? '<button class="btn btn-primary btn-block" type="button" id="l-close" style="margin-top:16px">關掉這個畫面</button>' : '') + orElse;
    const b = $('#l-close');
    if (b) b.addEventListener('click', () => window.liff.closeWindow());
  }

  function listView(list, title, lede) {
    view.innerHTML = head(title || '我的訂單', lede || '') + listHtml(list)
      + `<div class="card" style="margin-top:28px"><p class="small">這個 LINE 帳號綁了上面這些訂單。之後再下新的訂單，按「綁定其他訂單」再綁一次就會出現。</p>
<p class="small" style="margin-top:12px"><button type="button" class="linkbtn small" id="l-add">綁定其他訂單</button>　<button type="button" class="linkbtn small" id="l-unbind">解除綁定</button></p></div>`;
    $('#l-add').addEventListener('click', () => bindView('', true));
    $('#l-unbind').addEventListener('click', async () => {
      if (!(await GS.ask('解除後，在 LINE 點「我的訂單」要重新輸入手機和 Email 才看得到訂單。訂單本身不受影響。', '解除綁定', '先不要'))) return;
      try { await call('unbind'); GS.track('line_unbind', {}); bindView('已經解除綁定。'); } catch (err) { GS.say(err.message); }
    });
  }

  function bindView(msg, again) {
    view.innerHTML = (again ? head('綁定其他訂單', '輸入那筆訂單下單時填的手機和 Email。綁好後，在 LINE 點「我的訂單」就看得到。')
      : head('第一次使用', '輸入下單時填的手機和 Email，綁定一次就好。之後在 LINE 點「我的訂單」，會直接打開你的訂單，看得到進度和領取碼。'))
      + (msg ? `<p class="note">${e(msg)}</p>` : '')
      + `<form class="card lookup" id="lb" novalidate>
<div class="field"><label for="lb-phone">手機</label><input class="input" type="tel" id="lb-phone" autocomplete="tel" inputmode="tel" maxlength="16" placeholder="0912345678"></div>
<div class="field"><label for="lb-email">Email</label><input class="input" type="email" id="lb-email" autocomplete="email" maxlength="120" spellcheck="false"></div>
<p class="err" id="lb-err" role="alert" hidden></p>
<button class="btn btn-primary btn-block" type="submit">綁定並查看訂單</button>
</form>
<p class="small muted" style="margin-top:16px">我們只記住這個 LINE 帳號對應哪幾筆訂單，不會拿到你的 LINE 名稱、大頭貼或好友。</p>
<p class="small" style="margin-top:12px">還沒<a href="https://line.me/R/ti/p/@558yzpue">加學生會 LINE 好友</a>？加了之後，在聊天室點選單「我的訂單」就會直接打開。</p>`
      + (again ? '<p class="small" style="margin-top:16px"><a href="./?list=1">回到我的訂單</a></p>' : orElse);
    GS.livePhone($('#lb-phone'));
    $('#lb').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const er = $('#lb-err'); er.hidden = true;
      if ($('#lb-phone')._live.bad('請填下單時填的手機')) { $('#lb-phone').focus(); return; }
      const btn = $('#lb button[type=submit]'); btn.disabled = true;
      try {
        const r = await call('bind', { phone: GS.normPhone($('#lb-phone').value), email: GS.cleanEmail($('#lb-email').value) });
        GS.track('line_bind', { result: r.found ? 'found' : 'none' });
        if (!r.found) { er.textContent = NOT_FOUND; er.hidden = false; btn.disabled = false; return; }
        const list = r.orders || [];
        // 第一次綁、只有 1 筆：直接打開那筆訂單（和之後每次點開一樣）；加綁或有好幾筆才列清單
        if (list.length === 1) { openOrder(list[0]); return; }
        listView(list, '綁好了', '點一筆看進度和領取碼。之後在 LINE 點「我的訂單」就會直接看到。');
      } catch (err) { er.textContent = err.message; er.hidden = false; btn.disabled = false; }
    });
  }

  async function start() {
    const liff = window.liff;
    if (!liff) { errorView(new Error('LINE 的元件沒有載入，請關掉這個畫面再點一次「我的訂單」')); return; }
    try { await liff.init({ liffId: L.liffId }); }
    catch (x) { errorView(new Error('這裡打不開 LINE 查單，請改用手機和 Email 查')); return; }
    const q = new URLSearchParams(location.search);
    if (q.has('liff.state')) return;   // LINE 正在把網址轉回原本的樣子，等它重新載入
    manage = q.get('list') === '1';
    wantBind = q.get('bind') === '1';
    if (!liff.isLoggedIn()) {
      if (liff.isInClient()) { liff.login(); return; }
      // 在一般瀏覽器打開：可以用 LINE 登入，或改用手機＋Email
      view.innerHTML = head('我的訂單', '這一頁是給學生會 LINE 官方帳號用的，在 LINE 裡點選單「我的訂單」就會打開。在這裡也可以用 LINE 登入。')
        + '<button class="btn btn-primary btn-block" type="button" id="l-login">用 LINE 登入</button>' + orElse;
      $('#l-login').addEventListener('click', () => liff.login({ redirectUri: location.href }));
      return;
    }
    try {
      const list = (await call('orders')).orders || [];
      GS.track('line_orders', { result: list.length ? 'found' : 'none', count: list.length });
      if (!list.length) { bindView(''); return; }
      if (wantBind) { bindView('', true); return; }   // 從完成頁來綁新的訂單
      if (list.length === 1 && !manage) { openOrder(list[0]); return; }
      listView(list, '我的訂單', list.length > 1 ? `找到 ${list.length} 筆，點一筆看進度和領取碼。` : '');
    } catch (err) { errorView(err); }
  }

  GS.reveal(); GS.testPill('');
  start();
})();
