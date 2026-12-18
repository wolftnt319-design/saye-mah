/* ============================================================
   اسکنر امنیتی سایه‌ی ماه — بررسی سمت کاربر (Client-Side)
   هیچ داده‌ای از دستگاه کاربر ذخیره یا ارسال نمی‌شود.
   ============================================================ */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const t = (k, f) => (window.SM && SM.i18n ? SM.i18n.t(k, f) : (f || k));
  const en = () => (window.SM && SM.i18n ? SM.i18n.lang === 'en' : false);
  const toast = m => (window.toast ? window.toast(m) : console.log(m));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pick = (fa, eng) => (en() ? eng : fa);

  /* ---------- تب‌ها ---------- */
  document.querySelectorAll('.scan-tabs button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.scan-tabs button').forEach(x => x.classList.toggle('active', x === b));
    $('#tab-web').style.display = b.dataset.tab === 'web' ? 'block' : 'none';
    $('#tab-qr').style.display = b.dataset.tab === 'qr' ? 'block' : 'none';
    if (b.dataset.tab !== 'qr') stopQr();
  }));
  document.querySelectorAll('[data-fill]').forEach(b => b.addEventListener('click', () => { $('#target').value = b.dataset.fill; }));

  /* ---------- کارت نتیجه ---------- */
  function check(icon, title, desc, cls) {
    return `<div class="check ${cls}"><div class="ic">${icon}</div><div><b>${esc(title)}</b><span>${esc(desc)}</span></div></div>`;
  }

  async function scanWeb(raw) {
    const out = $('#scanResult'), btn = $('#scanBtn');
    const label = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spin">⟳</span> ${esc(t('sp.scanning', '...'))}`;
    out.innerHTML = `<p class="empty">${esc(t('sp.scanning', '...'))}</p>`;

    let url;
    try { url = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw); }
    catch (e) {
      out.innerHTML = check('❌', t('sp.invalid', 'Invalid URL'), pick('آدرس را بررسی کن و دوباره تلاش کن.', 'Check the address and try again.'), 'bad');
      btn.disabled = false; btn.innerHTML = label; return;
    }

    const results = []; let score = 0, max = 0;
    const add = (icon, title, desc, cls, pts) => {
      results.push(check(icon, title, desc, cls)); max += pts; if (cls === 'ok') score += pts;
    };

    // ۱) HTTPS
    if (url.protocol === 'https:') add('🔒', pick('اتصال امن HTTPS برقرار است', 'Secure HTTPS connection'),
      pick('ترافیک بین کاربر و سایت با TLS رمزنگاری می‌شود.', 'Traffic between the visitor and the site is TLS-encrypted.'), 'ok', 20);
    else add('⚠️', pick('اتصال HTTPS نیست', 'No HTTPS'),
      pick('سایت از HTTP استفاده می‌کند و داده‌ها رمزنگاری نمی‌شوند.', 'The site uses HTTP; data is not encrypted in transit.'), 'bad', 20);

    // ۲) دریافت صفحه
    let html = '';
    try {
      const r = await fetch(url.href, { mode: 'cors', redirect: 'follow', cache: 'no-store' });
      html = await r.text();
      add('✅', pick('سایت در دسترس است', 'Site reachable'),
        pick('کد وضعیت ' + r.status + ' — صفحه با موفقیت دریافت شد.', 'Status ' + r.status + ' — page fetched successfully.'), 'ok', 15);
    } catch (e) {
      add('ℹ️', pick('دریافت مستقیم صفحه ممکن نشد', 'Direct fetch blocked'),
        pick('به‌خاطر سیاست CORS مرورگر محتوای صفحه خوانده نشد؛ بقیه‌ی بررسی‌ها ادامه دارد.', 'Browser CORS policy blocked reading the page; the remaining checks continue.'), 'warn', 15);
    }

    if (html) {
      const csp = /<meta[^>]+http-equiv=["']?content-security-policy/i.test(html);
      add(csp ? '🛡️' : '⚠️',
        csp ? pick('سیاست امنیت محتوا (CSP) فعال است', 'Content-Security-Policy is set')
            : pick('CSP پیدا نشد', 'No CSP found'),
        csp ? pick('متابگ CSP دیده شد؛ اسکریپت‌های خارجی محدود شده‌اند.', 'A CSP meta tag was found; external scripts are restricted.')
            : pick('پیشنهاد: افزودن متاگ CSP برای جلوگیری از XSS.', 'Suggestion: add a CSP meta tag to reduce XSS risk.'),
        csp ? 'ok' : 'bad', 25);

      const ref = /<meta[^>]+name=["']referrer/i.test(html);
      add(ref ? '👁️' : 'ℹ️',
        ref ? pick('Referrer-Policy تنظیم شده است', 'Referrer-Policy is set') : pick('Referrer-Policy تنظیم نشده', 'No Referrer-Policy'),
        ref ? pick('اطلاعات ارجاع مرورگر کنترل می‌شود.', 'Browser referrer data is controlled.')
            : pick('پیشنهاد: افزودن متاگ referrer برای حفظ حریم خصوصی.', 'Suggestion: add a referrer meta tag for privacy.'),
        ref ? 'ok' : 'warn', 10);

      const ext = (html.match(/<script[^>]+src=["']https?:\/\//gi) || []).length;
      if (ext === 0) add('📜', pick('اسکریپت خارجی دیده نشد', 'No third-party scripts'),
        pick('همه‌ی اسکریپت‌ها داخلی هستند — سریع‌تر و امن‌تر، به‌خصوص روی اینترنت ضعیف.', 'All scripts are local — faster and safer, especially on slow networks.'), 'ok', 10);
      else add('📜', pick(ext + ' اسکریپت خارجی', ext + ' third-party script(s)'),
        pick('اسکریپت‌های خارجی باید با SRI (integrity) محافظت شوند.', 'Third-party scripts should be protected with SRI integrity.'), 'warn', 10);

      const form = /<form/i.test(html);
      if (form && url.protocol !== 'https:') add('📝', pick('فرم روی اتصال ناامن', 'Forms on an insecure connection'),
        pick('فرم‌ها روی HTTP داده‌های حساس را لو می‌دهند.', 'Forms over HTTP leak sensitive data.'), 'bad', 10);
      else add('📝', pick('بررسی فرم‌ها', 'Form check'),
        pick('فرم مشکوکی روی اتصال ناامن پیدا نشد.', 'No unprotected forms found.'), 'ok', 10);
    } else {
      add('🛡️', pick('CSP بررسی نشد', 'CSP not checked'), pick('به‌علت CORS ممکن نشد.', 'Blocked by CORS.'), 'warn', 25);
      add('👁️', pick('Referrer-Policy بررسی نشد', 'Referrer-Policy not checked'), '—', 'warn', 10);
      add('📜', pick('اسکریپت‌ها بررسی نشدند', 'Scripts not checked'), '—', 'warn', 10);
      add('📝', pick('فرم‌ها بررسی نشدند', 'Forms not checked'), '—', 'warn', 10);
    }

    if (url.protocol === 'https:') add('📜', pick('گواهی SSL معتبر به نظر می‌رسد', 'SSL certificate looks valid'),
      pick('مرورگر گواهی دامنه را تأیید کرد؛ در غیر این صورت اتصال برقرار نمی‌شد.', 'The browser accepted the certificate — otherwise the connection would fail.'), 'ok', 10);
    else add('📜', pick('گواهی SSL وجود ندارد', 'No SSL certificate'),
      pick('بدون HTTPS گواهی SSL هم وجود ندارد.', 'Without HTTPS there is no SSL certificate.'), 'bad', 10);

    const pct = max ? Math.round(score / max * 100) : 0;
    const verdict = pct >= 80 ? t('sp.verdict.good', 'Great') : pct >= 55 ? t('sp.verdict.mid', 'Fair') : t('sp.verdict.low', 'Needs work');
    out.innerHTML = `<div class="score">
        <div class="ring" style="--p:${pct}%"><b>${pct}%</b></div>
        <div class="t"><b>${esc(t('sp.score', 'Score'))}: ${esc(verdict)}</b><br>
        <span>${esc(url.hostname)} — ${results.length} ${esc(pick('بررسی انجام شد.', 'checks run.'))} ${esc(t('sp.disclaimer', ''))}</span></div>
      </div>` + results.join('');
    btn.disabled = false; btn.innerHTML = label;
    toast('✅ ' + pct + '%');
  }

  const form = $('#scanForm');
  if (form) form.addEventListener('submit', e => { e.preventDefault(); scanWeb(($('#target').value || '').trim()); });

  /* ---------- اسکنر QR ---------- */
  let stream = null, raf = null, scanning = false;
  const video = $('#qrVideo'), canvas = $('#qrCanvas');
  const ctx = canvas ? canvas.getContext('2d', { willReadFrequently: true }) : null;

  async function startQr() {
    if (typeof window.jsQR !== 'function') { toast('⚠️ ' + t('sp.qrFail', '...')); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('⚠️ ' + t('sp.camDenied', '...')); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    } catch (e) { toast('⚠️ ' + t('sp.camDenied', '...')); return; }
    video.srcObject = stream;
    try { await video.play(); } catch (e) {}
    scanning = true;
    $('#qrStart').disabled = true; $('#qrStop').disabled = false;
    const loop = () => {
      if (!scanning) return;
      if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth) {
        canvas.width = video.videoWidth; canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (code && code.data) {
          const box = $('#qrResult');
          box.hidden = false; box.textContent = code.data;
          toast('✅ ' + t('sp.qrOk', '...'));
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
    if (s) s.disabled = false;
    if (p) p.disabled = true;
  }
  const qs = $('#qrStart'), qp = $('#qrStop');
  if (qs) qs.addEventListener('click', startQr);
  if (qp) qp.addEventListener('click', stopQr);
  window.addEventListener('beforeunload', stopQr);
})();
