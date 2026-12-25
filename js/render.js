'use strict';
/* Нотная запись: большой нотный стан (или один стан), SVG. */
(function () {
  const H = window.H;
  const SP = 9, ACY = 0;
  const TOP = { treble: 38, bass: 26 };
  const ACCG = { '-2': '𝄫', '-1': '♭', '0': '♮', '1': '♯', '2': '𝄪' };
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
      if (!sc.edit && cur.length && used + m.w > W - hw - 10) { sys.push({ ms: cur, hdr: hw, used }); cur = []; used = 0; hw = H1; }
      cur.push(m); used += m.w;
    }
    if (cur.length) sys.push({ ms: cur, hdr: hw, used, last: true });

    const TAIL = sc.edit ? 56 : 0;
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
        svg += `<text x="${x0 + 6}" y="${cy}" class="clef ${st.clef}">${st.clef === 'treble' ? '𝄞' : '𝄢'}</text>`;
        const sp = SIGPOS[st.clef][sc.key.sig > 0 ? 's' : 'f'];
        for (let j = 0; j < Math.abs(sc.key.sig); j++) {
          const [stp, oc] = sp[j];
          const yy = stY[i] + (TOP[st.clef] - (oc * 7 + stp)) * SP / 2;
          svg += `<text x="${x0 + 40 + j * 10}" y="${yy + ACY}" class="acc">${sc.key.sig > 0 ? '♯' : '♭'}</text>`;
        }
        if (si === 0) {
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
        } else if (end) svg += `<line x1="${x - 5}" x2="${x - 5}" y1="${stY[0]}" y2="${lastY}" class="bl"/><line x1="${x - 1}" x2="${x - 1}" y1="${stY[0]}" y2="${lastY}" class="bl thick"/>`;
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

  const RG = { 16: '𝄻', 8: '𝄼', 4: '𝄽', 2: '𝄾', 1: '𝄿' };
  function drawRest(r, x, sy) {
    const vd = isT(r.dur) ? r.dur * 1.5 : r.dur;
    const base = [16, 8, 4, 2, 1].find(d => d <= vd + 0.01) || 1;
    const y = sy + 2 * SP + (r.stem === 'up' ? -SP * 1.5 : r.stem === 'down' ? SP * 1.5 : 0);
    let s;
    if (base === 16) s = `<rect x="${x - 6}" y="${y - SP}" width="12" height="4.5" class="hf"/>`;
    else if (base === 8) s = `<rect x="${x - 6}" y="${y - 4.5}" width="12" height="4.5" class="hf"/>`;
    else s = `<text x="${x}" y="${y}" class="rest" text-anchor="middle" dominant-baseline="central">${RG[base]}</text>`;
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
    if (c.acc != null) s += `<text x="${x - 19}" y="${y + ACY}" class="acc">${ACCG[c.acc]}</text>`;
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
    const cls = 'nt' + (c.dim ? ' dim' : '') + (c.doubt ? ' dbt' : '') + (c.sel ? ' sel' : '');
    return `<g class="${cls}" data-v="${c.vi}" data-n="${c.ni}" data-at="${c.at0}"><rect x="${x - 11}" y="${y - 11}" width="22" height="22" rx="6" class="hit"/>${s}${c.doubt && !c.cont ? `<text x="${x}" y="${whole ? y - 12 : up ? Math.min(c.ey, y) - 5 : Math.max(c.ey, y) + 14}" class="q" text-anchor="middle">?</text>` : ''}</g>`;
  }

  /* значки кнопок: сетка 24×24, рабочая высота 3…21, скруглённая линия одной толщины */
  const icon = g => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${g}</svg>`;
  H.icon = d => icon(`<path d="${d}"/>`);
  H.noteIcon = (d, r) => {
    const head = (x, hollow) => `<ellipse cx="${x}" cy="18" rx="3" ry="2.200" transform="rotate(-20 ${x} 18)"${hollow ? '' : ' class="f"'}/>`;
    const note = (x, hollow, nf) => {
      const sx = x + 3;
      let g = head(x, hollow) + `<path d="M${sx} 17V3.750"/>`;
      for (let f = 0; f < nf; f++) g += `<path d="M${sx} ${3.75 + f * 4.25}c.300 3.400 4.700 3.700 4 7.750"/>`;
      return g;
    };
    const dot = (x, y, q) => `<circle cx="${x}" cy="${y}" r="${q}" class="d"/>`;
    if (d === 'rest') return icon({
      16: '<path d="M5 8.500h14"/><rect x="8" y="8.500" width="8" height="4.500" rx="1" class="f"/>',
      8: '<path d="M5 15.500h14"/><rect x="8" y="11" width="8" height="4.500" rx="1" class="f"/>',
      4: '<path d="M10 3.750l4.200 5.100c-2.600 2-2.600 3.300.300 6.500-4-1.300-6 1.700-2.200 4.900" stroke-width="1.700"/>',
      2: dot(9.2, 6.6, 2) + '<path d="M9.200 7.800c2 1.600 5.200.700 6.400-2.300L11.800 20.250"/>',
      1: dot(10.2, 5.4, 1.9) + dot(8.4, 11.4, 1.9) + '<path d="M10.200 6.500c2 1.500 4.900.600 6-2.300L11 20.250M8.400 12.500c2 1.500 4.600.700 5.700-1.800"/>'
    }[r]);
    if (d === 'dot') return icon(note(9.4, false, 0) + dot(17, 17.4, 1.4));
    if (d === 'tri') return icon([6.6, 13.2, 19.8].map(x => `<ellipse cx="${x - 1.8}" cy="18.600" rx="1.800" ry="1.400" transform="rotate(-20 ${x - 1.8} 18.600)" class="f"/><path d="M${x} 18V10.500"/>`).join('') + '<path d="M6.600 10.500h13.200"/><path d="M11.600 3.400h2.900l-1.600 1.700c2.700-.100 2.400 2.700.300 2.700-.800 0-1.400-.300-1.700-.800" class="t"/>');
    if (d === 16) return icon('<ellipse cx="12" cy="12" rx="5.500" ry="3.750"/>');
    return icon(note(d < 4 ? 9.9 : 12, d === 8, d === 1 ? 2 : d === 2 ? 1 : 0));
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
