// 下單的核心：數量、會費優惠價、領取方式、聯絡、付款、確認和送出。
// 三個版本都用這一份，只是把各區塊（data-block）放在不同位置：
// qty 數量、members 會費優惠價、delivery 領取方式、contact 聯絡、pay 付款、total 金額、confirm 確認。
// 數量不設上限（後台可以另外設；伺服器另有每筆 200 條的保險上限）。會費優惠價：每位繳會費同學 1 條（12/8 22:10 會長：7-11 寄送也可以用，不限到辦公室領）。
// v3（12/8）：會費名單比對在「看訂單摘要」時由伺服器做（要過人機驗證），預估金額照比對結果算，不先假設會員都是 340。
(function () {
  const C = window.GS_CONFIG, GS = window.GS, $ = GS.$, $$ = GS.$$, e = GS.esc;
  const DRAFT = 'gs_draft_v3';
  const HARD_MAX = 200;
  // memUse：有沒有勾「要用會費優惠價」（12/9 會長同意 GPT 的建議：先勾才展開學號姓名欄）；rSame：收件人就是訂購人
  // notStudent：勾了「我不是在校生」（12/13 范魁：學號改必填）
  const st = { qty: 1, members: [{ sid: '', name: '' }], memUse: false, rSame: true, delivery: 'pickup', pay: 'transfer', f: {}, pc: null, pcKey: '', notStudent: false };
  const FIELDS = ['b-name', 'b-phone', 'b-email', 'b-sid', 'b-last5', 'r-name', 'r-phone', 'r-store', 'r-store-name'];
  const subs = [];
  let cat = null;
  const g = (k, d) => (cat && cat[k] != null ? cat[k] : d);
  const blocks = (name) => $$(`[data-block="${name}"]`);
  const fv = (id) => (st.f[id] || '').trim();

  // ---------- 優惠代碼（v12，12/13 23:09 會長）----------
  // 早鳥優惠：預購價 → 代碼價；23:47 會長改：會費優惠價也綁代碼（→ 代碼會費價；後台沒填就不變）。代碼存在這台裝置（gs_promo_v1，不會過期），
  // 私訊連結 ?code= 進來週二填好、週四開賣回來還在。金額一律以伺服器為準，這裡只是預估和顯示
  const PROMO = 'gs_promo_v1';
  // v13（12/15 會長）：開賣前測試連結。網址帶 ?tester=… 就記在這台裝置，之後下單、看摘要都帶上；網址上的拿掉，避免截圖或轉傳時外流
  const TESTER = 'gs_tester_v1';
  let tester = '';
  try {
    const q = new URLSearchParams(location.search), t = (q.get('tester') || '').trim();
    if (t) { localStorage.setItem(TESTER, t); q.delete('tester'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }
    tester = localStorage.getItem(TESTER) || '';
  } catch (x) { /* 無痕模式：只在這一頁有效 */ const t = new URLSearchParams(location.search).get('tester'); if (t) tester = t.trim(); }
  const promo = { code: '', ok: false, err: '', busy: false, skip: false };
  try { const p0 = JSON.parse(localStorage.getItem(PROMO) || 'null'); if (p0 && p0.code) { promo.code = String(p0.code); promo.ok = !!p0.ok; } } catch (x) { /* 無痕模式 */ }
  const savePromo = () => { try { if (promo.code) localStorage.setItem(PROMO, JSON.stringify({ code: promo.code, ok: promo.ok, t: Date.now() })); else localStorage.removeItem(PROMO); } catch (x) { /* 無痕模式 */ } };
  const normCode = (v) => String(v || '').normalize('NFKC').replace(/\s+/g, '').toUpperCase();
  const promoInfo = () => (cat && cat.promo) || {};
  const promoOk = () => !!promoInfo().on && promo.ok && !!promo.code;
  const listPrice = () => g('price_general', 440);
  const genPrice = () => (promoOk() ? promoInfo().price : listPrice());
  const memList = () => g('price_member', 390);
  const memPrice = () => (promoOk() && promoInfo().member_price != null ? promoInfo().member_price : memList());
  const memPromo = () => promoInfo().member_price != null && promoInfo().member_price < memList();   // 代碼也折會費優惠價
  // 代碼到期：資料庫存「這一刻起失效」（例如 12/28 00:00），00:00 一律寫成前一天 23:59（GS.endAt，12/14 會長）
  const promoEnd = () => (promoInfo().until ? GS.dt(GS.endAt(promoInfo().until)) : '');
  const promoEndShort = () => { if (!promoInfo().until) return ''; const x = GS.endAt(promoInfo().until); return GS.md(x) + GS.time(x); };   // 12/27（日）23:59
  const promoWhy = (r) => (r === 'expired' ? `這個代碼已經在 ${promoEnd()} 結束了` : r === 'off' ? '目前沒有早鳥優惠代碼活動' : '代碼不正確，請再確認一次');
  // 套用：資料庫驗過才算（網頁不知道代碼是什麼）。from＝哪裡套的（GA 用：field 欄位、link 私訊連結、popup 摘要前的視窗、stored 存著的）
  async function applyPromo(raw, from) {
    const code = normCode(raw);
    if (!code) { promo.err = '請輸入早鳥優惠代碼'; blocks('promo').forEach(R.promo); return false; }
    promo.busy = true; promo.err = ''; blocks('promo').forEach(R.promo);
    let r = null;
    try { r = await GS.api.promoCheck(code); } catch (x) { promo.busy = false; promo.err = (x && x.message) || '連線有問題，請再試一次'; blocks('promo').forEach(R.promo); return false; }
    promo.busy = false;
    const was = promoOk();
    if (r && r.ok) { promo.code = r.code; promo.ok = true; promo.err = ''; }
    else { promo.code = code; promo.ok = false; promo.err = promoWhy(r && r.reason); }
    savePromo();
    if (from !== 'stored') GS.track('promo_apply', { result: r && r.ok ? 'ok' : (r && r.reason) || 'error', from: from || 'field' });
    if (promoOk() && !was) document.dispatchEvent(new CustomEvent('gs:promo', { detail: { on: true, from: listPrice(), to: genPrice(), source: from } }));
    else if (promoOk() !== was) document.dispatchEvent(new CustomEvent('gs:promo', { detail: { on: promoOk() } }));
    blocks('promo').forEach(R.promo); blocks('members').forEach(R.members); paintLive(); changed(true);
    return promoOk();
  }
  function clearPromo() {
    const was = promoOk();
    promo.code = ''; promo.ok = false; promo.err = ''; savePromo();
    if (was) document.dispatchEvent(new CustomEvent('gs:promo', { detail: { on: false } }));
    blocks('promo').forEach(R.promo); blocks('members').forEach(R.members); paintLive(); changed(true);
  }

  // ---------- 會費優惠即時比對（v12，12/13 范魁）----------
  // 每一位的學號和姓名都填好，就問伺服器一次：有繳／查不到／已經用過。不說學號錯還是姓名錯（免得有人一個一個試）
  const live = new Map();   // 'SID|姓名' → { state } 或 { busy }
  const liveKey = (m) => GS.normSid(m.sid) + '|' + m.name.trim();
  // 12/14 01:12 會長實測：輸入中（中文選字停頓）就比對會一直用掉人機驗證和每小時次數。改成姓名欄離開（change／blur，選字完成後）才比對；
  // 人機驗證的驗證碼一次只給一個人用（和「看訂單摘要」、送出排隊）；還沒有驗證碼（要先點下面的驗證）就先等，驗證完成會自動比對
  let liveTimer = 0, liveBusy = false, liveAgain = false;
  function liveQueue() {
    clearTimeout(liveTimer);
    liveTimer = setTimeout(async () => {
      if (!memberUse()) return;
      if (liveBusy) { liveAgain = true; return; }   // 12/14：比對中又有新的要求（例如驗證剛好完成）就排著，跑完再來一次，不丟掉
      liveBusy = true; liveAgain = false;
      try {
        for (const m of st.members) {
          const k = liveKey(m), old = live.get(k);
          if (!m.name.trim() || !GS.sidCheck(m.sid).ok) continue;
          if (old && !(old.state === 'needcaptcha' || (old.state === 'unverified' && old.n < 2 && old.retry))) continue;
          live.set(k, { busy: true }); paintLive();
          try {
            const r = await withCaptcha((t) => (tsWanted() && !t ? { state: 'needcaptcha' } : GS.api.memberLive(GS.normSid(m.sid), m.name.trim(), t)), 2500);
            const stt = (r && r.state) || 'unverified';
            live.set(k, { state: stt, n: (old && old.n ? old.n : 0) + (stt === 'unverified' ? 1 : 0) });
            if (stt !== 'needcaptcha') GS.track('member_live', { result: stt });
          } catch (x) { live.delete(k); }
          paintLive(); changed(false);
        }
      } finally {
        liveBusy = false;
        if (liveAgain) { liveAgain = false; liveRetry(); }
        tsWatch();
      }
    }, 120);
  }
  // 12/14 會長實測「完成驗證還沒自動比對」：除了驗證完成的通知（gsTsOk），等驗證的期間每秒也看一次有沒有驗證碼，有了就接著比對
  let tsTimer = 0;
  function tsWatch() {
    clearInterval(tsTimer);
    if (![...live.values()].some((v) => v.state === 'needcaptcha')) return;
    tsTimer = setInterval(() => {
      if (![...live.values()].some((v) => v.state === 'needcaptcha')) { clearInterval(tsTimer); return; }
      const t = tsToken || (window.turnstile && window.turnstile.getResponse());
      if (passOk() || (t && t !== tsUsed)) { clearInterval(tsTimer); liveRetry(); }
    }, 1000);
  }
  // 人機驗證完成（拿到新的驗證碼）：等著的那幾位接著比對
  function liveRetry() {
    let any = false;
    live.forEach((v) => { if (v.state === 'needcaptcha' || (v.state === 'unverified' && v.n < 2)) { v.retry = true; any = true; } });
    if (any) liveQueue();
  }
  const liveOf = (m) => live.get(liveKey(m)) || null;
  // 每一列下面的比對結果
  function paintLive() {
    const mp = GS.money(memPrice());
    const seen = new Set();
    st.members.forEach((m, i) => {
      const box = $('#m-live-' + i); if (!box) return;
      const sid = GS.normSid(m.sid), x = liveOf(m);
      let html = '', cls = '';
      if (sid && seen.has(sid)) { html = '這位前面已經填過了，一位只能用 1 條'; cls = 'warn'; }
      else if (x && x.busy) html = '比對中…';
      else if (x && x.state === 'match') { html = `有繳會費，這條 ${mp}`; cls = 'ok'; }
      else if (x && x.state === 'nomatch') { html = `查不到這位的繳費紀錄，這條算${e(GS.pn('general'))}`; cls = 'warn'; }
      else if (x && x.state === 'used') { html = `這位的${e(GS.pn('member'))}已經用過了，這條算${e(GS.pn('general'))}`; cls = 'warn'; }
      else if (x && x.state === 'limited') html = '這個網路比對太多次，按「看訂單摘要」時再比對';
      else if (x && x.state === 'needcaptcha') html = '往下填完資料並完成底部人機驗證後，會自動顯示比對結果';   // 12/14 審查：拿掉「去驗證」，不要把還沒填完的人傳送到表單最底下
      else if (x && x.state === 'unverified') html = '人機驗證沒有通過，按「看訂單摘要」時再比對';
      if (sid) seen.add(sid);
      box.className = 'mem-live small' + (cls ? ' ' + cls : ''); box.innerHTML = html; box.hidden = !html;
    });
  }

  // ---------- 金額（只是預估；實際由伺服器計算）----------
  const memberOn = () => g('member_price_enabled', true) !== false;
  const memberUse = () => memberOn() && st.memUse;   // 後台開著，而且同學勾了要用
  // 後台關掉某種領取或付款方式時，改選還開著的那一種
  function fixChoice() {
    if (!cat) return;
    if (st.delivery === 'pickup' && cat.pickup_enabled === false) st.delivery = 'ship';
    if (st.delivery === 'ship' && cat.ship_enabled === false) st.delivery = 'pickup';
    if (st.pay === 'transfer' && cat.transfer_enabled === false) st.pay = 'cash';
    if (st.pay === 'cash' && cat.cash_enabled === false) st.pay = 'transfer';
  }
  const maxQty = () => g('max_qty_per_order', null) || HARD_MAX;
  const memMax = () => Math.max(1, Math.min(50, Number(g('max_members_per_order', 10)) || 10));
  // ---------- 奶娃價（v17，12/18 會長）----------
  // 奶娃通道（naiwa.js）驗證過才有：{sid, name, price, left, qty, until}。奶娃價只存在資料庫，這裡的數字是驗證通過後伺服器回傳的。
  // 一筆訂單裡奶娃價套在最後幾條（伺服器也是這樣算）；繳會費同學的會費優惠價從第 1 條開始填，兩邊不重疊。
  // 這個分頁記學號姓名（sessionStorage gs_naiwa_v1），重新整理會再跟伺服器確認一次；關掉分頁就沒了。
  const NAIWA = 'gs_naiwa_v1';
  let naiwa = null;
  const naiwaN = () => (naiwa ? Math.max(0, Math.min(naiwa.left, st.qty)) : 0);
  const memRoom = () => Math.max(0, st.qty - naiwaN());
  function setNaiwa(c, opts) {
    naiwa = c && c.ok !== false && c.price ? { sid: c.sid, name: c.name, price: c.price, left: c.left, qty: c.qty, until: c.until } : null;
    try { if (naiwa) sessionStorage.setItem(NAIWA, JSON.stringify({ sid: naiwa.sid, name: naiwa.name })); else sessionStorage.removeItem(NAIWA); } catch (x) { /* 無痕模式 */ }
    if (naiwa && st.qty < Math.min(naiwa.left, maxQty()) && opts && opts.fill) st.qty = Math.min(naiwa.left, maxQty());
    blocks('qty').forEach(R.qty); blocks('members').forEach(R.members); paintLive(); changed(true);
    document.dispatchEvent(new CustomEvent('gs:naiwa', { detail: { on: !!naiwa, anim: !!(opts && opts.anim) } }));
  }
  const naiwaSaved = () => { try { return JSON.parse(sessionStorage.getItem(NAIWA) || 'null'); } catch (x) { return null; } };
  const memStash = [];   // 數量調低時收起來的繳會費同學
  // 填了學號和姓名的會員（同一個學號只算一次）
  function memberList() {
    const seen = new Set();
    return st.members.filter((m) => {
      const sid = m.sid.trim().toUpperCase();
      if (!sid || !m.name.trim() || seen.has(sid)) return false;
      seen.add(sid); return true;
    });
  }
  // 伺服器比對結果只對「同一份訂單內容」有效；改了數量、會員或領取方式就要重新比對
  const pcKeyNow = () => JSON.stringify([st.qty, st.delivery, memberUse() ? memberList().slice(0, memRoom()).map((m) => [m.sid.trim().toUpperCase(), m.name.trim()]) : [], naiwaN()]);
  const pcValid = () => st.pc && st.pcKey === pcKeyNow();
  function estimate() {
    const gp = genPrice(), mp = memPrice(), fee = g('shipping_fee', 75);
    const ship = st.delivery === 'ship';
    const list = memberUse() ? memberList().slice(0, memRoom()) : [];   // v17：奶娃價那幾條不算會費優惠價
    const filled = list.length;
    // 12/8 會長選「手機下方常駐金額列」：還沒比對時，先假設填的會員都符合（預估），看訂單摘要時才真的比對
    // v12：即時比對已經說「查不到／已經用過」的那幾位，先算預購價
    const liveBad = list.filter((m) => { const x = liveOf(m); return x && (x.state === 'nomatch' || x.state === 'used'); }).length;
    const pending = filled - liveBad > 0 && !pcValid() && list.some((m) => { const x = liveOf(m); return !x || x.state !== 'match'; });
    const nNaiwa = naiwaN(), cp = naiwa ? naiwa.price : 0;
    const nMem = Math.min(pcValid() ? st.pc.matched : filled - liveBad, memRoom());
    const nGen = st.qty - nMem - nNaiwa;
    const sub = nMem * mp + nNaiwa * cp + nGen * gp;
    const lines = [];
    if (nNaiwa) lines.push([`奶娃價 ${GS.money(cp)} × ${nNaiwa}`, GS.money(nNaiwa * cp)]);
    if (nMem) lines.push([`${GS.pn('member')}${promoOk() && memPromo() ? `（早鳥優惠）${GS.money(mp)}` : ' ' + GS.money(mp)} × ${nMem}`, GS.money(nMem * mp)]);
    if (nGen) lines.push([`${GS.pn('general')}${promoOk() ? `（早鳥優惠）${GS.money(gp)}` : ' ' + GS.money(gp)} × ${nGen}`, GS.money(nGen * gp)]);
    if (ship) lines.push(['7-11 運費', GS.money(fee)]);
    const note = pending ? `填好學號和姓名就會比對${GS.pn('member')}，比對不到的那條算${GS.pn('general')}（每條多 ${GS.money(gp - mp)}）` : '';   // 12/14：有即時比對了，不寫「看摘要時才比對」
    return { sub, fee: ship ? fee : 0, total: sub + (ship ? fee : 0), qty: st.qty, nMem, nGen, nNaiwa, filled, pending, lines, note, promo: promoOk(),
      text: lines.map((l) => l[0]).join('・') + (note ? '。' + note : '') };
  }

  // ---------- 各區塊 ----------
  const R = {
    qty(el) {
      el.innerHTML = `<div class="qty-row"><div class="stepper" role="group" aria-label="數量"><button type="button" data-q="-1" aria-label="少一條">−</button><input class="qty-in" type="number" inputmode="numeric" min="1" max="${maxQty()}" value="${st.qty}" aria-label="條數" autocomplete="off"><button type="button" data-q="1" aria-label="多一條">＋</button></div></div>`;
      el.querySelector('[data-q="-1"]').disabled = st.qty <= 1;
      el.querySelector('[data-q="1"]').disabled = st.qty >= maxQty();
      el.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => setQty(st.qty + Number(b.dataset.q))));
      const qi = el.querySelector('.qty-in');
      qi.addEventListener('change', () => setQty(parseInt(qi.value, 10) || 1));
      qi.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); qi.blur(); } });
      // v17：奶娃價解鎖後，數量下面多一行（可以取消）
      if (naiwa) {
        const n = naiwaN(), more = naiwa.left - n;
        el.insertAdjacentHTML('beforeend', `<div class="naiwa-chip"><span class="naiwa-tag">奶娃價</span><span class="naiwa-t">${e(naiwa.name)}，這筆${n === st.qty ? '' : `最後 `}${n} 條用奶娃價 <b class="num">${GS.money(naiwa.price)}</b>${more > 0 ? `<span class="small muted">（還可以再多 ${more} 條）</span>` : ''}</span><button type="button" class="linkbtn small" data-naiwa-off>不用奶娃價</button></div>`);
        el.querySelector('[data-naiwa-off]').addEventListener('click', () => { setNaiwa(null); GS.track('naiwa_off'); });
      }
    },
    // 會費優惠價：一列一位繳會費同學（學號＋姓名）。每位繳會費同學 1 條；幫別的會員一起買就再加一列。
    members(el) {
      const mp = GS.money(memPrice()), gp = GS.money(genPrice());
      if (!memberOn()) { const t = GS.tx('formNoMember', cat); el.innerHTML = t ? `<p class="small muted">${e(t)}</p>` : ''; return; }
      // 12/14 審查：數量調低時把多出來的同學先收起來（不刪），數量加回來再放回去；一筆最多幾位照後台設定（預設 10）
      const room = Math.min(memRoom(), memMax());   // v17：扣掉奶娃價那幾條
      while (st.members.length > Math.max(1, room)) { const m = st.members.pop(); if (m.sid.trim() || m.name.trim()) memStash.push(m); }
      while (memStash.length && st.members.length < room) st.members.push(memStash.pop());
      if (room <= 0) { el.innerHTML = `<p class="small muted naiwa-mem">這筆的 ${st.qty} 條都用奶娃價，不用填繳會費同學。</p>`; return; }
      const info = GS.Info && GS.Info.memberInfo();
      // 12/14 03:11 會長：不寫會費能少多少錢（不想讓大家拿會費去比差多少）
      const use = `<label class="check mem-use"><input type="checkbox" id="m-use"${st.memUse ? ' checked' : ''}><span><b>我有繳會費，要用${e(GS.pn('member'))}</b></span></label>`;
      if (!st.memUse) {
        el.innerHTML = use;
        el.querySelector('#m-use').addEventListener('change', (ev) => { st.memUse = ev.target.checked; if (!st.memUse) clearAuto(); blocks('members').forEach(R.members); changed(true); if (st.memUse) { const n = $('#m-sid-0'); if (n) n.focus(); } });
        return;
      }
      el.innerHTML = use + `<div class="mem"><p class="mem-h"><b>${e(GS.pn('member'))} ${mp}</b>　${e(GS.tx('formMember', cat))}</p>
<p class="mem-elig small muted">${e(GS.tx('formMemberInfoLabel', cat))}${info ? e(info) : GS.pending(null, '哪一學期、在哪裡繳的會費，待公布')}${GS.tx('formMemberRule', cat) ? ' ' + e(GS.tx('formMemberRule', cat)) : ''}</p>
${st.members.map((m, i) => `<div class="row2 mem-row"><div class="field"><label for="m-sid-${i}">${i ? `第 ${i + 1} 位繳會費同學的學號` : '繳會費同學的學號'}</label><input class="input" id="m-sid-${i}" data-i="${i}" data-k="sid" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${e(m.sid)}"></div>
<div class="field"><div class="lab-row"><label for="m-name-${i}">繳會費同學的姓名</label>${i ? `<button type="button" class="linkbtn small mem-del" data-del="${i}">拿掉這位</button>` : ''}</div><input class="input" id="m-name-${i}" data-i="${i}" data-k="name" maxlength="20" autocomplete="off" value="${e(m.name)}"></div>
<p class="mem-live small" id="m-live-${i}" aria-live="polite" hidden></p></div>`).join('')}
${st.members.length < room ? `<button type="button" class="linkbtn small" data-add>＋幫其他繳會費的同學一起買，再加一位</button>` : st.qty > memMax() && st.members.length >= memMax() ? `<p class="small muted mem-max">一筆最多填 ${memMax()} 位繳會費同學，其他同學請分開下單。</p>` : ''}</div>`;
      el.querySelector('#m-use').addEventListener('change', (ev) => { st.memUse = ev.target.checked; if (!st.memUse) clearAuto(); blocks('members').forEach(R.members); changed(true); });
      el.querySelectorAll('.mem input[data-k=sid]').forEach((inp) => GS.liveSid(inp, (v) => { st.members[+inp.dataset.i].sid = v; save(); paintLive(); liveQueue(); }));
      el.querySelectorAll('.mem input').forEach((inp) => inp.addEventListener('input', () => {
        st.members[+inp.dataset.i][inp.dataset.k] = inp.value; err(inp, null);
        blocks('delivery').forEach(R.delivery); paintLive(); changed(false);
      }));
      // 姓名欄離開時才比對（change 在中文選字完成、離開欄位時才觸發）；學號在 GS.liveSid 確認格式後
      el.querySelectorAll('.mem input').forEach((inp) => inp.addEventListener('change', () => { liveQueue(); if (inp.dataset.i === '0') autoBuyer(); }));
      el.querySelectorAll('.mem input[data-k=name]').forEach((inp) => inp.addEventListener('blur', (ev) => { if (!ev.isComposing) liveQueue(); }));
      paintLive(); liveQueue();
      const add = el.querySelector('[data-add]');
      if (add) add.addEventListener('click', () => { st.members.push({ sid: '', name: '' }); blocks('members').forEach(R.members); const n = $('#m-sid-' + (st.members.length - 1)); if (n) n.focus(); save(); });
      el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { st.members.splice(+b.dataset.del, 1); blocks('members').forEach(R.members); changed(true); }));
    },
    delivery(el) {
      const fee = g('shipping_fee', 75), ct = C.content || {};
      const pk = ct.pickup_info || `${GS.Info ? GS.Info.pickupText(cat) : ''}，帶領取碼來拿；領取地點會在到貨通知寫清楚。`;   // 12/14：會辦搬遷中，不寫地點
      const sp = ct.ship_info || (GS.Info ? GS.Info.shipText(cat) : '貨到後依序寄出') + '。';
      // 12/13 試匯入：校內的維德門市收不到交貨便（後台「寄送說明」已經寫了就不重複）
      // 12/13 范魁：寫清楚是哪一家；12/17 01:21 會長改成這句
      const spNote = /維德/.test(sp) ? '' : '校內維德門市（商七）不提供取貨服務，請選擇其他門市。';
      if (st.delivery === 'ship') GS.stores.load();
      el.innerHTML = `<fieldset class="tiles"><legend class="vh">怎麼拿到領巾</legend>
${g('pickup_enabled', true) === false ? '' : `<label class="tile"><input type="radio" name="delivery" value="pickup"${st.delivery === 'pickup' ? ' checked' : ''}><span class="t">學生會辦公室領取</span><span class="p">免運費</span><span class="d">${e(pk)}</span></label>`}
${g('ship_enabled', true) === false ? '' : `<label class="tile"><input type="radio" name="delivery" value="ship"${st.delivery === 'ship' ? ' checked' : ''}><span class="t">7-ELEVEN 超商取貨</span><span class="p">＋${GS.money(fee)}</span><span class="d">${e(sp)}${spNote ? `<b class="d-warn">${e(spNote)}</b>` : ''}</span></label>`}</fieldset>
<div class="shipbox"${st.delivery === 'ship' ? '' : ' hidden'}>
<label class="check r-same" style="margin-top:12px"><input type="checkbox" id="r-same"${st.rSame ? ' checked' : ''}><span>收件人就是訂購人<span class="ck-sub">勾選後，將使用你於第 3 步「聯絡和付款」中填寫的姓名及手機號碼作為收件資料。取貨時須出示證件，請務必填寫與證件相符的姓名。</span></span></label>
<div class="row2 r-who"${st.rSame ? ' hidden' : ''} style="margin-top:8px"><div class="field"><label for="r-name">收件人姓名</label><input class="input" id="r-name" autocomplete="shipping name" maxlength="30"><span class="hint">要和證件上的一樣，取件時要給店員看證件</span></div>
<div class="field"><label for="r-phone">收件人手機</label><input class="input" id="r-phone" type="tel" inputmode="tel" autocomplete="shipping tel" maxlength="16"></div></div>
<div class="field r-storef"><label for="r-store">7-ELEVEN 門市店號</label><input class="input" id="r-store" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="6 個數字"><div class="store-info" id="r-store-info" hidden aria-live="polite"></div><span class="hint">輸入 6 碼門市店號後，系統將自動顯示門市名稱及地址，請確認是否為你欲取貨的門市。若不清楚門市店號，可透過「<a href="${e(C.storeLookupUrl)}" target="_blank" rel="noopener">門市查詢</a>」查找。</span></div>
<div class="field" hidden><label for="r-store-name">門市名稱</label><input class="input" id="r-store-name" maxlength="40" autocomplete="off" placeholder="指南門市"><span class="hint">門市資料暫時抓不到，請照門市查詢上的名稱填（不用加「7-11」）。</span></div></div>`;
      const rs = el.querySelector('#r-same');
      GS.livePhone(el.querySelector('#r-phone'), set('r-phone'));
      if (rs) rs.addEventListener('change', () => { st.rSame = rs.checked; el.querySelector('.r-who').hidden = st.rSame; const nh = $('#b-name-id'); if (nh) nh.hidden = !(st.delivery === 'ship' && st.rSame); if (!st.rSame) { const n = $('#r-name'); if (n) n.focus(); } save(); changed(false); });
      el.querySelectorAll('input[name=delivery]').forEach((r) => r.addEventListener('change', () => { st.delivery = r.value; blocks('delivery').forEach(R.delivery); blocks('members').forEach(R.members); blocks('contact').forEach(R.contact); changed(true); }));
      bindFields(el);
      // 7-11 店號：等草稿的值放回去之後才建，這樣重畫時官方名稱也會跟著出來
      const rst = el.querySelector('#r-store');
      if (rst) { GS.liveStore(rst, el.querySelector('#r-store-info'), el.querySelector('#r-store-name'), set('r-store')); rst.addEventListener('focus', () => GS.stores.load()); }
    },
    contact(el) {
      el.innerHTML = `<div class="field"><label for="b-name">訂購人姓名</label><input class="input" id="b-name" autocomplete="name" maxlength="30"><span class="hint" id="b-name-id"${st.delivery === 'ship' && st.rSame ? '' : ' hidden'}>7-11 取件要核對證件，請填證件上的本名。</span></div>
<div class="field"><label for="b-phone">手機</label><input class="input" id="b-phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="16"><span class="hint">供商品領取及寄送相關事宜聯繫使用。</span></div>
<div class="field sidf"><label for="b-sid">學號</label><input class="input" id="b-sid" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false"${st.notStudent ? ' disabled' : ''}><span class="hint">請對照學生證填${sidOn() && st.delivery === 'pickup' ? '，到辦公室領取時可以直接掃學生證' : ''}。</span>
<label class="check not-stu"><input type="checkbox" id="b-notstu"${st.notStudent ? ' checked' : ''}><span>我是校友或校外人士（無政大在學學號）</span></label>
<span class="hint" id="b-auto" hidden>已帶入第 1 步填的學號和姓名；幫別人買的話，請改成你自己的。</span></div>
<div class="field"><label for="b-email">Email</label><input class="input" id="b-email" type="email" autocomplete="email" maxlength="120" spellcheck="false" autocapitalize="off" placeholder="常用信箱"><span class="hint">訂單確認信及到貨通知將寄送至此 Email。</span><span class="hint mail-sug" id="b-email-sug" hidden></span></div>`;
      bindFields(el);
      liveContact(el);
      autoBuyer();
      ['b-name', 'b-sid'].forEach((id) => { const i = el.querySelector('#' + id); if (i) i.addEventListener('input', () => { const a = st.auto || {}, h = $('#b-auto'); if (h) h.hidden = !((a.name && (st.f['b-name'] || '').trim() === a.name) || (a.sid && (st.f['b-sid'] || '').trim() === a.sid)); }); });
      const ns = el.querySelector('#b-notstu'), si = el.querySelector('#b-sid');
      ns.addEventListener('change', () => {
        st.notStudent = ns.checked; si.disabled = ns.checked;
        if (ns.checked) { si.value = ''; st.f['b-sid'] = ''; err(si, null); if (si._live) si._live.run('fix'); }
        mailSug(); changed(false);
      });
    },
    // v12：優惠代碼欄（商品區和表單金額上面各一個，同一個狀態）
    promo(el) {
      const pi = promoInfo();
      if (!cat || !pi.set) { el.hidden = true; el.innerHTML = ''; return; }
      el.hidden = false;
      const gp = GS.money(listPrice()), pp = GS.money(pi.price);
      // 23:47：會費優惠價也折的話一起寫（後台沒填代碼會費價就只寫預購價）
      const both = (a, b) => `${e(GS.pn('general'))} ${a(gp)} → ${b(pp)}${memberOn() && memPromo() ? `、${e(GS.pn('member'))} ${a(GS.money(memList()))} → ${b(GS.money(pi.member_price))}` : ''}`;
      if (!pi.on) { el.innerHTML = `<p class="promo-end small muted">早鳥優惠代碼活動已經在 ${e(promoEnd())} 結束。</p>`; return; }
      if (promoOk()) {
        el.innerHTML = `<div class="promo is-on"><span>已套用早鳥優惠代碼 <b class="promo-code">${e(promo.code)}</b>：${both((x) => `<s>${x}</s>`, (x) => `<b class="num">${x}</b>`)}</span><button type="button" class="linkbtn small" data-promo-clear>拿掉代碼</button></div>`;
        el.querySelector('[data-promo-clear]').addEventListener('click', clearPromo);
        return;
      }
      const id = 'promo-in-' + (R._pid = (R._pid || 0) + 1);
      el.innerHTML = `<div class="promo"><label class="promo-lab" for="${id}">早鳥優惠代碼</label>
<div class="promo-row"><input class="input promo-in" id="${id}" maxlength="30" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${e(promo.code)}"><button type="button" class="btn btn-ghost promo-go"${promo.busy ? ' disabled' : ''}>${promo.busy ? '確認中…' : '套用'}</button></div>
${promo.err ? `<span class="err" role="alert">${e(promo.err)}</span>` : `<span class="hint">在學生會 Instagram 指定影片下方留言領取，${e(promoEndShort())} 前有效</span>`}</div>`;
      const inp = el.querySelector('.promo-in'), go = el.querySelector('.promo-go');
      go.addEventListener('click', () => applyPromo(inp.value, el.closest('#form') ? 'field' : 'product'));
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); applyPromo(inp.value, 'field'); } });
      inp.addEventListener('input', () => { promo.code = normCode(inp.value); promo.ok = false; if (promo.err) { promo.err = ''; const er = el.querySelector('.err'); if (er) er.remove(); } });
    },
    pay(el) {
      const cs = cat && cat.cash_sessions ? cat.cash_sessions : [];
      const ct = C.content || {};
      const slots = cs.length ? cs.slice(0, 2).map(slotText).join('、') + (cs.length > 2 ? ' 等' : '') : '時段公布在學生會 IG';
      // 後台可以整段改寫；{時段} 會換成最近的繳費時段
      const cash = ct.cash_info ? ct.cash_info.replace(/\{時段\}/g, slots) : cs.length ? '選一個時段到學生會辦公室付款，預購截止前付清。' : `${slots}，預購截止前付清。`;
      // v4：付現金的人選一個時段（後台看每個時段會有誰來，好安排人力）
      if (st.cashSession && !cs.some((s) => s.id === st.cashSession)) st.cashSession = null;
      // 12/8 會長：現場繳費開好幾天時，先選哪一天、再選時段（一天只有一個時段或只開一天，就直接列時段）
      const days = [...new Set(cs.map(dayOf))];
      const cur = cashSlot0();
      if (cur) st.cashDay = dayOf(cur);
      if (days.length === 1) st.cashDay = days[0];
      if (st.cashDay && !days.includes(st.cashDay)) st.cashDay = null;
      const multi = days.length > 1, shown = multi ? cs.filter((s) => dayOf(s) === st.cashDay) : cs;
      const slotTile = (s) => `<label class="tile"><input type="radio" name="cash-slot" value="${e(s.id)}"${st.cashSession === s.id ? ' checked' : ''}><span class="t">${e(multi ? timeOf(s) : slotText(s))}</span><span class="p"></span><span class="d">${e(s.place)}${s.note ? '・' + e(s.note) : ''}</span></label>`;
      const pick = !cs.length ? '' : multi ? `<span class="lab-q" id="cash-q">哪一天來付現金</span>
<fieldset class="tiles slots days" aria-labelledby="cash-q">${days.map((d) => `<label class="tile"><input type="radio" name="cash-day" value="${e(d)}"${st.cashDay === d ? ' checked' : ''}><span class="t">${e(d)}</span><span class="p"></span><span class="d">${cs.filter((s) => dayOf(s) === d).length} 個時段</span></label>`).join('')}</fieldset>
${st.cashDay ? `<span class="lab-q" id="cash-q2" style="margin-top:14px">${e(st.cashDay)} 幾點來</span>
<fieldset class="tiles slots" aria-labelledby="cash-q2">${shown.map(slotTile).join('')}</fieldset>` : ''}` : `<span class="lab-q" id="cash-q">哪個時段來付現金</span>
<fieldset class="tiles slots" aria-labelledby="cash-q">${shown.map(slotTile).join('')}</fieldset>`;
      // 12/14 Ant 建議、會長同意：只剩一種付款方式時不畫成單選卡片，直接寫一行（radio 藏起來，送出的資料照舊）
      const tOn = g('transfer_enabled', true) !== false, cOn = g('cash_enabled', true) !== false;
      if (tOn !== cOn) st.pay = tOn ? 'transfer' : 'cash';
      // 12/16 范魁：付款期限寫成小時（期限是下單時間加 N 天，剛好 N×24 小時）
      const holdH = g('transfer_hold_days', 3) * 24;
      const one = tOn !== cOn ? `<p class="pay-one">${tOn ? `請於送出訂單後 ${holdH} 小時內，將款項轉入學生會指定的郵局帳戶。轉帳帳號及轉帳 QR Code 將於訂單成立後顯示於訂單頁面。` : `<b>到辦公室付現金</b>　${e(cash)}`}</p>` : '';
      el.innerHTML = `${one}<fieldset class="tiles"${one ? ' hidden' : ''}><legend class="vh">付款方式</legend>
${g('transfer_enabled', true) === false ? '' : `<label class="tile"><input type="radio" name="pay" value="transfer"${st.pay === 'transfer' ? ' checked' : ''}><span class="t">轉帳</span><span class="p"></span><span class="d">請於送出訂單後 ${holdH} 小時內轉入學生會指定的郵局帳戶。</span></label>`}
${g('cash_enabled', true) === false ? '' : `<label class="tile"><input type="radio" name="pay" value="cash"${st.pay === 'cash' ? ' checked' : ''}><span class="t">到辦公室付現金</span><span class="p"></span><span class="d">${e(cash)}</span></label>`}</fieldset>
<div class="field last5"${st.pay === 'transfer' ? '' : ' hidden'} style="margin-top:16px"><label for="b-last5">轉帳帳號末 5 碼</label><input class="input" id="b-last5" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="5 個數字"><div class="hint last5-h"><p>請填寫預計用於轉帳的存款帳號末 5 碼（非金融卡卡號），若末 5 碼以 0 開頭，也須完整填寫。學生會將依據帳號末 5 碼及轉帳金額進行對帳。</p><ul><li>可使用銀行、郵局或 LINE Bank 帳戶轉帳，不接受街口支付、LINE Pay 等電子支付方式。</li><li>若使用郵局帳戶，請填寫 14 碼存簿帳號的末 5 碼。</li><li>每筆訂單請分別轉帳，勿將多筆訂單的款項合併轉帳。</li><li>若後續更換轉帳帳戶，可至「我的訂單」修改帳號末 5 碼。</li></ul></div></div>
${cs.length ? `<div class="field cashpick"${st.pay === 'cash' ? '' : ' hidden'} style="margin-top:16px">${pick}
<span class="hint">送出後還可以在訂單頁改時段。</span></div>` : ''}`;
      el.querySelectorAll('input[name=pay]').forEach((r) => r.addEventListener('change', () => {
        st.pay = r.value; el.querySelector('.last5').hidden = st.pay !== 'transfer';
        const cp = el.querySelector('.cashpick'); if (cp) cp.hidden = st.pay !== 'cash';
        changed(true);
      }));
      el.querySelectorAll('input[name=cash-slot]').forEach((r) => r.addEventListener('change', () => { st.cashSession = r.value; err(el.querySelector('input[name=cash-slot]'), null); changed(false); }));
      el.querySelectorAll('input[name=cash-day]').forEach((r) => r.addEventListener('change', () => {
        st.cashDay = r.value; if (cashSlot0() && dayOf(cashSlot0()) !== st.cashDay) st.cashSession = null;
        blocks('pay').forEach(R.pay); changed(false);
        const f = $('input[name=cash-slot]'); if (f) f.focus();
      }));
      bindFields(el);
      GS.live(el.querySelector('#b-last5'), GS.digitsCheck(5, '帳號末 5 碼'), { format: (v) => v.normalize('NFKC').replace(/\s+/g, ''), onChange: set('b-last5') });
    },
    total(el) {
      const x = estimate();
      el.innerHTML = `<div class="total"><span><span class="lab">訂單金額</span><br><span class="small muted">${e(x.text)}</span></span><span class="amt">${GS.money(x.total)}</span></div>`;
    },
    // 送出按鈕前的三句重點（詳細的在「注意事項」）
    know3(el) {
      el.innerHTML = `<ul class="know3">
<li>滿 <b>${g('threshold', 300)} 條</b>才製作，沒滿全額退款</li>
<li>辦公室領取${e(GS.Info ? GS.Info.pickupText(cat) : '時間待公布')}；寄送${e(GS.Info ? GS.Info.shipText(cat) : '貨到後寄出')}</li>
<li>結單、向廠商下單後就不能取消</li></ul>`;
    },
  };
  // ---------- 即時檢查（12/9 會長：學號、Email、手機都要即時回饋，參考露天電影院遇過的錯）----------
  const set = (id) => (v) => { st.f[id] = v; changed(false); };
  const sidShown = () => { const si = $('#b-sid'); return si && !si.closest('.sidf').hidden && !si.disabled ? si : null; };
  const buyerSid = () => { const si = sidShown(); return si && GS.sidCheck(si.value).ok ? GS.normSid(si.value) : ''; };
  // 有填學號、Email 還空著：提示可以直接用學校信箱
  function mailSug() {
    const box = $('#b-email-sug'), em = $('#b-email'); if (!box || !em) return;
    const sid = buyerSid();
    if (!sid || em.value.trim()) { box.hidden = true; box.innerHTML = ''; return; }
    const m = `${sid.toLowerCase()}@g.nccu.edu.tw`;
    box.innerHTML = `用學校信箱？<button type="button" class="linkbtn small" data-mail="${e(m)}">填入 ${e(m)}</button>`; box.hidden = false;
  }
  function liveContact(el) {
    GS.livePhone($('#b-phone', el), set('b-phone'));
    const si = $('#b-sid', el), em = $('#b-email', el);
    GS.watchEmail(em, null, set('b-email'), {
      ctx: () => ({ sid: buyerSid() }),
      onAlt: (a) => { const x = sidShown(); if (x) { x.value = a.sid; st.f['b-sid'] = a.sid; if (x._live) x._live.run('fix'); changed(false); } },
    });
    if (si) {
      GS.liveSid(si, set('b-sid'));
      // 學號改了，Email 的比對跟著更新
      const again = () => { if (em.value.trim() && em._live) em._live.run('sid'); mailSug(); };
      si.addEventListener('input', again); si.addEventListener('blur', again);
    }
    em.addEventListener('input', mailSug);
    const sug = $('#b-email-sug', el);
    if (sug) sug.addEventListener('click', (ev) => { const b = ev.target.closest('[data-mail]'); if (!b) return; em.value = b.dataset.mail; st.f['b-email'] = em.value; em._live.run('fix'); mailSug(); changed(false); });
    mailSug();
  }
  // 12/14 Ant 建議、會長同意：有繳會費的同學自己買，第 3 步的姓名、學號還空著（或還是上次帶入的）就帶入第 1 步第一位的資料，
  // 旁邊提醒「幫別人買的話請改成你自己的」；同學自己改過就不再蓋掉
  // 取消勾「我有繳會費」：帶入的提示拿掉（帶入的字留著，同學自己決定要不要改）
  function clearAuto() { st.auto = { name: '', sid: '' }; const h = $('#b-auto'); if (h) h.hidden = true; }
  function autoBuyer() {
    const m = memberUse() && st.members[0];
    const nm = m ? m.name.trim() : '', sid = m && GS.sidCheck(m.sid).ok ? GS.normSid(m.sid) : '';
    const a = st.auto || (st.auto = { name: '', sid: '' });
    const put = (id, v, key) => {
      const cur = (st.f[id] || '').trim();
      if (!v || (cur && cur !== a[key])) return;
      st.f[id] = v; a[key] = v;
      const inp = $('#' + id); if (inp && inp.value !== v) { inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); }
    };
    put('b-name', nm, 'name');
    if (!st.notStudent) put('b-sid', sid, 'sid');
    const hint = $('#b-auto');
    if (hint) hint.hidden = !((a.name && (st.f['b-name'] || '').trim() === a.name) || (a.sid && (st.f['b-sid'] || '').trim() === a.sid));
  }
  function bindFields(el) {
    el.querySelectorAll('input.input[id]').forEach((inp) => {
      if (!FIELDS.includes(inp.id)) return;
      if (st.f[inp.id] != null) inp.value = st.f[inp.id];
      inp.addEventListener('input', () => { st.f[inp.id] = inp.value; err(inp, null); changed(false); });
    });
  }
  function setQty(n) {
    st.qty = Math.max(1, Math.min(maxQty(), Math.floor(n) || 1));
    blocks('qty').forEach(R.qty); blocks('members').forEach(R.members); blocks('delivery').forEach(R.delivery); changed(true);
  }
  function changed(full) {
    blocks('total').forEach(R.total);
    save();
    subs.forEach((fn) => fn(estimate(), full));
  }

  // ---------- 錯誤訊息：寫在欄位下方，說怎麼改 ----------
  function err(inp, msg) {
    const box = inp.closest('.field') || inp.parentElement;
    let el = box.querySelector('.err');
    if (!msg) { inp.removeAttribute('aria-invalid'); if (el) el.remove(); return; }
    inp.setAttribute('aria-invalid', 'true');
    if (!el) { el = document.createElement('span'); el.className = 'err'; el.id = inp.id + '-err'; box.appendChild(el); inp.setAttribute('aria-describedby', el.id); }
    el.textContent = msg;
  }
  const slotText = (s) => `${GS.md(s.starts_at)} ${GS.time(s.starts_at)}–${GS.time(s.ends_at)}`;
  // v5：在校生填學號，領取時可以掃學生證（金鑰設定好、開放到辦公室領才有）
  const sidOn = () => !!(cat && cat.sid_pickup);
  const cashSlot0 = () => (st.cashSession && cat && cat.cash_sessions ? cat.cash_sessions.find((s) => s.id === st.cashSession) : null);
  const cashSlot = () => (st.pay === 'cash' ? cashSlot0() : null);
  const dayOf = (s) => GS.md(s.starts_at), timeOf = (s) => `${GS.time(s.starts_at)}–${GS.time(s.ends_at)}`;
  function validate(groups) {
    const want = (k) => !groups || groups.includes(k);
    let first = null;
    const lb = (id, req) => { const inp = $('#' + id); if (inp && inp._live && inp._live.bad(req) && !first) first = inp; };
    const chk = (id, ok, msg) => { const inp = $('#' + id); if (!inp) return; const x = inp.value.trim(); const m = !x ? msg[0] : (ok(x) ? null : msg[1]); err(inp, m); if (m && !first) first = inp; };
    if (want('members') && memberUse()) st.members.forEach((it, i) => {
      const a = $('#m-sid-' + i), b = $('#m-name-' + i); if (!a) return;
      const sid = a.value.trim(), nm = b.value.trim();
      if (sid && !nm) { err(b, '填了學號，也要填姓名'); first = first || b; } else err(b, null);
      if (nm && !sid) { err(a, '填了姓名，也要填學號'); first = first || a; } else { err(a, null); if (sid && a._live && a._live.bad()) first = first || a; }
    });
    if (want('delivery') && st.delivery === 'ship') {
      if (!st.rSame) {
        chk('r-name', () => true, ['請填收件人真實姓名', '']);
        lb('r-phone', '請填收件人手機');
      }
      const rs = $('#r-store');
      if (rs && !GS.stores.ready() && !GS.stores.failed() && GS.normStore(rs.value)) { GS.stores.load(); err(rs, '正在查門市資料，請等一下再按一次'); if (!first) first = rs; }
      else lb('r-store', '請填 7-ELEVEN 門市店號');
      if (GS.stores.failed()) chk('r-store-name', () => true, ['請填門市名稱', '']);
    }
    if (want('contact')) {
      chk('b-name', (x) => x.length <= 30, ['請填訂購人姓名', '姓名太長了']);
      lb('b-phone', '請填手機號碼');
      // v12（12/13 范魁）：學號必填；不是在校生的勾「我不是在校生」
      if (sidShown()) lb('b-sid', st.notStudent ? null : '請填學號，或勾選「我是校友或校外人士」');
      // 打錯的說明（和「改成…」「沒錯，就是這個」按鈕）顯示在欄位下方
      lb('b-email', '請填 Email');
    }
    if (want('pay') && st.pay === 'transfer') lb('b-last5', '請填轉帳帳號末 5 碼');
    if (want('pay') && st.pay === 'cash' && cat && cat.cash_sessions && cat.cash_sessions.length) {
      const r = $('input[name=cash-slot]') || $('input[name=cash-day]');
      if (r) { const m = cashSlot() ? null : r.name === 'cash-day' ? '請先選哪一天來付現金，再選時段' : '請選一個你會來付現金的時段'; err(r, m); if (m && !first) first = r; }
    }
    return first;
  }

  // 送出的門市名稱：清單上的官方名稱（資料庫那邊也會用清單的名稱）；清單抓不到時才用同學填的
  const storeName = () => { const s = GS.stores.get(GS.normStore(fv('r-store'))); return s ? s.name : fv('r-store-name'); };
  function payload() {
    const ship = st.delivery === 'ship';
    return {
      ...(tester ? { tester_key: tester } : {}),
      buyer_name: fv('b-name'), phone: GS.normPhone(fv('b-phone')), email: GS.cleanEmail(fv('b-email')),
      delivery: st.delivery, payment_method: st.pay, payer_last5: st.pay === 'transfer' ? fv('b-last5').normalize('NFKC').replace(/\s+/g, '') : null,
      cash_session: cashSlot() ? cashSlot().id : null,
      // v12：學號必填（寄送的也送；資料庫只在到辦公室領取時存雜湊）；勾了「我不是在校生」就不用
      buyer_sid: st.notStudent ? null : (GS.normSid(fv('b-sid')) || null), not_student: !!st.notStudent,
      promo_code: promoOk() ? promo.code : undefined,
      items: Array.from({ length: st.qty }, (_, i) => {
        const m = memberUse() && i < memRoom() ? memberList()[i] : null;   // v17：最後幾條是奶娃價
        return m ? { member_sid: GS.normSid(m.sid), member_name: m.name.trim() } : {};
      }),
      shipment: ship ? { recipient_name: st.rSame ? fv('b-name') : fv('r-name'), recipient_phone: GS.normPhone(st.rSame ? fv('b-phone') : fv('r-phone')), store_id: GS.normStore(fv('r-store')), store_name: storeName() } : null,
      naiwa: naiwa ? { sid: naiwa.sid, name: naiwa.name } : undefined,   // v17：伺服器再比對一次，對不上就不成立訂單
      ref: GS.ref || undefined,   // v8：從哪個連結進來（common.js 記在這台裝置 30 天）
    };
  }

  // ---------- 草稿：填到一半的資料只存在這台裝置 24 小時，不經過伺服器 ----------
  function save() { try { localStorage.setItem(DRAFT, JSON.stringify({ t: Date.now(), qty: st.qty, members: st.members, memUse: st.memUse, rSame: st.rSame, delivery: st.delivery, pay: st.pay, cashSession: st.cashSession || null, notStudent: st.notStudent, f: st.f })); } catch (x) { /* 無痕模式 */ } }
  function restore() {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT) || 'null');
      if (!d || Date.now() - d.t > 86400000) { localStorage.removeItem(DRAFT); return; }
      if (d.qty > 0) st.qty = Math.floor(d.qty);
      if (Array.isArray(d.members) && d.members.length) st.members = d.members.map((m) => ({ sid: String(m.sid || ''), name: String(m.name || '') }));
      st.memUse = d.memUse === true || (d.memUse === undefined && st.members.some((m) => m.sid.trim() && m.name.trim()));
      st.rSame = d.rSame !== false; st.notStudent = d.notStudent === true;
      st.delivery = d.delivery === 'ship' ? 'ship' : 'pickup'; st.pay = d.pay === 'cash' ? 'cash' : 'transfer'; st.cashSession = typeof d.cashSession === 'string' ? d.cashSession : null; st.f = d.f || {};
    } catch (x) { /* 草稿壞掉就略過 */ }
  }

  // ---------- 人機驗證（Turnstile）：每次比對、送出都要一個新的驗證碼 ----------
  // 12/14：驗證碼只能用一次，即時比對、看摘要、送出排隊拿（withCaptcha）；過期（停留超過 5 分鐘）會自動重新驗證
  const tsWanted = () => !!(C.turnstileSiteKey && C.backend === 'supabase');
  let tsToken = '';   // 驗證完成時 Turnstile 交給 gsTsOk 的驗證碼（一次只能用一次）
  // 12/14 03:21 會長實測：送出時沒驗證（會費優惠價沒比對）→ 伺服器（gs-order 第 12 版）在驗證通過後發 60 分鐘的通行證，
  // 之後的即時比對、看摘要、送出都用它，不用再點驗證框；驗證框也先收起來。舊版伺服器不發通行證時，照原本每次換新的驗證碼
  let tsPass = '', tsPassExp = 0, tsUsed = '', tsEl = null;
  let verifyTries = 0;   // 12/14 04:16 折衷：請他重新驗證過一次、還是過不了，就改用備援（摘要先以預購價計算、照收、人工確認）
  const passOk = () => !!tsPass && Date.now() / 1000 < tsPassExp - 60;
  const showCaptcha = (on) => { if (tsEl) tsEl.hidden = !on; };
  async function captchaToken(wait) {
    if (!tsWanted()) return '';
    if (passOk()) return tsPass;
    if (tsEl && tsEl.hidden) { showCaptcha(true); captchaReset(); }   // 通行證過期：驗證框拿出來重新驗證
    const end = Date.now() + (wait || 10000);
    while (Date.now() < end) {
      if (passOk()) return tsPass;
      const t = tsToken || (window.turnstile ? window.turnstile.getResponse() : '');
      if (t && t !== tsUsed) return t;
      await new Promise((r) => setTimeout(r, 250));
    }
    return '';
  }
  function captchaReset() { tsToken = ''; try { if (window.turnstile) window.turnstile.reset(); } catch (x) { /* 沒有載入 */ } }
  function keepPass(r) {
    const p = r && typeof r === 'object' ? r.ts_pass : '';
    if (typeof p === 'string' && /^gsp1\.\d{10}\.[0-9a-f]{64}$/.test(p)) { tsPass = p; tsPassExp = Number(p.split('.')[1]); showCaptcha(false); verifyTries = 0; }
  }
  let tsLock = Promise.resolve();
  function withCaptcha(fn, wait) {
    const run = tsLock.then(async () => {
      const t = await captchaToken(wait);
      const viaPass = !!t && t === tsPass;
      let res;
      try { res = await fn(t); return res; } finally {
        if (t && !viaPass) { tsUsed = t; tsToken = ''; }
        keepPass(res);
        // 通行證失效（例如換了網路）：伺服器當成沒驗證 → 丟掉通行證，下次重新驗證
        if (viaPass) { try { if (/"unverified":true|:"unverified"/.test(JSON.stringify(res || {}))) { tsPass = ''; tsPassExp = 0; } } catch (x) { /* 略過 */ } }
        if (t && !passOk()) { showCaptcha(true); captchaReset(); }
      }
    });
    tsLock = run.then(() => {}, () => {});
    return run;
  }
  // 驗證出錯：最多自動重試 3 次（12/14 會長：不要無限重來）；成功一次就歸零
  let tsErr = 0;
  window.gsTsOk = (t) => { tsErr = 0; if (typeof t === 'string') tsToken = t; liveRetry(); };
  window.gsTsExpired = () => { if (!passOk()) captchaReset(); };
  window.gsTsError = () => { if (tsErr < 3) { tsErr += 1; setTimeout(captchaReset, 3000); } return true; };

  // 12/14 03:45 會長：有填繳會費同學卻沒有通過驗證（通行證過期、換了網路）→ 不送出、不開摘要；關掉確認視窗、打開驗證框請他重新驗證
  const needsVerify = () => tsWanted() && memberUse() && memberList().length > 0;
  const tokenNow = () => { const t = tsToken || (window.turnstile ? window.turnstile.getResponse() : ''); return t && t !== tsUsed ? t : ''; };
  const canFallback = () => verifyTries >= 1 || tsErr >= 3;   // 請他重新驗證過一次，或驗證框一直出錯
  const useFallback = () => { st.capFallback = true; };
  function needVerify(kind) {
    verifyTries += 1;
    tsPass = ''; tsPassExp = 0; st.pc = null; st.pcKey = ''; st.capFallback = false;
    const d = document.getElementById('confirm'); if (d && d.open) d.close();
    showCaptcha(true); captchaReset();
    const fe = $('#form-err');
    if (fe) {
      fe.textContent = (kind === 'send' ? '人機驗證已經過期，訂單還沒送出。' : '人機驗證還沒完成，所以還沒比對會費名單。')
        + '請完成下面的人機驗證，再按一次「看訂單摘要」。驗證框一直出不來或過不了的話，再按一次「看訂單摘要」也可以先以' + GS.pn('general') + '送出，之後私訊學生會人工確認。';
      fe.hidden = false;
    }
    const c = tsEl || $('#captcha'); if (c && c.scrollIntoView) c.scrollIntoView({ behavior: 'smooth', block: 'center' });
    GS.track('member_check', { result: kind === 'send' ? 'need_captcha_send' : 'need_captcha' });
  }

  // ---------- 看訂單摘要時的會費名單比對 ----------
  async function precheck() {
    const filled = memberUse() ? memberList().length : 0;
    if (!filled) { st.pc = null; st.pcKey = ''; return null; }
    if (pcValid()) return st.pc;
    const key = pcKeyNow();
    const r = await withCaptcha((t) => GS.api.precheck(payload(), t));
    st.pc = r; st.pcKey = key; st.capFallback = false; changed(false);
    return r;
  }
  function memberResultHtml() {
    if (!pcValid()) return '';
    const pc = st.pc, list = memberList(), gp = GS.money(genPrice());
    // 12/16 范魁的文字
    if (pc.unverified) return `<p class="pc-note">因未能完成人機驗證，系統暫時無法確認${e(GS.pn('member'))}資格，填寫的 ${list.length} 位先以${e(GS.pn('general'))} ${gp} 計算。若確認已繳納學生會費，請於送出訂單後、付款前私訊學生會（IG ${e((C.seller && C.seller.instagram) || '@nccu_sa')}），我們將協助確認優惠資格及調整訂單金額。想現在就比對的話，關掉摘要、完成表單最下面的人機驗證，再按一次「看訂單摘要」。</p>`;
    const rows = pc.items.filter((it) => it.state !== 'none');
    if (!pc.reveal) return `<p class="pc-note">你填的 ${pc.members} 位繳會費同學裡，<b>${pc.matched} 位</b>符合${e(GS.pn('member'))}。${pc.limited ? '有幾位因為這個網路比對太多次，這次沒有比對，先以' + GS.pn('general') + '計算。' : ''}</p>`;
    return `<ul class="pc-list">${rows.map((it) => {
      const m = list[it.seq - 1]; const who = m ? `${e(m.name.trim())}（學號末四碼 ${e(m.sid.trim().slice(-4).toUpperCase())}）` : `第 ${it.seq} 條`;
      const t = it.state === 'match' ? `<b class="ok">${e(GS.pn('member'))}</b>` : it.state === 'limited' ? `這個網路比對太多次，先以${GS.pn('general')} ${gp} 計算`
        : it.state === 'used' ? `${e(GS.pn('member'))}已經用過了，以${GS.pn('general')} ${gp} 計算` : `查不到繳費紀錄，以${GS.pn('general')} ${gp} 計算`;
      return `<li><span>${who}</span><span>${t}</span></li>`;
    }).join('')}</ul>${pc.limited ? '<p class="small muted">同一個網路一小時內能比對的人數有限制，可以晚一點再試，或改用手機網路。</p>' : ''}${rows.some((it) => it.state === 'nomatch') ? '<p class="small muted">比對不到可能是學號或姓名打錯，可以關掉摘要改好再看一次；確定有繳會費的話，送出後私訊學生會，我們人工確認。</p>' : ''}`;
  }

  // ---------- 確認：摘要＋勾選＋送出 ----------
  // 12/15 11:54 會長：排版難讀 → 金額放最上面、分「訂單內容／聯絡資料／送出前請確認」三段，每列同樣字級，說明小字放值的下面；
  // 勾選改成兩項＋同意（文字照會長給的；「到拿到前不能取消、7 天內退貨」那項不寫）
  const storeAddr = (id) => { const s = GS.stores.get(id); if (!s || !s.addr) return ''; const n = GS.storeCheck(id).note; return `<span class="sysf">${e(s.addr)}</span>${n ? `（${e(n)}）` : ''}`; };
  function confirmHtml(opts) {
    const p = payload(), x = estimate();
    const th = g('threshold', 300);
    const pickupT = GS.Info ? GS.Info.pickupText(cat) : '';
    const shipT = GS.Info ? GS.Info.shipText(cat) : '貨到後依序寄出';
    const pd = GS.Info ? GS.Info.pickupDate(cat) : { d: '2027/2/22（一）', prov: true };
    const edit = (step, label) => (opts && opts.edit ? ` <button type="button" class="linkbtn small" data-edit="${step}">改${label}</button>` : '');
    const row = (k, v, note) => `<div class="cf-row"><dt>${k}</dt><dd>${v}${note ? `<span class="cf-note">${note}</span>` : ''}</dd></div>`;
    const ship = p.delivery === 'ship';
    const pay = p.payment_method === 'transfer'
      ? [`轉帳，送出訂單後 ${g('transfer_hold_days', 3) * 24} 小時內`, `帳號末 5 碼 <span class="num">${e(p.payer_last5)}</span>`]
      : cashSlot() ? [`到${e(cashSlot().place)}付現金`, e(slotText(cashSlot()))] : ['到辦公室付現金', '預購截止前付清'];
    return `<div class="cf">
<div class="cf-total"><span class="cf-k">訂單金額</span><b class="num cf-amt">${GS.money(x.total)}</b><span class="cf-sub">${e(x.text)}</span>${promoOk() ? `<span class="cf-sub">已套用早鳥優惠代碼 <b>${e(promo.code)}</b></span>` : ''}</div>
${pcValid() ? `<h3 class="cf-h">會費名單比對</h3><div class="cf-pc">${memberResultHtml()}</div>` : ''}
<h3 class="cf-h">訂單內容</h3>
<dl class="cf-list">
${row('數量', `${p.items.length} 條${x.nMem || x.nNaiwa ? `（${[x.nNaiwa ? `奶娃價 ${x.nNaiwa} 條` : '', x.nMem ? `${e(GS.pn('member'))} ${x.nMem} 條` : ''].filter(Boolean).join('、')}）` : ''}${edit('qty', '數量')}`)}
${naiwa && x.nNaiwa ? row('奶娃價', `${e(naiwa.name)}（學號末四碼 <span class="num">${e(String(naiwa.sid).slice(-4))}</span>）`, `每人 ${naiwa.qty} 條，用過就不能再用；取消訂單會還回去。`) : ''}
${ship ? row('領取方式', `7-ELEVEN 超商取貨：<span class="sysf">${e(p.shipment.store_name)}</span>（${e(p.shipment.store_id)}）${edit('delivery', '領取方式')}`, [storeAddr(p.shipment.store_id), `收件人 ${e(p.shipment.recipient_name)}`, e(shipT)].filter(Boolean).join('<br>'))
        : row('領取方式', `學生會辦公室領取${edit('delivery', '領取方式')}`, e(pickupT))}
${row('付款', pay[0] + edit('pay', '付款'), pay[1])}
${row('預購截止', cat && cat.preorder_close_at ? GS.dt(cat.preorder_close_at) : T(null))}
</dl>
<h3 class="cf-h">聯絡資料<span class="cf-hint">請確認以下資料是否正確</span></h3>
<dl class="cf-list">
${row('訂購人', e(p.buyer_name) + edit('contact', '聯絡資料'))}
${row('手機', `<span class="num">${e(GS.phoneShow(p.phone))}</span>`, '供商品領取及寄送相關事宜聯繫使用。')}
${p.buyer_sid ? row('學號', `<span class="num">${e(p.buyer_sid)}</span>`, '領取時掃學生證要對得上') : ''}
${row('Email', `<span class="cf-mail">${e(p.email)}</span>`, '訂單確認信及到貨通知將寄送至此 Email。')}
</dl>
<h3 class="cf-h">送出前請確認</h3>
<div class="checks">${[
      // 12/16 范魁：四項
      `我了解本次畢業領巾採預購成團制，已付款的訂購數量須達 ${th} 條才會製作，若未達成團門檻，學生會將全額退款（含運費）。`,
      `我了解學生會辦公室領取及超商寄送預計自 ${e(pd.d)}起開始${pd.prov ? '（暫定）' : ''}，實際時程以學生會後續通知為準。`,
      '我了解領巾圖片為設計示意圖，實際成品以實物為準。',
      // 12/17 01:21 會長：預購須知併進常見問題
      '我已閱讀「<button type="button" class="linkbtn" data-term="faq-all">常見問題與預購須知</button>」之完整內容，並同意相關交易條件。',
    ].map((t, i) => `<label class="check"><input type="checkbox" id="ck${i}"><span>${t}</span></label>`).join('')}</div>
<p class="err" id="send-err" role="alert" hidden style="margin-top:10px"></p></div>`;
  }
  const T = GS.pending;
  let sending = false;
  async function submit(btn) {
    if (sending) return;
    const er = $('#send-err');
    const cks = $$('.checks input');
    if (!cks.every((c) => c.checked)) { er.textContent = `請先勾選上面${'零一二三四五六'[cks.length] || cks.length}項，確認後才能送出。`; er.hidden = false; return; }
    sending = true; er.hidden = true;
    const label = btn.innerHTML; btn.disabled = true; btn.textContent = '送出中…';
    const undo = () => { btn.disabled = false; btn.innerHTML = label; sending = false; };
    // 備援（12/14 04:16）：摘要已經寫「先以預購價計算」→ 照收、標記沒驗證；不然沒驗證就不送
    const fb = !!(st.capFallback && pcValid() && st.pc && st.pc.unverified);
    if (!fb && needsVerify() && !passOk() && !tokenNow()) { undo(); needVerify('send'); return; }
    try {
      const p = payload(); p.agree_rules = true; p.agree_privacy = true;
      if (fb) p.captcha_fallback = true;
      const r = await withCaptcha((t) => GS.api.createOrder(p, t), fb ? 1500 : undefined);
      GS.rememberToken(r.lookup_token);
      try { localStorage.removeItem(DRAFT); sessionStorage.removeItem(NAIWA); } catch (x) { /* 無痕模式 */ }
      const x = estimate();
      // GA 的 purchase＝送出訂單（還沒付款）；實際收款看後台
      GS.track('purchase', { currency: 'TWD', value: x.total, delivery: st.delivery, payment_type: st.pay, member_qty: x.nMem || 0, naiwa_qty: x.nNaiwa || 0,
        items: [{ item_name: '政大美式畢業領巾', quantity: x.qty }] });
      setTimeout(() => { location.href = 'order.html#t=' + r.lookup_token + '&new=1'; }, GS._ga ? 300 : 0);
    } catch (x) {
      if (/人機驗證已經過期/.test(String((x && x.message) || ''))) { undo(); needVerify('send'); return; }   // 伺服器擋下（第 12 版 need_captcha）
      er.textContent = '抱歉，訂單沒有送出：' + (x && x.message ? x.message : '連線有問題') + '。你填的資料都還在，可以改好再送一次；一直不行的話請私訊學生會 IG。';
      GS.track('submit_error', { reason: GS.Order.errCode(x) });
      er.hidden = false; btn.disabled = false; btn.innerHTML = label; sending = false;
    }
  }

  // GA 用：錯誤分類成固定代號（不送錯誤訊息原文，裡面可能有同學填的東西）
  const errCode = (x) => {
    const m = String((x && x.message) || '');
    if (!m || /Failed to fetch|NetworkError|Load failed|連線/.test(m)) return 'network';
    if (/截止|還沒開始|暫停/.test(m)) return 'sales_closed';
    if (/1 小時|太多/.test(m)) return 'rate_limit';
    if (/人機|驗證/.test(m)) return 'captcha';
    if (/信箱網域|Email/.test(m)) return 'email';
    if (/手機/.test(m)) return 'phone';
    if (/學號|姓名|會費/.test(m)) return 'member';
    if (/門市|收件人|寄送/.test(m)) return 'shipment';
    if (/時段|現金/.test(m)) return 'cash_slot';
    if (/末五碼|轉帳/.test(m)) return 'transfer';
    if (/名額|數量|條/.test(m)) return 'quantity';
    if (/重新整理/.test(m)) return 'reload';
    return 'other';
  };

  GS.Order = {
    get cat() { return cat; }, st, estimate, memberList, validate, payload, confirmHtml, submit, setQty, precheck, errCode,
    needsVerify, needVerify, canFallback, useFallback,   // 12/14 03:45、04:16
    promo, promoOk, applyPromo, clearPromo, genPrice, listPrice, memPrice, memList, memPromo, memberOn, promoEnd, normCode,   // v12
    get naiwa() { return naiwa; }, setNaiwa, naiwaN, naiwaSaved,   // v17 奶娃價
    render(root) { Object.keys(R).forEach((k) => $$(`[data-block="${k}"]`, root).forEach(R[k])); },
    // 公用電腦：清掉草稿和這台裝置記住的訂單連結
    // 12/14：優惠代碼（gs_promo_v1）也一起清
    tester: () => tester,
    clearLocal() { try { localStorage.removeItem(DRAFT); localStorage.removeItem('gs_tokens'); localStorage.removeItem(PROMO); localStorage.removeItem(TESTER); sessionStorage.removeItem(NAIWA); } catch (x) { /* 無痕模式 */ } naiwa = null; promo.code = ''; promo.ok = false; memStash.length = 0; },
    onChange(fn) { subs.push(fn); },
    // 讀規則；回傳 catalog（讀不到時丟錯）
    init() {
      restore();
      GS.Order.render();
      GS.Order.ready = GS.api.catalog().then((c) => {
        cat = c; if (GS.applyContent) GS.applyContent(c); fixChoice(); GS.Order.render(); changed(true);
        // v12：存著的代碼再跟伺服器確認一次（可能已經過期或被後台換掉）；過期的就不算
        if (promo.code && c.promo && c.promo.on && promo.ok) applyPromo(promo.code, 'stored');
        else if (promo.code && !(c.promo && c.promo.on)) { promo.ok = false; savePromo(); blocks('promo').forEach(R.promo); blocks('members').forEach(R.members); paintLive(); changed(true); }
        return c;
      });
      return GS.Order.ready;
    },
    ready: Promise.resolve(null),
    // 12/13：開賣倒數到 0 時重新讀開賣狀態。只更新同一個 catalog 物件，不重畫表單（填到一半的內容不動）
    refresh() { return GS.api.catalog().then((c) => { if (cat) Object.assign(cat, c); else cat = c; changed(false); return cat; }); },
    closedText() {
      if (!cat || cat.is_open) return '';
      if (cat.paused) return cat.pause_message || '預購暫停接單中，請稍後再來。下過訂單的人可以查訂單看進度。';
      return cat.closed ? '預購已經截止。下過訂單的人可以查訂單看進度。' : `預計 ${GS.dt(cat.preorder_open_at)} 開放預購。`;
    },
    loadTurnstile(el) {
      if (!(C.turnstileSiteKey && C.backend === 'supabase') || !el) return;
      tsEl = el;
      const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js'; s.async = true; document.head.appendChild(s);
      // 12/14：淺色（白底表單上不要黑框）；過期不自動換，交給 gsTsExpired 重新驗證；拿到新驗證碼時通知即時比對
      el.innerHTML = `<div class="cf-turnstile" data-sitekey="${e(C.turnstileSiteKey)}" data-language="zh-tw" data-theme="light" data-refresh-expired="manual" data-callback="gsTsOk" data-expired-callback="gsTsExpired" data-error-callback="gsTsError"></div>`;
    },
  };
})();
