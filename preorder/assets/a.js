// 版本 A：海報＋兩欄下單
(function () {
  const C = window.GS_CONFIG, GS = window.GS, $ = GS.$, O = GS.Order, e = GS.esc;
  GS.$$('[data-pn]').forEach((x) => { x.textContent = GS.pn(x.dataset.pn); });
  GS.reveal(); GS.testPill('A'); GS.inAppHint();
  // 試作頁：「說明」裡多一個按鈕，看開賣前倒數
  if (GS.api.isTest) {
    const acts = $('.teststrip .acts');
    if (acts) {
      acts.insertAdjacentHTML('beforeend', '<a class="linkbtn" href="?preview=countdown" style="display:inline-flex;align-items:center">看開賣前倒數</a>');
    }
  }
  // 會跟著後台內容更新的部分
  const paint = () => {
    GS.Info.footer($('#foot')); GS.Info.specs($('#specs'));
    const ct = C.content || {};
    $('#h-lede').textContent = ct.lede || `畢業領巾實驗室問卷最高票的那一款，品牌藍底、白色刺繡。`;
    // 第一屏兩側的年份大字（1927／2027）：12/8 20:44 會長說拿掉，不再顯示（後台的 hero_mark 設定不再使用）
  };
  paint(); document.addEventListener('gs:content', paint);
  // 後台內容一直讀不到（網路不通）時，5 秒後照預設值畫頁尾
  setTimeout(() => { if (!GS.contentReady) { GS.contentReady = true; paint(); } }, 5000);

  // ---------- 開場：整面攝影棚，跟著捲動，領巾落到假人台上 ----------
  const hero = $('#hero'), pin = $('.pin'), bot = $('#botrow');
  // 12/8 21:07 會長：跟著捲動播、轉慢一點（捲動距離加長），捲到快結束時可以按「重播」回到開頭
  GS.Intro.scroll({ host: hero, box: $('#film'), base: 'assets/', replay: $('#replay'), cue: $('#cue') });
  $('#cta').addEventListener('click', () => { GS.Intro.markSeen(); GS.track('cta_click', { where: 'hero' }); });
  // 直式排版（手機、接近正方形的視窗）：攝影棚只佔上面，下緣停在標題上方
  const stacked = matchMedia('(max-width:899px),(max-aspect-ratio:13/10)');
  const fit = () => {
    if (!stacked.matches) { hero.style.removeProperty('--fb'); return; }
    hero.style.setProperty('--fb', Math.max(0, Math.round(pin.getBoundingClientRect().bottom - bot.getBoundingClientRect().top - 40)) + 'px');
  };
  fit(); addEventListener('resize', fit); if (document.fonts) document.fonts.ready.then(fit);

  // ---------- 商品圖庫：正面、兩側近看、攝影棚 ----------
  GS.$$('.thumbs button').forEach((b) => b.addEventListener('click', () => {
    GS.$$('.thumbs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    const img = $('#gimg'); img.src = b.dataset.src; img.alt = b.dataset.alt; $('#gcap').textContent = b.dataset.cap;
  }));
  $('#cta2').addEventListener('click', () => { GS.Intro.markSeen(); GS.track('cta_click', { where: 'gallery' }); });

  // ---------- 價格：套用優惠代碼時，原價劃掉、數字往下跳到代碼價（v12，12/13 會長）----------
  // 23:47 起會費優惠價也一起切換；12/14 00:00 會長：試過轉盤數字、散開線條、上方提示條，太醜，維持原本這個動畫
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tween(el, from, to, ms) {
    const t0 = performance.now();
    const step = (t) => { const p = Math.min(1, (t - t0) / ms), k = 1 - Math.pow(1 - p, 3); el.textContent = GS.money(Math.round(from + (to - from) * k)); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function paintOne(sel, lp, np, on, anim) {
    const el = $(sel); if (!el) return;
    if (!on || np >= lp) { el.classList.remove('has-promo', 'promo-anim'); el.textContent = GS.money(lp); return; }
    el.classList.add('has-promo');
    el.innerHTML = `<s class="was">${GS.money(lp)}</s><span class="now">${GS.money(np)}</span>`;
    if (anim && !calm()) {
      el.classList.remove('promo-anim'); void el.offsetWidth; el.classList.add('promo-anim');
      const now = el.querySelector('.now'); now.textContent = GS.money(lp);
      setTimeout(() => tween(now, lp, np, 900), 450);
    }
  }
  // v17（12/18 會長）：奶娃價解鎖後，三個「一般預購價」的位置改叫「奶娃價」，原本的價格劃掉、跳到奶娃價（同一個動畫）
  const relabel = (el, naiwaOn) => { const lab = el && el.previousElementSibling; if (lab && lab.dataset.pn) lab.textContent = naiwaOn ? '奶娃價' : GS.pn(lab.dataset.pn); };
  function paintGen(anim) {
    const on = O.promoOk(), cr = O.naiwa;
    ['#m-gen', '#mp-gen', '#pp-gen'].forEach((k) => {
      relabel($(k), !!cr);
      if (cr) paintOne(k, O.genPrice(), cr.price, true, anim); else paintOne(k, O.listPrice(), O.genPrice(), on, anim);
    });
    ['#m-mem', '#mp-mem', '#pp-mem'].forEach((k) => paintOne(k, O.memList(), O.memPrice(), on && O.memPromo(), anim));
    fit();
  }
  document.addEventListener('gs:promo', (ev) => paintGen(!!(ev.detail && ev.detail.on)));
  document.addEventListener('gs:naiwa', (ev) => paintGen(!!(ev.detail && ev.detail.anim)));
  document.addEventListener('gs:content', () => { if (O.naiwa) paintGen(false); });   // 後台內容讀到後價格叫法會被重設
  // 按「看訂單摘要」時，還沒套代碼、而且有幾條是預購價：跳出視窗，可以輸入代碼或「忍痛放棄」（12/13 范魁）
  function promoAsk() {
    return new Promise((res) => {
      const cat = O.cat, gp = GS.money(O.listPrice()), pp = GS.money(cat.promo.price), x = O.estimate(), n = x.nGen, nm = O.memPromo() ? x.nMem : 0;
      const parts = [n ? `${n} 條${e(GS.pn('general'))}從 ${gp} 變 <b>${pp}</b>` : '', nm ? `${nm} 條${e(GS.pn('member'))}從 ${GS.money(O.memList())} 變 <b>${GS.money(cat.promo.member_price)}</b>` : ''].filter(Boolean);
      const save = n * (O.listPrice() - cat.promo.price) + nm * (O.memList() - (cat.promo.member_price || 0));
      const d = document.createElement('dialog'); d.className = 'ask promo-ask';
      // 12/15 01:22 會長給的文字（金額、期限照後台設定；代碼不折會費優惠價時，不寫會費那一行）
      const nt = (v) => 'NT' + GS.money(v), withMem = O.memPromo() && cat.member_price_enabled !== false;
      d.innerHTML = `<h3 class="h3">有早鳥優惠代碼嗎？</h3>
<p>只要至學生會 Instagram 指定影片下方留言，即可取得早鳥優惠代碼！使用期限至 ${e(O.promoEnd())}${withMem ? '，且可與會費優惠同時使用' : ''}。</p>
<ul class="promo-list"><li>一般${e(GS.pn('general'))}：${nt(O.listPrice())} → <b>${nt(cat.promo.price)}</b>／條</li>${withMem ? `<li>${e(GS.pn('member'))}：${nt(O.memList())} → <b>${nt(cat.promo.member_price)}</b>／條</li>` : ''}</ul>
<p>記得在送出訂單前輸入早鳥優惠代碼，享有更優惠的預購價格！</p>
<div class="promo-row"><input class="input promo-in" id="ask-code" maxlength="30" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="早鳥優惠代碼" value="${e(O.promo.code)}"><button type="button" class="btn btn-primary" data-r="apply">套用</button></div>
<p class="err" id="ask-err" role="alert" hidden></p>
<div class="row"><button type="button" class="btn btn-ghost" data-r="skip">不用代碼，直接以 ${GS.money(x.total)} 結帳</button></div>`;
      document.body.appendChild(d);
      const inp = d.querySelector('#ask-code'), er = d.querySelector('#ask-err'), ap = d.querySelector('[data-r=apply]');
      const done = (v) => { d.close(); d.remove(); res(v); };
      const go = async () => {
        ap.disabled = true; ap.textContent = '確認中…';
        const ok = await O.applyPromo(inp.value, 'popup');
        ap.disabled = false; ap.textContent = '套用';
        if (ok) done('ok'); else { er.textContent = O.promo.err || '代碼不正確，請再確認一次'; er.hidden = false; inp.focus(); }
      };
      ap.addEventListener('click', go);
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); go(); } });
      inp.addEventListener('input', () => { er.hidden = true; });
      d.querySelector('[data-r=skip]').addEventListener('click', () => { O.promo.skip = true; GS.track('promo_skip', { qty: n }); done('skip'); });
      d.addEventListener('cancel', () => { d.remove(); res('cancel'); });
      d.showModal(); inp.focus();
    });
  }

  // ---------- 下單 ----------
  O.onChange((x) => {
    $('#mb-amt').textContent = GS.money(x.total);
    $('#mb-note').textContent = x.nMem || x.nNaiwa ? [x.nNaiwa ? `奶娃價 ${x.nNaiwa} 條` : '', x.nMem ? `${GS.pn('member')} ${x.nMem} 條` : '', x.nGen ? `${GS.pn('general')} ${x.nGen} 條` : ''].filter(Boolean).join('・') : `訂單金額・${x.qty} 條`;   // 12/16 范魁：「預估金額」統一叫「訂單金額」
    $('#mb-detail').innerHTML = `<ul>${x.lines.map(([a, b]) => `<li><span>${e(a)}</span><span class="num">${e(b)}</span></li>`).join('')}<li class="tot"><span>訂單金額</span><span class="num">${GS.money(x.total)}</span></li></ul>${x.note ? `<p>${e(x.note)}</p>` : ''}`;
  });
  O.init().then((cat) => {
    // 12/9：資料載好才顯示截止時間（之前先出現「—」或寫死的日期）
    $('#h-close').textContent = cat.preorder_close_at ? GS.dt(cat.preorder_close_at) : '待公布'; $('#h-close-cap').hidden = false;
    $('#h-close-m').textContent = cat.preorder_close_at ? GS.md(cat.preorder_close_at) + ' ' + GS.time(cat.preorder_close_at) : '待公布'; $('#m-close').hidden = false;
    $('#m-mem').textContent = $('#mp-mem').textContent = GS.money(cat.price_member); $('#m-gen').textContent = $('#mp-gen').textContent = GS.money(cat.price_general);   // 套了代碼的話下面 paintGen 會改成劃價
    // 12/9 會長同意 GPT 的建議：成團條件和領取時間放在價格旁（領取時間跨年寫年份；在後台「開賣設定」改）
    $('#m-pick').innerHTML = GS.Info.pickupShort(cat);
    $("#m-thr").textContent = `滿 ${cat.threshold} 條`; $("#m-thr-n").textContent = `未達 ${cat.threshold} 條成團門檻將全額退款`; $('#m-terms-d').hidden = false;   // 12/15 11:09 會長：成團小字
    // 12/14 審查：「｜」放在每段前面，行首那一根由 CSS 裁掉（之前放在後面，折行時會掛在行尾）
    $('#m-terms').innerHTML = `<span class="tw">${[`滿 ${cat.threshold} 條才製作`, `辦公室領取${GS.Info.pickupText(cat)}`, '未達成團門檻將全額退款'].map((t) => `<span>${GS.esc(t)}</span>`).join('')}</span>`; $('#m-terms').hidden = false;
    $('#pp-mem').textContent = GS.money(cat.price_member); $('#pp-gen').textContent = GS.money(cat.price_general);
    paintGen(false);
    // v12（12/13 會長）：私訊連結帶 ?code=NCCUSA27 → 自動填入、播切換動畫（存在這台裝置，週二點開、週四回來還在）。網址上的代碼拿掉
    const qs = new URLSearchParams(location.search), qc = qs.get('code');
    if (qc) {
      qs.delete('code'); history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : '') + location.hash);
      if (cat.promo && cat.promo.on) O.applyPromo(qc, 'link');
      else if (cat.promo && cat.promo.set) { O.promo.code = O.normCode(qc); O.promo.ok = false; O.promo.err = `這個代碼已經在 ${O.promoEnd()} 結束了`; GS.Order.render(); }
    }
    $('#p-close').textContent = cat.preorder_close_at ? `預購到 ${GS.dt(cat.preorder_close_at)}` : '預購中';
    if (cat.member_price_enabled === false) GS.$$('.member-only').forEach((x) => { x.hidden = true; });
    // 市價（config.js 的 texts.marketPrice，後台「頁面內容」可以改；要有查得到的依據）
    const mk = GS.tx('marketPrice', cat).trim();
    if (mk) { $('#pp-mkt-v').innerHTML = /^(是|yes|true|1)$/i.test(String(C.texts.marketStrike || '').trim()) ? `<s>${e(mk)}</s>` : e(mk); $('#pp-mkt-n').textContent = GS.tx('marketNote', cat); $('#pp-mkt').hidden = false; } else $('#pp-mkt').hidden = true;
    const hn = GS.tx('heroMemberNote', cat); $('#mp-n').textContent = hn ? `（${hn}）` : '';
    $('#m-ship').innerHTML = '+' + GS.money(cat.shipping_fee) + '<small>每筆</small>';
    GS.Info.faq($('#faq'), cat); GS.Info.timeline($('#timeline'), cat);   // 12/17：預購須知拿掉
    GS.progress($('#m-prog'), cat, { note: false }); GS.progress($('#h-prog'), cat, { note: false }); fit();   // 12/16：第一屏上面已經寫「滿 300 條」，進度條下面不再重複（達標後照樣寫「滿 300 條了，確定製作」）
    // 試作頁：網址加 ?preview=countdown 先看開賣前的樣子（70 秒後開賣；倒數到 0 會改讀真正的開賣狀態）
    if (GS.api.isTest && /[?&]preview=countdown\b/.test(location.search)) Object.assign(cat, { is_open: false, not_yet: true, sales: 'not_yet', preorder_open_at: new Date(Date.now() + 70e3).toISOString() });
    const goBtn = $('#go'), goLab = goBtn.textContent;
    // v13（12/15 會長）：開賣前、測試模式、帶著測試連結 → 表單照樣能用（一般人看到的是倒數、按鈕不能按）
    if (!cat.is_open && cat.not_yet && cat.test_mode && O.tester()) {
      const n = $('#closed'); n.textContent = '你是用開賣前測試連結進來的：可以下測試單。一般人現在看到的是開賣倒數，按鈕寫「預購即將啟動…」、不能按。'; n.hidden = false;
    } else if (!cat.is_open) {
      const n = $('#closed'); n.textContent = O.closedText(); n.hidden = false; goBtn.disabled = true; goBtn.textContent = cat.closed ? '預購已截止' : '預購即將啟動…';   // 12/15 01:18 會長
      // 12/13：還沒開賣時倒數（第一屏和表單上面），時間到了按鈕自己打開，不用重新整理
      if (cat.not_yet && cat.preorder_open_at) {
        n.insertAdjacentHTML('beforeend', ' <span class="cd-inline">還有 <b data-cd></b></span>');
        GS.Countdown(cat, () => { n.hidden = true; goBtn.disabled = false; goBtn.textContent = goLab; $('#cd-at').textContent = '表單可以送出了'; });
      }
    }
  }).catch((x) => {
    const fe = $('#form-err'); fe.textContent = '抱歉，現在讀不到預購資料（' + (x.message || '連線問題') + '）。請重新整理；一直不行的話請私訊學生會 IG。'; fe.hidden = false;
    $('#go').disabled = true; $('#h-close').textContent = '讀不到'; $('#h-close-cap').hidden = false;
  });
  GS.Info.faq($('#faq'), null); GS.Info.timeline($('#timeline'), null);
  O.loadTurnstile($('#captcha'));
  // 頁尾「Cookie 設定」：重新選
  $('#foot').addEventListener('click', (ev) => { if (ev.target.closest('[data-ck-open]')) GS.consentBar(true); });
  // 公用電腦：清掉這台裝置記住的草稿和訂單連結（按兩次，避免誤按）
  const dc = $('#draft-clear');
  if (dc) dc.addEventListener('click', () => {
    if (!dc.dataset.sure) { dc.dataset.sure = '1'; dc.textContent = '再按一次確定清除'; setTimeout(() => { delete dc.dataset.sure; dc.textContent = '清除這台裝置上的填寫內容和訂單連結'; }, 5000); return; }
    O.clearLocal(); location.reload();
  });
  // 表單最上面「看個人資料蒐集告知」：打開注意事項裡那一節
  GS.$$('.pdpa-top [data-term]').forEach((b) => b.addEventListener('click', (ev) => { ev.preventDefault(); GS.Info.openTerm(b.dataset.term); }));
  const mine = GS.knownTokens();
  $('#mine').innerHTML = mine.length ? `這台裝置下過訂單：<a href="order.html#t=${e(mine[0])}">看我的訂單</a>` : '';

  // ---------- 確認 ----------
  const dlg = $('#confirm');
  GS.Info.onTerm = (id) => { if (dlg.open) dlg.close(); GS.Info.openTerm(id); };
  $('#form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await O.ready; } catch (x) { return; }
    const bad = O.validate();
    const fe = $('#form-err');
    if (bad) {
      fe.textContent = '有幾個地方還沒填好，請看紅字。'; fe.hidden = false; bad.focus();
      // GA：哪個欄位最常填錯（只送欄位代號，例如 b-phone、m-sid，不送填的內容）
      GS.track('form_error', { field: String(bad.id || bad.name || 'unknown').replace(/-\d+$/, ''), count: GS.$$('#form [aria-invalid="true"]').length });
      return;
    }
    fe.hidden = true;
    // v12：還沒套優惠代碼、有幾條是預購價 → 先問一次（按過「忍痛放棄」就不再問）
    const pi = O.cat && O.cat.promo;
    // 23:47 起會費優惠價也綁代碼：只要有一條會變便宜就問（預購價那幾條，或代碼也折會費優惠價時的會費那幾條）
    const est0 = O.estimate();
    if (pi && pi.on && !O.promoOk() && !O.promo.skip && (est0.nGen > 0 || (est0.nMem > 0 && O.memPromo()))) {
      if ((await promoAsk()) === 'cancel') return;
    }
    // 有填會員：先請伺服器比對（要過人機驗證），摘要上逐位顯示結果、金額照比對結果算
    const go = $('#go'), lab = go.textContent;
    if (O.estimate().filled) {
      go.disabled = true; go.textContent = '比對會費名單中…';
      try {
        const pc = await O.precheck();
        // 12/14 03:45 會長：有填繳會費同學但沒有通過驗證 → 不開摘要（避免摘要先算預購價、或之後送出時變價），請他重新驗證
        // 04:16 折衷：請他重新驗證過一次還是過不了 → 摘要照樣打開，那幾位先以預購價計算（送出照收、後台人工確認）
        if (pc && pc.unverified && O.needsVerify()) {
          if (!O.canFallback()) { go.disabled = false; go.textContent = lab; O.needVerify('summary'); return; }
          O.useFallback();
        }
        // GA：會費名單比對結果（只送結果和人數，不送學號姓名）
        if (pc) GS.track('member_check', { result: pc.unverified ? 'unverified' : pc.limited ? 'limited' : pc.matched === pc.members ? 'all_matched' : pc.matched ? 'some_matched' : 'none_matched', members: pc.members || 0, matched: pc.matched || 0 });
      }
      catch (x) { fe.textContent = '會費名單沒有比對成功：' + (x.message || '連線問題') + '。'; fe.hidden = false; go.disabled = false; go.textContent = lab; GS.track('member_check', { result: 'error', reason: O.errCode(x) }); return; }
      go.disabled = false; go.textContent = lab;
    }
    $('#c-body').innerHTML = O.confirmHtml();
    GS.Info.bind($('#c-body'));
    dlg.showModal();
    $('#c-body').scrollTop = 0; // 每次打開都從金額開始看
    GS.track('view_summary', { delivery: O.st.delivery, payment_type: O.st.pay, quantity: O.st.qty });
  });
  dlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dlg.close()));
  $('#send').addEventListener('click', (ev) => O.submit(ev.currentTarget));

  // ---------- 手機底部列：離開海報後一直在，填表時顯示預估金額和「明細」（12/8 會長選的方案）----------
  // 表單最下面的金額區在畫面上時、正在打字（手機鍵盤開著）時先收起來
  const bar = $('#mbar'), det = $('#mb-detail'), more = $('#mb-more'), cta = $('#mb-cta'), seen = new Map();
  const heroRow = $('#botrow'), form = $('#form'), tot = $('#form .pay-total');
  let typing = false;
  const upd = () => {
    const inForm = !!seen.get(form), show = !seen.get(heroRow) && !seen.get(tot) && !typing;
    bar.classList.toggle('show', show); bar.setAttribute('aria-hidden', String(!show));
    cta.hidden = inForm; more.hidden = !inForm;
    if (!show || !inForm) { det.hidden = true; more.setAttribute('aria-expanded', 'false'); }
    document.body.style.setProperty('--bar', show && innerWidth < 900 ? '72px' : '0px');
  };
  const io = new IntersectionObserver((ents) => { ents.forEach((x) => seen.set(x.target, x.isIntersecting)); upd(); });
  cta.addEventListener('click', () => GS.track('cta_click', { where: 'mobile_bar' }));
  // GA：開始填表（第一次點到表單裡的欄位）
  const startForm = () => { form.removeEventListener('focusin', startForm); form.removeEventListener('change', startForm); GS.track('begin_checkout', { currency: 'TWD' }); };
  form.addEventListener('focusin', startForm); form.addEventListener('change', startForm);
  [heroRow, form, tot].forEach((el) => el && io.observe(el));
  more.addEventListener('click', () => { det.hidden = !det.hidden; more.setAttribute('aria-expanded', String(!det.hidden)); more.textContent = det.hidden ? '明細' : '收起'; });
  const isText = (t) => t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !['radio', 'checkbox', 'button'].includes(t.type)));
  form.addEventListener('focusin', (ev) => { if (isText(ev.target) && innerWidth < 900) { typing = true; upd(); } });
  form.addEventListener('focusout', (ev) => { if (isText(ev.target)) { typing = false; setTimeout(upd, 120); } });
})();
