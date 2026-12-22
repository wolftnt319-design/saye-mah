/* ============================================================
   سایه‌ی ماه — اجراکننده‌ی بازی «جنگ موشکی»
   بازی داخل یک iframe تمام‌صفحه و کاملاً جدا از سایت باز می‌شود؛
   با بستن، iframe حذف و حافظه آزاد می‌شود. هیچ استایل/اسکریپتی
   به سایت اصلی دست نمی‌زند.
   ============================================================ */
(function () {
  'use strict';
  const OVERLAY_ID = 'smGameOverlay';
  const FRAME_ID = 'smGameFrame';
  let overlay = null, frame = null;

  function build() {
    overlay = document.createElement('div');
    overlay.className = 'game-overlay';
    overlay.id = OVERLAY_ID;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'بازی جنگ موشکی');

    frame = document.createElement('iframe');
    frame.className = 'game-frame';
    frame.id = FRAME_ID;
    frame.title = 'جنگ موشکی — بازی سه‌بعدی';
    frame.setAttribute('allow', 'autoplay; fullscreen');
    frame.src = 'game/index.html';

    const close = document.createElement('button');
    close.className = 'game-close';
    close.type = 'button';
    close.innerHTML = '<span aria-hidden="true">✕</span><span class="gc-lbl">بستن بازی</span>';
    close.addEventListener('click', destroy);

    overlay.appendChild(frame);
    overlay.appendChild(close);
    document.body.appendChild(overlay);
    document.body.classList.add('game-open');
    // اسکرول صفحه‌ی اصلی قفل شود تا بازی تمیز باشد
    overlay.addEventListener('pointerdown', e => { if (e.target === overlay) destroy(); });
    return true;
  }

  function destroy() {
    if (frame) { frame.src = 'about:blank'; }
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null; frame = null;
    document.body.classList.remove('game-open');
  }

  function open() {
    if (overlay) { overlay.classList.add('open'); return; }
    build();
    overlay.classList.add('open');
  }

  function isOpen() { return !!overlay; }

  function bind() {
    const links = document.querySelectorAll('a[href="game/"], a[href="./game/"], a[href$="/game/"], a[href$="/game/index.html"]');
    links.forEach(a => {
      if (a.dataset.smGameBound) return;
      a.dataset.smGameBound = '1';
      a.addEventListener('click', e => {
        // لینک‌های داخلی سایت: به‌جای ناوبری، پوشش بازی باز شود
        const href = a.getAttribute('href') || '';
        if (href.indexOf('game') === -1) return;
        e.preventDefault();
        open();
        const nl = document.getElementById('navLinks');
        if (nl) {
          nl.classList.remove('open');
          const bg = document.getElementById('burger');
          if (bg) { bg.setAttribute('aria-expanded', 'false'); bg.textContent = '☰'; }
        }
      });
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && isOpen()) destroy();
    });
  }

  window.SM = window.SM || {};
  window.SM.game = { open, close: destroy, isOpen };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
