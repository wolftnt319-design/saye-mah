// تست‌های امنیتی و ساختاری سایه‌ی ماه — بدون هیچ وابستگی (node:test)
// اجرا: npm test  یا  node --test tests/
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '.git' || e.name === 'node_modules') continue;
      yield* walk(p);
    } else yield p;
  }
}

// ---------- CSP ----------
const PAGES = ['index.html', 'chat/index.html', 'scanner/index.html', '404.html', 'offline.html'];
for (const p of PAGES) {
  test(`CSP meta present in ${p}`, () => {
    const s = read(p);
    assert.match(s, /Content-Security-Policy/);
    assert.match(s, /object-src 'none'/, 'object-src must be none');
    assert.match(s, /base-uri 'self'/, 'base-uri must be self');
    assert.match(s, /frame-ancestors 'none'/, 'frame-ancestors must be none');
  });
}

test('scanner CSP does not allow plain http: in connect-src', () => {
  const s = read('scanner/index.html');
  const m = s.match(/connect-src ([^;"]+)/);
  assert.ok(m, 'connect-src found');
  assert.ok(!m[1].includes('http:'), 'connect-src must not include http: (probe upgrades to https)');
});

// ---------- بازی کاملاً حذف شد ----------
test('missile game is fully removed from the site', () => {
  for (const p of ['game', 'assets/game-launcher.js', 'images/game-promo.jpg']) {
    assert.ok(!fs.existsSync(path.join(ROOT, p)), `${p} must not exist`);
  }
  const all = ['index.html', 'assets/style.css', 'assets/i18n.js', 'assets/app.js', 'sw.js'];
  for (const f of all) {
    const s = read(f);
    assert.ok(!/game-promo|game-launcher|nav-game|game-overlay|btn-game|game-hero|game-open|\bgame\./.test(s),
      `${f}: game reference found`);
  }
});

test('capsule mode is implemented and glass mode kept', () => {
  const s = read('assets/style.css');
  assert.match(s, /body\[data-mode="capsule"\]/, 'capsule mode styles must exist');
  assert.match(s, /backdrop-filter:var\(--blur\)/, 'glass mode must be preserved');
});

test('chat icon uses the site logo on mobile (no ellipse)', () => {
  const s = read('assets/style.css');
  assert.match(s, /\.nav-main \.nav-chat\{[^}]*border-radius:50%/, 'mobile chat button must be a circle');
  assert.match(s, /\.nav-main \.nav-chat \.nav-chat-logo\{[^}]*display:block/, 'mobile chat button must show the logo');
  const h = read('index.html');
  assert.match(h, /nav-chat-logo/, 'chat button must contain the logo image');
});

// ---------- XSS / dangerous sinks ----------
test('no eval / document.write / Function constructor in app code', () => {
  for (const f of walk(ROOT)) {
    if (!f.endsWith('.js') || f.includes('vendor') || f.includes('tests')) continue;
    const s = fs.readFileSync(f, 'utf8');
    assert.ok(!/\beval\s*\(/.test(s), `${path.relative(ROOT, f)}: eval found`);
    assert.ok(!/document\.write/.test(s), `${path.relative(ROOT, f)}: document.write found`);
    assert.ok(!/new Function\s*\(/.test(s), `${path.relative(ROOT, f)}: Function constructor found`);
  }
});

test('chat renders user data only through esc()', () => {
  const s = read('assets/chat.js');
  // هر دو تابع رندر باید از esc استفاده کنند
  assert.ok(s.includes('esc(initials(u.name))'), 'renderUsers must escape names');
  assert.ok(s.includes('esc(m.name)') && s.includes('esc(text)'), 'renderMessages must escape name/text');
  assert.ok(s.includes('esc(u.gmail)'), 'renderUsers must escape gmail');
});

test('avatar color is validated before entering style (CSS injection guard)', () => {
  const s = read('assets/chat.js');
  assert.ok(s.includes('safeColor'), 'safeColor guard must exist');
  assert.ok(!/hsl\(\$\{u\.color\}/.test(s), 'raw u.color must not be interpolated into style');
});

test('all target=_blank links have rel=noopener', () => {
  for (const f of walk(ROOT)) {
    if (!f.endsWith('.html')) continue;
    const s = fs.readFileSync(f, 'utf8');
    for (const m of s.matchAll(/<a[^>]*target="_blank"[^>]*>/g)) {
      assert.ok(/rel="[^"]*noopener/.test(m[0]), `${path.relative(ROOT, f)}: target=_blank without noopener`);
    }
  }
});

// ---------- Chat auth / crypto ----------
test('chat session lives in sessionStorage, not localStorage', () => {
  const s = read('assets/chat.js');
  assert.ok(s.includes('sessionStorage.getItem(SS_SESSION)'), 'session must be read from sessionStorage');
  assert.ok(!/store\.get\(LS\.session/.test(s), 'session must not be read from localStorage');
  assert.ok(!/store\.set\(LS\.session/.test(s), 'session must not be written to localStorage');
});

test('session expiry is validated as a finite number', () => {
  const s = read('assets/chat.js');
  assert.ok(s.includes("typeof s.exp !== 'number'"), 'exp must be type-checked');
});

test('PBKDF2 uses 600k iterations (OWASP)', () => {
  const s = read('assets/chat.js');
  assert.ok(s.includes('PBKDF2_ITERS = 600000'), 'PBKDF2 iterations must be 600000');
});

test('login has client-side lockout after failed attempts', () => {
  const s = read('assets/chat.js');
  assert.ok(s.includes('MAX_FAILS') && s.includes('noteFail'), 'lockout logic must exist');
});

test('raw password is never persisted', () => {
  const s = read('assets/chat.js');
  assert.ok(!/localStorage\.setItem\([^,]+,\s*pw\b/.test(s), 'password must not be stored');
  assert.ok(!/JSON\.stringify\([^)]*\bpw\b[^)]*\)/.test(s), 'password must not be serialized');
});

// ---------- Service Worker ----------
test('SW only deletes its own (sm-) caches', () => {
  const s = read('sw.js');
  assert.ok(s.includes("const PREFIX = 'sm-'"), 'PREFIX must be defined');
  assert.ok(s.includes('k.startsWith(PREFIX)'), 'activate must filter by PREFIX');
  assert.ok(!/filter\(k => !k\.startsWith\(VERSION\)\)/.test(s), 'must not delete foreign caches');
});

test('SW only caches successful navigation responses', () => {
  const s = read('sw.js');
  assert.ok(s.includes('fresh.ok'), 'navigation cache must check res.ok');
});

// ---------- Scanner ----------
test('scanner caps HTML response size', () => {
  const s = read('scanner/app.js');
  assert.ok(s.includes('MAX_HTML') && s.includes('readLimited'), 'response size cap must exist');
});

test('scanner strips URL credentials before probing', () => {
  const s = read('scanner/app.js');
  assert.ok(s.includes('url.host') && s.includes('url.pathname'), 'probe must be rebuilt without userinfo');
});

// ---------- Secrets ----------
test('no hardcoded API keys / secrets in repo', () => {
  // الگوی کلید Gemini به‌صورت تکه‌تکه ساخته می‌شود تا خود این تست هم تطابق ندهد
  const re = new RegExp('AIza' + '[0-9A-Za-z_-]{20,}');
  for (const f of walk(ROOT)) {
    const rel = path.relative(ROOT, f);
    if (rel.startsWith('tests/') || rel.includes('vendor/') || rel === '.git') continue;
    if (!/\.(js|html|md|json|yml|txt)$/.test(rel)) continue;
    const s = fs.readFileSync(f, 'utf8');
    assert.ok(!re.test(s), `${rel}: looks like a hardcoded API key`);
  }
});

test('no external script/style sources (offline-first)', () => {
  for (const p of PAGES) {
    const s = read(p);
    for (const m of s.matchAll(/<(script|link)[^>]+(?:src|href)="(https?:)?\/\/[^"]+"/g)) {
      assert.fail(`${p}: external resource ${m[0].slice(0, 80)}`);
    }
  }
});

// ---------- نسخه ۴٫۲: منوی کشویی، آب‌وهوا، حذف بازی ----------
test('top nav shows only essentials; the rest lives in the drawer', () => {
  const h = read('index.html');
  assert.match(h, /id="navDrawer"/, 'drawer must exist');
  assert.match(h, /id="burger"/, 'burger must exist');
  assert.match(h, /aria-controls="navDrawer"/, 'burger must control the drawer');
  assert.match(h, /data-nd-close/, 'drawer must be closable');
  assert.ok(!/id="themeBtn"/.test(h), 'old theme button must be gone');
  assert.ok(!/class="nav-links[^"]*dropdown/.test(h), 'old dropdown list must be gone');
  // نوار بالایی نباید انتخابگر تم را داشته باشد (فقط کشو دارد)
  const nav = h.slice(h.indexOf('<nav'), h.indexOf('</nav>'));
  assert.ok(!/id="themeSel"/.test(nav), 'theme select belongs in the drawer, not the top bar');
});

test('drawer is styled, scrolls and is closed by default', () => {
  const c = read('assets/style.css');
  assert.match(c, /\.nav-drawer\.open \.nd-panel\{[^}]*transform:translateX\(0\)/, 'drawer panel must slide in');
  assert.match(c, /\.nav-drawer\{[^}]*visibility:hidden/, 'drawer must be hidden by default');
  assert.match(c, /\.nd-body\{[^}]*overflow-y:auto/, 'drawer body must scroll');
  assert.match(c, /body\.drawer-open\{[^}]*overflow:hidden/, 'body scroll must lock when open');
});

test('drawer wiring is present in app.js (no dead ids)', () => {
  const s = read('assets/app.js');
  assert.match(s, /navDrawer/, 'app.js must target the drawer');
  assert.match(s, /data-nd-close/, 'app.js must close the drawer');
  assert.match(s, /#langBtn, #langBtnDrawer/, 'app.js must sync both language buttons');
  assert.ok(!/\$\('#themeBtn'\)/.test(s), 'app.js must not query the removed theme button');
  assert.ok(!/navLinks/.test(s), 'app.js must not use the removed dropdown');
});

test('weather widget exists, is wired and uses a real API', () => {
  const h = read('index.html');
  assert.match(h, /id="weather"/, 'weather section required');
  for (const id of ['wxTemp', 'wxCity', 'wxIcon', 'wxCities', 'wxGeo']) {
    assert.ok(h.includes('id="' + id + '"'), `${id} required`);
  }
  assert.match(h, /assets\/weather\.js/, 'weather script must be loaded');
  const s = read('assets/weather.js');
  assert.match(s, /api\.open-meteo\.com/, 'must use Open-Meteo');
  assert.match(s, /AbortController|signal/, 'weather fetch must be cancellable (no hang)');
  assert.match(s, /localStorage/, 'weather must cache for offline use');
  assert.ok(!/innerHTML\s*=/.test(s.replace(/box\.innerHTML\s*=\s*''/g, '')), 'weather must not build HTML from network data');
  const csp = h.match(/Content-Security-Policy" content="([^"]+)"/);
  assert.ok(csp && csp[1].includes('api.open-meteo.com'), 'CSP must allow the weather API');
  assert.match(h, /geolocation=\(self\)/, 'Permissions-Policy must allow geolocation for the site');
});

test('weather i18n keys exist in both languages', () => {
  const s = read('assets/i18n.js');
  for (const k of ['wx.title', 'wx.sub', 'wx.humidity', 'wx.wind', 'wx.myloc', 'nd.sections', 'nd.tools', 'nd.look']) {
    assert.ok(s.includes("'" + k + "'"), `${k} required`);
    const m = s.match(new RegExp("'" + k.replace('.', '\\.') + "':\\s*\\[([^,]+),"));
    assert.ok(m, `${k} must be bilingual`);
  }
});

test('site images exist, are used and precached (no game image)', () => {
  for (const f of ['images/hero-aurora.jpg', 'images/about-team.jpg', 'images/chat-secure.jpg']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} must exist`);
  }
  const h = read('index.html');
  assert.match(h, /images\/hero-aurora\.jpg/);
  assert.match(h, /images\/about-team\.jpg/);
  assert.match(h, /images\/chat-secure\.jpg/);
  const sw = read('sw.js');
  assert.match(sw, /assets\/weather\.js/, 'weather script must be precached');
  assert.ok(!/game\//.test(sw), 'SW must not precache the removed game');
});

test('site has no leftover remote requests in its own code', () => {
  // هاست‌های مجاز: دستیار Gemini، آب‌وهوا، DNS اسکنر (همه در CSP اعلام شده‌اند)
  const ALLOWED = ['generativelanguage.googleapis.com', 'api.open-meteo.com', 'dns.google', 'cloudflare-dns.com', 'observatory.mozilla.org', 'www.w3.org'];
  // scanner/app.js عمداً مستثنی است: اسکنر برای کارش به هر آدرس https دلخواه وصل می‌شود
  // و CSP آن صفحه جداگانه و صریح است.
  for (const f of ['assets/app.js', 'assets/weather.js', 'assets/ai.js', 'assets/chat.js', 'sw.js']) {
    const s = read(f).replace(/https?:\/\/www\.w3\.org[^"\s]*/g, '');
    const found = (s.match(/https?:\/\/[a-z0-9.-]+/gi) || []).map(u => u.replace(/^https?:\/\//i, '').toLowerCase());
    for (const host of found) {
      assert.ok(ALLOWED.some(a => host === a || host.endsWith('.' + a)), `${f}: unexpected remote URL https://${host}`);
    }
  }
});
