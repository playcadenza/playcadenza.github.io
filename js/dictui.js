'use strict';
/* Раздел «Диктант»: запись → ноты, правка, прослушивание, передача в другие разделы. */
{
  const $ = s => document.querySelector(s);
  const esc = H.esc, D = Dictation, SR = D.SR, UI = H.UI;
  const TYPES = { mono: { n: 'Одноголосный', K: 1 }, two: { n: 'Двухголосный', K: 2 }, three: { n: 'Трёхголосный', K: 3 }, four: { n: 'Гармонический', K: 4 }, rhythm: { n: 'Ритмический', K: 1 } };
  const VN = { 1: ['Мелодия'], 2: ['Верхний голос', 'Нижний голос'], 3: ['Верхний голос', 'Средний голос', 'Нижний голос'], 4: ['Сопрано', 'Альт', 'Тенор', 'Бас'] };
  const st = { x: null, name: '', a: 0, b: 0, frags: [], an: null, sc: null, sel: null, typ: 'mono', busy: false };

  $('#d-key').innerHTML = '<option value="auto">авто</option>' + UI.keyOptions();
  $('#d-meter').innerHTML = '<option value="auto">авто</option>' + ['2/4', '3/4', '4/4', '3/8', '6/8', '9/8', '12/8', '3/2'].map(m => `<option>${m}</option>`).join('');
  $('#d-pickup').innerHTML = '<option value="auto">авто</option>' + UI.PICK.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
  const type = () => document.querySelector('input[name=dtype]:checked').value;
  const say = (t, bad) => { const e = $('#d-status'); e.textContent = t; e.className = bad ? 'errs' : 'status'; };

  /* ---------- примеры ---------- */
  const EX = {
    mono: { key: 'D', meter: '3/4', bpm: 84, v: ['f#4/4 a4/8 g4 f#4 e4 | d4/4 a4/2 | b4/4 d5/8 c#5 b4 a4 | a4/2. | g4/4 b4/8 a4 g4 f#4 | e4/4 c#5/2 | b4/8 a4 g4 f#4 e4/4 | d4/2.'] },
    two: { key: 'F', meter: '4/4', bpm: 76, v: ['a4/4 c5 bb4/8 a4 g4/4 | f4/4 a4 g4/2 | a4/4 bb4 c5/8 d5 c5/4 | a4/4 g4 f4/2', 'f3/2 g3/4 e3 | d3/4 f3 c3/2 | f3/4 g3 a3 bb3 | c4/4 c3 f3/2'] },
    three: { key: 'g', meter: '3/4', bpm: 66, v: ['d5/4 bb4 c5 | a4/2 d5/4 | eb5/4 d5/8 c5 bb4/4 | g4/2.', 'g4/2 g4/4 | f#4/2. | g4/4 f#4 g4 | d4/2.', 'g3/2 eb3/4 | d3/2 c3/4 | c3/4 d3/2 | g2/2.'] },
    four: { key: 'G', meter: '4/4', bpm: 60, solve: 'b4/4 c5 b4 a4 | b4/4 d5 c5 b4 | a4/4 g4 a4 f#4 | g4/1' },
    rhythm: { key: 'C', meter: '4/4', bpm: 88, v: ['b4/4 b4/8 b4 b4/4 b4 | b4/4. b4/8 b4/2 | b4/8 b4/16 b4 b4/8 b4 b4/4 b4 | b4/8 b4 b4/4 b4/2'] }
  };
  function exampleVoices(t) {
    const e = EX[t], key = H.keyById(e.key);
    if (!e.solve) return e.v.map((v, i) => H.parse(v, i ? 48 : 71, key).notes);
    const m = UI.meterOf(e.meter), r = H.parse(e.solve, 71, key);
    const task = { given: 'melody', key, meter: m, pickup: 0, topic: 11, notes: r.notes, total: r.total };
    const s = H.solve(task, 'mid', []);
    return H.toScore(task, s).voices.map(v => v.notes);
  }
  $('#d-example').addEventListener('click', async () => {
    const t = type(), e = EX[t];
    say('Готовлю пример…');
    for (let i = 0; i < 40 && H.Audio.ready < 21; i++) await new Promise(r => setTimeout(r, 100)); // звук рояля догружается
    // повторенные аккорды в примере берутся заново, как на рояле
    const x = await H.Audio.render(exampleVoices(t).flatMap(v => v.map(n => ({ midi: n.midi, start: n.start, dur: n.dur * 0.96 }))), e.bpm, SR);
    setAudio(x, 'Пример: ' + TYPES[t].n.toLowerCase() + ' диктант');
  });

  /* ---------- загрузка ---------- */
  async function decode(buf) {
    const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const b = await new C(1, 1, SR).decodeAudioData(buf);
    const x = new Float32Array(b.length);
    for (let c = 0; c < b.numberOfChannels; c++) { const y = b.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] += y[i] / b.numberOfChannels; }
    return x;
  }
  async function loadFile(f) {
    if (!f) return;
    H.Audio.stop();
    if (f.size > 150e6) { say('Файл больше 150 МБ. Обрежьте запись и попробуйте снова.', true); return; }
    say('Открываю запись…');
    try { setAudio(await decode(await f.arrayBuffer()), f.name); }
    catch (e) { say('Не удалось открыть этот файл. Подойдут MP3, WAV, M4A и видео MP4 со звуком.', true); }
  }
  $('#d-file').addEventListener('change', e => { loadFile(e.target.files[0]); e.target.value = ''; });
  const drop = $('#d-drop');
  ['dragenter', 'dragover'].forEach(k => drop.addEventListener(k, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(k => drop.addEventListener(k, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => loadFile(e.dataTransfer.files[0]));

  /* ---------- микрофон ---------- */
  let rec = null;
  const micOff = t => { $('#d-mic').hidden = true; say(t, true); };
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) $('#d-mic').hidden = true;
  $('#d-mic').addEventListener('click', async () => {
    if (rec) { rec.stop(); return; }
    H.Audio.stop();
    let s;
    H.Audio.session(true);
    try { s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { micOff(e.name === 'NotFoundError' ? 'Микрофон не найден. Загрузите запись файлом.' : 'Микрофон здесь недоступен. Запишите диктант диктофоном и загрузите файл.'); return; }
    const parts = [], t0 = Date.now();
    rec = new MediaRecorder(s);
    const tick = setInterval(() => say(`Идёт запись: ${Math.floor((Date.now() - t0) / 1000)} с`), 250);
    rec.ondataavailable = e => e.data.size && parts.push(e.data);
    rec.onstop = async () => {
      clearInterval(tick); s.getTracks().forEach(t => t.stop());
      const mt = rec.mimeType; rec = null; H.Audio.stale = true; H.Audio.session(false);
      $('#d-mic').textContent = 'Записать'; $('#d-mic').classList.remove('live');
      try { setAudio(await decode(await new Blob(parts, { type: mt }).arrayBuffer()), 'Запись с микрофона'); }
      catch (e) { say('Запись не получилась. Попробуйте ещё раз или загрузите файл.', true); }
    };
    rec.start();
    $('#d-mic').textContent = 'Остановить'; $('#d-mic').classList.add('live');
  });

  /* ---------- фрагменты ---------- */
  function findFrags(x) {
    const w = Math.round(SR * 0.05), n = Math.floor(x.length / w), e = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < w; j++) s += x[i * w + j] ** 2; e[i] = Math.sqrt(s / w); }
    const srt = Array.from(e).sort((a, b) => a - b), hi = srt[Math.floor(n * 0.95)] || 0, th = Math.max(hi * 0.025, (srt[Math.floor(n * 0.05)] || 0) * 2.5);
    const out = []; let s = -1, q = 0;
    for (let i = 0; i <= n; i++) {
      if (i < n && e[i] > th) { if (s < 0) s = i; q = 0; }
      else if (s >= 0 && (++q > 36 || i === n)) { const b = i - q + 1; if (b - s > 30) out.push([Math.max(0, s * 0.05 - 0.15), Math.min(x.length / SR, b * 0.05 + 0.3)]); s = -1; q = 0; }
    }
    return out;
  }
  function setAudio(x, name) {
    let p = 0; for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
    if (p < 1e-3) { say('В записи нет звука.', true); return; }
    st.x = x; st.name = name; st.an = null; st.frags = findFrags(x);
    const T = x.length / SR;
    let f = [0, T];
    if (st.frags.length === 1) f = st.frags[0];
    if (st.frags.length > 1) { const mx = Math.max(...st.frags.map(q => q[1] - q[0])); f = st.frags.find(q => q[1] - q[0] > mx * 0.8); }
    [st.a, st.b] = f; st.pos = st.a; st.pk = null;
    $('#d-audio').hidden = false; $('#d-out').hidden = true; $('#d-tips').hidden = false;
    $('#d-go').disabled = false;
    drawWave(); drawFrags();
    say(st.frags.length > 1 ? 'Диктант сыгран несколько раз. Выберите, какой взять.' : '');
  }
  const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  /* дорожка: ведём пальцем — перематываем, края тянутся отдельно, кнопка одна */
  const len = () => st.x.length / SR, tenth = t => `${mmss(t)},${Math.floor((t % 1) * 10)}`;
  const PAD = 18; // место под ручки по краям
  function drawWave() {
    const c = $('#d-wave'), W = (c.clientWidth || 320) - 2 * PAD, HH = 96, r = devicePixelRatio || 1;
    if (!st.x || W < 20) return;
    if (c.width !== Math.round((W + 2 * PAD) * r)) { c.width = Math.round((W + 2 * PAD) * r); c.height = HH * r; st.pk = null; }
    const g = c.getContext('2d'), ink = getComputedStyle(c).color, T = len(), X = t => PAD + (t / T) * W, n = Math.floor(W / 4);
    if (!st.pk) { // столбики громкости
      const step = st.x.length / n; let mx = 0; st.pk = [];
      for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.floor(i * step); j < (i + 1) * step; j += 4) m = Math.max(m, Math.abs(st.x[j] || 0)); st.pk.push(m); mx = Math.max(mx, m); }
      st.pk = st.pk.map(v => Math.sqrt(v / mx));
    }
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W + 2 * PAD, HH); g.fillStyle = ink;
    st.pk.forEach((v, i) => {
      const x = PAD + (i + 0.5) * W / n, t = ((i + 0.5) / n) * T, h = Math.max(3, v * (HH - 30));
      g.globalAlpha = t < st.a || t > st.b ? 0.14 : t < st.pos ? 1 : 0.38;
      g.beginPath(); if (g.roundRect) g.roundRect(x - 1.25, (HH - h) / 2, 2.5, h, 1.25); else g.rect(x - 1.25, (HH - h) / 2, 2.5, h); g.fill();
    });
    g.globalAlpha = 1;
    const px = X(st.pos); g.fillRect(px - 1, 8, 2, HH - 16); g.beginPath(); g.arc(px, 8, 4.5, 0, 7); g.fill();
    $('#d-a').style.left = X(st.a) - PAD + 'px'; $('#d-b').style.left = X(st.b) + 'px';
    $('#d-pos').textContent = tenth(Math.max(0, st.pos - st.a)); $('#d-len').textContent = tenth(st.b - st.a);
    c.setAttribute('aria-valuemin', 0); c.setAttribute('aria-valuemax', Math.round(T)); c.setAttribute('aria-valuenow', Math.round(st.pos)); c.setAttribute('aria-valuetext', mmss(st.pos));
  }
  function drawFrags() {
    $('#d-range').textContent = st.name;
    $('#d-frags').innerHTML = st.frags.length > 1 ? st.frags.slice(0, 14).map((f, i) => `<button type="button" class="btn sm${Math.abs(f[0] - st.a) < 0.02 && Math.abs(f[1] - st.b) < 0.02 ? ' on' : ''}" data-f="${i}">${i + 1}-й раз</button>`).join('') : '';
  }
  const setRange = (a, b) => { H.Audio.stop(); st.a = a; st.b = b; st.pos = a; drawWave(); drawFrags(); };
  $('#d-frags').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) setRange(...st.frags[+b.dataset.f]); });
  const piece = () => st.x.subarray(Math.max(0, Math.floor(st.a * SR)), Math.floor(st.b * SR));
  // играет от бегунка до конца отрывка; остановка оставляет бегунок на месте
  const playRec = () => {
    if (!st.x) return false;
    if (st.pos >= st.b - 0.15 || st.pos < st.a) st.pos = st.a;
    const p0 = st.pos;
    H.Audio.playBuffer(st.x.subarray(Math.floor(p0 * SR), Math.floor(st.b * SR)), SR, t => { st.pos = Math.min(st.b, p0 + t); drawWave(); }, () => { st.pos = st.a; drawWave(); });
  };
  H.playBtn($('#d-playrec'), playRec);
  H.playBtn($('#d-playrec2'), () => { st.pos = st.a; return playRec(); });
  const wt = e => { const r = $('#d-wave').getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left - PAD) / (r.width - 2 * PAD))) * len(); };
  // касание: слушаем отсюда; ведём: бегунок едет за пальцем, звук продолжится, когда отпустим
  let scrub = false;
  const wave = $('#d-wave');
  const seek = t => { st.pos = Math.max(st.a, Math.min(st.b - 0.05, t)); drawWave(); };
  wave.addEventListener('pointerdown', e => { if (!st.x) return; scrub = true; H.Audio.stop(); wave.setPointerCapture(e.pointerId); seek(wt(e)); });
  wave.addEventListener('pointermove', e => { if (scrub) seek(wt(e)); });
  wave.addEventListener('pointerup', () => { if (!scrub) return; scrub = false; if (playRec() !== false) $('#d-playrec').own(); });
  wave.addEventListener('pointercancel', () => { scrub = false; });
  wave.addEventListener('keydown', e => { const d = { ArrowLeft: -2, ArrowRight: 2 }[e.key]; if (d && st.x) { e.preventDefault(); H.Audio.stop(); seek(st.pos + d); } });
  for (const k of ['a', 'b']) {
    const g = $('#d-' + k); let on = false;
    const put = t => { if (k === 'a') st.a = Math.max(0, Math.min(t, st.b - 1)); else st.b = Math.min(len(), Math.max(t, st.a + 1)); st.pos = st.a; drawWave(); };
    g.addEventListener('pointerdown', e => { on = true; H.Audio.stop(); g.setPointerCapture(e.pointerId); });
    g.addEventListener('pointermove', e => { if (on) put(wt(e)); });
    ['pointerup', 'pointercancel'].forEach(z => g.addEventListener(z, () => { on = false; drawFrags(); }));
    g.addEventListener('keydown', e => { const d = { ArrowLeft: -0.2, ArrowRight: 0.2 }[e.key]; if (d && st.x) { e.preventDefault(); put(st[k] + d); drawFrags(); } });
  }

  /* ---------- распознавание ---------- */
  let worker = null;
  function analyze(x, o, prog) {
    const local = () => new Promise((res, rej) => setTimeout(() => { try { res(D.analyze(x, o, prog)); } catch (e) { rej(e); } }, 50));
    if (worker === false) return local();
    return new Promise((res, rej) => {
      const fall = () => { worker = false; local().then(res, rej); };
      try { worker = worker || new Worker('js/dictation.js'); } catch (e) { fall(); return; }
      worker.onerror = e => { e.preventDefault && e.preventDefault(); fall(); };
      worker.onmessage = e => { const d = e.data; if (d.ok) res(d.ok); else if (d.err) rej(new Error(d.err)); else prog(d.p, d.t); };
      worker.postMessage({ x, o });
    });
  }
  $('#dform').addEventListener('submit', async e => {
    e.preventDefault();
    if (st.busy) return;
    if (!st.x) { say('Сначала загрузите запись, запишите её с микрофона или откройте пример.', true); return; }
    if (st.b - st.a > 180) { say('Выбрано больше трёх минут. Оставьте одно проигрывание диктанта.', true); return; }
    H.Audio.stop();
    const t = type();
    st.busy = true; $('#d-go').disabled = true; $('#d-prog').hidden = false; $('#d-prog').value = 0; say('Слушаю запись…');
    try {
      st.typ = t; st.scale = 1; st.sel = null;
      st.an = await analyze(piece().slice(), { voices: TYPES[t].K, type: t }, (p, m) => { $('#d-prog').value = p; say(m + '…'); });
      if (st.an.ev.length < 2) throw new Error('Нашёл меньше двух звуков. Проверьте, что выбран нужный фрагмент.');
      st.bpm0 = null;
      notate();
      $('#d-out').hidden = false; $('#d-tips').hidden = true;
      say('');
      renderScore();
      $('#d-out').scrollIntoView({ behavior: 'smooth', block: innerWidth < 900 ? 'start' : 'nearest' });
    } catch (err) { say(err.message, true); }
    st.busy = false; $('#d-go').disabled = false; $('#d-prog').hidden = true;
  });

  const keyFrom = k => H.KEYS.filter(z => z.pc === k.pc && z.mode === k.mode).sort((a, b) => Math.abs(a.sig) - Math.abs(b.sig))[0];
  function notate() {
    const pk = $('#d-pickup').value;
    const N = D.notate(st.an, { meter: $('#d-meter').value, pickup: pk === 'auto' ? null : +pk, bpm: st.bpm });
    st.N = N;
    st.key = st.typ === 'rhythm' ? H.keyById('C') : $('#d-key').value === 'auto' ? keyFrom(N.keys[0]) : H.keyById($('#d-key').value);
    st.meter = UI.meterOf(N.meter); st.pickup = N.pickup; st.total = N.total;
    st.voices = N.voices;
    st.qbpm = Math.round(N.bpm * (st.meter.den === 8 ? 1.5 : 4 / st.meter.den));
    $('#d-tempo').value = st.qbpm; $('#d-tempoVal').textContent = st.qbpm;
    toText();
  }
  function toText() {
    const nm = st.typ === 'rhythm' ? ['Ритм'] : VN[st.voices.length];
    $('#d-voices').innerHTML = st.voices.map((v, i) => `<textarea id="d-v${i}" data-v="${i}" hidden></textarea>`).join('');
    st.voices.forEach((v, i) => ($('#d-v' + i).value = H.voiceText(v.map(n => ({ ...n, ...H.spell(n.midi, st.key), ...octave(n.midi, st.key) })), st.total, st.meter, st.pickup)));
    makeEd(nm);
  }
  // полный редактор: длительности, новые ноты, паузы
  let edk = '';
  function makeEd(nm) {
    const K = st.voices.length, S = scoreOf(), k = K + S.staves.map(x => x.clef).join() + S.voices.map(v => v.staff).join('') + st.typ;
    if (k !== edk) {
      edk = k; const old = $('#d-ed'), el = document.createElement('div'); el.id = 'd-ed'; old.replaceWith(el);
      const box = $('#d-voices');
      st.ed = H.Editor(el, { get areas() { return [...box.children]; }, refs: S.voices.map(v => { const n = v.notes; return Math.round(n.reduce((a, z) => a + z.midi, 0) / (n.length || 1)); }), names: nm, staff: S.voices.map(v => v.staff), stems: S.voices.map(v => v.stem), clefs: () => S.staves, plain: true, env: () => ({ key: st.key, meter: st.meter, pickup: st.pickup }), onChange: i => $('#d-v' + i).dispatchEvent(new Event('input', { bubbles: true })) });
    }
    st.ed.load();
  }
  $('#d-more').addEventListener('toggle', () => st.ed && st.ed.redraw());
  const octave = (m, key) => { const q = H.spell(m, key); return { step: q.step, alt: q.alt, oct: q.oct }; };
  function scoreOf() {
    const V = st.voices.map((v, vi) => v.map((n, i) => { const q = n.step != null && n.fixed ? n : H.spell(n.midi, st.key); return { ...q, start: n.start, dur: n.dur, key: st.key, doubt: n.doubt || n.rdoubt, sel: st.sel && st.sel.v === vi && st.sel.n === i }; }));
    const K = V.length, avg = v => v.reduce((a, n) => a + n.midi, 0) / (v.length || 1);
    const low = V.map((v, i) => (K === 4 ? i > 1 : v.length > 0 && avg(v) < 57));
    const two = low.some(Boolean) && low.some(z => !z), staves = two ? [{ clef: 'treble' }, { clef: 'bass' }] : [{ clef: low[0] ? 'bass' : 'treble' }];
    const sf = low.map(z => (two && z ? 1 : 0));
    const voices = V.map((notes, i) => { const mates = sf.map((s, j) => (s === sf[i] ? j : -1)).filter(j => j >= 0); return { notes, staff: sf[i], stem: mates.length === 1 ? 'auto' : i === mates[0] ? 'up' : 'down' }; });
    const labels = [];
    if (K === 4) for (const s of H.slicesFromVoices(V)) { const c = H.recognize(st.key, s.ns); if (c) labels.push({ t: s.t, text: c.label }); }
    return { key: st.key, meter: st.meter, pickup: st.pickup, total: st.total, staves, voices, labels, keyName: st.key.name, pick: true };
  }
  function renderScore() {
    if (!st.voices || $('#d-out').hidden) return;
    st.sc = scoreOf();
    H.drawScore($('#d-score'), st.sc);
    const N = st.N, dn = st.voices.reduce((a, v) => a + v.filter(n => n.doubt || n.rdoubt).length, 0);
    const al = N.alts.filter(a => a.d < 2.5).map(a => a.meter);
    $('#d-info').innerHTML = `<span class="badge">${st.typ === 'rhythm' ? '' : esc(st.key.name) + ' · '}${esc(N.meter)}</span> ` +
      (dn ? `<span class="badge warn">Проверьте места со знаком «?»: ${dn}</span>` : '') +
      (al.length && $('#d-meter').value === 'auto' ? `<p class="hint">На слух возможен и размер ${al.map(esc).join(' или ')}.</p>` : '');
    editor();
  }

  /* ---------- правка ---------- */
  const cur = () => st.sel && st.voices[st.sel.v] && st.voices[st.sel.v][st.sel.n];
  function editor() {
    const n = cur(), e = $('#d-edit');
    if (!n) { e.innerHTML = '<p class="hint">Нажмите на ноту, чтобы исправить её.</p>'; return; }
    const why = n.rdoubt ? 'длительность под вопросом' : n.rq ? 'не ясно, звук повторён или выдержан' : n.doubt ? 'высота под вопросом' : '';
    e.innerHTML = `<b>${esc(H.ru(H.spell(n.midi, st.key)))}</b>${why ? ` <span class="badge warn">${why}</span>` : ''}
      <div class="btns"><button type="button" class="btn sm" data-d="1">▲ полутон</button><button type="button" class="btn sm" data-d="-1">▼ полутон</button><button type="button" class="btn sm" data-d="12">▲ октава</button><button type="button" class="btn sm" data-d="-12">▼ октава</button>
      <button type="button" class="btn sm" data-j="1">Слить с предыдущей</button><button type="button" class="btn sm" data-ok="1">Верно</button>
      ${(n.alts || []).map(m => `<button type="button" class="btn sm alt" data-m="${m}">${esc(H.ru(H.spell(m, st.key)))}?</button>`).join('')}</div>`;
  }
  const good = n => { n.doubt = n.rdoubt = n.rq = false; };
  function setPitch(n, m) {
    if (m < 28 || m > 96) return;
    n.midi = m; good(n); delete n.step;
    // запоминаем правку в разборе, чтобы она пережила смену размера
    if (n.ei != null && st.an) for (let j = n.ei; j < st.an.ev.length; j++) { const z = st.an.ev[j].v[n.k]; if (j > n.ei && z.nw) break; z.m = m; z.conf = 99; z.rq = false; }
    H.Audio.key(m);
    toText(); renderScore();
  }
  $('#d-edit').addEventListener('click', e => {
    const b = e.target.closest('button'), n = cur();
    if (!b || !n) return;
    if (b.dataset.d) setPitch(n, n.midi + +b.dataset.d);
    if (b.dataset.m) setPitch(n, +b.dataset.m);
    if (b.dataset.ok) { good(n); if (n.ei != null) { st.an.ev[n.ei].v[n.k].conf = 99; st.an.ev[n.ei].v[n.k].rq = false; } renderScore(); }
    if (b.dataset.j && st.sel.n > 0) {
      const v = st.voices[st.sel.v], p = v[st.sel.n - 1];
      p.dur = Math.round((n.start + n.dur - p.start) * 12) / 12; good(p); v.splice(st.sel.n, 1);
      if (n.ei != null) for (let j = n.ei; j < st.an.ev.length; j++) { const z = st.an.ev[j].v[n.k]; if (j > n.ei && z.nw) break; z.nw = false; z.m = p.midi; z.conf = 99; z.rq = false; }
      st.sel.n--; toText(); renderScore();
    }
  });
  $('#d-score').addEventListener('click', e => {
    const g = e.target.closest('.nt');
    if (!g) return;
    st.sel = { v: +g.dataset.v, n: +g.dataset.n };
    renderScore();
    if (st.typ !== 'rhythm') H.Audio.key(cur().midi);
    $('#d-score').focus({ preventScroll: true });
  });
  $('#d-score').addEventListener('keydown', e => {
    const n = cur(); if (!n) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setPitch(n, n.midi + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 12 : 1)); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); st.sel.n = Math.max(0, Math.min(st.voices[st.sel.v].length - 1, st.sel.n + (e.key === 'ArrowRight' ? 1 : -1))); renderScore(); }
  });
  let tt = 0;
  $('#d-voices').addEventListener('input', e => {
    clearTimeout(tt);
    tt = setTimeout(() => {
      const i = +e.target.dataset.v, r = H.parse(e.target.value, i ? 48 : 71, st.key);
      $('#d-verr').textContent = r.errors.join(' · ');
      if (r.errors.length || !r.notes.length) return;
      st.voices[i] = r.notes.map(n => ({ ...n, fixed: true }));
      st.total = Math.max(r.total, ...st.voices.map(v => { const l = v[v.length - 1]; return l.start + l.dur; }));
      st.sel = null; renderScore();
    }, 250);
  });
  const re = () => { if (st.an && !$('#d-out').hidden) { try { st.sel = null; notate(); renderScore(); say(''); } catch (e) { say(e.message, true); } } };
  $('#d-meter').addEventListener('change', re); $('#d-pickup').addEventListener('change', re); $('#d-key').addEventListener('change', re);
  document.querySelectorAll('#d-out [data-x]').forEach(b => b.addEventListener('click', () => { st.bpm = st.N.bpm * +b.dataset.x; try { notate(); } catch (e) { say(e.message, true); } st.bpm = null; st.sel = null; renderScore(); }));

  /* ---------- прослушивание и передача ---------- */
  $('#d-tempo').addEventListener('input', e => ($('#d-tempoVal').textContent = e.target.value));
  const playNotes = at => st.sc && H.Audio.play(st.voices.flat().map(n => ({ midi: n.midi, start: n.start, dur: n.dur })), +$('#d-tempo').value, t => H.highlight($('#d-score'), t), null, 0, at);
  H.playBtn($('#d-play'), () => playNotes(0));
  $('#d-score').addEventListener('click', e => { const c = e.target.closest('.col'); if (c && !e.target.closest('.nt')) { playNotes(+c.dataset.t); $('#d-play').own(); } });
  const texts = () => st.voices.map((v, i) => $('#d-v' + i).value.trim());
  $('#d-img').addEventListener('click', async () => { try { st.sel = null; renderScore(); await H.toImage($('#d-score'), 'Диктант'); } catch (e) { $('#d-verr').textContent = 'Не удалось сохранить картинку.'; } });
  const metOk = () => UI.METERS.includes(st.N.meter);
  document.querySelectorAll('[data-send]').forEach(b => b.addEventListener('click', () => {
    if (!st.voices) return;
    if (!metOk()) { say(`Размер ${st.N.meter} в этом разделе не поддерживается.`, true); return; }
    const t = texts(), to = b.dataset.send, pk = UI.PICK.some(p => p[0] === String(st.pickup)) ? String(st.pickup) : 'auto';
    if (to === 'melody' || to === 'bass') { UI.fillForm({ given: to, key: st.key.id, meter: st.N.meter, pickup: pk, topic: 11, notes: to === 'melody' ? t[0] : t[t.length - 1] }); location.hash = '#solve'; }
    else { location.hash = to === 't' ? '#teacher' : '#analysis'; UI.setFour(to, { key: st.key.id, meter: st.N.meter, pickup: pk, s: t[0], a: t[1], t: t[2], b: t[3] }); }
  }));
  const syncSend = () => document.querySelectorAll('[data-send]').forEach(b => { const s = b.dataset.send; b.hidden = st.typ === 'rhythm' || ((s === 'a' || s === 't') !== (st.typ === 'four') || (s === 'bass' && TYPES[st.typ].K < 2)); });
  H.DictUI = { redraw: () => { drawWave(); renderScore(); }, load: setAudio, st };
  new MutationObserver(syncSend).observe($('#d-out'), { attributes: true });
  new MutationObserver(syncSend).observe($('#d-info'), { childList: true });
}
