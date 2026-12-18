/* ============================================================
   سایه‌ی ماه — چت رمزنگاری‌شده + احراز هویت با جیمیل
   ------------------------------------------------------------
   امنیت:
   • رمز عبور هرگز به‌صورت متن ساده ذخیره نمی‌شود؛
     هش PBKDF2-SHA256 با ۲۱۰٬۰۰۰ دور + نمک تصادفی (Web Crypto)
   • پیام‌ها با AES-GCM-256 رمزنگاری می‌شوند؛ کلید از رمز عبور
     کاربر ساخته می‌شود و هرگز ذخیره/ارسال نمی‌شود (E2EE)
   • نشست (Session) با توکن تصادفی ۲۵۶ بیتی و انقضای خودکار
   • خروجی HTML همیشه Escape می‌شود (ضد XSS)
   • محدودیت طول پیام + مکث بین پیام‌ها (ضد اسپم)
   نکته: این نسخه روی GitHub Pages (استاتیک) اجرا می‌شود؛
   داده‌ها روی همان دستگاه کاربر ذخیره می‌شوند.
   برای چت چندکاربره‌ی واقعی بین‌المللی، راهنمای Firebase
   در README.md آمده است.
   ============================================================ */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const enc=new TextEncoder(), dec=new TextDecoder();
const LS={users:'sm_users_v2', session:'sm_session_v2', msgs:'sm_msgs_v2', theme:'sm_theme'};
/* کلید رمزنگاری فقط در sessionStorage همان تب نگه داشته می‌شود
   (با بستن تب پاک می‌شود) و رمز عبور هیچ‌جا ذخیره نمی‌شود. */
const KEY_SLOT='sm_key_v2';
const SESSION_TTL=24*60*60*1000; // ۲۴ ساعت
const MAX_MSG=1000, COOLDOWN=1200; // کاراکتر / میلی‌ثانیه
const ROOMS={public:'💬 اتاق عمومی', team:'🌙 اتاق تیم', ideas:'💡 ایده‌ها و پیشنهادها'};

/* ---------- ابزار رمزنگاری (Web Crypto) ---------- */
const b64buf=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const bufB64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
function randBytes(n){const a=new Uint8Array(n);crypto.getRandomValues(a);return a;}
async function pbkdf2(password,salt,iters){
  const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
  return crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:iters,hash:'SHA-256'},key,256);
}
async function hashPassword(pw,saltB64){return hex(await pbkdf2(pw,bufB64(saltB64),210000));}
async function msgKey(pw,saltB64){
  const bits=await pbkdf2(pw+'::sm-chat-key',bufB64(saltB64),100000);
  // extractable=true فقط برای نگه‌داشتن کلید در sessionStorage همان تب (نه در localStorage)
  return crypto.subtle.importKey('raw',bits,{name:'AES-GCM'},true,['encrypt','decrypt']);
}
async function encryptMsg(key,text){
  const iv=randBytes(12);
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(text));
  return {iv:b64buf(iv),ct:b64buf(ct)};
}
async function decryptMsg(key,m){
  const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:bufB64(m.iv)},key,bufB64(m.ct));
  return dec.decode(pt);
}

/* ---------- ذخیره‌سازی ---------- */
const store={
  get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
};
const getUsers=()=>store.get(LS.users,{});
const saveUsers=u=>store.set(LS.users,u);
const getMsgs=()=>store.get(LS.msgs,{});
const saveMsgs=m=>store.set(LS.msgs,m);

/* ---------- وضعیت نشست ---------- */
let current=null; // {user, key}
function session(){
  const s=store.get(LS.session,null);
  if(!s||Date.now()>s.exp) {localStorage.removeItem(LS.session);return null;}
  return s;
}
async function restoreSession(){
  const s=session(); if(!s) return;
  const u=getUsers()[s.gmail]; if(!u) return;
  const raw=sessionStorage.getItem(KEY_SLOT);
  if(!raw){localStorage.removeItem(LS.session);return;} // بدون کلید، نشست قفل می‌ماند
  const key=await crypto.subtle.importKey('raw',bufB64(raw),{name:'AES-GCM'},false,['encrypt','decrypt']);
  current={user:u, key};
  renderAll();
}
function saveKey(key){
  return crypto.subtle.exportKey('raw',key).then(b=>{sessionStorage.setItem(KEY_SLOT,b64buf(b));});
}

/* ---------- اعتبارسنجی ---------- */
const GMAIL_RE=/^[a-z0-9._%+-]+@(gmail|googlemail)\.com$/i;
function validGmail(g){return GMAIL_RE.test(g.trim().toLowerCase());}
function strength(pw){
  let s=0;
  if(pw.length>=8)s++; if(pw.length>=12)s++; if(/[A-Zآ-ی]/.test(pw)&&/[a-z]/.test(pw))s++;
  if(/\d/.test(pw))s++; if(/[^A-Za-z0-9آ-ی]/.test(pw))s++;
  return s; // ۰ تا ۵
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg){const t=$('#toast');if(!t)return;t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),3200);}
function showErr(id,msg){const e=$(id);if(!e)return;e.textContent=msg;e.style.display='block';}
function hideErr(id){const e=$(id);if(e)e.style.display='none';}

/* ---------- ثبت‌نام / ورود ---------- */
let mode='login';
function setMode(m){
  mode=m;
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.mode===m));
  $('#nameField').style.display=m==='register'?'block':'none';
  $('#name').required=m==='register';
  $('#authSubmit').textContent=m==='register'?'🌙 ساخت حساب و ورود به چت':'🔐 ورود به چت';
  hideErr('#authErr');
}
async function register(){
  const name=$('#name').value.trim(), gmail=$('#gmail').value.trim().toLowerCase(), pw=$('#password').value;
  if(name.length<2)return showErr('#authErr','نام باید حداقل ۲ حرف باشد.');
  if(!validGmail(gmail))return showErr('#authErr','فقط ایمیل جیمیل (@gmail.com) پذیرفته می‌شود.');
  if(pw.length<8)return showErr('#authErr','رمز عبور باید حداقل ۸ کاراکتر باشد.');
  const users=getUsers();
  if(users[gmail])return showErr('#authErr','این جیمیل قبلاً ثبت شده است؛ وارد شوید.');
  const salt=b64buf(randBytes(16));
  const hash=await hashPassword(pw,salt);
  users[gmail]={name,gmail,salt,hash,bio:'',createdAt:Date.now(),lastLogin:Date.now(),color:Math.floor(Math.random()*360)};
  saveUsers(users);
  await login(gmail,pw,true);
  toast('🌙 حساب ساخته شد! به خانواده‌ی سایه‌ی ماه خوش آمدی.');
}
async function login(gmail,pw,fresh){
  gmail=gmail.trim().toLowerCase();
  if(!validGmail(gmail))return showErr('#authErr','ایمیل معتبر جیمیل وارد کنید.');
  const u=getUsers()[gmail];
  if(!u)return showErr('#authErr','حسابی با این جیمیل پیدا نشد؛ ثبت‌نام کنید.');
  const hash=await hashPassword(pw,u.salt);
  if(hash!==u.hash)return showErr('#authErr','رمز عبور اشتباه است.');
  u.lastLogin=Date.now(); const users=getUsers(); users[gmail]=u; saveUsers(users);
  const key=await msgKey(pw,u.salt);
  await saveKey(key);
  // در نشست فقط شناسه و توکن تصادفی ذخیره می‌شود؛ رمز عبور هرگز ذخیره نمی‌شود
  store.set(LS.session,{gmail,exp:Date.now()+SESSION_TTL,token:hex(randBytes(32))});
  current={user:u,key};
  if(!fresh)toast('👋 خوش برگشتی، '+u.name+'!');
  renderAll();
}
function logout(){
  localStorage.removeItem(LS.session);
  sessionStorage.removeItem(KEY_SLOT);
  current=null; renderAll();
  toast('👋 از چت خارج شدی. پیام‌ها همچنان رمزنگاری‌شده باقی می‌مانند.');
}

/* ---------- رندر ---------- */
function initials(name){return name.trim().slice(0,2)||'🌙';}
function renderAll(){
  const gate=$('#authGate'), app=$('#chatApp'), side=$('#profilePanel');
  if(current){
    gate.style.display='none'; app.style.display='flex'; side.style.display='block';
    $('#pAvatar').textContent=initials(current.user.name);
    $('#pAvatar').style.background=`linear-gradient(135deg,hsl(${current.user.color},80%,55%),hsl(${(current.user.color+60)%360},80%,50%))`;
    $('#pName').textContent=current.user.name;
    $('#pGmail').textContent=current.user.gmail;
    $('#pBio').value=current.user.bio||'';
    $('#pJoined').textContent=new Date(current.user.createdAt).toLocaleDateString('fa-IR');
    $('#pLast').textContent=new Date(current.user.lastLogin).toLocaleDateString('fa-IR',{hour:'2-digit',minute:'2-digit'});
    renderUsers(); renderMessages();
  }else{
    gate.style.display='block'; app.style.display='none'; side.style.display='none';
  }
}
function renderUsers(){
  const users=Object.values(getUsers()).sort((a,b)=>b.lastLogin-a.lastLogin);
  $('#usersList').innerHTML=users.map(u=>
    `<div class="user-row"><div class="avatar sm" style="background:linear-gradient(135deg,hsl(${u.color},80%,55%),hsl(${(u.color+60)%360},80%,50%))">${esc(initials(u.name))}</div>
     <div style="flex:1;min-width:0"><div class="nm">${esc(u.name)} ${u.gmail===current.user.gmail?'<span style="color:var(--cyan);font-size:.75rem">(شما)</span>':''}</div>
     <div class="em">${esc(u.gmail)}</div></div>
     <span class="online-dot" title="فعال"></span></div>`).join('')||'<p class="empty">هنوز کاربری ثبت نشده است.</p>';
  $('#userCount').textContent=users.length;
}
async function renderMessages(){
  const room=$('#roomSel').value;
  const list=(getMsgs()[room]||[]);
  const box=$('#messages'); box.innerHTML='';
  $('#msgCount').textContent=list.length;
  if(!list.length){box.innerHTML='<div class="empty">🌙 هنوز پیامی در این اتاق نیست.<br>اولین پیام رمزنگاری‌شده را تو بنویس!</div>';return;}
  for(const m of list){
    let text='🔒 [پیام رمزنگاری‌شده]';
    try{text=await decryptMsg(current.key,m);}catch(e){text='🔒 [بازگشایی ناموفق — کلید این دستگاه در دسترس نیست]';}
    const div=document.createElement('div');
    div.className='msg'+(m.gmail===current.user.gmail?' me':'');
    div.innerHTML=`<div class="who"><b>${esc(m.name)}</b><time>${esc(m.time)}</time></div>
      <div class="txt">${esc(text)}</div>
      <div class="enc">🔐 AES-GCM-256 · رمزنگاری سرتاسری (E2EE)</div>`;
    box.appendChild(div);
  }
  box.scrollTop=box.scrollHeight;
}

/* ---------- ارسال پیام ---------- */
let lastSend=0;
async function send(){
  if(!current)return;
  const inp=$('#msgInput'); const text=inp.value.trim();
  if(!text)return;
  if(text.length>MAX_MSG)return toast('⚠️ پیام طولانی است (حداکثر '+MAX_MSG+' کاراکتر).');
  const now=Date.now();
  if(now-lastSend<COOLDOWN)return toast('⏳ کمی صبر کن... (ضد اسپم)');
  lastSend=now;
  const room=$('#roomSel').value;
  const all=getMsgs(); all[room]=all[room]||[];
  const encMsg=await encryptMsg(current.key,text);
  all[room].push({gmail:current.user.gmail,name:current.user.name,time:new Date().toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'}),...encMsg});
  saveMsgs(all);
  inp.value=''; renderMessages();
}

/* ---------- رویدادها ---------- */
function bind(){
  document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
  $('#password').addEventListener('input',e=>{
    const s=strength(e.target.value);
    const bar=$('#pwBar'); const colors=['#f87171','#f87171','#fbbf24','#a3e635','#34d399','#34d399'];
    bar.style.width=(s*20)+'%'; bar.style.background=colors[s];
  });
  $('#authForm').addEventListener('submit',async e=>{
    e.preventDefault(); hideErr('#authErr');
    const gmail=$('#gmail').value, pw=$('#password').value;
    if(mode==='register')await register(); else await login(gmail,pw);
  });
  $('#sendBtn').addEventListener('click',send);
  $('#msgInput').addEventListener('keydown',e=>{if(e.key==='Enter')send();});
  $('#roomSel').addEventListener('change',renderMessages);
  $('#logoutBtn').addEventListener('click',logout);
  $('#saveBio').addEventListener('click',()=>{
    if(!current)return;
    const users=getUsers(); users[current.user.gmail].bio=$('#pBio').value.trim().slice(0,200);
    saveUsers(users); current.user.bio=users[current.user.gmail].bio;
    toast('✅ پروفایل به‌روزرسانی شد.');
  });
  $('#clearBtn').addEventListener('click',()=>{
    if(!current)return;
    if(!confirm('همه‌ی پیام‌های این اتاق روی این دستگاه پاک شود؟'))return;
    const all=getMsgs(); all[$('#roomSel').value]=[]; saveMsgs(all); renderMessages();
    toast('🗑️ پیام‌های این اتاق پاک شدند.');
  });
  // منوی انتخاب تم
  const themeSel=$('#themeSel');
  if(themeSel){
    themeSel.value=localStorage.getItem(LS.theme)||'dark';
    themeSel.addEventListener('change',()=>{
      document.body.dataset.theme=themeSel.value==='dark'?'':themeSel.value;
      localStorage.setItem(LS.theme,themeSel.value);
    });
    if(themeSel.value!=='dark')document.body.dataset.theme=themeSel.value;
  }
  setMode('login');
  restoreSession();
}
document.addEventListener('DOMContentLoaded',bind);
})();
