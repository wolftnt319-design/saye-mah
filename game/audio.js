/* ============================================================
   جنگ موشکی — موتور صدای رویه‌ای (WebAudio)
   همه‌ی صداها سنتز می‌شوند؛ هیچ فایل خارجی لازم نیست و
   چون از اینternet ملی/آفلاین هم کار می‌کند.
   ============================================================ */
(function () {
  'use strict';
  let ctx = null, master = null, noiseBuf = null;
  let muted = false, ready = false;

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    // نویز سفید یک‌بار ساخته می‌شود و برای همه‌ی افکت‌ها استفاده می‌شود
    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    ready = true;
    return true;
  }
  function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }
  function now() { return ctx.currentTime; }

  function noise(dur, filterType, f0, f1, gain, when, q) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType || 'lowpass';
    flt.Q.value = q || 0.8;
    const t = when || now();
    flt.frequency.setValueAtTime(f0 || 800, t);
    if (f1) flt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.3, t + Math.min(0.05, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur + 0.05);
  }
  function tone(type, f0, f1, dur, gain, when) {
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    const t = when || now();
    o.frequency.setValueAtTime(f0 || 440, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.2, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  const S = {
    unlock() { if (ensure()) resume(); },
    click() { if (!ensure()) return; resume(); tone('triangle', 660, 440, 0.07, 0.12); },
    launch() {
      if (!ensure()) return; resume();
      noise(1.1, 'bandpass', 300, 2400, 0.35, now(), 1.2);
      tone('sawtooth', 140, 60, 0.9, 0.12);
    },
    interceptor() {
      if (!ensure()) return; resume();
      noise(0.7, 'bandpass', 900, 2600, 0.22, now(), 1.5);
    },
    laser() {
      if (!ensure()) return; resume();
      tone('sawtooth', 1800, 220, 0.35, 0.16);
      tone('square', 900, 180, 0.3, 0.07);
    },
    railgun() {
      if (!ensure()) return; resume();
      noise(0.5, 'highpass', 1200, 300, 0.3);
      tone('square', 90, 40, 0.45, 0.22);
    },
    explosion(big) {
      if (!ensure()) return; resume();
      const g = big ? 0.6 : 0.4;
      noise(big ? 1.6 : 0.9, 'lowpass', 900, 60, g);
      tone('sine', big ? 90 : 120, 32, big ? 1.2 : 0.7, 0.5);
      noise(0.25, 'highpass', 2500, 800, 0.12);
    },
    hit() { if (!ensure()) return; resume(); noise(0.25, 'lowpass', 1400, 200, 0.25); tone('sine', 200, 70, 0.22, 0.2); },
    coin() {
      if (!ensure()) return; resume();
      tone('sine', 880, 880, 0.09, 0.16);
      tone('sine', 1320, 1320, 0.16, 0.16, now() + 0.09);
    },
    build() { if (!ensure()) return; resume(); tone('square', 220, 180, 0.08, 0.1); tone('square', 330, 260, 0.08, 0.1, now() + 0.1); },
    alarm() {
      if (!ensure()) return; resume();
      for (let i = 0; i < 3; i++) {
        tone('square', 620, 620, 0.16, 0.12, now() + i * 0.36);
        tone('square', 470, 470, 0.16, 0.12, now() + i * 0.36 + 0.18);
      }
    },
    dome() { if (!ensure()) return; resume(); tone('sine', 300, 900, 0.8, 0.14); tone('sine', 450, 1350, 0.8, 0.08); },
    win() {
      if (!ensure()) return; resume();
      [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.3, 0.16, now() + i * 0.14));
    },
    lose() {
      if (!ensure()) return; resume();
      [392, 330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.98, 0.34, 0.16, now() + i * 0.16));
    }
  };

  window.SM_AUDIO = {
    play(name, arg) { if (muted) return; try { S[name] && S[name](arg); } catch (e) {} },
    unlock() { S.unlock(); },
    setMuted(v) { muted = !!v; },
    get muted() { return muted; },
    get supported() { return ready || !!(window.AudioContext || window.webkitAudioContext); }
  };
})();
