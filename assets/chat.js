/* ============================================================
   سایه‌ی ماه — چت رمزنگاری‌شده + احراز هویت جیمیل (نسخه ۳)
   ------------------------------------------------------------
   امنیت:
   • رمز عبور: PBKDF2-SHA256، ۶۰۰٬۰۰۰ دور (توصیه‌ی OWASP) + نمک تصادفی ۱۶ بایتی
   • پیام‌ها: AES-GCM-256؛ کلید فقط در sessionStorage همان تب (با بستن تب پاک می‌شود)
   • نشست: در sessionStorage همان تب (نه localStorage) تا بین تب‌ها نشت نکند؛
     انقضای ۲۴ ساعت و اعتبارسنجی شکل داده
   • ورود: قفل موقت بعد از ۵ تلاش ناموفق (فقط سمت کاربر؛ جایگزین بک‌اند نیست)
   • خروجی‌ها: Escape کامل (ضد XSS) + اعتبارسنجی عددی رنگ آواتار
   • ضد جعل ایمیل: اعتبارسنجی سخت‌گیرانه + یکسان‌سازی نقطه/تگ
     + مسدودسازی ایمیل‌های تکراری و الگوهای جعلی
     + محدودیت تعداد حساب و فاصله‌ی زمانی روی هر دستگاه
   ⚠️ محدودیت معماری: بدون بک‌اند، حساب‌ها و پیام‌ها روی همین مرورگر می‌مانند
     و هر کسی با DevTools می‌تواند داده‌ی localStorage را ببیند/تغییر دهد.
     برای احراز هویت واقعی، راهنمای Firebase در README و فایل firestore.rules را ببین.
   ============================================================ */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const t = (k, f) => (window.SM && SM.i18n ? SM.i18n.t(k, f) : (f || k));
  const enc = new TextEncoder(), dec = new TextDecoder();

  const LS = { users: 'sm_users_v3', msgs: 'sm_msgs_v3' };
  // نشست و کلید رمزنگاری هر دو در sessionStorage همان تب‌اند (نه localStorage):
  // با بستن تب پاک می‌شوند و بین تب‌ها/نشست‌های دیگر نشت نمی‌کنند.
  const SS_SESSION = 'sm_session_v3';
  const KEY_SLOT = 'sm_key_v3';
  const RATE = { accounts: 'sm_reg_accounts', last: 'sm_reg_last' };
  const LOCK = { fails: 'sm_login_fails', until: 'sm_login_until' };
  const SESSION_TTL = 24 * 60 * 60 * 1000;
  const MAX_MSG = 1000, COOLDOWN = 1200;
  const MAX_ACCOUNTS_PER_DEVICE = 3, REG_COOLDOWN = 60 * 1000;
  const MAX_FAILS = 5, LOCK_MS = 60 * 1000, FAIL_WINDOW = 10 * 60 * 1000;
  const PBKDF2_ITERS = 600000; // توصیه‌ی OWASP برای PBKDF2-HMAC-SHA256
  const ROOMS = ['public', 'team', 'ideas'];

  /* ---------------- رمزنگاری ---------------- */
  // تبدیل بافر به base64 به‌صورت تکه‌تکه تا برای بافرهای بزرگ خطای پشته (stack) ندهد
  const b64buf = b => {
    const bytes = new Uint8Array(b);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const bufB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
  function randBytes(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
  async function pbkdf2(password, salt, iters) {
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    return crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iters, hash: 'SHA-256' }, key, 256);
  }
  const hashPassword = async (pw, saltB64) => hex(await pbkdf2(pw, bufB64(saltB64), PBKDF2_ITERS));
  async function msgKey(pw, saltB64) {
    const bits = await pbkdf2(pw + '::sm-chat-key', bufB64(saltB64), 100000);
    return crypto.subtle.importKey('raw', bits, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
  }
  async function encryptMsg(key, text) {
    const iv = randBytes(12);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text));
    return { iv: b64buf(iv), ct: b64buf(ct) };
  }
  async function decryptMsg(key, m) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bufB64(m.iv) }, key, bufB64(m.ct));
    return dec.decode(pt);
  }

  /* ---------------- ذخیره‌سازی ---------------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    num(k, d) { const v = parseInt(localStorage.getItem(k) || '', 10); return isNaN(v) ? d : v; },
    numSet(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} }
  };
  // داده‌های localStorage ممکن است دست‌کاری شوند؛ قبل از استفاده شکل آن‌ها
  // اعتبارسنجی می‌شود تا نه خطای زمان اجرا بدهند و نه داده‌ی خراب رندر شود.
  function getUsers() {
    const raw = store.get(LS.users, {});
    const out = Object.create(null);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(k => {
      const u = raw[k];
      if (u && typeof u === 'object' && typeof u.gmail === 'string' &&
          typeof u.salt === 'string' && typeof u.hash === 'string') {
        out[k] = u;
      }
    });
    return out;
  }
  const saveUsers = u => store.set(LS.users, u);
  function getMsgs() {
    const raw = store.get(LS.msgs, {});
    const out = Object.create(null);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    ROOMS.forEach(room => {
      if (Array.isArray(raw[room])) {
        out[room] = raw[room].filter(m => m && typeof m === 'object' &&
          typeof m.ct === 'string' && typeof m.iv === 'string' && typeof m.name === 'string');
      }
    });
    return out;
  }
  const saveMsgs = m => store.set(LS.msgs, m);

  /* ---------------- اعتبارسنجی ایمیل (ضد جعلی) ---------------- */
  // جیمیل معتبر: ۶ تا ۳۰ کاراکتر، فقط حروف/عدد/نقطه، بدون نقطه‌ی ابتدا/انتها/تکراری، بدون +tag
  const GMAIL_RE = /^[a-z0-9](?:[a-z0-9.]{4,28})[a-z0-9]@(gmail|googlemail)\.com$/i;
  const FAKE_LOCAL = new Set(['test', 'tests', 'testing', 'admin', 'administrator', 'user', 'guest', 'fake',
    'asdf', 'qwerty', 'abc', 'abcd', 'null', 'none', 'sample', 'example', 'mail', 'email', 'info', 'root',
    'support', 'hello', 'name', 'saye', 'sayemah', 'wolftnt', 'aaaa', 'aaaaaa', 'aaaaaaa', 'bbbbbb', '111111', '123456']);

  function emailIssue(raw) {
    const email = String(raw || '').trim().toLowerCase();
    if (!email) return 'empty';
    if (email.length > 60) return 'long';
    if (email.includes('+')) return 'alias';                 // +tag = چند حساب با یک ایمیل
    if (!GMAIL_RE.test(email)) return 'format';
    const local = email.split('@')[0];
    if (local.includes('..')) return 'format';
    if (/^(\w)\1{3,}$/.test(local)) return 'fake';           // aaaa، 1111
    if (/\d{6,}/.test(local)) return 'fake';
    if (FAKE_LOCAL.has(local.replace(/\./g, ''))) return 'fake';
    if (/^(.)\1+$/.test(local.replace(/\./g, ''))) return 'fake';
    return null;
  }
  // برای تشخیص تکراری: نقطه‌های بخش محلی جیمیل نادیده گرفته می‌شوند (a.b@gmail ≡ ab@gmail)
  // دامنه دست‌نخورده می‌ماند تا کلید کاربر خوانا و درست باشد.
  const emailKey = e => {
    const s = String(e || '').trim().toLowerCase();
    const at = s.lastIndexOf('@');
    if (at < 1) return s.replace(/\./g, '');
    return s.slice(0, at).replace(/\./g, '') + s.slice(at);
  };

  function emailErrorMsg(code) {
    const m = {
      empty: ['ایمیل را وارد کن.', 'Enter your email.'],
      long: ['ایمیل بیش از حد طولانی است.', 'That email is too long.'],
      alias: ['آدرس‌های دارای + (مثل you+1@gmail.com) برای جلوگیری از چند حساب پذیرفته نمی‌شوند.', 'Addresses with “+” (e.g. you+1@gmail.com) are rejected to prevent multiple accounts.'],
      format: ['فقط جیمیل واقعی با قالب درست پذیرفته می‌شود (نمونه: name.surname@gmail.com).', 'Only a real, correctly formatted Gmail address is accepted (e.g. name.surname@gmail.com).'],
      fake: ['این الگو شبیه ایمیل جعلی/آزمایشی است؛ ایمیل واقعی خودت را وارد کن.', 'This looks like a fake or test address — please use your real Gmail.']
    }[code] || ['ایمیل معتبر نیست.', 'Invalid email.'];
    return (window.SM && SM.i18n && SM.i18n.lang === 'en') ? m[1] : m[0];
  }

  function strength(pw) {
    let s = 0;
    if (pw.length >= 8) s++;
    if (pw.length >= 12) s++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
    if (/\d/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw)) s++;
    return s;
  }
  const cryptoOK = !!(window.crypto && window.crypto.subtle && window.crypto.getRandomValues);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => (window.toast ? window.toast(m) : console.log(m));
  function showErr(msg) { const e = $('#authErr'); if (!e) return; e.textContent = msg; e.style.display = 'block'; }
  function hideErr() { const e = $('#authErr'); if (e) e.style.display = 'none'; }

  /* ---------------- نشست (sessionStorage همان تب) ---------------- */
  let current = null;
  function session() {
    let s = null;
    try { const v = sessionStorage.getItem(SS_SESSION); s = v ? JSON.parse(v) : null; } catch (e) { s = null; }
    // اعتبارسنجی شکل: exp باید عدد محدود باشد، وگرنه نشست دست‌کاری‌شده هرگز منقضی نمی‌شود
    if (!s || typeof s.exp !== 'number' || !isFinite(s.exp) || Date.now() > s.exp || typeof s.gmail !== 'string') {
      try { sessionStorage.removeItem(SS_SESSION); } catch (e) {}
      return null;
    }
    return s;
  }
  function saveSession(s) { try { sessionStorage.setItem(SS_SESSION, JSON.stringify(s)); } catch (e) {} }
  function clearSession() { try { sessionStorage.removeItem(SS_SESSION); sessionStorage.removeItem(KEY_SLOT); } catch (e) {} }
  async function saveKey(key) {
    const raw = await crypto.subtle.exportKey('raw', key);
    try { sessionStorage.setItem(KEY_SLOT, b64buf(raw)); } catch (e) {}
  }
  async function restoreSession() {
    const s = session(); if (!s) return;
    const users = getUsers();
    const u = users[s.key] || users[s.gmail];
    if (!u) { clearSession(); return; }
    let raw = null;
    try { raw = sessionStorage.getItem(KEY_SLOT); } catch (e) {}
    if (!raw) { // بدون کلید، نشست قبلی پاک می‌شود تا کاربر تمیز وارد شود
      clearSession();
      return;
    }
    let key;
    try {
      key = await crypto.subtle.importKey('raw', bufB64(raw), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    } catch (e) { clearSession(); return; }
    current = { user: u, key };
    renderAll();
  }
  function logout() {
    clearSession();
    current = null; hideErr();
    const mi = $('#msgInput'); if (mi) mi.value = '';
    const pw = $('#password'); if (pw) pw.value = '';
    renderAll();
    toast(t('cp.logoutDone', '👋 خارج شدی.'));
  }

  /* ---------------- قفل ورود (سمت کاربر؛ جایگزین بک‌اند نیست) ---------------- */
  function lockState() {
    const until = store.num(LOCK.until, 0);
    if (until && Date.now() < until) return { locked: true, sec: Math.ceil((until - Date.now()) / 1000) };
    return { locked: false, sec: 0 };
  }
  function noteFail() {
    const now = Date.now();
    const arr = store.get(LOCK.fails, []).filter(x => typeof x === 'number' && now - x < FAIL_WINDOW);
    arr.push(now);
    store.set(LOCK.fails, arr);
    if (arr.length >= MAX_FAILS) store.numSet(LOCK.until, now + LOCK_MS);
  }
  function noteSuccess() { store.set(LOCK.fails, []); store.numSet(LOCK.until, 0); }

  /* ---------------- ثبت‌نام / ورود ---------------- */
  let mode = 'login';
  function setMode(m) {
    mode = m;
    $$('.tabs button').forEach(b => {
      const on = b.dataset.mode === m;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    const nf = $('#nameField'), name = $('#name'), submit = $('#authSubmit');
    if (nf) nf.style.display = m === 'register' ? 'block' : 'none';
    if (name) name.required = m === 'register';
    // مرورگر برای ثبت‌نام پیشنهاد رمز جدید و برای ورود رمز ذخیره‌شده بدهد
    const pwEl = $('#password');
    if (pwEl) pwEl.setAttribute('autocomplete', m === 'register' ? 'new-password' : 'current-password');
    if (submit) submit.textContent = m === 'register' ? t('cp.registerBtn', 'ساخت حساب') : t('cp.loginBtn', 'ورود');
    hideErr();
  }

  async function register() {
    const name = ($('#name').value || '').trim();
    const gmail = ($('#gmail').value || '').trim().toLowerCase();
    const pw = ($('#password').value || '');
    if (name.length < 2 || name.length > 40) return showErr('نام نمایشی باید بین ۲ تا ۴۰ حرف باشد.');
    const issue = emailIssue(gmail);
    if (issue) return showErr(emailErrorMsg(issue));

    if (pw.length < 8) return showErr('رمز عبور باید حداقل ۸ کاراکتر باشد.');
    if (pw.length > 128) return showErr('رمز عبور نباید بیشتر از ۱۲۸ کاراکتر باشد.');
    if (strength(pw) < 2) return showErr('رمز عبور ضعیف است؛ حرف بزرگ، عدد یا نماد اضافه کن.');

    // تکراری بودن پیش از محدودیت‌های دستگاه بررسی می‌شود تا پیام دقیق‌تری ببیند
    const users = getUsers();
    const key = emailKey(gmail);
    if (users[key] || Object.values(users).some(u => emailKey(u.gmail) === key))
      return showErr('این جیمیل قبلاً ثبت شده است؛ وارد شو.');

    // محدودیت دستگاه: تعداد حساب و فاصله‌ی زمانی
    const used = store.num(RATE.accounts, 0);
    if (used >= MAX_ACCOUNTS_PER_DEVICE)
      return showErr('روی این دستگاه حداکثر ' + MAX_ACCOUNTS_PER_DEVICE + ' حساب ساخته می‌شود. برای حساب جدید از دستگاه دیگری استفاده کن.');
    const last = store.num(RATE.last, 0);
    if (last && Date.now() - last < REG_COOLDOWN) {
      const sec = Math.ceil((REG_COOLDOWN - (Date.now() - last)) / 1000);
      return showErr('برای جلوگیری از ثبت‌نام انبوه، ' + sec + ' ثانیه صبر کن.');
    }

    const salt = b64buf(randBytes(16));
    const hash = await hashPassword(pw, salt);
    users[key] = {
      name, gmail, salt, hash, bio: '', createdAt: Date.now(), lastLogin: Date.now(),
      color: Math.floor(Math.random() * 360)
    };
    saveUsers(users);
    store.numSet(RATE.accounts, used + 1);
    store.numSet(RATE.last, Date.now());
    await login(gmail, pw, true);
    toast('🌙 حساب ساخته شد؛ خوش آمدی ' + name + '!');
  }

  async function login(gmail, pw, fresh) {
    gmail = String(gmail || '').trim().toLowerCase();
    const issue = emailIssue(gmail);
    if (issue) return showErr(emailErrorMsg(issue));
    if (String(pw || '').length > 128) return showErr('رمز عبور نباید بیشتر از ۱۲۸ کاراکتر باشد.');
    const lock = lockState();
    if (lock.locked) return showErr('به‌خاطر تلاش‌های ناموفق، ' + lock.sec + ' ثانیه صبر کن و دوباره تلاش کن.');
    const users = getUsers();
    const k = Object.keys(users).find(x => emailKey(users[x].gmail) === emailKey(gmail));
    if (!k) { noteFail(); return showErr('حسابی با این جیمیل پیدا نشد؛ اول ثبت‌نام کن.'); }
    const u = users[k];
    const hash = await hashPassword(pw || '', u.salt);
    if (hash !== u.hash) { noteFail(); return showErr('رمز عبور اشتباه است.'); }
    noteSuccess();
    u.lastLogin = Date.now();
    users[k] = u; saveUsers(users);

    const key = await msgKey(pw, u.salt);
    await saveKey(key);
    saveSession({ gmail: u.gmail, key: k, exp: Date.now() + SESSION_TTL, token: hex(randBytes(32)) });
    current = { user: u, key };
    hideErr();
    const pwEl = $('#password'); if (pwEl) pwEl.value = ''; // رمز در DOM نماند
    if (!fresh) toast('👋 خوش برگشتی ' + u.name + '!');
    renderAll();
  }

  /* ---------------- رندر ---------------- */
  const initials = n => (String(n || '').trim().slice(0, 2) || '🌙');
  // رنگ آواتار از داده‌ی ذخیره‌شده می‌آید و داخل style قرار می‌گیرد؛
  // حتماً به عدد ۰ تا ۳۵۹ محدود شود تا تزریق CSS از طریق localStorage ممکن نباشد.
  const safeColor = c => { const n = Number(c); return isFinite(n) ? ((Math.round(n) % 360) + 360) % 360 : 210; };
  function renderAll() {
    const gate = $('#authGate'), app = $('#chatApp'), side = $('#profilePanel');
    // در حالت مهمان، ستون پروفایل پنهان است؛ شبکه‌ی چیدمان هم تک‌ستونه
    // می‌شود تا صفحه‌ی ورود تمام عرض و وسط‌چین باشد (بدون ستون خالی ۳۳۰px).
    document.body.classList.toggle('chat-guest', !current);
    if (current) {
      if (gate) gate.style.display = 'none';
      if (app) app.style.display = 'flex';
      if (side) side.style.display = 'flex';
      const u = current.user;
      const av = $('#pAvatar');
      if (av) {
        av.textContent = initials(u.name);
        const col = safeColor(u.color);
        av.style.background = `linear-gradient(135deg,hsl(${col},85%,58%),hsl(${(col + 60) % 360},85%,52%))`;
      }
      $('#pName').textContent = u.name;
      $('#pGmail').textContent = u.gmail;
      $('#pBio').value = u.bio || '';
      const fa = (window.SM && SM.i18n ? SM.i18n.lang : 'fa') === 'fa';
      const loc = fa ? 'fa-IR' : 'en-GB';
      $('#pJoined').textContent = new Date(u.createdAt).toLocaleDateString(loc);
      $('#pLast').textContent = new Date(u.lastLogin).toLocaleDateString(loc, { hour: '2-digit', minute: '2-digit' });
      renderUsers();
      renderMessages();
    } else {
      if (gate) gate.style.display = 'flex';
      if (app) app.style.display = 'none';
      if (side) side.style.display = 'none';
    }
  }
  function renderUsers() {
    const box = $('#usersList'); if (!box) return;
    const users = Object.values(getUsers()).sort((a, b) => b.lastLogin - a.lastLogin);
    box.innerHTML = users.map(u => {
      const mine = emailKey(u.gmail) === emailKey(current.user.gmail);
      const col = safeColor(u.color);
      return `<div class="user-row">
        <div class="avatar sm" style="background:linear-gradient(135deg,hsl(${col},85%,58%),hsl(${(col + 60) % 360},85%,52%))">${esc(initials(u.name))}</div>
        <div style="flex:1;min-width:0"><div class="nm">${esc(u.name)} ${mine ? `<span style="color:var(--cyan);font-size:.68rem">${esc(t('cp.you', '(شما)'))}</span>` : ''}</div>
        <div class="em">${esc(u.gmail)}</div></div>
        <span class="online-dot" title="online"></span></div>`;
    }).join('') || `<p class="empty">${esc(t('cp.noUsers', 'هنوز کاربری نیست.'))}</p>`;
    const uc = $('#userCount'); if (uc) uc.textContent = users.length;
  }
  async function renderMessages() {
    const sel = $('#roomSel'); if (!sel) return;
    const room = sel.value;
    const list = getMsgs()[room] || [];
    const box = $('#messages');
    box.innerHTML = '';
    const mc = $('#msgCount'); if (mc) mc.textContent = list.length;
    if (!list.length) {
      box.innerHTML = `<div class="empty"><b>🌙</b>${esc(t('cp.empty', 'هیچ پیامی نیست.'))}<br>${esc(t('cp.emptySub', 'اولین پیام را تو بنویس!'))}</div>`;
      return;
    }
    for (const m of list) {
      let text = '🔒 …';
      try { text = await decryptMsg(current.key, m); }
      catch (e) { text = t('cp.undecryptable', '🔒 [بازگشایی ناموفق — کلید این دستگاه در دسترس نیست]'); }
      const mine = emailKey(m.gmail) === emailKey(current.user.gmail);
      const div = document.createElement('div');
      div.className = 'msg' + (mine ? ' me' : '');
      div.innerHTML = `<div class="who"><b>${esc(m.name)}</b><time>${esc(m.time)}</time></div>
        <div class="txt">${esc(text)}</div>
        <div class="enc">🔐 AES-GCM-256</div>`;
      box.appendChild(div);
    }
    box.scrollTop = box.scrollHeight;
  }

  /* ---------------- ارسال ---------------- */
  let lastSend = 0;
  async function send() {
    if (!current) return;
    const inp = $('#msgInput');
    const text = (inp.value || '').trim();
    if (!text) return;
    if (text.length > MAX_MSG) return toast('⚠️ ' + MAX_MSG);
    const now = Date.now();
    if (now - lastSend < COOLDOWN) return toast('⏳ ...');
    lastSend = now;
    const room = $('#roomSel').value;
    const all = getMsgs();
    all[room] = all[room] || [];
    const encMsg = await encryptMsg(current.key, text);
    all[room].push({
      gmail: current.user.gmail, name: current.user.name,
      time: new Date().toLocaleTimeString((window.SM && SM.i18n && SM.i18n.lang === 'en') ? 'en-GB' : 'fa-IR', { hour: '2-digit', minute: '2-digit' }),
      ...encMsg
    });
    saveMsgs(all);
    inp.value = '';
    renderMessages();
  }

  /* ---------------- رویدادها ---------------- */
  function bind() {
    if (!cryptoOK) {
      const g = $('#authGate');
      if (g) {
        // فقط ستون فرم جایگزین می‌شود تا فیلم معرفی کنار آن سر جایش بماند
        const host = g.querySelector('.auth-panel') || g;
        host.innerHTML = '';
        const wrap = document.createElement('div');
        wrap.className = 'auth-panel';
        const ic = document.createElement('div');
        ic.className = 'big';
        ic.textContent = '🔒';
        const h = document.createElement('h2');
        h.textContent = t('cp.noCryptoT', 'رمزنگاری در دسترس نیست');
        const p = document.createElement('p');
        p.className = 'sub';
        p.textContent = t('cp.noCrypto', 'رمزنگاری مرورگر در دسترس نیست. صفحه باید با HTTPS باز شود (یا روی localhost اجرا شود).');
        const a = document.createElement('a');
        a.className = 'btn btn-primary';
        a.href = '../';
        a.textContent = t('cp.back', 'بازگشت به سایت');
        wrap.appendChild(ic); wrap.appendChild(h); wrap.appendChild(p); wrap.appendChild(a);
        host.appendChild(wrap);
      }
      return;
    }
    $$('.tabs button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
    const pw = $('#password');
    if (pw) pw.addEventListener('input', e => {
      const s = strength(e.target.value);
      const bar = $('#pwBar');
      bar.style.width = (s * 20) + '%';
      bar.style.background = ['#fb7185', '#fb7185', '#fbbf24', '#a3e635', '#34d399', '#34d399'][s];
    });
    const f = $('#authForm');
    if (f) f.addEventListener('submit', async e => {
      e.preventDefault(); hideErr();
      const btn = $('#authSubmit');
      if (btn) btn.disabled = true;
      try {
        if (mode === 'register') await register();
        else await login($('#gmail').value, $('#password').value);
      } catch (err) {
        showErr('خطایی رخ داد؛ دوباره تلاش کن.');
      } finally { if (btn) btn.disabled = false; }
    });
    const sendBtn = $('#sendBtn'); if (sendBtn) sendBtn.addEventListener('click', send);
    const mi = $('#msgInput'); if (mi) mi.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
    const rs = $('#roomSel'); if (rs) rs.addEventListener('change', renderMessages);
    const lo = $('#logoutBtn'); if (lo) lo.addEventListener('click', logout);
    const sb = $('#saveBio');
    if (sb) sb.addEventListener('click', () => {
      if (!current) return;
      const users = getUsers();
      const k = Object.keys(users).find(x => emailKey(users[x].gmail) === emailKey(current.user.gmail));
      if (!k) { toast(t('cp.sessionNote', 'نشست منقضی شده؛ دوباره وارد شو.')); logout(); return; }
      users[k].bio = ($('#pBio').value || '').trim().slice(0, 200);
      saveUsers(users); current.user.bio = users[k].bio;
      toast('✅ ' + t('cp.saved', 'پروفایل ذخیره شد.'));
    });
    const cb = $('#clearBtn');
    if (cb) cb.addEventListener('click', () => {
      if (!current) return;
      if (!confirm(t('cp.clearAsk', 'همه‌ی پیام‌های این اتاق روی این دستگاه پاک شود؟'))) return;
      const all = getMsgs(); all[$('#roomSel').value] = []; saveMsgs(all); renderMessages();
      toast('🗑️ ' + t('cp.cleared', 'پیام‌ها پاک شدند.'));
    });
    setMode('login');
    renderAll();       // حالت مهمان: تک‌ستونه شدن چیدمان و نمایش فرم ورود
    restoreSession();
    // با تغییر زبان، تاریخ‌ها و متن‌ها به‌روز شوند
    document.addEventListener('sm:lang', () => {
      setMode(mode);
      if (current) renderAll();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
