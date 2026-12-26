'use strict';
/* Проигрывание через Web Audio: записанный рояль, до его загрузки — простой синтез. */
(function () {
  const H = window.H;
  const A = (H.Audio = { ctx: null, master: null, timers: [], src: null });
  A.level = 2.3;
  // клавиша под пальцем: звук сразу и коротко
  A.key = midi => A.play([{ midi, start: 0, dur: 3 }], 120, null, null, 0.005);
  const waves = new WeakMap();
  const wave = (ctx, midi) => {
    let m = waves.get(ctx);
    if (!m) waves.set(ctx, (m = {}));
    const k = midi < 52 ? 0 : midi < 67 ? 1 : 2;
    if (!m[k]) {
      const n = [14, 10, 6][k], re = new Float32Array(n + 1), im = new Float32Array(n + 1);
      for (let h = 1; h <= n; h++) im[h] = Math.exp(-[0.32, 0.5, 0.8][k] * (h - 1)) * (h === 1 && k === 0 ? 0.8 : 1);
      m[k] = ctx.createPeriodicWave(re, im);
    }
    return m[k];
  };
  // записи рояля: каждая третья клавиша, соседние получаются сдвигом не больше чем на полтона
  const keys = {};
  A.loadPiano = async () => {
    const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!C || !H.PIANO) return;
    const ctx = new C(1, 1, 44100);
    await Promise.all(Object.keys(H.PIANO).map(async k => {
      try {
        const b = await ctx.decodeAudioData(Uint8Array.from(atob(H.PIANO[k]), c => c.charCodeAt(0)).buffer), x = b.getChannelData(0);
        let pk = 0, i = 0;
        for (const v of x) if (Math.abs(v) > pk) pk = Math.abs(v);
        while (i < x.length && Math.abs(x[i]) < pk * 0.015) i++; // кодек может добавить тишину в начало
        keys[k] = { b, at: Math.max(0, i / b.sampleRate - 0.001) };
      } catch (e) { /* останется синтез */ }
    }));
    H.PIANO = null;
    A.ready = Object.keys(keys).length;
  };
  // один звук: st и en — секунды по часам ctx
  A.tone = (ctx, dest, midi, st, en, vel, synth, ring) => {
    const k = Math.max(36, Math.min(96, Math.round(midi / 3) * 3)), p = !synth && keys[k];
    if (p) {
      const g = ctx.createGain(), s = ctx.createBufferSource();
      s.buffer = p.b; s.playbackRate.value = Math.pow(2, (midi - k) / 12);
      g.gain.setValueAtTime((vel || 1) * A.level, st);
      if (!ring) g.gain.setTargetAtTime(0.0001, st + 0.12, midi < 50 ? 1.1 : 0.85); // естественно, но без долгого хвоста
      g.gain.setTargetAtTime(0, Math.max(st + 0.08, en), 0.045); // демпфер
      s.connect(g); g.connect(dest); s.start(st, p.at); s.stop(en + 0.4);
      return;
    }
    const g = ctx.createGain(), v = (vel || 1) * 0.5, tau = 1.6 * Math.pow(2, (60 - midi) / 18);
    g.gain.setValueAtTime(0, st);
    g.gain.linearRampToValueAtTime(v, st + 0.006);
    g.gain.setTargetAtTime(v * 0.55, st + 0.008, 0.09);
    g.gain.setTargetAtTime(v * 0.08, st + 0.3, tau);
    g.gain.setTargetAtTime(0, Math.max(st + 0.03, en - 0.03), 0.035);
    g.connect(dest);
    const o = ctx.createOscillator();
    o.setPeriodicWave(wave(ctx, midi));
    o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    o.connect(g); o.start(st); o.stop(en + 0.3);
  };
  /* iPhone глушит звук страниц вместе с беззвучным режимом, если не сказать, что это музыка */
  let hush = null;
  A.session = rec => {
    if (navigator.audioSession) { try { navigator.audioSession.type = rec ? 'play-and-record' : 'playback'; } catch (e) { /* старый iOS */ } return; }
    if (rec || hush || !/iP(hone|ad|od)/.test(navigator.userAgent)) return;
    hush = new Audio('data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA=='); // тишина по кругу делает то же на старых iPhone
    hush.loop = true; hush.play().catch(() => { hush = null; });
  };
  A.context = () => {
    A.session(false);
    const C = window.AudioContext || window.webkitAudioContext, s = A.ctx && A.ctx.state;
    // после звонка, микрофона или сворачивания старый выход может замолчать насовсем
    if (A.ctx && (s === 'closed' || s === 'interrupted' || (s === 'running' && A.stale))) { try { A.ctx.close(); } catch (e) { /* уже закрыт */ } A.ctx = null; }
    A.stale = false;
    try { A.ctx = A.ctx || new C(); } catch (e) { return null; }
    if (A.ctx.state !== 'running' && A.ctx.resume) A.ctx.resume().catch(() => { A.stale = true; });
    return A.ctx;
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { A.stop(); A.stale = true; } });

  /* кнопка звука: треугольник запускает, во время звука на его месте квадрат */
  const ICO = '<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path class="tri" d="M8 5.400v13.200c0 .9 1 1.450 1.750 .95l10-6.600c.7-.45 .7-1.450 0-1.900l-10-6.600C9 3.950 8 4.500 8 5.400z"/><rect class="sq" x="6" y="6" width="12" height="12" rx="2.600"/></svg>';
  A.owner = null;
  const own = b => { if (A.owner) { A.owner.classList.remove('playing'); A.owner.setAttribute('aria-pressed', 'false'); } A.owner = b; if (b) { b.classList.add('playing'); b.setAttribute('aria-pressed', 'true'); } };
  H.playBtn = (b, start) => {
    const t = b.textContent.trim();
    b.classList.add('pb'); if (!t) b.classList.add('round');
    b.innerHTML = ICO + (t ? `<span>${t}</span>` : '');
    b.setAttribute('aria-pressed', 'false'); if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', t || 'Слушать');
    b.addEventListener('click', () => { if (A.owner === b) { A.stop(); return; } if (start() !== false && A.busy) own(b); });
    b.own = () => { if (A.busy) own(b); };
  };
  A.stop = () => {
    A.busy = false; own(null);
    A.timers.forEach(clearTimeout);
    A.timers = [];
    if (A.src) { try { A.src.onended = null; A.src.stop(); } catch (e) { /* уже остановлен */ } A.src = null; }
    if (A.master) { try { A.master.gain.setTargetAtTime(0, A.ctx.currentTime, 0.02); } catch (e) { /* ignore */ } A.master = null; }
    const f = A.onstop; A.onstop = null; if (f) f();
  };
  // щелчок счёта: 2 — первая доля, 1 — остальные, 0.5 — тихо под музыку
  const tick = (ctx, out, t, k) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = k > 1 ? 1760 : 1320;
    g.gain.setValueAtTime(0.5 * Math.min(1, k), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.06);
  };
  A.play = (notes, bpm, onTick, onEnd, lag, from) => {
    A.stop();
    if (from) notes = notes.filter(n => n.start >= from - 0.01).map(n => ({ ...n, start: n.start - from }));
    from = from || 0;
    const ctx = A.context();
    if (!ctx) return false;
    const s16 = 60 / bpm / 4, t0 = ctx.currentTime + (lag || 0.1);
    const master = (A.master = ctx.createGain());
    master.gain.value = 0.42;
    const cmp = ctx.createDynamicsCompressor();
    master.connect(cmp); cmp.connect(ctx.destination);
    let end = 0;
    for (const n of notes) { end = Math.max(end, n.start + n.dur); if (n.click) { tick(ctx, master, t0 + n.start * s16, n.click); continue; } A.tone(ctx, master, n.midi, t0 + n.start * s16, t0 + (n.start + n.dur) * s16); }
    const ons = [...new Set(notes.map(n => n.start))].sort((a, b) => a - b);
    for (const t of ons) A.timers.push(setTimeout(() => onTick && onTick(t + from), (t * s16 + (lag || 0.1)) * 1000));
    A.timers.push(setTimeout(() => { A.busy = false; own(null); A.onstop = null; onTick && onTick(null); onEnd && onEnd(); }, (end * s16 + 0.3) * 1000));
    A.busy = true; A.onstop = () => onTick && onTick(null);
    return true;
  };
  // проиграть кусок записи
  A.playBuffer = (x, sr, onTime, onEnd, onStop) => {
    A.stop();
    const ctx = A.context();
    if (!ctx || !x.length) return false;
    const b = ctx.createBuffer(1, x.length, sr);
    b.copyToChannel(x, 0);
    const s = (A.src = ctx.createBufferSource());
    s.buffer = b; s.connect(ctx.destination);
    const t0 = ctx.currentTime;
    s.onended = () => { A.src = null; A.timers.forEach(clearInterval); A.timers = []; A.busy = false; own(null); A.onstop = null; onEnd && onEnd(); };
    s.start(); A.busy = true; A.onstop = onStop || null;
    if (onTime) A.timers.push(setInterval(() => onTime(ctx.currentTime - t0), 40));
    return true;
  };
  // записать ноты в массив отсчётов (для примеров диктантов)
  A.render = async (notes, bpm, sr) => {
    const s16 = 60 / bpm / 4, end = Math.max(...notes.map(n => n.start + n.dur)) * s16 + 1;
    const C = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx = new C(1, Math.ceil(end * sr), sr);
    const g = ctx.createGain(); g.gain.value = 0.35; g.connect(ctx.destination);
    for (const n of notes) A.tone(ctx, g, n.midi, 0.25 + n.start * s16, 0.25 + (n.start + n.dur) * s16, n.vel, false, true); // как на записи: струны звучат до снятия
    const b = await ctx.startRendering();
    return b.getChannelData(0).slice();
  };
})();
