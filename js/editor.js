'use strict';
/* Ввод нот прямо на нотном стане: стан, длительности, клавиатура, знаки. */
(function () {
  const H = window.H, esc = H.esc;
  const r12 = x => Math.round(x * 12) / 12;
  const OCT = { 1: 'контр', 2: 'большая', 3: 'малая', 4: '1-я', 5: '2-я', 6: '3-я', 7: '4-я' };
  H.noteName = n => H.germ(n.step, n.alt);
  const octOf = n => ({ 2: 'большой октавы', 3: 'малой октавы', 4: '1-й октавы', 5: '2-й октавы', 6: '3-й октавы' }[n.oct] || '');
  const DN = { 16: 'целая', 12: 'половинная с точкой', 8: 'половинная', 6: 'четверть с точкой', 4: 'четверть', 3: 'восьмая с точкой', 2: 'восьмая', 1.5: 'шестнадцатая с точкой', 1: 'шестнадцатая' };
  const nm = n => esc(H.noteName(n));
  const durName = d => DN[d] || (DN[r12(d * 1.5)] ? DN[r12(d * 1.5)] + ' в триоли' : 'с лигой');
  const WHITE = [0, 2, 4, 5, 7, 9, 11], LO = 2, HI = 6;
  const figParts = f => ({ s: /[b♭]/.test(f || '') ? 'b' : /[#♯]/.test(f || '') ? '#' : '', d: (f || '').replace(/\D/g, '') });
  const ICON = {
    del: '<svg viewBox="0 0 28 24" aria-hidden="true"><path d="M9 4h15v16H9L2.500 12zM13 9l6 6M19 9l-6 6" class="ln"/></svg>',
    undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5L4 9l4 4M4 9h9a6 6 0 0 1 0 11H9" class="ln"/></svg>'
  };

  /* o: {areas:[textarea], refs, names, clefs:[{clef}], staff:[0..], stems, env(), figured(), onChange()} */
  H.Editor = (root, o) => {
    const K = o.areas.length;
    const S = { v: 0, items: o.areas.map(() => []), ins: 0, sel: null, dur: 4, dot: false, tri: false, hist: [] };
    root.classList.add('ed');
    root.innerHTML = (K > 1 ? `<div class="seg evo" role="radiogroup" aria-label="Голос">${o.names.map((n, i) => `<button type="button" role="radio" data-voice="${i}">${n}</button>`).join('')}</div>` : '') +
      `<div class="staff" tabindex="0" aria-label="Нотный стан. Нажмите на ноту, чтобы изменить её"></div>
      <div class="durs" role="group" aria-label="Длительность"></div>
      <div class="target"></div>
      <div class="octs"><button type="button" data-oc="-1" aria-label="Октавой ниже">‹</button><b></b><button type="button" data-oc="1" aria-label="Октавой выше">›</button></div>
      <div class="piano"></div>`;
    const q = s => root.querySelector(s), staff = q('.staff'), durs = q('.durs'), target = q('.target'), piano = q('.piano');
    const cur = () => S.items[S.v];
    const inputDur = () => r12(S.dur * (S.dot ? 1.5 : S.tri ? 2 / 3 : 1));
    const starts = L => { let t = 0; return L.map(n => { const s = t; t = r12(t + n.dur); return s; }).concat(L.length ? r12(L.reduce((a, n) => r12(a + n.dur), 0)) : 0); };
    const keyAt = (L, i) => { for (let j = Math.min(i, L.length - 1); j >= 0; j--) if (L[j].key) return H.keyById(L[j].key); return o.env().key; };
    // нота, к которой относятся знаки: выбранная или последняя введённая
    const tgt = () => (S.sel != null ? S.sel : S.ins - 1);

    function read(i) {
      const base = o.env().key, r = H.parse(o.areas[i].value, o.refs[i], base), L = [];
      let at = 0, k = base.id;
      for (const n of r.notes) {
        if (n.start - at > 0.01) H.pieces(at, n.start - at, []).forEach(p => L.push({ rest: true, dur: p.dur }));
        L.push({ step: n.step, alt: n.alt, oct: n.oct, midi: n.midi, dur: n.dur, nct: n.nct, fig: n.fig, key: n.key.id !== k ? n.key.id : null });
        k = n.key.id; at = r12(n.start + n.dur);
      }
      if (r.total - at > 0.01) H.pieces(at, r.total - at, []).forEach(p => L.push({ rest: true, dur: p.dur }));
      return L;
    }
    const DT = { 16: '/1', 12: '/2.', 8: '/2', 6: '/4.', 4: '/4', 3: '/8.', 2: '/8', 1.5: '/16.', 1: '/16' };
    const dt = d => DT[d] || '/' + Math.round(16 / (d * 1.5)) + 't';
    function write(i) {
      let t = 0;
      const out = [];
      for (const n of S.items[i]) {
        if (n.key) out.push('[' + n.key + ']');
        const ps = DT[n.dur] ? [{ dur: n.dur }] : H.pieces(t, n.dur, []);
        ps.forEach((p, j) => out.push(n.rest ? 'r' + dt(p.dur) : H.tok(n) + dt(p.dur) + (n.nct ? '*' : '') + (j < ps.length - 1 ? '~' : '') + (n.fig && !j ? ':' + n.fig : '')));
        t = r12(t + n.dur);
      }
      o.areas[i].value = out.join(' ');
      o.onChange && o.onChange(i);
    }
    const keep = () => { S.hist.push({ v: S.v, items: JSON.stringify(cur()), ins: S.ins }); if (S.hist.length > 80) S.hist.shift(); };
    const done = () => { write(S.v); draw(); };

    function draw() {
      const e = o.env(), all = S.items.map(starts), total = Math.max(...all.map(a => a[a.length - 1]));
      const voices = S.items.map((L, vi) => {
        let key = e.key;
        const notes = [];
        L.forEach((n, i) => { if (n.key) key = H.keyById(n.key); if (!n.rest) notes.push({ ...n, start: all[vi][i], key, sel: vi === S.v && i === S.sel, i }); });
        return { notes, staff: o.staff[vi], stem: o.stems[vi], end: all[vi][L.length], dim: K > 1 && vi !== S.v, selRest: vi === S.v && S.sel != null && L[S.sel].rest ? all[vi][S.sel] : null };
      });
      const marks = [];
      S.items.forEach((L, vi) => L.forEach((n, i) => { if (n.key) marks.push({ t: all[vi][i], text: H.keyById(n.key).name }); }));
      const figs = o.figured && o.figured() ? voices[0].notes.filter(n => n.fig).map(n => ({ t: n.start, text: n.fig })) : [];
      const x0 = staff.scrollLeft;
      H.drawScore(staff, { key: e.key, meter: e.meter, pickup: e.pickup, total, staves: o.clefs(), voices, labels: [], figs, keyMarks: marks, pick: true, edit: true, cursor: S.sel == null ? all[S.v][S.ins] : null });
      staff.scrollLeft = x0;
      const f = staff.querySelector('.cursor, .nt.sel');
      if (f) { const a = f.getBoundingClientRect(), b = staff.getBoundingClientRect(); if (a.right > b.right - 24) staff.scrollLeft += a.right - b.right + 40; else if (a.left < b.left + 40) staff.scrollLeft -= b.left - a.left + 80; }
      tools();
    }
    function tools() {
      const sel = S.sel != null ? cur()[S.sel] : null;
      const d = sel ? sel.dur : inputDur();
      const base = [16, 8, 4, 2, 1].find(b => [b, b * 1.5, r12(b * 2 / 3)].includes(d)) || (sel ? 0 : S.dur);
      const dot = d === base * 1.5, tri = !dot && base && d !== base;
      durs.innerHTML = [16, 8, 4, 2, 1].map(b => `<button type="button" data-dur="${b}" class="${b === base ? 'on' : ''}" aria-pressed="${b === base}" aria-label="${DN[b]}">${H.noteIcon(b)}</button>`).join('') +
        `<button type="button" data-t="dot" class="${dot ? 'on' : ''}" aria-pressed="${!!dot}" aria-label="Точка">${H.noteIcon('dot')}</button><button type="button" data-t="tri" class="${tri ? 'on' : ''}" aria-pressed="${!!tri}" aria-label="Триоль">${H.noteIcon('tri')}</button><button type="button" data-t="rest" aria-label="Пауза: ${durName(d)}">${H.noteIcon('rest', base || 4)}</button><button type="button" data-t="undo" aria-label="Отменить"${S.hist.length ? '' : ' disabled'}>${ICON.undo}</button><button type="button" data-t="del" aria-label="Удалить"${tgt() < 0 ? ' disabled' : ''}>${ICON.del}</button>`;
      root.querySelectorAll('[data-voice]').forEach(b => { const on = +b.dataset.voice === S.v; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
      target.classList.toggle('fg', !!(o.figured && o.figured()));
      const i = tgt(), n = cur()[i];
      if (!n) { target.innerHTML = '<p class="hint">Выберите длительность и нажимайте клавиши. Такты расставятся сами.</p>'; return; }
      const alt = n.rest ? null : respell(n);
      let h = `<div class="tn"><b>${n.rest ? 'Пауза' : nm(n)}</b>${alt ? `<button type="button" class="enh" data-t="enh" aria-label="Записать как ${esc(H.noteName(alt))}">= ${nm(alt)}</button>` : ''}<span>${sel || n.rest ? '' : octOf(n) + ', '}${durName(n.dur)}</span>${sel ? '<button type="button" data-t="after">Вставить после</button><button type="button" data-t="end">Готово</button>' : ''}</div>`;
      if (!n.rest) {
        h += `<div class="chips"><button type="button" data-t="tie" aria-label="Продлить лигой">Лига</button><button type="button" data-t="nct" class="${n.nct ? 'on' : ''}" aria-pressed="${!!n.nct}">Неаккордовый</button>`;
        if (K === 1 ? !o.plain : S.v === K - 1 && !o.plain) h += `<label class="mod${n.key ? ' on' : ''}">${n.key ? 'Отсюда ' + esc(H.keyById(n.key).name) : 'Модуляция'}<select data-t="key" aria-label="Смена тональности с этой ноты"><option value="">без смены</option>${H.KEYS.map(k => `<option value="${k.id}"${k.id === n.key ? ' selected' : ''}>${k.name}</option>`).join('')}</select></label>`;
        h += '</div>';
        if (o.figured && o.figured()) {
          const p = figParts(n.fig);
          h += `<div class="chips figs" role="group" aria-label="Цифровка">${['', '6', '64', '7', '65', '43', '2'].map(f => `<button type="button" data-fig="${f}" class="${p.d === f ? 'on' : ''}" aria-label="${f || 'трезвучие'}">${f ? [...f].map(c => `<i>${c}</i>`).join('') : '<i>5</i><i>3</i>'}</button>`).join('')}<button type="button" data-sg="#" class="${p.s === '#' ? 'on' : ''}" aria-label="Диез в цифровке">♯</button><button type="button" data-sg="b" class="${p.s === 'b' ? 'on' : ''}" aria-label="Бемоль в цифровке">♭</button></div>`;
        }
      }
      target.innerHTML = h;
    }
    // следующее энгармоническое написание того же звука
    function respell(n) {
      if (n.alt === 0 && Math.abs(o.env().key.sig) < 5) return null;
      const c = [];
      for (let s = 0; s < 7; s++) for (let a = -2; a <= 2; a++) for (let oc = n.oct - 1; oc <= n.oct + 1; oc++) if (H.midiOf(s, a, oc) === n.midi && (Math.abs(a) < 2 || s === n.step || Math.abs(o.env().key.sig) > 4)) c.push(H.note(s, a, oc));
      c.sort((x, y) => H.dia(x) - H.dia(y));
      return c.length > 1 ? c[(c.findIndex(x => x.step === n.step) + 1) % c.length] : null;
    }
    const hear = m => H.Audio.key(m);
    function put(n) {
      keep();
      if (S.sel != null) { const c = cur()[S.sel]; cur()[S.sel] = n.rest ? { rest: true, dur: c.dur } : { ...c, rest: false, ...n, dur: c.dur }; }
      else { cur().splice(S.ins, 0, { ...n, dur: inputDur() }); S.ins++; }
      done();
    }
    function setDur() {
      if (S.sel == null) return tools();
      keep(); cur()[S.sel].dur = inputDur(); done();
    }
    function del() {
      const i = tgt();
      if (i < 0) return;
      keep(); cur().splice(i, 1); S.ins = i; S.sel = null; done();
    }
    function shift(k) {
      const n = cur()[tgt()];
      if (!n || n.rest) return;
      const m = n.midi + k;
      if (m < 24 || m > 96) return;
      keep(); Object.assign(n, pick(H.spell(m, keyAt(cur(), tgt())))); done(); hear(m);
    }
    const pick = n => ({ step: n.step, alt: n.alt, oct: n.oct, midi: n.midi });
    const end = () => { S.sel = null; S.ins = cur().length; };

    root.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b && b.dataset.voice) { S.v = +b.dataset.voice; end(); draw(); toRange(); return; }
      if (b && b.dataset.dur) {
        const s = S.sel != null && cur()[S.sel].dur;
        S.dur = +b.dataset.dur; if (S.dur === 16 || s) S.tri = false; if (s) S.dot = false;
        return setDur();
      }
      if (b && b.dataset.oc) { flip(+b.dataset.oc); return; }
      if (b && b.dataset.m) {
        const n = H.spell(+b.dataset.m, keyAt(cur(), S.sel != null ? S.sel : S.ins - 1));
        put(pick(n)); hear(n.midi);
        b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 160);
        return;
      }
      if (b && 'fig' in b.dataset || b && b.dataset.sg) {
        const n = cur()[tgt()], p = figParts(n.fig);
        keep();
        if (b.dataset.sg) p.s = p.s === b.dataset.sg ? '' : b.dataset.sg; else p.d = b.dataset.fig;
        n.fig = p.s + p.d; return done();
      }
      const t = b && b.dataset.t, n = cur()[tgt()];
      if (t === 'dot' || t === 'tri') {
        if (S.sel != null) { const d = cur()[S.sel].dur, x = [16, 8, 4, 2, 1].find(z => [z, z * 1.5, r12(z * 2 / 3)].includes(d)); if (x) { S.dur = x; S.dot = d === x * 1.5; S.tri = !S.dot && d !== x; } }
        if (t === 'dot') { S.dot = !S.dot; S.tri = false; } else { S.tri = !S.tri; S.dot = false; if (S.dur === 16) S.dur = 8; }
        return setDur();
      }
      if (t === 'rest') return put({ rest: true });
      if (t === 'del') return del();
      if (t === 'undo') { const h = S.hist.pop(); if (h) { S.v = h.v; S.items[S.v] = JSON.parse(h.items); S.ins = h.ins; S.sel = null; done(); } return; }
      if (t === 'end') { end(); return draw(); }
      if (t === 'after') { S.ins = S.sel + 1; S.sel = null; return draw(); }
      if (t === 'enh') { keep(); Object.assign(n, pick(respell(n))); return done(); }
      if (t === 'tie') { keep(); n.dur = r12(n.dur + inputDur()); return done(); }
      if (t === 'nct') { keep(); n.nct = !n.nct; return done(); }
      const g = e.target.closest('.nt');
      if (g) {
        const v = +g.dataset.v, st = starts(S.items[v]), at = +g.dataset.at;
        const i = S.items[v].findIndex((x, j) => at >= st[j] - 0.01 && at < st[j + 1] - 0.01);
        if (i < 0) return;
        S.v = v; S.sel = i; S.ins = i + 1; draw();
        const x = cur()[i]; if (!x.rest) { hear(x.midi); toRange(x.midi); }
        staff.focus({ preventScroll: true });
      } else if (e.target.closest('.staff')) { end(); draw(); }
    });
    root.addEventListener('change', e => {
      if (e.target.dataset.t !== 'key') return;
      e.stopPropagation();
      keep(); cur()[tgt()].key = e.target.value || null; done();
    });
    staff.addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      let hit = true;
      if (k === 'ArrowUp' || k === 'ArrowDown') shift((k === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 12 : 1));
      else if (k === 'ArrowLeft') { if (tgt() >= 0) { S.sel = S.sel == null ? S.ins - 1 : Math.max(0, S.sel - 1); S.ins = S.sel + 1; draw(); } }
      else if (k === 'ArrowRight') { if (S.sel != null) { if (S.sel + 1 < cur().length) { S.sel++; S.ins = S.sel + 1; } else end(); draw(); } }
      else if (k === 'Backspace' || k === 'Delete') del();
      else if (k === 'Escape') { end(); draw(); }
      else hit = false;
      if (hit) e.preventDefault();
    });

    /* клавиатура */
    const nW = (HI - LO) * 7 + 1, KW = 40, kw = () => piano.firstChild.offsetWidth / nW;
    let h = `<div class="kb" style="width:${nW * KW}px">`;
    for (let i = 0; i < nW; i++) {
      const oc = LO + Math.floor(i / 7), m = 12 * (oc + 1) + WHITE[i % 7];
      h += `<button type="button" class="w" data-m="${m}" style="left:${i * KW}px;width:${KW}px" aria-label="${'CDEFGAH'[i % 7]}, ${OCT[oc]} октава"><i>${'CDEFGAH'[i % 7]}</i></button>`;
      if ([0, 1, 3, 4, 5].includes(i % 7) && i < nW - 1) h += `<button type="button" class="k" data-m="${m + 1}" style="left:${(i + 0.68) * KW}px;width:${KW * 0.64}px" aria-label="${'CDEFGAH'[i % 7]}-диез, ${OCT[oc]} октава"></button>`;
    }
    piano.innerHTML = h + '</div>';
    const octName = () => { const c = LO + Math.min(HI - LO - 1, Math.max(0, Math.round(piano.scrollLeft / kw() / 7))); q('.octs b').textContent = { 2: 'Большая', 3: 'Малая', 4: 'Первая', 5: 'Вторая' }[c] + ' октава'; edges(); };
    /* у клавиатуры есть края: на последней октаве стрелка гаснет */
    let aim = null, aimT = 0;
    const last = () => Math.max(0, piano.scrollWidth - piano.clientWidth);
    function edges() {
      const x = piano.scrollLeft;
      q('[data-oc="-1"]').disabled = x <= 2; q('[data-oc="1"]').disabled = x >= last() - 2;
    }
    function flip(d) {
      const w = 7 * kw(), from = aim == null ? piano.scrollLeft : aim, k = from / w;
      aim = Math.min(last(), Math.max(0, (d > 0 ? Math.floor(k + 0.05) + 1 : Math.ceil(k - 0.05) - 1) * w));
      clearTimeout(aimT); aimT = setTimeout(() => { aim = null; }, 500);
      piano.scrollTo({ left: aim, behavior: 'smooth' });
    }
    window.addEventListener('resize', () => { if (root.offsetWidth) octName(); });
    piano.addEventListener('scroll', octName, { passive: true });
    function toRange(m) {
      const w = kw(); if (!w) return;
      if (m != null) { const x = (Math.floor(m / 12) - 1 - LO) * 7 * w + WHITE.filter(z => z <= m % 12).length * w; if (x > piano.scrollLeft + w && x < piano.scrollLeft + piano.clientWidth) return octName(); piano.scrollLeft = x - piano.clientWidth / 2; }
      else piano.scrollLeft = (Math.floor((o.refs[S.v] + 1) / 12) - 1 - LO) * 7 * w;
      octName();
    }
    const api = {
      load() { S.items = o.areas.map((_, i) => read(i)); S.v = Math.min(S.v, K - 1); S.hist = []; end(); api.redraw(); },
      redraw() { if (root.offsetWidth) { draw(); if (!api.ranged) { api.ranged = true; toRange(); } } },
      range() { api.ranged = !!root.offsetWidth; if (api.ranged) toRange(); },
      clear() { keep(); S.items[S.v] = []; end(); done(); },
      voice(i) { S.v = i; end(); }
    };
    return api;
  };
})();
