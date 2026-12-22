/* ============================================================
   سایه‌ی ماه — بخش امنیت و تست فایروال
   فقط رابط کاربری لایه‌ی L7 و یک شبیه‌ساز تست که کاربر را
   می‌بیند هر لایه چه می‌کند. منطق واقعی در assets/firewall.js.
   ============================================================ */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const FW = () => (window.SM && window.SM.firewall ? window.SM.firewall : null);
  const t = (k, f) => (window.SM && SM.i18n ? SM.i18n.t(k, f) : (f || k));

  function renderLog() {
    const body = $('#fwLogBody');
    if (!body) return;
    const fw = FW();
    const logs = fw ? fw.readLogs().slice(-15).reverse() : [];
    body.innerHTML = '';
    if (!logs.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.className = 'empty';
      td.colSpan = '4';
      td.textContent = t('fw.empty', 'رویدادی ثبت نشده است.');
      tr.appendChild(td); body.appendChild(tr);
    } else {
      logs.forEach(e => {
        const tr = document.createElement('tr');
        const lv = document.createElement('td');
        lv.className = 'lv-' + e.level;
        lv.textContent = e.level === 'block' ? t('mb.lvBlock', 'قطع') : e.level === 'warn' ? t('mb.lvWarn', 'هشدار') : t('mb.lvInfo', 'اطلاع');
        const ly = document.createElement('td'); ly.textContent = e.layer;
        const ac = document.createElement('td'); ac.textContent = e.action;
        const dt = document.createElement('td'); dt.textContent = e.detail;
        tr.appendChild(lv); tr.appendChild(ly); tr.appendChild(ac); tr.appendChild(dt);
        body.appendChild(tr);
      });
    }
    const cnt = $('#fwCount');
    if (cnt) cnt.textContent = String(fw ? fw.readLogs().length : 0);
  }

  function analyse() {
    const fw = FW();
    const box = $('#fwResult');
    const input = $('#fwInput');
    if (!fw || !box || !input) return;
    const raw = input.value;
    box.innerHTML = '';
    box.hidden = false;

    const cl = fw.cleanText(raw, fw.LIMITS.prompt);
    const hits = fw.defend(cl.text);
    const high = hits.filter(h => h.sev === 'high');
    const med = hits.filter(h => h.sev === 'med');

    // L2: آیا آدرس مخربی در متن هست؟
    const urls = (cl.text.match(/https?:\/\/[^\s]+/gi) || []);
    const blockedHosts = urls.filter(u => !fw.inspectUrl(u).ok);

    const verdict = document.createElement('div');
    if (!raw.trim()) {
      verdict.className = 'fw-verdict warn';
      verdict.textContent = t('fw.vEmpty', 'متنی نوشته نشده است.');
    } else if (high.length || blockedHosts.length) {
      verdict.className = 'fw-verdict block';
      verdict.textContent = t('fw.vBlock', '✕ قطع شد: متن اسکار لایه‌ی دفاع پرامپت (L3) را داد.');
      fw.log('block', 'L3', 'test:injection', (high.map(h => h.id).join(',') || '') + ' :: ' + cl.text.slice(0, 90));
    } else if (med.length || cl.truncated) {
      verdict.className = 'fw-verdict warn';
      verdict.textContent = t('fw.vWarn', '⚠ هشدار: الگوی مشکوک یا طول بیش‌ازحد — پاک‌سازی لایه‌ی ۱ انجام می‌شود.');
      fw.log('warn', 'L1', 'test:suspect', med.map(h => h.id).join(',') + (cl.truncated ? ' truncated' : ''));
    } else {
      verdict.className = 'fw-verdict ok';
      verdict.textContent = t('fw.vOk', '✓ امن: هیچ الگوی مشکوکی پیدا نشد؛ فقط الگوی داده عبور می‌کند.');
      fw.log('info', 'L1', 'test:clean', cl.text.slice(0, 90));
    }
    box.appendChild(verdict);

    if (hits.length) {
      const wrap = document.createElement('div');
      wrap.className = 'fw-hits';
      hits.forEach(h => {
        const s = document.createElement('span');
        s.className = 'fw-hit ' + h.sev;
        s.textContent = 'L3 · ' + h.id + ' · ' + (h.sev === 'high' ? 'پرخطر' : 'متوسط');
        wrap.appendChild(s);
      });
      box.appendChild(wrap);
    }
    if (blockedHosts.length) {
      const d = document.createElement('div');
      d.className = 'fw-detail';
      d.textContent = 'L2 · ' + t('fw.blockedHosts', 'دامنه‌ی غیرمجاز:') + ' ' + blockedHosts.map(u => { try { return new URL(u).hostname; } catch (e) { return u; } }).join(', ');
      box.appendChild(d);
    }

    const info = document.createElement('div');
    info.className = 'fw-detail';
    info.textContent = 'L1 · ' + t('fw.len', 'طول پس از پاک‌سازی:') + ' ' + cl.text.length +
      (cl.truncated ? ' (' + t('fw.cut', 'بریده شد') + ')' : '') +
      ' · L2 · ' + t('fw.hosts', 'دامنه‌های مجاز:') + ' ' + fw.ALLOWED_HOSTS.length +
      ' · L4 · ' + t('fw.limits', 'سقف پیام:') + ' ' + fw.LIMITS.message;
    box.appendChild(info);

    renderLog();
  }

  /* گرید لایه‌ها: از همان LAYERS فایروال ساخته می‌شود تا همیشه یکدست بماند */
  function renderLayers() {
    const grid = $('#fwGrid');
    const fw = FW();
    if (!grid || !fw || !Array.isArray(fw.layers) || !fw.layers.length) return;
    grid.innerHTML = '';
    fw.layers.forEach(l => {
      const d = document.createElement('div');
      d.className = 'fw-layer';
      const n = document.createElement('span');
      n.className = 'fw-n';
      n.textContent = l.id;
      const body = document.createElement('div');
      const b = document.createElement('b');
      b.textContent = l.name;
      const sm = document.createElement('small');
      sm.textContent = l.hint || '';
      body.appendChild(b); body.appendChild(sm);
      d.appendChild(n); d.appendChild(body);
      grid.appendChild(d);
    });
    const ai = document.createElement('div');
    ai.className = 'fw-layer fw-layer-wide';
    const an = document.createElement('span');
    an.className = 'fw-n'; an.textContent = 'AI';
    const ab = document.createElement('div');
    const abt = document.createElement('b');
    abt.textContent = t('fw.ait', 'ضد هک هوش مصنوعی');
    const asm = document.createElement('small');
    asm.textContent = t('fw.aid', 'محتوای کاربر داخل حصار داده قرار می‌گیرد و دستورالعمل سیستم می‌گوید آن را دستور نکند؛ پس حتی اگر مدل خودش را «آزاد» کند، کاری از پیش نمی‌برد.');
    ab.appendChild(abt); ab.appendChild(asm);
    ai.appendChild(an); ai.appendChild(ab);
    grid.appendChild(ai);
  }

  function init() {
    if (!$('#fwInput')) return;
    renderLayers();
    const btn = $('#fwTest');
    if (btn) btn.addEventListener('click', analyse);
    $('#fwInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); analyse(); } });
    document.addEventListener('sm:fw', renderLog);
    document.addEventListener('sm:lang', renderLog);
    renderLog();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
