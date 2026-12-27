/* ============================================================
   سایه‌ی ماه — پخش‌کننده‌ی فیلم معرفی (کنار منوی ورود به چت)
   ------------------------------------------------------------
   • پخش خودکارِ بی‌صدا (autoplay muted) طبق سیاست مرورگرها، با
     احترام به prefers-reduced-motion و Save-Data
   • کنترل‌های سفارشی و دسترس‌پذیر: پخش/توقف، نوار زمان (کلیک، کشیدن،
     کلیدهای جهت)، صدا، تمام‌صفحه، نمایش زمان
   • وقتی فیلم از دید خارج شود یا تب پنهان شود، خودکار متوقف می‌شود
     تا پردازنده/باتری/داده هدر نرود
   • بدون هیچ وابستگی خارجی و بدون innerHTML (بدون سطح حمله‌ی XSS)
   ============================================================ */
(function () {
  'use strict';

  const root = document.querySelector('[data-film]');
  if (!root) return;
  const video = root.querySelector('[data-film-video]');
  if (!video) return;

  const toggles = Array.prototype.slice.call(root.querySelectorAll('[data-film-toggle]'));
  const track = root.querySelector('[data-film-track]');
  const fill = root.querySelector('[data-film-fill]');
  const timeEl = root.querySelector('[data-film-time]');
  const muteBtn = root.querySelector('[data-film-mute]');
  const fsBtn = root.querySelector('[data-film-fs]');
  const hint = root.querySelector('[data-film-hint]');
  const fallback = root.querySelector('[data-film-fallback]');
  const stage = root.querySelector('.film-stage') || root;
  const smallToggle = toggles.filter(b => !b.classList.contains('film-big'))[0] || null;

  const t = (k, f) => (window.SM && window.SM.i18n && window.SM.i18n.t ? window.SM.i18n.t(k, f) : f);

  const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduce = !!(mq && mq.matches);
  const conn = navigator.connection || {};
  const lightNet = !!(conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ''));

  // فیلم همیشه بی‌صدا شروع می‌شود (سیاست پخش خودکار مرورگرها)؛
  // صدا فقط با کلیک کاربر روشن می‌شود.
  video.muted = true;
  video.defaultMuted = true;
  if (!video.volume) video.volume = 0.9;

  let started = false;      // یک‌بار پخش شده است
  let userPaused = false;   // کاربر خودش متوقف کرده — دیگر خودکار پخش نکن
  let visible = false;
  let dragging = false;
  let broken = false;

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' + s : String(s));
  }

  function sync() {
    if (broken) return;
    const dur = isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const cur = Math.min(video.currentTime || 0, dur || 0);
    if (fill) fill.style.width = (dur ? (cur / dur) * 100 : 0).toFixed(2) + '%';
    if (timeEl) timeEl.textContent = fmt(cur) + ' / ' + fmt(dur);
    if (track) {
      track.setAttribute('aria-valuemax', String(Math.round(dur)));
      track.setAttribute('aria-valuenow', String(Math.round(cur)));
      track.setAttribute('aria-valuetext', fmt(cur) + ' / ' + fmt(dur));
    }

    const paused = video.paused || video.ended;
    root.classList.toggle('is-playing', !paused);
    root.classList.toggle('is-paused', paused);

    const label = paused ? t('cp.filmPlay', 'پخش فیلم') : t('cp.filmPause', 'توقف فیلم');
    toggles.forEach(b => b.setAttribute('aria-label', label));
    if (smallToggle) smallToggle.textContent = paused ? '▶' : '⏸';

    if (muteBtn) {
      const muted = video.muted || video.volume === 0;
      muteBtn.textContent = muted ? '🔇' : '🔊';
      muteBtn.setAttribute('aria-pressed', String(!muted));
      muteBtn.setAttribute('aria-label', muted ? t('cp.filmUnmute', 'روشن کردن صدا') : t('cp.filmMute', 'قطع صدا'));
    }
    if (hint) hint.hidden = !(video.muted && started && !paused);
  }

  function play() {
    if (broken) return;
    started = true;
    userPaused = false;
    const p = video.play();
    if (p && typeof p.then === 'function') p.catch(() => { sync(); });
    sync();
  }

  function pause() {
    try { video.pause(); } catch (e) { /* مرورگرهای قدیمی */ }
    sync();
  }

  function toggle() {
    if (broken) return;
    if (video.paused || video.ended) play();
    else { userPaused = true; pause(); }
  }

  toggles.forEach(b => b.addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    toggle();
  }));

  video.addEventListener('click', toggle);
  ['play', 'pause', 'timeupdate', 'loadedmetadata', 'durationchange', 'volumechange', 'progress', 'seeked', 'ratechange']
    .forEach(ev => video.addEventListener(ev, sync));

  /* ---------- نوار زمان: کلیک، کشیدن با ماوس/لمس و کلیدها ---------- */
  function ratioFromX(clientX) {
    const r = track.getBoundingClientRect();
    if (!r.width) return 0;
    let ratio = (clientX - r.left) / r.width;
    const rtl = getComputedStyle(track).direction === 'rtl';
    if (rtl) ratio = 1 - ratio;
    return Math.min(1, Math.max(0, ratio));
  }

  function seekTo(clientX) {
    if (!isFinite(video.duration) || !video.duration) return;
    video.currentTime = ratioFromX(clientX) * video.duration;
    sync();
  }

  if (track) {
    track.addEventListener('pointerdown', e => {
      dragging = true;
      if (track.setPointerCapture) { try { track.setPointerCapture(e.pointerId); } catch (err) {} }
      seekTo(e.clientX);
      e.preventDefault();
    });
    track.addEventListener('pointermove', e => { if (dragging) seekTo(e.clientX); });
    const stopDrag = () => { dragging = false; };
    track.addEventListener('pointerup', stopDrag);
    track.addEventListener('pointercancel', stopDrag);
    window.addEventListener('pointerup', stopDrag);
    track.addEventListener('keydown', e => {
      const step = e.shiftKey ? 10 : 5;
      if (e.key === 'ArrowRight') { video.currentTime = Math.min(video.duration || 0, video.currentTime + (getComputedStyle(track).direction === 'rtl' ? -step : step)); sync(); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { video.currentTime = Math.max(0, video.currentTime + (getComputedStyle(track).direction === 'rtl' ? step : -step)); sync(); e.preventDefault(); }
      else if (e.key === 'Home') { video.currentTime = 0; sync(); e.preventDefault(); }
      else if (e.key === 'End') { if (isFinite(video.duration)) video.currentTime = video.duration; sync(); e.preventDefault(); }
    });
  }

  /* ---------- صدا ---------- */
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      video.muted = !video.muted;
      if (!video.muted) {
        if (video.volume === 0) video.volume = 1;
        play(); // صدا فقط با اشاره‌ی کاربر روشن می‌شود (سیاست مرورگر)
      }
      sync();
    });
  }

  /* ---------- تمام‌صفحه ---------- */
  if (fsBtn) {
    fsBtn.addEventListener('click', () => {
      if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        return;
      }
      // تمام‌صفحه روی صحنه (نه خود ویدیو) تا کنترل‌های سفارشی هم دیده شوند
      const target = stage || video;
      if (target.requestFullscreen) {
        const p = target.requestFullscreen();
        if (p && p.catch) p.catch(() => {});
      } else if (video.webkitEnterFullscreen) {
        video.webkitEnterFullscreen(); // iOS Safari
      }
    });
  }
  document.addEventListener('fullscreenchange', () => {
    if (fsBtn) fsBtn.setAttribute('aria-label', document.fullscreenElement ? t('cp.filmExitFull', 'خروج از تمام‌صفحه') : t('cp.filmFull', 'تمام‌صفحه'));
  });

  /* ---------- پخش هوشمند ---------- */
  function canAutoplay() {
    return !reduce && !lightNet;
  }

  function kick() {
    if (!canAutoplay() || started || userPaused || broken) {
      root.classList.add('is-paused');
      sync();
      return;
    }
    play();
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        visible = en.isIntersecting;
        if (!canAutoplay() || userPaused || broken) return;
        if (visible && document.visibilityState === 'visible') {
          if (!started) kick();
        } else if (!video.paused) {
          pause();
        }
      });
    }, { threshold: 0.35 });
    io.observe(root);
  } else {
    visible = true;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (!video.paused) pause();
    } else if (!userPaused && started && visible && !broken) {
      play();
    }
  });

  // شروع بعد از بارگذاری صفحه تا فرم ورود و فونت‌ها اولویت داشته باشند
  const scheduleKick = () => setTimeout(kick, 500);
  if (document.readyState === 'complete') scheduleKick();
  else window.addEventListener('load', scheduleKick, { once: true });

  /* ---------- خطا / آفلاین ---------- */
  function showFallback() {
    broken = true;
    root.classList.add('is-broken');
    root.classList.remove('is-playing');
    if (fallback) fallback.hidden = false;
  }
  video.addEventListener('error', showFallback);
  const src = video.querySelector('source');
  if (src) src.addEventListener('error', showFallback);

  // اگر داده‌ای در دسترس نبود (آفلاین بدون کش)، دکمه‌ی دانلود جایگزین می‌شود
  video.addEventListener('stalled', () => { /* صبر می‌کنیم؛ کش/شبکه ممکن است برگردد */ });

  document.addEventListener('sm:lang', sync);
  sync();

  // برای تست/دسترس‌پذیری از بیرون
  window.SM = window.SM || {};
  window.SM.film = { play, pause, toggle, el: video };
})();
