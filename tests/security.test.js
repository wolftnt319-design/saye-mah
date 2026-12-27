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
const PAGES = ['index.html', 'chat/index.html', 'scanner/index.html', 'mahban/index.html', '404.html', 'offline.html'];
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
  // هاست‌های مجاز: دستیار Gemini، آب‌وهوا، DNS اسکنر، مدل‌های رایگان و پاسخ سریع (همه در CSP اعلام شده‌اند)
  const ALLOWED = ['generativelanguage.googleapis.com', 'api.open-meteo.com', 'geocoding-api.open-meteo.com',
    'dns.google', 'cloudflare-dns.com', 'observatory.mozilla.org', 'www.w3.org',
    'text.pollinations.ai', 'image.pollinations.ai', 'api.duckduckgo.com'];
  // scanner/app.js عمداً مستثنی است: اسکنر برای کارش به هر آدرس https دلخواه وصل می‌شود
  // و CSP آن صفحه جداگانه و صریح است.
  for (const f of ['assets/app.js', 'assets/weather.js', 'assets/ai.js', 'assets/chat.js',
                   'assets/firewall.js', 'assets/browser.js', 'assets/security.js',
                   'mahban/app.js', 'sw.js']) {
    // آدرس‌های آگاهانه‌ی خروجی به مرورگر کاربر (گوگل/داک‌داک‌گو/بینگ) در این فایل هستند
    const s = read(f)
      .replace(/https?:\/\/www\.w3\.org[^"\s]*/g, '')
      .replace(/https?:\/\/(www\.)?(google|bing)\.com[^"'\s]*/g, '')
      .replace(/https?:\/\/duckduckgo\.com[^"'\s]*/g, '');
    const found = (s.match(/https?:\/\/[a-z0-9.-]+/gi) || []).map(u => u.replace(/^https?:\/\//i, '').toLowerCase());
    for (const host of found) {
      assert.ok(ALLOWED.some(a => host === a || host.endsWith('.' + a)), `${f}: unexpected remote URL https://${host}`);
    }
  }
});

// ---------- نسخه‌ی ۴٫۳: مرورگر، ماه‌بان، فایروال چندلایه ----------
test('mahban chat page is wired and self-contained', () => {
  const h = read('mahban/index.html');
  assert.match(h, /id="mbBody"/, 'chat body required');
  assert.match(h, /id="mbModels"/, 'model picker required');
  assert.match(h, /id="mbFile"/, 'file input required');
  assert.match(h, /id="mbInput"/, 'composer required');
  assert.match(h, /assets\/firewall\.js/, 'firewall must be loaded');
  assert.match(h, /app\.js/, 'mahban app must be loaded');
  assert.ok(!/assets\/app\.js/.test(h), 'mahban must not load the home app bundle');
  const s = read('mahban/app.js');
  assert.match(s, /text\.pollinations\.ai/, 'free model endpoint required');
  assert.match(s, /image\.pollinations\.ai/, 'image endpoint required');
  assert.match(s, /rateOk/, 'rate limiting must be used');
  assert.match(s, /fencePrompt/, 'prompt fencing must be used');
  assert.match(s, /cleanOutput/, 'output sanitising must be used');
  assert.ok(!/innerHTML\s*=\s*[^'"]/.test(s.replace(/\.innerHTML\s*=\s*''/g, '').replace(/\.innerHTML\s*=\s*"" /g, '')),
    'model data must never be assigned to innerHTML');
});

test('mahban CSP allows only the model and image hosts', () => {
  const h = read('mahban/index.html');
  const m = h.match(/Content-Security-Policy\" content=\"([^\"]+)\"/);
  assert.ok(m, 'mahban CSP meta found');
  const csp = m[1];
  assert.match(csp, /connect-src 'self' https:\/\/text\.pollinations\.ai/, 'text model host must be allowed');
  assert.match(csp, /img-src 'self' data: https:\/\/image\.pollinations\.ai/, 'image host must be allowed');
  assert.ok(!/unsafe-eval/.test(csp), 'no unsafe-eval');
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /frame-ancestors 'none'/);
});

test('firewall has all seven layers and an allow-list', () => {
  const s = read('assets/firewall.js');
  for (const l of ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7']) assert.ok(s.includes("'" + l + "'"), l + ' required');
  assert.match(s, /ALLOWED_HOSTS/, 'allow-list required');
  assert.match(s, /INJECTION_PATTERNS/, 'injection patterns required');
  assert.match(s, /LIMITS/, 'limits required');
  assert.match(s, /encryptJSON/, 'storage encryption required');
  assert.match(s, /readLogs/, 'audit log required');
  // هیچ دامنه‌ی دلخواهی نباید در سایت مورد اعتماد شود
  assert.ok(!/googleapis\.com\/v1beta\/models\/gpt/.test(s));
});

test('firewall blocks non-allow-listed hosts and detects injection', () => {
  const s = read('assets/firewall.js');
  assert.match(s, /ALLOWED_HOSTS\.some/, 'host check must use the allow-list');
  assert.match(s, /inspectUrl/, 'URL inspection required');
  assert.match(s, /sev: 'high'/, 'severity levels required');
});

test('browser section exists and uses the firewall + real engines', () => {
  const h = read('index.html');
  assert.match(h, /id="browser"/, 'browser section required');
  assert.match(h, /id="brQ"/, 'search input required');
  assert.match(h, /id="brUrl"/, 'url bar required');
  assert.match(h, /data-engine="google"/, 'google engine required');
  assert.match(h, /data-engine="ddg"/, 'duckduckgo engine required');
  assert.match(h, /data-engine="bing"/, 'bing engine required');
  const s = read('assets/browser.js');
  assert.match(s, /api\.duckduckgo\.com/, 'instant answer API required');
  assert.match(s, /assertUrl/, 'all requests must pass the firewall');
  assert.ok(!/innerHTML\s*=\s*[^'"]/.test(s.replace(/\.innerHTML\s*=\s*''/g, '')), 'no raw HTML injection');
  const csp = h.match(/Content-Security-Policy\" content=\"([^\"]+)\"/);
  assert.ok(csp && csp[1].includes('api.duckduckgo.com'), 'CSP must allow the instant-answer API');
});

test('security section exposes the firewall layers and a live log', () => {
  const h = read('index.html');
  assert.match(h, /id="security"/, 'security section required');
  assert.match(h, /id="fwInput"/, 'firewall test input required');
  assert.match(h, /id="fwLogBody"/, 'firewall log required');
  const s = read('assets/security.js');
  assert.match(s, /defend|scanInjection/, 'test must use the real scanner');
  assert.match(s, /readLogs/, 'log must be rendered');
});

test('new AI images exist, are used and precached', () => {
  for (const f of ['images/mahban-hero.jpg', 'images/browser-hero.jpg', 'images/security-hero.jpg']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), f + ' must exist');
  }
  const h = read('index.html');
  for (const f of ['mahban-hero', 'browser-hero', 'security-hero']) assert.match(h, new RegExp('images/' + f + '\\.jpg'));
  const sw = read('sw.js');
  for (const f of ['mahban-hero', 'browser-hero', 'security-hero']) assert.match(sw, new RegExp('images/' + f + '\\.jpg'));
  assert.match(sw, /mahban\/app\.js/, 'mahban app must be precached');
  assert.match(sw, /assets\/firewall\.js/, 'firewall must be precached');
});

test('mahban i18n keys exist in both languages', () => {
  const s = read('assets/i18n.js');
  for (const k of ['mb.title', 'mb.sub', 'mb.send', 'mb.ph', 'mb.models', 'mb.security', 'mb.fwTitle',
                   'br.title', 'br.go', 'fw.title', 'fw.testTitle']) {
    assert.ok(s.includes("'" + k + "'"), k + ' required');
  }
});

test('drawer close button is wired (regression)', () => {
  const h = read('index.html');
  const m = h.match(/<button class="nd-close"[^>]*>/);
  assert.ok(m, 'close button exists');
  assert.match(m[0], /data-nd-close/, 'close button must carry data-nd-close');
});

test('mahban keeps the site theme/mode and registers the service worker', () => {
  const s = read('mahban/app.js');
  assert.match(s, /sm_theme/);
  assert.match(s, /sm_mode/);
  const a = read('assets/app.js');
  assert.match(a, /\(chat\|scanner\|mahban\)/, 'service worker path must cover mahban');
  const sw = read('sw.js');
  assert.match(sw, /VERSION = 'sm-v4\.4\.0'/, 'service worker version must match the release');
});

test('package version matches the release', () => {
  const p = JSON.parse(read('package.json'));
  assert.equal(p.version, '4.4.0');
  assert.match(read('assets/i18n.js'), /۴٫۴|v4\.4/, 'footer version should reflect 4.4');
});

test('site metadata mentions mahban', () => {
  assert.match(read('manifest.webmanifest'), /mahban/);
  assert.match(read('sitemap.xml'), /mahban/);
});

// ============================================================
// نسخه‌ی ۴٫۴ — فیلم معرفی + سخت‌سازی امنیتی
// ============================================================
test('intro film asset and poster exist and stay light', () => {
  const mp4 = path.join(ROOT, 'assets/video/moonshadow.mp4');
  const poster = path.join(ROOT, 'assets/video/moonshadow-poster.jpg');
  assert.ok(fs.existsSync(mp4), 'the film must be part of the site');
  assert.ok(fs.existsSync(poster), 'the poster must exist');
  const size = fs.statSync(mp4).size;
  assert.ok(size > 200 * 1024, 'film looks empty');
  assert.ok(size < 8 * 1024 * 1024, 'film must stay under 8MB for slow networks');
  assert.ok(fs.readFileSync(mp4).subarray(4, 12).toString('latin1').includes('ftyp'),
    'film must be a valid mp4 (ftyp box)');
});

test('chat login page plays the film next to the sign-in form', () => {
  const h = read('chat/index.html');
  assert.match(h, /<video[^>]*data-film-video/);
  assert.match(h, /poster="\.\.\/assets\/video\/moonshadow-poster\.jpg"/);
  assert.match(h, /<source src="\.\.\/assets\/video\/moonshadow\.mp4" type="video\/mp4">/);
  assert.match(h, /\bmuted\b/);
  assert.match(h, /\bplaysinline\b/);
  assert.match(h, /\bloop\b/);
  assert.match(h, /assets\/film\.js/);
  assert.match(h, /class="auth-grid"/);
  assert.match(h, /data-film-track/);
  assert.match(h, /id="authForm"/);
  const media = h.match(/media-src ([^;"]+)/);
  assert.ok(media && media[1].includes("'self'"), 'media-src must allow the film from self');
  const f = read('assets/film.js');
  assert.ok(!/\.innerHTML\s*=/.test(f), 'film.js must not write HTML');
  assert.match(f, /prefers-reduced-motion/);
  assert.match(f, /IntersectionObserver/);
  assert.match(read('_headers'), /\/assets\/video\/\*/);
});

test('service worker never caches media or partial (206) responses', () => {
  const sw = read('sw.js');
  assert.match(sw, /req\.destination === 'video'/);
  assert.match(sw, /headers\.has\('range'\)/);
  assert.match(sw, /res\.status === 200/);
  assert.match(sw, /status === 200/, 'partial responses must not be cached');
});

test('translated HTML is sanitised before it reaches innerHTML', () => {
  const s = read('assets/i18n.js');
  assert.match(s, /function sanitizeHtml/);
  assert.match(s, /el\.innerHTML = sanitizeHtml\(v\)/);
  assert.match(s, /HTML_OK/);
  assert.match(s, /on\*/, 'sanitizer doc must mention stripping handlers');
});

test('v4.4: strict scripts and exact host allow-list', () => {
  assert.ok(!/script-src 'self' 'unsafe-inline'/.test(read('mahban/index.html')),
    'mahban must not allow inline scripts');
  assert.ok(!/script-src 'self' 'unsafe-inline'/.test(read('_headers')));
  assert.match(read('assets/firewall.js'), /ALLOWED_HOSTS\.some\(h => host === h\)/);
  assert.match(read('scanner/app.js'), /isPrivateHost/);
  assert.match(read('scanner/app.js'), /error: 'private'/);
});

test('remote API links are scheme-checked before becoming href', () => {
  const b = read('assets/browser.js');
  assert.match(b, /safeHttp\(x\.FirstURL\)/);
  const m = read('mahban/app.js');
  assert.match(m, /safeImageUrl/);
  assert.match(m, /safeHttpUrl/);
  assert.match(m, /safeDataImage/);
});

test('Gemini keys travel in a header, never in the URL', () => {
  for (const f of ['assets/ai.js', 'mahban/app.js']) {
    const s = read(f);
    assert.ok(!/generateContent\?key=/.test(s), `${f}: key must not be in the query string`);
    assert.match(s, /x-goog-api-key/, `${f}: key header required`);
  }
});

test('vault verifier uses PBKDF2 with a random salt', () => {
  const s = read('mahban/app.js');
  assert.match(s, /VERIFIER_ITER = 210000/);
  assert.match(s, /randB64\(16\)/);
  assert.ok(!/Math\.random\(\)\.toString\(36\)\.slice\(2\)/.test(s), 'Math.random is not a salt source');
  const fw = read('assets/firewall.js');
  assert.match(fw, /PBKDF2_ITER = 210000/);
  assert.match(fw, /v: ENC_VERSION/);
  assert.match(fw, /crypto\.getRandomValues\(new Uint8Array\(16\)\)/);
});

test('chat data read from localStorage is shape-checked', () => {
  const s = read('assets/chat.js');
  assert.match(s, /function getUsers\(\)/);
  assert.match(s, /function getMsgs\(\)/);
  assert.match(s, /Object\.create\(null\)/);
});

test('prompt fence markers cannot be spoofed', () => {
  const s = read('assets/firewall.js');
  assert.match(s, /fence-escape/, 'marker spoofing must be detected');
  assert.match(s, /\[SM_DATA_MARKER\]/, 'markers inside user data must be neutralised');
});

test('a locked vault is never overwritten or wiped', () => {
  const s = read('mahban/app.js');
  assert.match(s, /if \(locked\) return;/, 'save() must be a no-op while locked');
  assert.match(s, /vaultPresent/, 'vault presence must be tracked');
  assert.match(s, /mb\.vaultLocked/);
  assert.ok(!/store\.set\(SS_PASS/.test(s), 'the vault passphrase must stay in memory only');
});
