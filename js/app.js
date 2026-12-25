'use strict';
/* Интерфейс: решебник, уроки, мои задачи, педагог, анализ. */
{
  const $ = s => document.querySelector(s);
  const esc = H.esc;
  const DUR_TOK = { 16: '/1', 12: '/2.', 8: '/2', 6: '/4.', 4: '/4', 3: '/8.', 2: '/8', 1: '/16' };
  const durTok = d => DUR_TOK[d] || '/4';
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* хранилище недоступно */ } }
  };

  /* ---------- общие поля ---------- */
  const keyOptions = () => '<optgroup label="Мажор">' + H.KEYS.filter(k => k.mode === 'major').map(k => `<option value="${k.id}">${k.name}</option>`).join('') +
    '</optgroup><optgroup label="Минор">' + H.KEYS.filter(k => k.mode === 'minor').map(k => `<option value="${k.id}">${k.name}</option>`).join('') + '</optgroup>';
  const METERS = ['2/4', '3/4', '4/4', '3/8', '6/8', '9/8', '12/8', '3/2'];
  const meterOptions = () => METERS.map(m => `<option${m === '4/4' ? ' selected' : ''}>${m}</option>`).join('');
  const PICK = [['auto', 'авто'], ['0', 'нет'], ['2', '1/8'], ['4', '1/4'], ['6', '3/8'], ['8', '1/2'], ['12', '3/4']];
  const pickOptions = () => PICK.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
  $('#key').innerHTML = keyOptions();
  $('#meter').innerHTML = meterOptions();
  $('#pickup').innerHTML = pickOptions();
  $('#topic').innerHTML = H.TOPICS.map((t, i) => `<option value="${i + 1}">${esc(t)}</option>`).join('');
  $('#topic').value = '10';
  $('#example').innerHTML = '<option value="">Пример задачи…</option>' + H.EXAMPLES.map((e, i) => `<option value="${i}">${esc(e.name)}</option>`).join('');

  const meterOf = s => { const [num, den] = s.split('/').map(Number); return { num, den }; };
  const pickupOf = (v, firstBar, meter) => {
    const M = (meter.num * 16) / meter.den;
    if (v === 'auto') return firstBar > 0 && firstBar < M ? firstBar : 0;
    return +v;
  };

  /* ---------- маршруты ---------- */
  const VIEWS = ['solve', 'dictation', 'lessons', 'tasks', 'teacher', 'analysis', 'help', 'more'];
  const show = () => {
    const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'solve';
    document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
    document.querySelectorAll('#nav a').forEach(a => { const on = a.dataset.v === v || (a.dataset.v === 'more' && ['tasks', 'analysis', 'help'].includes(v)); a.classList.toggle('on', on); if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (v === 'tasks') renderTasks();
    if (v === 'lessons' && !$('#lesson').innerHTML) openLesson(0);
    if (v === 'dictation' && H.DictUI) H.DictUI.redraw();
    if (v === 'solve') { drawPreview(); if (state.results) drawResult(); }
  };
  addEventListener('hashchange', () => { show(); scrollTo(0, 0); });

  /* ---------- ввод: инструменты и клавиатура ---------- */
  const inp = { dur: 4, dot: false, nct: false, base: 60 };
  const given = () => document.querySelector('input[name=given]:checked').value;
  const tools = $('#tools');
  const DURS = [[16, '𝅝'], [8, '𝅗𝅥'], [4, '♩'], [2, '♪'], [1, '𝅘𝅥𝅯']];
  const FIGS = ['6', '64', '7', '65', '43', '2', 'b', '#'];
  function drawTools() {
    let h = DURS.map(([d, g]) => `<button type="button" class="mus${inp.dur === d ? ' on' : ''}" data-dur="${d}" aria-label="Длительность ${16 / d}">${g}</button>`).join('');
    h += `<button type="button" data-t="dot" class="${inp.dot ? 'on' : ''}" aria-label="Точка">•</button>`;
    h += `<button type="button" data-t="nct" class="${inp.nct ? 'on' : ''}" aria-label="Неаккордовый звук">*</button>`;
    h += `<button type="button" data-t="bar" aria-label="Тактовая черта">|</button>`;
    h += `<button type="button" data-t="back" aria-label="Удалить последнее">⌫</button>`;
    h += `<button type="button" data-t="down" aria-label="Октава ниже">8↓</button><button type="button" data-t="up" aria-label="Октава выше">8↑</button>`;
    if (given() === 'figured') h += FIGS.map(f => `<button type="button" data-fig="${f}" aria-label="Цифровка ${f}">${f === 'b' ? '♭' : f === '#' ? '♯' : f}</button>`).join('');
    tools.innerHTML = h;
  }
  tools.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const ta = $('#notes');
    if (b.dataset.dur) inp.dur = +b.dataset.dur;
    const t = b.dataset.t;
    if (t === 'dot') inp.dot = !inp.dot;
    if (t === 'nct') inp.nct = !inp.nct;
    if (t === 'bar') append('|');
    if (t === 'back') { ta.value = ta.value.trim().split(/\s+/).slice(0, -1).join(' '); onNotes(); }
    if (t === 'down') { inp.base = Math.max(24, inp.base - 12); drawPiano(); }
    if (t === 'up') { inp.base = Math.min(84, inp.base + 12); drawPiano(); }
    if (b.dataset.fig) {
      const toks = ta.value.trim().split(/\s+/);
      for (let i = toks.length - 1; i >= 0; i--) {
        if (/^[a-hа-я]/i.test(toks[i])) {
          const [n, f] = toks[i].split(':');
          const ff = b.dataset.fig;
          toks[i] = n + ':' + (/^[b#]$/.test(ff) ? ff + (f || '') : (f || '').replace(/\d+/g, '') + ff);
          break;
        }
      }
      ta.value = toks.join(' ');
      onNotes();
    }
    drawTools();
  });
  function append(tok) {
    const ta = $('#notes');
    ta.value = (ta.value.trim() + ' ' + tok).trim();
    onNotes();
  }
  const WHITE = [0, 2, 4, 5, 7, 9, 11];
  function drawPiano() {
    const n = 15, pw = 100 / n;
    let h = '<div class="kb" style="min-width:420px">';
    for (let i = 0; i < n; i++) {
      const m = inp.base + Math.floor(i / 7) * 12 + WHITE[i % 7];
      const nm = i % 7 === 0 ? 'до' + (Math.floor(m / 12) - 1) : '';
      h += `<button type="button" class="w" data-m="${m}" style="left:${i * pw}%;width:${pw}%" aria-label="${H.RU[i % 7]}"><i>${nm}</i></button>`;
      if ([0, 1, 3, 4, 5].includes(i % 7) && i < n - 1) h += `<button type="button" class="k" data-m="${m + 1}" style="left:${(i + 0.66) * pw}%;width:${pw * 0.64}%" aria-label="${H.RU[i % 7]}-диез"></button>`;
    }
    $('#piano').innerHTML = h + '</div>';
  }
  $('#piano').addEventListener('click', e => {
    const b = e.target.closest('button[data-m]');
    if (!b) return;
    const key = H.keyById($('#key').value);
    const n = H.spell(+b.dataset.m, key);
    const d = inp.dot ? inp.dur * 1.5 : inp.dur;
    append(H.tok(n) + durTok(d) + (inp.nct ? '*' : ''));
    H.Audio.play([{ midi: n.midi, start: 0, dur: 3 }], 120);
    b.classList.add('hit');
    setTimeout(() => b.classList.remove('hit'), 160);
  });
  document.querySelectorAll('input[name=given]').forEach(r => r.addEventListener('change', () => {
    inp.base = given() === 'melody' ? 60 : 36;
    drawPiano(); drawTools(); onNotes();
  }));

  /* ---------- предпросмотр ---------- */
  const readTask = () => {
    const g = given();
    const key = H.keyById($('#key').value);
    const meter = meterOf($('#meter').value);
    const r = H.parse($('#notes').value, g === 'melody' ? 71 : 48, key);
    return { given: g === 'melody' ? 'melody' : 'bass', figured: g === 'figured', key, meter, pickup: pickupOf($('#pickup').value, r.firstBar, meter), topic: +$('#topic').value, notes: r.notes, total: r.total, errors: r.errors };
  };
  function drawPreview() {
    const t = readTask();
    $('#parseErr').textContent = t.errors.join(' · ');
    if (!t.notes.length) { $('#preview').innerHTML = '<div class="empty">Здесь появятся введённые ноты</div>'; return; }
    const clef = t.given === 'melody' ? 'treble' : 'bass';
    H.drawScore($('#preview'), {
      key: t.key, meter: t.meter, pickup: t.pickup, total: t.total, staves: [{ clef }],
      voices: [{ notes: t.notes, staff: 0, stem: 'auto' }],
      labels: [], figs: t.figured ? t.notes.filter(n => n.fig).map(n => ({ t: n.start, text: n.fig })) : []
    });
  }
  let pv = 0;
  function onNotes() { clearTimeout(pv); pv = setTimeout(drawPreview, 120); }
  $('#notes').addEventListener('input', onNotes);
  ['#key', '#meter', '#pickup'].forEach(s => $(s).addEventListener('change', onNotes));

  /* ---------- решение ---------- */
  const state = { results: null, task: null, cur: 1 };
  function fillForm(ex) {
    document.getElementById('g-' + ex.given).checked = true;
    $('#key').value = ex.key; $('#meter').value = ex.meter; $('#pickup').value = ex.pickup || 'auto';
    $('#topic').value = String(ex.topic); $('#notes').value = ex.notes;
    inp.base = ex.given === 'melody' ? 60 : 36;
    drawPiano(); drawTools(); drawPreview();
  }
  $('#example').addEventListener('change', e => {
    if (e.target.value === '') return;
    fillForm(H.EXAMPLES[+e.target.value]);
    e.target.value = '';
  });
  $('#clearBtn').addEventListener('click', () => { $('#notes').value = ''; $('#result').hidden = true; state.results = null; $('#solveErr').textContent = ''; drawPreview(); });
  $('#task').addEventListener('submit', e => {
    e.preventDefault();
    const t = readTask();
    $('#solveErr').textContent = '';
    if (t.errors.length) { $('#solveErr').textContent = 'Исправьте ввод: ' + t.errors.join(' · '); return; }
    if (t.notes.length < 2) { $('#solveErr').textContent = 'Введите хотя бы два звука.'; return; }
    $('#solveBtn').textContent = 'Решаю…';
    $('#solveBtn').disabled = true;
    setTimeout(() => {
      try {
        const res = H.solveAll(t);
        state.task = t; state.results = res;
        state.cur = res[1].ok ? 1 : res.findIndex(r => r.ok);
        if (state.cur < 0) { $('#result').hidden = true; $('#solveErr').textContent = res[1].err || res[0].err; }
        else { $('#result').hidden = false; drawResult(); saveTask(); }
      } catch (err) { $('#solveErr').textContent = 'Ошибка программы: ' + err.message; }
      $('#solveBtn').textContent = 'Решить';
      $('#solveBtn').disabled = false;
    }, 30);
  });
  const selfCheck = (task, r) => H.checkResult(task, r);
  function checkHtml(all, relaxed) {
    const issues = all.filter(i => !i.given), own = all.filter(i => i.given);
    const errs = issues.filter(i => i.sev === 'err'), warns = issues.filter(i => i.sev === 'warn');
    const li = (L, c) => '<ol class="iss">' + L.map(i => `<li class="${c || i.sev}">Аккорд ${i.i + 1}: ${esc(i.msg)}</li>`).join('') + '</ol>';
    let h = errs.length ? `<span class="badge bad">Найдено нарушений: ${errs.length}</span>` : `<span class="badge ok">Проверка голосоведения: ошибок нет</span>`;
    if (warns.length) h += ` <span class="badge warn">Замечаний: ${warns.length}</span>`;
    if (relaxed) h += ` <span class="badge warn">Строго по правилам эту задачу решить не удалось — показан ближайший вариант</span>`;
    if (issues.length) h += li(issues);
    if (own.length) h += '<p class="hint" style="margin-top:8px">Так написан данный голос, решением это не исправить:</p>' + li(own, 'giv');
    return h;
  }
  function drawResult() {
    const res = state.results, t = state.task;
    $('#vtabs').innerHTML = ['easy', 'mid', 'hard'].map((v, i) => `<button type="button" role="tab" data-i="${i}" class="${i === state.cur ? 'on' : ''}"${res[i].ok ? '' : ' disabled'}>${H.VAR[v].name}</button>`).join('');
    const r = res[state.cur];
    const sc = H.toScore(t, r);
    state.sc = sc;
    H.drawScore($('#score'), sc);
    $('#checkBox').innerHTML = checkHtml(selfCheck(t, r), r.relaxed);
    $('#explain').innerHTML = H.explain(r.path, r.ev).map(x => `<li><b>${esc(x.label)}</b><span>${esc(x.text)}</span></li>`).join('');
  }
  $('#vtabs').addEventListener('click', e => {
    const b = e.target.closest('button[data-i]');
    if (!b || b.disabled) return;
    H.Audio.stop();
    state.cur = +b.dataset.i;
    drawResult();
  });
  const playScore = (sc, el) => H.Audio.play(H.playNotes(sc), +$('#tempo').value, t => H.highlight(el, t));
  $('#playBtn').addEventListener('click', () => state.sc && playScore(state.sc, $('#score')));
  $('#stopBtn').addEventListener('click', () => { H.Audio.stop(); H.highlight($('#score'), null); });
  $('#tempo').addEventListener('input', e => { $('#tempoVal').textContent = e.target.value; });
  const voicesText = sc => ['Сопрано', 'Альт', 'Тенор', 'Бас'].map((nm, v) => nm + ': ' + H.voiceText(sc.voices[v].notes, sc.total, sc.meter, sc.pickup)).join('\n');
  $('#copyBtn').addEventListener('click', async () => {
    if (!state.sc) return;
    const txt = state.task.key.name + ', ' + H.VAR[['easy', 'mid', 'hard'][state.cur]].name + '\n' + voicesText(state.sc) + '\nФункции: ' + state.sc.labels.map(l => l.text).join(' ');
    try { await navigator.clipboard.writeText(txt); $('#copyBtn').textContent = 'Скопировано'; } catch (e) { $('#copyBtn').textContent = 'Не удалось скопировать'; }
    setTimeout(() => ($('#copyBtn').textContent = 'Копировать решение'), 1600);
  });

  /* ---------- мои задачи ---------- */
  function saveTask() {
    const list = store.get('fv.tasks', []);
    const item = { at: Date.now(), given: given(), key: $('#key').value, meter: $('#meter').value, pickup: $('#pickup').value, topic: +$('#topic').value, notes: $('#notes').value.trim() };
    const rest = list.filter(x => !(x.notes === item.notes && x.key === item.key && x.given === item.given));
    store.set('fv.tasks', [item, ...rest].slice(0, 100));
  }
  const GN = { melody: 'Мелодия', bass: 'Бас', figured: 'Цифровка' };
  function renderTasks() {
    const list = store.get('fv.tasks', []);
    if (!list.length) { $('#taskList').innerHTML = '<p class="note">Здесь появятся задачи, которые вы решите.</p>'; return; }
    $('#taskList').innerHTML = list.map((x, i) => {
      const k = H.keyById(x.key);
      const d = new Date(x.at);
      return `<div class="it"><div><b>${GN[x.given]} · ${esc(k ? k.name : x.key)} · ${esc(x.meter)}</b><small>Тема ${x.topic} · ${d.toLocaleDateString('ru-RU')} ${d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</small><small><code>${esc(x.notes.slice(0, 70))}${x.notes.length > 70 ? '…' : ''}</code></small></div>
      <div class="btns" style="margin:0"><button class="btn sm" data-open="${i}">Открыть</button><button class="btn sm" data-del="${i}">Удалить</button></div></div>`;
    }).join('');
  }
  $('#taskList').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const list = store.get('fv.tasks', []);
    if (b.dataset.open) { fillForm(list[+b.dataset.open]); location.hash = '#solve'; }
    if (b.dataset.del) { list.splice(+b.dataset.del, 1); store.set('fv.tasks', list); renderTasks(); }
  });

  /* ---------- уроки ---------- */
  $('#lessonCards').innerHTML = H.LESSONS.map((l, i) => `<button type="button" data-l="${i}"><em>${i + 1}</em><span>${esc(l.title)}</span></button>`).join('');
  $('#lessonCards').addEventListener('click', e => {
    const b = e.target.closest('button[data-l]');
    if (b) { openLesson(+b.dataset.l); $('#lesson').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  const lessonTask = i => {
    const [g, k, m, notes] = H.LESSONS[i].ex;
    return { given: g, key: k, meter: m, pickup: 'auto', topic: i + 1, notes };
  };
  const taskFrom = ex => {
    const key = H.keyById(ex.key), meter = meterOf(ex.meter);
    const r = H.parse(ex.notes, ex.given === 'melody' ? 71 : 48, key);
    return { given: ex.given === 'melody' ? 'melody' : 'bass', figured: ex.given === 'figured', key, meter, pickup: pickupOf(ex.pickup, r.firstBar, meter), topic: ex.topic, notes: r.notes, total: r.total };
  };
  let lessonSc = null;
  function openLesson(i) {
    document.querySelectorAll('#lessonCards button').forEach(b => b.classList.toggle('on', +b.dataset.l === i));
    const l = H.LESSONS[i], ex = lessonTask(i), t = taskFrom(ex);
    $('#lesson').innerHTML = `<h2>${esc(l.title)}</h2><ul>${l.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
      <h3>Пример: ${GN[ex.given].toLowerCase()} в ${esc(t.key.name)}</h3>
      <p class="note">Задача: <code>${esc(ex.notes)}</code></p>
      <div class="paper" id="lscore"></div>
      <div class="bar"><button class="btn" type="button" id="lplay">▶︎ Слушать</button><button class="btn" type="button" id="lstop">■ Стоп</button><button class="btn pri" type="button" id="lopen">Открыть в решебнике</button></div>
      <div id="lcheck"></div><ol class="ex" id="lexp"></ol>`;
    const r = H.solve(t, 'mid', []);
    if (!r.ok) { $('#lscore').innerHTML = `<div class="empty">${esc(r.err)}</div>`; return; }
    lessonSc = H.toScore(t, r);
    H.drawScore($('#lscore'), lessonSc);
    $('#lcheck').innerHTML = checkHtml(selfCheck(t, r), r.relaxed);
    $('#lexp').innerHTML = H.explain(r.path, r.ev).map(x => `<li><b>${esc(x.label)}</b><span>${esc(x.text)}</span></li>`).join('');
    $('#lplay').onclick = () => playScore(lessonSc, $('#lscore'));
    $('#lstop').onclick = () => { H.Audio.stop(); H.highlight($('#lscore'), null); };
    $('#lopen').onclick = () => { fillForm(ex); location.hash = '#solve'; setTimeout(() => $('#task').requestSubmit(), 50); };
  }

  /* ---------- педагог и анализ ---------- */
  const TEACH_EX = { key: 'C', meter: '4/4', s: 'c5/4 d5 d5 c5', a: 'g4/4 a4 b4 g4', t: 'e4/4 f4 g4 e4', b: 'c3/4 d3 g3 c3' };
  function fourForm(p, btn) {
    $('#' + p + 'form').innerHTML = `<h2>Ваше четырёхголосие</h2>
      <div class="row"><div><label class="f" for="${p}-key">Тональность</label><select id="${p}-key">${keyOptions()}</select></div>
      <div><label class="f" for="${p}-meter">Размер</label><select id="${p}-meter">${meterOptions()}</select></div>
      <div><label class="f" for="${p}-pickup">Затакт</label><select id="${p}-pickup">${pickOptions()}</select></div></div>
      <div class="voices">${['s:Сопрано', 'a:Альт', 't:Тенор', 'b:Бас'].map(x => { const [v, n] = x.split(':'); return `<div><label class="f" for="${p}-${v}">${n}</label><textarea id="${p}-${v}" spellcheck="false"></textarea></div>`; }).join('')}</div>
      <p class="hint">Пишите каждый голос как в решебнике: <code>c5/4 d5 e5</code>. Смену тональности ставьте в басу: <code>[G]</code>.</p>
      <div class="btns"><button class="btn pri" type="submit">${btn}</button><button class="btn" type="button" id="${p}-ex">Пример</button><button class="btn" type="button" id="${p}-play">▶︎ Слушать</button></div><p class="errs" id="${p}-err"></p>`;
  }
  fourForm('t', 'Проверить');
  fourForm('a', 'Анализировать');
  function readFour(p) {
    const key = H.keyById($('#' + p + '-key').value), meter = meterOf($('#' + p + '-meter').value);
    const refs = [71, 65, 57, 48];
    const ps = ['s', 'a', 't', 'b'].map((v, i) => H.parse($('#' + p + '-' + v).value, refs[i], key));
    const fb = ps[0].firstBar;
    return { key, meter, pickup: pickupOf($('#' + p + '-pickup').value, fb, meter), voices: ps.map(r => r.notes), errors: ps.flatMap(r => r.errors), total: Math.max(...ps.map(r => r.total)) };
  }
  const fourScore = (f, labels, marks) => ({
    key: f.key, meter: f.meter, pickup: f.pickup, total: f.total, staves: [{ clef: 'treble' }, { clef: 'bass' }],
    voices: [{ notes: f.voices[0], staff: 0, stem: 'up' }, { notes: f.voices[1], staff: 0, stem: 'down' }, { notes: f.voices[2], staff: 1, stem: 'up' }, { notes: f.voices[3], staff: 1, stem: 'down' }],
    labels, marks, keyName: f.key.name
  });
  const fourSc = {};
  function runFour(p) {
    const f = readFour(p);
    $('#' + p + '-err').textContent = f.errors.join(' · ');
    if (f.voices.some(v => !v.length)) { $('#' + p + '-err').textContent = 'Заполните все четыре голоса.'; return; }
    const slices = H.slicesFromVoices(f.voices);
    const issues = H.checkSlices(slices, f.meter, f.pickup);
    const labels = slices.map(s => ({ t: s.t, text: s.cand ? s.cand.label : '?' }));
    if (p === 't') {
      const bad = [...new Set(issues.map(i => i.i))];
      const marks = bad.map((i, n) => ({ t: slices[i].t, text: String(i + 1) }));
      fourSc.t = fourScore(f, labels, marks);
      H.drawScore($('#tscore'), fourSc.t);
      $('#tout').innerHTML = '<div style="margin-top:12px">' + checkHtml(issues, false) + '</div>';
    } else {
      fourSc.a = fourScore(f, labels, []);
      H.drawScore($('#ascore'), fourSc.a);
      const path = slices.map(s => ({ cand: s.cand, ns: s.rs }));
      const ok = path.every(s => s.cand);
      const exp = ok ? H.explain(path, slices) : slices.map(s => ({ label: s.cand ? s.cand.label : '?', text: s.cand ? H.chordName(s.cand) : 'аккорд не распознан' }));
      $('#aout').innerHTML = '<ol class="ex">' + exp.map(x => `<li><b>${esc(x.label)}</b><span>${esc(x.text)}</span></li>`).join('') + '</ol>';
    }
  }
  $('#tform').addEventListener('submit', e => { e.preventDefault(); runFour('t'); });
  $('#aform').addEventListener('submit', e => { e.preventDefault(); runFour('a'); });
  const setFour = (p, ex) => { $('#' + p + '-key').value = ex.key; $('#' + p + '-meter').value = ex.meter; $('#' + p + '-pickup').value = ex.pickup || 'auto'; ['s', 'a', 't', 'b'].forEach(v => ($('#' + p + '-' + v).value = ex[v])); runFour(p); };
  $('#t-ex').addEventListener('click', () => setFour('t', TEACH_EX));
  $('#a-ex').addEventListener('click', () => {
    const ex = H.EXAMPLES[0], t = taskFrom(ex), r = H.solve(t, 'mid', []);
    if (!r.ok) return;
    const sc = H.toScore(t, r);
    const txt = sc.voices.map(v => H.voiceText(v.notes, sc.total, sc.meter, sc.pickup));
    setFour('a', { key: ex.key, meter: ex.meter, s: txt[0], a: txt[1], t: txt[2], b: txt[3] });
  });
  $('#t-play').addEventListener('click', () => fourSc.t && playScore(fourSc.t, $('#tscore')));
  $('#a-play').addEventListener('click', () => fourSc.a && playScore(fourSc.a, $('#ascore')));

  /* ---------- старт ---------- */
  H.UI = { keyOptions, meterOf, PICK, METERS, fillForm, setFour };
  drawTools();
  drawPiano();
  const draft = store.get('fv.draft', null);
  try { fillForm(draft && draft.notes ? draft : H.EXAMPLES[0]); } catch (e) { fillForm(H.EXAMPLES[0]); }
  const keep = () => store.set('fv.draft', { given: given(), key: $('#key').value, meter: $('#meter').value, pickup: $('#pickup').value, topic: +$('#topic').value, notes: $('#notes').value });
  addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
  addEventListener('DOMContentLoaded', show);
  show();
  let rw = 0;
  const ro = new ResizeObserver(() => { clearTimeout(rw); rw = setTimeout(() => { if ($('#v-solve').classList.contains('on')) { drawPreview(); if (state.results && !$('#result').hidden) H.drawScore($('#score'), state.sc); } if ($('#v-dictation').classList.contains('on') && H.DictUI) H.DictUI.redraw(); }, 150); });
  ro.observe($('main'));
}
