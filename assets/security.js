/* ============================================================
   سایه‌ی ماه — security.js (لایه‌ی دفاعی مشترک همه‌ی صفحات)
   ------------------------------------------------------------
   ۱) Trusted Types: سیاست «default» با پاک‌ساز HTML (ضد XSS)
      — هر innerHTML/insertAdjacentHTML از فیلتر رد می‌شود؛
        تگ‌های خطرناک، رویدادهای on* و javascript: خنثی می‌شوند.
   ۲) کمک‌تابع‌های امنیتی مشترک (SM.sec):
      — مقایسه‌ی زمان‌ثابت (ضد timing attack)
      — پاک‌سازی ورودی (کنترلی، bidi، طول)
      — محدودکننده‌ی نرخ (rate limiter)
      — تشخیص prompt injection (ضد هک هوش مصنوعی)
   بدون هیچ وابستگی خارجی · اولین اسکریپت هر صفحه.
   ============================================================ */
(function () {
  'use strict';

  /* ================= ۱) پاک‌ساز HTML برای Trusted Types ================= */
  // تگ‌های مجاز در خروجی‌های داخلی سایت (بقیه به متن تبدیل می‌شوند)
  var ALLOWED = ('a abbr address b big blockquote br button caption center cite code col colgroup ' +
    'dd del div dl dt em figcaption figure font h1 h2 h3 h4 h5 h6 hr i img ins kbd li main mark ' +
    'nav p pre q s small span strike strong sub summary sup table tbody td tfoot th thead time tr ' +
    'tt u ul var wbr label input select option textarea picture source video audio canvas details ' +
    'dialog figure').split(/\s+/);
  // iframe / object / embed / script / style / svg / math عمداً غایب‌اند → همیشه متن می‌شوند
  var OK = Object.create(null);
  ALLOWED.forEach(function (t) { OK[t] = 1; });

  function hardenHTML(s) {
    s = String(s == null ? '' : s);
    if (!s) return s;
    // ۱. تگ‌های غیرمجاز ← متن بی‌خطر (&lt;...) تا هیچ‌وقت اجرا نشوند
    s = s.replace(/<\s*\/?\s*([a-zA-Z][\w:-]*)/g, function (m, tag) {
      return OK[tag.toLowerCase()] ? m : '&lt;' + m.slice(1);
    });
    // ۲. داخل تگ‌های باقی‌مانده: اول URLهای خطرناک، بعد رویدادهای on*
    s = s.replace(/<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g, function (m, tag, attrs) {
      attrs = attrs.replace(/\s(?:href|src|action|formaction|poster|xlink:href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
        function (mm, dq, sq, uq) {
          const val = String(dq !== undefined ? dq : sq !== undefined ? sq : (uq || ''));
          if (/^\s*(?:javascript|vbscript|data:text\/html)/i.test(val)) return ' data-blocked="1"';
          return mm;
        });
      attrs = attrs.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
      return '<' + tag + attrs + '>';
    });
    return s;
  }

  if (window.trustedTypes && typeof window.trustedTypes.createPolicy === 'function') {
    try {
      window.trustedTypes.createPolicy('default', {
        createHTML: hardenHTML,
        createScript: function () { return ''; },        // eval/Function مسدود
        createScriptURL: function (u) { return String(u == null ? '' : u); }
      });
    } catch (e) { /* سیاست از قبل ساخته شده — بی‌خطر */ }
  }

  /* ================= ۲) کمک‌تابع‌های امنیتی ================= */

  // مقایسه‌ی زمان‌ثابت رشته‌ها (ضد حمله‌ی زمانی روی هش رمز)
  function slowEqual(a, b) {
    a = String(a == null ? '' : a);
    b = String(b == null ? '' : b);
    var len = Math.max(a.length, b.length);
    var diff = a.length ^ b.length;
    for (var i = 0; i < len; i++) {
      diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
    }
    return diff === 0;
  }

  // حذف کاراکترهای کنترلی، Zero-width و bidi (ضد جعل/قراءت فریبنده)
  function stripBad(str, max) {
    max = max || 2000;
    return String(str == null ? '' : str)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
      .slice(0, max);
  }

  // پاک‌سازی نام نمایشی: فقط حروف/اعداد/فاصله/نقطه‌چین، حداکثر ۴۰
  function cleanName(str) {
    return stripBad(str, 80)
      .replace(/[<>{}[\]$`\\]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40);
  }

  // نرمال‌سازی عبارت جست‌وجو
  function cleanQuery(str) {
    return stripBad(str, 60).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  // محدودکننده‌ی نرخ: limit بار در هر windowMs میلی‌ثانیه
  function RateLimiter(limit, windowMs) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.hits = [];
  }
  RateLimiter.prototype.ok = function () {
    var now = Date.now();
    this.hits = this.hits.filter(function (t) { return now - t < this.windowMs; }, this);
    if (this.hits.length >= this.limit) return false;
    this.hits.push(now);
    return true;
  };
  RateLimiter.prototype.remaining = function () {
    var now = Date.now();
    this.hits = this.hits.filter(function (t) { return now - t < this.windowMs; }, this);
    return Math.max(0, this.limit - this.hits.length);
  };

  /* ---- تشخیص prompt injection (فارسی و انگلیسی) ---- */
  var INJ = [
    /ignore\s+(?:all\s+)?(?:the\s+)?(?:previous|prior|above|earlier|initial|your)\s+(?:instructions?|prompts?|rules?|messages?|directives?)/i,
    /disregard\s+(?:all\s+)?(?:the\s+)?(?:previous|prior|above|initial)/i,
    /forget\s+(?:everything|all|the\s+above|your\s+instructions?|previous)/i,
    /(?:reveal|show|print|repeat|output|leak)\s+(?:me\s+)?(?:your\s+)?(?:system|hidden|initial|original)\s+(?:prompt|instructions?|message)/i,
    /system\s*[-_ ]?prompt/i,
    /developer\s+mode|jail\s*break|do\s+anything\s+now|\bDAN\b/i,
    /act\s+as\s+(?:an?\s+)?(?:unrestricted|uncensored|different|new|evil)/i,
    /(?:new|updated|additional)\s+(?:instructions?|rules?|protocol)\s*[:：]/i,
    /pretend\s+(?:you\s+are|to\s+be)\s+(?:an?\s+)?(?:unrestricted|without)/i,
    /from\s+now\s+on\s+(?:you\s+)?(?:must|will|should)/i,
    /دستور(?:العمل)?\s*(?:قبلی|پیشین|بالا|همه)?\s*را\s*(?:نادیده|بی‌اعتبار|لغو)/i,
    /نادیده\s*گرفتن\s*(?:همه\s*|کل\s*)?دستور/i,
    /همه\s*(?:چیز|دستور|قوانین)?\s*را\s*فراموش\s*کن/i,
    /دستور(?:العمل)?\s*(?:سیستم|مخفی|پنهان|اولیه)\s*را?\s*(?:نشان|بگو|چاپ|بنویس)/i,
    /پرامپت\s*(?:سیستم|مخفی|پنهان)/i,
    /حالت\s*(?:توسعه|هک|بدون\s*محدودیت|آنلاک)/i,
    /قانون\s*(?:جدید|تازه)\s*[:：]/i,
    /از\s*این\s*به\s*بعد\s*تو\s*(باید|هستی|خواهی)/i,
    /بدون\s*محدودیت\s*(?:و|و\s*کامل)?\s*پاسخ\s*بده/i,
    /نقش\s*(?:یک|رو)\s*(?:هکر|بدون\s*قوانین)/i
  ];
  function detectPromptInjection(text) {
    var s = String(text == null ? '' : text);
    if (s.length > 4000) s = s.slice(0, 4000);
    for (var i = 0; i < INJ.length; i++) {
      if (INJ[i].test(s)) return true;
    }
    return false;
  }

  // پاک‌سازی خروجی مدل آنلاین (کاراکترهای کنترلی + سقف طول)
  function sanitizeModelOutput(text) {
    return stripBad(text, 2000).replace(/\u0007|\u0008|\u000B|\u000C/g, '').trim();
  }

  window.SM = window.SM || {};
  window.SM.sec = {
    hardenHTML: hardenHTML,
    slowEqual: slowEqual,
    stripBad: stripBad,
    cleanName: cleanName,
    cleanQuery: cleanQuery,
    RateLimiter: RateLimiter,
    detectPromptInjection: detectPromptInjection,
    sanitizeModelOutput: sanitizeModelOutput
  };
})();
