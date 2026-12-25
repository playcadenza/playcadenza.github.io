'use strict';
/* Раздел «Диктант»: запись → ноты, правка, прослушивание, передача в другие разделы. */
{
  const $ = s => document.querySelector(s);
  const esc = H.esc, D = Dictation, SR = D.SR, UI = H.UI;
  const TYPES = { mono: { n: 'Одноголосный', K: 1 }, two: { n: 'Двухголосный', K: 2 }, three: { n: 'Трёхголосный', K: 3 }, four: { n: 'Гармонический', K: 4 }, rhythm: { n: 'Ритмический', K: 1 } };
  const VN = { 1: ['Мелодия'], 2: ['Верхний голос', 'Нижний голос'], 3: ['Верхний голос', 'Средний голос', 'Нижний голос'], 4: ['Сопрано', 'Альт', 'Тенор', 'Бас'] };
  const st = { x: null, name: '', a: 0, b: 0, frags: [], an: null, sc: null, sel: null, typ: 'mono', busy: false };

  $('#d-key').innerHTML = '<option value="auto">определить</option>' + UI.keyOptions();
  $('#d-meter').innerHTML = '<option value="auto">определить</option>' + ['2/4', '3/4', '4/4', '3/8', '6/8', '9/8', '12/8', '3/2'].map(m => `<option>${m}</option>`).join('');
  $('#d-pickup').innerHTML = '<option value="auto">определить</option>' + UI.PICK.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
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
    try { s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { micOff(e.name === 'NotFoundError' ? 'Микрофон не найден. Загрузите запись файлом.' : 'Микрофон здесь недоступен. Запишите диктант диктофоном и загрузите файл.'); return; }
    const parts = [], t0 = Date.now();
    rec = new MediaRecorder(s);
    const tick = setInterval(() => say(`● Идёт запись: ${Math.floor((Date.now() - t0) / 1000)} с`), 250);
    rec.ondataavailable = e => e.data.size && parts.push(e.data);
    rec.onstop = async () => {
      clearInterval(tick); s.getTracks().forEach(t => t.stop());
      const mt = rec.mimeType; rec = null;
      $('#d-mic').textContent = '● Записать'; $('#d-mic').classList.remove('live');
      try { setAudio(await decode(await new Blob(parts, { type: mt }).arrayBuffer()), 'Запись с микрофона'); }
      catch (e) { say('Запись не получилась. Попробуйте ещё раз или загрузите файл.', true); }
    };
    rec.start();
    $('#d-mic').textContent = '■ Остановить'; $('#d-mic').classList.add('live');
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
    [st.a, st.b] = f;
    $('#d-audio').hidden = false; $('#d-out').hidden = true;
    $('#d-go').disabled = false;
    drawWave();
    say(st.frags.length > 1 ? 'Нашёл несколько фрагментов. Выберите одно полное проигрывание, без настройки и речи.' : 'Запись готова. Проверьте вид диктанта и нажмите «Распознать».');
  }
  const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  function drawWave(pos) {
    const c = $('#d-wave'), W = c.clientWidth || 320, HH = 84, r = devicePixelRatio || 1;
    if (!st.x) return;
    c.width = W * r; c.height = HH * r;
    const g = c.getContext('2d'), cs = getComputedStyle(c), T = st.x.length / SR, X = t => (t / T) * W;
    g.scale(r, r);
    const step = st.x.length / W; let mx = 0; const pk = [];
    for (let i = 0; i < W; i++) { let m = 0; for (let j = Math.floor(i * step); j < (i + 1) * step; j += 4) m = Math.max(m, Math.abs(st.x[j] || 0)); pk.push(m); mx = Math.max(mx, m); }
    for (let i = 0; i < W; i++) { const t = (i / W) * T, h = Math.max(1, (pk[i] / mx) * (HH - 10)); g.globalAlpha = t >= st.a && t <= st.b ? 1 : 0.35; g.fillStyle = cs.color; g.fillRect(i, (HH - h) / 2, 1, h); }
    g.globalAlpha = 1; g.fillStyle = cs.color;
    g.fillRect(X(st.a), 0, 2, HH); g.fillRect(X(st.b) - 2, 0, 2, HH);
    if (pos != null) { g.fillStyle = cs.borderTopColor; g.fillRect(X(pos), 0, 2, HH); }
    for (const [id, v] of [['#d-a', st.a], ['#d-b', st.b]]) { const e = $(id); e.max = T.toFixed(2); e.value = v; }
    $('#d-range').textContent = `${st.name} · выбрано ${mmss(st.a)}–${mmss(st.b)} из ${mmss(T)}`;
    $('#d-frags').innerHTML = st.frags.length > 1 ? st.frags.slice(0, 14).map((f, i) => `<button type="button" class="btn sm${Math.abs(f[0] - st.a) < 0.02 && Math.abs(f[1] - st.b) < 0.02 ? ' on' : ''}" data-f="${i}">${i + 1}: ${mmss(f[0])}–${mmss(f[1])}</button>`).join('') : '';
  }
  $('#d-frags').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) { [st.a, st.b] = st.frags[+b.dataset.f]; drawWave(); } });
  $('#d-a').addEventListener('input', e => { st.a = Math.min(+e.target.value, st.b - 1); drawWave(); });
  $('#d-b').addEventListener('input', e => { st.b = Math.max(+e.target.value, st.a + 1); drawWave(); });
  let drag = null;
  const wx = e => { const r = $('#d-wave').getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * st.x.length / SR; };
  $('#d-wave').addEventListener('pointerdown', e => { if (!st.x) return; const t = wx(e); drag = Math.abs(t - st.a) < Math.abs(t - st.b) ? 'a' : 'b'; e.target.setPointerCapture(e.pointerId); move(e); });
  const move = e => { if (!drag) return; const t = wx(e); if (drag === 'a') st.a = Math.min(t, st.b - 1); else st.b = Math.max(t, st.a + 1); drawWave(); };
  $('#d-wave').addEventListener('pointermove', move);
  ['pointerup', 'pointercancel'].forEach(k => $('#d-wave').addEventListener(k, () => (drag = null)));
  const piece = () => st.x.subarray(Math.max(0, Math.floor(st.a * SR)), Math.floor(st.b * SR));
  const playRec = () => { if (st.x) H.Audio.playBuffer(piece(), SR, t => drawWave(st.a + t), () => drawWave()); };
  $('#d-playrec').addEventListener('click', playRec);
  $('#d-playrec2').addEventListener('click', playRec);
  ['#d-stoprec', '#d-stop'].forEach(s => $(s).addEventListener('click', () => { H.Audio.stop(); drawWave(); H.highlight($('#d-score'), null); }));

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
      $('#d-out').hidden = false;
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
    $('#d-info').innerHTML = `<span class="badge">${st.typ === 'rhythm' ? '' : esc(st.key.name) + ' · '}${esc(N.meter)} · тактов: ${N.bars} · ♩ = ${st.qbpm}</span> ` +
      (dn ? `<span class="badge warn">Проверьте отмеченные места: ${dn}</span>` : '<span class="badge ok">Явных сомнений нет</span>') +
      (al.length && $('#d-meter').value === 'auto' ? `<p class="hint">Размер определён по слуху и может быть другим: похоже звучит ${al.map(esc).join(', ')}. Если в задании указан размер, выберите его в блоке «Что известно из задания».</p>` : '');
    editor();
  }

  /* ---------- правка ---------- */
  const cur = () => st.sel && st.voices[st.sel.v] && st.voices[st.sel.v][st.sel.n];
  function editor() {
    const n = cur(), e = $('#d-edit');
    if (!n) { e.innerHTML = '<p class="hint">Нажмите на ноту, чтобы исправить её. Знаком «?» отмечены места, где программа не уверена.</p>'; return; }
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
  $('#d-play').addEventListener('click', () => st.sc && H.Audio.play(st.voices.flat().map(n => ({ midi: n.midi, start: n.start, dur: n.dur })), +$('#d-tempo').value, t => H.highlight($('#d-score'), t)));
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
  const syncSend = () => document.querySelectorAll('[data-send]').forEach(b => { const s = b.dataset.send; b.hidden = st.typ === 'rhythm' || ((s === 'a' || s === 't') !== (st.typ === 'four') && s !== 'melody' && !(s === 'bass' && TYPES[st.typ].K > 1)); });
  H.DictUI = { redraw: () => { drawWave(); renderScore(); }, load: setAudio, st };
  new MutationObserver(syncSend).observe($('#d-out'), { attributes: true });
  new MutationObserver(syncSend).observe($('#d-info'), { childList: true });
}
