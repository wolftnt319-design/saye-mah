# 🌙 سایه‌ی ماه | Saye Mah

سایت رسمی گروه **سایه‌ی ماه** — هوش مصنوعی، هک اخلاقی، امنیت شبکه با لینوکس، برنامه‌نویسی پایتون و C++، ساخت سایت و دستیار هوش مصنوعی.

| | |
| --- | --- |
| 🌐 سایت | <https://wolftnt319-design.github.io/saye-mah/> |
| 💬 چت رمزنگاری‌شده | <https://wolftnt319-design.github.io/saye-mah/chat/> |
| 🔍 اسکنر امنیتی | <https://wolftnt319-design.github.io/saye-mah/scanner/> |

---

## ✨ نسخه‌ی ۳ — چه چیزهایی تازه است؟

### ۱) چت، یک صفحه‌ی اختصاصی شد
بخش چت از وسط صفحه‌ی اصلی برداشته شد و یک صفحه‌ی کامل و تمام‌قد در مسیر **`/chat/`** ساختیم: ستون پروفایل و اعضا، ستون گفت‌وگو، بدون گوشه‌ی خالی و بدون شلوغی. دکمه‌های «ورود به چت» در نوار بالا، هیرو و فوتر مستقیم به همین صفحه می‌روند.

### ۲) جلوگیری از ایمیل جعلی
- فقط آدرس واقعی با قالب درست `@gmail.com` پذیرفته می‌شود (۶ تا ۳۰ کاراکتر، بدون نقطه‌ی ابتدا/انتها یا تکراری).
- آدرس‌های `+tag` (مثل `you+1@gmail.com`) رد می‌شوند تا کسی با یک ایمیل چند حساب نسازد.
- نقطه‌ها در مقایسه یکسان‌سازی می‌شوند: `a.li@gmail.com` و `ali@gmail.com` یک حساب حساب می‌شوند.
- الگوهای آشکار آزمایشی (`test`, `admin`, `asdf`, `aaaa`, `123456` و…) بلاک می‌شوند.
- محدودیت هر دستگاه: حداکثر **۳ حساب** و **۶۰ ثانیه** فاصله بین ثبت‌نام‌ها.
- رمز ضعیف رد می‌شود (حداقل ۸ کاراکتر + امتیاز قدرت).
> ⚠️ تأیید واقعی «صاحب ایمیل بودن» فقط با ارسال لینک تأیید از سمت سرور ممکن است؛ GitHub Pages بک‌اند ندارد. راه‌حل کامل در بخش Firebase پایین آمده است.

### ۳) دو زبانه (فارسی / English)
دکمه‌ی `EN / فا` در نوار بالا زبان، جهت صفحه (RTL/LTR)، فونت و همه‌ی متن‌ها را عوض می‌کند و انتخاب در مرورگر ذخیره می‌شود. واژه‌نامه در `assets/i18n.js` است.

### ۴) عالی در اینترنت ضعیف و شبکه‌ی ملی
- **هیچ فونت، اسکریپت یا CDN خارجی** استفاده نمی‌شود؛ فونت‌های Vazirmatn و Inter داخل مخزن‌اند (`assets/fonts/`). Google Fonts و cdnjs حذف شدند.
- **Service Worker** (`sw.js`): بعد از اولین بازدید، صفحات، استایل‌ها، فونت‌ها و اسکریپت‌ها کش می‌شوند و سایت حتی با اینترنت قطع هم باز می‌شود.
- صفحه‌ی `offline.html` برای حالت قطعی، و اسکنر به کتابخانه‌ی QR محلی (`scanner/vendor/jsQR.js`) وصل است.
- تصاویر `lazy` هستند و حجم صفحه سبک نگه داشته شده.

### ۵) اسکنر امنیتی واقعی
اسکنر دیگر «نمایشی» نیست؛ هر کارت نتیجه یک منبع واقعی دارد و اگر داده‌ای در دسترس نباشد، صریحاً «قابل بررسی نیست» نوشته می‌شود:

| منبع | چه چیزی می‌دهد |
| --- | --- |
| **DNS over HTTPS** (Google / Cloudflare) | وجود دامنه (NXDOMAIN)، رکوردهای A/AAAA، SPF، DMARC |
| **اتصال واقعی HTTP(S)** | پاسخ سرور و زمان پاسخ (حتی وقتی CORS بسته است، با `no-cors`) |
| **هدرهای واقعی HTTP** | CSP، HSTS، X-Frame-Options، X-Content-Type-Options، Referrer-Policy، افشای Server |
| **Mozilla HTTP Observatory** | نمره (۰–۱۰۰)، رتبه (A+…F) و تست‌های تفصیلی هدرها |
| **تحلیل HTML** | منابع `http://` (Mixed Content)، iframe بدون sandbox، `target=_blank` بدون noopener، اسکریپت بدون SRI، رویدادهای `on*` |
| **پروکسی اختیاری** (allorigins) | خواندن HTML سایت‌هایی که CORS ندارند — فقط با تیک خود کاربر و با ارسال تنها آدرس دامنه |

ورودی هر شکلی پذیرفته می‌شود: `example.com`، `www.example.com`، `https://example.com/path` یا IP.
دکمه‌های «کپی گزارش» و «دانلود JSON» خروجی واقعی اسکن را می‌دهند.

**چرا بعضی بررسی‌ها «قابل خواندن نیست»؟** مرورگر برای امنیت، هدرها و HTML دامنه‌های دیگر را مخفی می‌کند (CORS). برای همین از Mozilla Observatory و DNS استفاده می‌کنیم؛ این محدودیت مرورگر است، نه نقص سایت.

**توجه امنیتی:** صفحه‌ی اسکنر به‌عمد `connect-src 'self' https: http:` دارد تا بتواند به دامنه‌ی هدف وصل شود؛ بقیه‌ی صفحه‌ها CSP سخت‌گیرانه‌ی خودشان را دارند.

### ۶) دستیار هوش مصنوعی
دکمه‌ی شیشه‌ای 🤖 گوشه‌ی سایت، یک دستیار است:
- **حالت پیش‌فرض (آفلاین):** دانش‌نامه‌ی محلی فارسی/انگلیسی درباره‌ی خدمات، امنیت، چت، اسکنر، قیمت و تماس. هیچ داده‌ای از مرورگر خارج نمی‌شود.
- **حالت اختیاری آنلاین:** اگر کلید شخصی Gemini خودت را در بخش «حالت آنلاین» بگذاری، پاسخ‌ها از مدل آنلاین می‌آیند و در صورت قطعی اینترنت یا نبود کلید، خودکار به دانش‌نامه‌ی محلی برمی‌گردد. کلید فقط در `localStorage` خودت ذخیره می‌شود.

### ۷) لوگوی اختصاصی و دو تم
لوگوی «MoonShadow» (شب، ماه، هکر با لپ‌تاپ کالی و نشان‌های Python/C++) در نوار بالا، آواتار دستیار، صفحه‌ی ورود چت، فوتر و فاوآیکن/آیکون اپ استفاده می‌شود. تم روشن حذف شد و فقط **ماه تاریک** و **بنفش کهکشانی** باقی ماند (در موبایل با دکمه‌ی 🔮/🌙 قابل تغییر است).

### ۸) ظاهر و تجربه‌ی کاربری
منوی شیشه‌ای شناور، هاله‌های نوری ملایم، کارت‌های شیشه‌ای با بردر ظریف، تایپوگرافی و فاصله‌گذاری الهام‌گرفته از Canva، دو تم (🌙 ماه تاریک / 🔮 بنفش کهکشانی) و انیمیشن‌های محترمانه نسبت به `prefers-reduced-motion`.

---

## 📁 ساختار پروژه

```
.
├── index.html                 # صفحه‌ی اصلی (خدمات، پروژه‌ها، اسکنر، آمار، تماس، دستیار AI)
├── chat/index.html            # صفحه‌ی اختصاصی چت (پروفایل + اتاق‌ها)
├── scanner/
│   ├── index.html             # اسکنر امنیت سایت + اسکنر QR
│   ├── style.css
│   ├── app.js
│   └── vendor/jsQR.js         # کتابخانه‌ی محلی QR (بدون CDN)
├── assets/
│   ├── style.css              # Design System v3 (شیشه‌ای، تم‌ها، ریسپانسیو)
│   ├── i18n.js                # واژه‌نامه‌ی فارسی/انگلیسی + سوییچ زبان
│   ├── app.js                 # نوبار، تم، انیمیشن‌ها، فرم تماس، ثبت Service Worker
│   ├── ai.js                  # دستیار آفلاین + حالت آنلاین اختیاری
│   ├── chat.js                # احراز هویت جیمیل + رمزنگاری + اعتبارسنجی ضد جعلی
│   └── fonts/                 # Vazirmatn + Inter (OFL، همراه مجوز)
├── sw.js                      # Service Worker (کش آفلاین)
├── offline.html               # صفحه‌ی حالت آفلاین
├── 404.html, manifest.webmanifest
├── robots.txt, sitemap.xml, .well-known/security.txt
└── README.md
```

---

## 🔐 امنیت: چه کارهایی انجام شده؟

1. **هش رمز عبور:** `PBKDF2-SHA256` با **۲۱۰٬۰۰۰ دور** و نمک تصادفی ۱۶ بایتی؛ رمز خام هرگز ذخیره نمی‌شود.
2. **رمزنگاری پیام:** `AES-GCM-256` با کلید مشتق‌شده از رمز کاربر؛ IV تصادفی برای هر پیام. کلید فقط در حافظه/`sessionStorage` همان تب است و با بستن تب پاک می‌شود.
3. **نشست:** توکن تصادفی ۲۵۶ بیتی، انقضای ۲۴ ساعت، بدون ذخیره‌ی رمز.
4. **ضد XSS:** همه‌ی خروجی‌ها `escape` می‌شوند و از `innerHTML` بدون پاک‌سازی استفاده نمی‌شود.
5. **CSP:** برای هر سه صفحه متای `Content-Security-Policy` تنظیم شده (`object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`)، `Referrer-Policy` سخت‌گیرانه و `security.txt` برای گزارش آسیب‌پذیری.
6. **ضد سوءاستفاده:** سقف ۱۰۰۰ کاراکتر و فاصله‌ی ۱٫۲ ثانیه بین پیام‌ها، محدودیت ثبت‌نام هر دستگاه، اعتبارسنجی سخت‌گیرانه‌ی ایمیل.
7. **حریم خصوصی:** بدون ردیاب و کوکی تبلیغاتی؛ اسکنر کاملاً سمت کاربر است و داده‌ای ارسال نمی‌کند.
8. **حفاظت در برابر صفحه‌ی ناامن:** اگر مرورگر Web Crypto را در دسترس نداشته باشد (صفحه‌ی HTTP)، چت با پیام روشن قفل می‌شود.

> ⚠️ **محدودیت GitHub Pages:** بدون بک‌اند، حساب‌ها و پیام‌ها روی همان مرورگر ذخیره می‌شوند. برای چت واقعی بین دستگاه‌ها از راهنمای Firebase پایین استفاده کن.

---

## 🔥 فعال‌سازی چت چندکاربره‌ی واقعی + تأیید ایمیل (Firebase)

### ۱) ساخت پروژه
1. در <https://console.firebase.google.com> پروژه بساز (`saye-mah`).
2. **Authentication → Get started → Sign-in method**: گزینه‌ی **Google** را فعال کن (ورود با جیمیل) و در صورت نیاز **Email/Password**.
3. **Firestore Database → Create database → Production mode** (منطقه‌ی `europe-west`).

### ۲) قوانین امنیتی Firestore
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /profiles/{uid} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == uid;
    }
    match /rooms/{room}/messages/{msgId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null
        && request.resource.data.uid == request.auth.uid
        && request.resource.data.text.size() <= 2000;
      allow update, delete: if false;
    }
  }
}
```

### ۳) تأیید واقعی ایمیل
با `Email/Password` فعال، پس از `createUserWithEmailAndPassword` این را صدا بزن:

```js
import { getAuth, createUserWithEmailAndPassword, sendEmailVerification, onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const auth = getAuth(app);
const { user } = await createUserWithEmailAndPassword(auth, email, password);
await sendEmailVerification(user);
onAuthStateChanged(auth, u => {
  if (u && !u.emailVerified) { /* اجازه‌ی ورود به چت را نده */ }
});
```

### ۴) نکات مهم اتصال
- در متای **CSP** این‌ها را اضافه کن: `script-src 'self' https://www.gstatic.com https://apis.google.com` و `connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com` و `frame-src https://saye-mah.firebaseapp.com`.
- **Authentication → Settings → Authorized domains** → `wolftnt319-design.github.io` را اضافه کن.
- برای رمزنگاری سرتاسری با Firebase: متن پیام را در مرورگر با همان `msgKey` در `assets/chat.js` رمز کن و فقط `{iv, ct}` را ذخیره کن؛ کلید اتاق را دستی بین اعضا به اشتراک بگذار.

---

## 🧪 اجرای محلی

```bash
git clone https://github.com/wolftnt319-design/saye-mah.git
cd saye-mah
python3 -m http.server 8080   # سپس http://localhost:8080
```
> برای فعال شدن Web Crypto و Service Worker، `localhost` یا HTTPS لازم است.

---

## 🛠 سفارشی‌سازی

| کار | کجا |
| --- | --- |
| رنگ‌ها و شعاع گوشه‌ها | متغیرهای `:root` در `assets/style.css` |
| لوگو و آیکون‌ها | `images/logo*` و `images/icon-*.png` (تصویر مربعی ۵۱۲×۵۱۲ کافی است) |
| متن‌های فارسی/انگلیسی | `assets/i18n.js` |
| دانش‌نامه‌ی دستیار | آرایه‌ی `KB` در `assets/ai.js` |
| اتاق‌های چت | `#roomSel` در `chat/index.html` و `ROOMS` در `assets/chat.js` |
| منابع و معیارهای اسکنر | `scanner/app.js` (توابع `doh`، `observatory` و بخش تحلیل HTML) |
| نسخه‌بندی کش آفلاین | مقدار `VERSION` در `sw.js` |

---

## 📄 مجوز

کد پروژه تحت مجوز [LICENSE](LICENSE) است. فونت‌ها با مجوز OFL (فایل مجوز داخل `assets/fonts/`) و کتابخانه‌ی jsQR با مجوز Apache-2.0 (`scanner/vendor/LICENSE-jsQR.txt`).

<p align="center">🌙 ساخته‌شده با ❤️ و کد تمیز — گروه سایه‌ی ماه</p>
