/* سایه‌ی ماه — اسکریپت‌های عمومی سایت (بدون وابستگی خارجی) */
(function(){
'use strict';
/* typing effect */
const lines=["$ whoami","saye_mah_team — AI & Security Developers","$ ./run --project your-idea","loading creativity... done ✓","$ moonlight --status: shining"];
let li=0,ci=0,del=false;
const el=document.getElementById('typed');
function type(){
  if(!el)return;
  const line=lines[li];
  el.textContent=line.slice(0,ci);
  if(!del){ci++;if(ci>line.length){del=true;setTimeout(type,1600);return;}}
  else{ci--;if(ci===0){del=false;li=(li+1)%lines.length;}}
  setTimeout(type,del?18:42);
}
type();
/* reveal on scroll */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');io.unobserve(e.target);}}),{threshold:.12});
document.querySelectorAll('.reveal').forEach(x=>io.observe(x));
/* skill bars + counters */
const io2=new IntersectionObserver(es=>es.forEach(e=>{
  if(!e.isIntersecting)return;
  e.target.querySelectorAll('.bar-fill').forEach(b=>b.style.width=b.dataset.w+'%');
  e.target.querySelectorAll('.count').forEach(c=>{
    let n=0;const to=+c.dataset.to;const t=setInterval(()=>{n++;c.textContent=n;if(n>=to)clearInterval(t);},28);
  });
  io2.unobserve(e.target);
}),{threshold:.3});
document.querySelectorAll('#skills .reveal').forEach(x=>io2.observe(x));
/* mobile menu */
const burger=document.getElementById('burger'), navLinks=document.getElementById('navLinks');
if(burger&&navLinks){
  burger.addEventListener('click',()=>navLinks.classList.toggle('open'));
  navLinks.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>navLinks.classList.remove('open')));
}
/* contact via gmail (mailto) */
const form=document.getElementById('contactForm');
if(form)form.addEventListener('submit',e=>{
  e.preventDefault();
  const name=document.getElementById('cname').value.trim(),
        email=document.getElementById('cemail').value.trim(),
        subject=document.getElementById('csubject').value,
        msg=document.getElementById('cmessage').value.trim();
  if(name.length<2||msg.length<5)return;
  const body=encodeURIComponent(`نام: ${name}\nایمیل: ${email}\nموضوع: ${subject}\n\nپیام:\n${msg}`);
  window.location.href=`mailto:wolftnt319@gmail.com?subject=${encodeURIComponent('پروژه جدید: '+subject+' — '+name)}&body=${body}`;
});
})();
