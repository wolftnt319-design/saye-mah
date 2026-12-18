/* ============================================================
   سایه‌ی ماه — اسکریپت‌های عمومی (نسخه ۲)
   بدون هیچ وابستگی خارجی · سازگار با شبکه‌ی ملی و اینترنت ضعیف
   ------------------------------------------------------------
   • پالت جست‌جوی سراسری + جست‌وجوی دوستان (Ctrl+K / «/»)
   • نوار پیشرفت اسکرول، هایلایت منوی فعال
   • منوی موبایل: بستن با کلیک بیرون / Esc
   • فرم تماس: پاک‌سازی newline (ضد header injection در mailto)
   ============================================================ */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const t = (k, f) => (window.SM && SM.i18n ? SM.i18n.t(k, f) : (f || k));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- تم (دو تم: ماه تاریک / بنفش کهکشانی) ---------- */
  const themeSel = $('#themeSel');
  const themeBtn = $('#themeBtn');
  const THEMES = ['dark', 'violet'];
  let theme = store.get('sm_theme', 'dark');
  if (THEMES.indexOf(theme) === -1) theme = 'dark';

  function applyTheme(v) {
    theme = THEMES.indexOf(v) === -1 ? 'dark' : v;
    if (theme === 'dark') document.body.removeAttribute('data-theme');
    else document.body.dataset.theme = theme;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#05070f' : '#0a0618');
    if (themeSel) themeSel.value = theme;
    if (themeBtn) themeBtn.textContent = theme === 'violet' ? '🌙' : '🔮';
    store.set('sm_theme', theme);
  }
  applyTheme(theme);
  if (themeSel) themeSel.addEventListener('change', () => applyTheme(themeSel.value));
  if (themeBtn) themeBtn.addEventListener('click', () => {
    applyTheme(theme === 'dark' ? 'violet' : 'dark');
  });

  /* ---------- زبان (هماهنگ با i18n.js) ---------- */
  const langBtn = $('#langBtn');
  if (langBtn) langBtn.addEventListener('click', () => {
    const next = (window.SM && SM.i18n && SM.i18n.lang === 'en') ? 'fa' : 'en';
    if (window.SM && SM.i18n) SM.i18n.apply(next);
  });

  /* ---------- نوبار ---------- */
  const navInner = $('#navInner'), navLinks = $('#navLinks'), burger = $('#burger');
  function closeMenu() {
    if (!navLinks) return;
    navLinks.classList.remove('open');
    if (burger) burger.setAttribute('aria-expanded', 'false');
  }
  if (burger && navLinks) {
    burger.setAttribute('aria-expanded', 'false');
    burger.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      burger.setAttribute('aria-expanded', String(open));
    });
    $$('a', navLinks).forEach(a => a.addEventListener('click', closeMenu));
    // بستن با کلیک بیرون از منو یا کلید Esc (بهبود موبایل)
    document.addEventListener('click', e => {
      if (!navLinks.classList.contains('open')) return;
      if (navLinks.contains(e.target) || burger.contains(e.target)) return;
      closeMenu();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && navLinks.classList.contains('open')) { closeMenu(); burger.focus(); }
    });
  }
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (navInner) navInner.classList.toggle('scrolled', y > 20);
  }, { passive: true });

  /* ---------- نوار پیشرفت اسکرول ---------- */
  try {
    const prog = document.createElement('div');
    prog.className = 'scroll-prog';
    prog.setAttribute('aria-hidden', 'true');
    document.body.appendChild(prog);
    const updateProg = () => {
      const d = document.documentElement;
      const max = d.scrollHeight - d.clientHeight;
      prog.style.width = (max > 0 ? Math.min(100, (d.scrollTop / max) * 100) : 0) + '%';
    };
    window.addEventListener('scroll', updateProg, { passive: true });
    window.addEventListener('resize', updateProg, { passive: true });
    updateProg();
  } catch (e) {}

  /* ---------- هایلایت منوی فعال ---------- */
  if ('IntersectionObserver' in window && navLinks) {
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      $$('a', navLinks).forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id));
    }), { rootMargin: '-40% 0px -55% 0px' });
    ['services', 'projects', 'scanner', 'skills', 'about', 'contact'].forEach(id => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }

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
    const tt = window.SM && SM.i18n ? SM.i18n.t : (k, f) => f || k;
    if (name.trim().length < 2 || msg.trim().length < 5) {
      toast(tt('ct.fill', 'لطفاً نام و پیام را کامل کن.'));
      return;
    }
    // newline در نام/موضوع = header injection در mailto → حذف می‌شود
    const safe = s => String(s).replace(/[\r\n]+/g, ' ').replace(/\u0000/g, '').slice(0, 300);
    const body = encodeURIComponent(`نام: ${safe(name)}\nایمیل: ${safe(email)}\nموضوع: ${safe(subject)}\n\n${safe(msg)}`);
    const mail = `mailto:wolftnt319@gmail.com?subject=${encodeURIComponent(safe(subject) + ' — ' + safe(name))}&body=${body}`;
    window.location.href = mail;
  });

  /* ---------- توست ---------- */
  window.toast = function (msg) {
    const el = $('#toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 3200);
  };

  /* ============================================================
     پالت جست‌جوی سراسری + جست‌وجوی دوستان (Ctrl+K)
     ============================================================ */
  const sec = () => (window.SM && SM.sec) || null;
  const norm = s => String(s || '').toLowerCase().replace(/^@/, '');
  let palBack = null, palInput = null, palList = null, palItems = [], palSel = 0, palLastFocus = null;

  function isTyping(el) {
    if (!el) return false;
    const tag = (el.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
  }
  const onChat = () => /\/chat\//.test(location.pathname);
  const onScanner = () => /\/scanner\//.test(location.pathname);
  const here = () => (onChat() || onScanner()) ? '../' : '';

  function navigate(to) {
    // رویداد عمومی برای تست/کارهای بعدی؛ بعد از آن ناوبری واقعی
    try { document.dispatchEvent(new CustomEvent('sm:navigate', { detail: { to } })); } catch (e) {}
    location.href = to;
  }
  function goSection(id) {
    closePal();
    if (onChat() || onScanner()) { navigate(here() + '#' + id); return; }
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    history.replaceState(null, '', '#' + id);
  }
  function goPage(path) {
    closePal();
    navigate((onChat() || onScanner() ? here() : '') + path);
  }
  function goUser(u) {
    closePal();
    const un = norm(u.username);
    if (onChat() && window.SM && SM.chat) { SM.chat.openDm(un); return; }
    navigate(here() + 'chat/' + (un ? '?dm=' + encodeURIComponent(un) : ''));
  }

  function baseItems() {
    const items = [
      { g: 'sections', ic: '🛠️', label: t('nav.services', 'خدمات'), sub: '#services', run: () => goSection('services') },
      { g: 'sections', ic: '🚀', label: t('nav.projects', 'پروژه‌ها'), sub: '#projects', run: () => goSection('projects') },
      { g: 'sections', ic: '🛡️', label: t('nav.scanner', 'اسکنر'), sub: '#scanner', run: () => goSection('scanner') },
      { g: 'sections', ic: '💡', label: t('nav.skills', 'مهارت‌ها'), sub: '#skills', run: () => goSection('skills') },
      { g: 'sections', ic: '🌙', label: t('nav.about', 'درباره'), sub: '#about', run: () => goSection('about') },
      { g: 'sections', ic: '📩', label: t('nav.contact', 'تماس'), sub: '#contact', run: () => goSection('contact') },
      { g: 'pages', ic: '💬', label: t('nav.chatCta', 'ورود به چت'), sub: '/chat/', run: () => goPage('chat/') },
      { g: 'pages', ic: '🔍', label: t('sp.title', 'اسکنر امنیتی'), sub: '/scanner/', run: () => goPage('scanner/') }
    ];
    if ($('#aiPanel') && window.SM && SM.ai) {
      items.push({ g: 'pages', ic: '🌙', label: t('ai.title', 'دستیار سایه‌ی ماه'), sub: 'AI', run: () => { closePal(); SM.ai.open(); } });
    }
    return items;
  }
  function memberItems() {
    try {
      const users = JSON.parse(localStorage.getItem('sm_users_v3') || '{}');
      return Object.values(users)
        .filter(u => u && typeof u === 'object' && u.name)
        .map(u => ({
          g: 'members', ic: '👤', label: String(u.name), sub: u.username ? '@' + String(u.username) : String(u.gmail || ''),
          run: () => goUser(u)
        }));
    } catch (e) { return []; }
  }
  function groupTitle(g) {
    return g === 'members' ? t('pal.members', 'دوستان و اعضا') : g === 'pages' ? t('pal.pages', 'صفحه‌ها') : t('pal.sections', 'بخش‌های سایت');
  }

  function ensurePalette() {
    if (palBack) return;
    palBack = document.createElement('div');
    palBack.className = 'palette-backdrop';
    palBack.id = 'paletteBack';
    palBack.hidden = true;
    palBack.innerHTML =
      '<div class="palette" role="dialog" aria-modal="true" aria-label="' + esc(t('pal.title', 'جست‌جوی سراسری')) + '">' +
        '<div class="palette-bar">' +
          '<span class="palette-ic" aria-hidden="true">🔍</span>' +
          '<input type="search" id="palInput" class="palette-input" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="' + esc(t('pal.title', 'جست‌جوی سراسری')) + '">' +
          '<kbd>Esc</kbd>' +
        '</div>' +
        '<div class="palette-list" id="palList" role="listbox"></div>' +
        '<div class="palette-foot"><span data-i18n="pal.hint">↑↓ حرکت · Enter باز کردن · Ctrl+K باز/بستن</span></div>' +
      '</div>';
    document.body.appendChild(palBack);
    palInput = $('#palInput', palBack);
    palList = $('#palList', palBack);
    palInput.placeholder = t('pal.ph', 'نام دوست، @نام‌کاربری یا بخشی از سایت...');
    palBack.addEventListener('click', e => { if (e.target === palBack) closePal(); });
    palInput.addEventListener('input', fillPal);
    palInput.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); movePal(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); movePal(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); const it = palItems[palSel]; if (it) it.run(); }
      else if (e.key === 'Escape') { e.preventDefault(); closePal(); }
    });
    palList.addEventListener('click', e => {
      const el = e.target.closest('[data-i]');
      if (!el) return;
      const it = palItems[+el.dataset.i];
      if (it) it.run();
    });
    document.addEventListener('sm:lang', () => {
      if (!palBack) return;
      const lbl = t('pal.title', 'جست‌جوی سراسری');
      palBack.setAttribute('aria-label', lbl);
      const inp = $('.palette', palBack);
      if (inp) inp.setAttribute('aria-label', lbl);
      if (palInput) palInput.setAttribute('aria-label', lbl);
      const foot = $('.palette-foot span', palBack);
      if (foot) foot.textContent = t('pal.hint', '↑↓ حرکت · Enter باز کردن · Ctrl+K باز/بستن');
      if (palBack.hidden || !palInput) return;
      palInput.placeholder = t('pal.ph', 'نام دوست، @نام‌کاربری یا بخشی از سایت...');
      fillPal();
    });
  }
  function fillPal() {
    if (!palList) return;
    const s = sec();
    const q = s ? s.cleanQuery(palInput.value) : norm(palInput.value).trim();
    const all = baseItems().concat(memberItems());
    palItems = all.filter(it => {
      if (!q) return true;
      const qq = q.replace(/^@/, '');
      return norm(it.label).includes(qq) || norm(it.sub).includes(qq) || norm(groupTitle(it.g)).includes(qq);
    }).slice(0, 30);
    palSel = 0;
    if (!palItems.length) {
      palList.innerHTML = '<p class="pal-empty">' + esc(t('pal.none', 'چیزی پیدا نشد. نام دوست را با @ یا بخشی از سایت را بنویس.')) + '</p>';
      return;
    }
    let html = '', lastG = null;
    palItems.forEach((it, i) => {
      if (it.g !== lastG) { html += '<div class="pal-group">' + esc(groupTitle(it.g)) + '</div>'; lastG = it.g; }
      html += '<button type="button" class="pal-item' + (i === 0 ? ' on' : '') + '" data-i="' + i + '" role="option">' +
        '<span class="pal-ic">' + esc(it.ic) + '</span>' +
        '<span class="pal-txt"><b>' + esc(it.label) + '</b><small>' + esc(it.sub) + '</small></span>' +
        '</button>';
    });
    palList.innerHTML = html;
  }
  function movePal(d) {
    if (!palItems.length) return;
    palSel = (palSel + d + palItems.length) % palItems.length;
    $$('.pal-item', palList).forEach((el, i) => el.classList.toggle('on', i === palSel));
    const on = $('.pal-item.on', palList);
    if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
  }
  function openPal() {
    ensurePalette();
    palLastFocus = document.activeElement;
    palBack.hidden = false;
    palBack.classList.add('open');
    palInput.value = '';
    fillPal();
    setTimeout(() => palInput.focus(), 30);
  }
  function closePal() {
    if (!palBack || palBack.hidden) return;
    palBack.classList.remove('open');
    palBack.hidden = true;
    if (palLastFocus && palLastFocus.focus) { try { palLastFocus.focus(); } catch (e) {} }
  }
  function togglePal() {
    if (!palBack || palBack.hidden) openPal();
    else closePal();
  }

  // دکمه‌ی جست‌جو در نوبار همه‌ی صفحات
  const navActions = $('.nav-actions');
  if (navActions && !$('#searchBtn')) {
    const b = document.createElement('button');
    b.className = 'icon-btn nav-search';
    b.id = 'searchBtn';
    b.type = 'button';
    b.setAttribute('aria-label', t('nav.search', 'جست‌جوی دوستان و سایت'));
    b.setAttribute('data-i18n-aria', 'nav.search');
    b.title = t('nav.search', 'جست‌جوی دوستان و سایت') + ' · Ctrl+K';
    b.textContent = '🔍';
    navActions.insertBefore(b, navActions.firstChild);
    b.addEventListener('click', openPal);
  }

  document.addEventListener('keydown', e => {
    const k = (e.key || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'k') { e.preventDefault(); togglePal(); return; }
    if (k === 'escape' && palBack && !palBack.hidden) { closePal(); return; }
    if (k === '/' && !isTyping(e.target) && (!palBack || palBack.hidden)) { e.preventDefault(); openPal(); }
  });

  /* ---------- Service Worker (کار در اینترنت ضعیف/قطع) ---------- */
  if ('serviceWorker' in navigator && navigator.serviceWorker && navigator.serviceWorker.register) {
    window.addEventListener('load', () => {
      const inSub = /\/chat\/|\/scanner\//.test(location.pathname);
      navigator.serviceWorker.register((inSub ? '../' : '') + 'sw.js').catch(() => {});
    });
  }
})();
