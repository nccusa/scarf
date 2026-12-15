// 預購頁的說明內容：常見問題、時程、商品規格、預購須知、個資告知、頁尾。三個版本共用，只是放的位置不同。
(function () {
  const C = window.GS_CONFIG, GS = window.GS, e = GS.esc, T = GS.pending;
  const money = (n) => GS.money(n);
  const v = (cat, k, d) => (cat && cat[k] != null ? cat[k] : d);

  function acc(id, q, s, body, open) {
    return `<details class="acc"${id ? ` id="${id}"` : ''}${open ? ' open' : ''}><summary><span class="q">${q}</span>${s ? `<span class="s">${s}</span>` : ''}</summary><div class="body">${body}</div></details>`;
  }

  // 領取、寄送的時間：後台的時程決定；還沒定的標「暫定」（12/8 交辦：12/28 截止來不及 2/15 開始領取和寒假寄送）
  const prov = (cat, k) => !cat || (cat.provisional && cat.provisional.includes(k));
  // 跨年的日期寫年份（12/9 GPT 建議、會長同意），例如「2027/2/22（一）」
  const yr = (d) => Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Taipei', year: 'numeric' }).format(new Date(d)));
  const ymd = (d, wk) => { const md = wk ? GS.md(d) : GS.md(d).replace(/（.）/, ''); return yr(d) !== yr(Date.now()) ? `${yr(d)}/${md}` : md; };
  function pickupText(cat) {
    const ct = C.content || {};
    if (ct.pickup_when) return ct.pickup_when;
    if (!cat || !cat.pickup_from) return '時間確定後公布';
    return `預計 ${ymd(cat.pickup_from, true)}起${prov(cat, 'pickup_from') ? '（暫定）' : ''}`;
  }
  // 第一屏價格旁的短版：「2027/2/22 起」＋暫定
  function pickupShort(cat) {
    const ct = C.content || {};
    if (ct.pickup_when) return GS.esc ? GS.esc(ct.pickup_when) : String(ct.pickup_when).replace(/[&<>"']/g, '');
    if (!cat || !cat.pickup_from) return '待公布';
    return `${ymd(cat.pickup_from, false)} 起${prov(cat, 'pickup_from') ? '<small>暫定</small>' : ''}`;
  }
  function shipText() {
    const ct = C.content || {};
    // 12/15 11:54 會長：寄送預計 2027/2/15（一）起依序寄出（之前 12/13 寫開學後、和辦公室領取同批、寒假不寄送）。後台「寄送時間」有填的話以後台為準
    return ct.ship_when || '預計 2027/2/15（一）起依序寄出';
  }
  // 會員資格的說明（哪一學期、在哪裡繳的會費、大約多少錢）：會長提供後在後台填
  // 12/8 會長定：只算 115-1 有繳會費的同學（12/9 會長同意寫上頁面；後台「頁面內容」的「怎麼算有繳會費」可以改）
  const memberInfo = () => (C.content && C.content.member_info) || '115 學年度第 1 學期有繳學生會會費的同學。';
  // 12/8 會長：重複的拿掉。付款、領取時間、成團、退貨都在旁邊的時程和下面的預購須知（收合時就看得到一句重點），這裡只留須知裡沒有的
  function faqItems(cat) {
    const mem = !cat || cat.member_price_enabled !== false;
    return [
      // 12/14 02:50 會長給的文字（03:45 第 4 題第一段改成勾「我不是在校生」）（問卷數字照會長的；config.js 的 survey 還是舊數字，只有 B、C 版在用）
      ['只有這一款嗎？', '是的！根據畢業領巾實驗室的問卷調查結果，在 1,240 份問卷中，有 70.6% 的填答者選擇品牌藍作為底色、68.1% 選擇左側採用圓形校徽・英文，以及 82.0% 選擇右側採用精緻直式校名，因此本次將依據調查結果製作此款畢業領巾。\n\n同時，為了讓同學能以更優惠的價格購入屬於自己的美式畢業領巾，本次僅推出單一款式，透過集中訂製降低生產成本，讓學生會能提供比市面上更實惠的價格！'],
      ...(mem ? [['不確定自己有沒有繳會費？', '直接填寫就可以了！系統會依據你輸入的學號及姓名確認會費繳納紀錄，並顯示是否符合優惠資格。\n\n每位已繳納學生會費的同學，皆可享有一條畢業領巾的會費優惠價，若確認已繳納會費，卻無法取得優惠，或系統顯示優惠資格已被使用，歡迎私訊學生會，我們將協助你確認。']] : []),
      ['可以幫同學一起買嗎？', '當然可以！每筆訂單不限購買數量，歡迎與同學一起訂購。' + (mem ? '\n\n若代購的同學也有繳納學生會費，只需額外填寫該同學的學號及姓名，經系統確認優惠資格後，即可多享有一條會費優惠價。' : '')],
      ['校友或不是學生可以買嗎？', '可以，在第 3 步勾選「我不是在校生（校友、校外）」就不用填學號。\n\n不過，本次僅提供臺灣本島的 7-ELEVEN 超商取貨服務。若有離島或海外配送需求，請委託位於臺灣本島的親友協助代領。'],
    ];
  }

  GS.Info = {
    faq(el, cat) {
      const ov = C.content && C.content.faq;
      el.innerHTML = (ov && ov.length ? ov.map((x) => acc('', e(x.q), '', GS.nl2p(x.a))) : faqItems(cat).map(([q, a]) => acc('', e(q), '', GS.nl2p(a)))).join('');
      GS.Info.bind(el);
    },
    faqDefaults: faqItems, pickupText, pickupShort, shipText, memberInfo,
    timeline(el, cat) {
      const ov = C.content && C.content.timeline;
      if (ov && ov.length) { el.innerHTML = `<ol class="tl">${ov.map((x) => `<li><span class="w">${e(x.when)}</span><span>${e(x.what)}</span></li>`).join('')}</ol>`; return; }
      const rows = [];
      const pv = (k) => (cat && cat.provisional && cat.provisional.includes(k) ? '<span class="tbd nw">（暫定）</span>' : '');
      if (cat && cat.preorder_open_at) rows.push([GS.md(cat.preorder_open_at), '開放預購' + pv('preorder_open_at')]);
      if (cat && cat.preorder_close_at) rows.push([GS.md(cat.preorder_close_at), `${GS.time(cat.preorder_close_at)} 預購截止` + pv('preorder_close_at')]);
      rows.push(['截止後', `公布有沒有滿 ${v(cat, 'threshold', 300)} 條，滿了就向廠商下單`]);
      rows.push(['到貨後', '寄出 7-11 寄送的訂單<span class="tbd nw">（時間暫定）</span>']);
      rows.push([cat ? GS.md(cat.pickup_from) + ' 起' : '開學後', '學生會辦公室開放領取' + pv('pickup_from')]);
      el.innerHTML = `<ol class="tl">${rows.map(([a, b]) => `<li><span class="w">${a}</span><span>${b}</span></li>`).join('')}</ol>`;
    },
    specs(el) {
      const P = C.product;
      // 材質、產地、刺繡、保養：資料到了才分開列；還沒到的合成一行（刺繡、保養還沒到就不列，款式已寫白色刺繡）
      // 校徽授權寫在頁尾，這裡不重複（12/8 會長：拿掉重複的字）
      const later = [['材質', P.material], ['產地', P.origin], ['刺繡', P.embroidery], ['保養', P.care]];
      const known = later.filter(([, x]) => x), missing = later.filter(([k, x]) => !x && (k === '材質' || k === '產地')).map(([k]) => k);
      el.innerHTML = `<dl class="spec">${[
        ['款式', '品牌藍底、白色刺繡'], ['左側', '英文圓形校徽'], ['右側', '直式書法校名「國立政治大學」'],
        ['尺寸', e(P.size)], ...known.map(([k, x]) => [k, e(x)]),
        ...(missing.length ? [[missing.join('、'), '廠商打樣後公布']] : []),
      ].map(([k, x]) => `<dt>${k}</dt><dd>${x}</dd>`).join('')}</dl>`;
    },
    terms(el, cat, opts) {
      const list = GS.termsList(cat);
      el.innerHTML = list.map((t) => acc(t.id, e(t.title), e(t.sum), t.html)).join('') +
        (opts && opts.noPrivacy ? '' : acc('t-privacy', '個人資料蒐集告知', '蒐集哪些資料、用在哪裡、存多久', GS.privacy()));
      GS.Info.bind(el);
    },
    privacy(el) { el.innerHTML = acc('t-privacy', '個人資料蒐集告知', '蒐集哪些資料、用在哪裡、存多久', GS.privacy()); },
    footer(el) {
      // 12/13：後台的賣方資料讀到之前不畫，不然會先閃「代表人 待補」「電話 待補」
      if (!GS.contentReady) return;
      const S = C.seller;
      el.innerHTML = `<div class="in">
<div class="sa"><img src="assets/sa-mark.svg" alt="" width="34" height="34"><span><strong>${e(S.name)}</strong>（賣方）</span></div>
<p>代表人 ${T(S.representative)}・地址 ${T(S.address, '會辦搬遷中，確定後公布')}・電話 ${T(S.phone)}</p>
<p>Email <a href="mailto:${e(S.email)}">${e(S.email)}</a>・IG <a href="${e(S.instagramUrl)}" target="_blank" rel="noopener">${e(S.instagram)}</a></p>
<p>${C.content && C.content.image_disclosure ? e(C.content.image_disclosure) : '政大校徽和校名依學校授權使用；頁面上的領巾圖都是示意圖。'}</p>${C.content && C.content.ga4_id ? '<p><button type="button" class="linkbtn" data-ck-open>Cookie 設定</button></p>' : ''}${C.content && C.content.footer_note ? `<p>${e(C.content.footer_note)}</p>` : ''}</div>`;
    },
    // 「預購須知・某一節」的連結：打開那一節並捲過去
    openTerm(id) {
      const d = document.getElementById(id);
      if (!d) return false;
      d.open = true;
      const host = d.closest('dialog');
      if (host && !host.open) host.showModal ? host.showModal() : null;
      requestAnimationFrame(() => d.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
      return true;
    },
    bind(root) {
      root.querySelectorAll('[data-term]').forEach((b) => b.addEventListener('click', (ev) => { ev.preventDefault(); if (GS.Info.onTerm) GS.Info.onTerm(b.dataset.term); else GS.Info.openTerm(b.dataset.term); }));
    },
    acc,
  };
})();
