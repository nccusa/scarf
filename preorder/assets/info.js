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
  // 12/16 范魁：辦公室領取和超商寄送都從開始領取那天起（之前 12/15 寫 2/15 起寄出）。後台「寄送時間」有填的話以後台為準
  function shipText(cat) {
    const ct = C.content || {};
    if (ct.ship_when) return ct.ship_when;
    if (!cat || !cat.pickup_from) return '預計 2027/2/22（一）起依序寄出（暫定）';
    return `預計 ${ymd(cat.pickup_from, true)}起依序寄出${prov(cat, 'pickup_from') ? '（暫定）' : ''}`;
  }
  // 「2027/2/22（一）」＋要不要標暫定（確認視窗、領取碼的句子用）
  function pickupDate(cat) {
    if (!cat || !cat.pickup_from) return { d: '2027/2/22（一）', prov: true };
    return { d: ymd(cat.pickup_from, true), prov: prov(cat, 'pickup_from') };
  }
  // 會員資格的說明（哪一學期、在哪裡繳的會費、大約多少錢）：會長提供後在後台填
  // 12/8 會長定：只算 115-1 有繳會費的同學（12/9 會長同意寫上頁面；後台「頁面內容」的「怎麼算有繳會費」可以改）
  const memberInfo = () => (C.content && C.content.member_info) || '115 學年度第 1 學期有繳學生會會費的同學。';
  // ---------- 常見問題（12/16 03:10 會長貼的 QA；預購頁放全部，訂單頁只放三～七）----------
  // 寫法：## 段落標題、### 問題、空一行分段、「- 」開頭是條列、**粗體**、~~刪除線~~、[文字](網址)。{…} 會換成後台設定的數字和日期
  const FAQ = `## 一、價格與優惠

### 一條畢業領巾多少錢？

本次美式畢業領巾採預購制，提供以下兩種價格：

- 一般預購價：{gen}／條
- 會費優惠價：{mem}／條

每位已繳納學生會費的同學，皆可享有一條會費優惠價。

此外，預購期間另有限時早鳥優惠，最低只要 {pmem} 即可購入！

### 使用早鳥優惠代碼有什麼優惠？

在早鳥優惠期間內，於訂購時輸入早鳥優惠代碼，即可享有以下優惠價格，且可與會費優惠同時使用！

- 一般預購價：~~{gen}~~ → **{pgen}／條**
- 會費優惠價：~~{mem}~~ → **{pmem}／條**

### 如何取得早鳥優惠代碼？

只要至學生會 Instagram（@nccu_sa）指定影片下方留言，即可取得早鳥優惠代碼！

### 早鳥優惠代碼可以使用到什麼時候？

早鳥優惠代碼使用期限至 **{promoEnd}**，請記得在期限內使用早鳥優惠代碼並完成下單！

### 下單後還可以補輸入早鳥優惠代碼嗎？

不行喔！在早鳥優惠期間內，若尚未使用早鳥優惠代碼，系統會在送出訂單前再次提醒你。

若選擇「不用代碼」並送出訂單，無論是否已完成付款，皆無法事後補輸入早鳥優惠代碼，也不會另行退還優惠差額。

### 不確定自己有沒有繳納學生會費？

直接填寫就可以了！系統會依據你輸入的學號及姓名確認會費繳納紀錄，並顯示是否符合優惠資格。

每位已繳納學生會費的同學，皆可享有一條畢業領巾的會費優惠價，無論選擇學生會辦公室領取或 7-ELEVEN 超商取貨，皆適用此優惠。

### 明明有繳學生會費，卻無法使用會費優惠價，怎麼辦？

若確認已繳納學生會費，卻無法取得優惠，或系統顯示優惠資格已被使用，歡迎私訊學生會，我們將協助你確認。

### 購買畢業領巾需要另外支付運費嗎？

選擇學生會辦公室領取免運費；選擇 7-ELEVEN 超商取貨，每筆訂單另收 {fee} 運費。

## 二、商品與購買資格

### 只有這一款嗎？

是的！根據畢業領巾實驗室的問卷調查結果，在 1,240 份問卷中，有 70.6% 的填答者選擇品牌藍作為底色、68.1% 選擇左側採用圓形校徽・英文，以及 82.0% 選擇右側採用精緻直式校名，因此本次將依據調查結果製作此款畢業領巾。

同時，為了讓同學能以更優惠的價格購入屬於自己的美式畢業領巾，本次僅推出單一款式，透過集中訂製降低生產成本，讓學生會能提供比市面上更實惠的價格！

### 畢業領巾的尺寸及材質是什麼？

畢業領巾單側寬約 13 公分、長約 90 公分，材質為聚酯纖維。

### 實際收到的領巾會和圖片一模一樣嗎？

網站上的圖片為設計示意圖，實際成品的顏色及光澤可能略有差異，請以實物為準。

領巾下擺是斜角、沒有白邊，跟相簿第一張平面示意圖一樣；開場動畫和假人台的 3D 示意圖下擺有白邊，和實物略有不同。

### 校友或校外人士也可以購買嗎？

可以！本次畢業領巾不限購買身分，校友及校外人士皆歡迎訂購。

不過，本次寄送服務僅限臺灣本島的 7-ELEVEN 門市。若有離島或海外配送需求，請委託位於臺灣本島的親友協助代領。

### 一定要填寫學號才能購買嗎？

在校生請填寫訂購人學號，供領取商品時查詢訂單使用。

校友及校外人士不需要填寫，只要在第 3 步「聯絡和付款」勾選「我是校友或校外人士（無政大在學學號）」即可訂購。

若欲使用會費優惠價，則須提供符合優惠資格者的學號及姓名，以供系統確認。

### 可以幫同學一起買嗎？

當然可以！每筆訂單不限購買數量，歡迎揪同學一起訂購。

若你幫忙代購的同學也有繳納學生會費，只需額外填寫該同學的學號及姓名，經系統確認優惠資格後，即可多享有一條會費優惠價。

## 三、訂購與付款

### 什麼時候可以預購？

本次預購期間為 **{open} 至 {close}**，請於期限內完成訂購。

### 要怎麼付款？

本次預購採轉帳付款，請於送出訂單後 {hold} 天內，將款項轉入學生會指定的郵局帳戶。

收款帳號、應付金額及轉帳 QR Code 將於訂單成立後顯示於「我的訂單」頁面。

### 可以使用哪些方式轉帳？

可使用銀行、郵局或 LINE Bank 帳戶轉帳，本次不接受街口支付、LINE Pay 等電子支付方式。

### 為什麼需要填寫轉帳帳號末 5 碼？

學生會將依據轉帳帳號末 5 碼及轉帳金額進行對帳，以確認是否收到你的款項。

請填寫預計用於轉帳的存款帳號末 5 碼，而非金融卡卡號。若末 5 碼以 0 開頭，也須完整填寫。

### 完成轉帳後，什麼時候會確認付款？

學生會將於完成轉帳後 {cw} 個工作天內進行付款確認，並透過 Email 通知你。你也可以至「我的訂單」查詢最新訂單狀態。

### 忘記付款或超過付款期限怎麼辦？

若未於付款期限內完成轉帳，系統將自動取消該筆訂單。

### 可以將多筆訂單的款項合併轉帳嗎？

不可以喔！為了讓學生會能順利完成對帳，每筆訂單請分別轉帳，勿將多筆訂單的款項合併轉帳。

若欲與同學一起購買，建議直接於同一筆訂單內訂購。

## 四、成團與商品領取

### 下單後就一定會製作嗎？

本次畢業領巾採預購成團制，預購截止時，已完成付款的訂購數量須達 **{th} 條**，才會正式向廠商下單製作。

歡迎分享給身邊的同學，一起讓畢業領巾順利成團！

### 如果最後沒有成團，會退錢嗎？

會！若預購截止時，已完成付款的訂購數量未達 {th} 條，學生會將全額退還已支付的款項，包含運費。

### 可以用哪些方式領取畢業領巾？

本次提供兩種領取方式：

- 學生會辦公室領取：免運費。
- 7-ELEVEN 超商取貨：每筆訂單另收 {fee} 運費。

### 什麼時候可以拿到畢業領巾？

學生會辦公室領取及超商寄送預計於 **{pickup}** 開始{pickupProv}。

選擇學生會辦公室領取者，可依到貨通知前往領取；選擇 7-ELEVEN 超商取貨者，學生會將依序安排寄送，實際到貨時間依物流配送情況而定。

### 寒假期間可以收到畢業領巾嗎？

不行喔！本次畢業領巾預計於開學後統一安排領取及寄送，寒假期間不會提前寄送。

### 如果廠商延後交貨怎麼辦？

若廠商交貨時程有所調整，學生會將透過 Email 及社群公告通知訂購人，請留意相關通知。

## 五、取消訂單與退換貨

### 下單後改變心意，可以取消訂單嗎？

可以！若因個人因素欲取消訂單，請於預購截止時間 **{close} 前**提出申請。

因個人因素取消訂單所產生的退款轉帳手續費，由訂購人自行負擔；依法應由學生會負擔者，不在此限。

預購截止後，學生會將依訂購數量統一向廠商下單製作，除依法得解除契約之情形外，恕不受理取消訂單。

### 收到畢業領巾後，可以申請退貨嗎？

本次畢業領巾採預購成團制，學生會將依實際訂購數量統一向廠商訂製，因此請於下單前審慎確認購買意願。

如有退貨需求，請聯繫學生會，我們將依相關法令辦理。

### 收到的領巾有瑕疵怎麼辦？

若收到的畢業領巾有瑕疵、品項錯誤或與商品說明不符，請儘速聯繫學生會，我們將協助辦理換貨或退款。

## 六、個人資料與隱私

### 為什麼需要填寫我的個人資料？

國立政治大學學生會蒐集個人資料，主要是為了處理本次預購的訂單、確認會費優惠資格、付款對帳、商品領取與寄送、退款，以及相關訂單通知。

### 學生會會蒐集哪些個人資料？

依訂購方式及優惠資格，可能蒐集以下資料：

- 姓名、手機號碼及 Email。
- 轉帳帳號末 5 碼。
- 在校生的訂購人學號，供領取商品時查詢訂單使用。
- 用於確認會費優惠資格的學號及姓名（僅保存無法還原的雜湊值）。
- 選擇超商取貨時所需的收件人及門市資訊。
- 進入預購網站的連結來源，例如 Instagram 或 LINE 貼文，僅用於統計宣傳成效。

### 如果不提供個人資料，還可以購買嗎？

若未提供處理訂單所需的必填資料（在校生包含訂購人學號），將無法完成訂購；若未提供會費優惠資格所需的學號及姓名，則無法使用會費優惠價。

### 我的個人資料會提供給其他人嗎？

個人資料僅供負責本次預購業務的學生會幹部使用。若選擇超商取貨，必要的寄送資料將提供給 7-ELEVEN 辦理寄件，不會提供給製作廠商或其他無關人士。

資料將儲存於 Supabase、Gmail 及 Cloudflare 等雲端服務，其伺服器可能位於臺灣以外。

### 我的個人資料會保存多久？

待本次預購的商品交付及退款作業全部完成後，學生會將刪除相關個人資料。

### 可以要求學生會刪除或修改我的個人資料嗎？

可以！依據《個人資料保護法》第 3 條，你可以向學生會提出以下請求：

- 查詢或請求閱覽。
- 請求製給複本。
- 請求補充或更正。
- 請求停止蒐集、處理或利用。
- 請求刪除。

如有相關需求，歡迎透過學生會 Instagram 或 Email 聯繫我們。

### 網站會追蹤我的瀏覽紀錄嗎？

本網站使用 Google Analytics 統計瀏覽人數及連結來源，並透過 Cookie 協助進行網站流量分析，不會向 Google Analytics 傳送你的姓名、手機號碼、Email 或訂單編號。

若不希望參與網站流量統計，可以點選預購頁面底部的「Cookie 設定」，並選擇「全部拒絕」。

## 七、聯絡我們

### 還有其他問題，可以聯絡誰？

歡迎透過以下管道聯繫國立政治大學學生會，我們將協助你處理相關問題！

Instagram：[@nccu_sa](https://www.instagram.com/nccu_sa/)

Email：[nccusa.info@gmail.com](mailto:nccusa.info@gmail.com)

若為已成立訂單的相關問題，請一併提供訂單編號，以利學生會協助查詢。
`;
  const nt = (n) => 'NT$' + Number(n).toLocaleString('en-US');
  const ymdt = (d) => `${yr(d)}/${GS.md(d)}${GS.time(d)}`;   // 2026/12/24（四）23:59
  function faqVals(cat) {
    const pr = (cat && cat.promo) || {};
    const pd = pickupDate(cat);
    return {
      gen: nt(v(cat, 'price_general', 440)), mem: nt(v(cat, 'price_member', 390)),
      pgen: nt(pr.price != null ? pr.price : 390), pmem: nt(pr.member_price != null ? pr.member_price : 340),
      promoEnd: pr.until ? ymdt(GS.endAt(pr.until)) : '2026/12/24（四）23:59',
      open: cat && cat.preorder_open_at ? ymdt(cat.preorder_open_at) : '2026/12/17（四）12:00',
      close: cat && cat.preorder_close_at ? ymdt(GS.endAt(cat.preorder_close_at)) : '2027/1/6（三）23:59',
      fee: nt(v(cat, 'shipping_fee', 75)), hold: v(cat, 'transfer_hold_days', 3), cw: v(cat, 'confirm_workdays', 3), th: v(cat, 'threshold', 300),
      pickup: pd.d, pickupProv: pd.prov ? '（暫定）' : '',
    };
  }
  // 行內：**粗體**、~~刪除線~~、[文字](網址)（先跳脫再換，所以內容裡的 < > 不會變成標籤）
  const inl = (t) => e(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/~~(.+?)~~/g, '<s>$1</s>')
    .replace(/\[([^\]]+)\]\(((?:https?:|mailto:)[^)\s]+)\)/g, (m, x, u) => `<a href="${u}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${x}</a>`);
  const mdBlocks = (t) => t.trim().split(/\n{2,}/).map((b) => { const ls = b.split('\n'); return ls.every((l) => /^- /.test(l)) ? `<ul>${ls.map((l) => `<li>${inl(l.slice(2))}</li>`).join('')}</ul>` : `<p>${ls.map(inl).join('<br>')}</p>`; }).join('');
  function faqSections(cat) {
    const vals = faqVals(cat), secs = [];
    let cur = null, q = null;
    FAQ.replace(/\{(\w+)\}/g, (m, k) => (vals[k] != null ? String(vals[k]) : m)).split('\n').forEach((l) => {
      if (l.startsWith('## ')) { cur = { title: l.slice(3).trim(), items: [] }; secs.push(cur); q = null; }
      else if (l.startsWith('### ') && cur) { q = { q: l.slice(4).trim(), a: '' }; cur.items.push(q); }
      else if (q) q.a += l + '\n';
    });
    return secs;
  }
  // 12/16 04:01 會長：依分類收合（一類一個下拉，裡面再一題一題收合）；訂單頁只放三～七段，編號從「一」重新開始
  const NUM = '一二三四五六七八九十';
  // 12/17：每一類有固定 id（faq-s1～faq-s7，照原本第幾段），「看個人資料與隱私說明」連到 faq-s6
  const faqHtml = (cat, from) => faqSections(cat).map((s, k) => [s, k]).slice(from || 0).map(([s, k], i) => {
    const title = `${NUM[i] || i + 1}、${s.title.replace(/^[一二三四五六七八九十]+、/, '')}`;
    return `<details class="acc faq-cat" id="faq-s${k + 1}"><summary><span class="q">${e(title)}</span><span class="s">${s.items.length} 個問題</span></summary><div class="body">${s.items.map((it) => acc('', e(it.q), '', mdBlocks(it.a))).join('')}</div></details>`;
  }).join('');

  GS.Info = {
    // from：從第幾段開始（訂單頁從「三、訂購與付款」開始，from = 2）
    faq(el, cat, from) {
      const ov = C.content && C.content.faq;
      el.innerHTML = ov && ov.length ? ov.map((x) => acc('', e(x.q), '', GS.nl2p(x.a))).join('') : faqHtml(cat, from);
      GS.Info.bind(el);
    },
    // 後台「用預設內容開始編輯」用：攤平成一題一題的純文字（後台改過就不分段、不畫劃線）
    faqDefaults: (cat) => faqSections(cat).flatMap((sec) => sec.items.map((it) => [it.q, it.a.trim().replace(/\*\*(.+?)\*\*/g, '$1').replace(/~~(.+?)~~/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')])),
    faqHtml, faqSections, pickupText, pickupShort, shipText, pickupDate, memberInfo,
    timeline(el, cat) {
      const ov = C.content && C.content.timeline;
      if (ov && ov.length) { el.innerHTML = `<ol class="tl">${ov.map((x) => `<li><span class="w">${e(x.when)}</span><span>${e(x.what)}</span></li>`).join('')}</ol>`; return; }
      const rows = [];
      const pv = (k) => (cat && cat.provisional && cat.provisional.includes(k) ? '<span class="tbd nw">（暫定）</span>' : '');
      const at = (d) => `<span class="nw">${GS.md(d)}${GS.time(d)}</span>`;   // 12/24（四）23:59
      // 12/16 范魁：加早鳥優惠截止；截止後「公布成團結果」；2/22 起辦公室領取和超商寄送一起
      if (cat && cat.preorder_open_at) rows.push([at(cat.preorder_open_at), '開放預購' + pv('preorder_open_at')]);
      const pr = cat && cat.promo;
      if (pr && pr.set && pr.until) rows.push([at(GS.endAt(pr.until)), '早鳥優惠截止']);
      if (cat && cat.preorder_close_at) rows.push([at(GS.endAt(cat.preorder_close_at)), '預購截止' + pv('preorder_close_at')]);
      rows.push(['預購截止後', '公布成團結果，確認成團後向廠商下單製作']);
      rows.push([cat && cat.pickup_from ? `<span class="nw">${GS.md(cat.pickup_from)}起</span>${pv('pickup_from')}` : '開學後', '學生會辦公室開放領取、超商取貨訂單依序寄出']);
      el.innerHTML = `<ol class="tl">${rows.map(([a, b]) => `<li><span class="w">${a}</span><span>${b}</span></li>`).join('')}</ol>`;
    },
    specs(el) {
      const P = C.product;
      // 材質、產地、刺繡、保養：資料到了才分開列；還沒到的合成一行（刺繡、保養還沒到就不列，款式已寫白色刺繡）
      // 校徽授權寫在頁尾，這裡不重複（12/8 會長：拿掉重複的字）
      const later = [['材質', P.material], ['產地', P.origin], ['刺繡', P.embroidery], ['保養', P.care]];
      const known = later.filter(([, x]) => x), missing = later.filter(([k, x]) => !x && k === '材質').map(([k]) => k); // 產地沒填就不列（12/17 會長）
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
      // 12/17：預購須知拿掉了；常見問題被後台改成一題一題（沒有分類）時，連到分類的改捲到整個常見問題
      const d = document.getElementById(id) || (/^faq-/.test(id) ? document.getElementById('faq-all') || document.getElementById('h-faq') : null);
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
