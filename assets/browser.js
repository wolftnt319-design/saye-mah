/* ============================================================
   سایه‌ی ماه — بخش مرورگر و جستجو
   ------------------------------------------------------------
   جستجوی واقعا از داخل سایت: گوگل / داک‌داک‌گو / بینگ
   + «پاسخ سریع» از Instant Answer API داک‌داک‌گو
   + نوار آدرس با پیش‌نمایش امنیتی که قبل از باز کردن هشدار می‌دهد.
   همه‌ی خروجی‌ها با textContent ساخته می‌شوند (ضد XSS) و همه‌ی
   درخواست‌ها از فایروال (L2) عبور می‌کنند.
   ============================================================ */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const FW = () => (window.SM && window.SM.firewall ? window.SM.firewall : null);
  const t = (k, f) => (window.SM && SM.i18n ? SM.i18n.t(k, f) : (f || k));
  const isEn = () => (window.SM && SM.i18n && SM.i18n.lang === 'en');

  const ENGINES = [
    { id: 'google', name: 'Google', fa: 'گوگل', url: q => 'https://www.google.com/search?q=' + encodeURIComponent(q) },
    { id: 'ddg', name: 'DuckDuckGo', fa: 'داک‌داک‌گو', url: q => 'https://duckduckgo.com/?q=' + encodeURIComponent(q) },
    { id: 'bing', name: 'Bing', fa: 'بینگ', url: q => 'https://www.bing.com/search?q=' + encodeURIComponent(q) }
  ];

  const HIST_KEY = 'sm_browser_hist';
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  function escHost(u) { try { return new URL(u).hostname; } catch (e) { return ''; } }

  // نشانی‌های برگشتی از API بیرونی هرگز مستقیم در href قرار نمی‌گیرند:
  // فقط http/https بدون اعتبارنامه پذیرفته می‌شود (javascript:/data: رد).
  function safeHttp(url) {
    try {
      const u = new URL(String(url == null ? '' : url));
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
      if (u.username || u.password) return '';
      return u.href;
    } catch (e) { return ''; }
  }

  function pushHistory(item) {
    const h = store.get(HIST_KEY, []);
    const next = [item].concat(h.filter(x => x.q !== item.q)).slice(0, 8);
    store.set(HIST_KEY, next);
    renderHistory();
  }

  function renderHistory() {
    const box = $('#brHist');
    if (!box) return;
    box.innerHTML = '';
    const h = store.get(HIST_KEY, []);
    if (!h.length) { box.innerHTML = ''; return; }
    const title = document.createElement('span');
    title.className = 'br-hist-title';
    title.textContent = t('br.recent', 'جستجوهای اخیر');
    box.appendChild(title);
    h.forEach(it => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'br-chip';
      b.textContent = it.q;
      b.title = it.engine;
      b.addEventListener('click', () => { $('#brQ').value = it.q; doSearch(it.engine); });
      box.appendChild(b);
    });
  }

  /* ---------- اعتبارسنجی آدرس برای نوار مرورگر ---------- */
  function analyseUrl(raw) {
    const fw = FW();
    const s = String(raw || '').trim();
    const out = { ok: false, url: s, host: '', https: false, reason: '', warn: '', kind: '' };
    if (!s) { out.reason = t('br.urlEmpty', 'آدرسی نوشته نشده است'); return out; }
    let full = s;
    if (!/^https?:\/\//i.test(full)) full = 'https://' + full;
    let u;
    try { u = new URL(full); } catch (e) { out.reason = t('br.urlBad', 'آدرس نامعتبر است'); return out; }
    out.host = u.hostname;
    out.https = u.protocol === 'https:';
    out.kind = u.hostname.split('.').slice(-1)[0];
    if (u.username || u.password) { out.reason = t('br.urlCred', 'آدرس با نام‌کاربری/رمز ممنوع است'); return out; }
    if (!out.https) out.warn = t('br.httpWarn', 'این آدرس http است و رمزنگاری ندارد؛ اطلاعاتت لو می‌رود.');
    // هشدار پورت‌های غیرمعمول
    if (u.port && !['80', '443'].includes(u.port)) out.warn = t('br.portWarn', 'پورت غیرمعمول در آدرس دیده می‌شود.');
    if (fw) {
      const r = fw.inspectUrl(u.href);
      if (!r.ok) out.warn = (out.warn ? out.warn + ' ' : '') + t('br.proxyNote', 'این دامنه در فایروال سایت مجاز نیست؛ فقط باز می‌شود، داده‌ای فرستاده نمی‌شود.');
    }
    out.ok = true;
    return out;
  }

  function renderPreview(a) {
    const box = $('#brPreview');
    if (!box) return;
    box.innerHTML = '';
    if (!a.host) { box.hidden = true; return; }
    box.hidden = false;

    const card = document.createElement('div');
    card.className = 'br-pv' + (a.https ? ' ok' : ' bad');

    const head = document.createElement('div');
    head.className = 'br-pv-head';
    const dot = document.createElement('span');
    dot.className = 'br-pv-dot';
    const host = document.createElement('b');
    host.textContent = a.host;
    head.appendChild(dot); head.appendChild(host);
    card.appendChild(head);

    const meta = document.createElement('div');
    meta.className = 'br-pv-meta';
    const proto = document.createElement('span');
    proto.textContent = a.https ? 'HTTPS ✓' : 'HTTP ✕';
    proto.className = 'br-pv-proto ' + (a.https ? 'ok' : 'bad');
    const tld = document.createElement('span');
    tld.textContent = '.' + a.kind;
    meta.appendChild(proto); meta.appendChild(tld);
    card.appendChild(meta);

    if (a.warn) {
      const w = document.createElement('p');
      w.className = 'br-pv-warn';
      w.textContent = a.warn;
      card.appendChild(w);
    }
    if (a.reason) {
      const r = document.createElement('p');
      r.className = 'br-pv-warn';
      r.textContent = a.reason;
      card.appendChild(r);
    }
    box.appendChild(card);
  }

  /* ---------- پاسخ سریع ---------- */
  async function instantAnswer(q) {
    const box = $('#brAnswer');
    if (!box) return;
    box.innerHTML = '';
    const fw = FW();
    const url = 'https://api.duckduckgo.com/?q=' + encodeURIComponent(q) +
      '&format=json&no_html=1&skip_disambig=1';
    const safe = fw ? fw.assertUrl(url, 'instantAnswer') : new URL(url);
    if (!safe) { box.hidden = false; box.innerHTML = ''; const p = document.createElement('p'); p.className='br-empty'; p.textContent = t('br.fwBlock', 'فایروال این درخواست را قطع کرد.'); box.appendChild(p); return; }
    const ctl = ('AbortController' in window) ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 9000) : null;
    const head = document.createElement('div');
    head.className = 'br-ans-head';
    head.textContent = t('br.answerTitle', 'پاسخ سریع');
    box.appendChild(head);
    try {
      const res = await fetch(safe.href, Object.assign({
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        mode: 'cors'
      }, ctl ? { signal: ctl.signal } : {}));
      if (!res.ok) throw new Error('http ' + res.status);
      const data = await res.json();
      const clean = fw ? fw.cleanOutput(JSON.stringify(data), 4000) : JSON.stringify(data);
      const d = JSON.parse(clean);

      const abs = d.AbstractText || (d.Abstract && d.AbstractText) || '';
      if (d.Heading) {
        const h = document.createElement('h4');
        h.className = 'br-ans-h';
        h.textContent = d.Heading;
        box.appendChild(h);
      }
      if (abs) {
        const p = document.createElement('p');
        p.className = 'br-ans-p';
        p.textContent = abs;
        box.appendChild(p);
      }
      const topics = Array.isArray(d.RelatedTopics) ? d.RelatedTopics : [];
      const flat = [];
      for (const tp of topics.slice(0, 12)) {
        if (tp.Text) flat.push(tp);
        else if (Array.isArray(tp.Topics)) tp.Topics.forEach(x => x.Text && flat.push(x));
      }
      if (flat.length) {
        const ul = document.createElement('div');
        ul.className = 'br-ans-list';
        flat.slice(0, 8).forEach(x => {
          const href = safeHttp(x.FirstURL);
          if (!href) return; // پیوند غیرمجاز نمایش داده نمی‌شود
          const a = document.createElement('a');
          a.className = 'br-ans-item';
          a.textContent = x.Text;
          a.href = href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer nofollow';
          a.referrerPolicy = 'no-referrer';
          ul.appendChild(a);
        });
        box.appendChild(ul);
      }
      if (!abs && !flat.length) {
        const p = document.createElement('p');
        p.className = 'br-empty';
        p.textContent = t('br.noAnswer', 'پاسخ خلاصه‌ای یافت نشد؛ نتایج کامل را در موتور جستجو ببین.');
        box.appendChild(p);
      }
    } catch (err) {
      const p = document.createElement('p');
      p.className = 'br-empty';
      p.textContent = t('br.answerErr', 'در دریافت پاسخ سریع مشکل پیش آمد (آفلاین یا محدودیت شبکه). جستجوی کامل همچنان کار می‌کند.');
      box.appendChild(p);
    } finally {
      if (timer) clearTimeout(timer);
    }
    box.hidden = false;
  }

  /* ---------- جستجو ---------- */
  let engine = 'google';
  function doSearch(id) {
    const e = ENGINES.find(x => x.id === id) || ENGINES[0];
    engine = e.id;
    const q = String($('#brQ').value || '').trim();
    $$('.br-eng').forEach(b => b.classList.toggle('on', b.dataset.engine === e.id));
    if (!q) { toast(t('br.emptyQ', 'چیزی برای جستجو نیست.')); return; }
    const fw = FW();
    const url = e.url(q);
    // نتایج در تب جدید باز می‌شود (form-action مرورگر برای آن اعمال نمی‌شود)
    const host = escHost(url);
    if (fw && !fw.inspectUrl(url).ok) {
      // موتورهای جستجو در فایروال داخلی مجاز نیستند، اما فقط «باز کردن» است
      fw.log('info', 'L2', 'openExternal', 'باز کردن نتایج در تب جدید: ' + host);
    }
    window.open(url, '_blank', 'noopener');
    pushHistory({ q, engine: e.name, t: Date.now() });
    instantAnswer(q);
  }

  function toast(msg) { if (window.toast) window.toast(msg); }

  function init() {
    const q = $('#brQ');
    if (!q) return;
    renderHistory();
    $$('.br-eng').forEach(b => b.addEventListener('click', () => doSearch(b.dataset.engine)));
    $('#brGo').addEventListener('click', () => doSearch(engine));
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doSearch(engine); } });

    const urlInput = $('#brUrl');
    if (urlInput) {
      const run = () => renderPreview(analyseUrl(urlInput.value));
      urlInput.addEventListener('input', run);
      urlInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); openUrl(); } });
    }
    const openBtn = $('#brOpen');
    if (openBtn) openBtn.addEventListener('click', () => { renderPreview(analyseUrl(urlInput.value)); openUrl(); });
  }

  function openUrl() {
    const urlInput = $('#brUrl');
    const a = analyseUrl(urlInput.value);
    if (!a.ok) { toast(a.reason || t('br.urlBad', 'آدرس نامعتبر است')); return; }
    let full = urlInput.value.trim();
    if (!/^https?:\/\//i.test(full)) full = 'https://' + full;
    const target = safeHttp(full);
    if (!target) { toast(t('br.urlBad', 'آدرس نامعتبر است')); return; }
    window.open(target, '_blank', 'noopener,noreferrer');
  }

  window.SMBrowser = { init, analyseUrl, engines: ENGINES };
  window.SM = window.SM || {};
  window.SM.browser = window.SMBrowser;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
