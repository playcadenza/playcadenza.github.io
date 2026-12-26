'use strict';
/* Нотная запись: большой нотный стан (или один стан), SVG. */
(function () {
  const H = window.H;
  const SP = 9;
  // контуры знаков из Noto Music (OFL): начало координат лежит на своей линейке, поэтому знаки стоят одинаково на любом телефоне
  const GL = {
    'treble': 'M9.5 -19.84Q9 -21.74 8.68 -23.62Q8.35 -25.49 8.35 -27.43Q8.35 -29.12 8.59 -30.62Q8.82 -32.11 9.25 -33.37Q9.72 -34.81 10.48 -36.09Q11.23 -37.37 12.08 -38.2Q12.92 -39.02 13.57 -39.02Q14.44 -39.02 15.95 -35.96Q16.7 -34.42 17.06 -32.62Q17.42 -30.82 17.42 -28.76Q17.42 -26.21 16.74 -23.67Q16.06 -21.13 14.74 -18.9Q13.43 -16.67 11.59 -14.98L12.85 -8.93Q13.39 -9 13.75 -9.04Q14.11 -9.07 14.29 -9.07Q16.49 -9.07 18.22 -7.83Q19.94 -6.59 20.97 -4.57Q22 -2.56 22 -0.14Q22 2.63 20.57 4.84Q19.15 7.06 16.31 8.1Q16.49 8.71 17.35 13.21Q17.57 14.29 17.68 14.92Q17.78 15.55 17.82 16.02Q17.86 16.49 17.86 17.1Q17.86 18.9 16.97 20.32Q16.09 21.74 14.6 22.54Q13.1 23.33 11.27 23.33Q9.4 23.33 7.96 22.63Q6.52 21.92 5.69 20.68Q4.86 19.44 4.86 17.82Q4.86 16.09 5.81 14.94Q6.77 13.79 8.53 13.79Q10.04 13.79 11 14.89Q11.95 15.98 11.95 17.5Q11.95 18.79 11.05 19.76Q10.15 20.74 8.71 20.74H8.35Q9.29 22.14 11.3 22.14Q13.79 22.14 15.19 20.52Q16.6 18.9 16.6 16.38Q16.6 15.77 16.45 14.74Q16.31 13.72 15.95 12.28Q15.59 10.84 15.39 9.9Q15.19 8.96 15.12 8.57Q13.9 8.93 12.24 8.93Q9.14 8.93 6.19 7.13Q3.31 5.33 1.66 2.38Q0 -0.58 0 -4Q0 -7.24 1.48 -10.08Q2.95 -12.92 5.13 -15.3Q7.31 -17.68 9.5 -19.84ZM10.48 -20.74Q11.3 -21.17 12.24 -22.34Q13.18 -23.51 14.04 -25.02Q14.9 -26.53 15.44 -28.06Q15.98 -29.59 15.98 -30.82Q15.98 -32.11 15.59 -32.87Q15.19 -33.62 14.22 -33.62Q13.36 -33.62 12.55 -32.83Q11.74 -32.04 11.11 -30.73Q10.48 -29.41 10.12 -27.79Q9.76 -26.17 9.76 -24.48Q9.76 -23.33 9.99 -22.39Q10.22 -21.46 10.48 -20.74ZM16.02 7.02Q19.55 5.51 19.55 0.83Q19.55 -0.72 18.76 -2Q17.96 -3.28 16.63 -4.03Q15.3 -4.79 13.64 -4.79ZM12.53 -4.64Q11.56 -4.43 10.69 -3.73Q9.83 -3.02 9.31 -2.03Q8.78 -1.04 8.78 0.07Q8.78 0.97 9.25 1.93Q9.72 2.88 10.4 3.46Q10.87 3.89 11.34 4.1Q11.88 4.36 11.88 4.57Q11.88 4.68 11.52 4.79Q10.15 4.46 9.05 3.56Q7.96 2.66 7.33 1.39Q6.7 0.11 6.7 -1.33Q6.7 -2.88 7.33 -4.32Q7.96 -5.76 9.09 -6.91Q10.22 -8.06 11.66 -8.64L10.62 -14.08Q6.44 -10.69 4.48 -7.43Q2.52 -4.18 2.52 -0.97Q2.52 1.37 3.74 3.38Q4.97 5.4 7.09 6.64Q9.22 7.88 11.88 7.88Q12.6 7.88 13.34 7.74Q14.08 7.6 14.9 7.38Z',
    'bass': 'M0 18.76Q5.98 14.87 8.57 12.35Q10.3 10.66 11.63 8.48Q12.96 6.3 13.73 3.89Q14.51 1.48 14.51 -0.9Q14.51 -3.02 13.86 -4.66Q13.21 -6.3 11.99 -7.24Q10.76 -8.17 9.07 -8.17Q8.42 -8.17 7.72 -8.03Q7.02 -7.88 6.26 -7.6Q4.72 -7.02 3.89 -6.1Q3.06 -5.18 3.06 -4.36Q3.06 -4.03 3.35 -3.89Q3.64 -3.74 3.89 -3.74Q4.25 -3.74 4.79 -3.89Q5.04 -3.96 5.27 -4Q5.51 -4.03 5.76 -4.03Q7.13 -4.03 7.99 -3.22Q8.86 -2.41 8.86 -1.08Q8.86 0.22 7.78 1.15Q6.7 2.09 5.22 2.09Q3.46 2.09 2.2 0.97Q0.94 -0.14 0.94 -1.91Q0.94 -4.03 2.12 -5.69Q3.31 -7.34 5.35 -8.28Q7.38 -9.22 9.86 -9.22Q12.6 -9.22 14.76 -8.03Q16.92 -6.84 18.2 -4.77Q19.48 -2.7 19.48 -0.07Q19.48 3.35 17.57 6.48Q16.6 8.1 15.35 9.54Q14.11 10.98 12.2 12.47Q10.3 13.97 7.42 15.7Q4.54 17.42 0.25 19.55ZM22.93 -5.94Q23.76 -5.94 24.34 -5.36Q24.91 -4.79 24.91 -3.96Q24.91 -3.13 24.34 -2.57Q23.76 -2.02 22.93 -2.02Q22.1 -2.02 21.53 -2.57Q20.95 -3.13 20.95 -3.96Q20.95 -4.79 21.53 -5.36Q22.1 -5.94 22.93 -5.94ZM22.93 1.98Q23.76 1.98 24.34 2.56Q24.91 3.13 24.91 3.96Q24.91 4.79 24.34 5.35Q23.76 5.9 22.93 5.9Q22.1 5.9 21.53 5.35Q20.95 4.79 20.95 3.96Q20.95 3.13 21.53 2.56Q22.1 1.98 22.93 1.98Z',
    'a1': 'M-2.41 3.12V-2.13L-4.13 -1.69V-5.36L-2.41 -5.84V-13.04H-1.27V-6.13L1.19 -6.72V-13.88H2.33V-7.01L4.13 -7.42V-3.78L2.33 -3.27V1.98L4.13 1.54V5.32L2.33 5.77V12.67H1.19V6.06L-1.27 6.72V13.88H-2.41V6.98L-4.13 7.42V3.64ZM1.19 2.24V-3.05L-1.27 -2.42V2.83Z',
    'a-1': 'M-3.65 -18.25H-2.52V-3.93Q-1.16 -5.29 0.57 -5.29Q1.74 -5.29 2.7 -4.5Q3.65 -3.71 3.65 -2.2Q3.65 -1.03 2.96 -0.04Q2.26 0.95 1.08 1.95L-1.45 4.11Q-2.15 4.7 -2.7 5.27Q-3.25 5.84 -3.65 6.35ZM-2.52 3.89Q-1.56 2.86 -0.9 2Q-0.24 1.14 0.13 0.48Q0.53 -0.22 0.73 -0.81Q0.94 -1.4 0.94 -1.91Q0.94 -2.94 0.46 -3.4Q-0.02 -3.86 -0.57 -3.86Q-1.16 -3.86 -1.73 -3.43Q-2.29 -3.01 -2.52 -2.28Z',
    'a0': 'M3.23 -6.76V12.96H2.09V5.18L-3.23 6.54V-13H-2.02V-5.4ZM2.17 1.76V-2.94L-2.09 -1.87V2.79Z',
    'a2': 'M1.58 4.72V3.1Q1.58 2.41 1.13 2.02Q0.68 1.62 0.04 1.62Q-0.65 1.62 -1.12 2.02Q-1.58 2.41 -1.58 3.02V4.72H-4.68V1.62H-2.7Q-2.2 1.62 -1.89 1.12Q-1.58 0.61 -1.58 0Q-1.58 -0.58 -1.93 -1.1Q-2.27 -1.62 -2.48 -1.62H-4.68V-4.72H-1.58V-2.81Q-1.58 -2.3 -1.12 -1.96Q-0.65 -1.62 0.04 -1.62Q0.58 -1.62 1.08 -1.94Q1.58 -2.27 1.58 -2.74V-4.72H4.68V-1.62H2.84Q2.38 -1.62 1.98 -1.06Q1.58 -0.5 1.58 0Q1.58 0.61 1.93 1.12Q2.27 1.62 2.84 1.62H4.68V4.72Z',
    'a-2': 'M-0.56 0.4Q-0.85 0.83 -1.48 1.44Q-2.11 2.05 -3.11 2.84Q-5.09 4.39 -6.61 6.23V-17.89H-5.56V-3.85Q-3.91 -5.18 -2.54 -5.18Q-1.39 -5.18 -0.56 -4.46V-17.89H0.56V-3.85Q1.89 -5.18 3.58 -5.18Q4.73 -5.18 5.67 -4.41Q6.61 -3.64 6.61 -2.16Q6.61 -1.01 5.92 -0.04Q5.24 0.94 4.09 1.91L1.6 4.03Q0.2 5.26 -0.56 6.23ZM0.56 3.82Q2 2.3 2.97 0.81Q3.94 -0.68 3.94 -1.87Q3.94 -2.88 3.47 -3.33Q3.01 -3.78 2.47 -3.78Q1.89 -3.78 1.33 -3.37Q0.77 -2.95 0.56 -2.23ZM-5.56 3.82 -4.09 2.12Q-3.04 0.94 -2.61 0.04Q-2.18 -0.86 -2.18 -1.87Q-2.18 -3.71 -3.65 -3.71Q-4.23 -3.71 -4.79 -3.29Q-5.35 -2.88 -5.56 -2.23Z',
    'r4': 'M-1.15 -13.61 4.61 -6.59Q2.81 -4.46 1.84 -2.92Q0.86 -1.37 0.86 0.22Q0.86 1.55 1.73 3.01Q2.59 4.46 4.46 6.7L3.89 7.49Q2.3 6.48 0.94 6.48Q-0.07 6.48 -0.58 7.15Q-1.08 7.81 -1.08 8.75Q-1.08 9.9 -0.59 10.93Q-0.11 11.95 0.72 12.89L0.25 13.57Q-2.23 11.77 -3.42 10.3Q-4.61 8.82 -4.61 7.09Q-4.61 5.54 -3.64 4.82Q-2.66 4.1 -1.3 4.1Q-0.22 4.1 1.51 4.93V4.86L-4.03 -2.52Q-0.4 -5.72 -0.4 -8.5Q-0.4 -10.69 -2.7 -13.61Z',
    'r2': 'M-0.94 8.32 2.52 -3.92Q1.76 -3.24 0.81 -2.95Q-0.14 -2.66 -1.08 -2.66Q-2.63 -2.66 -3.67 -3.49Q-4.72 -4.32 -4.72 -5.87Q-4.72 -6.88 -4 -7.58Q-3.28 -8.28 -2.16 -8.28Q-1.12 -8.28 -0.45 -7.61Q0.22 -6.95 0.22 -5.83Q0.22 -5.04 -0.14 -4.43Q-0.14 -4.21 0.29 -4.21Q2.27 -4.21 4.07 -7.31H4.72L0.36 8.32Z',
    'r1': 'M-2.16 12.71 1.3 0.47Q0.54 1.15 -0.41 1.44Q-1.37 1.73 -2.3 1.73Q-3.85 1.73 -4.9 0.9Q-5.94 0.07 -5.94 -1.48Q-5.94 -2.48 -5.24 -3.19Q-4.54 -3.89 -3.38 -3.89Q-2.34 -3.89 -1.67 -3.22Q-1.01 -2.56 -1.01 -1.44Q-1.01 -0.65 -1.37 -0.04Q-1.37 0.18 -0.94 0.18Q0.54 0.18 1.87 -1.48L3.74 -8.32Q2.99 -7.63 2.03 -7.34Q1.08 -7.06 0.14 -7.06Q-1.4 -7.06 -2.45 -7.88Q-3.49 -8.71 -3.49 -10.26Q-3.49 -11.27 -2.77 -11.97Q-2.05 -12.67 -0.94 -12.67Q0.14 -12.67 0.79 -11.99Q1.44 -11.3 1.44 -10.22Q1.44 -9.86 1.33 -9.49Q1.22 -9.11 1.08 -8.82Q1.08 -8.6 1.51 -8.6Q3.49 -8.6 5.29 -11.7H5.94L-0.86 12.71Z'
  };
  const glyph = (k, x, y, c) => `<path d="${GL[k]}" transform="translate(${x} ${y})" class="gl ${c || ''}"/>`;
  const TOP = { treble: 38, bass: 26 };
  const SIGPOS = {
    treble: { s: [[3, 5], [0, 5], [4, 5], [1, 5], [5, 4], [2, 5], [6, 4]], f: [[6, 4], [2, 5], [5, 4], [1, 5], [4, 4], [0, 5], [3, 4]] },
    bass: { s: [[3, 3], [0, 3], [4, 3], [1, 3], [5, 2], [2, 3], [6, 2]], f: [[6, 2], [2, 3], [5, 2], [1, 3], [4, 2], [0, 3], [3, 2]] }
  };
  const REP = [16, 12, 8, 6, 4, 3, 2, 1];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  H.esc = esc;

  const isT = d => Math.abs(d * 3 - Math.round(d * 3)) < 0.01 && Math.abs(d - Math.round(d)) > 0.1; // триольная доля
  const r12 = x => Math.round(x * 12) / 12;
  function pieces(start, dur, bars) {
    const cuts = [start];
    for (const b of bars) if (b > start + 1e-6 && b < start + dur - 1e-6) cuts.push(b);
    cuts.push(start + dur);
    const out = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      let s = cuts[i], rem = cuts[i + 1] - cuts[i];
      while (rem > 1e-3) {
        let d;
        if (isT(s)) d = Math.min(rem, Math.ceil(s / 4 - 1e-6) * 4 - s);
        else if (isT(rem)) d = rem < 4 ? rem : REP.find(r => r <= Math.floor(rem / 4) * 4) || rem;
        else d = REP.find(r => r <= rem + 1e-6) || rem;
        out.push({ start: r12(s), dur: r12(d) });
        s += d; rem -= d;
      }
    }
    return out;
  }
  H.pieces = pieces;
  /* голос текстом: лиги ~, триоли t, паузы r, тактовые черты */
  const DT = { 16: '/1', 12: '/2.', 8: '/2', 6: '/4.', 4: '/4', 3: '/8.', 2: '/8', 1: '/16' };
  const dTok = d => (isT(d) ? '/' + Math.round(16 / (d * 1.5)) + 't' : DT[d] || '/4');
  H.voiceText = (notes, total, meter, pickup) => {
    const bars = H.barsOf(meter, pickup, total), out = [];
    let at = 0;
    const put = (s, d, f) => pieces(s, d, bars).forEach((p, i, a) => { if (bars.some(b => Math.abs(b - p.start) < 0.01)) out.push('|'); out.push(f(dTok(p.dur), i < a.length - 1)); });
    for (const n of notes) {
      if (n.start - at > 0.01) put(at, n.start - at, d => 'r' + d);
      put(n.start, n.dur, (d, tie) => H.tok(n) + d + (n.nct ? '*' : '') + (tie ? '~' : ''));
      at = n.start + n.dur;
    }
    if (total - at > 0.01) put(at, total - at, d => 'r' + d);
    return out.join(' ');
  };
  H.barsOf = (meter, pickup, total) => { const M = (meter.num * 16) / meter.den, r = []; for (let b = pickup > 0 ? pickup : M; b < total - 1e-6; b += M) r.push(b); return r; };

  function label(x, y, t) {
    const m = String(t).match(/^(K|DDVII|DD|VII|VI|III|II|T|S|D|t|s|N|d)(\d*)(\/.*)?$/);
    if (!m) return `<text x="${x}" y="${y}" class="fl" text-anchor="middle">${esc(t)}</text>`;
    const [, base, fig, sub] = m;
    const bw = [...base].reduce((w, ch) => w + (ch === 'I' ? 5.5 : ch === 'V' ? 11 : /[a-z]/.test(ch) ? 9 : 11.5), 0);
    const total = bw + (fig ? 8 : 0) + (sub ? sub.length * 8 : 0);
    const x0 = x - total / 2;
    let s = `<text x="${x0}" y="${y}" class="fl">${base}</text>`;
    const fx = x0 + bw + 1;
    if (fig.length === 2) s += `<text x="${fx}" y="${y - 7}" class="ff">${fig[0]}</text><text x="${fx}" y="${y + 4}" class="ff">${fig[1]}</text>`;
    else if (fig) s += `<text x="${fx}" y="${y + 3}" class="ff">${fig}</text>`;
    if (sub) s += `<text x="${fx + (fig ? 8 : 0)}" y="${y}" class="fl fsub">${esc(sub)}</text>`;
    return s;
  }

  /* sc: {key, meter, pickup, total, staves:[{clef}], voices:[{notes,staff,stem}], labels:[{t,text}], keyName, keyMarks, marks:[{t,text}], figs:[{t,text}]} */
  H.drawScore = (el, sc) => {
    const cs = getComputedStyle(el);
    let W = Math.max(300, (el.clientWidth || 700) - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0) - 2);
    const M = (sc.meter.num * 16) / sc.meter.den, pk = sc.pickup || 0, total = Math.max(sc.total, 1);
    const bars = [];
    for (let b = pk > 0 ? pk : M; b < total - 1e-6; b += M) bars.push(b);
    const edges = [0, ...bars, total];
    const staves = sc.staves;
    const labels = sc.labels || [], figs = sc.figs || [], marks = sc.marks || [];
    const chunks = [], rests = [];
    sc.voices.forEach((v, vi) => {
      const list = [];
      v.notes.forEach((n, ni) => {
        const ps = pieces(n.start, n.dur, bars);
        ps.forEach((p, k) => list.push({ ...n, dim: v.dim, at0: n.start, start: p.start, dur: p.dur, vi, ni, staff: v.staff, stem: v.stem, tie: k < ps.length - 1, cont: k > 0 }));
      });
      list.forEach((c, i) => (c.next = list[i + 1]));
      let at = 0;
      const gap = (f, to) => { if (to - f > 0.01) pieces(f, to - f, bars).forEach(p => rests.push({ rest: true, vi, dim: v.dim, sel: v.selRest != null && p.start >= v.selRest - 0.01 && v.selRest >= f - 0.01 && p.start < v.selRest + 0.01, start: p.start, dur: p.dur, staff: v.staff, stem: v.stem })); };
      v.notes.forEach(n => { gap(at, n.start); at = Math.max(at, n.start + n.dur); });
      if (sc.edit) gap(at, v.end); else if (v.notes.length) gap(at, total);
      chunks.push(...list);
    });
    const curT = sc.edit && sc.cursor != null ? sc.cursor : null, atEnd = curT != null && curT >= sc.total - 0.01;
    const evT = [...labels, ...figs, ...marks].map(l => l.t).concat(curT != null && !atEnd ? [curT] : []);
    const meas = [];
    for (let i = 0; i < edges.length - 1; i++) {
      const a = edges[i], b = edges[i + 1];
      const ch = chunks.filter(c => c.start >= a - 1e-9 && c.start < b - 1e-9);
      const rs = rests.filter(c => c.start >= a - 1e-9 && c.start < b - 1e-9);
      const ons = [...new Set(ch.map(c => c.start).concat(rs.map(c => c.start), evT.filter(t => t >= a && t < b)))].sort((x, y) => x - y);
      meas.push({ a, b, ch, rs, ons });
    }
    for (const m of meas) for (let s = 0; s < staves.length; s++) {
      const st = {};
      for (const t of m.ons) for (const c of m.ch) {
        if (c.start !== t || c.staff !== s) continue;
        const k = c.step + '_' + c.oct;
        const cur = k in st ? st[k] : H.sigAlt(sc.key.sig, c.step);
        c.acc = c.alt !== cur && !c.cont ? c.alt : null;
        st[k] = c.alt;
      }
    }
    for (const m of meas) {
      m.xs = [];
      let w = 14;
      m.ons.forEach((t, j) => {
        const nx = j + 1 < m.ons.length ? m.ons[j + 1] : m.b;
        if (m.ch.some(c => c.start === t && c.acc != null)) w += 13;
        m.xs.push(w);
        w += 16 + 12 * Math.sqrt(Math.max(nx - t, 0.5));
      });
      m.w = Math.max(w, 30);
    }
    const sigW = Math.abs(sc.key.sig) * 10;
    const H0 = 44 + sigW + 26, H1 = 44 + sigW + 6;
    const sys = [];
    let cur = [], used = 0, hw = H0;
    for (const m of meas) {
      if (!sc.edit && !sc.one && cur.length && used + m.w > W - hw - 10) { sys.push({ ms: cur, hdr: hw, used }); cur = []; used = 0; hw = H1; }
      cur.push(m); used += m.w;
    }
    if (cur.length) sys.push({ ms: cur, hdr: hw, used, last: true });

    const TAIL = sc.edit ? 56 : 0;
    if (sc.one) W = Math.max(W, sys[0].hdr + sys[0].used + 12);
    if (sc.edit) W = Math.max(W, sys[0].hdr + (sc.total > 0 ? sys[0].used : 0) + TAIL + 10);
    const grand = staves.length === 2;
    const top0 = marks.length ? 52 : 40;
    const gap = grand ? 8 * SP : 0;
    // низкие ноты со штилем вниз отодвигают подписи
    const lowP = Math.max(0, ...chunks.filter(c => c.staff === staves.length - 1).map(c => TOP[staves[c.staff].clef] - H.dia(c) - 6 + (c.stem === 'down' ? 1 : -5)));
    const push = labels.length || figs.length ? Math.min(40, lowP * SP / 2) : Math.max(0, lowP * SP / 2 - 12);
    const below = (labels.length && (sc.keyMarks || []).length ? 74 : labels.length || figs.length ? 64 : (sc.keyMarks || []).length ? 54 : 36) + push;
    const sysH = top0 + 4 * SP + (grand ? gap + 4 * SP : 0) + below;
    let svg = '';
    const ties = [];
    sys.forEach((S, si) => {
      const y = si * sysH;
      const avail = W - S.hdr - 10;
      const k = sc.edit ? 1 : S.last ? Math.min(avail / S.used, sys.length === 1 ? 2.4 : 1.3) : avail / S.used;
      const stY = staves.map((_, i) => y + top0 + i * (4 * SP + gap));
      const lastY = stY[stY.length - 1] + 4 * SP;
      const x0 = 4, x1 = sc.edit ? W - 6 : S.hdr + S.used * k;
      S.x1 = x1;
      staves.forEach((st, i) => {
        for (let l = 0; l < 5; l++) svg += `<line x1="${x0}" x2="${x1}" y1="${stY[i] + l * SP}" y2="${stY[i] + l * SP}" class="sl"/>`;
        const cy = st.clef === 'treble' ? stY[i] + 3 * SP : stY[i] + SP;
        svg += glyph(st.clef, x0 + 8, cy, 'clef');
        const sp = SIGPOS[st.clef][sc.key.sig > 0 ? 's' : 'f'];
        for (let j = 0; j < Math.abs(sc.key.sig); j++) {
          const [stp, oc] = sp[j];
          const yy = stY[i] + (TOP[st.clef] - (oc * 7 + stp)) * SP / 2;
          svg += glyph(sc.key.sig > 0 ? 'a1' : 'a-1', x0 + 45 + j * 10, yy, 'acc');
        }
        if (si === 0 && sc.bare !== true) {
          const tx = x0 + 44 + sigW + 6;
          svg += `<text x="${tx}" y="${stY[i] + 2 * SP - 1}" class="tsig">${sc.meter.num}</text><text x="${tx}" y="${stY[i] + 4 * SP - 1}" class="tsig">${sc.meter.den}</text>`;
        }
      });
      svg += `<line x1="${x0}" x2="${x0}" y1="${stY[0]}" y2="${lastY}" class="bl"/>`;
      if (grand) svg += `<path d="M${x0 - 1} ${stY[0]} q-6 ${(lastY - stY[0]) / 4} 0 ${(lastY - stY[0]) / 2} q-6 ${(lastY - stY[0]) / 4} 0 ${(lastY - stY[0]) / 2}" class="brace"/>`;
      const yL = lastY + (sc.edit ? (figs.length ? 34 : 14) : 44) + push;
      if (si === 0 && sc.keyName && labels.length) svg += `<text x="${S.hdr - 8}" y="${yL}" class="kn" text-anchor="end">${esc(sc.keyName)}:</text>`;
      const cursor = cx => `<line x1="${cx}" x2="${cx}" y1="${stY[0] - 12}" y2="${lastY + 12}" class="cursor"/>`;
      let x = S.hdr;
      for (const m of S.ms) {
        m.ons.forEach((t, j) => {
          const cx = x + m.xs[j] * k;
          svg += `<rect class="col" data-t="${t}" x="${cx - 13}" y="${stY[0] - 14}" width="26" height="${lastY - stY[0] + 28}" rx="5"/>`;
          for (const l of labels) if (l.t === t) svg += label(cx, yL, l.text);
          for (const f of figs) if (f.t === t) svg += drawFig(f.text, cx, lastY + 24 + push);
          for (const km of sc.keyMarks || []) if (km.t === t) svg += `<text x="${cx - 12}" y="${yL + 20}" class="kn">${esc(km.text)}</text>`;
          for (const mk of marks) if (mk.t === t) svg += `<g class="mark"><circle cx="${cx}" cy="${stY[0] - 26}" r="10"/><text x="${cx}" y="${stY[0] - 22}" text-anchor="middle">${esc(mk.text)}</text></g>`;
          if (t === curT && !atEnd) svg += cursor(cx - 15);
          const here = m.ch.filter(c => c.start === t);
          for (const c of here) {
            const st = staves[c.staff];
            const p = TOP[st.clef] - H.dia(c);
            let cxn = cx;
            if (c.stem === 'down') {
              const up = here.find(o => o.staff === c.staff && o.stem === 'up' && Math.abs(H.dia(o) - H.dia(c)) === 1);
              if (up) cxn += 11;
            }
            const yy = stY[c.staff] + p * SP / 2;
            c.x = cxn; c.y = yy; c.sys = si;
            c.p = p; c.sy = stY[c.staff];
          }
          for (const r of m.rs) if (r.start === t) { const g = drawRest(r, cx, stY[r.staff]); svg += sc.edit ? `<g class="nt${r.sel ? ' sel' : ''}${r.dim ? ' dim' : ''}" data-v="${r.vi}" data-at="${r.start}"><rect x="${cx - 13}" y="${stY[r.staff] - 4}" width="26" height="${4 * SP + 8}" rx="6" class="hit"/>${g}</g>` : g; }
        });
        x += m.w * k;
        const end = m === meas[meas.length - 1];
        if (sc.edit) {
          const full = Math.abs(((sc.total - pk) / M) % 1) < 0.001 || sc.total === pk;
          if (sc.total > 0 && (!end || full)) svg += `<line x1="${x}" x2="${x}" y1="${stY[0]}" y2="${lastY}" class="bl"/>`;
          if (end && (atEnd || !sc.total) && curT != null) svg += cursor(sc.total > 0 ? x + 16 : S.hdr + 10);
        } else if (end && sc.bare === true) svg += '';
        else if (end) svg += `<line x1="${x - 5}" x2="${x - 5}" y1="${stY[0]}" y2="${lastY}" class="bl"/><line x1="${x - 1}" x2="${x - 1}" y1="${stY[0]}" y2="${lastY}" class="bl thick"/>`;
        else svg += `<line x1="${x}" x2="${x}" y1="${stY[0]}" y2="${lastY}" class="bl"/>`;
      }
    });
    svg += drawChunks(chunks, sc);
    for (const c of chunks) {
      if (!c.tie || c.x == null) continue;
      const n = c.next;
      const dir = c.up ? 1 : -1;
      const x2 = n && n.sys === c.sys ? n.x - 6 : sys[c.sys].x1 - 4;
      ties.push(`<path d="M${c.x + 6} ${c.y + dir * 6} Q${(c.x + x2) / 2} ${c.y + dir * 14} ${x2} ${c.y + dir * 6}" class="tie"/>`);
      if (n && n.sys !== c.sys && n.x != null) ties.push(`<path d="M${n.x - 22} ${n.y + dir * 6} Q${n.x - 14} ${n.y + dir * 12} ${n.x - 6} ${n.y + dir * 6}" class="tie"/>`);
    }
    const h = sys.length * sysH;
    el.innerHTML = `<svg class="score" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" role="img" aria-label="Нотная запись">${svg}${ties.join('')}</svg>`;
  };

  // цифровка столбиком, как в учебнике
  function drawFig(f, x, y) {
    const rows = String(f).match(/[b#♭♯]?\d|[b#♭♯]/g) || [];
    return rows.map((r, i) => `<text x="${x}" y="${y + i * 13}" class="fig" text-anchor="middle">${r.replace('b', '♭').replace('#', '♯')}</text>`).join('');
  }

  function drawRest(r, x, sy) {
    const vd = isT(r.dur) ? r.dur * 1.5 : r.dur;
    const base = [16, 8, 4, 2, 1].find(d => d <= vd + 0.01) || 1;
    const y = sy + 2 * SP + (r.stem === 'up' ? -SP * 1.5 : r.stem === 'down' ? SP * 1.5 : 0);
    let s;
    if (base === 16) s = `<rect x="${x - 6}" y="${y - SP}" width="12" height="4.5" class="hf"/>`;
    else if (base === 8) s = `<rect x="${x - 6}" y="${y - 4.5}" width="12" height="4.5" class="hf"/>`;
    else s = glyph('r' + base, x, y, 'rest');
    if (vd > base * 1.4) s += `<circle cx="${x + 10}" cy="${y - SP / 2}" r="1.7" class="hf"/>`;
    return s;
  }

  /* ноты: головки, штили, вязки, хвосты, триоли */
  function drawChunks(chunks, sc) {
    const beat = sc.meter.den === 8 && sc.meter.num % 3 === 0 ? 6 : sc.meter.den === 8 ? sc.meter.num * 2 : 4;
    const pk = sc.pickup || 0, bar = (sc.meter.num * 16) / sc.meter.den;
    const phase = pk ? bar - pk : 0;
    const groups = [];
    let g = null;
    for (const c of chunks) {
      if (c.x == null) continue;
      c.tri = isT(c.dur) || isT(c.start);
      c.vd = c.tri ? r12(c.dur * 1.5) : c.dur;
      const bt = Math.floor((c.start + phase) / beat + 1e-6);
      const l = g && g[g.length - 1];
      const can = c.vd < 4;
      if (l && l.vi === c.vi && l.sys === c.sys && l.bt === bt && Math.abs(l.start + l.dur - c.start) < 0.01 && ((can && l.vd < 4) || (c.tri && l.tri))) { c.bt = bt; g.push(c); }
      else { c.bt = bt; g = [c]; groups.push(g); }
    }
    let out = '';
    for (const q of groups) {
      const st = q[0].stem;
      const up = st === 'up' || (st === 'auto' && q.reduce((a, c) => a + c.p, 0) / q.length > 4);
      q.forEach(c => { c.up = up; c.sx = up ? c.x + 5.2 : c.x - 5.2; c.ey = up ? c.y - 31 : c.y + 31; });
      const beam = q.length > 1 && q.every(c => c.vd < 4);
      const a = q[0], z = q[q.length - 1];
      if (beam) {
        const k = Math.max(-0.22, Math.min(0.22, (z.ey - a.ey) / (z.sx - a.sx)));
        let sh = 0;
        q.forEach(c => { const y = a.ey + k * (c.sx - a.sx); sh = up ? Math.min(sh, c.y - 25 - y) : Math.max(sh, c.y + 25 - y); });
        q.forEach(c => (c.ey = a.ey + (c === a ? 0 : 0) + k * (c.sx - a.sx)));
        const y0 = a.ey; q.forEach(c => (c.ey = y0 + k * (c.sx - a.sx) + sh));
        const bar1 = (x1, x2, o) => { const f = x => y0 + sh + k * (x - a.sx) + (up ? o : -o); const th = up ? 4 : -4; return `<path d="M${x1} ${f(x1)} L${x2} ${f(x2)} L${x2} ${f(x2) + th} L${x1} ${f(x1) + th} Z" class="hf"/>`; };
        out += bar1(a.sx - 0.6, z.sx + 0.6, 0);
        q.forEach((c, i) => {
          if (c.vd >= 2) return;
          const n = q[i + 1], p = q[i - 1];
          if (n && n.vd < 2) out += bar1(c.sx, n.sx, 7);
          else if (!(p && p.vd < 2)) out += p ? bar1(c.sx - 8, c.sx, 7) : bar1(c.sx, c.sx + 8, 7);
        });
      }
      if (q.some(c => c.tri)) {
        const x = (a.x + z.x) / 2, y = up ? Math.min(...q.map(c => c.ey)) - 5 : Math.max(...q.map(c => c.ey)) + 14;
        out += `<text x="${x}" y="${y}" class="tri" text-anchor="middle">3</text>`;
      }
      q.forEach(c => { out += drawNote(c, !beam, sc.pick); });
    }
    return out;
  }

  function drawNote(c, flags, pick) {
    const { x, y, p, sy, up } = c;
    let s = '';
    if (p < -1) for (let q = -2; q >= p; q -= 2) s += `<line x1="${x - 9}" x2="${x + 9}" y1="${sy + q * SP / 2}" y2="${sy + q * SP / 2}" class="sl"/>`;
    if (p > 9) for (let q = 10; q <= p; q += 2) s += `<line x1="${x - 9}" x2="${x + 9}" y1="${sy + q * SP / 2}" y2="${sy + q * SP / 2}" class="sl"/>`;
    if (c.acc != null) s += glyph('a' + c.acc, x - 14, y, 'acc');
    const d = c.vd, hollow = d >= 8, whole = d >= 16;
    if (whole) s += `<ellipse cx="${x}" cy="${y}" rx="6.4" ry="4.3" class="hh"/>`;
    else s += `<ellipse cx="${x}" cy="${y}" rx="5.6" ry="4" transform="rotate(-20 ${x} ${y})" class="${hollow ? 'hh' : 'hf'}"/>`;
    if (!whole) {
      s += `<line x1="${c.sx}" x2="${c.sx}" y1="${y}" y2="${c.ey}" class="stem"/>`;
      const nf = flags ? (d < 2 ? 2 : d < 4 ? 1 : 0) : 0;
      for (let f = 0; f < nf; f++) {
        const fy = up ? c.ey + f * 7 : c.ey - f * 7, sx = c.sx;
        const v = up ? 1 : -1;
        s += `<path d="M${sx} ${fy} c${0.6} ${7 * v} ${9.5} ${9 * v} ${8} ${21 * v} c${-0.6} ${-7 * v} ${-3.5} ${-9.5 * v} ${-8} ${-11 * v} Z" class="hf"/>`;
      }
    }
    if (d === 12 || d === 6 || d === 3 || d === 1.5) s += `<circle cx="${x + 10}" cy="${y + (p % 2 === 0 ? -SP / 2 : 0)}" r="1.7" class="hf"/>`;
    if (c.nct && !c.cont) s += `<text x="${x}" y="${up ? Math.min(c.ey, y) - 5 : y - 11}" class="nct" text-anchor="middle">+</text>`;
    if (!pick) return s;
    const cls = 'nt' + (c.dim ? ' dim' : '') + (c.doubt ? ' dbt' : '') + (c.mark ? ' ' + c.mark : '') + (c.sel ? ' sel' : '');
    return `<g class="${cls}" data-v="${c.vi}" data-n="${c.ni}" data-at="${c.at0}"><rect x="${x - 11}" y="${y - 11}" width="22" height="22" rx="6" class="hit"/>${s}${c.doubt && !c.cont ? `<text x="${x}" y="${whole ? y - 12 : up ? Math.min(c.ey, y) - 5 : Math.max(c.ey, y) + 14}" class="q" text-anchor="middle">?</text>` : ''}</g>`;
  }

  /* значки длительностей для кнопок: те же ноты, что на стане */
  H.noteIcon = (d, r) => {
    const Y = 34, T = 9.5; // головка и верх штиля у всех значков на одной высоте
    const note = (x, hollow, nf) => {
      const sx = x + 4.5;
      let g = `<ellipse cx="${x}" cy="${Y}" rx="4.900" ry="3.500" transform="rotate(-22 ${x} ${Y})" class="${hollow ? 'hh' : 'hf'}"/><line x1="${sx}" x2="${sx}" y1="${Y - 1}" y2="${T}" class="stem"/>`;
      for (let f = 0; f < nf; f++) g += `<path d="M${sx - 0.5} ${T + f * 6} c.5 4.600 7.400 6.600 5.300 14.600 c.200 -4.800 -2.500 -7.300 -5.300 -8.600 Z" class="hf"/>`;
      return g;
    };
    let g;
    if (d === 'rest') g = `<g transform="translate(-1.100 -8) scale(1.150)">${drawRest({ dur: r }, 14, 11)}</g>`;
    else if (d === 'dot') g = note(12.6, false, 0) + `<circle cx="21.4" cy="${Y - 1}" r="1.700" class="hf"/>`;
    else if (d === 'tri') g = [6.4, 15, 23.6].map(x => `<ellipse cx="${x - 0.2}" cy="${Y}" rx="3.700" ry="2.700" transform="rotate(-22 ${x - 0.2} ${Y})" class="hf"/><line x1="${x + 3.2}" x2="${x + 3.2}" y1="${Y - 1}" y2="17.500" class="stem"/>`).join('') + '<path d="M9.050 16.500h18.300v2.500H9.050z" class="hf"/><text x="18.200" y="13" class="tri" text-anchor="middle">3</text>';
    else if (d === 16) g = '<ellipse cx="15" cy="24" rx="5.800" ry="3.700" class="hh"/>';
    else g = note(d < 4 ? 12.8 : 15, d === 8, d === 1 ? 2 : d === 2 ? 1 : 0);
    return `<svg class="score ico" viewBox="0 0 30 48" aria-hidden="true">${g}</svg>`;
  };

  /* решение картинкой: рисуем те же элементы на холсте, всегда чёрным по белому */
  H.toImage = async (el, title) => {
    const svg = el.querySelector('svg.score'), root = document.documentElement, was = root.dataset.theme;
    const W = svg.width.baseVal.value, h = svg.height.baseVal.value, k = 3, top = title ? 40 : 12;
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = (W + 24) * k; c.height = (h + top + 8) * k;
    g.scale(k, k); g.fillStyle = '#fff'; g.fillRect(0, 0, W + 24, h + top + 8);
    root.dataset.theme = 'light';
    if (title) { g.fillStyle = '#111113'; g.font = '600 16px "Golos Text",sans-serif'; g.fillText(title, 16, 26); }
    g.translate(12, top);
    for (const e of svg.querySelectorAll('line,rect,circle,ellipse,path,text')) {
      const s = getComputedStyle(e), n = a => +e.getAttribute(a) || 0;
      if (e.matches('.col,.hit,.cursor')) continue;
      g.save(); g.globalAlpha = +s.opacity;
      const tr = e.tagName === 'path' && /translate\(([-\d.]+) ([-\d.]+)\)/.exec(e.getAttribute('transform') || '');
      if (tr) g.translate(+tr[1], +tr[2]);
      const p = new Path2D(e.tagName === 'path' ? e.getAttribute('d') : undefined);
      if (e.tagName === 'line') { p.moveTo(n('x1'), n('y1')); p.lineTo(n('x2'), n('y2')); }
      if (e.tagName === 'rect') p.rect(n('x'), n('y'), n('width'), n('height'));
      if (e.tagName === 'circle') p.arc(n('cx'), n('cy'), n('r'), 0, 7);
      if (e.tagName === 'ellipse') p.ellipse(n('cx'), n('cy'), n('rx'), n('ry'), e.hasAttribute('transform') ? -Math.PI / 9 : 0, 0, 7);
      if (e.tagName === 'text') {
        g.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; g.fillStyle = s.fill;
        g.textAlign = s.textAnchor === 'middle' ? 'center' : s.textAnchor === 'end' ? 'right' : 'left';
        g.textBaseline = s.dominantBaseline === 'central' ? 'middle' : 'alphabetic';
        g.fillText(e.textContent, n('x'), n('y'));
      } else {
        if (s.fill !== 'none' && e.tagName !== 'line') { g.fillStyle = s.fill; g.fill(p); }
        if (s.stroke !== 'none') { g.strokeStyle = s.stroke; g.lineWidth = parseFloat(s.strokeWidth); g.stroke(p); }
      }
      g.restore();
    }
    if (was) root.dataset.theme = was; else delete root.dataset.theme;
    const b = await new Promise(r => c.toBlob(r, 'image/png')), f = new File([b], 'Cadenza.png', { type: 'image/png' });
    if (window.CadenzaApp) { window.CadenzaApp.saveImage(c.toDataURL('image/png').split(',')[1]); return; } // приложение Android
    if (navigator.maxTouchPoints && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') throw e; } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'Cadenza.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  H.highlight = (el, t) => {
    el.querySelectorAll('rect.col.on').forEach(r => r.classList.remove('on'));
    if (t == null) return;
    el.querySelectorAll(`rect.col[data-t="${t}"]`).forEach(r => r.classList.add('on'));
  };
})();
