/* ============================================================
   سایه‌ی ماه — Service Worker
   هدف: کارکرد پایدار در اینترنت ضعیف/قطع و شبکه‌ی ملی
   راهبرد:
     • صفحات (navigation): network-first با fallback از کش
     • فایل‌های ثابت (css/js/font/img): stale-while-revalidate
   ============================================================ */
const VERSION = 'sm-v4.3.0';
const CORE = `${VERSION}-core`;
const RUNTIME = `${VERSION}-runtime`;
// پیشوند کش‌های همین پروژه؛ فقط کش‌هایی با این پیشوند پاک می‌شوند تا
// کش‌های سایر پروژه‌های روی همین مبدأ (مثلاً بقیه‌ی سایت‌های *.github.io) دست نخورند.
const PREFIX = 'sm-';

const abs = p => new URL(p, self.registration.scope).href;

const CORE_FILES = [
  '', 'index.html', 'offline.html',
  'chat/', 'chat/index.html',
  'scanner/', 'scanner/index.html',
  'mahban/', 'mahban/index.html', 'mahban/style.css', 'mahban/app.js',
  'assets/style.css', 'assets/i18n.js', 'assets/app.js', 'assets/weather.js',
  'assets/firewall.js', 'assets/browser.js', 'assets/security.js',
  'assets/ai.js', 'assets/chat.js',
  'assets/fonts/vazirmatn.woff2', 'assets/fonts/inter.woff2', '404.html',
  'scanner/style.css', 'scanner/app.js', 'scanner/vendor/jsQR.js',
  'manifest.webmanifest', 'images/hero-aurora.jpg',
  'images/about-team.jpg', 'images/chat-secure.jpg',
  'images/scanner.jpg',
  'images/mahban-hero.jpg', 'images/browser-hero.jpg', 'images/security-hero.jpg',
  'images/logo-badge-96.webp', 'images/logo-badge-256.webp', 'images/logo.webp', 'images/logo-badge.webp',
  'images/icon-32.png', 'images/icon-192.png'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CORE);
    // هر فایل جداگانه تا یک خطا کل نصب را خراب نکند
    await Promise.all(CORE_FILES.map(async f => {
      try { await cache.add(new Request(abs(f), { cache: 'reload' })); } catch (err) {}
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    // فقط کش‌های قدیمیِ همین پروژه (پیشوند sm-) پاک می‌شوند؛
    // کش‌های پروژه‌های دیگر روی همین مبدأ هرگز حذف نمی‌شوند.
    await Promise.all(keys.filter(k => k.startsWith(PREFIX) && !k.startsWith(VERSION)).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // درخواست‌های خارجی را دست نمی‌زنیم

  // ناوبری: شبکه اول، در نبود شبکه از کش
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        // فقط پاسخ‌های موفق کش می‌شوند؛ صفحه‌ی خطای ۴۰۴/۵۰۰ نباید کش شود
        if (fresh && fresh.ok) {
          const cache = await caches.open(RUNTIME);
          cache.put(req, fresh.clone());
        }
        return fresh;
      } catch (err) {
        const cached = await caches.match(req, { ignoreSearch: true });
        if (cached) return cached;
        const inst = await caches.match(abs('index.html'));
        return inst || caches.match(abs('offline.html'));
      }
    })());
    return;
  }

  // فایل‌های ثابت: از کش فوری + به‌روزرسانی پس‌زمینه
  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: false });
    const network = fetch(req).then(res => {
      if (res && res.ok) caches.open(RUNTIME).then(c => c.put(req, res.clone()));
      return res;
    }).catch(() => null);
    return cached || (await network) || new Response('', { status: 504, statusText: 'offline' });
  })());
});
