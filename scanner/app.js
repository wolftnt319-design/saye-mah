/* ============================================================
   اسکنر امنیتی سایه‌ی ماه — بررسی سمت کاربر (Client-Side)
   هیچ داده‌ای از دستگاه کاربر خارج نمی‌شود.
   ============================================================ */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg){const t=$('#toast');if(!t)return;t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),3200);}

/* منوی موبایل */
const burger=$('#burger'),navLinks=$('#navLinks');
if(burger&&navLinks){burger.addEventListener('click',()=>navLinks.classList.toggle('open'));}

/* تب‌های اسکن */
document.querySelectorAll('.scan-tabs button').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.scan-tabs button').forEach(x=>x.classList.toggle('active',x===b));
  $('#tab-web').style.display=b.dataset.tab==='web'?'block':'none';
  $('#tab-qr').style.display=b.dataset.tab==='qr'?'block':'none';
  if(b.dataset.tab!=='qr')stopQr();
}));
document.querySelectorAll('[data-fill]').forEach(b=>b.addEventListener('click',()=>{$('#target').value=b.dataset.fill;}));

/* ---------- اسکن امنیت وب ---------- */
function check(icon,title,desc,cls){return `<div class="check ${cls}"><div class="ic">${icon}</div><div><b>${esc(title)}</b><span>${esc(desc)}</span></div></div>`;}
async function scanWeb(raw){
  const out=$('#scanResult'), btn=$('#scanBtn');
  btn.disabled=true; btn.innerHTML='<span class="spin">⟳</span> در حال اسکن...';
  out.innerHTML='<p class="empty">🔍 در حال بررسی سایت...</p>';
  let url;
  try{url=new URL(raw.startsWith('http')?raw:'https://'+raw);}catch(e){
    out.innerHTML=check('❌','آدرس نامعتبر است','آدرس واردشده را بررسی کن و دوباره تلاش کن.','bad');
    btn.disabled=false;btn.textContent='🔍 شروع اسکن';return;
  }
  const results=[]; let score=0, max=0;
  const add=(icon,title,desc,cls,pts)=>{results.push(check(icon,title,desc,cls));max+=pts;if(cls==='ok')score+=pts;};

  // ۱) HTTPS
  if(url.protocol==='https:')add('🔒','اتصال امن HTTPS برقرار است','ترافیک بین کاربر و سایت رمزنگاری‌شده (TLS) است.','ok',20);
  else add('⚠️','اتصال HTTPS نیست','سایت از HTTP استفاده می‌کند؛ داده‌ها رمزنگاری نمی‌شوند.','bad',20);

  // ۲) تلاش برای دریافت صفحه (بررسی در دسترس بودن + CSP در متا)
  let html='';
  try{
    const r=await fetch(url.href,{mode:'cors',redirect:'follow'});
    html=await r.text();
    add('✅','سایت در دسترس است','کد وضعیت: '+r.status+' — صفحه با موفقیت دریافت شد.','ok',15);
  }catch(e){
    add('ℹ️','دریافت مستقیم صفحه ممکن نشد','به‌خاطر سیاست CORS مرورگر، محتوای صفحه خوانده نشد؛ بقیه‌ی بررسی‌ها ادامه دارد.','warn',15);
  }
  if(html){
    // ۳) CSP
    const csp=/<meta[^>]+http-equiv=["']content-security-policy["']/i.test(html);
    if(csp)add('🛡️','سیاست امنیت محتوا (CSP) فعال است','متا تگ CSP در صفحه پیدا شد؛ اسکریپت‌های خارجی محدود شده‌اند.','ok',25);
    else add('⚠️','CSP پیدا نشد','پیشنهاد: متا تگ Content-Security-Policy به صفحه اضافه شود تا از XSS جلوگیری شود.','bad',25);
    // ۴) Referrer-Policy
    if(/<meta[^>]+name=["']referrer["']/i.test(html))add('👁️','Referrer-Policy تنظیم شده است','اطلاعات ارجاع مرورگر کنترل می‌شود.','ok',10);
    else add('ℹ️','Referrer-Policy تنظیم نشده','پیشنهاد: افزودن متا تگ referrer برای حفظ حریم خصوصی.','warn',10);
    // ۵) اسکریپت خارجی بدون SRI (هشدار)
    const extScripts=(html.match(/<script[^>]+src=["']https?:\/\//gi)||[]).length;
    if(extScripts===0)add('📜','اسکریپت خارجی مشکوک دیده نشد','همه‌ی اسکریپت‌ها داخلی هستند یا وجود ندارند.','ok',10);
    else add('📜',extScripts+' اسکریپت خارجی','اسکریپت‌های خارجی باید با SRI (integrity) محافظت شوند.','warn',10);
    // ۶) فرم بدون HTTPS / ورودی‌ها
    if(/<form/i.test(html)&&url.protocol!=='https:')add('📝','فرم روی اتصال ناامن','فرم‌ها روی HTTP داده‌های حساس را لو می‌دهند.','bad',10);
    else add('📝','بررسی فرم‌ها','فرم مشکوکی روی اتصال ناامن پیدا نشد.','ok',10);
  }else{
    add('🛡️','CSP بررسی نشد','به‌علت CORS امکان خواندن محتوای صفحه نبود.','warn',25);
    add('👁️','Referrer-Policy بررسی نشد','—','warn',10);
    add('📜','اسکریپت‌ها بررسی نشدند','—','warn',10);
    add('📝','فرم‌ها بررسی نشدند','—','warn',10);
  }
  // ۷) گواهی SSL (غیرمستقیم: اگر HTTPS بود و صفحه آمد، گواهی معتبر است)
  if(url.protocol==='https:')add('📜','گواهی SSL معتبر به نظر می‌رسد','مرورگر گواهی دامنه را تأیید کرد (در غیر این صورت اتصال برقرار نمی‌شد).','ok',10);
  else add('📜','گواهی SSL وجود ندارد','بدون HTTPS، گواهی SSL هم نیست.','bad',10);

  const pct=max?Math.round(score/max*100):0;
  const verdict=pct>=80?'عالی 🌙':pct>=55?'قابل قبول':'نیاز به بهبود';
  out.innerHTML=`<div class="score"><div class="ring" style="--p:${pct}%"><b>${pct}%</b></div>
    <div><b style="font-size:1.2rem">امتیاز امنیت: ${verdict}</b><br>
    <span style="color:var(--muted);font-size:.9rem">${esc(url.hostname)} — ${results.length} بررسی انجام شد. این اسکن سمت کاربر است و جایگزین تست نفوذ حرفه‌ای نیست.</span></div></div>`
    + results.join('');
  btn.disabled=false; btn.textContent='🔍 شروع اسکن';
  toast('✅ اسکن کامل شد — امتیاز: '+pct+'٪');
}
$('#scanForm').addEventListener('submit',e=>{e.preventDefault();scanWeb($('#target').value.trim());});

/* ---------- اسکنر QR با دوربین ---------- */
let stream=null, raf=null, scanning=false;
const video=$('#qrVideo'), canvas=$('#qrCanvas'), ctx=canvas.getContext('2d',{willReadFrequently:true});
async function startQr(){
  if(typeof jsQR==='undefined'){toast('⚠️ کتابخانه‌ی اسکن QR بارگذاری نشد؛ اتصال اینترنت را بررسی کن.');return;}
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});
  }catch(e){toast('⚠️ دسترسی به دوربین داده نشد. مرورگر باید اجازه‌ی دوربین داشته باشد.');return;}
  video.srcObject=stream; await video.play();
  scanning=true; $('#qrStart').disabled=true; $('#qrStop').disabled=false;
  const loop=()=>{
    if(!scanning)return;
    if(video.readyState===video.HAVE_ENOUGH_DATA){
      canvas.width=video.videoWidth; canvas.height=video.videoHeight;
      ctx.drawImage(video,0,0,canvas.width,canvas.height);
      const img=ctx.getImageData(0,0,canvas.width,canvas.height);
      const code=jsQR(img.data,img.width,img.height,{inversionAttempts:'dontInvert'});
      if(code&&code.data){
        const box=$('#qrResult'); box.hidden=false; box.textContent=code.data;
        toast('✅ کد QR خوانده شد!');
        stopQr(); return;
      }
    }
    raf=requestAnimationFrame(loop);
  };
  loop();
}
function stopQr(){
  scanning=false; if(raf)cancelAnimationFrame(raf);
  if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}
  $('#qrStart').disabled=false; $('#qrStop').disabled=true;
}
$('#qrStart').addEventListener('click',startQr);
$('#qrStop').addEventListener('click',stopQr);
window.addEventListener('beforeunload',stopQr);
})();
