// 畢業領巾預購：和資料庫溝通的地方。頁面只呼叫 GS.api.*，不管後面是測試環境還是正式環境。
// 測試環境：用 PGlite（瀏覽器裡的 PostgreSQL 17）跑和正式資料庫一模一樣的 SQL（assets/sql/bundle.sql），
// 以匿名身分（anon）呼叫函式，所以權限、金額計算、會員額度都和正式環境相同；資料只存在這台裝置。
(function () {
  const C = window.GS_CONFIG;
  const GS = (window.GS = window.GS || {});
  const BASE = new URL('.', document.currentScript.src).href;  // assets/ 資料夾

  // ---------- 正式環境：Supabase ----------
  let token = null;   // 後台登入後的 access token（只放在記憶體）
  const remote = {
    async rpc(name, args, asStaff) {
      const r = await fetch(C.supabase.url + '/rest/v1/rpc/' + name, {
        method: 'POST',
        // 新式公開金鑰（sb_publishable_）只能放在 apikey；後台登入後才帶上使用者的登入憑證
        headers: Object.assign({ apikey: C.supabase.anonKey, 'Content-Type': 'application/json' }, asStaff && token ? { Authorization: 'Bearer ' + token } : {}),
        body: JSON.stringify(args || {}),
      });
      return handle(r);
    },
    async createOrder(p, captchaToken) {
      // 建立訂單一定要經過 Edge Function（先驗證 Turnstile、記錄來源，再用伺服器金鑰呼叫資料庫）
      const r = await fetch(C.supabase.orderFunction, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order: p, token: captchaToken || '' }),
      });
      return handle(r);
    },
    // v12：按「套用」驗優惠代碼、會費優惠即時比對（一位）：一樣經過 Edge Function（記來源、驗 Turnstile）
    async promoCheck(code) { return remote.fn({ action: 'promo', order: { promo_code: code } }); },
    async memberLive(sid, name, captchaToken) { return remote.fn({ action: 'member', order: { sid, name }, token: captchaToken || '' }); },
    // v17（12/18）：奶娃通道。直接叫資料庫（同一來源、同一學號錯太多次會暫停）；對了才回傳奶娃價
    async naiwaCheck(sid, name) { return remote.rpc('gs_naiwa_check', { p: { sid, name } }); },
    async fn(body) {
      const r = await fetch(C.supabase.orderFunction, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      return handle(r);
    },
    async precheck(p, captchaToken) {
      // 看訂單摘要時的會員比對：一樣經過 Edge Function（驗 Turnstile、記來源），不直接叫資料庫
      const r = await fetch(C.supabase.orderFunction, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'precheck', order: p, token: captchaToken || '' }),
      });
      return handle(r);
    },
  };
  async function handle(r) {
    const text = await r.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    if (!r.ok) throw new Error((data && (data.message || data.error)) || '連線發生錯誤（' + r.status + '），請稍後再試');
    return data;
  }

  // ---------- 測試環境：PGlite ----------
  const SIGS = {
    gs_get_catalog: [], gs_create_order: ['p jsonb', 'p_client jsonb'], gs_get_order: ['p_token text'],
    gs_find_orders: ['p_phone text', 'p_email text'], gs_cancel_order: ['p_token text'],
    gs_update_delivery: ['p_token text', 'p jsonb'], gs_report_transfer: ['p_token text', 'p jsonb'], gs_test_pay: ['p_token text'],
    gs_update_email: ['p_token text', 'p_email text'], gs_member_precheck: ['p jsonb', 'p_client jsonb'],
    gs_promo_check: ['p jsonb', 'p_client jsonb'], gs_apply_promo: ['p_token text', 'p_code text', 'p_confirm boolean'], gs_member_live: ['p jsonb', 'p_client jsonb'],   // v12
    gs_update_cash_session: ['p_token text', 'p_session uuid'], gs_admin_cash_roster: ['p_session uuid'], gs_admin_find_by_sid: ['p_code text'],
    gs_admin_set_stage: ['p_stage text', 'p_on boolean', 'p_reason text'],
    // 後台
    gs_admin_whoami: [], gs_admin_overview: [], gs_admin_get_settings: [], gs_admin_update_settings: ['p jsonb', 'p_reason text'],
    gs_admin_update_content: ['p jsonb', 'p_reason text'], gs_admin_list_orders: ['p jsonb'], gs_admin_order_detail: ['p_order_no text'],
    gs_admin_update_order: ['p_order_no text', 'p jsonb', 'p_reason text'], gs_admin_pickup: ['p_order_no text', 'p_note text'],
    gs_admin_export: ['p jsonb'], gs_admin_export_711: ['p jsonb'], gs_admin_mark_labeled: ['p_order_nos text[]', 'p_reason text'], gs_admin_cash_sessions: [], gs_admin_save_cash_session: ['p jsonb', 'p_reason text'],
    gs_admin_cash_pay: ['p_order_no text', 'p_note text'], gs_admin_import_bank: ['p jsonb', 'p_reason text'], gs_admin_bank_list: ['p jsonb'],
    gs_admin_bank_confirm: ['p_txn uuid', 'p_order_no text', 'p_reason text'], gs_admin_bank_ignore: ['p_txn uuid', 'p_reason text'],
    gs_admin_staff: [], gs_admin_set_staff: ['p_user uuid', 'p_role text', 'p_name text', 'p_reason text'], gs_admin_audit: ['p jsonb'],
    gs_admin_purge_test: ['p_reason text'], gs_admin_mark_paid: ['p_order_no text', 'p_amount int', 'p_method text', 'p_reason text'],
    gs_admin_set_status: ['p_order_no text', 'p_status text', 'p_reason text'], gs_admin_create_gift_order: ['p jsonb', 'p_reason text'],
    gs_admin_apply_member_price: ['p_order_no text', 'p_seq int', 'p_reason text'],
    gs_admin_import_member_hashes: ['p_rows jsonb', 'p_term text', 'p_replace boolean'],
    // v3
    gs_admin_cancel_candidates: [], gs_admin_cancel_warn: ['p_order_nos text[]', 'p_reason text'], gs_admin_cancel_orders: ['p_order_nos text[]', 'p_reason text'],
    gs_naiwa_check: ['p jsonb'], gs_admin_naiwa_get: [], gs_admin_naiwa_save: ['p jsonb', 'p_reason text'],   // v17 奶娃價
    gs_admin_naiwa_set_list: ['p jsonb', 'p_reason text'], gs_admin_naiwa_remove: ['p_sid text', 'p_reason text'],
    gs_admin_quota_lookup: ['p_sid text'], gs_admin_quota_transfer: ['p_sid text', 'p_to_order_no text', 'p_reason text'],
    gs_admin_mail_status: [], gs_admin_mail_retry: ['p_ids bigint[]', 'p_reason text'], gs_admin_mail_test: [],
  };
  // 測試環境的後台身分（90_test_seed.sql 建的「測試管理員」）
  const TEST_ADMIN = '00000000-0000-4000-8000-00000000a001';
  const TEST_DB = 'idb://gs-preorder-test-v36';
  let dbPromise = null;
  // PGlite 的程式和資料都放在網站自己的資料夾。pglite.data 包在 pglite-data.wasm 的自訂區段裡
  //（預覽頁不服務 .data 副檔名，見 tools/pack_data_wasm.py），這裡取回來交給 PGlite。
  async function wasmModule(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('測試環境載入失敗（' + r.status + '）');
    try { return await WebAssembly.compileStreaming(r.clone()); } catch (e) { return WebAssembly.compile(await r.arrayBuffer()); }
  }
  async function loadPGlite() {
    const [mod, wasm, data] = await Promise.all([
      import(BASE + 'vendor/pglite/index.js'),
      wasmModule(BASE + 'vendor/pglite/pglite.wasm'),
      wasmModule(BASE + 'vendor/pglite/pglite-data.wasm'),
    ]);
    const sec = WebAssembly.Module.customSections(data, 'pgdata')[0];
    return { PGlite: mod.PGlite, opts: { wasmModule: wasm, fsBundle: new Blob([sec]) } };
  }
  function getDb() {
    if (dbPromise) return dbPromise;
    dbPromise = (async () => {
      const { PGlite, opts } = await loadPGlite();
      let db;
      try { db = await PGlite.create(TEST_DB, opts); } catch (e) { db = await PGlite.create(opts); }
      const has = await db.query("select to_regclass('gs.orders') is not null as ok");
      if (!has.rows[0].ok) {
        const sql = await (await fetch(BASE + 'sql/bundle.sql.txt', { cache: 'no-cache' })).text();
        await db.exec(sql);
        // v10：7-11 門市清單和網頁用同一份檔案（不放進 SQL 包，包才不會變大）
        try {
          const st = await (await fetch(BASE + 'data/711.json?v=' + (GS.STORES_V || ''), { cache: 'no-cache' })).text();
          await db.query('select gs.load_stores_711($1::jsonb)', [st]);
        } catch (e) { console.warn('門市清單沒有匯入測試資料庫（下單不檢查店號）', e); }
        // v12（12/13 會長）：試作頁照預定的方案設定：預購價 440、優惠代碼 NCCUSA27（代碼價 390，12/24 23:59 前有效，12/15 會長改）。
        // 自動化測試（Playwright 等，navigator.webdriver）預設不套，舊的網頁測試照 390 算；要測代碼的測試在 localStorage 放 gs_trial_promo=1
        let trial = !navigator.webdriver;
        try { if (localStorage.getItem('gs_trial_promo') === '1') trial = true; } catch (e) { /* 無痕模式 */ }
        if (trial) await db.exec("update gs.settings set price_general = 440, price_member = 390, promo_code = 'NCCUSA27', promo_price = 390, promo_member_price = 340, promo_until = '2026-12-25 00:00:00+08', preorder_open_at = '2026-12-17 12:00:00+08', preorder_close_at = '2027-01-06 23:59:00+08', cash_enabled = false, pickup_from = '2027-02-22' where id = 1");   // 12/16：領取日和正式一樣 2/22（暫定）
      }
      // v13 測試用：localStorage 放 gs_tester_gate=1 → 開賣前測試連結的情境（開賣還沒到、測試連結 tk_local_test）
      try { if (localStorage.getItem('gs_tester_gate') === '1') await db.exec("update gs.settings set test_mode = true, sales_state = 'auto', tester_key = 'tk_local_test', preorder_open_at = now() + interval '2 days' where id = 1"); } catch (e) { /* 無痕模式 */ }
      // v14 測試用：localStorage 放 gs_prog_demo=1 → 成團門檻 2 條、一付款就顯示成團進度（看訂單頁的進度條、達標的樣子）
      try { if (localStorage.getItem('gs_prog_demo') === '1') await db.exec("update gs.settings set show_progress = true, progress_min_pct = 0, threshold = 2 where id = 1"); } catch (e) { /* 無痕模式 */ }
      return db;
    })();
    dbPromise.catch(() => { dbPromise = null; });
    return dbPromise;
  }
  // 同一個連線一次只跑一個交易：後台會同時發好幾個呼叫，交錯的 begin／commit 會讓 PGlite 卡住
  let lock = Promise.resolve();
  const local = {
    rpc(name, args, asStaff) {
      const run = lock.then(() => local.rpc1(name, args, asStaff));
      lock = run.catch(() => {});
      return run;
    },
    async rpc1(name, args, asStaff) {
      const db = await getDb();
      const sig = SIGS[name];
      if (!sig) throw new Error('沒有這個函式：' + name);
      const params = [], parts = [];
      sig.forEach((s) => {
        const [arg, type] = s.split(' ');
        if (args && args[arg] !== undefined) {
          const v = args[arg];
          params.push(type === 'jsonb' ? JSON.stringify(v) : type.endsWith('[]') && Array.isArray(v) ? '{' + v.map((x) => '"' + String(x).replace(/["\\]/g, '\\$&') + '"').join(',') + '}' : v);
          parts.push(`${arg} => $${params.length}::${type}`);
        }
      });
      await db.exec('begin');
      try {
        const role = asStaff ? 'authenticated' : 'anon';
        await db.exec('set local role ' + role);
        await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(asStaff ? { role, sub: TEST_ADMIN } : { role })]);
        const r = await db.query(`select public.${name}(${parts.join(', ')}) as r`, params);
        await db.exec('commit');
        return r.rows[0].r;
      } catch (e) {
        try { await db.exec('rollback'); } catch (e2) { /* 已經結束 */ }
        throw new Error(String(e.message || e).replace(/^error:\s*/i, ''));
      }
    },
    async createOrder(p) { return local.rpc('gs_create_order', { p, p_client: {} }); },
    async precheck(p) { return local.rpc('gs_member_precheck', { p, p_client: {} }); },
    async promoCheck(code) { return local.rpc('gs_promo_check', { p: { promo_code: code }, p_client: {} }); },
    async memberLive(sid, name) { return local.rpc('gs_member_live', { p: { sid, name }, p_client: {} }); },
    async naiwaCheck(sid, name) { return local.rpc('gs_naiwa_check', { p: { sid, name } }); },
  };

  // 清空測試資料（只有測試環境有）
  async function resetTest() {
    if (C.backend !== 'test') return;
    try { const db = await getDb(); await db.close(); } catch (e) { /* 沒開過 */ }
    dbPromise = null;
    await new Promise((res) => { const q = indexedDB.deleteDatabase('/pglite/' + TEST_DB.replace('idb://', '')); q.onsuccess = q.onerror = q.onblocked = () => res(); });
  }

  const B = C.backend === 'supabase' ? remote : local;
  GS.api = {
    isTest: C.backend !== 'supabase',
    warmup: () => (C.backend === 'supabase' ? Promise.resolve() : getDb()),
    catalog: () => B.rpc('gs_get_catalog', {}),
    createOrder: (p, captchaToken) => B.createOrder(p, captchaToken),
    precheck: (p, captchaToken) => B.precheck(p, captchaToken),
    promoCheck: (code) => B.promoCheck(code),                         // v12
    memberLive: (sid, name, captchaToken) => B.memberLive(sid, name, captchaToken),
    naiwaCheck: (sid, name) => B.naiwaCheck(sid, name),                 // v17 奶娃通道
    applyPromo: (token, code, confirm) => B.rpc('gs_apply_promo', { p_token: token, p_code: code, p_confirm: !!confirm }),
    getOrder: (token) => B.rpc('gs_get_order', { p_token: token }),
    findOrders: (phone, email) => B.rpc('gs_find_orders', { p_phone: phone, p_email: email }),
    cancelOrder: (token) => B.rpc('gs_cancel_order', { p_token: token }),
    updateDelivery: (token, p) => B.rpc('gs_update_delivery', { p_token: token, p }),
    reportTransfer: (token, p) => B.rpc('gs_report_transfer', { p_token: token, p }),
    updateEmail: (token, email) => B.rpc('gs_update_email', { p_token: token, p_email: email }),
    updateCashSession: (token, id) => B.rpc('gs_update_cash_session', { p_token: token, p_session: id }),
    testPay: (token) => B.rpc('gs_test_pay', { p_token: token }),
    resetTest,
    // 後台：以登入的工作人員身分呼叫（測試環境一律是「測試管理員」）
    staff: (name, args) => B.rpc(name, args || {}, true),
    setToken: (t) => { token = t || null; },
  };
})();
