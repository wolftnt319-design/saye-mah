/* ============================================================
   سایه‌ی ماه — ویجت آب و هوا
   ------------------------------------------------------------
   • منبع: Open-Meteo (رایگان، بدون کلید)
   • کش محلی ۱۵ دقیقه‌ای؛ در حالت آفلاین آخرین داده نمایش داده می‌شود
   • اگر اجازه‌ی موقعیت داده نشود یا شبکه نبود، به‌محض خطا پیام می‌دهد
   و هیچ داده‌ی شخصی جایی ذخیره نمی‌شود.
   ============================================================ */
(function () {
  'use strict';
  const CACHE_KEY = 'sm_weather';
  const TTL = 15 * 60 * 1000;
  const $ = id => document.getElementById(id);

  const CITIES = [
    { name: ['تهران', 'Tehran'], lat: 35.6892, lon: 51.3890 },
    { name: ['مشهد', 'Mashhad'], lat: 36.2970, lon: 59.6060 },
    { name: ['اصفهان', 'Isfahan'], lat: 32.6546, lon: 51.6680 },
    { name: ['شیراز', 'Shiraz'], lat: 29.5918, lon: 52.5837 },
    { name: ['تبریز', 'Tabriz'], lat: 38.0800, lon: 46.2919 },
    { name: ['فرانکفورت', 'Frankfurt'], lat: 50.1109, lon: 8.6821 }
  ];

  // کدهای WMO → متن فارسی + نماد
  const CODE = {
    0: ['صاف', '☀️'], 1: ['تقریباً صاف', '🌤️'], 2: ['نیمه‌ابری', '⛅'], 3: ['ابری', '☁️'],
    45: ['مه', '🌫️'], 48: ['مه‌یخ‌زده', '🌫️'],
    51: ['نم‌نم باران خفیف', '🌦️'], 53: ['نم‌نم باران', '🌦️'], 55: ['نم‌نم باران شدید', '🌧️'],
    56: ['باران یخی خفیف', '🌧️'], 57: ['باران یخی', '🌧️'],
    61: ['باران خفیف', '🌧️'], 63: ['باران', '🌧️'], 65: ['باران شدید', '🌧️'],
    66: ['باران یخی شدید', '🌧️'], 67: ['باران یخی شدید', '🌧️'],
    71: ['برف خفیف', '🌨️'], 73: ['برف', '🌨️'], 75: ['برف شدید', '❄️'], 77: ['دانه‌ی برف', '🌨️'],
    80: ['رگبار خفیف', '🌦️'], 81: ['رگبار', '🌧️'], 82: ['رگبار شدید', '⛈️'],
    85: ['رگبار برفی', '🌨️'], 86: ['رگبار برفی شدید', '🌨️'],
    95: ['رعدوبرق', '⛈️'], 96: ['رعدوبرق با تگرگ', '⛈️'], 99: ['رعدوبرق با تگرگ', '⛈️']
  };

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  const t = (k, f) => (window.SM && SM.i18n && SM.i18n.t) ? SM.i18n.t(k, f) : f;
  const isFa = () => (window.SM && SM.i18n && SM.i18n.lang === 'en') ? 1 : 0;
  const WIND_UNIT = ' km/h'; // Open-Meteo پیش‌فرض کیلومتر بر ساعت برمی‌گرداند

  function cityName(c) { return c.name[isFa()]; }

  function readCache() {
    const c = store.get(CACHE_KEY, null);
    if (!c || !c.json || !c.json.current) return null;
    return c;
  }

  function descOf(code, isDay) {
    const d = CODE[code] || ['نامشخص', '🌡️'];
    let icon = d[1];
    if (!isDay && (code === 0 || code === 1 || code === 2)) icon = '🌙';
    return { text: d[0], icon };
  }

  function render(json, name, stale) {
    const c = json.current || {};
    if (typeof c.temperature_2m !== 'number') return false;
    const d = descOf(c.weather_code == null ? 0 : c.weather_code, c.is_day !== 0);
    $('wxIcon').textContent = d.icon;
    $('wxTemp').textContent = Math.round(c.temperature_2m);
    $('wxCity').textContent = name;
    $('wxDesc').textContent = d.text;
    $('wxFeel').textContent = t('wx.feel', 'حس دما') + ' ' + Math.round(c.apparent_temperature == null ? c.temperature_2m : c.apparent_temperature) + '°';
    $('wxHum').textContent = Math.round(c.relative_humidity_2m == null ? 0 : c.relative_humidity_2m) + '٪';
    $('wxWind').textContent = Math.round(c.wind_speed_10m == null ? 0 : c.wind_speed_10m) + WIND_UNIT;
    $('wxTime').textContent = new Date().toLocaleTimeString(isFa() ? 'en-GB' : 'fa-IR', { hour: '2-digit', minute: '2-digit' });
    const note = $('wxNote');
    if (note) note.textContent = stale ? t('wx.stale', 'آخرین داده‌ی موجود (آفلاین)') : t('wx.live', 'زنده');
    return true;
  }

  function showCached() {
    const c = readCache();
    if (!c) return false;
    const stale = Date.now() - (c.ts || 0) > TTL;
    return render(c.json, c.name, stale);
  }

  async function load(lat, lon, name, save) {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&timezone=auto';
    const ctrl = ('AbortController' in window) ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 9000) : null;
    try {
      const res = await fetch(url, Object.assign({
        credentials: 'omit', referrerPolicy: 'no-referrer'
      }, ctrl ? { signal: ctrl.signal } : {}));
      if (!res.ok) throw new Error('http ' + res.status);
      const json = await res.json();
      if (!json || !json.current) throw new Error('bad payload');
      if (save) store.set(CACHE_KEY, { lat, lon, name, ts: Date.now(), json });
      return render(json, name, false);
    } catch (err) {
      const ok = showCached();
      const note = $('wxNote');
      if (note && !ok) note.textContent = t('wx.error', 'در دریافت هوا مشکل پیش آمد — دوباره تلاش کن.');
      return ok;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function buildCities() {
    const box = $('wxCities');
    if (!box) return;
    box.innerHTML = '';
    CITIES.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'wx-city' + (i === 0 ? ' on' : '');
      b.textContent = cityName(c);
      b.dataset.lat = c.lat; b.dataset.lon = c.lon; b.dataset.name = c.name.join('|');
      b.addEventListener('click', () => {
        box.querySelectorAll('.wx-city').forEach(x => x.classList.toggle('on', x === b));
        const nm = b.dataset.name.split('|');
        load(+b.dataset.lat, +b.dataset.lon, nm[isFa()], true);
      });
      box.appendChild(b);
    });
  }

  function initGeo() {
    const btn = $('wxGeo');
    if (!btn) return;
    btn.addEventListener('click', () => {
      if (!('geolocation' in navigator)) {
        $('wxNote').textContent = t('wx.noGeo', 'مرورگر موقعیت را پشتیبانی نمی‌کند.');
        return;
      }
      $('wxNote').textContent = t('wx.wait', 'در حال یافتن موقعیت…');
      navigator.geolocation.getCurrentPosition(
        pos => {
          const nm = isFa() ? ['My location'] : ['موقعیت شما'];
          load(pos.coords.latitude, pos.coords.longitude, nm[0], true);
        },
        () => { $('wxNote').textContent = t('wx.denied', 'اجازه‌ی موقعیت داده نشد.'); showCached(); },
        { timeout: 9000, maximumAge: 10 * 60 * 1000 }
      );
    });
  }

  function start() {
    if (!$('wxTemp')) return;
    buildCities();
    initGeo();
    const cached = readCache();
    if (cached) {
      const nm = cached.name;
      render(cached.json, Array.isArray(nm) ? nm[isFa()] : nm, true);
      if (Date.now() - (cached.ts || 0) < TTL) return;   // کش تازه است
    }
    const first = CITIES[0];
    load(first.lat, first.lon, cityName(first), true);
  }

  window.SMWeather = { start, load };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
