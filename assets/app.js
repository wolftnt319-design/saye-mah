/* ============================================================
   سایه‌ی ماه — اسکریپت‌های عمومی
   بدون هیچ وابستگی خارجی · سازگار با شبکه‌ی ملی و اینترنت ضعیف
   ============================================================ */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- تم (دو تم: ماه تاریک / بنفش کهکشانی) ---------- */
  // انتخابگر تم فقط داخل کشوی منو قرار دارد؛ نوار بالایی تمیز می‌ماند
  const THEMES = ['dark', 'violet'];
  let theme = store.get('sm_theme', 'dark');
  if (THEMES.indexOf(theme) === -1) theme = 'dark'; // تم حذف‌شده (روشن) به تاریک برمی‌گردد
  const themeSels = $$('#themeSel, #themeSelDrawer');
  function applyTheme(v) {
    theme = THEMES.indexOf(v) === -1 ? 'dark' : v;
    if (theme === 'dark') document.body.removeAttribute('data-theme');
    else document.body.dataset.theme = theme;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#05070f' : '#0a0618');
    themeSels.forEach(s => { if (s) s.value = theme; });
    store.set('sm_theme', theme);
  }
  applyTheme(theme);
  themeSels.forEach(s => { if (s) s.addEventListener('change', () => applyTheme(s.value)); });

  /* ---------- حالت ظاهری: شیشه‌ای / کپسولی (ترند امروز) ---------- */
  const MODES = ['glass', 'capsule'];
  let mode = store.get('sm_mode', 'glass');
  if (MODES.indexOf(mode) === -1) mode = 'glass';
  function applyMode(v) {
    mode = MODES.indexOf(v) === -1 ? 'glass' : v;
    if (mode === 'capsule') document.body.dataset.mode = 'capsule';
    else document.body.removeAttribute('data-mode');
    $$('.mode-btn').forEach(b => {
      const on = b.dataset.mode === mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    store.set('sm_mode', mode);
  }
  applyMode(mode);
  $$('.mode-btn').forEach(b => b.addEventListener('click', () => applyMode(b.dataset.mode)));

  /* ---------- زبان (هماهنگ با i18n.js) ---------- */
  // دکمه‌ی زبان هم در نوار بالایی هم در کشو هست؛ هر دو یک کار را می‌کنند
  const langBtns = $$('#langBtn, #langBtnDrawer');
  function toggleLang() {
    const next = (window.SM && SM.i18n && SM.i18n.lang === 'en') ? 'fa' : 'en';
    if (window.SM && SM.i18n) SM.i18n.apply(next);
  }
  langBtns.forEach(b => { if (b) b.addEventListener('click', toggleLang); });

  /* ---------- منوی کشویی (بخش‌ها / ابزارها / ظاهر) ---------- */
  const navInner = $('#navInner'), drawer = $('#navDrawer'), burger = $('#burger');
  const setDrawer = (open) => {
    if (!drawer) return;
    drawer.classList.toggle('open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('drawer-open', open);
    if (burger) {
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open
        ? (window.SM && SM.i18n && SM.i18n.t ? SM.i18n.t('nd.closeMenu', 'بستن منو') : 'بستن منو')
        : (window.SM && SM.i18n && SM.i18n.t ? SM.i18n.t('nd.openMenu', 'باز کردن منو') : 'باز کردن منو'));
    }
    if (open) {
      const first = drawer.querySelector('a, button, select');
      if (first) first.focus({ preventScroll: true });
      const onKey = (e) => { if (e.key === 'Escape') { setDrawer(false); burger && burger.focus(); } };
      drawer._key = onKey;
      document.addEventListener('keydown', onKey);
    } else if (drawer._key) {
      document.removeEventListener('keydown', drawer._key);
      drawer._key = null;
    }
  };
  if (burger && drawer) {
    burger.addEventListener('click', () => setDrawer(!drawer.classList.contains('open')));
    $$('[data-nd-close]').forEach(el => el.addEventListener('click', () => {
      setDrawer(false);
      burger.focus();
    }));
    // بستن با انتخاب یک لینک مسیریابی
    $$('a[href^="#"]', drawer).forEach(a => a.addEventListener('click', () => setDrawer(false)));
    // کلیک بیرون پنل (روی پس‌زمینه)
    document.addEventListener('pointerdown', (e) => {
      if (!drawer.classList.contains('open')) return;
      if (drawer.querySelector('.nd-panel').contains(e.target)) return;
      if (burger.contains(e.target)) return;
      setDrawer(false);
    });
  }
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (navInner) navInner.classList.toggle('scrolled', y > 20);
  }, { passive: true });

  /* ---------- افکت تایپ ---------- */
  const typed = $('#typed');
  const lines = [
    '$ whoami',
    'saye_mah_team — AI & security developers',
    '$ ./scan --target your-site.com',
    'https ✓  csp ✓  headers ✓',
    '$ moonlight --status: shining 🌙'
  ];
  if (typed && !reduce) {
    let li = 0, ci = 0, del = false;
    (function type() {
      const line = lines[li];
      typed.textContent = line.slice(0, ci);
      if (!del) { ci++; if (ci > line.length) { del = true; return setTimeout(type, 1500); } }
      else { ci--; if (ci === 0) { del = false; li = (li + 1) % lines.length; } }
      setTimeout(type, del ? 16 : 40);
    })();
  } else if (typed) { typed.textContent = lines[1]; }

  /* ---------- ورود نرم عناصر ---------- */
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
    }), { threshold: .12, rootMargin: '0px 0px -40px' });
    $$('.reveal').forEach(x => io.observe(x));

    const io2 = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      $$('.bar-fill', e.target).forEach(b => { b.style.width = (b.dataset.w || 0) + '%'; });
      $$('.count', e.target).forEach(c => {
        const to = +c.dataset.to || 0; let n = 0;
        const step = Math.max(1, Math.round(to / 40));
        const tm = setInterval(() => { n = Math.min(to, n + step); c.textContent = n; if (n >= to) clearInterval(tm); }, 26);
      });
      io2.unobserve(e.target);
    }), { threshold: .3 });
    $$('#skills .reveal').forEach(x => io2.observe(x));
  } else {
    $$('.reveal').forEach(x => x.classList.add('visible'));
    $$('.bar-fill').forEach(b => { b.style.width = (b.dataset.w || 0) + '%'; });
  }

  /* ---------- فرم تماس (mailto) ---------- */
  const form = $('#contactForm');
  if (form) form.addEventListener('submit', e => {
    e.preventDefault();
    const name = ($('#cname') || {}).value || '', email = ($('#cemail') || {}).value || '',
          subject = ($('#csubject') || {}).value || '', msg = ($('#cmessage') || {}).value || '';
    const t = window.SM && SM.i18n ? SM.i18n.t : (k, f) => f || k;
    if (name.trim().length < 2 || msg.trim().length < 5) {
      toast(t('ct.fill', 'لطفاً نام و پیام را کامل کن.'));
      return;
    }
    // اعتبارسنجی ایمیل قبل از ساخت mailto تا آدرس خراب/بیش‌ازحد طولانی ساخته نشود
    const em = email.trim();
    if (em && (em.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em))) {
      toast(t('ct.fill', 'لطفاً نام و پیام را کامل کن.'));
      return;
    }
    const body = encodeURIComponent(`نام: ${name.slice(0, 60)}\nایمیل: ${em.slice(0, 120)}\nموضوع: ${subject.slice(0, 80)}\n\n${msg.slice(0, 2000)}`);
    const mail = `mailto:wolftnt319@gmail.com?subject=${encodeURIComponent(subject.slice(0, 80) + ' — ' + name.slice(0, 60))}&body=${body}`;
    window.location.href = mail;
  });

  /* ---------- توست ---------- */
  window.toast = function (msg) {
    const el = $('#toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 3200);
  };

  /* ---------- Service Worker (کار در اینترنت ضعیف/قطع) ---------- */
  if ('serviceWorker' in navigator && navigator.serviceWorker && navigator.serviceWorker.register) {
    window.addEventListener('load', () => {
      const inSub = /\/(chat|scanner|mahban)\//.test(location.pathname);
      navigator.serviceWorker.register((inSub ? '../' : '') + 'sw.js').catch(() => {});
    });
  }
})();
