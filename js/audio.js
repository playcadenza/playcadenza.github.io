'use strict';
/* Проигрывание через Web Audio: мягкий фортепианный тембр. */
(function () {
  const H = window.H;
  const A = (H.Audio = { ctx: null, master: null, timers: [], src: null });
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
  // один звук: st и en — секунды по часам ctx
  A.tone = (ctx, dest, midi, st, en, vel) => {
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
  A.context = () => {
    try { A.ctx = A.ctx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    if (A.ctx.resume) A.ctx.resume();
    return A.ctx;
  };
  A.stop = () => {
    A.timers.forEach(clearTimeout);
    A.timers = [];
    if (A.src) { try { A.src.onended = null; A.src.stop(); } catch (e) { /* уже остановлен */ } A.src = null; }
    if (A.master) { try { A.master.gain.setTargetAtTime(0, A.ctx.currentTime, 0.02); } catch (e) { /* ignore */ } A.master = null; }
    const f = A.onstop; A.onstop = null; if (f) f();
  };
  A.play = (notes, bpm, onTick, onEnd) => {
    A.stop();
    const ctx = A.context();
    if (!ctx) return false;
    const s16 = 60 / bpm / 4, t0 = ctx.currentTime + 0.1;
    const master = (A.master = ctx.createGain());
    master.gain.value = 0.42;
    const cmp = ctx.createDynamicsCompressor();
    master.connect(cmp); cmp.connect(ctx.destination);
    let end = 0;
    for (const n of notes) { end = Math.max(end, n.start + n.dur); A.tone(ctx, master, n.midi, t0 + n.start * s16, t0 + (n.start + n.dur) * s16); }
    const ons = [...new Set(notes.map(n => n.start))].sort((a, b) => a - b);
    for (const t of ons) A.timers.push(setTimeout(() => onTick && onTick(t), (t * s16 + 0.1) * 1000));
    A.timers.push(setTimeout(() => { onTick && onTick(null); onEnd && onEnd(); }, (end * s16 + 0.3) * 1000));
    return true;
  };
  // проиграть кусок записи
  A.playBuffer = (x, sr, onTime, onEnd) => {
    A.stop();
    const ctx = A.context();
    if (!ctx || !x.length) return false;
    const b = ctx.createBuffer(1, x.length, sr);
    b.copyToChannel(x, 0);
    const s = (A.src = ctx.createBufferSource());
    s.buffer = b; s.connect(ctx.destination);
    const t0 = ctx.currentTime;
    s.onended = () => { A.src = null; A.timers.forEach(clearInterval); A.timers = []; onEnd && onEnd(); };
    s.start();
    if (onTime) A.timers.push(setInterval(() => onTime(ctx.currentTime - t0), 60));
    return true;
  };
  // записать ноты в массив отсчётов (для примеров диктантов)
  A.render = async (notes, bpm, sr) => {
    const s16 = 60 / bpm / 4, end = Math.max(...notes.map(n => n.start + n.dur)) * s16 + 1;
    const C = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx = new C(1, Math.ceil(end * sr), sr);
    const g = ctx.createGain(); g.gain.value = 0.35; g.connect(ctx.destination);
    for (const n of notes) A.tone(ctx, g, n.midi, 0.25 + n.start * s16, 0.25 + (n.start + n.dur) * s16, n.vel);
    const b = await ctx.startRendering();
    return b.getChannelData(0).slice();
  };
})();
