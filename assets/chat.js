/* ============================================================
   سایه‌ی ماه — چت رمزنگاری‌شده + احراز هویت جیمیل (نسخه ۴)
   ------------------------------------------------------------
   امنیت:
   • رمز عبور: PBKDF2-SHA256، ۲۱۰٬۰۰۰ دور + نمک تصادفی ۱۶ بایتی
   • مقایسه‌ی هش با حلقه‌ی زمان‌ثابت (ضد timing attack)
   • پیام‌ها: AES-GCM-256 (AEAD — جعل ciphertext ممکن نیست)
   • نشست: توکن تصادفی ۲۵۶ بیتی، انقضای ۲۴ ساعت، کلید فقط در
     sessionStorage همان تب (بازیابی نشست در تب/دستگاه دیگر ناموفق)
   • ضد بروت‌فورس: قفل ورود با تأخیر نمایی (۵ خطا → ۱۵ ثانیه…)
   • ضد شمارش حساب: خطای یکسان «ایمیل یا رمز» + هش ساختگی
     برای یکسان‌سازی زمان پاسخ
   • خروجی‌ها: Escape کامل (ضد XSS) + فیلتر Trusted Types
   • ورودی‌ها: پاک‌سازی کنترلی/bidi (ضد جعل بصری نام)
   • سقف ۴۰۰ پیام برای هر اتاق (ضد پرکردن حافظه)
   • نام کاربری یکتا از طرف سایت + دوستان + اتاق پیام خصوصی
   ============================================================ */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const t = (k, f) => (window.SM && SM.i18n ? SM.i18n.t(k, f) : (f || k));
  const enc = new TextEncoder(), dec = new TextDecoder();

  const LS = { users: 'sm_users_v3', session: 'sm_session_v3', msgs: 'sm_msgs_v3', friends: 'sm_friends_v3' };
  const KEY_SLOT = 'sm_key_v3';
  const RATE = { accounts: 'sm_reg_accounts', last: 'sm_reg_last', lock: 'sm_login_lock' };
  const SESSION_TTL = 24 * 60 * 60 * 1000;
  const MAX_MSG = 1000, COOLDOWN = 1200, MAX_PER_ROOM = 400;
  const MAX_ACCOUNTS_PER_DEVICE = 3, REG_COOLDOWN = 60 * 1000;
  const ROOMS = ['public', 'team', 'ideas'];

  /* ---------------- لایه‌ی امنیتی مشترک (با پشتیبان محلی) ---------------- */
  const localSlowEqual = (a, b) => {
    a = String(a == null ? '' : a); b = String(b == null ? '' : b);
    const len = Math.max(a.length, b.length);
    let diff = a.length ^ b.length;
    for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
    return diff === 0;
  };
  const localStrip = (s, max) => String(s == null ? '' : s)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .slice(0, max || 2000);
  const SEC = (window.SM && SM.sec) || {
    slowEqual: localSlowEqual,
    stripBad: localStrip,
    cleanName: s => localStrip(s, 80).replace(/[<>{}[\]$`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40),
    cleanQuery: s => localStrip(s, 60).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
  };
  const slowEqual = SEC.slowEqual;

  /* ---------------- رمزنگاری ---------------- */
  const b64buf = b => btoa(String.fromCharCode.apply(null, new Uint8Array(b)));
  const bufB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
  function randBytes(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
  async function pbkdf2(password, salt, iters) {
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    return crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iters, hash: 'SHA-256' }, key, 256);
  }
  const hashPassword = async (pw, saltB64) => hex(await pbkdf2(pw, bufB64(saltB64), 210000));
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
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    num(k, d) { const v = parseInt(localStorage.getItem(k) || '', 10); return isNaN(v) ? d : v; },
    numSet(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const getUsers = () => store.get(LS.users, {});
  const saveUsers = u => store.set(LS.users, u);
  const getMsgs = () => store.get(LS.msgs, {});
  const saveMsgs = m => store.set(LS.msgs, m);
  // ذخیره‌ی پیام با پشتیبان کمبود حافظه: ابتدا کامل، وگرنه کهنه‌زدایی
  function saveMsgsSafe(m) {
    if (saveMsgs(m)) return true;
    Object.keys(m).forEach(r => {
      if (Array.isArray(m[r]) && m[r].length > 50) m[r] = m[r].slice(-50);
    });
    if (saveMsgs(m)) return true;
    toast('⚠️ ' + t('cp.storageFull', 'حافظه‌ی مرورگر پر است؛ کمی از پیام‌های قدیمی پاک شد.'));
    return false;
  }

  /* ---------------- اعتبارسنجی ایمیل (ضد جعلی) ---------------- */
  const GMAIL_RE = /^[a-z0-9](?:[a-z0-9.]{4,28})[a-z0-9]@(gmail|googlemail)\.com$/i;
  const FAKE_LOCAL = new Set(['test', 'tests', 'testing', 'admin', 'administrator', 'user', 'guest', 'fake',
    'asdf', 'qwerty', 'abc', 'abcd', 'null', 'none', 'sample', 'example', 'mail', 'email', 'info', 'root',
    'support', 'hello', 'name', 'saye', 'sayemah', 'wolftnt', 'aaaa', 'aaaaaa', 'aaaaaaa', 'bbbbbb', '111111', '123456']);

  function emailIssue(raw) {
    const email = String(raw || '').trim().toLowerCase();
    if (!email) return 'empty';
    if (email.length > 60) return 'long';
    if (email.includes('+')) return 'alias';
    if (!GMAIL_RE.test(email)) return 'format';
    const local = email.split('@')[0];
    if (local.includes('..')) return 'format';
    if (/^(\w)\1{3,}$/.test(local)) return 'fake';
    if (/\d{6,}/.test(local)) return 'fake';
    if (FAKE_LOCAL.has(local.replace(/\./g, ''))) return 'fake';
    if (/^(.)\1+$/.test(local.replace(/\./g, ''))) return 'fake';
    return null;
  }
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

  const hueOf = c => { const n = parseInt(c, 10); return ((isNaN(n) ? 0 : n) % 360 + 360) % 360; };
  const gradOf = c => `linear-gradient(135deg,hsl(${hueOf(c)},85%,58%),hsl(${(hueOf(c) + 60) % 360},85%,52%))`;

  /* ---------------- نام کاربری یکتا (از طرف سایت) ---------------- */
  const NAME_WORDS = ['moon', 'shadow', 'star', 'night', 'sky', 'dawn', 'orbit', 'lunar', 'comet',
    'eclipse', 'nova', 'zenith', 'pulse', 'echo', 'frost', 'aurora', 'pixel', 'cipher', 'kernel', 'ember'];
  function genUsername(users) {
    const used = new Set(Object.values(users).map(u => String((u && u.username) || '').toLowerCase()));
    for (let i = 0; i < 80; i++) {
      const w = NAME_WORDS[Math.floor(Math.random() * NAME_WORDS.length)];
      const cand = w + '-' + (100 + Math.floor(Math.random() * 900));
      if (!used.has(cand)) return cand;
    }
    return 'user-' + hex(randBytes(3));
  }
  const usernameOf = u => String((u && u.username) || '').toLowerCase();
  function ensureUsernames() {
    const users = getUsers();
    let changed = false;
    Object.keys(users).forEach(k => {
      const u = users[k];
      if (!u || typeof u !== 'object') { delete users[k]; changed = true; return; }
      if (typeof u.username !== 'string' || !u.username) { u.username = genUsername(users); changed = true; }
      u.username = String(u.username).toLowerCase().slice(0, 24);
      const nm = SEC.cleanName(u.name);
      if (nm && nm !== u.name) { u.name = nm; changed = true; }
      const h = parseInt(u.color, 10);
      const norm = (isNaN(h) ? 0 : ((h % 360) + 360) % 360);
      if (u.color !== norm) { u.color = norm; changed = true; }
    });
    if (changed) saveUsers(users);
    return users;
  }
  function findUserByUsername(un) {
    const q = String(un || '').toLowerCase().replace(/^@/, '');
    if (!q) return null;
    return Object.values(getUsers()).find(u => usernameOf(u) === q) || null;
  }

  /* ---------------- دوستان و اتاق خصوصی ---------------- */
  const dmId = (a, b) => 'dm:' + [usernameOf(a) || String(a), usernameOf(b) || String(b)].sort().join('~');
  function getFriends() {
    if (!current) return [];
    const all = store.get(LS.friends, {});
    const list = all[emailKey(current.user.gmail)];
    return Array.isArray(list) ? list.filter(x => typeof x === 'string' && x) : [];
  }
  function saveFriends(list) {
    const all = store.get(LS.friends, {});
    all[emailKey(current.user.gmail)] = list.slice(0, 100);
    store.set(LS.friends, all);
  }
  function toggleFriend(un) {
    if (!current || !un) return;
    const me = usernameOf(current.user);
    if (un === me) return;
    const fr = getFriends();
    const i = fr.indexOf(un);
    if (i >= 0) { fr.splice(i, 1); toast('👋 ' + t('cp.friendRemoved', 'از دوستان حذف شد.')); }
    else { fr.push(un); toast('🤝 ' + t('cp.friendAdded', 'به دوستان اضافه شد.')); }
    saveFriends(fr);
    renderUsers();
    rebuildRooms();
  }
  // بازسازی گزینه‌های select: اتاق‌های ثابت + اتاق‌های خصوصی با دوستان
  function rebuildRooms() {
    const sel = $('#roomSel'); if (!sel) return;
    const prev = sel.value;
    Array.from(sel.querySelectorAll('option[data-dm]')).forEach(o => o.remove());
    if (!current) return;
    const me = usernameOf(current.user);
    const list = getFriends().slice();
    if (prev.indexOf('dm:') === 0) {
      const other = prev.slice(3).split('~').filter(u => u && u !== me)[0];
      if (other && list.indexOf(other) === -1) list.push(other);
    }
    list.forEach(fu => {
      if (!fu || fu === me) return;
      const o = document.createElement('option');
      o.value = dmId(me, fu);
      o.setAttribute('data-dm', '1');
      o.textContent = t('cp.dmPrefix', '🔒 خصوصی با ') + '@' + fu;
      sel.appendChild(o);
    });
    if (Array.from(sel.options).some(o => o.value === prev)) sel.value = prev;
  }
  let pendingDm = null;
  function openDm(un) {
    un = String(un || '').toLowerCase().replace(/^@/, '');
    if (!current) { pendingDm = un; return false; }
    const u = findUserByUsername(un);
    if (!u) { toast('🔎 ' + t('cp.dmNotFound', 'کاربری با این نام کاربری پیدا نشد.')); return false; }
    const me = usernameOf(current.user);
    const other = usernameOf(u);
    if (!other || other === me) { toast('⚠️ ' + t('cp.dmSelf', 'این حساب خودت است.')); return false; }
    rebuildRooms();
    const id = dmId(current.user, u);
    const sel = $('#roomSel'); if (!sel) return false;
    let opt = Array.from(sel.options).find(o => o.value === id);
    if (!opt) {
      opt = document.createElement('option');
      opt.value = id;
      opt.setAttribute('data-dm', '1');
      opt.textContent = t('cp.dmPrefix', '🔒 خصوصی با ') + '@' + other;
      sel.appendChild(opt);
    }
    sel.value = id;
    renderMessages();
    return true;
  }
  function applyPendingDm() {
    if (!pendingDm || !current) return;
    const un = pendingDm;
    pendingDm = null;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    setTimeout(() => openDm(un), 80);
  }

  /* ---------------- قفل ورود (ضد بروت‌فورس) ---------------- */
  function lockState() {
    try {
      const s = JSON.parse(localStorage.getItem(RATE.lock) || 'null');
      if (s && s.until > Date.now()) return s;
    } catch (e) {}
    return null;
  }
  function lockFail() {
    let s = { n: 0, until: 0 };
    try { s = JSON.parse(localStorage.getItem(RATE.lock) || 'null') || s; } catch (e) {}
    s.n = (s.n || 0) + 1;
    if (s.n >= 5) {
      const delay = Math.min(15000 * Math.pow(2, s.n - 5), 300000); // ۱۵ ثانیه تا ۵ دقیقه
      s.until = Date.now() + delay;
    }
    try { localStorage.setItem(RATE.lock, JSON.stringify(s)); } catch (e) {}
    return s;
  }
  const lockClear = () => store.del(RATE.lock);
  function lockMessage() {
    const s = lockState();
    const sec = s ? Math.ceil((s.until - Date.now()) / 1000) : 0;
    return t('cp.lockedOut', 'چند تلاش ناموفق داشتی؛ تا ') + sec + t('cp.lockedSec', ' ثانیه دیگر امتحان کن.');
  }

  /* ---------------- نشست ---------------- */
  let current = null;
  function session() {
    const s = store.get(LS.session, null);
    if (!s || typeof s !== 'object' || !s.exp || Date.now() > s.exp ||
        typeof s.key !== 'string' || !/^[0-9a-f]{64}$/.test(String(s.token || ''))) {
      store.del(LS.session);
      return null;
    }
    return s;
  }
  async function saveKey(key) {
    const raw = await crypto.subtle.exportKey('raw', key);
    try { sessionStorage.setItem(KEY_SLOT, b64buf(raw)); } catch (e) {}
  }
  async function restoreSession() {
    const s = session(); if (!s) return;
    const users = getUsers();
    const u = users[s.key] || users[s.gmail];
    if (!u) return;
    let raw = null;
    try { raw = sessionStorage.getItem(KEY_SLOT); } catch (e) {}
    if (!raw) {
      store.del(LS.session);
      return;
    }
    try {
      const key = await crypto.subtle.importKey('raw', bufB64(raw), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
      current = { user: u, key };
      renderAll();
      applyPendingDm();
    } catch (e) { store.del(LS.session); }
  }
  function logout() {
    store.del(LS.session);
    try { sessionStorage.removeItem(KEY_SLOT); } catch (e) {}
    current = null; pendingDm = null; hideErr();
    const mi = $('#msgInput'); if (mi) mi.value = '';
    renderAll();
    toast(t('cp.logoutDone', '👋 خارج شدی.'));
  }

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
    if (submit) submit.textContent = m === 'register' ? t('cp.registerBtn', 'ساخت حساب') : t('cp.loginBtn', 'ورود');
    hideErr();
  }

  async function register() {
    const name = SEC.cleanName($('#name').value);
    const gmail = String($('#gmail').value || '').trim().toLowerCase();
    const pw = ($('#password').value || '');
    if (name.length < 2 || !/[\p{L}\p{N}]/u.test(name))
      return showErr(t('cp.badName', 'نام نمایشی باید حداقل ۲ حرف باشد و فقط حرف/عدد داشته باشد.'));
    const issue = emailIssue(gmail);
    if (issue) return showErr(emailErrorMsg(issue));

    if (pw.length < 8) return showErr(t('cp.shortPass', 'رمز عبور باید حداقل ۸ کاراکتر باشد.'));
    if (strength(pw) < 2) return showErr(t('cp.weakPass', 'رمز عبور ضعیف است؛ حرف بزرگ، عدد یا نماد اضافه کن.'));
    if (SEC.stripBad(pw, 200) !== pw) return showErr(t('cp.badPassChars', 'رمز عبور کاراکتر غیرمجاز دارد.'));

    const users = getUsers();
    const key = emailKey(gmail);
    if (users[key] || Object.values(users).some(u => emailKey(u.gmail) === key))
      return showErr(t('cp.dupGmail', 'این جیمیل قبلاً ثبت شده است؛ وارد شو.'));

    const used = store.num(RATE.accounts, 0);
    if (used >= MAX_ACCOUNTS_PER_DEVICE)
      return showErr(t('cp.devCap', 'روی این دستگاه حداکثر ' + MAX_ACCOUNTS_PER_DEVICE + ' حساب ساخته می‌شود. برای حساب جدید از دستگاه دیگری استفاده کن.'));
    const last = store.num(RATE.last, 0);
    if (last && Date.now() - last < REG_COOLDOWN) {
      const sec = Math.ceil((REG_COOLDOWN - (Date.now() - last)) / 1000);
      return showErr(t('cp.regWait', 'برای جلوگیری از ثبت‌نام انبوه، ') + sec + t('cp.regWaitSec', ' ثانیه صبر کن.'));
    }

    const salt = b64buf(randBytes(16));
    const hash = await hashPassword(pw, salt);
    users[key] = {
      name, gmail, salt, hash, bio: '', createdAt: Date.now(), lastLogin: Date.now(),
      color: Math.floor(Math.random() * 360),
      username: genUsername(users)
    };
    saveUsers(users);
    store.numSet(RATE.accounts, used + 1);
    store.numSet(RATE.last, Date.now());
    await login(gmail, pw, true);
    toast('🌙 ' + t('cp.welcome', 'حساب ساخته شد؛ خوش آمدی ') + name + '!');
  }

  async function login(gmail, pw, fresh) {
    gmail = String(gmail || '').trim().toLowerCase();
    const issue = emailIssue(gmail);
    if (issue) return showErr(emailErrorMsg(issue));

    const lk = lockState();
    if (lk) return showErr(lockMessage());

    const users = getUsers();
    const k = Object.keys(users).find(x => emailKey(users[x].gmail) === emailKey(gmail));
    const BAD = t('cp.badCreds', 'ایمیل یا رمز عبور اشتباه است.');

    if (!k) {
      // هش ساختگی تا زمان پاسخ با حساب واقعی یکسان شود (ضد شمارش حساب)
      await hashPassword(pw || '', b64buf(randBytes(16)));
      lockFail();
      return showErr(BAD);
    }
    const u = users[k];
    const hash = await hashPassword(pw || '', u.salt);
    if (!slowEqual(hash, u.hash)) {
      const st = lockFail();
      return showErr(st.until > Date.now() ? lockMessage() : BAD);
    }
    lockClear();
    u.lastLogin = Date.now();
    if (typeof u.username !== 'string' || !u.username) u.username = genUsername(users);
    users[k] = u; saveUsers(users);

    const key = await msgKey(pw, u.salt);
    await saveKey(key);
    store.set(LS.session, { gmail: u.gmail, key: k, exp: Date.now() + SESSION_TTL, token: hex(randBytes(32)) });
    current = { user: u, key };
    hideErr();
    if (!fresh) toast('👋 ' + t('cp.welcomeBack', 'خوش برگشتی ') + u.name + '!');
    renderAll();
    applyPendingDm();
  }

  /* ---------------- رندر ---------------- */
  const initials = n => (String(n || '').trim().slice(0, 2) || '🌙');
  function renderAll() {
    const gate = $('#authGate'), app = $('#chatApp'), side = $('#profilePanel');
    if (current) {
      if (gate) gate.style.display = 'none';
      if (app) app.style.display = 'flex';
      if (side) side.style.display = 'flex';
      const u = current.user;
      const av = $('#pAvatar');
      if (av) {
        av.textContent = initials(u.name);
        av.style.background = gradOf(u.color);
      }
      const pn = $('#pName'); if (pn) pn.textContent = u.name;
      const pg = $('#pGmail'); if (pg) pg.textContent = u.gmail;
      const pu = $('#pUsername'); if (pu) pu.textContent = '@' + (usernameOf(u) || '—');
      const pb = $('#pBio'); if (pb) pb.value = u.bio || '';
      const fa = (window.SM && SM.i18n ? SM.i18n.lang : 'fa') === 'fa';
      const loc = fa ? 'fa-IR' : 'en-GB';
      const pJ = $('#pJoined'); if (pJ) pJ.textContent = new Date(u.createdAt).toLocaleDateString(loc);
      const pL = $('#pLast'); if (pL) pL.textContent = new Date(u.lastLogin).toLocaleDateString(loc, { hour: '2-digit', minute: '2-digit' });
      rebuildRooms();
      renderUsers();
      renderMessages();
    } else {
      if (gate) gate.style.display = 'flex';
      if (app) app.style.display = 'none';
      if (side) side.style.display = 'none';
      rebuildRooms();
    }
  }
  function renderUsers() {
    const box = $('#usersList'); if (!box || !current) return;
    const q = SEC.cleanQuery(($('#userSearch') || {}).value);
    const users = ensureUsernames();
    const list = Object.values(users).sort((a, b) => (b.lastLogin || 0) - (a.lastLogin || 0));
    const meKey = emailKey(current.user.gmail);
    const friends = getFriends();
    const match = u => {
      if (!q) return true;
      const qq = q.replace(/^@/, '');
      return String(u.name || '').toLowerCase().includes(qq) ||
        usernameOf(u).includes(qq) ||
        String(u.gmail || '').toLowerCase().includes(q);
    };
    const row = u => {
      const mine = emailKey(u.gmail) === meKey;
      const un = usernameOf(u);
      const isFr = !!un && friends.includes(un);
      const actions = (mine || !un) ? '' :
        `<div class="row-actions">
          <button type="button" class="icon-btn${isFr ? ' on' : ''}" data-act="friend" data-username="${esc(un)}"
            aria-label="${esc(isFr ? t('cp.unfriend', 'حذف از دوستان') : t('cp.addFriend', 'افزودن به دوستان'))}"
            title="${esc(isFr ? t('cp.unfriend', 'حذف از دوستان') : t('cp.addFriend', 'افزودن به دوستان'))}">${isFr ? '✓' : '＋'}</button>
          <button type="button" class="icon-btn" data-act="dm" data-username="${esc(un)}"
            aria-label="${esc(t('cp.dm', 'پیام خصوصی'))}" title="${esc(t('cp.dm', 'پیام خصوصی'))}">💬</button>
        </div>`;
      return `<div class="user-row${isFr ? ' friend' : ''}" data-username="${esc(un)}">
        <div class="avatar sm" style="background:${gradOf(u.color)}">${esc(initials(u.name))}</div>
        <div class="user-meta">
          <div class="nm">${esc(u.name)} ${mine ? `<span class="you">${esc(t('cp.you', '(شما)'))}</span>` : ''}</div>
          <div class="em">${un ? '@' + esc(un) : esc(u.gmail)}</div>
        </div>
        ${actions}
      </div>`;
    };
    const visible = list.filter(match);
    if (!visible.length) {
      box.innerHTML = `<p class="empty">${esc(t('cp.noMatch', 'کاربری با این عبارت پیدا نشد.'))}</p>`;
    } else {
      const frRows = visible.filter(u => emailKey(u.gmail) !== meKey && friends.includes(usernameOf(u)));
      const rest = visible.filter(u => !frRows.includes(u));
      let html = '';
      if (frRows.length) {
        html += `<div class="list-label">🤝 ${esc(t('cp.friends', 'دوستان'))}</div>` + frRows.map(row).join('');
        if (rest.length) html += `<div class="list-label">👥 ${esc(t('cp.members', 'اعضا'))}</div>` + rest.map(row).join('');
      } else {
        html += visible.map(row).join('');
      }
      box.innerHTML = html;
    }
    const uc = $('#userCount'); if (uc) uc.textContent = list.length;
  }
  async function renderMessages() {
    const sel = $('#roomSel'); if (!sel || !current) return;
    const room = sel.value;
    const list = getMsgs()[room] || [];
    const box = $('#messages'); if (!box) return;
    box.innerHTML = '';
    const mc = $('#msgCount'); if (mc) mc.textContent = list.length;
    if (!list.length) {
      box.innerHTML = `<div class="empty"><b>🌙</b>${esc(t('cp.empty', 'هیچ پیامی نیست.'))}<br>${esc(t('cp.emptySub', 'اولین پیام را تو بنویس!'))}</div>`;
      return;
    }
    for (const m of list) {
      // ساختار خراب/دستکاری‌شده نادیده گرفته می‌شود (ضد JSON injection)
      if (!m || typeof m !== 'object' || typeof m.iv !== 'string' || typeof m.ct !== 'string') continue;
      if (m.iv.length > 64 || m.ct.length > 8000) continue;
      let text = '🔒 …';
      try { text = await decryptMsg(current.key, m); }
      catch (e) { text = t('cp.undecryptable', '🔒 [بازگشایی ناموفق — کلید این دستگاه در دسترس نیست]'); }
      const mine = emailKey(m.gmail) === emailKey(current.user.gmail);
      const div = document.createElement('div');
      div.className = 'msg' + (mine ? ' me' : '');
      div.innerHTML = `<div class="who"><b>${esc(m.name)}</b>${m.un ? `<span class="un">@${esc(String(m.un).slice(0, 24))}</span>` : ''}<time>${esc(String(m.time || '').slice(0, 12))}</time></div>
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
    const text = SEC.stripBad((inp.value || '').trim(), MAX_MSG);
    if (!text) return;
    if ((inp.value || '').length > MAX_MSG) return toast('⚠️ ' + MAX_MSG);
    const now = Date.now();
    if (now - lastSend < COOLDOWN) return toast('⏳ ...');
    lastSend = now;
    const room = $('#roomSel').value;
    const all = getMsgs();
    all[room] = Array.isArray(all[room]) ? all[room] : [];
    const encMsg = await encryptMsg(current.key, text);
    all[room].push({
      gmail: current.user.gmail, name: current.user.name, un: usernameOf(current.user),
      time: new Date().toLocaleTimeString((window.SM && SM.i18n && SM.i18n.lang === 'en') ? 'en-GB' : 'fa-IR', { hour: '2-digit', minute: '2-digit' }),
      ...encMsg
    });
    if (all[room].length > MAX_PER_ROOM) all[room] = all[room].slice(-MAX_PER_ROOM);
    if (!saveMsgsSafe(all)) return;
    inp.value = '';
    renderMessages();
  }

  /* ---------------- رویدادها ---------------- */
  function bind() {
    if (!cryptoOK) {
      const g = $('#authGate');
      if (g) g.innerHTML = '<div class="big">🔒</div><h2>Cryptography unavailable</h2><p class="sub">' +
        esc(t('cp.noCrypto', 'رمزنگاری مرورگر در دسترس نیست. صفحه باید با HTTPS باز شود (یا روی localhost اجرا شود).')) +
        '</p><a class="btn btn-primary" href="../">' + esc(t('cp.back', 'بازگشت')) + '</a>';
      return;
    }
    ensureUsernames();
    // لینک عمیق چت: chat/?dm=@username
    try {
      const p = new URLSearchParams(location.search).get('dm');
      if (p) pendingDm = String(p).toLowerCase().replace(/^@/, '').slice(0, 24);
    } catch (e) {}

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
        showErr(t('cp.errGeneric', 'خطایی رخ داد؛ دوباره تلاش کن.'));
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
      users[k].bio = SEC.stripBad(($('#pBio').value || '').trim(), 200);
      saveUsers(users); current.user.bio = users[k].bio;
      toast('✅ ' + t('cp.saved', 'پروفایل ذخیره شد.'));
    });
    // کپی نام کاربری با یک کلیک
    const pu = $('#pUsername');
    if (pu) pu.addEventListener('click', async () => {
      if (!current) return;
      const txt = '@' + (usernameOf(current.user) || '');
      try { await navigator.clipboard.writeText(txt); toast('📋 ' + t('cp.copied', 'نام کاربری کپی شد.')); }
      catch (e) { toast(txt); }
    });
    // جست‌وجوی اعضا / دوستان
    const us = $('#userSearch');
    if (us) us.addEventListener('input', renderUsers);
    // دکمه‌های افزودن دوستان و پیام خصوصی (event delegation)
    const ul = $('#usersList');
    if (ul) ul.addEventListener('click', e => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const un = btn.dataset.username;
      if (btn.dataset.act === 'friend') toggleFriend(un);
      else if (btn.dataset.act === 'dm') openDm(un);
    });
    const cb = $('#clearBtn');
    if (cb) cb.addEventListener('click', () => {
      if (!current) return;
      if (!confirm(t('cp.clearAsk', 'همه‌ی پیام‌های این اتاق روی این دستگاه پاک شود؟'))) return;
      const all = getMsgs(); all[$('#roomSel').value] = []; saveMsgs(all); renderMessages();
      toast('🗑️ ' + t('cp.cleared', 'پیام‌ها پاک شدند.'));
    });
    setMode('login');
    restoreSession();
    document.addEventListener('sm:lang', () => {
      setMode(mode);
      if (current) renderAll();
      else rebuildRooms();
    });
  }

  // API عمومی برای جست‌وجوی سراسری سایت (پالت Ctrl+K)
  window.SM = window.SM || {};
  window.SM.chat = {
    openDm: un => { if (current) return openDm(un); pendingDm = String(un || '').toLowerCase().replace(/^@/, ''); return false; },
    isAuthed: () => !!current,
    me: () => (current ? usernameOf(current.user) : '')
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
