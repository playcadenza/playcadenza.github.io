'use strict';
/* Музыкальная теория: ноты, тональности, аккорды, расположения, правила голосоведения. */
(function () {
  const H = (window.H = {});
  const STEP_PC = [0, 2, 4, 5, 7, 9, 11];
  const mod = (a, n) => ((a % n) + n) % n;
  const normAlt = x => mod(x + 6, 12) - 6;
  H.mod = mod;
  H.STEP_PC = STEP_PC;
  H.LAT = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
  H.RU = ['до', 'ре', 'ми', 'фа', 'соль', 'ля', 'си'];
  H.VN = ['сопрано', 'альт', 'тенор', 'бас'];
  H.pcOf = (s, a) => mod(STEP_PC[s] + a, 12);
  H.midiOf = (s, a, o) => 12 * (o + 1) + STEP_PC[s] + a;
  H.dia = n => n.oct * 7 + n.step;
  H.note = (step, alt, oct) => ({ step, alt, oct, midi: H.midiOf(step, alt, oct), pc: H.pcOf(step, alt) });
  H.ru = n => H.germ(n.step, n.alt); // C, Cis, B, H
  // наверх: в приложении прокручивается body, в браузере — окно
  H.top = () => { window.scrollTo(0, 0); document.body.scrollTo(0, 0); };
  H.tok = n => H.LAT[n.step] + ['bb', 'b', '', '#', 'x'][n.alt + 2] + n.oct;

  /* ---------- тональности ---------- */
  const FOS = [0, 2, 4, -1, 1, 3, 5];
  H.germ = (s, a) => {
    const b = ['C', 'D', 'E', 'F', 'G', 'A', 'H'][s];
    if (!a) return b;
    if (s === 6 && a === -1) return 'B';
    if (a > 0) return b + 'is'.repeat(a);
    if (s === 2 || s === 5) return b + 's' + 'es'.repeat(-a - 1);
    return b + 'es'.repeat(-a);
  };
  H.makeKey = (step, alt, mode) => {
    const pc = H.pcOf(step, alt);
    const g = H.germ(step, alt);
    return {
      step, alt, mode, pc,
      sig: FOS[step] + 7 * alt - (mode === 'minor' ? 3 : 0),
      id: mode === 'major' ? g : g.toLowerCase(),
      name: mode === 'major' ? g + '-dur' : g.toLowerCase() + '-moll',
      lt: mod(pc + 11, 12)
    };
  };
  const KL = [
    [0, 0, 'major'], [4, 0, 'major'], [1, 0, 'major'], [5, 0, 'major'], [2, 0, 'major'], [6, 0, 'major'], [3, 1, 'major'], [0, 1, 'major'],
    [3, 0, 'major'], [6, -1, 'major'], [2, -1, 'major'], [5, -1, 'major'], [1, -1, 'major'], [4, -1, 'major'], [0, -1, 'major'],
    [5, 0, 'minor'], [2, 0, 'minor'], [6, 0, 'minor'], [3, 1, 'minor'], [0, 1, 'minor'], [4, 1, 'minor'], [1, 1, 'minor'], [5, 1, 'minor'],
    [1, 0, 'minor'], [4, 0, 'minor'], [0, 0, 'minor'], [3, 0, 'minor'], [6, -1, 'minor'], [2, -1, 'minor'], [5, -1, 'minor']
  ];
  H.KEYS = KL.map(k => H.makeKey(...k));
  H.keyById = id => H.KEYS.find(k => k.id === id);
  const SH = [3, 0, 4, 1, 5, 2, 6], FL = [6, 2, 5, 1, 4, 0, 3];
  H.sigAlt = (sig, step) => (sig > 0 ? (SH.indexOf(step) < sig ? 1 : 0) : sig < 0 ? (FL.indexOf(step) < -sig ? -1 : 0) : 0);

  const SC = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 11], nat: [0, 2, 3, 5, 7, 8, 10] };
  H.deg = (key, d, form) => {
    const step = (key.step + d) % 7;
    const pc = mod(key.pc + SC[form || key.mode][d], 12);
    return { step, alt: normAlt(pc - STEP_PC[step]) };
  };
  // правописание звука по высоте с учётом тональности
  H.spell = (midi, key) => {
    const pc = mod(midi, 12);
    let best = null, bs = 99;
    for (let s = 0; s < 7; s++) {
      const a = normAlt(pc - STEP_PC[s]);
      if (Math.abs(a) > 2) continue;
      const d = mod(s - key.step, 7);
      const ins = a === H.deg(key, d).alt || (key.mode === 'minor' && a === H.deg(key, d, 'nat').alt);
      const sc = ins ? 0 : Math.abs(a) * 2 + ((a > 0) === (key.sig < 0) ? 1 : 0);
      if (sc < bs) { bs = sc; best = { step: s, alt: a }; }
    }
    const oct = Math.floor((midi - STEP_PC[best.step] - best.alt) / 12) - 1;
    return H.note(best.step, best.alt, oct);
  };

  /* ---------- аккорды ---------- */
  H.Q = {
    maj: [[0, 0], [2, 4], [4, 7]], min: [[0, 0], [2, 3], [4, 7]], dim: [[0, 0], [2, 3], [4, 6]],
    dom7: [[0, 0], [2, 4], [4, 7], [6, 10]], min7: [[0, 0], [2, 3], [4, 7], [6, 10]], maj7: [[0, 0], [2, 4], [4, 7], [6, 11]],
    hdim7: [[0, 0], [2, 3], [4, 6], [6, 10]], dim7: [[0, 0], [2, 3], [4, 6], [6, 9]],
    dom9: [[0, 0], [2, 4], [4, 7], [6, 10], [8, 14]], dom9m: [[0, 0], [2, 4], [4, 7], [6, 10], [8, 13]]
  };
  const ROLES = ['1', '3', '5', '7', '9'];
  H.build = (root, q) => H.Q[q].map(([so, semi], i) => {
    const step = (root.step + so) % 7;
    const pc = mod(H.pcOf(root.step, root.alt) + semi, 12);
    return { step, alt: normAlt(pc - STEP_PC[step]), pc, role: ROLES[i] };
  });
  const tendOf = (key, t) => {
    const d = mod(t.step - key.step, 7);
    const a1 = H.deg(key, d).alt;
    const a2 = key.mode === 'minor' ? H.deg(key, d, 'nat').alt : a1;
    if (t.alt === a1 || t.alt === a2) return '';
    return t.alt > Math.max(a1, a2) ? 'up' : t.alt < Math.min(a1, a2) ? 'down' : '';
  };

  const E = (id, deg, q, fn, lab, inv, c, ra) => ({ id, deg, q, fn, lab, inv, c, ra: ra || 0 });
  const A7 = t => ({ 0: t, 1: t, 2: t, 3: t });
  const VOC = {
    major: [
      E('T', 0, 'maj', 'T', 'T', { 0: 1, 1: 6, 2: 8 }, 0), E('S', 3, 'maj', 'S', 'S', { 0: 1, 1: 6, 2: 8 }, 0),
      E('D', 4, 'maj', 'D', 'D', { 0: 1, 1: 6, 2: 8 }, 0), E('K', 0, 'maj', 'K', 'K', { 2: 5 }, -1.5),
      E('II', 1, 'min', 'S', 'II', { 0: 3, 1: 11 }, 1), E('III', 2, 'min', 'III', 'III', { 0: 3 }, 3.5),
      E('VI', 5, 'min', 'T', 'VI', { 0: 3, 1: 13 }, 1), E('VII', 6, 'dim', 'D', 'VII', { 1: 15, 0: 17 }, 1.5),
      E('D7', 4, 'dom7', 'D', 'D', { 0: 9, 1: 10, 2: 10, 3: 10 }, 0.3), E('II7', 1, 'min7', 'S', 'II', A7(14), 1.5),
      E('VII7', 6, 'hdim7', 'D', 'VII', A7(15), 2), E('D9', 4, 'dom9', 'D', 'D', { 0: 16 }, 3),
      E('s', 3, 'min', 'S', 's', { 0: 12, 1: 12 }, 2.5), E('IIh', 1, 'dim', 'S', 'II', { 1: 12 }, 2.5),
      E('II7h', 1, 'hdim7', 'S', 'II', A7(14), 3), E('VII7h', 6, 'dim7', 'D', 'VII', A7(15), 2),
      E('S7', 3, 'maj7', 'S', 'S', { 0: 19, 1: 19 }, 3), E('VI7', 5, 'min7', 'S', 'VI', { 0: 19 }, 3),
      E('DD', 1, 'maj', 'DD', 'DD', { 0: 20, 1: 20 }, 2), E('DD7', 1, 'dom7', 'DD', 'DD', A7(20), 2),
      E('DDVII7', 3, 'dim7', 'DD', 'DDVII', A7(20), 2.5, 1), E('N', 1, 'maj', 'S', 'N', { 1: 23 }, 2, -1)
    ],
    minor: [
      E('t', 0, 'min', 'T', 't', { 0: 1, 1: 6, 2: 8 }, 0), E('s', 3, 'min', 'S', 's', { 0: 1, 1: 6, 2: 8 }, 0),
      E('D', 4, 'maj', 'D', 'D', { 0: 1, 1: 6, 2: 8 }, 0), E('K', 0, 'min', 'K', 'K', { 2: 5 }, -1.5),
      E('II', 1, 'dim', 'S', 'II', { 1: 11 }, 1), E('VI', 5, 'maj', 'T', 'VI', { 0: 3, 1: 13 }, 1),
      E('III', 2, 'maj', 'III', 'III', { 0: 17 }, 3.5), E('VII', 6, 'dim', 'D', 'VII', { 1: 15, 0: 17 }, 1.5),
      E('D7', 4, 'dom7', 'D', 'D', { 0: 9, 1: 10, 2: 10, 3: 10 }, 0.3), E('II7', 1, 'hdim7', 'S', 'II', A7(14), 1.5),
      E('VII7', 6, 'dim7', 'D', 'VII', A7(15), 2), E('D9', 4, 'dom9m', 'D', 'D', { 0: 16 }, 3),
      E('dn', 4, 'min', 'd', 'd', { 1: 18 }, 2.5), E('s7', 3, 'min7', 'S', 's', { 0: 19, 1: 19 }, 3),
      E('VI7', 5, 'maj7', 'S', 'VI', { 0: 19 }, 3),
      E('DD', 1, 'maj', 'DD', 'DD', { 0: 20, 1: 20 }, 2), E('DD7', 1, 'dom7', 'DD', 'DD', A7(20), 2),
      E('DDVII7', 3, 'dim7', 'DD', 'DDVII', A7(20), 2.5, 1), E('N', 1, 'maj', 'S', 'N', { 1: 23 }, 2, -1)
    ]
  };
  const SDT = { major: { 1: 'II', 2: 'III', 3: 'S', 5: 'VI' }, minor: { 2: 'III', 3: 's', 5: 'VI', 6: 'VII' } };
  const T3 = ['', '6', '64'], T4 = ['7', '65', '43', '2'];
  const cache = {};
  H.allCands = (key, topic) => {
    const ck = key.id + '|' + topic;
    if (cache[ck]) return cache[ck];
    const entries = VOC[key.mode].slice();
    if (topic >= 21) {
      for (const [d, nm] of Object.entries(SDT[key.mode])) {
        const t = H.deg(key, +d, key.mode === 'minor' ? 'nat' : 'major');
        const rs = (t.step + 4) % 7;
        const root = { step: rs, alt: normAlt(H.pcOf(t.step, t.alt) + 7 - STEP_PC[rs]) };
        const target = H.pcOf(t.step, t.alt);
        entries.push({ id: 'SD7' + d, root, q: 'dom7', fn: 'SD', lab: 'D', sub: '/' + nm, target, inv: A7(21), c: 3 });
        entries.push({ id: 'SD' + d, root, q: 'maj', fn: 'SD', lab: 'D', sub: '/' + nm, target, inv: { 0: 21, 1: 21 }, c: 2.8 });
      }
    }
    const out = [];
    for (const e of entries) {
      const root = e.root || (() => { const r = H.deg(key, e.deg); return { step: r.step, alt: r.alt + e.ra }; })();
      const tones = H.build(root, e.q).map(t => ({ ...t, tend: tendOf(key, t) }));
      if (e.fn === 'D') tones.forEach(t => { if (t.pc === key.lt) t.tend = 'lt'; });
      if (e.fn === 'SD') tones.forEach(t => { if (t.role === '3' && !t.tend) t.tend = 'up'; });
      for (const [inv, tp] of Object.entries(e.inv)) {
        if (tp > topic) continue;
        const iv = +inv;
        const sym = tones.length === 3 ? T3[iv] : tones.length === 4 ? T4[iv] : '9';
        out.push({
          id: e.id, key, fn: e.fn, chordKey: key.id + ':' + (e.id === 'K' ? 'T' : e.id) + (e.sub || ''),
          label: e.id === 'K' ? 'K64' : e.lab + sym + (e.sub || ''), sym, inv: iv, tones, size: tones.length,
          bassRole: tones[iv].role, bassPc: tones[iv].pc, pcs: tones.map(t => t.pc), rootPc: tones[0].pc,
          c: e.c + (tones.length === 3 ? [0, 0.8, 2][iv] : tones.length === 4 ? [0, 1, 1.2, 1.2][iv] : 0),
          topic: tp, target: e.target, q: e.q
        });
      }
    }
    return (cache[ck] = out);
  };

  H.figSym = f => {
    if (f == null || f === '') return { sym: '', acc: false };
    const acc = /[#b♯♭♮n+]/i.test(f);
    const dg = f.replace(/[^0-9]/g, '');
    const map = { '': '', '5': '', '53': '', '3': '', '8': '', '6': '6', '63': '6', '64': '64', '7': '7', '753': '7', '75': '7', '73': '7', '65': '65', '653': '65', '43': '43', '643': '43', '4': '43', '2': '2', '42': '2', '642': '2', '9': '9' };
    return { sym: dg in map ? map[dg] : null, acc };
  };

  H.candsFor = (key, topic, gi, n, figured) => H.allCands(key, topic).filter(c => {
    if (gi === 0) {
      const t = c.tones.find(t => t.pc === n.pc);
      if (!t) return false;
      if (c.size === 5 && t.role !== '9') return false;
      return true;
    }
    if (c.bassPc !== n.pc) return false;
    if (figured) {
      const f = H.figSym(n.fig);
      if (f.sym !== null && c.sym !== f.sym) return false;
      if (f.acc && !c.tones.some(t => t.alt !== H.sigAlt(key.sig, t.step))) return false;
    }
    return true;
  });

  /* ---------- расположения и удвоения ---------- */
  H.R = [[60, 81], [55, 74], [48, 67], [40, 62]];
  const THIRD_OK = new Set(['II', 'IIh', 'N', 'VII', 's', 'dn', 'III']);
  H.dbl = (c, ns) => {
    const cnt = { 1: 0, 3: 0, 5: 0, 7: 0, 9: 0 };
    for (const n of ns) cnt[n.role]++;
    for (const n of ns) if (n.tend && cnt[n.role] > 1) return Infinity;
    if (!cnt[3]) return Infinity;
    if (c.size === 5) {
      if (cnt[5] || !cnt[1] || !cnt[7] || ns[0].role !== '9') return Infinity;
      if (ns[0].midi - ns[3].midi < 14) return Infinity;
      return 0;
    }
    if (c.size === 4) {
      if (cnt[1] && cnt[5] && cnt[7]) return 0;
      if (c.inv === 0 && !cnt[5] && cnt[1] === 2) return c.id === 'D7' ? 1.5 : 3;
      return Infinity;
    }
    if (c.inv === 2) return cnt[5] === 2 ? 0 : Infinity;
    if (!cnt[1]) return Infinity;
    if (!cnt[5]) return c.inv === 0 && cnt[1] === 3 ? (c.fn === 'T' ? 2 : 6) : Infinity;
    if (c.inv === 0) {
      if (cnt[1] === 2) return 0;
      if (cnt[5] === 2) return 3;
      return c.id === 'VI' || c.id === 'II' ? 1.5 : 6;
    }
    if (cnt[3] === 2) return THIRD_OK.has(c.id) ? 0 : 3;
    if (cnt[1] === 2) return THIRD_OK.has(c.id) ? 1 : 0;
    return 0.5;
  };
  // словесный разбор удвоений для проверки
  H.dblReport = (c, ns) => {
    const cnt = { 1: 0, 3: 0, 5: 0, 7: 0, 9: 0 };
    for (const n of ns) cnt[n.role]++;
    const r = [];
    for (const n of ns) if (n.tend && cnt[n.role] > 1) { r.push(n.tend === 'lt' ? `Удвоен вводный тон (${H.ru(n)})` : `Удвоен альтерированный звук (${H.ru(n)})`); break; }
    if (!cnt[3]) r.push('В аккорде нет терции');
    if (c.size === 4 && !(cnt[1] && cnt[5] && cnt[7]) && !(c.inv === 0 && !cnt[5] && cnt[1] === 2)) r.push('Септаккорд неполный (в обращениях септаккорд должен быть полным)');
    if (c.size === 3 && c.inv === 2 && cnt[5] !== 2) r.push('В квартсекстаккорде удваивается бас');
    if (c.size === 3 && c.inv === 0 && cnt[3] === 2 && c.id !== 'VI' && c.id !== 'II') r.push('Удвоена терция в трезвучии — допустимо лишь в особых случаях');
    return r;
  };

  H.voicings = (c, gi, gn) => {
    const opts = [[], [], [], []];
    for (let v = 0; v < 4; v++) {
      if (v === gi) {
        const t = c.tones.find(t => t.pc === gn.pc);
        if (!t || (v === 3 && t.role !== c.bassRole)) return [];
        opts[v] = [{ step: gn.step, alt: gn.alt, oct: gn.oct, midi: gn.midi, pc: gn.pc, role: t.role, tend: t.tend }];
        continue;
      }
      const [lo, hi] = H.R[v];
      for (const t of c.tones) {
        if (v === 3 && t.role !== c.bassRole) continue;
        for (let o = 1; o <= 6; o++) {
          const m = H.midiOf(t.step, t.alt, o);
          if (m >= lo && m <= hi) opts[v].push({ step: t.step, alt: t.alt, oct: o, midi: m, pc: t.pc, role: t.role, tend: t.tend });
        }
      }
    }
    const out = [];
    for (const b of opts[3]) for (const t of opts[2]) {
      if (t.midi <= b.midi || t.midi - b.midi > 24) continue;
      for (const a of opts[1]) {
        if (a.midi <= t.midi || a.midi - t.midi > 12) continue;
        for (const s of opts[0]) {
          if (s.midi <= a.midi || s.midi - a.midi > 12) continue;
          const ns = [s, a, t, b];
          let k = H.dbl(c, ns);
          if (k === Infinity) continue;
          if (t.midi - b.midi > 19) k += 2;
          out.push({ ns, cost: k });
        }
      }
    }
    return out;
  };

  /* ---------- метр ---------- */
  H.strength = (t, m, pk) => {
    const M = (m.num * 16) / m.den;
    const pos = mod(t - pk, M);
    if (pos === 0) return 3;
    if (m.num === 4 && m.den === 4 && pos === 8) return 2;
    if (m.den === 8 && m.num === 6 && pos === 6) return 2;
    if (m.den === 8 && m.num === 12 && pos % 6 === 0) return 2;
    return pos % (16 / m.den) === 0 ? 1 : 0;
  };

  /* ---------- голосоведение ---------- */
  const SM = [0, 1, 1, 2.2, 2.6, 4, 7, 5, 6, 7, 12, 12, 12];
  const VN = H.VN;
  const isT = c => c.fn === 'T';
  const isD = c => c.fn === 'D';
  const isS = c => c.fn === 'S';
  H.vl = (P, C, ps, cs, x, out) => {
    const HARD = x.relax ? 300 : Infinity;
    let cost = 0;
    const add = (a, code, msg, vs) => { cost += a; if (out && code) out.push({ amt: a, code, msg, vs: vs || [] }); };
    const gi = x.gi == null ? -1 : x.gi;
    const p = [ps[0].midi, ps[1].midi, ps[2].midi, ps[3].midi];
    const c = [cs[0].midi, cs[1].midi, cs[2].midi, cs[3].midi];
    const d = [c[0] - p[0], c[1] - p[1], c[2] - p[2], c[3] - p[3]];
    for (let v = 0; v < 3; v++) {
      if (c[v + 1] > p[v]) add(HARD, 'overlap', `Перекрытие: ${VN[v + 1]} заходит выше прежнего звука голоса «${VN[v]}»`, [v, v + 1]);
      if (c[v] < p[v + 1]) add(HARD, 'overlap', `Перекрытие: ${VN[v]} заходит ниже прежнего звука голоса «${VN[v + 1]}»`, [v, v + 1]);
    }
    if (!out && cost === Infinity) return cost;
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 4; j++) {
      if (!d[i] || !d[j]) continue;
      const a = mod(p[i] - p[j], 12), b = mod(c[i] - c[j], 12);
      const par = Math.sign(d[i]) === Math.sign(d[j]);
      if (a === 7 && b === 7) add(HARD, 'p5', `${par ? 'Параллельные квинты' : 'Квинты противодвижением'}: ${VN[i]} и ${VN[j]}`, [i, j]);
      else if (a === 0 && b === 0) add(HARD, 'p8', `${par ? 'Параллельные октавы' : 'Октавы противодвижением'}: ${VN[i]} и ${VN[j]}`, [i, j]);
    }
    if (!out && cost === Infinity) return cost;
    if (d[0] && d[3] && Math.sign(d[0]) === Math.sign(d[3]) && Math.abs(d[0]) > 2) {
      const b = mod(c[0] - c[3], 12);
      if (b === 7 || b === 0) add(x.relax ? 15 : 25, 'hidden', `Скрытые ${b ? 'квинты' : 'октавы'} в крайних голосах (сопрано идёт скачком)`, [0, 3]);
    }
    for (let v = 0; v < 4; v++) {
      const m = Math.abs(d[v]);
      if (!m || v === gi) continue;
      const ds = Math.abs(H.dia(cs[v]) - H.dia(ps[v]));
      if (m > 12) add(HARD, 'leap', `Скачок больше октавы: ${VN[v]}`, [v]);
      else if (ds === 1 && m === 3) add(HARD, 'aug2', `Ход на увеличенную секунду: ${VN[v]}`, [v]);
      else if (m === 6 && ds === 3) add(v < 3 ? 14 : 6, 'aug4', `Скачок на увеличенную кварту: ${VN[v]}`, [v]);
      else if (m === 10 || m === 11) add(HARD, 'sept', `Скачок на септиму: ${VN[v]}`, [v]);
      else if (v < 3 && m === 6) add(4, null);
      if (v < 3) add(SM[m] * (x.sm || 0), null);
      else add(m <= 2 ? 0.6 : m <= 5 ? 0.3 : m === 7 || m === 12 ? 0.5 : 1.2, null);
      if (v === 0 && m > 4) add(x.sl || 0, null);
    }
    if (d[0] * d[3] < 0) add(-0.6, null);
    if (P && C) {
      const same = P.chordKey === C.chordKey;
      const has = pc => C.pcs.includes(pc);
      if (!same) for (let v = 0; v < 4; v++) {
        const n = ps[v], dv = d[v];
        if (n.role === '7' && P.size >= 4) {
          const ok = dv === -1 || dv === -2 || (dv === 0 && (C.id === 'K' || C.rootPc === P.rootPc));
          if (!ok) add(x.relax ? 20 : 30, 'sev', `Септима (${H.ru(n)}) в голосе «${VN[v]}» должна идти вниз на секунду`, [v]);
        }
        if (n.role === '9' && P.size === 5 && !(dv === -1 || dv === -2)) add(30, 'ninth', `Нона (${H.ru(n)}) должна идти вниз на секунду`, [v]);
        if (n.tend === 'lt' && isT(C) && dv !== 1) {
          if (v === 0 || v === 3) add(30, 'lt', `Вводный тон (${H.ru(n)}) в голосе «${VN[v]}» не разрешён в тонику`, [v]);
          else if (C.id === 'VI') add(15, 'lt', `Вводный тон (${H.ru(n)}) перед VI ступенью должен идти в тонику`, [v]);
          else add(2, null);
        }
        if (n.tend === 'up' && !(dv === 1 || (dv === 0 && has(n.pc)))) add(15, 'alt', `Повышенный звук (${H.ru(n)}) в голосе «${VN[v]}» должен идти вверх на полутон`, [v]);
        if (n.tend === 'down' && !((dv < 0 && dv >= -3) || (dv === 0 && has(n.pc)))) add(15, 'alt', `Пониженный звук (${H.ru(n)}) в голосе «${VN[v]}» должен идти вниз`, [v]);
      }
      if (x.func && !x.kc) {
        if (isD(P) && isS(C)) add(40, 'DS', 'Обратный ход D → S: после доминанты субдоминанта не ставится');
        if (P.id === 'K') {
          if (!(isD(C) && C.inv === 0 && C.id !== 'VII' && C.id !== 'VII7' && C.id !== 'VII7h')) add(HARD, 'K', 'После K64 должна идти доминанта на том же басу');
          else if (x.sp <= x.sc) add(20, 'Kbeat', 'K64 должен стоять на более сильной доле, чем его разрешение');
        }
        if (C.id === 'K' && isD(P)) add(30, 'DK', 'K64 не ставится после доминанты');
        if (P.inv === 2 && P.size === 3 && P.id !== 'K' && Math.abs(d[3]) > 2) add(HARD, '64', 'После проходящего или вспомогательного 64 бас идёт только плавно', [3]);
        if (C.inv === 2 && C.size === 3 && C.id !== 'K' && Math.abs(d[3]) > 2) add(HARD, '64', 'К проходящему или вспомогательному 64 бас подходит только плавно', [3]);
        if (P.fn === 'SD' && !(C.rootPc === P.target && C.inv < 2)) add(40, 'SD', `${P.label} должен разрешаться в аккорд, к которому сделано отклонение`);
        if (P.fn === 'DD' && !(C.id === 'K' || (isD(C) && C.id !== 'VII'))) add(40, 'DD', 'Двойная доминанта разрешается в D или K64');
        if (P.id === 'N' && !(C.id === 'K' || isD(C))) add(40, 'N', 'Неаполитанский секстаккорд идёт в K64 или D');
        if (P.fn === 'S' && P.id.startsWith('II') && C.id === 'S') add(6, null);
        if ((P.id === 'II7' || P.id === 'II7h') && isT(C)) add(20, 'II7T', 'Септаккорд II ступени переходит в D или K64, а не в тонику');
        if (P.id === 'III' && isD(C)) add(2, null);
        if (P.inv === 2 && P.size === 3 && P.id !== 'K' && P.fn === 'T' && isD(C) && d[3] === 0) add(30, 'K', 'Тонический 64 перед доминантой на том же басу — это K64, он должен стоять на сильной доле');
        if (P.id === 'II' && C.id === 'VI') add(3, null);
        if (isD(P) && C.id === 'III') add(10, null);
        if ((P.id === 'III' && C.id === 'VI') || (P.id === 'VI' && C.id === 'III')) add(3, null);
        if (P.id === 'VI' && isT(C) && C.inv === 0) add(3, null);
      }
      if (same) {
        if (p[0] === c[0] && p[1] === c[1] && p[2] === c[2] && p[3] === c[3]) add(3, null);
        if (x.sc > x.sp) add(out ? 8 : 14, 'sync', 'Гармоническая синкопа: аккорд повторяется со слабой доли на сильную');
      } else if (x.hw != null) {
        const common = P.pcs.some(pc => C.pcs.includes(pc));
        if (common) {
          for (let v = 0; v < 3; v++) if (v !== gi && C.pcs.includes(ps[v].pc) && d[v] !== 0) add(x.hw, null);
        } else if (d[3]) {
          for (let v = 0; v < 3; v++) if (v !== gi && d[v] && Math.sign(d[v]) === Math.sign(d[3])) add(x.mw, null);
        }
      }
    }
    return cost;
  };

  /* ---------- ввод нот текстом ---------- */
  const STEPMAP = { c: 0, d: 1, e: 2, f: 3, g: 4, a: 5, b: 6, h: 6, 'до': 0, 'ре': 1, 'ми': 2, 'фа': 3, 'соль': 4, 'ля': 5, 'си': 6 };
  const ACC = { '': 0, '#': 1, '♯': 1, '##': 2, 'x': 2, 'b': -1, '♭': -1, 'bb': -2, '♭♭': -2 };
  const DUR = { 1: 16, 2: 8, 4: 4, 8: 2, 16: 1 };
  const RE = /^(до|ре|ми|фа|соль|ля|си|[a-h])(##|x|#|♯|bb|b|♭♭|♭)?(\d)?(?:\/(16|1|2|4|8)(\.|t)?)?(\*)?(~)?(?::(\S*))?$/i;
  const REST = /^(?:r|п|пауза)(?:\/(16|1|2|4|8)(\.|t)?)?$/i;
  const mul = m => (m === '.' ? 1.5 : m ? 2 / 3 : 1), r12 = x => Math.round(x * 12) / 12;
  H.parse = (text, ref, key0) => {
    const toks = (text || '').replace(/\|/g, ' | ').replace(/\[/g, ' [').replace(/\]/g, '] ').split(/\s+/).filter(Boolean);
    let dur = 4, last = ref, key = key0, t = 0, firstBar = null, tie = null;
    const notes = [], errors = [];
    for (const tk of toks) {
      if (/^\|+$/.test(tk)) { if (firstBar === null) firstBar = t; continue; }
      const km = tk.match(/^\[(.+)\]$/);
      if (km) {
        const raw = km[1].replace(/-?(dur|moll)$/i, '');
        const minor = /moll$/i.test(km[1]);
        const k = H.keyById(minor ? raw.toLowerCase() : raw) || H.keyById(raw);
        if (k) key = k; else errors.push(`Неизвестная тональность ${tk}`);
        continue;
      }
      const rs = tk.match(REST);
      if (rs) { if (rs[1]) dur = r12(DUR[rs[1]] * mul(rs[2])); t = r12(t + dur); tie = null; continue; }
      const m = tk.match(RE);
      if (!m) { errors.push(`Не понял «${tk}»`); continue; }
      const step = STEPMAP[m[1].toLowerCase()];
      const alt = ACC[(m[2] || '').toLowerCase()];
      let oct;
      if (m[3] != null) oct = +m[3];
      else {
        oct = 4;
        for (let o = 1; o <= 7; o++) if (Math.abs(H.midiOf(step, alt, o) - last) < Math.abs(H.midiOf(step, alt, oct) - last)) oct = o;
      }
      if (m[4]) dur = r12(DUR[m[4]] * mul(m[5]));
      const n = H.note(step, alt, oct);
      if (tie && tie.midi === n.midi) { tie.dur = r12(tie.dur + dur); t = r12(t + dur); if (!m[7]) tie = null; last = n.midi; continue; }
      Object.assign(n, { start: t, dur, nct: !!m[6], fig: m[8] || '', key });
      notes.push(n);
      tie = m[7] ? n : null;
      t = r12(t + dur);
      last = n.midi;
    }
    return { notes, errors, total: t, firstBar };
  };

  H.recognize = (key, ns) => {
    const pcs = ns.map(n => n.pc);
    let best = null, bs = 1e9;
    for (const c of H.allCands(key, 24)) {
      if (c.bassPc !== ns[3].pc) continue;
      if (!pcs.every(x => c.pcs.includes(x))) continue;
      const need = c.size === 5 ? ['1', '3', '7', '9'] : c.size === 4 ? ['1', '3', '7'] : ['1', '3'];
      if (!need.every(r => c.tones.some(t => t.role === r && pcs.includes(t.pc)))) continue;
      const sc = c.c + (c.pcs.every(x => pcs.includes(x)) ? 0 : 1);
      if (sc < bs) { bs = sc; best = c; }
    }
    return best;
  };
  H.assignRoles = (c, ns) => ns.map(n => {
    const t = c && c.tones.find(t => t.pc === n.pc);
    return { ...n, role: t ? t.role : '', tend: t ? t.tend : '' };
  });
})();
