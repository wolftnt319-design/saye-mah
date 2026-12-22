/* ============================================================
   جنگ موشکی — بازی سه‌بعدی سوم‌شخص
   ------------------------------------------------------------
   • چهار جزیره با چهار قلعه + جزیره‌ی جایزه در وسط
   • کنترل سوم‌شخص روی جزیره‌ی خودمان
   • اقتصاد: کارگر / مهندس / کارشناس → درآمد و سرعت ساخت
   • پدافندهای چندطبقه (توپ، SAM، لیزر، ریل‌گان)
   • موشک‌های چندطبقه + نقشه‌ی حمله‌ی هوایی
   • هوش مصنوعی برای قلعه‌های دشمن
   • گنبد محافظتی هنگام نابودی برای فرصت تعمیر
   • کیفیت خودکار برای سیستم‌های ضعیف و قوی
   بدون هیچ وابستگی شبکه‌ای؛ Three.js محلی و صدای سنتزشده.
   ============================================================ */
import './audio.js';
import * as THREE from './vendor/three.module.js';

const AU = window.SM_AUDIO || { play() {}, unlock() {}, setMuted() {}, get muted() { return false; } };
const $ = id => document.getElementById(id);
// تشخیص دستگاه لمسی (اندروید/تبلت) — برای کنترل لمسی و کیفیت پایین‌تر
const TOUCH_DEVICE = ('ontouchstart' in window) || ((navigator.maxTouchPoints || 0) > 0);
const clamp = THREE.MathUtils.clamp;
const rand = (a, b) => a + Math.random() * (b - a);
const UP = new THREE.Vector3(0, 1, 0);

/* ============================================================
   پیکربندی جهان
   ============================================================ */
const ISLANDS = [
  { x: -120, z: 120, team: 0, name: 'قلعه‌ی شما' },
  { x: 120, z: 120, team: 1, name: 'قلعه‌ی قرمز' },
  { x: 120, z: -120, team: 2, name: 'قلعه‌ی کهربایی' },
  { x: -120, z: -120, team: 3, name: 'قلعه‌ی بنفش' }
];
const CENTER = { x: 0, z: 0, r: 9 };
const GROUND_Y = 2.2;
const ISLAND_R = 44;          // شعاع موثر جزیره (برای منطق بازی)
const ISLAND_HALF = 44;       // نصف ضلع جزیره‌ی مربعی
const PAD = 30;
const CASTLE_HP = 1200;
const TEAM_COLORS = [0x34e0f0, 0xfb7185, 0xfbbf24, 0xa78bfa];
const TEAM_CSS = ['#34e0f0', '#fb7185', '#fbbf24', '#a78bfa'];

const UNITS = [
  { id: 'worker', name: 'کارگر', icon: '👷', base: 100, income: 0.8, build: 0.05, desc: '+۰٫۸ درآمد/ثانیه · +۵٪ سرعت ساخت' },
  { id: 'engineer', name: 'مهندس', icon: '🧑‍🏭', base: 250, income: 1.5, build: 0.12, desc: '+۱٫۵ درآمد/ثانیه · +۱۲٪ سرعت ساخت' },
  { id: 'specialist', name: 'کارشناس', icon: '🧑‍🚀', base: 600, income: 3.5, build: 0.08, desc: '+۳٫۵ درآمد/ثانیه · باز کردن موشک‌های سنگین' }
];
const DEFENSES = [
  { id: 'turret', name: 'توپ دفاعی', icon: '🔫', cost: 150, range: 62, dmg: 9, rate: 2.2, type: 'bullet', pspeed: 130, hp: 100, color: 0x94a3b8, desc: 'تیر سریع و ارزان' },
  { id: 'sam', name: 'موشک‌انداز پدافند', icon: '🎯', cost: 350, range: 95, dmg: 34, rate: 0.55, type: 'missile', pspeed: 78, hp: 120, color: 0x34d399, desc: 'موشک شیاردار ضدموشک' },
  { id: 'laser', name: 'لیزر پدافندی', icon: '🔆', cost: 700, range: 82, dmg: 60, rate: 0.8, type: 'beam', pspeed: 0, hp: 120, color: 0x34e0f0, desc: 'پرتوی فوری و دقیق' },
  { id: 'railgun', name: 'ریل‌گان', icon: '⚡', cost: 1200, range: 120, dmg: 120, rate: 0.3, type: 'rail', pspeed: 260, hp: 140, color: 0xc084fc, desc: 'شکننده‌ی پرتاپ‌های سنگین' }
];
const STRUCTS = [
  { id: 'silo', name: 'سیلوی موشک', icon: '🛰️', cost: 400, max: 3, hp: 160, color: 0x7dd3fc, desc: 'ظرفیت شلیک +۲ و کولداون کمتر' },
  { id: 'repair', name: 'کارگاه تعمیر', icon: '🔧', cost: 300, max: 2, hp: 160, color: 0xfbbf24, desc: 'قلعه را آهسته ترمیم می‌کند' },
  { id: 'tower', name: 'برج دیده‌بانی', icon: '🗼', cost: 450, max: 2, hp: 150, color: 0xa5b4fc, desc: 'برد همه‌ی پدافندها +۹٪' },
  { id: 'market', name: 'بازار', icon: '🏪', cost: 350, max: 2, hp: 150, color: 0xfca5a5, desc: 'درآمد +۱٫۴ سکه/ثانیه' },
  { id: 'factory', name: 'کارخانه', icon: '🏭', cost: 500, max: 2, hp: 170, color: 0xfdba74, desc: 'سرعت ساخت‌وساز +۱۲٪' }
];
const MISSILES = [
  { id: 0, name: 'موشک سبک', cost: 40, dmg: 130, hp: 22, speed: 1.0, size: 0.8, blast: 7, color: 0x9ad1ff, req: null },
  { id: 1, name: 'موشک متوسط', cost: 90, dmg: 280, hp: 48, speed: 0.92, size: 1.0, blast: 10, color: 0x7dd3fc, req: null },
  { id: 2, name: 'موشک سنگین', cost: 180, dmg: 560, hp: 95, speed: 0.82, size: 1.25, blast: 14, color: 0xfbbf24, req: { unit: 'specialist', n: 1 } },
  { id: 3, name: 'موشک استراتژیک', cost: 350, dmg: 1050, hp: 170, speed: 0.72, size: 1.5, blast: 19, color: 0xfb7185, req: { unit: 'specialist', n: 3 } }
];
/* سطوح سختی: روی درآمد، تکرار حمله و پول اولیه‌ی دشمن اثر می‌گذارد */
const DIFFS = {
  easy:   { name: 'آسان',  aiIncome: 1.5, aiAtk: 1.4,  aiMoney: 300, start: 750, desc: 'مناسب آشنایی با بازی' },
  normal: { name: 'متوسط', aiIncome: 2.2, aiAtk: 1.0,  aiMoney: 420, start: 550, desc: 'تعادل منصفانه' },
  hard:   { name: 'سخت',   aiIncome: 3.3, aiAtk: 0.7,  aiMoney: 600, start: 420, desc: 'دشمن‌های تهاجمی' }
};
const BUILD_TIME = { defense: 5, struct: 7 };
const REPAIR_TIME = 40;
const CENTER_REWARD = 250;
const CENTER_RESPAWN = 25;

/* ============================================================
   تنظیمات و ذخیره‌سازی
   ============================================================ */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const G = {
  started: false, paused: false, over: false,
  diff: store.get('sm_game_diff', 'normal'),
  money: 500, coins: 0, units: { worker: 0, engineer: 0, specialist: 0 },
  castles: [], defenses: [], structs: [], missiles: [], shots: [], beams: [],
  center: { hp: 250, max: 250, alive: true, timer: 0, mesh: null, pos: new THREE.Vector3(CENTER.x, GROUND_Y, CENTER.z) },
  player: null, keys: {},
  camYaw: 0.0, camPitch: 0.42, camDist: 27, shake: 0,
  tier: 0, salvo: 3, cooldown: 0, silos: 0,
  time: 0, launched: 0, kills: 0,
  quality: 'auto', qLevel: 1, sound: true,
  placeMode: null, ghost: null, ghostOk: false,
  mapOpen: false, target: new THREE.Vector3(120, GROUND_Y, 120),
  stats: { launched: 0, coins: 0 },
  best: store.get('sm_game_best', {}),
  settings: store.get('sm_game_settings', { quality: 'auto', sound: true })
};
G.quality = ['low', 'medium', 'high', 'auto'].includes(G.settings.quality) ? G.settings.quality : 'auto';
G.sound = G.settings.sound !== false;
if (!DIFFS[G.diff]) G.diff = 'normal';
G.money = DIFFS[G.diff].start;

function saveSettings() { store.set('sm_game_settings', { quality: G.quality, sound: G.sound }); }
function toast(msg, cls) {
  const t = $('gmToast');
  t.textContent = msg;
  t.className = 'gm-toast show' + (cls ? ' ' + cls : '');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2600);
}
const fmt = n => Math.floor(n).toLocaleString('fa-IR');

/* ============================================================
   راه‌اندازی Three.js
   ============================================================ */
const canvas = $('gmCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04060e);
scene.fog = new THREE.Fog(0x04060e, 200, 640);
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 1600);

const hemi = new THREE.HemisphereLight(0x8fb8ff, 0x1a1030, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d8, 1.65);
sun.position.set(140, 190, 80);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -260; sun.shadow.camera.right = 260;
sun.shadow.camera.top = 260; sun.shadow.camera.bottom = -260;
sun.shadow.camera.far = 600;
sun.shadow.bias = -0.0006;
scene.add(sun);
// نور پر کننده‌ی نرم از طرف مخالف تا سایه‌ها کاملاً سیاه نشوند
const fill = new THREE.DirectionalLight(0x6f8fd8, 0.45);
fill.position.set(-160, 90, -120);
scene.add(fill);

/* ---------- آسمان ---------- */
{
  const skyGeo = new THREE.SphereGeometry(900, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x0a1430) }, mid: { value: new THREE.Color(0x0a0f24) }, bot: { value: new THREE.Color(0x04060e) } },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot;
      void main(){ float h=normalize(vP).y; vec3 c = h>0.0 ? mix(mid,top,smoothstep(0.0,0.55,h)) : mix(mid,bot,smoothstep(0.0,-0.3,h));
      gl_FragColor=vec4(c,1.0); }`
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));
}

/* ---------- ستاره‌ها و ماه ---------- */
{
  const N = 800, pos = new Float32Array(N * 3), sz = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = rand(0, Math.PI * 2), e = rand(0.04, 1.45), r = 840;
    pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    pos[i * 3 + 1] = Math.sin(e) * r;
    pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    sz[i] = rand(0.8, 2.6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uT: { value: 0 } },
    vertexShader: 'attribute float aSize; varying float vA; uniform float uT;\n' +
      'void main(){ vA=0.55+0.45*sin(uT*2.0+position.x*0.1); vec4 mv=modelViewMatrix*vec4(position,1.0);\n' +
      ' gl_PointSize=aSize; gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying float vA;\n' +
      'void main(){ vec2 c=gl_PointCoord-0.5; float d=length(c);\n' +
      ' float a=smoothstep(0.5,0.04,d)*vA; gl_FragColor=vec4(1.0,0.97,0.9,a); }'
  });
  const stars = new THREE.Points(g, m);
  stars.frustumCulled = false;
  scene.add(stars);
  G.starMat = m;
  // ماه
  const moon = new THREE.Mesh(new THREE.CircleGeometry(38, 40),
    new THREE.MeshBasicMaterial({ color: 0xf4f0dd, fog: false }));
  moon.position.set(-330, 300, -520);
  moon.lookAt(0, 0, 0);
  scene.add(moon);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(74, 40),
    new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.16, fog: false, depthWrite: false }));
  glow.position.copy(moon.position).multiplyScalar(1.001);
  glow.lookAt(0, 0, 0);
  scene.add(glow);
}

/* ---------- آب ---------- */
let waterMat;
{
  const geo = new THREE.PlaneGeometry(1000, 1000, 96, 96);
  waterMat = new THREE.ShaderMaterial({
    transparent: true, fog: false,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0x062a44) },
      uShallow: { value: new THREE.Color(0x0e5f86) },
      uSky: { value: new THREE.Color(0x9fd8ff) },
      uFog: { value: new THREE.Color(0x04060e) },
      uIslands: { value: ISLANDS.map(i => new THREE.Vector4(i.x, i.z, ISLAND_HALF + 2.5, 0)) }
    },
    vertexShader: `uniform float uTime; varying vec2 vUv; varying float vH; varying vec3 vW;
      void main(){ vUv=uv; vec3 p=position;
        float w = sin(p.x*0.045+uTime*0.9)*0.55 + cos(p.y*0.05+uTime*0.7)*0.55 + sin((p.x+p.y)*0.02+uTime*0.45)*0.75;
        p.z += w; vH=w; vec4 wp=modelMatrix*vec4(p,1.0); vW=wp.xyz;
        gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uFog;
      uniform vec4 uIslands[4];
      varying vec2 vUv; varying float vH; varying vec3 vW;
      float rectDist(vec2 p, vec4 r){ vec2 d=abs(p-r.xy)-vec2(r.z); return max(d.x,d.y); }
      void main(){
        float t=smoothstep(-2.6,2.6,vH);
        vec3 c=mix(uDeep,uShallow,t);
        // کف ساحلی دور جزیره‌ها
        float foam=0.0;
        for(int i=0;i<4;i++){
          float rd=rectDist(vW.xz,uIslands[i]);
          foam=max(foam, smoothstep(2.6,0.2,rd));
        }
        c=mix(c,vec3(0.75,0.92,1.0),foam*0.55);
        float d=length(vW-cameraPosition);
        c=mix(c,uFog,smoothstep(180.0,520.0,d));
        float sp=sin(vUv.x*520.0)*sin(vUv.y*520.0);
        c+=uSky*0.05*smoothstep(0.93,1.0,sp);
        gl_FragColor=vec4(c,0.94); }`
  });
  const water = new THREE.Mesh(geo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0;
  scene.add(water);
}

/* ============================================================
   ذرات (دود و آتش)
   ============================================================ */
function makeDotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
class Particles {
  constructor(max) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.baseA = new Float32Array(max);
    this.baseS = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uMap: { value: makeDotTexture() } },
      vertexShader: `attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
        varying vec3 vC; varying float vA;
        void main(){ vC=aColor; vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0);
          gl_PointSize=aSize*(240.0/max(1.0,-mv.z)); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D uMap; varying vec3 vC; varying float vA;
        void main(){ vec4 t=texture2D(uMap,gl_PointCoord); float a=t.a*vA; if(a<0.012) discard;
          gl_FragColor=vec4(vC,a); }`
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.geo = geo;
    geo.setDrawRange(0, 0);
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, life, size, r, g, b, grav, drag, alpha) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 3] = r; this.col[i * 3 + 1] = g; this.col[i * 3 + 2] = b;
    this.life[i] = life; this.maxLife[i] = life;
    this.baseS[i] = size; this.size[i] = size;
    this.baseA[i] = alpha == null ? 0.8 : alpha; this.alpha[i] = this.baseA[i];
    this.grav[i] = grav || 0; this.drag[i] = drag == null ? 0.6 : drag;
  }
  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        const j = --this.n;
        if (i !== j) {
          for (let k = 0; k < 3; k++) {
            this.pos[i * 3 + k] = this.pos[j * 3 + k];
            this.vel[i * 3 + k] = this.vel[j * 3 + k];
            this.col[i * 3 + k] = this.col[j * 3 + k];
          }
          this.life[i] = this.life[j]; this.maxLife[i] = this.maxLife[j];
          this.baseS[i] = this.baseS[j]; this.size[i] = this.size[j];
          this.baseA[i] = this.baseA[j]; this.alpha[i] = this.alpha[j];
          this.grav[i] = this.grav[j]; this.drag[i] = this.drag[j];
        }
        continue;
      }
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i * 3] *= d; this.vel[i * 3 + 2] *= d;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const f = this.life[i] / this.maxLife[i];
      this.alpha[i] = this.baseA[i] * f;
      this.size[i] = this.baseS[i] * (0.6 + 0.7 * (1 - f));
      i++;
    }
    this.geo.setDrawRange(0, this.n);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
  }
  setMax(n) { if (n < this.max) { this.n = Math.min(this.n, n); this.max = n; } }
}
let particles = null;

/* ============================================================
   سازنده‌های مدل
   ============================================================ */
/* ---------- بافت‌های رویه‌ای (Procedural) ---------- */
function makeTexture(base, light, dark, n = 1100, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, size, size);
  const b = new THREE.Color(base), l = new THREE.Color(light), d = new THREE.Color(dark), t = new THREE.Color();
  for (let i = 0; i < n; i++) {
    t.copy(Math.random() < 0.5 ? d : l).lerp(b, Math.random() * 0.6);
    x.fillStyle = '#' + t.getHexString();
    x.globalAlpha = 0.2 + Math.random() * 0.5;
    const r = 0.8 + Math.random() * 4.2;
    x.beginPath(); x.arc(Math.random() * size, Math.random() * size, r, 0, 6.283); x.fill();
  }
  x.globalAlpha = 1;
  const tx = new THREE.CanvasTexture(c);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
}
const TEX = {
  grass: makeTexture('#2f7a45', '#57b46a', '#1d5230', 1500),
  rock: makeTexture('#333d5c', '#5b6a8e', '#1b2338', 1300),
  cement: makeTexture('#93a1b8', '#c2cde0', '#6a7690', 900),
  path: makeTexture('#7d6a4f', '#a89272', '#54462f', 800)
};
TEX.grass.repeat.set(6, 6);
TEX.rock.repeat.set(3, 3);
TEX.cement.repeat.set(4, 4);
TEX.path.repeat.set(1, 6);

const MAT = {
  rock: new THREE.MeshStandardMaterial({ map: TEX.rock, color: 0x9aa6c4, roughness: 0.95, flatShading: true }),
  rockDark: new THREE.MeshStandardMaterial({ color: 0x1d2740, roughness: 0.95, flatShading: true }),
  grass: new THREE.MeshStandardMaterial({ map: TEX.grass, color: 0x8fd6a0, roughness: 0.92, flatShading: true }),
  ground: new THREE.MeshStandardMaterial({ map: TEX.grass, color: 0x7cc490, roughness: 0.9, flatShading: true }),
  cement: new THREE.MeshStandardMaterial({ map: TEX.cement, color: 0xaab8d0, roughness: 0.85, flatShading: true }),
  cementTop: new THREE.MeshStandardMaterial({ map: TEX.cement, color: 0xd4deef, roughness: 0.78, flatShading: true }),
  path: new THREE.MeshStandardMaterial({ map: TEX.path, color: 0xb9a888, roughness: 0.95, flatShading: true }),
  foam: new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.35, depthWrite: false }),
  dark: new THREE.MeshStandardMaterial({ color: 0x141b30, roughness: 0.9, flatShading: true }),
  steel: new THREE.MeshStandardMaterial({ color: 0x6b7a99, roughness: 0.5, metalness: 0.6, flatShading: true }),
  gold: new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.8, emissive: 0x7a5200, emissiveIntensity: 0.4 }),
  scaffold: new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.8, flatShading: true }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.95, flatShading: true }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x2f8a52, roughness: 0.9, flatShading: true }),
  leaf2: new THREE.MeshStandardMaterial({ color: 0x49a863, roughness: 0.9, flatShading: true }),
  bush: new THREE.MeshStandardMaterial({ color: 0x2c7a4a, roughness: 0.92, flatShading: true }),
  flower: new THREE.MeshStandardMaterial({ color: 0xff8fb5, roughness: 0.6, emissive: 0x5a1f36, emissiveIntensity: 0.35 }),
  shore: new THREE.MeshStandardMaterial({ color: 0x4a5678, roughness: 0.95, flatShading: true })
};
function mesh(geo, mat, x, y, z, shadow) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x || 0, y || 0, z || 0);
  if (shadow !== false) { m.castShadow = true; m.receiveShadow = true; }
  return m;
}

/* ---------- قاب مستطیل مسطح (حلقه) ---------- */
function rectFrameGeo(half, w) {
  const s = new THREE.Shape();
  s.moveTo(-half, -half); s.lineTo(half, -half); s.lineTo(half, half); s.lineTo(-half, half); s.closePath();
  const ih = Math.max(0.1, half - w);
  const hole = new THREE.Path();
  hole.moveTo(-ih, -ih); hole.lineTo(ih, -ih); hole.lineTo(ih, ih); hole.lineTo(-ih, ih); hole.closePath();
  s.holes.push(hole);
  return new THREE.ShapeGeometry(s, 4);
}

/* ---------- جزیره‌ی مربعی سرسبز ---------- */
function makeIsland(x, z, team) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const H = ISLAND_HALF;
  const circ = H * Math.SQRT2;

  // بدنه‌ی صخره‌ای مربعی (هرم مقطوع) که زیر آب می‌رود
  const rock = mesh(new THREE.CylinderGeometry(circ, circ * 1.3, 12, 4, 1), MAT.rock, 0, GROUND_Y - 6, 0);
  rock.rotation.y = Math.PI / 4;
  g.add(rock);
  // لبه‌ی صخره‌ای روی سطح آب
  g.add(mesh(new THREE.BoxGeometry(H * 2 + 4, 1.6, H * 2 + 4), MAT.shore, 0, GROUND_Y - 0.8, 0));
  // کف چمن
  g.add(mesh(new THREE.BoxGeometry(H * 2, 1.6, H * 2), MAT.grass, 0, GROUND_Y - 0.8, 0));
  // کفودی در خط آب
  const foam = new THREE.Mesh(rectFrameGeo(H + 2.8, 1.6), MAT.foam);
  foam.rotation.x = -Math.PI / 2; foam.position.y = 2.0; foam.renderOrder = 2;
  g.add(foam);
  // لبه‌ی سیمانی دور جزیره
  const rim = new THREE.Mesh(rectFrameGeo(H - 1.4, 2.2), MAT.cement);
  rim.rotation.x = -Math.PI / 2; rim.position.y = GROUND_Y + 0.06; rim.receiveShadow = true;
  g.add(rim);
  // سکوی سیمانی مربعی زیر قلعه (با زبانه‌ی دورتادور)
  g.add(mesh(new THREE.BoxGeometry(PAD + 3.4, 0.5, PAD + 3.4), MAT.cement, 0, GROUND_Y + 0.25, 0));
  g.add(mesh(new THREE.BoxGeometry(PAD, 0.7, PAD), MAT.cementTop, 0, GROUND_Y + 0.6, 0));
  // مسیر کوبیده‌شده از درگاه قلعه تا لبه‌ی جزیره
  const p0 = PAD / 2 + 1.6, p1 = H - 3.2;
  g.add(mesh(new THREE.BoxGeometry(3.6, 0.16, p1 - p0), MAT.path, 0, GROUND_Y + 0.14, p0 + (p1 - p0) / 2));
  // صخره‌های کوچک کنار سکو و لبه
  for (let i = 0; i < 6; i++) {
    const a = rand(0, Math.PI * 2), r = rand(H - 9, H - 4);
    g.add(mesh(new THREE.DodecahedronGeometry(rand(0.5, 1.1), 0), MAT.shore,
      Math.cos(a) * r, GROUND_Y + 0.35, Math.sin(a) * r));
  }
  scene.add(g);
  return g;
}

/* ---------- چمن، درخت و گل: Instanced برای کارایی ---------- */
function buildDecor() {
  const H = ISLAND_HALF;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
        p = new THREE.Vector3(), s = new THREE.Vector3();
  const grass = [], trees = [], rocks = [], bushes = [], flowers = [];

  for (const isl of ISLANDS) {
    for (let i = 0; i < 210; i++) {
      const lx = rand(-H + 3, H - 3), lz = rand(-H + 3, H - 3);
      if (Math.max(Math.abs(lx), Math.abs(lz)) > H - 4) continue;
      if (Math.hypot(lx, lz) < PAD / 2 + 5) continue;                 // روی سکو نیاید
      if (lz > PAD / 2 + 2 && Math.abs(lx) < 4.5) continue;           // روی مسیر نیاید
      const x = isl.x + lx, z = isl.z + lz;
      const pick = Math.random();
      if (pick < 0.62) grass.push([x, z]);
      else if (pick < 0.70) trees.push([x, z]);
      else if (pick < 0.80) bushes.push([x, z]);
      else if (pick < 0.90) flowers.push([x, z]);
      else rocks.push([x, z]);
    }
    // چند درخت ثابت در گوشه‌ها
    trees.push([isl.x - H + 9, isl.z - H + 9], [isl.x + H - 9, isl.z + H - 9]);
  }

  const put = (meshObj, list, yFn, sFn, rFn) => {
    list.forEach(([x, z], i) => {
      p.set(x, yFn(x, z), z);
      e.set(0, rFn(x, z), 0); q.setFromEuler(e);
      const sc = sFn(x, z); s.set(sc[0], sc[1], sc[2]);
      m.compose(p, q, s);
      meshObj.setMatrixAt(i, m);
    });
    meshObj.instanceMatrix.needsUpdate = true;
    meshObj.count = list.length;
    scene.add(meshObj);
  };

  // چمن
  put(new THREE.InstancedMesh(new THREE.ConeGeometry(0.3, 1.25, 5), MAT.leaf2, Math.max(1, grass.length)),
    grass, () => GROUND_Y + 0.55, () => [rand(0.7, 1.6), rand(0.8, 1.8), rand(0.7, 1.6)], () => rand(0, 6.28));
  // درخت: تنه و تاج
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 2.4, 6), MAT.trunk, Math.max(1, trees.length));
  const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(1.7, 3.4, 7), MAT.leaf, Math.max(1, trees.length));
  trees.forEach(([x, z], i) => {
    const sc = rand(0.85, 1.5);
    p.set(x, GROUND_Y + 1.2 * sc, z); e.set(0, rand(0, 6.28), 0); q.setFromEuler(e); s.set(sc, sc, sc);
    m.compose(p, q, s); trunk.setMatrixAt(i, m);
    p.set(x, GROUND_Y + (2.4 + 1.5) * sc, z);
    m.compose(p, q, s); crown.setMatrixAt(i, m);
  });
  trunk.count = crown.count = trees.length;
  trunk.instanceMatrix.needsUpdate = crown.instanceMatrix.needsUpdate = true;
  trunk.castShadow = crown.castShadow = true;
  scene.add(trunk, crown);
  // صخرهای چمن‌زار
  put(new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.8, 0), MAT.shore, Math.max(1, rocks.length)),
    rocks, () => GROUND_Y + 0.3, () => [rand(0.5, 1.5), rand(0.4, 1), rand(0.5, 1.5)], () => rand(0, 6.28));
  // بوته‌ها
  put(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.75, 0), MAT.bush, Math.max(1, bushes.length)),
    bushes, () => GROUND_Y + 0.5, () => { const k = rand(0.7, 1.4); return [k, k * 0.8, k]; }, () => rand(0, 6.28));
  // گل‌ها
  put(new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 5), MAT.flower, Math.max(1, flowers.length)),
    flowers, () => GROUND_Y + 0.28, () => { const k = rand(0.7, 1.4); return [k, k, k]; }, () => 0);
}

/* ---------- قلعه ---------- */
function makeCastle(team) {
  const color = TEAM_COLORS[team];
  const stone = new THREE.MeshStandardMaterial({ color: 0x3b4767, roughness: 0.85, flatShading: true });
  const trim = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.4, emissive: color, emissiveIntensity: 0.25 });
  const g = new THREE.Group();
  const keep = mesh(new THREE.BoxGeometry(18, 15, 18), stone, 0, 7.5 + 0.7, 0);
  g.add(keep);
  // دیواره‌ی بالای قلعه (باریک‌تر)
  g.add(mesh(new THREE.BoxGeometry(19.4, 1.6, 19.4), trim, 0, 15.6, 0));
  // مردون‌ها (merlon)
  for (let i = -1.5; i <= 1.5; i++) {
    g.add(mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), stone, i * 4.4, 17.1, 9.2));
    g.add(mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), stone, i * 4.4, 17.1, -9.2));
    g.add(mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), stone, 9.2, 17.1, i * 4.4));
    g.add(mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), stone, -9.2, 17.1, i * 4.4));
  }
  // برج‌های گوشه
  const towers = [];
  [[-9.4, -9.4], [9.4, -9.4], [9.4, 9.4], [-9.4, 9.4]].forEach(([tx, tz]) => {
    const t = new THREE.Group();
    t.add(mesh(new THREE.CylinderGeometry(2.7, 3.2, 21, 10), stone, 0, 10.5, 0));
    t.add(mesh(new THREE.CylinderGeometry(3.1, 3.1, 1.1, 10), trim, 0, 21.2, 0));
    t.add(mesh(new THREE.ConeGeometry(3.6, 4.4, 10), new THREE.MeshStandardMaterial({ color: 0x22304f, roughness: 0.8, flatShading: true }), 0, 23.9, 0));
    t.position.set(tx, 0.7, tz);
    g.add(t); towers.push(t);
  });
  // درگاه
  g.add(mesh(new THREE.BoxGeometry(4.4, 6, 1.2), MAT.dark, 0, 3.7, 9.2));
  g.add(mesh(new THREE.BoxGeometry(5.2, 1, 1.4), trim, 0, 7, 9.2));
  // پرچم
  const pole = mesh(new THREE.CylinderGeometry(0.14, 0.14, 7, 6), MAT.steel, 0, 20.5, 0);
  const flag = mesh(new THREE.PlaneGeometry(4.2, 2.4), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.5 }), 2.2, 22.4, 0, false);
  g.add(pole, flag);
  // نوار جان
  const bar = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.1), new THREE.MeshBasicMaterial({ color: 0x0b1226, transparent: true, opacity: 0.85, depthTest: false }));
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.1), new THREE.MeshBasicMaterial({ color, depthTest: false }));
  bg.renderOrder = 998; fg.renderOrder = 999;
  fg.position.z = 0.01;
  bar.add(bg, fg);
  bar.position.y = 27;
  g.add(bar);
  return { group: g, flag, bar, barFill: fg, towers };
}

/* ---------- پدافند ---------- */
function makeDefenseMesh(kind, team) {
  const def = DEFENSES.find(d => d.id === kind);
  const color = def.color;
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x39435f, roughness: 0.7, flatShading: true });
  const accMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.5, emissive: color, emissiveIntensity: 0.35 });
  g.add(mesh(new THREE.CylinderGeometry(2.4, 2.9, 1.4, 8), baseMat, 0, 0.7, 0));
  const head = new THREE.Group();
  if (kind === 'turret') {
    head.add(mesh(new THREE.BoxGeometry(2.6, 1.6, 2.6), accMat, 0, 0.6, 0));
    const barrel = mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.6, 8), baseMat, 0, 0.8, 2.4);
    barrel.rotation.x = Math.PI / 2;
    head.add(barrel);
    head.position.y = 1.6;
  } else if (kind === 'sam') {
    head.add(mesh(new THREE.BoxGeometry(3.2, 1.8, 3.2), accMat, 0, 0.7, 0));
    for (let i = 0; i < 4; i++) {
      const tube = mesh(new THREE.CylinderGeometry(0.42, 0.42, 3.4, 8), baseMat, (i % 2) * 1.2 - 0.6, 1.9, Math.floor(i / 2) * 1.2 - 0.6);
      tube.rotation.x = -Math.PI / 4;
      head.add(tube);
    }
    head.position.y = 1.6;
  } else if (kind === 'laser') {
    head.add(mesh(new THREE.CylinderGeometry(0.9, 1.3, 2.4, 8), baseMat, 0, 1.2, 0));
    const crystal = mesh(new THREE.OctahedronGeometry(1.15, 0), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2, roughness: 0.2 }), 0, 3.4, 0);
    head.add(crystal);
    head.userData.crystal = crystal;
    head.position.y = 1.4;
  } else if (kind === 'railgun') {
    head.add(mesh(new THREE.BoxGeometry(2.2, 1.4, 2.2), accMat, 0, 0.6, 0));
    const r1 = mesh(new THREE.BoxGeometry(0.5, 0.5, 7.5), baseMat, -0.8, 1.6, 1.2);
    const r2 = mesh(new THREE.BoxGeometry(0.5, 0.5, 7.5), baseMat, 0.8, 1.6, 1.2);
    head.add(r1, r2);
    for (let i = 0; i < 3; i++) head.add(mesh(new THREE.TorusGeometry(1.05, 0.16, 6, 12), accMat, 0, 1.6, -1 + i * 1.6));
    head.position.y = 1.4;
  }
  g.add(head);
  g.userData.head = head;
  return g;
}

/* ---------- سازه‌ها ---------- */
function makeStructMesh(kind) {
  const st = STRUCTS.find(s => s.id === kind);
  const g = new THREE.Group();
  const accMat = new THREE.MeshStandardMaterial({ color: st.color, roughness: 0.4, metalness: 0.5, emissive: st.color, emissiveIntensity: 0.3 });
  const wall = new THREE.MeshStandardMaterial({ color: 0x4a5678, roughness: 0.8, flatShading: true });
  if (kind === 'silo') {
    g.add(mesh(new THREE.CylinderGeometry(2.6, 3, 1.2, 10), MAT.steel, 0, 0.6, 0));
    g.add(mesh(new THREE.CylinderGeometry(1.7, 1.7, 6.5, 10), accMat, 0, 4.2, 0));
    g.add(mesh(new THREE.ConeGeometry(1.9, 1.8, 10), MAT.dark, 0, 8.2, 0));
    g.add(mesh(new THREE.TorusGeometry(1.9, 0.16, 6, 14), MAT.steel, 0, 6.6, 0));
  } else if (kind === 'repair') {
    g.add(mesh(new THREE.BoxGeometry(5.4, 3, 4.6), wall, 0, 1.5, 0));
    g.add(mesh(new THREE.ConeGeometry(4.1, 2.2, 4), accMat, 0, 4.1, 0));
    g.add(mesh(new THREE.BoxGeometry(1.2, 2.4, 0.5), MAT.dark, 0, 1.2, 2.35));
    // دسته‌ی ابزار روی دیوار
    g.add(mesh(new THREE.TorusGeometry(0.7, 0.16, 6, 12), MAT.gold, 0, 2.1, 2.4));
  } else if (kind === 'tower') {
    g.add(mesh(new THREE.CylinderGeometry(1.5, 2.1, 9, 8), wall, 0, 4.5, 0));
    g.add(mesh(new THREE.CylinderGeometry(2.3, 2.3, 1, 8), accMat, 0, 9.4, 0));
    g.add(mesh(new THREE.ConeGeometry(2.5, 1.8, 8), MAT.dark, 0, 10.8, 0));
    g.add(mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: st.color }), 0, 12.2, 0));
  } else if (kind === 'market') {
    g.add(mesh(new THREE.BoxGeometry(5.6, 2.6, 4.8), wall, 0, 1.3, 0));
    // سایه‌روشن‌های رنگی
    for (let i = 0; i < 4; i++) {
      g.add(mesh(new THREE.BoxGeometry(1.1, 0.9, 0.16), accMat, -2.1 + i * 1.4, 2.0, 2.45));
    }
    g.add(mesh(new THREE.ConeGeometry(4.2, 1.6, 4), MAT.path, 0, 3.4, 0));
  } else if (kind === 'factory') {
    g.add(mesh(new THREE.BoxGeometry(6, 3.4, 5), wall, 0, 1.7, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.8, 1, 4.5, 8), MAT.steel, -1.8, 5.4, -1.2));
    g.add(mesh(new THREE.CylinderGeometry(0.8, 1, 3.6, 8), MAT.steel, 0.2, 5, -1.2));
    g.add(mesh(new THREE.BoxGeometry(6.2, 0.6, 5.2), accMat, 0, 3.6, 0));
  }
  return g;
}

/* ---------- موشک ---------- */
function makeMissileMesh(tier, color) {
  const t = MISSILES[tier];
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd7e2f2, roughness: 0.35, metalness: 0.5 });
  const accMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, roughness: 0.3 });
  const s = t.size;
  const body = mesh(new THREE.CylinderGeometry(0.45 * s, 0.5 * s, 4.4 * s, 10), bodyMat, 0, 0, 0);
  const nose = mesh(new THREE.ConeGeometry(0.45 * s, 1.5 * s, 10), accMat, 0, 2.9 * s, 0);
  g.add(body, nose);
  for (let i = 0; i < 4; i++) {
    const fin = mesh(new THREE.BoxGeometry(0.14 * s, 1.5 * s, 1.1 * s), accMat, 0, -1.6 * s, 0);
    fin.position.x = Math.cos(i * Math.PI / 2) * 0.55 * s;
    fin.position.z = Math.sin(i * Math.PI / 2) * 0.55 * s;
    fin.rotation.y = -i * Math.PI / 2;
    g.add(fin);
  }
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.5 * s, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
  glow.position.y = -2.4 * s;
  g.add(glow);
  g.userData.glow = glow;
  return g;
}

/* ---------- سپر مربعی جزیره ---------- */
function makeDome(half) {
  const g = new THREE.Group();
  const circ = half * Math.SQRT2;
  const mat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(4.5, circ + 2, 26, 4, 1, true), mat);
  cone.rotation.y = Math.PI / 4; cone.position.y = 13;
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(4.55, circ + 2.05, 26, 4, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x9ff3ff, wireframe: true, transparent: true, opacity: 0.22, depthWrite: false, fog: false }));
  wire.rotation.y = Math.PI / 4; wire.position.y = 13;
  const base = new THREE.Mesh(rectFrameGeo(half + 2, 2.2),
    new THREE.MeshBasicMaterial({ color: 0x9ff3ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  base.rotation.x = -Math.PI / 2; base.position.y = 0.2;
  g.add(cone, wire, base);
  g.visible = false;
  return g;
}

/* ---------- شخصیت ---------- */
function makePlayer() {
  const g = new THREE.Group();
  const suit = new THREE.MeshStandardMaterial({ color: 0x155e75, roughness: 0.7, flatShading: true });
  const acc = new THREE.MeshStandardMaterial({ color: 0x34e0f0, emissive: 0x34e0f0, emissiveIntensity: 0.5, roughness: 0.4 });
  const body = mesh(new THREE.CapsuleGeometry(0.62, 0.95, 4, 10), suit, 0, 1.75, 0);
  const chest = mesh(new THREE.BoxGeometry(0.9, 0.5, 0.5), acc, 0, 2.05, 0.28);
  const head = mesh(new THREE.SphereGeometry(0.46, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf2d3b3, roughness: 0.7, flatShading: true }), 0, 2.95, 0);
  const helmet = mesh(new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), suit, 0, 3.02, 0);
  const visor = mesh(new THREE.BoxGeometry(0.6, 0.24, 0.2), acc, 0, 2.95, 0.42);
  const pack = mesh(new THREE.BoxGeometry(0.8, 1.1, 0.45), new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.8, flatShading: true }), 0, 1.95, -0.6);
  g.add(body, chest, head, helmet, visor, pack);
  const legL = new THREE.Group(), legR = new THREE.Group();
  legL.position.set(-0.32, 1.15, 0); legR.position.set(0.32, 1.15, 0);
  legL.add(mesh(new THREE.BoxGeometry(0.42, 1.15, 0.46), suit, 0, -0.58, 0));
  legR.add(mesh(new THREE.BoxGeometry(0.42, 1.15, 0.46), suit, 0, -0.58, 0));
  const armL = new THREE.Group(), armR = new THREE.Group();
  armL.position.set(-0.78, 2.35, 0); armR.position.set(0.78, 2.35, 0);
  armL.add(mesh(new THREE.BoxGeometry(0.34, 0.95, 0.4), suit, 0, -0.48, 0));
  armR.add(mesh(new THREE.BoxGeometry(0.34, 0.95, 0.4), suit, 0, -0.48, 0));
  g.add(legL, legR, armL, armR);
  g.userData = { legL, legR, armL, armR, body };
  return g;
}

/* ============================================================
   ساخت جهان و قلعه‌ها
   ============================================================ */
const world = new THREE.Group();
scene.add(world);
let playerIsland = null;

function buildWorld() {
  ISLANDS.forEach((isl, idx) => {
    const islandGroup = makeIsland(isl.x, isl.z, isl.team);
    const c = makeCastle(isl.team);
    c.group.position.set(isl.x, GROUND_Y + 0.95, isl.z);
    world.add(c.group);
    const dome = makeDome(ISLAND_HALF + 2);
    dome.position.set(isl.x, GROUND_Y, isl.z);
    world.add(dome);
    const D = DIFFS[G.diff] || DIFFS.normal;
    const castle = {
      idx, team: isl.team, name: isl.name, pos: new THREE.Vector3(isl.x, GROUND_Y, isl.z),
      group: c.group, flag: c.flag, bar: c.bar, barFill: c.barFill, dome,
      hp: CASTLE_HP, maxHp: CASTLE_HP, alive: true, ruined: false, repairTimer: 0, repairs: 2,
      ai: isl.team !== 0 ? {
        money: D.aiMoney, income: D.aiIncome, atkTimer: rand(12, 22), buyTimer: rand(3, 7),
        tech: 0, slot: 0, color: TEAM_COLORS[isl.team]
      } : null,
      defMeshes: []
    };
    G.castles.push(castle);
    if (isl.team === 0) playerIsland = { x: isl.x, z: isl.z, group: islandGroup };
  });
  // چمن و درخت‌ها (یک‌بار، برای هر چهار جزیره)
  buildDecor();
  // جزیره‌ی جایزه وسط (سکوی مربعی)
  const cg = new THREE.Group();
  cg.position.set(CENTER.x, 0, CENTER.z);
  const CH = CENTER.r + 3;
  const ccirc = CH * Math.SQRT2;
  const cbase = mesh(new THREE.CylinderGeometry(ccirc, ccirc * 1.35, 8, 4, 1), MAT.rock, 0, GROUND_Y - 4, 0);
  cbase.rotation.y = Math.PI / 4;
  cg.add(cbase);
  cg.add(mesh(new THREE.BoxGeometry(CH * 2 + 2, 1.2, CH * 2 + 2), MAT.shore, 0, GROUND_Y - 0.6, 0));
  cg.add(mesh(new THREE.BoxGeometry(CH * 2, 1.4, CH * 2), MAT.grass, 0, GROUND_Y - 0.7, 0));
  const crim = new THREE.Mesh(rectFrameGeo(CH - 0.6, 1.6), MAT.cement);
  crim.rotation.x = -Math.PI / 2; crim.position.y = GROUND_Y + 0.05; crim.receiveShadow = true;
  cg.add(crim);
  const obelisk = new THREE.Group();
  obelisk.add(mesh(new THREE.CylinderGeometry(1.5, 2.1, 1.2, 8), MAT.cementTop, 0, 0.6, 0));
  obelisk.add(mesh(new THREE.OctahedronGeometry(2.1, 0), MAT.gold, 0, 3.4, 0));
  obelisk.add(mesh(new THREE.TorusGeometry(2.6, 0.22, 8, 24), MAT.gold, 0, 3.4, 0));
  obelisk.position.y = GROUND_Y;
  cg.add(obelisk);
  world.add(cg);
  G.center.mesh = obelisk;
  // بازیکن
  const p = makePlayer();
  p.position.set(playerIsland.x, GROUND_Y, playerIsland.z + PAD / 2 + 6);
  world.add(p);
  G.player = p;
}

/* ============================================================
   انفجارها و افکت‌ها
   ============================================================ */
const effects = [];
const flashGeo = new THREE.SphereGeometry(1, 18, 12);
const ringGeo = new THREE.RingGeometry(0.6, 1, 40);
const flashPool = [], ringPool = [];
function explode(pos, blast, dmg, shooterTeam, opts) {
  opts = opts || {};
  const big = blast >= 12;
  // فلش
  let f = flashPool.find(x => !x.visible);
  if (!f) {
    f = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    f.visible = false;
    scene.add(f); flashPool.push(f);
  }
  f.visible = true;
  f.position.copy(pos);
  f.scale.setScalar(1);
  f.material.opacity = 0.95;
  effects.push({ kind: 'flash', mesh: f, t: 0, dur: 0.4, blast });
  // حلقه‌ی موج
  let ring = ringPool.find(x => !x.visible);
  if (!ring) {
    ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    ring.visible = false;
    scene.add(ring); ringPool.push(ring);
  }
  ring.visible = true;
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(pos.x, GROUND_Y + 0.15, pos.z);
  ring.scale.setScalar(1);
  ring.material.opacity = 0.8;
  effects.push({ kind: 'ring', mesh: ring, t: 0, dur: 0.55, blast });
  // نور
  const light = new THREE.PointLight(0xffb066, big ? 900 : 420, blast * 8, 2);
  light.position.set(pos.x, pos.y + 2, pos.z);
  scene.add(light);
  effects.push({ kind: 'light', mesh: light, t: 0, dur: 0.4 });
  // ذرات
  if (particles) {
    const nF = big ? 46 : 26, nS = big ? 60 : 30;
    for (let i = 0; i < nF; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(4, blast * 2.2), up = rand(3, 14);
      particles.spawn(pos.x, pos.y + 0.5, pos.z, Math.cos(a) * sp, up, Math.sin(a) * sp,
        rand(0.4, 0.9), rand(2.2, 4.5), 1, rand(0.5, 0.75), 0.25, 9, 1.2, 0.9);
    }
    for (let i = 0; i < nS; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(2, blast * 1.4);
      particles.spawn(pos.x, pos.y + 1, pos.z, Math.cos(a) * sp, rand(2, 7), Math.sin(a) * sp,
        rand(1.2, 2.6), rand(3, 6), 0.32, 0.34, 0.4, -1.5, 1.4, 0.5);
    }
  }
  G.shake = Math.min(1.6, G.shake + (big ? 0.9 : 0.5));
  AU.play('explosion', big);
  // خسارت
  damageArea(pos, blast, dmg, shooterTeam);
}
function damageArea(pos, blast, dmg, shooterTeam) {
  // قلعه‌ها
  for (const c of G.castles) {
    if (!c.alive || c.ruined) continue;
    const d = Math.hypot(pos.x - c.pos.x, pos.z - c.pos.z);
    const reach = blast + 13;
    if (d < reach) {
      const f = 1 - d / reach;
      hurtCastle(c, dmg * (0.35 + 0.65 * f), shooterTeam);
    }
  }
  // پدافندها و سازه‌ها
  for (const list of [G.defenses, G.structs]) {
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      const d = Math.hypot(pos.x - b.pos.x, pos.z - b.pos.z);
      if (d < blast + 2.5) {
        b.hp -= dmg * 0.8;
        if (b.hp <= 0) {
          explodeSmall(b.pos);
          spawnDamageNumber(b.pos.clone().setY(GROUND_Y + 9), '💥', 'hurt');
          removeBuilding(b, list);
        }
      }
    }
  }
  // جزیره‌ی جایزه
  const cd = Math.hypot(pos.x - CENTER.x, pos.z - CENTER.z);
  if (G.center.alive && cd < blast + CENTER.r) {
    G.center.hp -= dmg;
    if (G.center.hp <= 0) {
      G.center.alive = false;
      G.center.timer = CENTER_RESPAWN;
      G.center.mesh.visible = false;
      const col = new THREE.Color(0xfbbf24);
      for (let i = 0; i < 40; i++) {
        const a = rand(0, Math.PI * 2);
        particles.spawn(CENTER.x, GROUND_Y + 3, CENTER.z, Math.cos(a) * rand(3, 12), rand(4, 12), Math.sin(a) * rand(3, 12),
          rand(0.6, 1.2), rand(2, 4), col.r, col.g, col.b, 10, 1, 1);
      }
      if (shooterTeam === 0) {
        G.money += CENTER_REWARD; G.stats.coins += CENTER_REWARD;
        spawnDamageNumber(new THREE.Vector3(CENTER.x, GROUND_Y + 8, CENTER.z), '+' + fmt(CENTER_REWARD) + ' 💰', 'reward');
        toast('💰 جایزه‌ی جزیره‌ی وسط: ' + fmt(CENTER_REWARD) + ' سکه', 'gold');
        AU.play('coin');
      } else {
        const c = G.castles[shooterTeam];
        if (c && c.ai) c.ai.money += CENTER_REWARD;
      }
    }
  }
}
function explodeSmall(pos) {
  if (!particles) return;
  for (let i = 0; i < 16; i++) {
    const a = rand(0, Math.PI * 2);
    particles.spawn(pos.x, pos.y + 1, pos.z, Math.cos(a) * rand(2, 8), rand(2, 8), Math.sin(a) * rand(2, 8),
      rand(0.4, 0.8), rand(1.6, 3), 0.9, 0.6, 0.3, 8, 1.2, 0.9);
  }
  AU.play('hit');
}
function removeBuilding(b, list) {
  const i = list.indexOf(b);
  if (i >= 0) list.splice(i, 1);
  if (b.mesh) world.remove(b.mesh);
  if (b.bar) world.remove(b.bar);
  if (b.kind === 'silo') G.silos = G.structs.filter(s => s.team === 0 && s.kind === 'silo').length;
  G.rangeMul = rangeMul(); G.incomeMul = 1;
}

/* ============================================================
   قلعه‌ها: خسارت، گنبد، نابودی
   ============================================================ */
function hurtCastle(c, dmg, shooterTeam) {
  if (!c.alive || c.ruined) return;
  c.hp -= dmg;
  if (dmg >= 1) spawnDamageNumber(c.pos.clone().setY(GROUND_Y + 22), '-' + fmt(dmg), c.team === 0 ? 'hurt' : 'hit');
  if (c.hp <= 0) {
    c.hp = 0;
    if (c.repairs > 0) {
      c.repairs--;
      c.ruined = true;
      c.repairTimer = REPAIR_TIME;
      c.dome.visible = true;
      c.barFill.scale.x = 0;
      AU.play('dome');
      if (c.team === 0) toast('🛡️ قلعه‌ی شما نابود شد — گنبد محافظتی فعال است؛ ' + REPAIR_TIME + ' ثانیه فرصت تعمیر!', 'warn');
      else toast('🛡️ گنبد محافظتی روی ' + c.name + ' فعال شد', '');
    } else {
      destroyCastle(c, shooterTeam);
    }
  }
}
function destroyCastle(c, shooterTeam) {
  c.alive = false;
  c.ruined = false;
  c.dome.visible = false;
  c.group.traverse(o => { if (o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.35); } });
  c.group.rotation.z = rand(-0.12, 0.12);
  c.group.scale.y = 0.55;
  c.bar.visible = false;
  explode(c.pos.clone().setY(GROUND_Y + 6), 16, 0, shooterTeam);
  if (c.team === 0) {
    toast('💥 قلعه‌ی شما کاملاً نابود شد — نبرد تا پایان قلعه‌ها ادامه دارد!', 'warn');
  } else {
    G.kills++;
    toast('💥 ' + c.name + ' کاملاً نابود شد!', 'gold');
  }
  checkEnd();
}
function checkEnd() {
  const alive = G.castles.filter(c => c.alive);
  if (alive.length > 1) return; // نبرد ادامه دارد تا نابودی قلعه‌ها
  if (alive.length === 1 && alive[0].team === 0) endGame(true, 'همه‌ی قلعه‌های دشمن نابود شدند؛ آخرین قلعه‌ی باقی‌مانده مال شماست!');
  else endGame(false, 'قلعه‌ی شما کاملاً نابود شد.');
}
function updateCastles(dt) {
  for (const c of G.castles) {
    if (!c.alive) continue;
    if (c.ruined) {
      c.repairTimer -= dt;
      if (particles && Math.random() < dt * 8) {
        particles.spawn(c.pos.x + rand(-8, 8), GROUND_Y + rand(6, 14), c.pos.z + rand(-8, 8),
          rand(-1, 1), rand(2, 4), rand(-1, 1), rand(1, 2), rand(3, 5), 0.25, 0.25, 0.3, -1, 1, 0.55);
      }
      c.dome.children[0].material.opacity = 0.11 + 0.05 * Math.sin(G.time * 3);
      if (c.repairTimer <= 0) {
        c.ruined = false;
        c.hp = c.maxHp * 0.45;
        c.dome.visible = false;
        AU.play('build');
        toast(c.team === 0 ? '🔧 قلعه‌ی شما تعمیر شد!' : '🔧 ' + c.name + ' تعمیر شد', c.team === 0 ? 'gold' : '');
      }
    } else {
      const f = clamp(c.hp / c.maxHp, 0, 1);
      c.barFill.scale.x = f;
      c.barFill.material.color.setHex(f > 0.45 ? TEAM_COLORS[c.team] : 0xfb7185);
      c.bar.quaternion.copy(camera.quaternion);
    }
  }
}

/* ============================================================
   ساخت‌وساز
   ============================================================ */
function structCount(id) { return G.structs.filter(s => s.team === 0 && s.kind === id).length; }
function buildSpeed() {
  return 1 + G.units.worker * 0.05 + G.units.engineer * 0.12 + G.units.specialist * 0.08
    + structCount('factory') * 0.12;
}
function incomeRate() {
  let inc = 2;
  for (const u of UNITS) inc += G.units[u.id] * u.income;
  inc += structCount('market') * 1.4;
  return inc;
}
function rangeMul() { return 1 + structCount('tower') * 0.09; }
function unitCost(u) { return Math.round(u.base * Math.pow(1.6, G.units[u.id])); }
function siloCapacity() { return 2 + G.silos * 2; }
function salvoCooldown() { return Math.max(2.5, 6 * Math.pow(0.92, G.silos)); }

function makeProgressBar(w) {
  const g = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.7), new THREE.MeshBasicMaterial({ color: 0x0b1226, transparent: true, opacity: 0.85, depthTest: false }));
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.7), new THREE.MeshBasicMaterial({ color: 0x34d399, depthTest: false }));
  bg.renderOrder = 998; fg.renderOrder = 999; fg.position.z = 0.01;
  g.add(bg, fg);
  g.userData.fill = fg;
  g.userData.w = w;
  return g;
}
function updateProgressBar(bar, f) {
  const fg = bar.userData.fill, w = bar.userData.w;
  fg.scale.x = clamp(f, 0, 1);
  fg.position.x = -w * (1 - f) / 2;
  bar.quaternion.copy(camera.quaternion);
}

function placeBuilding(kind, pos, team, instant) {
  const isDef = DEFENSES.some(d => d.id === kind);
  const src = isDef ? DEFENSES.find(d => d.id === kind) : STRUCTS.find(s => s.id === kind);
  const m = isDef ? makeDefenseMesh(kind, team) : makeStructMesh(kind);
  m.position.set(pos.x, GROUND_Y, pos.z);
  if (!instant) { m.scale.set(1, 0.1, 1); }
  world.add(m);
  // داربست
  let scaffold = null;
  if (!instant) {
    scaffold = new THREE.Group();
    const h = isDef ? 6 : 8;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      scaffold.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, h, 5), MAT.scaffold, Math.cos(a) * 2.6, h / 2, Math.sin(a) * 2.6));
    }
    scaffold.add(mesh(new THREE.BoxGeometry(6, 0.25, 6), MAT.scaffold, 0, h, 0));
    scaffold.position.set(pos.x, GROUND_Y, pos.z);
    world.add(scaffold);
  }
  const bar = makeProgressBar(6);
  bar.position.set(pos.x, GROUND_Y + (isDef ? 9 : 11), pos.z);
  world.add(bar);
  const b = {
    kind, team, pos: new THREE.Vector3(pos.x, GROUND_Y, pos.z), mesh: m, bar,
    hp: src.hp || 100, maxHp: src.hp || 100,
    range: src.range || 0, dmg: src.dmg || 0, rate: src.rate || 0, type: src.type || null, pspeed: src.pspeed || 0,
    cool: rand(0, 0.5), progress: instant ? 1 : 0, time: instant ? 1 : 0,
    buildTime: (isDef ? BUILD_TIME.defense : BUILD_TIME.struct), scaffold,
    head: m.userData.head || null, isDef
  };
  (isDef ? G.defenses : G.structs).push(b);
  if (kind === 'silo' && team === 0) G.silos = G.structs.filter(s => s.team === 0 && s.kind === 'silo').length;
  return b;
}
function updateConstruction(dt) {
  const sp = buildSpeed();
  for (const list of [G.defenses, G.structs]) {
    for (const b of list) {
      if (b.progress >= 1) continue;
      b.progress = Math.min(1, b.progress + dt * sp / b.buildTime);
      b.mesh.scale.y = 0.1 + 0.9 * b.progress;
      updateProgressBar(b.bar, b.progress);
      if (b.progress >= 1) {
        b.mesh.scale.y = 1;
        if (b.scaffold) { world.remove(b.scaffold); b.scaffold = null; }
        world.remove(b.bar); b.bar = null;
        if (b.team === 0) { AU.play('build'); toast('✅ ' + (DEFENSES.find(d => d.id === b.kind)?.name || STRUCTS.find(s => s.id === b.kind)?.name) + ' آماده شد', ''); }
      }
    }
  }
  // تعمیر خودکار توسط کارگاه تعمیر
  const myCastle = G.castles[0];
  const repairBays = G.structs.filter(s => s.team === 0 && s.kind === 'repair' && s.progress >= 1);
  if (repairBays.length && myCastle.alive && !myCastle.ruined && myCastle.hp < myCastle.maxHp) {
    myCastle.hp = Math.min(myCastle.maxHp, myCastle.hp + repairBays.length * 7 * dt);
  }
}

/* ============================================================
   پدافند: هدف‌گیری و شلیک
   ============================================================ */
const shotGeo = new THREE.SphereGeometry(0.32, 8, 6);
const shotMat = new THREE.MeshBasicMaterial({ color: 0xfff1b8, fog: false });
function fireDefense(b, target) {
  const head = b.head;
  const muzzle = new THREE.Vector3();
  if (head) {
    head.getWorldPosition(muzzle);
    head.lookAt(target.mesh.position);
  } else muzzle.copy(b.pos).setY(GROUND_Y + 3);
  if (b.type === 'bullet') {
    const m = new THREE.Mesh(shotGeo, shotMat);
    m.position.copy(muzzle);
    world.add(m);
    const dir = target.mesh.position.clone().sub(muzzle).normalize();
    G.shots.push({ kind: 'bullet', mesh: m, vel: dir.multiplyScalar(b.pspeed), dmg: b.dmg, team: b.team, life: b.range / b.pspeed });
    AU.play('hit');
  } else if (b.type === 'missile') {
    const m = makeMissileMesh(1, 0x34d399);
    m.scale.setScalar(0.55);
    m.position.copy(muzzle);
    world.add(m);
    G.shots.push({ kind: 'missile', mesh: m, vel: new THREE.Vector3(rand(-4, 4), 14, rand(-4, 4)), target, dmg: b.dmg, team: b.team, life: 5, cool: 0 });
    AU.play('interceptor');
  } else if (b.type === 'beam') {
    // پرتوی فوری
    damageMissile(target, b.dmg);
    spawnBeam(muzzle, target.mesh.position, 0x9ff3ff);
    AU.play('laser');
  } else if (b.type === 'rail') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 3.4), new THREE.MeshBasicMaterial({ color: 0xe9d5ff, fog: false }));
    m.position.copy(muzzle);
    world.add(m);
    const dir = target.mesh.position.clone().sub(muzzle).normalize();
    m.lookAt(target.mesh.position);
    G.shots.push({ kind: 'rail', mesh: m, vel: dir.multiplyScalar(b.pspeed), dmg: b.dmg, team: b.team, life: b.range / b.pspeed });
    AU.play('railgun');
  }
  b.cool = 1 / b.rate;
}
function spawnBeam(a, b, color) {
  const len = a.distanceTo(b);
  const geo = new THREE.CylinderGeometry(0.16, 0.16, len, 6, 1, true);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  m.position.copy(a).lerp(b, 0.5);
  m.lookAt(b);
  m.rotateX(Math.PI / 2);
  world.add(m);
  G.beams.push({ mesh: m, t: 0, dur: 0.18 });
}
function damageMissile(m, dmg) {
  m.hp -= dmg;
  if (m.hp <= 0 && !m.dead) {
    m.dead = true;
    explode(m.mesh.position.clone(), 3, 0, -1);
    world.remove(m.mesh);
  }
}
function updateDefenses(dt) {
  const rm = rangeMul();
  for (const b of G.defenses) {
    if (b.progress < 1) continue;
    b.cool -= dt;
    // نزدیک‌ترین موشک دشمن در برد (با اولویت موشک‌هایی که به قلعه‌ی ما نزدیک‌ترند)
    const range = b.range * rm;
    let best = null, bs = Infinity;
    for (const m of G.missiles) {
      if (m.dead || m.team === b.team) continue;
      const d = m.mesh.position.distanceTo(b.pos);
      if (d >= range || m.mesh.position.y - GROUND_Y > range * 0.9) continue;
      const dc = m.mesh.position.distanceTo(G.castles[b.team].pos);
      const score = d + dc * 0.35;   // موشک خطرناک‌تر (نزدیک‌تر به قلعه) اولویت بیشتری دارد
      if (score < bs) { bs = score; best = m; }
    }
    if (best) {
      if (b.head && b.type !== 'beam') {
        const wp = new THREE.Vector3();
        b.head.getWorldPosition(wp);
        b.head.lookAt(best.mesh.position);
      }
      if (b.cool <= 0) fireDefense(b, best);
      if (b.type === 'laser' && b.head && b.head.userData.crystal) {
        b.head.userData.crystal.rotation.y += dt * 4;
      }
    }
  }
}
function updateShots(dt) {
  for (let i = G.shots.length - 1; i >= 0; i--) {
    const s = G.shots[i];
    s.life -= dt;
    let dead = s.life <= 0;
    if (s.kind === 'missile') {
      if (s.target && !s.target.dead) {
        const want = s.target.mesh.position.clone().sub(s.mesh.position).normalize().multiplyScalar(s.vel.length());
        s.vel.lerp(want, clamp(4 * dt, 0, 1));
      }
      s.vel.y -= 3 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.quaternion.setFromUnitVectors(UP, s.vel.clone().normalize());
      if (particles && Math.random() < dt * 40) {
        particles.spawn(s.mesh.position.x, s.mesh.position.y, s.mesh.position.z, 0, 0, 0, 0.5, 1.4, 0.6, 0.7, 0.75, 0, 1, 0.5);
      }
    } else {
      s.mesh.position.addScaledVector(s.vel, dt);
      if (particles && Math.random() < dt * 30) {
        particles.spawn(s.mesh.position.x, s.mesh.position.y, s.mesh.position.z, 0, 0, 0, 0.25, 0.9, 1, 0.85, 0.5, 0, 1, 0.7);
      }
    }
    // برخورد با موشک‌های دشمن
    if (!dead) {
      for (const m of G.missiles) {
        if (m.dead || m.team === s.team) continue;
        if (s.mesh.position.distanceTo(m.mesh.position) < 1.7) {
          damageMissile(m, s.dmg);
          dead = true;
          break;
        }
      }
    }
    if (dead) { world.remove(s.mesh); G.shots.splice(i, 1); }
  }
  // پرتوها
  for (let i = G.beams.length - 1; i >= 0; i--) {
    const b = G.beams[i];
    b.t += dt;
    b.mesh.material.opacity = 0.9 * (1 - b.t / b.dur);
    if (b.t >= b.dur) { world.remove(b.mesh); G.beams.splice(i, 1); }
  }
}

/* ============================================================
   موشک‌های حمله
   ============================================================ */
function launchMissile(from, target, tier, team) {
  const t = MISSILES[tier];
  const m = makeMissileMesh(tier, team === 0 ? t.color : 0xfb7185);
  m.position.copy(from);
  world.add(m);
  const dist = Math.hypot(target.x - from.x, target.z - from.z);
  const flight = clamp(dist / (55 * t.speed), 1.6, 7);
  // پرواز بالستیک: با گرانش ۱۱، سرعت عمودی به‌گونه‌ای که دقیقاً در هدف فرود آید
  const vel = new THREE.Vector3((target.x - from.x) / flight, (GROUND_Y - from.y) / flight + (11 * flight) / 2, (target.z - from.z) / flight);
  G.missiles.push({ mesh: m, vel, tier, team, hp: t.hp, dmg: t.dmg, blast: t.blast, dead: false, trail: 0 });
  AU.play('launch');
  if (team !== 0 && targetNearOurIsland(target)) {
    warnIncoming();
  }
  return true;
}
function targetNearOurIsland(t) {
  const c = G.castles[0];
  return Math.abs(t.x - c.pos.x) < ISLAND_HALF + 8 && Math.abs(t.z - c.pos.z) < ISLAND_HALF + 8;
}
let lastWarn = 0;
function warnIncoming() {
  const now = G.time;
  if (now - lastWarn < 6) return;
  lastWarn = now;
  toast('⚠️ موشک دشمن به سمت جزیره‌ی شما در راه است!', 'warn');
  AU.play('alarm');
}
function updateMissiles(dt) {
  for (let i = G.missiles.length - 1; i >= 0; i--) {
    const m = G.missiles[i];
    if (m.dead) { G.missiles.splice(i, 1); continue; }
    m.vel.y -= 11 * dt;
    m.mesh.position.addScaledVector(m.vel, dt);
    m.mesh.quaternion.setFromUnitVectors(UP, m.vel.clone().normalize());
    // دنباله
    m.trail -= dt;
    if (m.trail <= 0 && particles) {
      m.trail = 0.035;
      const p = m.mesh.position;
      particles.spawn(p.x, p.y, p.z, rand(-0.5, 0.5), rand(-0.5, 0.5), rand(-0.5, 0.5),
        rand(0.7, 1.4), rand(1.6, 2.6), 0.75, 0.78, 0.85, -0.5, 1, 0.5);
      particles.spawn(p.x, p.y - 1, p.z, 0, 0, 0, 0.22, 1.1, 1, 0.75, 0.35, 0, 1, 0.9);
    }
    const p = m.mesh.position;
    // برخورد با زمین/آب
    if (p.y <= GROUND_Y + 0.3) {
      explode(new THREE.Vector3(p.x, GROUND_Y + 0.4, p.z), m.blast, m.dmg, m.team);
      world.remove(m.mesh);
      G.missiles.splice(i, 1);
    }
  }
}

/* ============================================================
   هوش مصنوعی دشمن
   ============================================================ */
function aiPickTarget(c) {
  const others = G.castles.filter(x => x.alive && !x.ruined && x.team !== c.team);
  if (!others.length) return null;
  // ۱۰٪ شانس برای زدن جزیره‌ی جایزه
  if (G.center.alive && Math.random() < 0.1) return new THREE.Vector3(CENTER.x + rand(-3, 3), GROUND_Y, CENTER.z + rand(-3, 3));
  const pool = [];
  for (const o of others) {
    // قلعه‌ی ضعیف‌تر جذاب‌تر است تا دشمن سریع‌تر را از پا درنیاورد
    let w = o.team === 0 ? 0.42 : 0.30;
    w *= 1 + (1 - o.hp / o.maxHp) * 1.4;
    pool.push({ o, w });
  }
  let r = Math.random() * pool.reduce((s, x) => s + x.w, 0);
  for (const p of pool) { r -= p.w; if (r <= 0) return new THREE.Vector3(p.o.pos.x + rand(-8, 8), GROUND_Y, p.o.pos.z + rand(-8, 8)); }
  const o = others[0];
  return new THREE.Vector3(o.pos.x, GROUND_Y, o.pos.z);
}
function aiPlaceOk(c, pt) {
  const lx = Math.abs(pt.x - c.pos.x), lz = Math.abs(pt.z - c.pos.z);
  if (lx > ISLAND_HALF - 7 || lz > ISLAND_HALF - 7) return false;
  if (lx < PAD / 2 + 4 && lz < PAD / 2 + 4) return false;
  for (const list of [G.defenses, G.structs]) {
    for (const b of list) {
      if (Math.hypot(pt.x - b.pos.x, pt.z - b.pos.z) < 6) return false;
    }
  }
  return true;
}
function aiFreeSlot(c) {
  for (let i = 0; i < 24; i++) {
    const a = rand(0, Math.PI * 2), r = rand(17, 26);
    const pt = { x: c.pos.x + Math.cos(a) * r, z: c.pos.z + Math.sin(a) * r };
    if (aiPlaceOk(c, pt)) return pt;
  }
  return null;
}
function updateAI(dt) {
  for (const c of G.castles) {
    if (!c.ai || !c.alive || c.ruined) continue;
    const ai = c.ai;
    ai.money += ai.income * dt;
    ai.income += dt * 0.02;
    ai.tech = clamp(Math.floor(G.time / 70), 0, 3);
    // آیا موشک دشمن به سمت این جزیره در راه است؟
    const threat = G.missiles.some(m => !m.dead && m.team !== c.team &&
      m.mesh.position.distanceTo(c.pos) < 95);
    // خرید پدافند
    ai.buyTimer -= dt;
    if (ai.buyTimer <= 0) {
      ai.buyTimer = threat ? rand(3, 6) : rand(6, 12);
      const myDefs = G.defenses.filter(d => d.team === c.team).length;
      if (myDefs < 9) {
        const affordable = DEFENSES.filter(d => d.cost <= ai.money);
        if (affordable.length) {
          // در زمان تهدید سریع‌تر به SAM/لیزر روی می‌آورد
          let pick = affordable[affordable.length - 1];
          if (threat && affordable.length > 1) {
            const def = affordable.find(d => d.id === 'sam' || d.id === 'laser');
            if (def) pick = def;
          }
          const pos = aiFreeSlot(c);
          if (pos) {
            ai.money -= pick.cost;
            placeBuilding(pick.id, pos, c.team, false);
          }
        }
      }
    }
    // حمله: با گذر زمان تهاجمی‌تر می‌شود
    ai.atkTimer -= dt;
    if (ai.atkTimer <= 0) {
      const D = DIFFS[G.diff] || DIFFS.normal;
      const esc = clamp(G.time / 240, 0, 1);
      ai.atkTimer = rand(18, 30) * D.aiAtk * (1 - esc * 0.35);
      const target = aiPickTarget(c);
      if (target) {
        const tier = clamp(ai.tech + (Math.random() < 0.3 ? 1 : 0), 0, 3);
        const count = clamp(1 + Math.floor(G.time / 90) + (Math.random() < 0.4 ? 1 : 0), 1, 4);
        // گاهی یک موج بزرگ (raid)
        const raid = Math.random() < 0.12 + esc * 0.15;
        const total = raid ? count + 2 : count;
        const from = c.pos.clone().setY(GROUND_Y + 19);
        for (let i = 0; i < total; i++) {
          setTimeout(() => { if (c.alive && G.started && !G.over && !G.paused) launchMissile(from, target, tier, c.team); }, i * (raid ? 260 : 450));
        }
        if (raid) toast('⚠️ ' + c.name + ' موج بزرگی فرستاد!', 'warn');
      }
    }
  }
}

/* ============================================================
   بازیکن و دوربین
   ============================================================ */
const mouse = { x: 0, y: 0, down: false, moved: 0, lx: 0, ly: 0 };
function setupInput() {
  window.addEventListener('keydown', e => {
    if (e.repeat) return;
    G.keys[e.code] = true;
    if (e.code === 'KeyM') toggleMap();
    if (e.code === 'KeyB') togglePanel();
    if (e.code === 'Escape') {
      if (G.mapOpen) toggleMap(false);
      else if (G.placeMode) cancelPlace();
      else if (G.started && !G.over) togglePause();
    }
  });
  window.addEventListener('keyup', e => { G.keys[e.code] = false; });
  canvas.addEventListener('pointerdown', e => {
    AU.unlock();
    mouse.down = true; mouse.moved = 0; mouse.lx = e.clientX; mouse.ly = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    if (mouse.down) {
      const dx = e.clientX - mouse.lx, dy = e.clientY - mouse.ly;
      mouse.moved += Math.abs(dx) + Math.abs(dy);
      G.camYaw -= dx * 0.006;
      G.camPitch = clamp(G.camPitch + dy * 0.005, 0.12, 1.25);
      mouse.lx = e.clientX; mouse.ly = e.clientY;
    }
  });
  canvas.addEventListener('pointerup', e => {
    mouse.down = false;
    if (mouse.moved < 6 && G.placeMode) tryPlace();
  });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    G.camDist = clamp(G.camDist * (1 + e.deltaY * 0.001), 12, 44);
  }, { passive: false });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.started && !G.over && !G.paused) togglePause(true); });
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
const _ray = new THREE.Raycaster();
const _ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -GROUND_Y);
const _hit = new THREE.Vector3();
function groundPoint() {
  _ray.setFromCamera({ x: mouse.x, y: mouse.y }, camera);
  if (_ray.ray.intersectPlane(_ground, _hit)) return _hit;
  return null;
}
function updatePlayer(dt) {
  const p = G.player;
  if (!p) return;
  let mx = 0, mz = 0;
  if (G.keys['KeyW'] || G.keys['ArrowUp']) mz -= 1;
  if (G.keys['KeyS'] || G.keys['ArrowDown']) mz += 1;
  if (G.keys['KeyA'] || G.keys['ArrowLeft']) mx -= 1;
  if (G.keys['KeyD'] || G.keys['ArrowRight']) mx += 1;
  // جوی‌استیک لمسی
  if (joy.x || joy.z) { mx += joy.x; mz += joy.z; }
  const moving = (mx || mz) && !G.mapOpen;
  const speed = (G.keys['ShiftLeft'] || G.keys['ShiftRight']) ? 13 : 7.5;
  if (moving) {
    const len = Math.hypot(mx, mz); mx /= len; mz /= len;
    const sin = Math.sin(G.camYaw), cos = Math.cos(G.camYaw);
    // حرکت نسبت به جهت دوربین: جلو/عقب/چپ/راست
    const dx = (mx * cos + mz * sin) * speed * dt;
    const dz = (-mx * sin + mz * cos) * speed * dt;
    p.position.x += dx; p.position.z += dz;
    // محدودیت جزیره‌ی مربعی
    const c = G.castles[0];
    const lx = p.position.x - c.pos.x, lz = p.position.z - c.pos.z;
    const lim = ISLAND_HALF - 3.5;
    if (Math.abs(lx) > lim) p.position.x = c.pos.x + Math.sign(lx) * lim;
    if (Math.abs(lz) > lim) p.position.z = c.pos.z + Math.sign(lz) * lim;
    // اجتناب از بدنه‌ی قلعه (مربع)
    const hx = PAD / 2 + 2.5;
    if (Math.abs(lx) < hx && Math.abs(lz) < hx) {
      const ox = hx - Math.abs(lx), oz = hx - Math.abs(lz);
      if (ox < oz) p.position.x = c.pos.x + Math.sign(lx || 1) * hx;
      else p.position.z = c.pos.z + Math.sign(lz || 1) * hx;
    }
    const targetYaw = Math.atan2(dx, dz);
    let dy = targetYaw - p.rotation.y;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    p.rotation.y += dy * clamp(10 * dt, 0, 1);
  }
  // انیمیشن راه رفتن
  const u = p.userData;
  const t = G.time * (moving ? 11 : 2);
  const amp = moving ? 0.65 : 0.03;
  u.legL.rotation.x = Math.sin(t) * amp;
  u.legR.rotation.x = -Math.sin(t) * amp;
  u.armL.rotation.x = -Math.sin(t) * amp * 0.8;
  u.armR.rotation.x = Math.sin(t) * amp * 0.8;
  u.body.position.y = 1.75 + Math.abs(Math.sin(t)) * (moving ? 0.08 : 0.02);
  // دوربین سوم‌شخص
  const c = G.castles[0];
  const target = new THREE.Vector3(p.position.x, p.position.y + 2.4, p.position.z);
  const cp = Math.cos(G.camPitch), sp = Math.sin(G.camPitch);
  const off = new THREE.Vector3(Math.sin(G.camYaw) * cp, sp, Math.cos(G.camYaw) * cp).multiplyScalar(G.camDist);
  const desired = target.clone().add(off);
  if (desired.y < GROUND_Y + 2) desired.y = GROUND_Y + 2;
  camera.position.lerp(desired, clamp(8 * dt, 0, 1));
  // لرزش
  if (G.shake > 0.001) {
    camera.position.x += rand(-1, 1) * G.shake * 0.7;
    camera.position.y += rand(-1, 1) * G.shake * 0.7;
    camera.position.z += rand(-1, 1) * G.shake * 0.7;
    G.shake *= Math.pow(0.02, dt);
  }
  camera.lookAt(target);
  // منو: چرخش آرام
  if (!G.started || G.paused || G.over) {
    const a = G.time * 0.08;
    camera.position.lerp(new THREE.Vector3(Math.cos(a) * 190, 90, Math.sin(a) * 190), clamp(2 * dt, 0, 1));
    camera.lookAt(0, 10, 0);
  }
}

/* ============================================================
   حالت ساخت (placement)
   ============================================================ */
function startPlace(kind) {
  cancelPlace();
  const isDef = DEFENSES.some(d => d.id === kind);
  G.placeMode = kind;
  const color = isDef ? DEFENSES.find(d => d.id === kind).color : STRUCTS.find(s => s.id === kind).color;
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 3, 26), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.25;
  const box = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 3, 10), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, depthWrite: false }));
  box.position.y = 1.5;
  g.add(ring, box);
  g.visible = false;
  world.add(g);
  G.ghost = g;
  $('gmHint').textContent = 'برای گذاشتن «' + (isDef ? DEFENSES.find(d => d.id === kind).name : STRUCTS.find(s => s.id === kind).name) + '» روی جزیره کلیک کن · راست‌کلیک یا Esc لغو';
}
function cancelPlace() {
  if (G.ghost) { world.remove(G.ghost); G.ghost = null; }
  G.placeMode = null;
  $('gmHint').textContent = 'کلیدهای WASD حرکت · موس دوربین · M نقشه‌ی حمله · B ساخت‌وساز';
}
function placementValid(pt) {
  const c = G.castles[0];
  const lx = Math.abs(pt.x - c.pos.x), lz = Math.abs(pt.z - c.pos.z);
  if (lx > ISLAND_HALF - 6 || lz > ISLAND_HALF - 6) return false;
  if (lx < PAD / 2 + 3.5 && lz < PAD / 2 + 3.5) return false;
  for (const list of [G.defenses, G.structs]) {
    for (const b of list) {
      if (Math.hypot(pt.x - b.pos.x, pt.z - b.pos.z) < 5.5) return false;
    }
  }
  return true;
}
function updateGhost() {
  if (!G.ghost) return;
  const pt = groundPoint();
  if (!pt) { G.ghost.visible = false; return; }
  const c = G.castles[0];
  const local = new THREE.Vector3(pt.x, 0, pt.z);
  G.ghost.position.set(pt.x, GROUND_Y, pt.z);
  G.ghost.visible = true;
  G.ghostOk = placementValid(pt);
  const col = G.ghostOk ? 0x34d399 : 0xfb7185;
  G.ghost.children[0].material.color.setHex(col);
  G.ghost.children[1].material.color.setHex(col);
}
function tryPlace() {
  if (!G.ghost || !G.ghostOk) { if (G.ghost) toast('❌ اینجا جای مناسبی نیست', 'warn'); return; }
  const kind = G.placeMode;
  const isDef = DEFENSES.some(d => d.id === kind);
  const src = isDef ? DEFENSES.find(d => d.id === kind) : STRUCTS.find(s => s.id === kind);
  if (G.money < src.cost) { toast('💰 سکه‌ی کافی نیست', 'warn'); return; }
  if (!isDef) {
    const count = G.structs.filter(s => s.team === 0 && s.kind === kind).length;
    if (count >= src.max) { toast('❌ حداکثر تعداد این سازه ساخته شده است', 'warn'); return; }
  }
  const pt = groundPoint();
  if (!pt) return;
  G.money -= src.cost;
  placeBuilding(kind, pt, 0, false);
  AU.play('build');
  cancelPlace();
  refreshPanel();
  refreshHud();
}

/* ============================================================
   رابط کاربری: پنل ساخت
   ============================================================ */
function refreshPanel() {
  // نیروی انسانی
  const uk = $('gmUnits');
  uk.innerHTML = '';
  for (const u of UNITS) {
    const cost = unitCost(u);
    const div = document.createElement('div');
    div.className = 'gm-unit';
    div.innerHTML = '<span class="nm">' + u.icon + ' ' + u.name + ' <span style="color:#6d7b9b;font-size:.7rem">(' + G.units[u.id] + ')</span></span>' +
      '<span class="ds">' + u.desc + '</span>' +
      '<button class="gm-btn sm ' + (G.money >= cost ? 'primary' : '') + ' buy" data-unit="' + u.id + '"' + (G.money < cost ? ' disabled' : '') + '>خرید · ' + fmt(cost) + '</button>';
    uk.appendChild(div);
  }
  uk.querySelectorAll('[data-unit]').forEach(b => b.addEventListener('click', () => {
    const u = UNITS.find(x => x.id === b.dataset.unit);
    const cost = unitCost(u);
    if (G.money < cost) return;
    G.money -= cost;
    G.units[u.id]++;
    AU.play('coin');
    refreshPanel(); refreshHud();
  }));
  // پدافند
  const dk = $('gmDefs');
  dk.innerHTML = '';
  for (const d of DEFENSES) {
    const div = document.createElement('div');
    const dis = G.money < d.cost;
    div.className = 'gm-item' + (dis ? ' dis' : '');
    div.innerHTML = '<span class="ic">' + d.icon + '</span><span class="tx"><b>' + d.name + '</b><span>' + d.desc + ' · برد ' + d.range + ' · خسارت ' + d.dmg + '</span></span><span class="pr">' + fmt(d.cost) + ' 💰</span>';
    dk.appendChild(div);
    if (!dis) div.addEventListener('click', () => { startPlace(d.id); togglePanel(false); });
  }
  // سازه‌ها
  const sk = $('gmStructs');
  sk.innerHTML = '';
  for (const s of STRUCTS) {
    const count = G.structs.filter(x => x.team === 0 && x.kind === s.id).length;
    const dis = G.money < s.cost || count >= s.max;
    const div = document.createElement('div');
    div.className = 'gm-item' + (dis ? ' dis' : '');
    div.innerHTML = '<span class="ic">' + s.icon + '</span><span class="tx"><b>' + s.name + ' (' + count + '/' + s.max + ')</b><span>' + s.desc + '</span></span><span class="pr">' + fmt(s.cost) + ' 💰</span>';
    sk.appendChild(div);
    if (!dis) div.addEventListener('click', () => { startPlace(s.id); togglePanel(false); });
  }
}
function togglePanel(force) {
  const p = $('gmPanel');
  const open = force !== undefined ? force : !p.classList.contains('open');
  p.classList.toggle('open', open);
  if (open) refreshPanel();
  AU.play('click');
}
function toggleMap(force) {
  if (!G.started || G.over) return;
  const m = $('gmMap');
  const open = force !== undefined ? force : !m.classList.contains('open');
  G.mapOpen = open;
  m.classList.toggle('open', open);
  if (open) { drawMap(); AU.play('click'); }
}
function togglePause(force) {
  if (!G.started || G.over) return;
  G.paused = force !== undefined ? force : !G.paused;
  $('gmPause').classList.toggle('open', G.paused);
  AU.play('click');
}

/* ============================================================
   نقشه‌ی حمله
   ============================================================ */
const MAP_EXTENT = 175;
function worldToMap(x, z, size) {
  return [(x + MAP_EXTENT) / (MAP_EXTENT * 2) * size, (z + MAP_EXTENT) / (MAP_EXTENT * 2) * size];
}
function mapToWorld(mx, my, size) {
  return new THREE.Vector3(mx / size * MAP_EXTENT * 2 - MAP_EXTENT, GROUND_Y, my / size * MAP_EXTENT * 2 - MAP_EXTENT);
}
function drawMap() {
  const cv = $('gmMapCanvas');
  const size = cv.clientWidth || 600;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (cv.width !== size * dpr) { cv.width = size * dpr; cv.height = size * dpr; }
  const x = cv.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, size, size);
  // آب
  const grd = x.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.7);
  grd.addColorStop(0, '#0a3a55'); grd.addColorStop(1, '#051525');
  x.fillStyle = grd; x.fillRect(0, 0, size, size);
  // جزیره‌ها
  for (const c of G.castles) {
    const [mx, my] = worldToMap(c.pos.x, c.pos.z, size);
    x.save();
    x.translate(mx, my);
    x.fillStyle = c.alive ? (c.ruined ? '#3a4258' : '#2f5d4a') : '#1a2030';
    x.strokeStyle = TEAM_CSS[c.team];
    x.lineWidth = 2.5;
    const r = ISLAND_R / (MAP_EXTENT * 2) * size;
    x.beginPath();
    if (x.roundRect) x.roundRect(-r, -r, r * 2, r * 2, r * 0.35); else x.rect(-r, -r, r * 2, r * 2);
    x.fill(); x.stroke();
    // قلعه
    if (c.alive) {
      x.fillStyle = TEAM_CSS[c.team];
      const s = 13;
      x.fillRect(-s / 2, -s / 2, s, s);
      if (c.ruined) {
        x.strokeStyle = '#9ff3ff'; x.lineWidth = 2;
        x.beginPath(); x.arc(0, 0, r * 0.8, 0, Math.PI * 2); x.stroke();
      }
    } else {
      x.fillStyle = '#fb7185';
      x.font = 'bold 13px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('✕', 0, 0);
    }
    x.restore();
  }
  // جزیره‌ی جایزه
  if (G.center.alive) {
    const [mx, my] = worldToMap(CENTER.x, CENTER.z, size);
    x.fillStyle = '#fbbf24';
    x.beginPath(); x.arc(mx, my, 9, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#7a5200';
    x.font = 'bold 11px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('💰', mx, my);
  }
  // پدافندها
  for (const b of G.defenses) {
    if (b.progress < 1) continue;
    const [mx, my] = worldToMap(b.pos.x, b.pos.z, size);
    x.fillStyle = b.team === 0 ? '#34d399' : '#fb7185';
    x.beginPath(); x.arc(mx, my, 3.2, 0, Math.PI * 2); x.fill();
  }
  // موشک‌ها
  for (const m of G.missiles) {
    if (m.dead) continue;
    const [mx, my] = worldToMap(m.mesh.position.x, m.mesh.position.z, size);
    x.fillStyle = '#fff';
    x.beginPath(); x.arc(mx, my, 2.6, 0, Math.PI * 2); x.fill();
  }
  // هدف
  const [tx, ty] = worldToMap(G.target.x, G.target.z, size);
  x.strokeStyle = '#fb7185'; x.lineWidth = 2.4;
  x.beginPath(); x.arc(tx, ty, 12, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.moveTo(tx - 18, ty); x.lineTo(tx + 18, ty); x.moveTo(tx, ty - 18); x.lineTo(tx, ty + 18); x.stroke();
  x.fillStyle = '#fb7185'; x.font = 'bold 11px sans-serif'; x.textAlign = 'center';
  x.fillText('هدف', tx, ty - 20);
}
function setupMap() {
  const cv = $('gmMapCanvas');
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect();
    G.target = mapToWorld(e.clientX - r.left, e.clientY - r.top, r.width);
    drawMap();
  });
  $('gmCountMinus').addEventListener('click', () => { G.salvo = Math.max(1, G.salvo - 1); $('gmCount').textContent = G.salvo; AU.play('click'); });
  $('gmCountPlus').addEventListener('click', () => { G.salvo = Math.min(siloCapacity(), G.salvo + 1); $('gmCount').textContent = G.salvo; AU.play('click'); });
  $('gmMapClose').addEventListener('click', () => toggleMap(false));
  $('gmFireBtn').addEventListener('click', fireSalvo);
}
function fireSalvo() {
  const tier = MISSILES[G.tier];
  if (G.cooldown > 0) { toast('⏳ کولداون موشک (' + Math.ceil(G.cooldown) + ' ثانیه)', 'warn'); return; }
  if (G.castles[0].ruined || !G.castles[0].alive) { toast('❌ قلعه‌ی شما نابود است', 'warn'); return; }
  const count = Math.min(G.salvo, siloCapacity());
  const cost = tier.cost * count;
  if (G.money < cost) { toast('💰 سکه‌ی کافی نیست (' + fmt(cost) + ' لازم است)', 'warn'); return; }
  const req = tier.req;
  if (req && G.units[req.unit] < req.n) { toast('🔒 برای این موشک ' + req.n + ' کارشناس لازم است', 'warn'); return; }
  G.money -= cost;
  G.cooldown = salvoCooldown();
  const from = G.castles[0].pos.clone().setY(GROUND_Y + 19);
  for (let i = 0; i < count; i++) {
    const t = G.target.clone();
    t.x += rand(-tier.blast, tier.blast) * 0.7;
    t.z += rand(-tier.blast, tier.blast) * 0.7;
    setTimeout(() => {
      if (!G.started || G.over) return;
      launchMissile(from, t, G.tier, 0);
      G.launched++; G.stats.launched++;
    }, i * 380);
  }
  toast('🚀 ' + count + ' موشک ' + tier.name + ' شلیک شد', '');
  toggleMap(false);
  refreshHud();
}

/* ============================================================
   نشانگر هدف، مسیر پیش‌بینی و اعداد خسارت
   ============================================================ */
let targetMarker = null, trajLine = null;
function setupTargetMarker() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.5, 3.2, 30),
    new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.18;
  const pin = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.4, 6),
    new THREE.MeshBasicMaterial({ color: 0xfb7185, fog: false }));
  pin.position.y = 3.4; pin.rotation.x = Math.PI;
  g.add(ring, pin);
  g.visible = false;
  world.add(g);
  targetMarker = g;

  const N = 42;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const line = new THREE.Line(geo, new THREE.LineDashedMaterial({
    color: 0x9ad1ff, dashSize: 2.2, gapSize: 1.8, transparent: true, opacity: 0.85, fog: false
  }));
  line.frustumCulled = false; line.visible = false;
  world.add(line);
  trajLine = line;
}
function updateTraj() {
  if (!targetMarker || !trajLine) return;
  const active = G.started && !G.over;
  targetMarker.visible = active;
  const show = active && G.mapOpen;
  trajLine.visible = show;
  if (!active) return;
  targetMarker.position.set(G.target.x, GROUND_Y, G.target.z);
  const s = 1 + Math.sin(G.time * 5) * 0.08;
  targetMarker.children[0].scale.setScalar(s);
  targetMarker.children[1].rotation.y += 0.03;
  if (!show) return;
  const from = G.castles[0].pos.clone().setY(GROUND_Y + 19);
  const t = G.target;
  const tier = MISSILES[G.tier];
  const dist = Math.hypot(t.x - from.x, t.z - from.z);
  const flight = clamp(dist / (55 * tier.speed), 1.6, 7);
  const vel = new THREE.Vector3((t.x - from.x) / flight, (GROUND_Y - from.y) / flight + (11 * flight) / 2, (t.z - from.z) / flight);
  const attr = trajLine.geometry.attributes.position;
  const p = from.clone(), v = vel.clone();
  const N = 42, dt = flight / N;
  for (let i = 0; i < N; i++) {
    v.y -= 11 * dt;
    p.addScaledVector(v, dt);
    attr.setXYZ(i, p.x, p.y, p.z);
  }
  attr.needsUpdate = true;
  trajLine.computeLineDistances();
}

/* ---------- اعداد خسارت ---------- */
const dmgNums = [];
function spawnDamageNumber(pos, text, kind) {
  const layer = $('gmDmgLayer');
  if (!layer || dmgNums.length > 26) return;
  const el = document.createElement('div');
  el.className = 'gm-dmg ' + (kind || 'hit');
  el.textContent = text;
  layer.appendChild(el);
  dmgNums.push({ el, pos: pos.clone(), t: 0 });
}
function updateDamageNumbers(dt) {
  const w = window.innerWidth, h = window.innerHeight;
  for (let i = dmgNums.length - 1; i >= 0; i--) {
    const d = dmgNums[i];
    d.t += dt;
    d.pos.y += dt * 3.4;
    const v = d.pos.clone().project(camera);
    if (v.z > 1 || v.z < -1) {
      d.el.style.opacity = '0';
    } else {
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      d.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%)';
      d.el.style.opacity = String(clamp(1 - d.t / 0.95, 0, 1));
    }
    if (d.t > 0.95) { d.el.remove(); dmgNums.splice(i, 1); }
  }
}

/* ---------- نوار آماده‌بودن ---------- */
function updateReadyBar() {
  const fill = $('gmReadyFill'), btn = $('gmFireBtn');
  if (!fill || !btn) return;
  const total = salvoCooldown();
  const f = clamp(1 - G.cooldown / total, 0, 1);
  fill.style.width = (f * 100).toFixed(1) + '%';
  const busy = G.cooldown > 0;
  fill.parentNode.classList.toggle('busy', busy);
  btn.disabled = busy;
  btn.textContent = busy ? '⏳ ' + Math.ceil(G.cooldown) + 'ث' : '🚀 شلیک';
}

/* ============================================================
   HUD
   ============================================================ */
function refreshHud() {
  $('gmMoney').textContent = fmt(G.money);
  $('gmIncome').textContent = '+' + incomeRate().toFixed(1).replace('.0', '') + '/ث';
  const c = G.castles[0];
  const f = clamp(c.hp / c.maxHp, 0, 1);
  $('gmHpFill').style.width = (f * 100) + '%';
  $('gmHpFill').classList.toggle('low', f < 0.4);
  $('gmHpText').textContent = c.ruined ? 'گنبد محافظتی · ' + Math.ceil(c.repairTimer) + 'ث' : fmt(c.hp) + ' / ' + fmt(c.maxHp);
  // دکمه‌های موشک
  const box = $('gmMissiles');
  box.innerHTML = '';
  MISSILES.forEach((t, i) => {
    const b = document.createElement('button');
    const locked = t.req && G.units[t.req.unit] < t.req.n;
    b.className = 'gm-msl' + (i === G.tier ? ' sel' : '') + (locked ? ' locked' : '');
    b.innerHTML = '<span class="nm">' + t.name + '</span><span class="cost">' + (locked ? '🔒 ' + t.req.n + ' کارشناس' : fmt(t.cost) + ' 💰') + '</span>';
    b.addEventListener('click', () => {
      if (locked) { toast('🔒 برای این موشک ' + t.req.n + ' کارشناس لازم است', 'warn'); return; }
      G.tier = i; refreshHud(); AU.play('click');
    });
    box.appendChild(b);
  });
  $('gmCount').textContent = Math.min(G.salvo, siloCapacity());
}

/* ============================================================
   کیفیت گرافیک
   ============================================================ */
function applyQuality() {
  const lvl = G.quality === 'auto' ? G.qLevel : ({ low: 0, medium: 1, high: 2 })[G.quality];
  const dpr = window.devicePixelRatio || 1;
  let cap = [1, Math.min(dpr, 1.5), Math.min(dpr, 2)][lvl];
  if (TOUCH_DEVICE) cap = Math.min(cap, [1, 1.25, 1.6][lvl]);
  renderer.setPixelRatio(cap);
  renderer.shadowMap.enabled = lvl >= 1;
  sun.castShadow = lvl >= 1;
  const sm = TOUCH_DEVICE ? Math.min([512, 1024, 2048][lvl], 1024) : [512, 1024, 2048][lvl];
  if (sun.shadow.mapSize.x !== sm) {
    sun.shadow.mapSize.set(sm, sm);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  if (particles) particles.setMax(TOUCH_DEVICE ? [160, 400, 900][lvl] : [260, 650, 1400][lvl]);
  resize();
}
let fpsAcc = 0, fpsN = 0, fpsTimer = 0;
function autoQuality(dt) {
  if (G.quality !== 'auto') return;
  fpsAcc += dt; fpsN++; fpsTimer += dt;
  if (fpsTimer >= 3) {
    const avg = fpsN / fpsAcc;
    fpsAcc = 0; fpsN = 0; fpsTimer = 0;
    if (avg < 42 && G.qLevel > 0) { G.qLevel--; applyQuality(); }
    else if (avg > 57 && G.qLevel < 2) { G.qLevel++; applyQuality(); }
  }
}

/* ============================================================
   شروع / پایان / تنظیمات
   ============================================================ */
function startGame() {
  G.started = true;
  $('gmStart').classList.add('hidden');
  $('gmHud').classList.add('on');
  AU.unlock();
  AU.play('click');
  toast('🌙 به جنگ موشکی خوش آمدی! کارگر بخر و پدافند بساز', 'gold');
  refreshHud();
}
function endGame(win, reason) {
  if (G.over) return;
  G.over = true;
  $('gmHud').classList.remove('on');
  $('gmMap').classList.remove('open');
  $('gmPanel').classList.remove('open');
  $('gmPause').classList.remove('open');
  const t = Math.floor(G.time);
  $('gmEndTitle').textContent = win ? '🏆 پیروزی!' : '💥 شکست';
  $('gmEndSub').textContent = reason;
  $('gmEndTime').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  $('gmEndMsl').textContent = fmt(G.stats.launched);
  $('gmEndKill').textContent = G.kills + ' / 3';
  $('gmEndCoin').textContent = fmt(G.stats.coins);
  $('gmEnd').classList.remove('hidden');
  AU.play(win ? 'win' : 'lose');
  // ذخیره‌ی رکورد
  const best = G.best || {};
  if (win && (!best.time || t < best.time)) { best.time = t; best.win = true; G.best = best; store.set('sm_game_best', best); }
}
function quitToSite() {
  AU.play('click');
  if (window.parent && window.parent !== window && window.parent.SM && window.parent.SM.game) {
    window.parent.SM.game.close();
  } else {
    location.href = '../';
  }
}
function setupUI() {
  // انتخاب سختی
  const diffBox = $('gmDiff'), diffDesc = $('gmDiffDesc');
  if (diffBox) {
    const setDiff = (d) => {
      if (!DIFFS[d]) return;
      G.diff = d;
      store.set('sm_game_diff', d);
      diffBox.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.d === d));
      if (diffDesc) diffDesc.textContent = DIFFS[d].desc;
      if (!G.started) { G.money = DIFFS[d].start; refreshHud(); }
    };
    diffBox.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { setDiff(b.dataset.d); AU.play('click'); }));
    setDiff(G.diff);
  }
  $('gmStartBtn').addEventListener('click', startGame);
  $('gmHelpBtn').addEventListener('click', () => { $('gmHelp').classList.add('open'); AU.play('click'); });
  $('gmHelpClose').addEventListener('click', () => { $('gmHelp').classList.remove('open'); AU.play('click'); });
  $('gmSetBtn').addEventListener('click', () => { $('gmSettings').classList.add('open'); AU.play('click'); });
  $('gmSetClose').addEventListener('click', () => { $('gmSettings').classList.remove('open'); AU.play('click'); });
  $('gmExitBtn').addEventListener('click', quitToSite);
  $('gmMapBtn').addEventListener('click', () => toggleMap());
  $('gmBuildBtn').addEventListener('click', () => togglePanel());
  $('gmPanelClose').addEventListener('click', () => togglePanel(false));
  $('gmPauseBtn').addEventListener('click', () => togglePause());
  $('gmResumeBtn').addEventListener('click', () => togglePause(false));
  $('gmPauseHelpBtn').addEventListener('click', () => $('gmHelp').classList.add('open'));
  $('gmPauseSetBtn').addEventListener('click', () => $('gmSettings').classList.add('open'));
  $('gmQuitBtn').addEventListener('click', quitToSite);
  $('gmAgainBtn').addEventListener('click', () => location.reload());
  $('gmEndExitBtn').addEventListener('click', quitToSite);
  $('gmSoundBtn').addEventListener('click', () => {
    G.sound = !G.sound;
    AU.setMuted(!G.sound);
    $('gmSoundBtn').textContent = G.sound ? '🔊' : '🔇';
    saveSettings();
  });
  // صدا
  AU.setMuted(!G.sound);
  $('gmSoundBtn').textContent = G.sound ? '🔊' : '🔇';
  // کیفیت
  const q = $('gmQuality');
  q.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    G.quality = b.dataset.q;
    q.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    if (G.quality !== 'auto') G.qLevel = ({ low: 0, medium: 1, high: 2 })[G.quality];
    applyQuality(); saveSettings(); AU.play('click');
  }));
  q.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.q === G.quality));
  const s = $('gmSound');
  s.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    G.sound = b.dataset.s === 'on';
    AU.setMuted(!G.sound);
    $('gmSoundBtn').textContent = G.sound ? '🔊' : '🔇';
    s.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    saveSettings(); AU.play('click');
  }));
  s.querySelectorAll('button').forEach(x => x.classList.toggle('on', (x.dataset.s === 'on') === G.sound));
  $('gmWipeBtn').addEventListener('click', () => {
    store.del('sm_game_settings'); store.del('sm_game_best');
    toast('🗑️ ذخیره‌ی محلی پاک شد', '');
  });
  // راست‌کلیک لغو حالت ساخت
  canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (G.placeMode) cancelPlace(); });
  // زبان انگلیسی (ساده‌ی بخش‌های ثابت)
  document.addEventListener('sm:lang', () => {});
}

/* ============================================================
   کنترل لمسی (اندروید / تبلت)
   ============================================================ */
const IS_TOUCH = TOUCH_DEVICE;
const joy = { x: 0, z: 0, id: null };
function setupTouch() {
  const root = $('gameRoot');
  if (!IS_TOUCH) return;
  root.classList.add('touch');
  const touch = $('gmTouch');
  if (touch) { touch.classList.add('on'); touch.setAttribute('aria-hidden', 'false'); }
  const stick = $('gmStick'), knob = $('gmStickKnob');
  if (stick && knob) {
    const R = 42;
    const setKnob = (dx, dy) => { knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; };
    stick.addEventListener('pointerdown', e => {
      joy.id = e.pointerId;
      try { stick.setPointerCapture(e.pointerId); } catch (err) {}
      AU.unlock();
      e.preventDefault();
    });
    stick.addEventListener('pointermove', e => {
      if (joy.id !== e.pointerId) return;
      const r = stick.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2);
      let dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = dx / d * R; dy = dy / d * R; }
      setKnob(dx, dy);
      joy.x = dx / R; joy.z = dy / R;
      e.preventDefault();
    });
    const end = e => {
      if (joy.id !== e.pointerId) return;
      joy.id = null; joy.x = 0; joy.z = 0;
      setKnob(0, 0);
    };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
  }
  const tMap = $('gmTMap'); if (tMap) tMap.addEventListener('click', () => toggleMap());
  const tBuild = $('gmTBuild'); if (tBuild) tBuild.addEventListener('click', () => togglePanel());
  const tFire = $('gmTFire'); if (tFire) tFire.addEventListener('click', () => {
    if (!G.started || G.over) return;
    if (G.cooldown > 0) { toast('⏳ کولداون موشک (' + Math.ceil(G.cooldown) + ' ثانیه)', 'warn'); return; }
    toggleMap(true);
  });
  // زوم با دو انگشت
  let pinch = 0;
  canvas.addEventListener('touchmove', e => {
    if (e.touches.length === 2) {
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY);
      if (pinch) G.camDist = clamp(G.camDist * (pinch / d), 12, 44);
      pinch = d;
      e.preventDefault();
    } else pinch = 0;
  }, { passive: false });
}

/* ============================================================
   حلقه‌ی اصلی
   ============================================================ */
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  waterMat.uniforms.uTime.value = G.time;
  if (G.starMat) G.starMat.uniforms.uT.value = G.time;
  updateTraj();
  updateDamageNumbers(dt);
  if (G.mapOpen) updateReadyBar();
  if (G.started && !G.paused && !G.over) {
    G.time += dt;
    G.money += incomeRate() * dt;
    G.cooldown = Math.max(0, G.cooldown - dt);
    updatePlayer(dt);
    updateConstruction(dt);
    updateDefenses(dt);
    updateShots(dt);
    updateMissiles(dt);
    updateCastles(dt);
    updateAI(dt);
    updateGhost();
    // جزیره‌ی جایزه: بازگشت
    if (!G.center.alive) {
      G.center.timer -= dt;
      if (G.center.timer <= 0) {
        G.center.alive = true; G.center.hp = G.center.max;
        G.center.mesh.visible = true;
        toast('💰 جزیره‌ی جایزه دوباره ظاهر شد', 'gold');
      }
    }
    // بازسازی موشک‌های مصرفی و خودکار
    if (Math.floor(G.time * 2) !== Math.floor((G.time - dt) * 2)) refreshHud();
    autoQuality(dt);
  } else if (!G.started) {
    G.time += dt;
    // چرخش آرام دوربین در منو
    const a = G.time * 0.07;
    camera.position.lerp(new THREE.Vector3(Math.cos(a) * 200, 95, Math.sin(a) * 200), clamp(2 * dt, 0, 1));
    camera.lookAt(0, 12, 0);
  }
  // افکت‌ها
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.t += dt;
    const f = clamp(e.t / e.dur, 0, 1);
    if (e.kind === 'flash') {
      e.mesh.scale.setScalar(1 + f * e.blast * 1.6);
      e.mesh.material.opacity = 0.95 * (1 - f);
    } else if (e.kind === 'ring') {
      e.mesh.scale.setScalar(1 + f * e.blast * 2.2);
      e.mesh.material.opacity = 0.8 * (1 - f);
    } else if (e.kind === 'light') {
      e.mesh.intensity *= Math.pow(0.001, dt * 3);
    }
    if (f >= 1) {
      if (e.kind === 'light') scene.remove(e.mesh);
      else e.mesh.visible = false;
      effects.splice(i, 1);
    }
  }
  if (particles) particles.update(dt);
  // پالس سپر محافظتی
  for (const c of G.castles) {
    if (!c.dome.visible) continue;
    const w = c.dome.children[1];
    if (w && w.material) w.material.opacity = 0.18 + 0.1 * Math.sin(G.time * 4);
  }
  // نقشه: به‌روزرسانی زنده
  if (G.mapOpen) drawMap();
  renderer.render(scene, camera);
}

/* ============================================================
   راه‌اندازی
   ============================================================ */
function init() {
  buildWorld();
  particles = new Particles(TOUCH_DEVICE ? 500 : 650);
  // در دستگاه‌های لمسی ضعیف، کیفیت خودکار از سطح پایین شروع می‌کند
  if (TOUCH_DEVICE && G.quality === 'auto') G.qLevel = 0;
  applyQuality();
  setupInput();
  setupUI();
  setupMap();
  setupTargetMarker();
  setupTouch();
  resize();
  refreshHud();
  // اگر در iframe نیست، دکمه‌ی خروج متن متفاوت دارد
  if (window.parent === window) $('gmExitBtn').textContent = '✕ بازگشت به سایت';
  renderer.setAnimationLoop(loop);
}
init();
