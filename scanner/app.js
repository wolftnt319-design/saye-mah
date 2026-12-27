/* ============================================================
   اسکنر امنیتی سایه‌ی ماه — موتور واقعی (Client-Side, 2026)
   ------------------------------------------------------------
   منابع داده‌ی واقعی:
   ۱) DNS over HTTPS  → Google / Cloudflare  (واقعی: A، AAAA، MX، TXT، SPF، DMARC)
   ۲) اتصال واقعی HTTP(S) با fetch (حتی بدون CORS با no-cors → اثبات پاسخ سرور)
   ۳) هدرهای واقعی HTTP وقتی CORS/هم‌مبدأ اجازه دهد
   ۴) Mozilla HTTP Observatory API (نمره و تست‌های امنیتی از سمت خودشان)
   ۵) تحلیل واقعی HTML (CSP، منابع ناامن، iframe، target=_blank، SRI، on*)
   هیچ نتیجه‌ای از پیش تعیین‌شده یا ساختگی نیست؛ هر کارت منبع دارد و
   اگر داده‌ای در دسترس نباشد صریحاً «قابل بررسی نیست» نوشته می‌شود.
   ============================================================ */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const en = () => (window.SM && SM.i18n ? SM.i18n.lang === 'en' : false);
  const t = (k, f) => (window.SM && SM.i18n ? SM.i18n.t(k, f) : (f || k));
  const pick = (fa, eng) => (en() ? eng : fa);
  const toast = m => (window.toast ? window.toast(m) : console.log(m));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------------- شبکه ---------------- */
  const MAX_HTML = 2 * 1024 * 1024; // سقف حجم پاسخ برای تحلیل HTML (۲ مگابایت)
  function fetchJSON(url, ms, opts) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ms);
    return fetch(url, Object.assign({
      signal: ctl.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer'
    }, opts || {}))
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .finally(() => clearTimeout(timer));
  }
  function fetchAny(url, ms, opts) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ms);
    return fetch(url, Object.assign({
      signal: ctl.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer'
    }, opts || {}))
      .finally(() => clearTimeout(timer));
  }
  // خواندن متن پاسخ با سقف حجم؛ اگر پاسخ بزرگ‌تر بود، فقط بخش اول خوانده می‌شود
  async function readLimited(res, limit) {
    if (!res || !res.body || !res.body.getReader) {
      const t = await res.text();
      return t.slice(0, limit);
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let out = '', total = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > limit) { try { await reader.cancel(); } catch (e) {} break; }
        out += dec.decode(value, { stream: true });
      }
    } finally { try { reader.releaseLock(); } catch (e) {} }
    return out;
  }

  /* ---------------- ورودی ---------------- */
  function parseTarget(raw) {
    let s = String(raw || '').trim();
    if (!s) return { error: 'empty' };
    if (/\s/.test(s)) return { error: 'format' }; // فاصله‌ی داخلی = آدرس نامعتبر
    s = s.replace(/^[a-z]+:\/\//i, m => m); // حفظ پروتکل
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
    let u;
    try { u = new URL(s); } catch (e) { return { error: 'format' }; }
    if (!/^https?:$/.test(u.protocol)) return { error: 'protocol' };
    const host = u.hostname.replace(/\.$/, '').toLowerCase();
    if (!host) return { error: 'format' };
    if (!/^[a-z0-9.-]+$/i.test(host)) return { error: 'charset' };
    // جلوگیری از اسکن شبکه‌ی داخلی/لوکال با سوءاستفاده از مرورگر بازدیدکننده
    if (isPrivateHost(host)) return { error: 'private' };
    if (!/\./.test(host) && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) return { error: 'format' };
    return { url: u, host, origin: u.origin };
  }

  // میزبان‌های داخلی، لوپ‌بک و لینک‌لوکال هرگز هدف اسکن نمی‌شوند
  function isPrivateHost(host) {
    const h = String(host || '').toLowerCase().replace(/^\[|\]$/g, '');
    if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') ||
        h.endsWith('.internal') || h.endsWith('.home.arpa')) return true;
    if (h === '::1' || h === '::' || h.startsWith('fe80:') || /^f[cd][0-9a-f]{2}:/.test(h)) return true;
    const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (m) {
      const a = +m[1], b = +m[2];
      if (a === 0 || a === 10 || a === 127) return true;
      if (a === 169 && b === 254) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    }
    return false;
  }
  // دامنه‌ی اصلی (حذف www و زیردامنه‌های معمول) برای پرس‌وجوی DMARC
  function apexDomain(host) {
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return host; // آدرس IP دامنه نیست
    const parts = host.split('.');
    if (parts.length <= 2) return host;
    const twoLevel = ['co.uk', 'com.au', 'co.jp', 'com.br', 'co.in', 'com.tr', 'co.za', 'com.cn', 'co.kr', 'com.mx', 'co.il'];
    const last2 = parts.slice(-2).join('.');
    return twoLevel.includes(last2) ? parts.slice(-3).join('.') : parts.slice(-2).join('.');
  }

  /* ---------------- DNS (واقعی) ---------------- */
  async function doh(name, type) {
    const providers = [
      `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`,
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`
    ];
    let lastErr = null;
    for (const p of providers) {
      try {
        const opts = p.includes('cloudflare') ? { headers: { accept: 'application/dns-json' }, mode: 'cors' } : { mode: 'cors' };
        return await fetchJSON(p, 7000, opts);
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('dns-failed');
  }
  const TYPE = { 1: 'A', 28: 'AAAA', 15: 'MX', 16: 'TXT', 5: 'CNAME' };
  function answers(data, typeName) {
    return (data && data.Answer || []).filter(a => TYPE[a.type] === typeName).map(a => a.data);
  }

  /* ---------------- Mozilla Observatory (واقعی) ---------------- */
  const OBS_ENDPOINTS = [
    'https://observatory.mozilla.org/api/v2/analyze?host=',
    'https://developer.mozilla.org/observatory/api/v2/analyze?host='
  ];
  async function observatory(host) {
    for (const base of OBS_ENDPOINTS) {
      try {
        const d = await fetchJSON(base + encodeURIComponent(host), 22000, { mode: 'cors' });
        if (d && (d.grade || d.tests)) return d;
      } catch (e) { /* بعدی */ }
    }
    return null;
  }
  const OBS_TEST_FA = {
    'content-security-policy': 'سیاست امنیت محتوا (CSP)',
    'strict-transport-security': 'اجبار HTTPS (HSTS)',
    'x-frame-options': 'جلوگیری از Clickjacking (X-Frame-Options)',
    'x-content-type-options': 'جلوگیری از MIME Sniffing',
    'referrer-policy': 'سیاست Referrer',
    'cross-origin-opener-policy': 'جداسازی پنجره (COOP)',
    'cross-origin-resource-policy': 'سیاست منابع بین‌مبدأ (CORP)',
    'redirections': 'تغییرمسیرهای امن',
    'cookies': 'امنیت کوکی‌ها (Secure/HttpOnly/SameSite)',
    'subresource-integrity': 'یکپارچگی منابع (SRI)',
    'http-to-https-redirect': 'تغییرمسیر HTTP به HTTPS',
    'contribute': 'سهمیه‌ی گزارش',
    'x-xss-protection': 'X-XSS-Protection',
    'cross-origin-resource-sharing-allow-origin': 'CORS'
  };

  /* ---------------- رندر ---------------- */
  const STATUS = { ok: '✅', bad: '❌', warn: '⚠️', info: 'ℹ️' };
  let REPORT = null;

  function card(r) {
    const cls = r.status === 'ok' ? 'ok' : r.status === 'bad' ? 'bad' : r.status === 'warn' ? 'warn' : '';
    return `<div class="check ${cls}">
      <div class="ic">${STATUS[r.status] || 'ℹ️'}</div>
      <div style="flex:1;min-width:0">
        <b>${esc(r.title)}</b>
        <span>${esc(r.desc)}</span>
        ${r.source ? `<em class="src">${esc(r.source)}</em>` : ''}
      </div>
    </div>`;
  }

  function steps(list) {
    return `<ul class="scan-steps">${list.map((s, i) =>
      `<li class="${s.state}"><span class="dot"></span><span>${esc(s.text)}</span></li>`).join('')}</ul>`;
  }

  /* ---------------- اسکن ---------------- */
  async function scan(raw) {
    const out = $('#scanResult'), btn = $('#scanBtn');
    const btnHTML = btn.innerHTML;
    const T0 = Date.now();
    btn.disabled = true;
    btn.innerHTML = `<span class="spin">⟳</span> ${esc(t('sp.scanning', 'در حال اسکن...'))}`;

    const parsed = parseTarget(raw);
    if (parsed.error) {
      const map = {
        empty: pick('آدرس سایت را وارد کن.', 'Enter a website address.'),
        format: pick('آدرس معتبر نیست. نمونه: example.com یا https://www.example.com', 'Invalid address. Example: example.com or https://www.example.com'),
        protocol: pick('فقط آدرس‌های http و https پشتیبانی می‌شوند.', 'Only http and https are supported.'),
        charset: pick('نام دامنه کاراکتر غیرمجاز دارد.', 'The domain contains invalid characters.'),
        private: pick('آدرس‌های داخلی، لوکال و شبکه‌ی خصوصی (مثل localhost یا 192.168.x) به‌دلیل امنیت اسکن نمی‌شوند.', 'Internal, loopback and private-network addresses (e.g. localhost or 192.168.x) are not scanned, for security.')
      };
      out.innerHTML = card({ status: 'bad', title: t('sp.invalid', 'آدرس نامعتبر است'), desc: map[parsed.error] });
      btn.disabled = false; btn.innerHTML = btnHTML; return;
    }

    const { url, host } = parsed;
    const apex = apexDomain(host);
    // از صفحه‌ی HTTPS مرورگر درخواست HTTP را بلاک می‌کند؛ پس نسخه‌ی امن را تست می‌کنیم
    // اطلاعات کاربری (user:pass@) از URL حذف می‌شود تا به سرور هدف نشت نکند
    let probe = url;
    try { probe = new URL(url.protocol + '//' + url.host + url.pathname + url.search); } catch (e) { probe = url; }
    if (probe.protocol === 'http:') {
      try { probe = new URL('https://' + probe.host + probe.pathname + probe.search); } catch (e) { /* همان probe */ }
    }
    const results = [];
    if (url.protocol === 'http:') {
      results.push({
        status: 'warn',
        title: pick('آدرس با http وارد شد', 'Address entered as http'),
        desc: pick('مرورگر درخواست HTTP از صفحه‌ی HTTPS را بلاک می‌کند؛ بررسی روی نسخه‌ی https انجام شد. اگر سایت HTTPS نداشته باشد، «اتصال برقرار نشد» طبیعی است.', 'Browsers block HTTP requests from an HTTPS page, so the https version is tested. If the site has no HTTPS, a failed connection is expected.'),
        source: 'Client'
      });
    }
    const sources = { dns: 'wait', obs: 'wait', http: 'wait', html: 'wait' };
    const stepDefs = [
      { key: 'dns', label: pick('جست‌وجوی DNS دامنه', 'Resolving DNS'), state: 'run' },
      { key: 'http', label: pick('اتصال واقعی به سرور', 'Reaching the server'), state: 'wait' },
      { key: 'html', label: pick('دریافت و تحلیل پاسخ', 'Fetching and analysing the response'), state: 'wait' },
      { key: 'obs', label: pick('بررسی هدرهای امنیتی (Mozilla)', 'Security header audit (Mozilla)'), state: 'wait' }
    ];
    const paint = () => { const box = $('#scanProgress'); if (box) box.innerHTML = steps(stepDefs); };
    out.innerHTML = `<div id="scanProgress" class="scan-progress"></div>`;
    paint();

    const stepState = (key, state) => { const s = stepDefs.find(x => x.key === key); if (s) { s.state = state; paint(); } };

    /* ---- ۱) DNS ---- */
    let dnsOK = false, ips = [], ipv6 = [], dnsRecords = null;
    try {
      const d = await doh(host, 'A');
      stepState('dns', 'done');
      if (d && d.Status === 3) {
        out.innerHTML = card({
          status: 'bad',
          title: pick('دامنه وجود ندارد (NXDOMAIN)', 'Domain does not exist (NXDOMAIN)'),
          desc: pick(`${host} در DNS پیدا نشد؛ آدرس را بررسی کن.`, `${host} was not found in DNS; check the address.`),
          source: 'DNS over HTTPS'
        });
        btn.disabled = false; btn.innerHTML = btnHTML;
        REPORT = { host, scannedAt: new Date().toISOString(), error: 'NXDOMAIN', results: [] };
        return;
      }
      if (d && d.Status !== 0) throw new Error('dns-status-' + d.Status); // SERVFAIL/REFUSED
      dnsOK = true;
      sources.dns = 'ok';
      dnsRecords = d;
      ips = answers(d, 'A');
      results.push({
        status: ips.length ? 'ok' : 'warn',
        title: pick('دامنه در DNS پیدا شد', 'Domain resolved'),
        desc: ips.length
          ? pick(`رکورد A: ${ips.join('، ')}`, `A record: ${ips.join(', ')}`)
          : pick('رکورد A برنگشت (شاید فقط IPv6 یا دامنه‌ی پارک‌شده باشد).', 'No A record returned (IPv6-only or parked domain).'),
        source: 'DNS over HTTPS'
      });
    } catch (e) {
      stepState('dns', 'fail');
      results.push({
        status: 'warn',
        title: pick('DNS در دسترس نبود', 'DNS lookup unavailable'),
        desc: pick('سرویس DNS-over-HTTPS از این شبکه پاسخ نداد؛ بقیه‌ی بررسی‌ها ادامه می‌یابد.', 'The DoH service did not respond from this network; other checks continue.'),
        source: 'DNS over HTTPS'
      });
    }

    /* ---- ۲) اتصال واقعی + هدرها ---- */
    stepState('http', 'run');
    let corsRes = null, htmlText = '', noCorsOk = false;
    try {
      const res = await fetchAny(probe.href, 12000, { mode: 'cors', redirect: 'follow' });
      corsRes = res;
      stepState('http', 'done');
      sources.http = 'ok';
      const ttfb = Date.now() - T0;
      results.push({
        status: res.ok ? 'ok' : 'warn',
        title: pick('اتصال واقعی برقرار شد', 'Real connection established'),
        desc: pick(
          `کد وضعیت ${res.status} — پاسخ در ${ttfb} میلی‌ثانیه (خواندن کامل پاسخ مجاز بود).`,
          `Status ${res.status} — responded in ${ttfb}ms (full response readable).`),
        source: 'HTTP'
      });
      try { htmlText = await readLimited(res, MAX_HTML); sources.html = 'ok'; } catch (e) {}
    } catch (e) {
      // بدون CORS: بررسی واقعی دسترسی با درخواست opaque
      try {
        await fetchAny(probe.href, 12000, { mode: 'no-cors', redirect: 'follow' });
        noCorsOk = true;
        stepState('http', 'done');
        sources.http = 'opaque';
        results.push({
          status: 'ok',
          title: pick('سرور پاسخ داد (بدون خواندن محتوا)', 'Server responded (content not readable)'),
          desc: pick('اتصال TCP/TLS و پاسخ HTTP برقرار شد؛ چون سایت CORS را باز نکرده، مرورگر اجازه‌ی خواندن هدرها و HTML را نمی‌دهد. برای بررسی هدرها از داده‌های Mozilla استفاده می‌کنیم.', 'TCP/TLS and HTTP succeeded, but the site does not allow CORS, so the browser hides headers and HTML. We rely on Mozilla data for headers.'),
          source: 'HTTP (no-cors)'
        });
      } catch (e2) {
        stepState('http', 'fail');
        sources.http = 'fail';
        results.push({
          status: 'bad',
          title: pick('اتصال برقرار نشد', 'Could not connect'),
          desc: pick('سرور پاسخ نداد یا سایت با همین آدرس بالا نمی‌آید (خطای شبکه/TLS/فیلتر).', 'The server did not answer — network, TLS or filtering issue.'),
          source: 'HTTP'
        });
      }
    }

    /* ---- ۲.۵) پروکسی اختیاری برای خواندن HTML ---- */
    let viaProxy = false;
    if (!htmlText && $('#useProxy') && $('#useProxy').checked) {
      try {
        const pr = await fetchAny('https://api.allorigins.win/raw?url=' + encodeURIComponent(probe.href), 20000, { mode: 'cors' });
        if (pr && pr.ok) {
          htmlText = await readLimited(pr, MAX_HTML);
          viaProxy = !!htmlText;
          sources.html = 'proxy';
          results.push({
            status: 'info',
            title: pick('HTML از پروکسی خوانده شد', 'HTML fetched through a proxy'),
            desc: pick('تحلیل HTML با یک پروکسی عمومی انجام شد؛ هدرهای HTTP همچنان در دسترس نیست.', 'HTML was analysed via a public proxy; HTTP headers remain unavailable.'),
            source: 'Proxy'
          });
        }
      } catch (e) {
        results.push({
          status: 'warn',
          title: pick('پروکسی پاسخ نداد', 'Proxy did not respond'),
          desc: pick('خواندن HTML از پروکسی ممکن نشد؛ بررسی‌های DNS و اتصال معتبرند.', 'Could not read HTML through the proxy; DNS and connection checks are still valid.'),
          source: 'Proxy'
        });
      }
    }

    /* ---- ۳) هدرهای واقعی HTTP (فقط وقتی خواندن مجاز است) ---- */
    function header(name) {
      if (!corsRes || !corsRes.headers) return null;
      try { return corsRes.headers.get(name); } catch (e) { return null; }
    }
    if (corsRes) {
      const H = (n) => header(n);
      const csp = H('content-security-policy');
      const hsts = H('strict-transport-security');
      const xfo = H('x-frame-options');
      const xcto = H('x-content-type-options');
      const ref = H('referrer-policy');
      const perm = H('permissions-policy');
      const coop = H('cross-origin-opener-policy');
      const server = H('server');
      const powered = H('x-powered-by');
      const leak = [server, powered].filter(Boolean).join(' · ');

      results.push({
        status: csp ? 'ok' : 'bad',
        title: pick('هدر Content-Security-Policy', 'Content-Security-Policy header'),
        desc: csp ? String(csp).slice(0, 160) : pick('ارسال نمی‌شود؛ خطر XSS بیشتر می‌شود.', 'Not sent; XSS risk is higher.'),
        source: 'HTTP headers'
      });
      results.push({
        status: hsts ? 'ok' : 'warn',
        title: pick('هدر HSTS (اجبار HTTPS)', 'Strict-Transport-Security'),
        desc: hsts ? String(hsts) : pick('ارسال نمی‌شود؛ اولین درخواست می‌تواند روی HTTP انجام شود.', 'Not sent; the first request may go over HTTP.'),
        source: 'HTTP headers'
      });
      results.push({
        status: (xfo || /frame-ancestors/i.test(csp || '')) ? 'ok' : 'bad',
        title: pick('محافظت در برابر Clickjacking', 'Clickjacking protection'),
        desc: xfo ? `X-Frame-Options: ${xfo}` : (/frame-ancestors/i.test(csp || '') ? 'CSP frame-ancestors' : pick('نه X-Frame-Options و نه frame-ancestors تنظیم نشده.', 'Neither X-Frame-Options nor frame-ancestors is set.')),
        source: 'HTTP headers'
      });
      results.push({
        status: xcto ? 'ok' : 'warn',
        title: 'X-Content-Type-Options',
        desc: xcto || pick('توصیه: nosniff', 'Recommended: nosniff'),
        source: 'HTTP headers'
      });
      results.push({
        status: ref ? 'ok' : 'warn',
        title: 'Referrer-Policy',
        desc: ref || pick('تنظیم نشده؛ اطلاعات آدرس به سایت‌های دیگر می‌رود.', 'Not set; URL data may leak to third parties.'),
        source: 'HTTP headers'
      });
      if (perm || coop) results.push({
        status: 'ok',
        title: pick('هدرهای تکمیلی', 'Additional headers'),
        desc: [perm && 'Permissions-Policy', coop && 'COOP'].filter(Boolean).join(' · '),
        source: 'HTTP headers'
      });
      if (leak) results.push({
        status: 'warn',
        title: pick('افشای اطلاعات سرور', 'Server information disclosure'),
        desc: leak,
        source: 'HTTP headers'
      });
    } else {
      results.push({
        status: 'info',
        title: pick('هدرهای HTTP قابل خواندن نبود', 'HTTP headers were not readable'),
        desc: pick('مرورگر به‌دلیل CORS اجازه‌ی خواندن هدرهای این دامنه را نمی‌دهد. این محدودیت مرورگر است، نه ضعف سایت. نتیجه‌ی Mozilla (پایین) جایگزین آن است.', 'CORS blocks reading this domain’s headers in the browser. The Mozilla result below covers it.'),
        source: 'Browser'
      });
    }

    /* ---- ۴) تحلیل HTML (وقتی متن پاسخ در دسترس است) ---- */
    if (htmlText) {
      const H = htmlText;
      const metaCsp = /<meta[^>]+http-equiv=["']?content-security-policy/i.test(H);
      results.push({
        status: metaCsp ? 'ok' : 'warn',
        title: pick('CSP در سطح متا', 'Meta-level CSP'),
        desc: metaCsp ? pick('متابگ CSP دیده شد.', 'A CSP meta tag was found.') : pick('متابگ CSP نیست (هدر HTTP مهم‌تر است).', 'No CSP meta tag (the HTTP header matters more).'),
        source: viaProxy ? 'HTML (proxy)' : 'HTML'
      });
      const mixed = (H.match(/(?:src|href)=["']http:\/\/[^"']+/gi) || []);
      results.push({
        status: mixed.length ? 'bad' : 'ok',
        title: pick('منابع ناامن (Mixed Content)', 'Insecure resources (mixed content)'),
        desc: mixed.length ? pick(`${mixed.length} منبع با http:// پیدا شد.`, `${mixed.length} resource(s) loaded over http://.`) : pick('منبع http:// پیدا نشد.', 'No http:// resources found.'),
        source: viaProxy ? 'HTML (proxy)' : 'HTML'
      });
      const blank = (H.match(/<a[^>]+target=["']_blank["'][^>]*>/gi) || []);
      const unsafeBlank = blank.filter(a => !/rel=["'][^"']*noopener/i.test(a));
      results.push({
        status: unsafeBlank.length ? 'warn' : 'ok',
        title: pick('لینک‌های target=_blank', 'target=_blank links'),
        desc: unsafeBlank.length ? pick(`${unsafeBlank.length} لینک بدون rel="noopener".`, `${unsafeBlank.length} link(s) without rel="noopener".`) : pick('همه‌ی لینک‌های پنجره‌ی جدید ایمن‌اند.', 'All new-window links are safe.'),
        source: viaProxy ? 'HTML (proxy)' : 'HTML'
      });
      const iframes = (H.match(/<iframe[^>]*>/gi) || []);
      const unsafeIframe = iframes.filter(f => !/sandbox=/i.test(f));
      if (iframes.length) results.push({
        status: unsafeIframe.length ? 'warn' : 'ok',
        title: pick('iframeها', 'Iframes'),
        desc: unsafeIframe.length ? pick(`${unsafeIframe.length} iframe بدون sandbox.`, `${unsafeIframe.length} iframe(s) without sandbox.`) : pick('همه‌ی iframeها sandbox دارند.', 'All iframes are sandboxed.'),
        source: viaProxy ? 'HTML (proxy)' : 'HTML'
      });
      const extScripts = (H.match(/<script[^>]+src=["']https?:\/\/[^"']+["']/gi) || []);
      const noSri = extScripts.filter(s => !/integrity=/i.test(s));
      if (extScripts.length) results.push({
        status: noSri.length ? 'warn' : 'ok',
        title: pick('اسکریپت‌های خارجی', 'Third-party scripts'),
        desc: noSri.length ? pick(`${noSri.length} از ${extScripts.length} اسکریپت بدون SRI.`, `${noSri.length} of ${extScripts.length} script(s) lack SRI.`) : pick('همه با integrity بارگذاری شده‌اند.', 'All loaded with integrity.'),
        source: viaProxy ? 'HTML (proxy)' : 'HTML'
      });
      const inlineHandlers = (H.match(/\son(?:click|load|error|mouseover)\s*=/gi) || []);
      results.push({
        status: inlineHandlers.length > 3 ? 'warn' : 'ok',
        title: pick('رویدادهای درون‌خطی (on*)', 'Inline event handlers'),
        desc: inlineHandlers.length ? pick(`${inlineHandlers.length} مورد on* پیدا شد؛ با CSP سخت‌گیرانه سازگار نیست.`, `${inlineHandlers.length} inline handler(s) found; incompatible with strict CSP.`) : pick('موردی پیدا نشد.', 'None found.'),
        source: viaProxy ? 'HTML (proxy)' : 'HTML'
      });
      const pwHttp = url.protocol === 'http:' && /type=["']password["']/i.test(H);
      if (pwHttp) results.push({
        status: 'bad',
        title: pick('فرم رمز روی HTTP', 'Password form over HTTP'),
        desc: pick('ورود با رمز روی اتصال ناامن انجام می‌شود.', 'Credentials are submitted over an insecure connection.'),
        source: viaProxy ? 'HTML (proxy)' : 'HTML'
      });
    }

    /* ---- ۵) ایمیل/دامنه از DNS (SPF و DMARC) ---- */
    if (dnsOK) {
      try {
        const txt = await doh(apex, 'TXT');
        const flat = answers(txt, 'TXT').join(' ');
        const hasSpf = /v=spf1/i.test(flat);
        results.push({
          status: hasSpf ? 'ok' : 'warn',
          title: pick('رکورد SPF', 'SPF record'),
          desc: hasSpf ? pick('رکورد SPF برای دامنه تنظیم شده است.', 'An SPF record is configured.') : pick('SPF پیدا نشد؛ امکان جعل ایمیل با دامنه‌ی شما بیشتر است.', 'No SPF record; email spoofing is easier.'),
          source: 'DNS'
        });
      } catch (e) {}
      try {
        const dmarc = await doh('_dmarc.' + apex, 'TXT');
        const flat = answers(dmarc, 'TXT').join(' ');
        const has = /v=DMARC1/i.test(flat);
        const policy = (flat.match(/p=(\w+)/i) || [])[1];
        results.push({
          status: has ? 'ok' : 'warn',
          title: pick('رکورد DMARC', 'DMARC record'),
          desc: has ? pick(`DMARC فعال است${policy ? ' (p=' + policy + ')' : ''}.`, `DMARC is active${policy ? ' (p=' + policy + ')' : ''}.`) : pick('DMARC تنظیم نشده است.', 'DMARC is not configured.'),
          source: 'DNS'
        });
      } catch (e) {}
    }

    /* ---- ۶) Mozilla Observatory ---- */
    stepState('obs', 'run');
    const obs = await observatory(host);
    let obsScore = null, obsGrade = null;
    if (obs) {
      stepState('obs', 'done');
      sources.obs = 'ok';
      obsScore = typeof obs.score === 'number' ? obs.score : null;
      obsGrade = obs.grade || null;
      results.push({
        status: (obs.score || 0) >= 80 ? 'ok' : (obs.score || 0) >= 50 ? 'warn' : 'bad',
        title: pick('نمره‌ی Mozilla HTTP Observatory', 'Mozilla HTTP Observatory grade'),
        desc: pick(`نمره: ${obsScore == null ? '—' : obsScore} از ۱۰۰ · رتبه: ${obsGrade || '—'} · تست‌ها: ${obs.tests_passed || 0} قبول / ${obs.tests_failed || 0} رد`,
          `Score: ${obsScore == null ? '—' : obsScore}/100 · Grade: ${obsGrade || '—'} · Tests: ${obs.tests_passed || 0} passed / ${obs.tests_failed || 0} failed`),
        source: 'Mozilla Observatory'
      });
      const tests = obs.tests || {};
      Object.keys(tests).slice(0, 12).forEach(k => {
        const item = tests[k];
        if (!item || typeof item !== 'object' || typeof item.pass !== 'boolean') return;
        const name = OBS_TEST_FA[k] || k;
        results.push({
          status: item.pass ? 'ok' : 'bad',
          title: name,
          desc: item.pass ? pick('قبول ✔', 'Passed ✔') : String(item.result || item.expectation || pick('رد شد', 'Failed')).slice(0, 180),
          source: 'Mozilla Observatory'
        });
      });
    } else {
      stepState('obs', 'fail');
      sources.obs = 'fail';
      results.push({
        status: 'warn',
        title: pick('بررسی هدرها با Mozilla انجام نشد', 'Mozilla header audit unavailable'),
        desc: pick('سرویس Observatory از این شبکه/مرورگر پاسخ نداد. برای بررسی هدرها، سایت باید CORS را باز کند یا از شبکه‌ی آزاد استفاده کن.', 'The Observatory service did not answer from this network. Header checks need CORS or an unrestricted network.'),
        source: 'Mozilla Observatory'
      });
    }

    /* ---- امتیاز ---- */
    const weights = { ok: 1, warn: 0.4, bad: 0 };
    const graded = results.filter(r => r.status !== 'info');
    let pct;
    if (obsScore != null) {
      pct = Math.round(obsScore);
    } else if (graded.length) {
      pct = Math.round(graded.reduce((a, r) => a + (weights[r.status] || 0), 0) / graded.length * 100);
    } else { pct = 0; }
    const verdict = pct >= 80 ? t('sp.verdict.good', 'عالی') : pct >= 55 ? t('sp.verdict.mid', 'قابل قبول') : t('sp.verdict.low', 'نیاز به بهبود');
    const srcLabel = { ok: pick('استفاده شد', 'used'), opaque: pick('پاسخ گرفت', 'responded'), proxy: pick('پروکسی', 'proxy'), fail: pick('ناموفق', 'failed'), wait: '—' };

    out.innerHTML = `<div class="score">
        <div class="ring" style="--p:${pct}%"><b>${pct}%</b></div>
        <div class="t">
          <b>${esc(t('sp.score', 'امتیاز امنیت'))}: ${esc(verdict)}${obsGrade ? ' · ' + esc(obsGrade) : ''}</b><br>
          <span>${esc(host)} · ${results.length} ${esc(pick('بررسی واقعی', 'real checks'))} · ${((Date.now() - T0) / 1000).toFixed(1)}s</span>
          <div class="src-row">
            <span class="src-chip">DNS: ${srcLabel[sources.dns] || '—'}</span>
            <span class="src-chip">HTTP: ${srcLabel[sources.http] || '—'}</span>
            <span class="src-chip">Mozilla: ${srcLabel[sources.obs] || '—'}</span>
            <span class="src-chip">HTML: ${srcLabel[sources.html] || '—'}</span>
          </div>
        </div>
      </div>
      <div class="scan-list">${results.map(card).join('')}</div>
      <div class="scan-actions">
        <button type="button" class="btn btn-ghost btn-sm" id="copyReport">📋 ${esc(pick('کپی گزارش', 'Copy report'))}</button>
        <button type="button" class="btn btn-ghost btn-sm" id="dlReport">⬇️ ${esc(pick('دانلود JSON', 'Download JSON'))}</button>
      </div>
      <p class="note">${esc(t('sp.disclaimer', ''))} ${esc(pick('همه‌ی داده‌ها از منابع واقعی (DNS، HTTP، Mozilla) گرفته شده و در مرورگر تو پردازش می‌شود.', 'All data comes from real sources (DNS, HTTP, Mozilla) and is processed in your browser.'))}</p>`;

    REPORT = {
      target: url.href, host, grade: obsGrade, score: pct,
      scannedAt: new Date().toISOString(),
      sources, results
    };
    window.SM = window.SM || {};
    window.SM.lastReport = REPORT;

    $('#copyReport').addEventListener('click', async () => {
      const text = `${host} — ${pct}% ${verdict}${obsGrade ? ' (' + obsGrade + ')' : ''}\n` +
        results.map(r => `${STATUS[r.status]} ${r.title} — ${r.desc}`).join('\n');
      try { await navigator.clipboard.writeText(text); toast(pick('گزارش کپی شد', 'Report copied')); }
      catch (e) { toast(pick('کپی ممکن نشد', 'Copy failed')); }
    });
    $('#dlReport').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(REPORT, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `saye-mah-scan-${host}-${Date.now()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    });

    // مکث کوتاه بعد از اسکن تا سرویس‌های خارجی (DoH/Mozilla) زیر بار اسپم نروند
    setTimeout(() => { btn.disabled = false; btn.innerHTML = btnHTML; }, 3000);
    toast('✅ ' + pct + '% · ' + verdict);
  }

  /* ---------------- رویدادها ---------------- */
  document.querySelectorAll('.scan-tabs button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.scan-tabs button').forEach(x => {
      const on = x === b;
      x.classList.toggle('active', on);
      x.setAttribute('aria-selected', String(on));
    });
    $('#tab-web').style.display = b.dataset.tab === 'web' ? 'block' : 'none';
    $('#tab-qr').style.display = b.dataset.tab === 'qr' ? 'block' : 'none';
    if (b.dataset.tab !== 'qr') stopQr();
  }));
  document.querySelectorAll('[data-fill]').forEach(b => b.addEventListener('click', () => {
    const inp = $('#target'); if (!inp) return;
    inp.value = b.dataset.fill;
    inp.focus();
  }));

  const form = $('#scanForm');
  if (form) form.addEventListener('submit', e => {
    e.preventDefault();
    const v = ($('#target').value || '').trim();
    try { localStorage.setItem('sm_last_target', v); } catch (err) {}
    scan(v);
  });
  const saved = (() => { try { return localStorage.getItem('sm_last_target') || ''; } catch (e) { return ''; } })();
  if (saved && $('#target') && !$('#target').value) $('#target').value = saved;

  /* ---------------- اسکنر QR ---------------- */
  let stream = null, raf = null, scanning = false;
  const video = $('#qrVideo'), canvas = $('#qrCanvas');
  const ctx = canvas ? canvas.getContext('2d', { willReadFrequently: true }) : null;

  async function startQr() {
    if (typeof window.jsQR !== 'function') { toast('⚠️ ' + t('sp.qrFail', 'کتابخانه بارگذاری نشد')); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('⚠️ ' + t('sp.camDenied', 'دوربین در دسترس نیست')); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    } catch (e) { toast('⚠️ ' + t('sp.camDenied', 'اجازه‌ی دوربین داده نشد')); return; }
    video.srcObject = stream;
    try { await video.play(); } catch (e) {}
    scanning = true;
    const s = $('#qrStart'), p = $('#qrStop');
    if (s) s.disabled = true; if (p) p.disabled = false;
    const loop = () => {
      if (!scanning) return;
      if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth) {
        canvas.width = video.videoWidth; canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (code && code.data) {
          const box = $('#qrResult');
          box.hidden = false;
          box.textContent = code.data;
          toast('✅ ' + t('sp.qrOk', 'کد خوانده شد'));
          stopQr(); return;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
  }
  function stopQr() {
    scanning = false;
    if (raf) cancelAnimationFrame(raf);
    if (stream) { stream.getTracks().forEach(x => x.stop()); stream = null; }
    const s = $('#qrStart'), p = $('#qrStop');
    if (s) s.disabled = false; if (p) p.disabled = true;
  }
  const qs = $('#qrStart'), qp = $('#qrStop');
  if (qs) qs.addEventListener('click', startQr);
  if (qp) qp.addEventListener('click', stopQr);
  window.addEventListener('beforeunload', stopQr);
})();
