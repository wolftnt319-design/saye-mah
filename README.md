# 🌙 سایه‌ی ماه | Saye Mah Team

سایت رسمی گروه **سایه‌ی ماه** — هوش مصنوعی، هک اخلاقی، امنیت شبکه با لینوکس، برنامه‌نویسی پایتون و C++، ساخت سایت و دستیار هوش مصنوعی.

🔗 **سایت:** <https://wolftnt319-design.github.io/saye-mah/>
🔍 **اسکنر امنیتی:** <https://wolftnt319-design.github.io/saye-mah/scanner/>
💬 **چت رمزنگاری‌شده:** بخش `#chat` در صفحه‌ی اصلی

---

## ✨ چه چیزهایی در این نسخه اضافه شد؟

| قابلیت | توضیح |
| --- | --- |
| 🪟 منوی شیشه‌ای | نوبار شیشه‌ای (Glassmorphism) با بلور پس‌زمینه، چسبیده به بالای صفحه و منوی همبرگری در موبایل |
| 🎨 منوی انتخاب تم | سه تم «ماه تاریک»، «بنفش کهکشانی» و «روشن شیشه‌ای» — انتخاب در `localStorage` ذخیره می‌شود |
| 💬 چت با ثبت‌نام جیمیل | ثبت‌نام/ورود فقط با `@gmail.com` و هر کاربر یک پروفایل اختصاصی |
| 🔐 رمزنگاری پیام‌ها | AES-GCM-256 برای پیام‌ها + PBKDF2-SHA256 برای رمز عبور |
| 👤 پروفایل کاربر | نام نمایشی، جیمیل، بیو، آواتار رنگی، تاریخ عضویت و آخرین ورود |
| 🚪 منوی انتخاب اتاق | اتاق عمومی، اتاق تیم و اتاق ایده‌ها |
| 🔍 اسکنر امنیتی | صفحه‌ی مستقل در `/scanner/` + اسکنر کد QR با دوربین |
| 🛡️ سخت‌سازی امنیتی | CSP، `referrer` policy، `security.txt`، هش رمز، توکن نشست، ضد XSS/CSRF و ضد اسپم |

---

## 📁 ساختار پروژه

```
.
├── index.html                 # صفحه‌ی اصلی (خدمات، پروژه‌ها، اسکنر، چت، مهارت‌ها، تماس)
├── assets/
│   ├── style.css              # سیستم طراحی شیشه‌ای + تم‌ها + استایل چت و پروفایل
│   ├── app.js                 # تعامل‌های عمومی (تایپ، انیمیشن، منو، فرم تماس)
│   └── chat.js                # احراز هویت جیمیل + رمزنگاری چت + پروفایل
├── scanner/
│   ├── index.html             # صفحه‌ی اسکنر امنیتی (رفع خطای ۴۰۴ لینک قبلی)
│   ├── style.css
│   └── app.js                 # اسکن امنیت سایت + اسکنر QR (jsQR)
├── images/                    # تصاویر پروژه‌ها + scanner.jpg
├── favicon.svg
├── manifest.webmanifest       # قابلیت نصب به‌صورت اپ (PWA)
├── 404.html
├── robots.txt / sitemap.xml
└── .well-known/security.txt   # کانال گزارش آسیب‌پذیری
```

---

## 🔐 امنیت: چه کارهایی انجام شده؟

1. **هش رمز عبور:** `PBKDF2-SHA256` با **۲۱۰٬۰۰۰ دور** و **نمک تصادفی ۱۶ بایتی**. رمز خام هرگز ذخیره نمی‌شود.
2. **رمزنگاری پیام:** `AES-GCM-256` با کلید مشتق‌شده از رمز کاربر (`PBKDF2` با ۱۰۰٬۰۰۰ دور) و IV تصادفی برای هر پیام. کلید فقط در حافظه/`sessionStorage` همان تب است و با بستن تب پاک می‌شود.
3. **نشست امن:** توکن تصادفی ۲۵۶ بیتی، انقضای ۲۴ ساعته، بدون ذخیره‌ی رمز.
4. **ضد XSS:** همه‌ی خروجی‌ها قبل از درج در DOM `escape` می‌شوند؛ هیچ `innerHTML` بدون پاک‌سازی وجود ندارد.
5. **CSP:** سیاست امنیت محتوا در متای صفحه؛ `object-src 'none'`، `base-uri 'self'`، `frame-ancestors 'none'`.
6. **ضد اسپم:** سقف ۱۰۰۰ کاراکتر و ۱٫۲ ثانیه فاصله بین پیام‌ها.
7. **حریم خصوصی:** `Referrer-Policy` سخت‌گیرانه، اسکنر کاملاً سمت کاربر (هیچ داده‌ای ارسال نمی‌شود)، بدون کوکی تبلیغاتی و بدون ردیاب.

> ⚠️ **نکته‌ی مهم و صادقانه:** GitHub Pages فقط فایل استاتیک سرو می‌کند و بک‌اند ندارد. بنابراین داده‌های چت و حساب‌ها **روی همان مرورگری** ذخیره می‌شوند که ثبت‌نام کرده‌اید. برای این‌که واقعاً همه‌ی کاربران از دستگاه‌های مختلف با هم چت کنند، به یک بک‌اند نیاز دارید — راه‌حل آماده در بخش بعد.

---

## 🔥 راهنمای فعال‌سازی چت چندکاربره‌ی واقعی با Firebase

با ۱۰ دقیقه کار، چت از «فقط روی دستگاه خودم» به «همه‌ی کاربران، همه‌ی دستگاه‌ها» تبدیل می‌شود.

### ۱) ساخت پروژه

1. به <https://console.firebase.google.com> بروید و **Add project** بزنید.
2. نام پروژه را مثلاً `saye-mah` بگذارید و Google Analytics را اختیاری خاموش کنید.
3. در صفحه‌ی پروژه، از منوی **Build** گزینه‌ی **Authentication** را باز کنید → **Get started**.
4. تب **Sign-in method** → **Google** را فعال کنید (برای ورود با جیمیل) و ایمیل پشتیبانی را انتخاب کنید. اگر ورود با ایمیل/رمز می‌خواهید، **Email/Password** را هم فعال کنید.
5. **Build → Firestore Database** → **Create database** → حالت **Production mode** → منطقه‌ی `europe-west` (نزدیک‌ترین به ایران).

### ۲) قوانین امنیتی Firestore

در تب **Rules** این قوانین را جای‌گذاری کنید (فقط کاربر لاگین‌شده می‌تواند بخواند/بنویسد):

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
      allow update, delete: if false; // پیام‌ها تغییرناپذیرند
    }
  }
}
```

### ۳) افزودن اسکریپت‌ها به سایت

در `index.html`، پیش از بسته‌ی `</body>` این‌ها را اضافه کنید (پس از `chat.js`):

```html
<script type="module">
  import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
  import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged }
    from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
  import { getFirestore, collection, addDoc, onSnapshot, serverTimestamp, doc, setDoc }
    from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

  const app = initializeApp({
    apiKey: "…",
    authDomain: "saye-mah.firebaseapp.com",
    projectId: "saye-mah",
    storageBucket: "saye-mah.appspot.com",
    messagingSenderId: "…",
    appId: "…"
  });
  const auth = getAuth(app), db = getFirestore(app);

  // ورود با جیمیل (یک دکمه با id="gmailLogin" کنار فرم ورود اضافه کنید)
  const gBtn = document.getElementById('gmailLogin');
  if (gBtn) gBtn.addEventListener('click', () =>
    signInWithPopup(auth, new GoogleAuthProvider()));

  // ذخیره‌ی پروفایل
  onAuthStateChanged(auth, async user => {
    if (!user) return;
    await setDoc(doc(db, 'profiles', user.uid), {
      name: user.displayName, email: user.email,
      photo: user.photoURL, lastLogin: serverTimestamp()
    }, { merge: true });
  });
</script>
```

> 🔴 **مهم:** آدرس‌های `*.googleapis.com` و `*.firebaseio.com` باید در متا تگ **CSP** صفحه اضافه شوند، وگرنه مرورگر اسکریپت‌ها را بلاک می‌کند:
>
> ```html
> <meta http-equiv="Content-Security-Policy" content="… script-src 'self' https://www.gstatic.com https://apis.google.com; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com; frame-src https://saye-mah.firebaseapp.com; …">
> ```

### ۴) افزودن دامنه‌ی مجاز

**Authentication → Settings → Authorized domains** → `wolftnt319-design.github.io` را اضافه کنید (معمولاً خودکار اضافه می‌شود).

### ۵) رمزنگاری سرتاسری با Firebase

الگوی پیشنهادی: متن پیام را **در مرورگر** با `AES-GCM` (همان `msgKey` در `assets/chat.js`) رمز کنید و فقط `{iv, ct}` را در Firestore ذخیره کنید. کلید را با رمز اتاق (Room Passphrase) بسازید و بین اعضا دستی به اشتراک بگذارید — این‌طور حتی مدیر پروژه‌ی Firebase هم پیام‌ها را نمی‌خواند.

---

## 🚀 اجرای محلی

```bash
git clone https://github.com/wolftnt319-design/saye-mah.git
cd saye-mah
python3 -m http.server 8080
# سپس http://localhost:8080
```

---

## 🧩 توسعه‌ی آسان

- **تغییر رنگ‌ها:** متغیرهای `:root` در `assets/style.css`.
- **افزودن اتاق چت:** کلید جدید به `ROOMS` در `assets/chat.js` و یک `<option>` در `#roomSel` در `index.html`.
- **افزودن بخش جدید:** یک `<section>` با کلاس‌های `sec-head` و `reveal` بسازید؛ انیمیشن به‌صورت خودکار فعال می‌شود.
- **افزودن بررسی امنیتی به اسکنر:** تابع `add()` در `scanner/app.js`.

---

## 📄 مجوز

این پروژه تحت مجوز موجود در فایل [LICENSE](LICENSE) منتشر شده است.

---

<p align="center">🌙 ساخته‌شده با ❤️ و کد تمیز — گروه سایه‌ی ماه</p>
