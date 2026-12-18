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
    assert.match(s, /frame-ancestors 'none'/, 'frame-ancestors must be none');
    assert.match(s, /base-uri 'self'/, 'base-uri must be self');
  });
}

test('scanner CSP does not allow plain http: in connect-src', () => {
  const s = read('scanner/index.html');
  const m = s.match(/connect-src ([^;"]+)/);
  assert.ok(m, 'connect-src found');
  assert.ok(!m[1].includes('http:'), 'connect-src must not include http: (probe upgrades to https)');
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
