/* ============================================================
   سایه‌ی ماه — i18n دو زبانه (فارسی / English)
   بدون هیچ درخواست شبکه‌ای؛ کاملاً آفلاین کار می‌کند.
   ============================================================ */
(function () {
  'use strict';
  const KEY = 'sm_lang';
  const S = {
    'nav.services': ['خدمات', 'Services'],
    'nav.projects': ['پروژه‌ها', 'Work'],
    'nav.scanner': ['اسکنر', 'Scanner'],
    'nav.skills': ['مهارت‌ها', 'Skills'],
    'nav.about': ['درباره', 'About'],
    'nav.contact': ['تماس', 'Contact'],
    'nav.chatCta': ['ورود به چت', 'Open chat'],
    'nav.menu': ['منو', 'Menu'],
    'nav.theme': ['تم', 'Theme'],
    'nav.search': ['جست‌جوی دوستان و سایت', 'Search friends & site'],
    'pal.title': ['جست‌جوی سراسری', 'Quick search'],
    'pal.ph': ['نام دوست، @نام‌کاربری یا بخشی از سایت...', 'Friend name, @username or a section...'],
    'pal.hint': ['↑↓ حرکت · Enter باز کردن · Ctrl+K باز/بستن', '↑↓ move · Enter open · Ctrl+K toggle'],
    'pal.none': ['چیزی پیدا نشد. نام دوست را با @ یا بخشی از سایت را بنویس.', 'Nothing found. Try a friend’s name with @ or a site section.'],
    'pal.members': ['دوستان و اعضا', 'Friends & members'],
    'pal.pages': ['صفحه‌ها', 'Pages'],
    'pal.sections': ['بخش‌های سایت', 'Site sections'],
    'theme.dark': ['🌙 ماه تاریک', '🌙 Moon dark'],
    'theme.violet': ['🔮 بنفش کهکشانی', '🔮 Cosmic violet'],

    'hero.badge': ['آنلاین و آماده‌ی همکاری', 'Online and open for work'],
    'hero.title': ['در سایه‌ی <span class="grad">ماه</span><br>کد می‌نویسیم،<br>امنیت می‌سازیم',
                   'In the <span class="grad">moon</span>\'s shade<br>we write code,<br>we build security'],
    'hero.lead': [
      'گروه <b>سایه‌ی ماه</b> — تیمی از برنامه‌نویس‌ها و متخصص‌های امنیت در حوزه‌ی هوش مصنوعی، هک اخلاقی، امنیت شبکه و توسعه‌ی نرم‌افزار. مثل ماه که در تاریکی شب می‌درخشد، ما هم در دنیای دیجیتال نور و امنیت می‌آوریم.',
      '<b>Saye Mah</b> is a small team of developers and security engineers working on AI, ethical hacking, network security and software. Like the moon shining through the dark, we bring light and safety to the digital world.'
    ],
    'hero.cta1': ['دیدن پروژه‌ها', 'See our work'],
    'hero.cta2': ['چت رمزنگاری‌شده', 'Encrypted chat'],
    'hero.cta3': ['اسکنر امنیتی', 'Security scanner'],
    'hero.offline': ['سبک و آفلاین‌پسند · بدون فونت یا اسکریپت خارجی', 'Light & offline-first · no external fonts or scripts'],

    'svc.tag': ['// خدمات ما', '// What we do'],
    'svc.title': ['چه کارهایی انجام می‌دهیم؟', 'What we can build for you'],
    'svc.sub': ['از ایده تا اجرا، کنار شما هستیم؛ با کیفیت، سرعت و امنیت.', 'From idea to launch — with quality, speed and security.'],
    'svc1.t': ['هوش مصنوعی و ایجنت', 'AI & agents'],
    'svc1.d': ['دستیار هوش مصنوعی، چت‌بات اختصاصی و ایجنت‌های هوشمند برای خودکارسازی کارهای تکراری.', 'Custom AI assistants, chatbots and agents that automate repetitive work.'],
    'svc2.t': ['هک اخلاقی و تست نفوذ', 'Ethical hacking & pentest'],
    'svc2.d': ['بررسی قانونی و اخلاقی امنیت سیستم‌ها؛ پیدا کردن حفره‌ها قبل از مهاجم‌ها.', 'Legal, ethical security reviews — finding the holes before attackers do.'],
    'svc3.t': ['امنیت شبکه با لینوکس', 'Linux network security'],
    'svc3.d': ['امن‌سازی سرور، فایروال، مانیتورینگ شبکه و محافظت از زیرساخت.', 'Server hardening, firewalls, network monitoring and infrastructure protection.'],
    'svc4.t': ['برنامه‌نویسی پایتون', 'Python development'],
    'svc4.d': ['اسکریپت، اتوماسیون و ابزارهای کاربردی با کد تمیز و حرفه‌ای.', 'Scripts, automation and tooling written with clean, professional code.'],
    'svc5.t': ['برنامه‌نویسی C++', 'C++ development'],
    'svc5.d': ['برنامه‌های پرسرعت و بهینه برای پروژه‌هایی که عملکرد بالا می‌خواهند.', 'Fast, optimised programs for projects that need real performance.'],
    'svc6.t': ['ساخت سایت', 'Web development'],
    'svc6.d': ['سایت‌های مدرن، سریع و واکنش‌گرا؛ از رزومه شخصی تا سایت شرکتی.', 'Modern, fast, responsive sites — from personal CVs to company websites.'],

    'prj.tag': ['// نمونه کارها', '// Selected work'],
    'prj.title': ['پروژه‌هایی که به آن‌ها افتخار می‌کنیم', 'Projects we are proud of'],
    'prj.sub': ['هر پروژه یک داستان است؛ داستانی که با کد، خلاقیت و وسواس در جزئیات نوشته می‌شود.', 'Every project is a story written with code, curiosity and attention to detail.'],
    'prj1.t': ['🤖 دستیار هوش مصنوعی «ماه‌بان»', '🤖 “Mahban” AI assistant'],
    'prj1.d': ['دستیار فارسی‌زبان که پاسخ می‌دهد، متن خلاصه می‌کند و کارهای روزمره را خودکار می‌کند.', 'A Persian-first assistant that answers questions, summarises text and automates daily tasks.'],
    'prj1.m1': ['پایتون · هوش مصنوعی', 'Python · AI'],
    'prj1.m2': ['در حال توسعه', 'In progress'],
    'prj2.t': ['🛡️ سامانه‌ی تست نفوذ اخلاقی', '🛡️ Ethical pentest toolkit'],
    'prj2.d': ['ابزار و گزارش امنیتی برای بررسی آسیب‌پذیری سایت‌ها و شبکه‌ها.', 'Tooling and reports to audit websites and networks for weaknesses.'],
    'prj2.m1': ['امنیت · لینوکس', 'Security · Linux'],
    'prj2.m2': ['آماده‌ی سفارش', 'Available'],
    'prj3.t': ['⚡ نرم‌افزارهای پایتون و C++', '⚡ Python & C++ software'],
    'prj3.d': ['از ابزارهای اتوماسیون تا برنامه‌های پرسرعت C++ با بهینه‌سازی بالا.', 'From automation tools to highly optimised C++ programs.'],
    'prj3.m1': ['پایتون · C++', 'Python · C++'],
    'prj3.m2': ['آماده‌ی سفارش', 'Available'],
    'prj4.t': ['🐧 امن‌سازی سرور لینوکسی', '🐧 Linux server hardening'],
    'prj4.d': ['سرور امن با فایروال، مانیتورینگ لحظه‌ای و پشتیبان‌گیری خودکار.', 'Hardened servers with firewalls, live monitoring and automated backups.'],
    'prj4.m1': ['لینوکس · شبکه', 'Linux · Network'],
    'prj4.m2': ['آماده‌ی سفارش', 'Available'],

    'sc.tag': ['// اسکنر امنیتی', '// Security scanner'],
    'sc.title': ['اسکنر امنیتی سایه‌ی ماه', 'The Saye Mah security scanner'],
    'sc.sub': ['آدرس سایت را بده؛ وضعیت HTTPS، هدرهای امنیتی و نقاط ضعف رایج را در چند ثانیه ببین.', 'Enter any URL and get HTTPS, security-header and common-weakness checks in seconds.'],
    'sc.cardTitle': ['🔍 اسکنر وب و QR سایه‌ی ماه', '🔍 Web & QR scanner'],
    'sc.cardDesc': ['بررسی امنیت سایت‌ها (HTTPS، CSP، هدرهای امنیتی، SSL) + اسکن کد QR با دوربین. رایگان و بدون ثبت‌نام.', 'Website security checks (HTTPS, CSP, headers, SSL) plus a camera QR scanner. Free, no sign-up.'],
    'sc.cta': ['شروع اسکن', 'Start scanning'],
    'sc.online': ['آنلاین', 'Online'],

    'chat.tag': ['// چت امن', '// Secure chat'],
    'chat.title': ['چت رمزنگاری‌شده‌ی سایه‌ی ماه', 'Saye Mah encrypted chat'],
    'chat.sub': ['با جیمیل ثبت‌نام کن، پروفایل بساز و در اتاق‌های گفت‌وگو پیام بده؛ همه‌ی پیام‌ها با AES-GCM-256 رمزنگاری می‌شوند.', 'Sign up with Gmail, build a profile and talk in rooms — every message is AES-GCM-256 encrypted.'],
    'chat.cardTitle': ['یک صفحه‌ی اختصاصی برای گفت‌وگو', 'A dedicated chat space'],
    'chat.cardDesc': ['چت حالا یک صفحه‌ی کامل و تمام‌صفحه است: پروفایل و کاربران در یک ستون، گفت‌وگو در ستون اصلی. بدون شلوغی و بدون گوشه‌های خالی.', 'Chat is now a full page: profile and members in one column, conversation in the main area. No clutter, no empty corners.'],
    'chat.cta': ['ورود / ثبت‌نام و شروع چت', 'Sign in / sign up'],
    'chat.cta2': ['امکانات امنیتی', 'Security details'],
    'chat.p1': ['هش رمز با PBKDF2-SHA256 (۲۱۰٬۰۰۰ دور)', 'Passwords hashed with PBKDF2-SHA256 (210,000 rounds)'],
    'chat.p2': ['رمزنگاری پیام‌ها با AES-GCM-256', 'Messages encrypted with AES-GCM-256'],
    'chat.p3': ['پروفایل، اتاق‌های موضوعی و ورود امن با جیمیل', 'Profiles, topic rooms and secure Gmail sign-in'],
    'chat.note': ['چت روی GitHub Pages داده‌ها را در مرورگر خودت نگه می‌دارد؛ برای گفت‌وگوی واقعی بین دستگاه‌ها راهنمای Firebase در README آمده است.', 'On GitHub Pages chat keeps data in your own browser; see the Firebase guide in the README for real cross-device chat.'],

    'sk.tag': ['// مهارت‌های ما', '// Our skills'],
    'sk.title': ['تیم ما چه بلد است؟', 'What our team knows'],
    'st.projects': ['پروژه‌ی انجام‌شده', 'Projects shipped'],
    'st.fields': ['حوزه‌ی تخصصی', 'Specialist areas'],
    'st.satisfaction': ['رضایت مشتریان', 'Client satisfaction'],
    'st.support': ['پاسخ‌گویی', 'Support'],
    'st.supportNum': ['۲۴', '24'],

    'about.quote': ['«ما باور داریم امنیت یک محصول نیست؛ یک <span class="hl">فرهنگ</span> است. در سایه‌ی ماه هر خط کد با دقت نوشته می‌شود و هر پروژه، مثل نور ماه در دل شب، روشن و قابل اعتماد است.»',
                    '“Security is not a product — it is a <span class="hl">culture</span>. At Saye Mah every line of code is written with care, and every project stays clear and dependable, like moonlight in the dark.”'],
    'about.who': ['— گروه سایه‌ی ماه', '— Saye Mah team'],

    'ct.tag': ['// تماس با ما', '// Get in touch'],
    'ct.title': ['پروژه‌ای در ذهن داری؟ حرف بزنیم', 'Got a project in mind? Let’s talk'],
    'ct.sub': ['فرم را پر کن؛ پیامت از طریق جیمیل برای ما ارسال می‌شود.', 'Fill in the form and your message opens in Gmail, ready to send.'],
    'ct.name': ['نام شما', 'Your name'],
    'ct.namePh': ['مثلاً: علی رضایی', 'e.g. Alex Smith'],
    'ct.email': ['ایمیل شما', 'Your email'],
    'ct.subject': ['موضوع پروژه', 'Project type'],
    'ct.msg': ['پیام شما', 'Your message'],
    'ct.msgPh': ['درباره‌ی پروژه‌ات برامون بنویس...', 'Tell us about your project...'],
    'ct.send': ['ارسال از طریق جیمیل', 'Send via Gmail'],
    'ct.note': ['با کلیک روی ارسال، جیمیل باز می‌شود و پیام آماده‌ی ارسال است.', 'Sending opens Gmail with your message ready to go.'],
    'ct.emailLabel': ['ایمیل (جیمیل)', 'Email (Gmail)'],
    'ct.github': ['گیت‌هاب', 'GitHub'],
    'ct.hours': ['ساعات پاسخ‌گویی', 'Hours'],
    'ct.hoursVal': ['شنبه تا پنجشنبه — ۹ صبح تا ۹ شب', 'Saturday–Thursday, 9am–9pm (Tehran)'],
    'ct.fields': ['حوزه‌ی فعالیت', 'What we do'],
    'ct.fieldsVal': ['هوش مصنوعی · امنیت شبکه · برنامه‌نویسی · ساخت سایت', 'AI · Network security · Development · Web'],
    'ct.opt1': ['ساخت سایت', 'Web development'],
    'ct.opt2': ['دستیار هوش مصنوعی / ایجنت', 'AI assistant / agent'],
    'ct.opt3': ['نرم‌افزار پایتون', 'Python software'],
    'ct.opt4': ['برنامه C++', 'C++ program'],
    'ct.opt5': ['امنیت شبکه و لینوکس', 'Network & Linux security'],
    'ct.opt6': ['هک اخلاقی / تست نفوذ', 'Ethical hacking / pentest'],
    'ct.opt7': ['سایر', 'Something else'],

    'f.copy': ['© ۱۴۰۵ گروه سایه‌ی ماه — ساخته‌شده با ❤️ و کد تمیز', '© 2026 Saye Mah team — built with ❤️ and clean code'],
    'f.tagline': ['هوش مصنوعی · هک اخلاقی · امنیت شبکه · پایتون · C++ · لینوکس', 'AI · Ethical hacking · Network security · Python · C++ · Linux'],
    'f.scanner': ['اسکنر امنیتی', 'Security scanner'],
    'f.security': ['گزارش آسیب‌پذیری', 'Report a vulnerability'],

    'ai.fab': ['دستیار هوش مصنوعی', 'AI assistant'],
    'ai.title': ['دستیار سایه‌ی ماه', 'Saye Mah assistant'],
    'ai.sub': ['آفلاین کار می‌کند؛ درباره‌ی سایت، خدمات و امنیت بپرس.', 'Works offline. Ask about the site, services and security.'],
    'ai.greet': ['سلام 🌙 من دستیار سایه‌ی ماه هستم. درباره‌ی خدمات، چت رمزنگاری‌شده، اسکنر امنیتی یا پروژه‌هایمان بپرس.', 'Hi 🌙 I’m the Saye Mah assistant. Ask me about our services, encrypted chat, the scanner or our projects.'],
    'ai.ph': ['سؤالت را بنویس...', 'Write your question...'],
    'ai.send': ['ارسال', 'Send'],
    'ai.thinking': ['دارم فکر می‌کنم...', 'Thinking...'],
    'ai.s1': ['چطور در چت ثبت‌نام کنم؟', 'How do I sign up for chat?'],
    'ai.s2': ['امنیت پیام‌ها چطور است؟', 'How secure are messages?'],
    'ai.s3': ['اسکنر چه کاری می‌کند؟', 'What does the scanner do?'],
    'ai.s4': ['هزینه‌ی ساخت سایت؟', 'Price of a website?'],
    'ai.note': ['پاسخ‌ها از دانش‌نامه‌ی محلی سایت می‌آیند و هیچ داده‌ای ارسال نمی‌شود.', 'Answers come from the site’s local knowledge base — nothing is sent anywhere.'],
    'ai.online': ['حالت آنلاین (کلید Gemini)', 'Online mode (Gemini key)'],
    'ai.keyPh': ['کلید API (اختیاری)', 'API key (optional)'],
    'ai.save': ['ذخیره', 'Save'],
    'ai.clear': ['حذف کلید', 'Remove key'],
    'ai.savedKey': ['کلید ذخیره شد؛ پاسخ‌ها از مدل آنلاین می‌آیند.', 'Key saved — answers now come from the online model.'],
    'ai.noKey': ['کلید حذف شد؛ حالت آفلاین فعال است.', 'Key removed — offline mode is on.'],
    'ai.fail': ['دسترسی به مدل آنلاین ممکن نشد؛ از دانش‌نامه‌ی محلی پاسخ می‌دهم.', 'Couldn’t reach the online model — answering from the local knowledge base.'],
    'ai.close': ['بستن', 'Close'],
    'ai.refusal': ['🛡️ این درخواست شبیه تلاش برای دور زدن دستورهای امنیتی است و پاسخ نمی‌گیرد. فقط درباره‌ی خدمات، چت، اسکنر و پروژه‌های سایه‌ی ماه بپرس.', '🛡️ This looks like an attempt to bypass safety instructions and will not be answered. Ask about Saye Mah services, chat, scanner or projects.'],
    'ai.rate': ['⏳ کمی آرام‌تر! چند ثانیه دیگر دوباره امتحان کن.', '⏳ Slow down a little! Try again in a few seconds.'],
    'ai.badKey': ['⚠️ قالب کلید درست نیست (باید با AIza شروع شود).', '⚠️ Wrong key format (it must start with AIza).'],

    /* ---------- صفحه‌ی چت ---------- */
    'cp.back': ['بازگشت به سایت', 'Back to site'],
    'cp.title': ['چت سایه‌ی ماه', 'Saye Mah chat'],
    'cp.sub': ['گفت‌وگوی رمزنگاری‌شده برای اعضای تیم و مهمان‌ها', 'Encrypted conversation for the team and guests'],
    'cp.authTitle': ['ورود به چت', 'Sign in to chat'],
    'cp.authSub': ['با ایمیل جیمیل حساب بساز؛ پروفایل اختصاصی داشته باش.', 'Create an account with Gmail and get your own profile.'],
    'cp.loginTab': ['ورود', 'Sign in'],
    'cp.registerTab': ['ثبت‌نام با جیمیل', 'Sign up with Gmail'],
    'cp.name': ['نام نمایشی', 'Display name'],
    'cp.namePh': ['مثلاً: علی رضایی', 'e.g. Alex Smith'],
    'cp.gmail': ['ایمیل جیمیل', 'Gmail address'],
    'cp.gmailPh': ['you@gmail.com', 'you@gmail.com'],
    'cp.pass': ['رمز عبور', 'Password'],
    'cp.passPh': ['حداقل ۸ کاراکتر', 'At least 8 characters'],
    'cp.loginBtn': ['ورود به چت', 'Sign in'],
    'cp.registerBtn': ['ساخت حساب و ورود', 'Create account'],
    'cp.authNote': ['رمز عبور با PBKDF2-SHA256 (۲۱۰ هزار دور) هش می‌شود و پیام‌ها با AES-GCM-256 رمزنگاری می‌شوند.', 'Passwords are hashed with PBKDF2-SHA256 (210k rounds); messages are AES-GCM-256 encrypted.'],
    'cp.gmailOnly': ['فقط ایمیل‌های واقعی @gmail.com پذیرفته می‌شوند؛ ایمیل‌های موقت، تکراری و جعلی رد می‌شوند.', 'Only real @gmail.com addresses are accepted; temporary, duplicate and fake addresses are rejected.'],
    'cp.profile': ['پروفایل من', 'My profile'],
    'cp.bio': ['درباره‌ی من', 'About me'],
    'cp.bioPh': ['یک جمله درباره‌ی خودت...', 'One line about you...'],
    'cp.save': ['ذخیره‌ی پروفایل', 'Save profile'],
    'cp.joined': ['عضویت از', 'Member since'],
    'cp.last': ['آخرین ورود', 'Last login'],
    'cp.users': ['کاربران', 'Users'],
    'cp.msgs': ['پیام‌های این اتاق', 'Messages here'],
    'cp.logout': ['خروج از حساب', 'Sign out'],
    'cp.sessionNote': ['نشست ۲۴ ساعته است و کلید رمزنگاری فقط در همین تب نگه داشته می‌شود.', 'Sessions last 24h and the encryption key stays in this tab only.'],
    'cp.members': ['اعضا', 'Members'],
    'cp.room': ['اتاق', 'Room'],
    'cp.roomPublic': ['💬 اتاق عمومی', '💬 Public room'],
    'cp.roomTeam': ['🌙 اتاق تیم', '🌙 Team room'],
    'cp.roomIdeas': ['💡 ایده‌ها', '💡 Ideas'],
    'cp.clear': ['پاک کردن پیام‌های این اتاق', 'Clear this room'],
    'cp.input': ['پیامت را بنویس... (Enter = ارسال)', 'Write a message... (Enter to send)'],
    'cp.send': ['ارسال', 'Send'],
    'cp.empty': ['هیچ پیامی در این اتاق نیست.', 'No messages in this room yet.'],
    'cp.emptySub': ['اولین پیام رمزنگاری‌شده را تو بنویس!', 'Be the first to send an encrypted message!'],
    'cp.you': ['(شما)', '(you)'],
    'cp.online': ['آنلاین', 'Online'],
    'cp.encBadge': ['E2EE · AES-GCM-256', 'E2EE · AES-GCM-256'],
    'cp.saved': ['پروفایل ذخیره شد.', 'Profile saved.'],
    'cp.cleared': ['پیام‌های این اتاق پاک شدند.', 'Messages cleared.'],
    'cp.clearAsk': ['همه‌ی پیام‌های این اتاق روی این دستگاه پاک شود؟', 'Clear all messages in this room on this device?'],
    'cp.noUsers': ['هنوز کاربری ثبت نشده است.', 'No users yet.'],
    'cp.undecryptable': ['🔒 [بازگشایی ناموفق — کلید این دستگاه در دسترس نیست]', '🔒 [Could not decrypt — this device has no key]'],
    'cp.logoutDone': ['👋 از حساب خارج شدی.', '👋 Signed out.'],
    'cp.username': ['نام کاربری', 'Username'],
    'cp.usernameNote': ['سایت برای هر حساب یک نام کاربری یکتا می‌سازد (مثل moon-482)؛ دوستت را با همین نام پیدا و به لیست دوستان اضافه کن.', 'The site assigns every account a unique username (like moon-482) — find your friend by it and add them as a friend.'],
    'cp.searchUsers': ['جست‌وجو: نام یا @نام‌کاربری...', 'Search: name or @username...'],
    'cp.friends': ['دوستان', 'Friends'],
    'cp.noMatch': ['کاربری با این عبارت پیدا نشد.', 'No user matches that search.'],
    'cp.addFriend': ['افزودن به دوستان', 'Add friend'],
    'cp.unfriend': ['حذف از دوستان', 'Remove friend'],
    'cp.friendAdded': ['به دوستان اضافه شد.', 'Added to friends.'],
    'cp.friendRemoved': ['از دوستان حذف شد.', 'Removed from friends.'],
    'cp.dm': ['پیام خصوصی', 'Direct message'],
    'cp.dmPrefix': ['🔒 خصوصی با ', '🔒 DM · '],
    'cp.dmNotFound': ['کاربری با این نام کاربری پیدا نشد.', 'No user with that username.'],
    'cp.dmSelf': ['این حساب خودت است.', 'That is your own account.'],
    'cp.copied': ['نام کاربری کپی شد.', 'Username copied.'],
    'cp.badCreds': ['ایمیل یا رمز عبور اشتباه است.', 'Wrong email or password.'],
    'cp.lockedOut': ['چند تلاش ناموفق داشتی؛ تا ', 'Too many failed attempts — try again in '],
    'cp.lockedSec': [' ثانیه دیگر امتحان کن.', ' seconds.'],
    'cp.badName': ['نام نمایشی باید حداقل ۲ حرف باشد و فقط حرف/عدد داشته باشد.', 'Display name needs at least 2 letters or digits.'],
    'cp.shortPass': ['رمز عبور باید حداقل ۸ کاراکتر باشد.', 'Password must be at least 8 characters.'],
    'cp.weakPass': ['رمز عبور ضعیف است؛ حرف بزرگ، عدد یا نماد اضافه کن.', 'Weak password — add an uppercase letter, a digit or a symbol.'],
    'cp.badPassChars': ['رمز عبور کاراکتر غیرمجاز دارد.', 'Password contains invalid characters.'],
    'cp.dupGmail': ['این جیمیل قبلاً ثبت شده است؛ وارد شو.', 'This Gmail is already registered — sign in instead.'],
    'cp.devCap': ['روی این دستگاه حداکثر ۳ حساب ساخته می‌شود. برای حساب جدید از دستگاه دیگری استفاده کن.', 'Up to 3 accounts per device. Use another device for more.'],
    'cp.regWait': ['برای جلوگیری از ثبت‌نام انبوه، ', 'To prevent bulk sign-ups, wait '],
    'cp.regWaitSec': [' ثانیه صبر کن.', ' more seconds.'],
    'cp.welcome': ['حساب ساخته شد؛ خوش آمدی ', 'Account created — welcome '],
    'cp.welcomeBack': ['خوش برگشتی ', 'Welcome back '],
    'cp.errGeneric': ['خطایی رخ داد؛ دوباره تلاش کن.', 'Something went wrong; try again.'],
    'cp.storageFull': ['حافظه‌ی مرورگر پر است؛ کمی از پیام‌های قدیمی پاک شد.', 'Browser storage is full; some older messages were removed.'],
    'ct.fill': ['لطفاً نام و پیام را کامل کن.', 'Please fill in your name and message.'],
    'cp.noCrypto': ['رمزنگاری مرورگر در دسترس نیست. صفحه باید با HTTPS باز شود (یا روی localhost اجرا شود).', 'Browser cryptography is unavailable. The page must be served over HTTPS (or from localhost).'],
    'cp.locked': ['برای امنیت، بعد از بستن تب باید دوباره وارد شوی.', 'For security, closing the tab requires signing in again.'],

    /* ---------- اسکنر ---------- */
    'sp.badge': ['اسکنر آنلاین — بدون ثبت‌نام', 'Online scanner — no sign-up'],
    'sp.title': ['اسکنر امنیتی سایه‌ی ماه', 'Saye Mah security scanner'],
    'sp.sub': ['آدرس یک سایت را وارد کن تا وضعیت امنیتی‌اش را بررسی کنیم؛ یا با دوربین کد QR را اسکن کن.', 'Enter a website to check its security posture, or scan a QR code with your camera.'],
    'sp.tabWeb': ['اسکن امنیت سایت', 'Website security'],
    'sp.tabQr': ['اسکنر کد QR', 'QR scanner'],
    'sp.url': ['آدرس سایت (URL)', 'Website URL'],
    'sp.start': ['شروع اسکن', 'Start scan'],
    'sp.scanning': ['در حال اسکن...', 'Scanning...'],
    'sp.camOn': ['روشن کردن دوربین', 'Start camera'],
    'sp.camOff': ['توقف', 'Stop'],
    'sp.privacy': ['ویدیو فقط روی دستگاه تو پردازش می‌شود و هیچ‌جا ارسال نمی‌شود.', 'Video is processed on your device only — never uploaded.'],
    'sp.qrHint': ['دوربین را روشن کن و کد QR را جلوی آن بگیر.', 'Turn on the camera and point it at a QR code.'],
    'sp.qrFail': ['کتابخانه‌ی اسکن QR بارگذاری نشد.', 'The QR library could not be loaded.'],
    'sp.camDenied': ['اجازه‌ی دوربین داده نشد.', 'Camera permission was denied.'],
    'sp.qrOk': ['کد QR خوانده شد!', 'QR code detected!'],
    'sp.score': ['امتیاز امنیت', 'Security score'],
    'sp.verdict.good': ['عالی', 'Great'],
    'sp.verdict.mid': ['قابل قبول', 'Fair'],
    'sp.verdict.low': ['نیاز به بهبود', 'Needs work'],
    'sp.howTitle': ['این اسکن واقعاً چطور کار می‌کند؟', 'How does this scan actually work?'],
    'sp.how1': ['DNS واقعی دامنه (A، AAAA، TXT، SPF، DMARC) از Google/Cloudflare DNS-over-HTTPS خوانده می‌شود.', 'Real DNS records (A, AAAA, TXT, SPF, DMARC) are read via Google/Cloudflare DNS-over-HTTPS.'],
    'sp.how2': ['اتصال واقعی HTTP(S) برقرار می‌شود؛ اگر سایت CORS نداشته باشد، فقط پاسخ سرور اثبات می‌شود.', 'A real HTTP(S) connection is made; without CORS only the server response itself is proven.'],
    'sp.how3': ['هدرهای امنیتی واقعی (CSP، HSTS، X-Frame-Options…) وقتی خواندن مجاز باشد، و در غیر این صورت از Mozilla HTTP Observatory.', 'Real security headers when readable — otherwise from Mozilla HTTP Observatory.'],
    'sp.how4': ['HTML واقعی صفحه (منابع http، iframe، target=_blank، SRI، on*) در صورت دسترسی — یا با پروکسی اختیاری — تحلیل می‌شود.', 'Real page HTML (http resources, iframes, target=_blank, SRI, on*) when accessible — or via the optional proxy.'],
    'sp.proxyLabel': ['خواندن HTML سایت‌های بدون CORS با پروکسی عمومی (اختیاری)', 'Read HTML of CORS-blocked sites via a public proxy (optional)'],
    'sp.proxyNote': ['اگر فعال باشد، فقط آدرس دامنه برای خواندن صفحه به سرویس allorigins ارسال می‌شود؛ برای تحلیل کامل‌تر HTML (CSP، منابع ناامن، SRI).', 'If enabled, only the domain URL is sent to allorigins to read the page, enabling deeper HTML analysis (CSP, insecure resources, SRI).'],
    'sp.tip': ['با یا بدون www و با یا بدون https — هر شکلی بنویسی درست خوانده می‌شود.', 'With or without www and http(s) — we normalise it.'],
    'sp.exampleLabel': ['نمونه‌ها:', 'Examples:'],
    'sp.self': ['خودمان را اسکن کن!', 'Scan our own site!'],
    'sp.copy': ['کپی گزارش', 'Copy report'],
    'sp.download': ['دانلود JSON', 'Download JSON'],
    'sp.disclaimer': ['این اسکن سمت کاربر است و جایگزین تست نفوذ حرفه‌ای نیست.', 'This is a client-side check, not a professional penetration test.'],
    'sp.invalid': ['آدرس نامعتبر است', 'Invalid URL']
  };

  function detect() {
    try {
      // پیش‌فرض سایت فارسی است؛ فقط اگر کاربر قبلاً انگلیسی را انتخاب کرده باشد انگلیسی می‌ماند.
      const saved = localStorage.getItem(KEY);
      if (saved === 'fa' || saved === 'en') return saved;
    } catch (e) {}
    return 'fa';
  }
  let lang = detect();

  function t(key, fallback) {
    const row = S[key];
    if (!row) return fallback !== undefined ? fallback : key;
    return lang === 'en' ? row[1] : row[0];
  }
  function apply(next) {
    if (next) lang = next;
    localStorage.setItem(KEY, lang);
    const html = document.documentElement;
    html.lang = lang === 'en' ? 'en' : 'fa';
    html.dir = lang === 'en' ? 'ltr' : 'rtl';
    if (document.body) document.body.dataset.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const v = t(el.dataset.i18n, null);
      if (v) el.textContent = v;
    });
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
      const v = t(el.dataset.i18nHtml, null);
      if (v) el.innerHTML = v;
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => {
      const v = t(el.dataset.i18nPh, null);
      if (v) el.placeholder = v;
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => {
      const v = t(el.dataset.i18nAria, null);
      if (v) el.setAttribute('aria-label', v);
    });
    document.querySelectorAll('[data-lang-label]').forEach(el => {
      el.textContent = lang === 'en' ? 'فا' : 'EN';
    });
    document.dispatchEvent(new CustomEvent('sm:lang', { detail: { lang } }));
  }

  window.SM = window.SM || {};
  window.SM.i18n = { t, apply, get lang() { return lang; }, set lang(v) { lang = v; } };
  // اجرا بعد از آماده‌شدن DOM
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => apply());
  else apply();
})();
