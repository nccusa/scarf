// ==================== 修改區 ====================
// 畢業領巾預購頁和我的訂單頁要改的文字、連線設定都在這一個檔案。
// 價格、運費、門檻、預購起訖、付款期限這些「規則」不在這裡：它們存在資料庫的 settings，
// 由後台改，頁面會自動讀；這樣頁面顯示的數字和實際計算一定一致。
// 「待補」的地方是資料還沒有，不要自己編；確定後把 null 換成文字即可。
// ================================================

window.GS_CONFIG = {
  // ---------- 連線 ----------
  // 'test'：測試環境。資料只存在這台裝置的瀏覽器（PGlite，跑的是和正式資料庫一模一樣的 SQL），不會送到任何伺服器。
  // 'supabase'：正式環境（要等會長同意、資料庫建好後才改）。
  backend: 'supabase',
  supabase: {
    url: 'https://api.nccusa.tw',  // nccusa-prod（12/13 以前叫 nccu-graduation-scarf）
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk4MzQwNjU0LCJleHAiOjE5NTYwMjA2NTR9.o-6lQnB8RXzEKNEg6-QMYl1j8wCTuNtM2txl7uJBO1Q',  // Supabase 公開金鑰（本來就會出現在網頁上；真正的保護靠資料庫權限）
    orderFunction: 'https://api.nccusa.tw/functions/v1/gs-order',  // 建立訂單的 Edge Function（gs-order），它會先驗證 Turnstile
  },
  turnstileSiteKey: '0x4AAAAAAGtpyomN3JfzXVF2', // Cloudflare Turnstile 的 site key（12/13 23:40 會長建的 widget，主機名稱 nccusa.tw；本來就會出現在網頁上，不是密碼）。只有 backend 是 supabase 時才會顯示驗證
  siteUrl: 'https://nccusa.tw/scarf/preorder/',  // 信件裡的訂單連結會用到

  // ---------- 幹部用 Google 登入（後台和掃描頁；2026-12-10 開始試用，另一個對話加的）----------
  // clientId：Google Cloud「政大學生會幹部登入」的網頁用戶端編號（本來就會出現在網頁上，不是密碼）。沒填就不顯示按鈕。
  // pilot: true → 只有網址加過 ?google=1 的那台裝置看得到按鈕（加 ?google=0 關掉）；測好改成 false 就給所有人用（等會長決定）。
  // 只有已經有幹部帳號的人能用（同一個信箱會接到原本的帳號）；原本的 Email＋密碼登入一直保留。說明見 assets/google-login.js。
  googleLogin: { clientId: '1022079593950-e914avq2iv5u5a687ira7oa6s7a2e2kg.apps.googleusercontent.com', pilot: true },

  // ---------- 首屏 ----------
  // 畢業領巾實驗室調查的結果（Supabase responses 資料表，2026-12-06 查詢；調查 11/30 截止）
  survey: { responses: 1240, navyPct: 70.1, whitePct: 77.6, circEnPct: 68.5, calliPct: 82.7 },
  tagline: '1,240 份問卷選出來的這一條，現在開放預購。',

  // ---------- 商品資訊（頁面上的商品資訊是契約的一部分，改之前先確認）----------
  product: {
    name: null,        // 待補：正式品名（例如「國立政治大學美式畢業領巾」）
    style: '品牌藍底、白色刺繡；左邊是英文圓形校徽，右邊是直式書法校名「國立政治大學」',
    styleNote: '畢業領巾實驗室調查票數最高的組合',
    size: '單邊寬約 13 公分、長約 90 公分',
    material: '聚酯纖維',  // 12/17 廠商確認
    embroidery: null,  // 待補：刺繡方式
    origin: null,      // 待補：產地
    care: null,        // 待補：洗滌與保養
    license: '使用政大官方標誌，已取得學校授權',
    imageNote: '頁面上的領巾圖都是依設計稿做的示意圖（平面合成圖和 3D 渲染圖）。底色、校徽、校名書法、版面位置和尺寸會跟示意圖相同；布料光澤、繡線質感和顏色深淺，會因為螢幕和拍攝光線略有不同。結單前會放上廠商打樣的實物照片。',
  },

  // ---------- 市價（商品區價格最上面一列，給同學比較用）----------
  // 12/8 會長：要寫市價多少、我們多少，才看得出有競爭力；但不寫是跟哪家比、不加「便宜多少」標籤。
  // 依據（2026-12-08 查）：臺大酷樂網「NTU美式畢業領巾」$550、陽明交大酷樂網「NYCU美式畢業領巾_2027年份款」$550；
  //   College Collection 的 NYCU／NTHU／NCKU 美式畢業領巾 $450。
  // 12/8 20:21 會長決定：寫「市價 $550」並劃線（strike: true）。Claude 已提醒：這條領巾沒用 $550 賣過、市面上也有 $450，
  //   劃線容易被看成「原本賣 $550」，有被檢舉價格標示引人錯誤的風險（公平交易法第 21 條）。
  //   改回不劃線的範圍：{ price: '$450–550', note: '市售同類美式畢業領巾' }。開賣前再查一次；設成 null 就不顯示。
  //   這些現在寫在下面 texts 的 marketPrice、marketNote、marketStrike，後台也能改。

  // ---------- 價格區和表單的文字（12/8 23:03 會長：要可以在後台調整）----------
  // 後台「頁面內容 → 價格區和表單的文字」填了就蓋過這裡（留空＝用這裡的預設；填「無」＝不顯示那一段）。文字裡可以放：
  //   {優惠價}、{會費優惠價}＝兩種價格的叫法；{優惠價金額}、{會費優惠價金額}、{運費}＝後台設定的金額。
  // general：390 在頁面上叫什麼（後台和資料庫還是叫「一般價」）；member：340 叫什麼。
  // 12/8 會長：390 叫「優惠價」；340 叫「會費優惠價」（依章程全校在校生都是會員，不能叫「會員價」，頁面上也不用「會員」指有繳會費的人）。
  texts: {
    general: '一般預購價',   // 12/16 范魁：用詞統一（預購價、一般預購價 → 一般預購價）
    member: '會費優惠價',
    marketLabel: '市價',
    marketPrice: '',                // 12/13 23:09 會長：拿掉「市價 $550」劃線（改用優惠代碼 $440 → $390）。後台「頁面內容」有填的話以後台為準
    marketNote: '市售同類美式畢業領巾',
    marketStrike: '是',             // 「是」＝金額劃線，其他＝不劃線
    generalNote: '',               // 12/15：運費改寫在價格下面一行（兩種價格都要付），這裡留空
    memberNote: '有繳會費的同學每人第一條',   // 12/14 23:12 會長：「填學號和姓名就好」不用寫；12/15 01:28「每人第一條」
    shipNote: '每位已繳納學生會費的同學，皆可享有一條{會費優惠價}。選擇學生會辦公室領取免運費；選擇 7-ELEVEN 超商取貨，每筆訂單另收 NT{運費} 運費。',   // 12/14 23:11 范魁：運費兩種價格都要付；12/15 19:34 會長改文字
    heroMemberNote: '每人第一條',     // 第一屏價格旁邊的小字（手機版自動加括號）
    formMember: '有繳會費的同學每人第一條，到辦公室領或寄送都可以。',
    formMemberInfoLabel: '資格：',   // 後面接後台填的「怎麼算有繳會費」（還沒填時顯示灰色的待公布）
    formMemberRule: '',   // 12/14 Ant 建議、會長同意：砍掉（填完就會即時比對，不再寫「看摘要時才比對」）；後台填了才顯示
    formNoMember: '這次不提供{會費優惠價}，每條 {預購價金額}。',
  },

  // ---------- 賣方資訊（消保法第 18 條）----------
  seller: {
    name: '國立政治大學學生會',
    representative: null,  // 待補：代表人（會長決定要不要寫本名）
    address: null,         // 待補：會辦搬遷中，地址確定後補上
    email: 'nccusa.info@gmail.com',
    instagram: '@nccu_sa',
    instagramUrl: 'https://www.instagram.com/nccu_sa/',
    phone: null,           // 待補
  },

  // ---------- 預購規則裡還沒定的值 ----------
  pending: {
    resultDays: null,         // 待補：預購截止後幾天內公布成團結果
    latestDelivery: null,     // 待補：最晚交貨日（建議 2027 年 3 月 31 日）；到這天還沒交貨可以取消、全額退款
    refundFeeNote: '轉帳退款的手續費由學生會負擔',  // 待會長決定（先寫對同學最有利的版本）
    retentionDays: null,      // 待決定：個資在全部交付後保存幾天（建議 30 天）
    exchangeMethod: null,     // 待補：瑕疵品換貨方式（待和廠商確認）
  },

  // 7-11 門市查詢（同學找店號用）
  storeLookupUrl: 'https://emap.pcsc.com.tw/',
  // 12/13 會長：預購完成頁和我的訂單頁的「用 LINE 查訂單」按鈕連到學生會 LINE 官方帳號的 LIFF「我的訂單」（另一個對話做的 line/ 查單頁）。留空就不顯示那一塊
  lineLiffUrl: 'https://liff.line.me/2013151780-R5stZ98e?bind=1',   // ?bind=1：查單頁直接進綁定（12/13 04:34 會長）
};
