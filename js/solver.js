'use strict';
/* Решатель четырёхголосия, разбор решения и проверка голосоведения. */
(function () {
  const H = window.H;
  const VN = H.VN;
  const BEAM = 220;

  H.VAR = {
    easy: { name: 'Лёгкое', cw: 2.5, maxC: 1.3, hw: 1.5, mw: 1.5, sm: 1, div: 0 },
    mid: { name: 'Среднее', cw: 0.8, maxC: 99, hw: 0.6, mw: 1, sm: 1, div: 1.5 },
    hard: { name: 'Сложное', cw: -0.6, maxC: 99, hw: 0.2, mw: 0.8, sm: 0.85, div: 2.5 }
  };

  function run(task, vn, prev, relax, open) {
    const V = open ? { ...H.VAR[vn], ...open } : H.VAR[vn];
    const gi = task.given === 'melody' ? 0 : 3;
    const ev = task.notes.filter(n => !n.nct).map(n => ({ ...n }));
    if (!ev.length) return { ok: false, err: 'Нет нот для гармонизации.' };
    ev.forEach((e, i) => {
      e.end = i + 1 < ev.length ? ev[i + 1].start : task.total;
      e.str = H.strength(e.start, task.meter, task.pickup);
    });
    const lastKey = ev[ev.length - 1].key;
    let layer = [];
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      let cands = H.candsFor(e.key, task.topic, gi, e, task.figured);
      if (!cands.length) {
        return { ok: false, at: i, err: `Звук ${i + 1} (${H.ru(e)}): в выбранной теме нет аккорда с этим звуком${gi === 3 && task.figured ? ' и такой цифровкой' : ''}. Выберите более позднюю тему или отметьте звук как неаккордовый звёздочкой (*).` };
      }
      const lim = cands.filter(c => c.c <= V.maxC);
      if (lim.length) cands = lim;
      const states = [];
      for (const c of cands) {
        let loc = V.cw * c.c;
        if (c.inv === 2 && c.size === 3 && c.id !== 'K' && e.str >= 2) loc += 10;
        if (c.id === 'K' && e.str === 0) loc += 10;
        if (i === 0) loc += c.fn === 'T' && c.id !== 'VI' ? (c.inv === 0 ? 0 : 3) : e.str === 3 ? 12 : c.fn === 'D' ? 3 : 8;
        if (c.fn === 'SD' && (i === 0 || i === ev.length - 1)) loc += 20;
        if (i === ev.length - 1 && !((c.id === 'T' || c.id === 't') && c.inv === 0 && c.key === lastKey)) loc += relax ? 60 : 200;
        if (i === ev.length - 2 && ev.length > 2) loc += c.fn === 'D' ? (c.inv === 0 ? 0 : 4) : c.fn === 'S' ? 6 : 12;
        if (V.div && prev) for (const pr of prev) if (pr.path[i] && pr.path[i].cand.label === c.label) loc += V.div;
        for (const vc of H.voicings(c, gi, e)) {
          let l = loc + vc.cost;
          if (gi === 3 && i === ev.length - 1 && vc.ns[0].pc !== lastKey.pc) l += 3;
          states.push({ cand: c, ns: vc.ns, local: l, total: 0, back: null });
        }
      }
      states.sort((a, b) => a.local - b.local);
      const st = states.slice(0, 500);
      if (i === 0) st.forEach(s => (s.total = s.local));
      else {
        const x = { gi, relax, sm: V.sm, hw: V.hw, mw: V.mw, func: true, kc: e.key !== ev[i - 1].key, sp: ev[i - 1].str, sc: e.str, sl: gi === 3 ? 2 : 0 };
        for (const s of st) {
          let best = Infinity, arg = null;
          for (const p of layer) {
            if (p.total - 1 >= best) break;
            const t = p.total + H.vl(p.cand, s.cand, p.ns, s.ns, x, null);
            if (t < best) { best = t; arg = p; }
          }
          s.total = best + s.local;
          s.back = arg;
        }
      }
      layer = st.filter(s => s.total < Infinity).sort((a, b) => a.total - b.total).slice(0, BEAM);
      if (!layer.length) return { ok: false, at: i, err: `Не получается соединить аккорды у звука ${i + 1} (${H.ru(e)}) без ошибок голосоведения. Проверьте ноты или выберите более позднюю тему.` };
    }
    let s = layer[0];
    const path = [];
    while (s) { path.unshift(s); s = s.back; }
    return { ok: true, path, ev, relaxed: relax, cost: layer[0].total, variant: vn };
  }

  H.solve = (task, vn, prev) => {
    let r = run(task, vn, prev || [], false);
    if (r.ok) {
      // простых аккордов не хватило, чтобы обойтись без нарушений, — разрешаем все аккорды темы
      let bad = own(task, r);
      if (bad) for (const open of [{ maxC: 99 }, { maxC: 99, cw: 0, hw: 0.3, mw: 0.5, div: 0 }]) {
        const q = run(task, vn, prev || [], false, open);
        if (!q.ok) continue;
        const n = own(task, q);
        if (n < bad) { r = q; bad = n; }
        if (!bad) break;
      }
      return r;
    }
    if (r.at === undefined || /нет аккорда/.test(r.err)) return r;
    const r2 = run(task, vn, prev || [], true);
    return r2.ok ? r2 : r;
  };
  // проверка решения; issue.given — нарушение заложено в самом данном голосе
  H.checkResult = (task, r) => H.checkSlices(r.ev.map((e, i) => ({ t: e.start, ns: r.path[i].ns, key: e.key, cand: r.path[i].cand })), task.meter, task.pickup, task.given === 'melody' ? 0 : 3);
  const own = (task, r) => H.checkResult(task, r).reduce((a, i) => a + (i.given ? 0 : i.sev === 'err' ? 10 : 1), 0);
  H.solveAll = task => {
    const out = [];
    for (const v of ['easy', 'mid', 'hard']) out.push(H.solve(task, v, out.filter(r => r.ok)));
    return out;
  };

  /* ---------- в партитуру ---------- */
  H.toScore = (task, r) => {
    const gi = task.given === 'melody' ? 0 : 3;
    const voices = [[], [], [], []];
    r.ev.forEach((e, i) => {
      for (let v = 0; v < 4; v++) if (v !== gi) voices[v].push({ ...r.path[i].ns[v], start: e.start, dur: e.end - e.start });
    });
    voices[gi] = task.notes.map(n => ({ ...n }));
    const keyMarks = [];
    r.ev.forEach((e, i) => { if (i > 0 && e.key !== r.ev[i - 1].key) keyMarks.push({ t: e.start, text: e.key.name }); });
    return {
      key: task.key, meter: task.meter, pickup: task.pickup, total: task.total,
      staves: [{ clef: 'treble' }, { clef: 'bass' }],
      voices: [{ notes: voices[0], staff: 0, stem: 'up' }, { notes: voices[1], staff: 0, stem: 'down' }, { notes: voices[2], staff: 1, stem: 'up' }, { notes: voices[3], staff: 1, stem: 'down' }],
      labels: r.ev.map((e, i) => ({ t: e.start, text: r.path[i].cand.label })),
      keyName: task.key.name, keyMarks
    };
  };
  H.playNotes = sc => sc.voices.flatMap(v => v.notes.map(n => ({ midi: n.midi, start: n.start, dur: n.dur })));

  /* ---------- названия ---------- */
  const NAMES = {
    T: 'тоника', t: 'тоника', S: 'субдоминанта', s: 'минорная субдоминанта', D: 'доминанта', K: 'кадансовый квартсекстаккорд',
    II: 'аккорд II ступени', III: 'аккорд III ступени', VI: 'аккорд VI ступени', VII: 'вводный аккорд VII ступени',
    D7: 'доминантсептаккорд', II7: 'септаккорд II ступени', VII7: 'вводный септаккорд', D9: 'доминантнонаккорд',
    IIh: 'II ступень гармонического мажора', II7h: 'септаккорд II ступени гармонического мажора', VII7h: 'уменьшённый вводный септаккорд',
    S7: 'септаккорд IV ступени', s7: 'септаккорд IV ступени', VI7: 'септаккорд VI ступени', dn: 'натуральная доминанта',
    DD: 'двойная доминанта', DD7: 'септаккорд двойной доминанты', DDVII7: 'вводный септаккорд двойной доминанты', N: 'неаполитанский секстаккорд'
  };
  const INV3 = ['в основном виде', 'секстаккорд', 'квартсекстаккорд'];
  const INV4 = ['в основном виде', 'квинтсекстаккорд', 'терцквартаккорд', 'секундаккорд'];
  H.chordName = c => {
    let n = NAMES[c.id] || (c.fn === 'SD' ? 'побочная доминанта (отклонение)' : c.label);
    if (c.id === 's' && c.key.mode === 'major') n = 'минорная субдоминанта гармонического мажора';
    if (c.id === 'K' || c.id === 'N' || c.id === 'D9') return n;
    if (c.size === 3) return c.inv === 2 && c.id !== 'K' ? n + ', проходящий/вспомогательный квартсекстаккорд' : c.inv ? n + ', ' + INV3[c.inv] : n;
    return c.inv ? n + ', ' + INV4[c.inv] : n;
  };
  const ROLE = { 1: 'основной тон', 3: 'терция', 5: 'квинта', 7: 'септима', 9: 'нона' };
  const ROLE_G = { 1: 'основного тона', 3: 'терции', 5: 'квинты', 7: 'септимы', 9: 'ноны' };
  function position(c, ns) {
    const between = (lo, hi) => {
      for (let m = lo.midi + 1; m < hi.midi; m++) if (c.pcs.includes(H.mod(m, 12))) return true;
      return false;
    };
    const w1 = between(ns[1], ns[0]), w2 = between(ns[2], ns[1]);
    return !w1 && !w2 ? 'тесное' : w1 && w2 ? 'широкое' : 'смешанное';
  }
  function doubling(c, ns) {
    const cnt = {};
    for (const n of ns) cnt[n.role] = (cnt[n.role] || 0) + 1;
    if (c.size >= 4) return c.size === 4 && !cnt[5] ? 'неполный: без квинты, удвоен основной тон' : 'полный';
    if (cnt[1] === 3) return 'неполный: утроен основной тон, без квинты';
    const r = Object.keys(cnt).find(k => cnt[k] === 2);
    return r ? 'удвоена ' + (r === '1' ? 'прима (основной тон)' : r === '3' ? 'терция' : 'квинта') + ` — ${H.ru(ns.find(n => n.role === r))}` : '';
  }

  /* ---------- пояснения к решению ---------- */
  H.explain = (path, evs) => path.map((s, i) => {
    const c = s.cand, ns = s.ns, parts = [];
    parts.push(cap(H.chordName(c)) + (c.id === 's' && c.key.mode === 'major' ? '' : ''));
    const dbl = doubling(c, ns);
    if (dbl) parts.push(dbl);
    parts.push(`расположение ${position(c, ns)}, в сопрано ${ROLE[ns[0].role] || 'звук'} (${H.ru(ns[0])})`);
    if (i > 0) {
      const p = path[i - 1], P = p.cand, same = P.chordKey === c.chordKey;
      if (evs && evs[i].key !== evs[i - 1].key) parts.push(`отсюда тональность ${evs[i].key.name}`);
      if (same) parts.push(position(P, p.ns) !== position(c, ns) ? 'перемещение аккорда со сменой расположения' : 'перемещение аккорда');
      else {
        const com = P.pcs.filter(x => c.pcs.includes(x));
        const held = [];
        for (let v = 0; v < 4; v++) if (p.ns[v].midi === ns[v].midi && com.includes(ns[v].pc)) held.push(`${VN[v]} (${H.ru(ns[v])})`);
        if (com.length && held.length) parts.push('гармоническое соединение: общий звук удержан — ' + held.join(', '));
        else if (com.length) parts.push('общий звук не удержан: соединение со скачком');
        else {
          const db = ns[3].midi - p.ns[3].midi;
          const contra = [0, 1, 2].every(v => Math.sign(ns[v].midi - p.ns[v].midi) === -Math.sign(db));
          parts.push(contra && db ? 'мелодическое соединение: верхние голоса идут против баса' : 'общих звуков нет: голоса идут плавно, без параллелей');
        }
        const res = [];
        for (let v = 0; v < 4; v++) {
          const a = p.ns[v], b = ns[v];
          if (a.role === '7' && P.size >= 4) res.push(`септима ${H.ru(a)} → ${H.ru(b)} (${VN[v]})`);
          else if (a.role === '9' && P.size === 5) res.push(`нона ${H.ru(a)} → ${H.ru(b)} (${VN[v]})`);
          else if (a.tend === 'lt' && c.fn === 'T') res.push(`вводный тон ${H.ru(a)} → ${H.ru(b)} (${VN[v]})`);
          else if (a.tend === 'up' || a.tend === 'down') res.push(`альтерированный ${H.ru(a)} → ${H.ru(b)} (${VN[v]})`);
        }
        if (res.length) parts.push('разрешение: ' + res.join('; '));
      }
      if (P.fn === 'D' && c.id === 'VI') parts.push('прерванный оборот D → VI');
      if (c.id === 'K') parts.push('K64 на сильной доле, удвоен бас — дальше доминанта на том же басу');
      if (i === path.length - 1 && (c.id === 'T' || c.id === 't') && c.inv === 0) {
        if (P.fn === 'D' && P.inv === 0) parts.push(ns[0].pc === c.key.pc ? 'полный совершенный каданс' : 'полный несовершенный каданс (в сопрано не тоника)');
        else if (P.fn === 'S') parts.push('плагальный каданс');
      }
    }
    return { label: c.label, text: parts.join('; ') + '.' };
  });
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- проверка голосоведения ---------- */
  H.checkSlices = (slices, meter, pickup, gi) => {
    const issues = [];
    const R = H.R;
    slices.forEach(s => {
      s.str = H.strength(s.t, meter, pickup);
      s.fixed = !!s.cand;
      s.cand = s.cand || H.recognize(s.key, s.ns);
      s.rs = s.fixed ? s.ns : H.assignRoles(s.cand, s.ns);
    });
    slices.forEach((s, i) => {
      if (!s.fixed && s.cand && s.cand.id === 'K') {
        const nx = slices[i + 1];
        if (!(nx && nx.cand && nx.cand.fn === 'D' && nx.ns[3].pc === s.ns[3].pc)) {
          const alt = H.allCands(s.key, 24).find(c => (c.id === 'T' || c.id === 't') && c.inv === 2);
          if (alt) { s.cand = alt; s.rs = H.assignRoles(alt, s.ns); }
        }
      }
    });
    slices.forEach((s, i) => {
      const ns = s.ns, add = (sev, msg, given) => issues.push({ i, sev, msg, given: !!given });
      for (let v = 0; v < 4; v++) if (ns[v].midi < R[v][0] - 2 || ns[v].midi > R[v][1] + 2) add('warn', `${cap(VN[v])} вне обычного диапазона (${H.ru(ns[v])})`);
      for (let v = 0; v < 3; v++) if (ns[v].midi < ns[v + 1].midi) add('err', `Перекрещивание голосов: ${VN[v]} ниже голоса «${VN[v + 1]}»`);
      if (ns[0].midi - ns[1].midi > 12) add('err', 'Между сопрано и альтом больше октавы');
      if (ns[1].midi - ns[2].midi > 12) add('err', 'Между альтом и тенором больше октавы');
      if (ns[2].midi - ns[3].midi > 24) add('warn', 'Между тенором и басом больше двух октав');
      if (!s.cand) add('warn', 'Аккорд не распознан в этой тональности — проверьте звуки или отметьте неаккордовые звёздочкой');
      else for (const m of H.dblReport(s.cand, s.rs)) add('err', m);
      if (i > 0) {
        const p = slices[i - 1];
        const out = [];
        const x = { gi: gi == null ? -1 : gi, relax: false, sm: 0, func: !!(p.cand && s.cand), kc: p.key !== s.key, sp: p.str, sc: s.str };
        H.vl(p.cand, s.cand, p.rs, s.rs, x, out);
        for (const o of out) {
          const own1 = gi != null && ((o.vs.length === 1 && o.vs[0] === gi) || (o.code === 'sync' && p.ns[gi].midi === ns[gi].midi));
          add(o.amt >= 20 || o.amt === Infinity ? 'err' : 'warn', o.msg, own1);
        }
      }
    });
    return issues;
  };
  H.slicesFromVoices = voices => {
    const ts = [...new Set(voices.flatMap(v => v.map(n => n.start)))].sort((a, b) => a - b);
    const out = [];
    for (const t of ts) {
      const ns = voices.map(v => v.find(n => n.start <= t && t < n.start + n.dur));
      if (ns.some(n => !n)) continue;
      if (ns.some(n => n.nct && n.start === t)) continue;
      out.push({ t, ns, key: ns[3].key });
    }
    return out;
  };
})();
