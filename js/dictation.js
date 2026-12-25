'use strict';
/* Распознавание диктанта по звуку. Работает и на странице, и в Web Worker.
   1) спектр и атаки → 2) высоты: какие ноты вместе объясняют спектр → 3) голоса → 4) ритм, размер, тональность. */
(function () {
  const root = typeof window !== 'undefined' ? window : self;
  const D = (root.Dictation = {});
  const SR = (D.SR = 22050);
  const LO = 36, HI = 91, NP = HI - LO + 1, HMAX = 20;
  const BPO = 36, F0 = 60, NB = 235;
  const mod = (a, n) => ((a % n) + n) % n;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ---------- преобразование Фурье ---------- */
  const tw = {};
  function twiddle(n) {
    if (tw[n]) return tw[n];
    const c = new Float32Array(n / 2), s = new Float32Array(n / 2), rev = new Uint32Array(n);
    for (let i = 0; i < n / 2; i++) { c[i] = Math.cos((2 * Math.PI * i) / n); s[i] = -Math.sin((2 * Math.PI * i) / n); }
    const bits = Math.log2(n);
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; }
    return (tw[n] = { c, s, rev });
  }
  function magFFT(x, a, L, N, out) {
    const { c, s, rev } = twiddle(N);
    const re = new Float32Array(N), im = new Float32Array(N);
    for (let i = 0; i < L; i++) {
      const j = a + i;
      if (j >= 0 && j < x.length) re[rev[i]] = x[j] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / L));
    }
    for (let h = 1; h < N; h *= 2) {
      const st = N / (2 * h);
      for (let i = 0; i < N; i += 2 * h) for (let k = 0; k < h; k++) {
        const wr = c[k * st], wi = s[k * st], p = i + k, q = p + h;
        const tr = re[q] * wr - im[q] * wi, ti = re[q] * wi + im[q] * wr;
        re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
      }
    }
    const g = 4 / L;
    for (let i = 0; i <= N / 2; i++) out[i] = Math.hypot(re[i], im[i]) * g;
    return out;
  }

  /* ---------- логарифмические полосы ---------- */
  const NF = 16384, DF = SR / NF;
  const bandF = new Float32Array(NB), bandW = new Float32Array(NB);
  for (let b = 0; b < NB; b++) { bandF[b] = F0 * Math.pow(2, b / BPO); bandW[b] = Math.pow(bandF[b] / 440, 0.4); }
  function toBands(get, out) {
    for (let b = 0; b < NB; b++) {
      const lo = (bandF[b] * Math.pow(2, -0.5 / BPO)) / DF, hi = (bandF[b] * Math.pow(2, 0.5 / BPO)) / DF;
      const i0 = Math.ceil(lo), i1 = Math.floor(hi);
      let v;
      if (i1 - i0 < 1) { const c = bandF[b] / DF, i = Math.floor(c), t = c - i; v = get(i) * (1 - t) + get(i + 1) * t; }
      else { v = 0; for (let i = i0; i <= i1; i++) v += get(i) * get(i); v = Math.sqrt(v / (i1 - i0 + 1)); }
      out[b] = v * bandW[b];
    }
    return out;
  }
  // форма пика окна Ханна
  const lobe = x => {
    const a = Math.abs(x);
    if (a < 1e-4) return 1;
    if (Math.abs(a - 1) < 1e-4) return 0.5;
    if (a > 4) return 0;
    return Math.abs(Math.sin(Math.PI * a) / (Math.PI * a) / (1 - a * a));
  };
  const LS = [2048, 4096, 8192];

  function makeTemplates(a4) {
    // T[L][p][h] = {b0, v[]} — отклик полос на одну гармонику
    const T = {};
    const tmp = new Float32Array(NB);
    for (const L of LS) {
      T[L] = [];
      for (let p = 0; p < NP; p++) {
        const f = a4 * Math.pow(2, (p + LO - 69) / 12), B = 0.00035 * Math.pow(2, (p + LO - 60) / 10);
        const row = [];
        for (let h = 1; h <= HMAX; h++) {
          const fh = f * h * Math.sqrt(1 + B * h * h);
          if (fh > 5200) break;
          toBands(i => lobe(((i * DF - fh) * L) / SR), tmp);
          let b0 = 0; while (b0 < NB && tmp[b0] < 1e-3) b0++;
          let b1 = NB - 1; while (b1 > b0 && tmp[b1] < 1e-3) b1--;
          let pk = b0; for (let b = b0; b <= b1; b++) if (tmp[b] > tmp[pk]) pk = b;
          row.push({ b0, v: tmp.slice(b0, b1 + 1), pk, pv: tmp[pk] || 1e-6 });
        }
        T[L].push(row);
      }
    }
    return T;
  }
  const KN = [44, 56, 66, 76, 86];
  const initProfile = () => KN.map(() => Array.from({ length: HMAX }, (_, h) => Math.exp(-0.42 * h)));
  function profAt(prof, m) {
    let i = 0; while (i < KN.length - 2 && m > KN[i + 1]) i++;
    const t = clamp((m - KN[i]) / (KN[i + 1] - KN[i]), 0, 1);
    return prof[i].map((a, h) => Math.exp(Math.log(a) * (1 - t) + Math.log(prof[i + 1][h]) * t));
  }
  function atoms(T, prof) {
    const A = {};
    for (const L of LS) A[L] = T[L].map((row, p) => {
      const a = profAt(prof, p + LO), v = new Float32Array(NB);
      row.forEach((r, h) => { for (let i = 0; i < r.v.length; i++) v[r.b0 + i] += a[h] * r.v[i]; });
      let s = 0; for (let b = 0; b < NB; b++) s += v[b];
      for (let b = 0; b < NB; b++) v[b] /= s;
      return { v, s };
    });
    return A;
  }

  /* ---------- строй ---------- */
  function tuning(x) {
    const m = new Float32Array(NF / 2 + 1);
    let sx = 0, sy = 0;
    for (let a = 0; a + 8192 < x.length; a += 8192) {
      magFFT(x, a, 8192, NF, m);
      let mx = 0; for (let i = 120; i < 1500; i++) if (m[i] > mx) mx = m[i];
      if (mx < 1e-3) continue;
      for (let i = 120; i < 1500; i++) if (m[i] > mx * 0.15 && m[i] > m[i - 1] && m[i] >= m[i + 1] && m[i] > m[i - 2] && m[i] > m[i + 2]) {
        const al = Math.log(m[i - 1] + 1e-9), be = Math.log(m[i]), ga = Math.log(m[i + 1] + 1e-9);
        const f = (i + (0.5 * (al - ga)) / (al - 2 * be + ga)) * DF;
        const st = 12 * Math.log2(f / 440), th = 2 * Math.PI * st;
        sx += m[i] * Math.cos(th); sy += m[i] * Math.sin(th);
      }
    }
    return 440 * Math.pow(2, Math.atan2(sy, sx) / (2 * Math.PI) / 12);
  }

  /* ---------- атаки ---------- */
  const HOP = 220, NS = 2048;
  function shortSpec(x) {
    const n = Math.max(1, Math.floor(x.length / HOP)), S = new Array(n);
    for (let t = 0; t < n; t++) S[t] = magFFT(x, t * HOP - NS / 2, NS, NS, new Float32Array(NS / 2 + 1));
    return S;
  }
  function onsets(S) {
    const nb = 150, idx = [];
    for (let b = 0; b < nb; b++) idx.push((90 * Math.pow(2, b / 24)) / (SR / NS));
    let g = 0; for (const s of S) for (let i = 0; i < s.length; i++) if (s[i] > g) g = s[i];
    const Y = S.map(s => {
      const y = new Float32Array(nb);
      for (let b = 0; b < nb; b++) { const i = Math.floor(idx[b]), t = idx[b] - i; if (i + 1 < s.length) y[b] = Math.log(1 + (300 * (s[i] * (1 - t) + s[i + 1] * t)) / g); }
      return y;
    });
    const F = new Float32Array(S.length);
    for (let t = 3; t < S.length; t++) {
      let f = 0; const p = Y[t - 3], c = Y[t];
      for (let b = 0; b < nb; b++) { const m = Math.max(p[Math.max(0, b - 1)], p[b], p[Math.min(nb - 1, b + 1)]); if (c[b] > m) f += c[b] - m; }
      F[t] = f / nb;
    }
    const srt = Array.from(F).sort((a, b) => a - b), top = srt[Math.floor(srt.length * 0.985)] || 1;
    const on = [];
    for (let t = 1; t < F.length - 1; t++) {
      let mx = 0, av = 0, n = 0;
      for (let k = Math.max(0, t - 4); k <= Math.min(F.length - 1, t + 4); k++) if (F[k] > mx) mx = F[k];
      if (F[t] < mx) continue;
      for (let k = Math.max(0, t - 14); k <= Math.min(F.length - 1, t + 10); k++) { av += F[k]; n++; }
      if (F[t] > (av / n) * 1.25 + top * 0.07 && true) {
        const l = on[on.length - 1], q = { f: t, s: F[t] / top };
        if (l && t - l.f < 10) { if (q.s > l.s * 3) on[on.length - 1] = q; else l.s = Math.max(l.s, q.s); } else on.push(q);
      }
    }
    return { on, F };
  }

  /* ---------- разложение спектра ---------- */
  function fit(S, vs, it) {
    // KL-разложение S по атомам vs + ровный фон; возвращает {g, kl}
    const n = vs.length, g = new Float64Array(n + 1), V = new Float32Array(NB);
    let tot = 0; for (let b = 0; b < NB; b++) tot += S[b];
    for (let i = 0; i <= n; i++) g[i] = tot / (n + 1);
    g[n] = tot * 0.05;
    const fl = 1 / NB;
    for (let k = 0; k < it; k++) {
      V.fill(g[n] * fl);
      for (let i = 0; i < n; i++) { const v = vs[i], q = g[i]; for (let b = 0; b < NB; b++) V[b] += q * v[b]; }
      for (let b = 0; b < NB; b++) V[b] = S[b] / (V[b] + 1e-12);
      for (let i = 0; i < n; i++) { const v = vs[i]; let r = 0; for (let b = 0; b < NB; b++) r += v[b] * V[b]; g[i] *= r; }
      let r = 0; for (let b = 0; b < NB; b++) r += V[b]; g[n] = Math.min(g[n] * r * fl, tot * 0.12);
    }
    V.fill(g[n] * fl);
    for (let i = 0; i < n; i++) { const v = vs[i], q = g[i]; for (let b = 0; b < NB; b++) V[b] += q * v[b]; }
    let kl = 0;
    for (let b = 0; b < NB; b++) kl += (S[b] > 0 ? S[b] * Math.log(S[b] / (V[b] + 1e-12)) : 0) - S[b] + V[b];
    return { g, kl: kl / (tot + 1e-9) };
  }

  function segSpectrum(x, a, b) {
    const st = Math.floor((a + 0.025) * SR), av = Math.floor((Math.min(b, a + 0.95) - 0.012) * SR) - st;
    const L = av >= 7400 ? 8192 : av >= 3600 ? 4096 : 2048;
    const m = new Float32Array(NF / 2 + 1), S = new Float32Array(NB), t = new Float32Array(NB);
    const k = av > L * 1.4 ? 2 : 1;
    for (let i = 0; i < k; i++) {
      const p = k > 1 ? st + Math.floor((i * (av - L)) / (k - 1)) : st + Math.floor(Math.min(0, av - L) / 2);
      magFFT(x, p, L, NF, m);
      toBands(j => m[j], t);
      for (let q = 0; q < NB; q++) S[q] += t[q] / k;
    }
    return { S, L };
  }

  /* ---------- сеть: какие клавиши звучат и какие ударены ---------- */
  let net = null;
  function loadNet() {
    if (net !== null) return net;
    const P = root.PNET; if (!P) return (net = false);
    const un = ([q, s]) => {
      const T = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', d = new Int16Array(128);
      for (let i = 0; i < 64; i++) d[T.charCodeAt(i)] = i;
      const n = (s.length / 4) * 3 - (s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0), u = new Uint8Array(n + 3);
      for (let i = 0, j = 0; i < s.length; i += 4) { const v = (d[s.charCodeAt(i)] << 18) | (d[s.charCodeAt(i + 1)] << 12) | (d[s.charCodeAt(i + 2)] << 6) | d[s.charCodeAt(i + 3)]; u[j++] = v >> 16; u[j++] = v >> 8; u[j++] = v; }
      const o = new Float32Array(n >> 1); for (let i = 0; i < o.length; i++) { let v = u[2 * i] | (u[2 * i + 1] << 8); if (v > 32767) v -= 65536; o[i] = v * q; }
      return o;
    };
    net = { A: P.n[0], B: P.n[1] };
    for (const k of ['aw', 'ab', 'pos', 'bw', 'bb', 'cw', 'cb', 'dw', 'db']) net[k] = un(P[k]);
    net.off = [0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12].map(h => Math.round(36 * Math.log2(h)));
    return net;
  }
  function netBands(x, p, L, a4, m) {
    magFFT(x, p, L, NF, m);
    const o = new Float32Array(NB), g = i => (i <= NF / 2 ? m[i] : 0);
    for (let b = 0; b < NB; b++) {
      const u = 440 * Math.pow(2, -33 / 12 + (b - 3) / 36), f = (u * a4) / 440;
      const lo = (f * Math.pow(2, -0.5 / 36)) / DF, hi = (f * Math.pow(2, 0.5 / 36)) / DF, i0 = Math.ceil(lo), i1 = Math.floor(hi);
      let v = 0;
      if (i1 - i0 < 1) { const c = f / DF, i = Math.floor(c); v = g(i) * (1 - c + i) + g(i + 1) * (c - i); }
      else { for (let i = i0; i <= i1; i++) v += g(i) * g(i); v = Math.sqrt(v / (i1 - i0 + 1)); }
      o[b] = v * Math.pow(u / 440, 0.4);
    }
    return o;
  }
  function hear(x, a, b, a4) {
    const W = loadNet(), m = new Float32Array(NF / 2 + 1), { A, B } = W;
    a += D.CFG.SH;
    const st = Math.floor((a + 0.025) * SR), av = Math.floor((Math.min(b, a + 0.95) - 0.012) * SR) - st;
    const l = av >= 7400 ? 2 : av >= 3600 ? 1 : 0, L = LS[l];
    let S;
    if (av > L * 1.4) { S = netBands(x, st, L, a4, m); const t = netBands(x, st + av - L, L, a4, m); for (let i = 0; i < NB; i++) S[i] = (S[i] + t[i]) / 2; }
    else S = netBands(x, st + Math.trunc(Math.min(0, av - L) / 2), L, a4, m);
    const ia = Math.floor(a * SR), Bf = netBands(x, ia - 4156, 4096, a4, m), Af = netBands(x, ia + 400, l ? 4096 : 2048, a4, m);
    let q = 1e-7, r = 1e-7; for (let i = 0; i < NB; i++) { q = Math.max(q, S[i]); r = Math.max(r, Af[i]); }
    const ch = [S, Af, Bf].map((z, k) => z.map(v => Math.min(1.02, Math.log1p((v / (k ? r : q)) * 300) / 5.7)));
    const H1 = new Float32Array(56 * A), f = new Float32Array(186);
    for (let p = 0; p < 56; p++) {
      let k = 0;
      for (let c = 0; c < 3; c++) for (const o of W.off) for (let d = -2; d <= 2; d++) f[k++] = ch[c][3 + 3 * p + o + d] || 0;
      f[180] = f[181] = f[182] = 0; f[180 + l] = 1; f[183] = p / 28 - 1; f[184] = f[183] * f[183]; f[185] = 1;
      for (let j = 0; j < A; j++) { let v = W.ab[j] + W.pos[p * A + j]; const w = j * 186; for (let i = 0; i < 186; i++) v += W.aw[w + i] * f[i]; H1[p * A + j] = v > 0 ? v : 0; }
    }
    const conv = (X, n, w, bias, res) => {
      const Y = new Float32Array(56 * B);
      for (let p = 0; p < 56; p++) for (let j = 0; j < B; j++) {
        let v = bias[j] + (res ? X[p * n + j] : 0);
        for (let i = 0; i < n; i++) { const u = (j * n + i) * 25; for (let t = Math.max(0, 12 - p); t < Math.min(25, 68 - p); t++) v += w[u + t] * X[(p + t - 12) * n + i]; }
        Y[p * B + j] = v > 0 ? v : 0;
      }
      return Y;
    };
    const H3 = conv(conv(H1, A, W.bw, W.bb, false), B, W.cw, W.cb, true), on = new Float32Array(56), hit = new Float32Array(56);
    for (let p = 0; p < 56; p++) for (let j = 0; j < 2; j++) {
      let v = W.db[j]; const w = j * (B + A);
      for (let i = 0; i < B; i++) v += W.dw[w + i] * H3[p * B + i];
      for (let i = 0; i < A; i++) v += W.dw[w + B + i] * H1[p * A + i];
      (j ? hit : on)[p] = v;
    }
    return { on, hit };
  }

  // насколько нота p именно ударена в начале отрезка (0…1)
  function attack(S, f, m, a4) {
    const f0 = a4 * Math.pow(2, (m - 69) / 12);
    let num = 0, den = 0;
    for (let h = 1; h <= 8; h++) {
      const c = (f0 * h) / (SR / NS); if (c > NS / 2 - 3) break;
      const i = Math.round(c);
      let before = 0, after = 0;
      for (let t = Math.max(0, f - 8); t <= Math.max(0, f - 4); t++) { const v = Math.max(S[t][i - 1], S[t][i], S[t][i + 1]); before = Math.max(before, v); }
      for (let t = f + 1; t <= Math.min(S.length - 1, f + 7); t++) { const v = Math.max(S[t][i - 1], S[t][i], S[t][i + 1]); after = Math.max(after, v); }
      const w = Math.sqrt(after);
      num += w * clamp((after - before) / (after + 1e-9), -0.5, 1); den += w;
    }
    return den ? num / den : 0;
  }

  const COMB = (a, kmax) => { const r = []; const go = (i, c) => { if (c.length) r.push(c); if (c.length < kmax) for (let j = i; j < a.length; j++) go(j + 1, c.concat(a[j])); }; go(0, []); return r; };
  // звучит ли набор как аккорд терцового строения (допускаем пропущенную квинту)
  const CH = new Set();
  for (const c of ['047', '037', '036', '048', '047a', '037a', '036a', '0369', '047b', '037b', '04a', '03a', '04', '03', '047a2', '04a2', '036b'])
    for (let t = 0; t < 12; t++) CH.add([...new Set([...c].map(z => (parseInt(z, 12) + t) % 12))].sort((a, b) => a - b).join());
  const isChord = c => CH.has([...new Set(c.map(p => (p + LO) % 12))].sort((a, b) => a - b).join());
  const RNG = [[60, 81], [55, 74], [48, 67], [38, 62]]; // привычные диапазоны хора
  D.CFG = { KL: 28, NOTE: 0.9, TP: 9, L16: 0.6, L8: 0.2, D8: 0.1, WK: 40, FEW: 1.0, NFEW: 2.5, NEW: 2.5, ATT: 0.42, MOVE: 0.04, KEY: 0.9, TAIL: 4, CH: 1, RG: 0.25, RS: 0.3, DOUBT: 1.2, NDOUBT: 3.5, NN: 1.5, NKL: 0.3, NNEW: 1, SH: 0.008, HA: 1.3, HB: 0.54, HC: -2.46 };

  /* ---------- разбор высот ----------
     o: {voices: 1..4, harmonic, range:[lo,hi]} → {segs, notes:[голоса], a4} */
  D.pitches = (x, o, prog) => {
    const C = D.CFG, K = o.voices;
    prog && prog(0.05, 'Слушаю запись');
    let pk = 0; for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > pk) pk = Math.abs(x[i]);
    if (pk < 1e-4) throw new Error('Запись пустая или слишком тихая.');
    if (pk < 0.5) { x = x.slice(); for (let i = 0; i < x.length; i++) x[i] *= 0.7 / pk; }
    const a4 = tuning(x), Sh = shortSpec(x); let { on } = onsets(Sh);
    prog && prog(0.25, 'Нахожу начала звуков');
    if (!on.length) throw new Error('Не нашёл ни одного начала звука.');
    // громкость по кадрам — чтобы найти конец
    const E = Sh.map(s => { let e = 0; for (let i = 4; i < 500; i++) e += s[i] * s[i]; return Math.sqrt(e); });
    let em = 0; for (const e of E) if (e > em) em = e;
    // слабый шум до начала, после конца и в паузах нотами не считаем
    const loud = q => { let v = 0; for (let t = q.f; t < Math.min(E.length, q.f + 10); t++) v = Math.max(v, E[t]); return v; };
    const lv = on.map(loud), sv = lv.slice().sort((a, b) => a - b), md = sv[Math.floor(sv.length * 0.75)];
    on = on.filter((q, i) => lv[i] > md * 0.09);
    const lastOn = on[on.length - 1].f;
    let ref = 0; for (let t = lastOn; t < Math.min(E.length, lastOn + 12); t++) ref = Math.max(ref, E[t]);
    let endF = lastOn + 5; while (endF < E.length && E[endF] > ref * 0.06) endF++;
    const T = makeTemplates(a4);
    const segs = on.map((q, i) => {
      const a = (q.f * HOP) / SR - 0.012, b = i + 1 < on.length ? (on[i + 1].f * HOP) / SR - 0.012 : (endF * HOP) / SR;
      return { a: Math.max(0, a), b, f: q.f, s: q.s, ...segSpectrum(x, Math.max(0, a), b) };
    });
    let mt = 0; for (const s of segs) { s.tot = 0; for (let b = 0; b < NB; b++) s.tot += s.S[b]; mt = Math.max(mt, s.tot); }
    const [rl, rh] = o.range || [LO, HI], useNet = K > 1 && !!loadNet();
    if (useNet) for (const s of segs) s.nn = hear(x, s.a, s.b, a4);
    let prof = initProfile(), path = null, scale = null;
    const rounds = 3;
    for (let rd = 0; rd < rounds; rd++) {
      const A = atoms(T, prof);
      let layer = null; const all = [];
      segs.forEach((s, si) => {
        const at = A[s.L];
        const act = fit(s.S, at.map(q => q.v), 25).g;
        const cand = [];
        let mx = 0; for (let p = 0; p < NP; p++) if (p + LO >= rl && p + LO <= rh) mx = Math.max(mx, act[p]);
        for (let p = 0; p < NP; p++) if (p + LO >= rl && p + LO <= rh && act[p] > mx * 0.025) cand.push(p);
        cand.sort((p, q) => act[q] - act[p]);
        const cs = new Set(cand.slice(0, K === 1 ? 6 : K === 2 ? 9 : 10));
        if (cand[0] != null) for (const d of [-12, 12, 19]) { const p = cand[0] + d; if (p >= 0 && p < NP && p + LO >= rl && p + LO <= rh) cs.add(p); }
        if (layer) { const bp = layer.reduce((p, q) => (q.tot < p.tot ? q : p)); for (const p of bp.c) cs.add(p); }
        if (useNet) {
          const best = [...Array(NP).keys()].filter(p => p + LO >= rl && p + LO <= rh).sort((p, q) => s.nn.on[q] - s.nn.on[p]);
          const keep = [...cs].filter(p => s.nn.on[p] > -9).sort((p, q) => s.nn.on[q] - s.nn.on[p]).slice(0, 9);
          cs.clear(); for (const p of [...best.slice(0, K + 3), ...keep]) if (cs.size < 11) cs.add(p);
        }
        const list = [...cs];
        s.att = {}; for (const p of list) s.att[p + LO] = attack(Sh, s.f, p + LO, a4);
        let combos = COMB(list, K).map(c => {
          const r = fit(s.S, c.map(p => at[p].v), K > 2 ? 10 : 14);
          let gm = 0, g0 = 1e9; c.forEach((_, i) => { gm = Math.max(gm, r.g[i]); g0 = Math.min(g0, r.g[i]); });
          let pri = 0;
          if (scale) for (const p of c) if (!scale.has((p + LO) % 12)) pri += C.KEY;
          if (K === 4 && c.length > 2 && !isChord(c)) pri += C.CH;
          if (K === 4 && c.length === 4) { const q = c.slice().sort((a1, b1) => b1 - a1); q.forEach((p, i) => { const m = p + LO, [l, h] = RNG[i]; pri += C.RG * (Math.max(0, l - m) + Math.max(0, m - h)); }); if (q[0] - q[1] > 12) pri += 0.6 + 0.15 * (q[0] - q[1] - 12); if (q[1] - q[2] > 12) pri += 0.6 + 0.15 * (q[1] - q[2] - 12); }
          if (useNet) for (const p of c) pri -= C.NN * clamp(s.nn.on[p], -9, 7);
          const weak = useNet ? 0 : g0 / gm < 0.06 ? (0.06 - g0 / gm) * C.WK : 0;
          return { m: c.map(p => p + LO).sort((p, q) => q - p), kl: r.kl, g: r.g, c, loc: C.KL * (useNet ? C.NKL : 1) * r.kl + C.NOTE * c.length + (useNet ? C.NFEW : C.FEW) * 1.6 * (K - c.length) + weak + pri };
        });
        combos.sort((p, q) => p.loc - q.loc);
        combos = combos.slice(0, 40);
        s.combos = combos;
        for (const c of combos) {
          if (!layer) { c.tot = c.loc; c.back = null; continue; }
          c.tot = Infinity;
          for (const pr of layer) {
            let k = pr.tot;
            if (k >= c.tot) continue;
            for (let j = 0; j < c.c.length; j++) {
              const w = pr.c.indexOf(c.c[j]);
              if (useNet) { if (w < 0) k += C.NNEW * clamp(-s.nn.hit[c.c[j]], 0, 5); }
              else if (w < 0) k += C.NEW * (1 - clamp(s.att[c.c[j] + LO] * 1.6, 0, 1));
              // отпущенная нота ещё слышна, но это не выдержанный звук
              else if (s.att[c.c[j] + LO] < 0.3) { const q = c.g[j] / (pr.g[w] + 1e-9); if (q < 0.3) k += C.TAIL * (1 - q / 0.3); }
            }
            const n = Math.min(c.m.length, pr.m.length);
            if (n) { k += C.MOVE * Math.abs(c.m[0] - pr.m[0]); if (K > 1) k += C.MOVE * 0.7 * Math.abs(c.m[c.m.length - 1] - pr.m[pr.m.length - 1]); }
            if (k < c.tot) { c.tot = k; c.back = pr; }
          }
          c.tot += c.loc;
        }
        layer = combos;
        if (rd === rounds - 1) prog && prog(0.6 + (0.3 * si) / segs.length, 'Определяю высоты');
      });
      let e = layer.reduce((p, q) => (q.tot < p.tot ? q : p));
      path = []; while (e) { path.unshift(e); e = e.back; }
      if (rd === rounds - 1) break;
      { const k = D.keyOf({ K: 1, ev: path.map(c => ({ v: c.m.slice(-1).map(m => ({ m })) })).concat([]) }, null);
        const all = { K: 1, ev: path.flatMap(c => c.m.slice().reverse().map(m => ({ v: [{ m }] }))) }; const last = path[path.length - 1].m; all.ev.push({ v: [{ m: last[last.length - 1] }] });
        const kk = D.keyOf(all, null); void k;
        scale = new Set((kk[0].mode === 'major' ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 9, 10, 11]).map(z => (z + kk[0].pc) % 12)); }
      prog && prog(0.35 + rd * 0.12, 'Подстраиваюсь под тембр инструмента');
      // уточняем тембр по свободным гармоникам найденных нот
      const num = KN.map(() => new Float64Array(HMAX)), den = KN.map(() => new Float64Array(HMAX));
      path.forEach((c, si) => {
        const s = segs[si], at = A[s.L];
        c.c.forEach((p, i) => {
          const row = T[s.L][p], amp = c.g[i] / at[p].s, w0 = c.g[i];
          if (!(amp > 0)) return;
          row.forEach((r, h) => {
            for (const q of c.c) if (q !== p && T[s.L][q].some(z => Math.abs(z.pk - r.pk) <= 3)) return;
            const val = clamp(s.S[r.pk] / r.pv / amp, 0.003, 8);
            KN.forEach((k, j) => { const w = w0 * Math.exp(-(((p + LO - k) / 9) ** 2)); num[j][h] += w * Math.log(val); den[j][h] += w; });
          });
        });
      });
      let ws = 0; for (const d of den) ws = Math.max(ws, d[0]);
      prof = prof.map((pr, j) => {
        const v = pr.map((a, h) => { const l = den[j][h] / (ws * 0.03 + den[j][h]); return Math.exp(Math.log(a) * (1 - l) + (den[j][h] ? num[j][h] / den[j][h] : 0) * l); });
        return v.map(q => clamp(q / v.reduce((x1, y1) => Math.max(x1, y1), 0), 0.004, 1));
      });
    }
    return { a4, x, segs, path, mt, Sh, E, end: (endF * HOP) / SR };
  };

  /* ---------- повтор или выдержанный звук ----------
     смотрим только на гармоники, которые не заняты новыми соседями */
  const pf = (a4, m) => a4 * Math.pow(2, (m - 69) / 12);
  function restruck(S, f, m, others, a4) {
    const df = SR / NS, f0 = pf(a4, m);
    let num = 0, den = 0, free = 0;
    for (let h = 1; h <= 10; h++) {
      const c = (f0 * h) / df; if (c > NS / 2 - 3) break;
      let busy = false;
      for (const o of others) { const g = pf(a4, o) / df, k = Math.round(c / g); if (k >= 1 && k <= 14 && Math.abs(c - k * g) < 3.2) { busy = true; break; } }
      if (busy) continue;
      const i = Math.round(c), at = t => { const q = S[clamp(t, 0, S.length - 1)]; return Math.max(q[i - 1], q[i], q[i + 1]); };
      let bf = 0; for (let t = f - 7; t <= f - 4; t++) bf += at(t) / 4;
      let dip = Infinity; for (let t = f - 5; t <= f + 2; t++) dip = Math.min(dip, at(t));
      let af = 0; for (let t = f + 2; t <= f + 7; t++) af = Math.max(af, at(t));
      const w = Math.sqrt(af); free++;
      num += w * clamp(Math.log((af + 1e-6) / (Math.min(bf, dip * 1.15) + 1e-6)), -1, 2); den += w;
    }
    return free ? num / den : null;
  }

  // то же по длинным окнам: громкость свободных гармоник сразу после удара и прямо перед ним
  function regain(x, ta, tb, tp, m, others, a4, cache) {
    const a = Math.floor((ta + 0.012) * SR), room = Math.min(tb - ta - 0.02, ta - tp - 0.01);
    const L = room > 0.2 ? 4096 : 2048, df = SR / 8192;
    const get = (k, p) => cache[k + L] || (cache[k + L] = magFFT(x, p, L, 8192, new Float32Array(4097)));
    const B = get('b', a - L - 60), A = get('a', a + 180), C = get('c', a + 180 + Math.floor(L / 2));
    const f0 = pf(a4, m), wid = (2.6 * SR) / L, inh = 0.00035 * Math.pow(2, (m - 60) / 10);
    const v = [];
    for (let h = 1; h <= 14; h++) {
      const f = f0 * h * Math.sqrt(1 + inh * h * h); if (f > 5500) break;
      let busy = false;
      for (const o of others) { const g = pf(a4, o), k = Math.round(f / g), io = 0.00035 * Math.pow(2, (o - 60) / 10); for (const kk of [k - 1, k, k + 1]) if (kk >= 1 && kk <= 18 && Math.abs(f - g * kk * Math.sqrt(1 + io * kk * kk)) < wid) busy = true; }
      if (busy) continue;
      const i = Math.round(f / df), pk = q => Math.max(q[i - 2], q[i - 1], q[i], q[i + 1], q[i + 2]);
      const b = pk(B), c = Math.min(pk(A), pk(C) * 1.25);
      v.push({ r: Math.log((c + 2e-6) / (b + 2e-6)), w: Math.sqrt(Math.max(b, c)) });
    }
    if (!v.length) return null;
    v.sort((p, q) => p.r - q.r);
    const W = v.reduce((p, q) => p + q.w, 0); let k = 0, c = 0; while (c + v[k].w < W * 0.5) c += v[k++].w;
    return v[k].r;
  }

  /* ---------- из отрезков в голоса ---------- */
  D.voices = (r, K, S) => {
    const x = r.x, { segs, path, a4 } = r, ev = [];
    let prev = null;
    path.forEach((c, i) => {
      const s = segs[i], cache = {};
      // раскладываем найденные высоты по голосам
      let v;
      if (c.m.length >= K) v = c.m.slice(0, K);
      else {
        let best = null, bc = Infinity;
        const go = (k, j, cur, cost) => {
          if (cost >= bc) return;
          if (k === K) { if (new Set(cur).size === c.m.length) { bc = cost; best = cur; } return; }
          for (let q = j; q < c.m.length; q++) go(k + 1, q, cur.concat(c.m[q]), cost + (prev ? Math.abs(prev[k].m - c.m[q]) : Math.abs(c.m[q] - (76 - k * 9))));
        };
        go(0, 0, [], 0);
        v = best || Array(K).fill(c.m[0]);
      }
      const fresh = prev ? v.filter(m => !prev.some(p => p.m === m)) : v;
      const cur = v.map((m, k) => {
        let nw = true, rs = null;
        if (prev && prev.some(p => p.m === m)) {
          rs = restruck(S, s.f, m, fresh.filter(o => o !== m), a4);
          const rg = regain(x, s.a, s.b, segs[i - 1].a, m, fresh.filter(o => o !== m), a4, cache);
          if (D.DUMP) D.DUMP.push({ t: s.a, m, rs, rg, K, d: s.b - s.a, pd: s.a - segs[i - 1].a, s: s.s, fr: fresh.length, gr: Math.log((c.g[c.c.indexOf(m - LO)] + 1e-9) / (path[i - 1].g[path[i - 1].c.indexOf(m - LO)] + 1e-9)), att: s.att[m] || 0 });
          const a1 = rs == null ? 0.7 : Math.min(2, rs), a2 = rg == null ? 0 : clamp(rg, -1, 1.5), a3 = Math.min(1.2, s.s);
          const g0 = path[i - 1].g[path[i - 1].c.indexOf(m - LO)], g1 = c.g[c.c.indexOf(m - LO)];
          const a4r = clamp(Math.log((g1 + 1e-9) / (g0 + 1e-9)), -2, 2), a5 = s.att[m] || 0;
          const z = K === 1 ? -9.99 + 6.68 * a1 - 3.02 * a2 + 15.35 * a3 : -4.51 + 2.39 * a1 + 2.61 * a2 - 0.33 * a3 + 0.9 * a4r + 3.76 * a5 + 0.22 * Math.min(3, fresh.length);
          const y = s.nn ? D.CFG.HA * clamp(s.nn.hit[m - LO], -8, 8) + D.CFG.HB * z + D.CFG.HC : z;
          if (D.HITS) D.HITS.push([s.a, m, s.nn ? s.nn.hit[m - LO] : 0, z]);
          nw = y > 0; rs = y;
        }
        // уверенность: насколько хуже лучший вариант без этой ноты
        let alt = Infinity; const alts = [];
        for (const q of s.combos) if (!q.m.includes(m)) {
          const d = q.loc - c.loc; if (d < alt) alt = d;
          const x = q.m.find(z => !c.m.includes(z)); if (x != null && !alts.includes(x) && alts.length < 4) alts.push(x);
        }
        return { m, nw, rs, conf: alt, alts };
      });
      // если новых звуков нет совсем, но удар явный — считаем повтором аккорда
      if (prev && K > 1 && !cur.some(q => q.nw)) { const b = cur.reduce((p, q) => (q.rs > p.rs ? q : p)); if (b.rs > (s.nn ? -4 : -1.5) || s.s > 0.6) b.nw = true; }
      // аккордовый склад: если ударено большинство голосов, аккорд взят целиком
      if (prev && K === 4 && cur.filter(q => q.nw).length >= 3) cur.forEach(q => { q.nw = true; q.rs = null; });
      // повтор под вопросом, если признаки противоречат друг другу
      cur.forEach(q => { q.rq = q.rs != null && Math.abs(q.rs) < 1.2; });
      ev.push({ t: s.a, s: s.s, v: cur });
      prev = cur;
    });
    return ev.filter((e, i) => i === 0 || e.v.some(q => q.nw));
  };

  /* Полный разбор звука. Возвращает лёгкий объект для D.notate. */
  D.analyze = (x, o, prog) => {
    if (o.type === 'rhythm') {
      const S = shortSpec(x); let { on } = onsets(S);
      const E = S.map(s => { let e = 0; for (let i = 4; i < 900; i++) e += s[i] * s[i]; return Math.sqrt(e); });
      // удар — это прирост громкости; затухание и шорохи не считаем
      const pk = q => { let v = 0; for (let t = q.f; t < Math.min(E.length, q.f + 8); t++) v = Math.max(v, E[t]); return v; };
      const lv = on.map(pk).sort((a, b) => a - b), md = lv[Math.floor(lv.length * 0.75)] || 0;
      on = on.filter(q => { let lo = Infinity; for (let t = Math.max(0, q.f - 7); t < q.f; t++) lo = Math.min(lo, E[t]); return pk(q) > md * 0.12 && pk(q) > lo * 1.18; });
      if (!on.length) throw new Error('Не нашёл ни одного удара.');
      return { K: 1, rhythm: true, a4: 440, ev: on.map(q => ({ t: (q.f * HOP) / SR - 0.012, s: q.s, v: [{ m: 71, nw: true, conf: 99, alts: [] }] })), end: x.length / SR, quiet: quiet(E, on.map(q => q.f)) };
    }
    const r = D.pitches(x, o, prog);
    const ev = D.voices(r, o.voices, r.Sh);
    prog && prog(0.95, 'Записываю ритм');
    return { K: o.voices, net: o.voices > 1 && !!loadNet(), a4: r.a4, ev, end: r.end, quiet: quiet(r.E, ev.map(e => Math.round(((e.t + 0.012) * SR) / HOP))) };
  };
  // доля каждого отрезка, которую звук действительно слышен
  function quiet(E, fs) {
    return fs.map((f, i) => {
      const b = i + 1 < fs.length ? fs[i + 1] - 4 : E.length;
      let pk = 0; for (let t = f; t < Math.min(b, f + 14); t++) pk = Math.max(pk, E[t]);
      let q = b; while (q > f + 3 && E[q - 1] < pk * 0.03) q--;
      return ((q - f) * HOP) / SR;
    });
  }

  /* ---------- ритм, размер, затакт ---------- */
  const Q = 12; // делений в четверти
  const DC = { 12: 0, 6: 0.25, 24: 0.25, 18: 0.7, 36: 0.6, 48: 0.6, 3: 0.7, 9: 0.9, 30: 2.2, 42: 2.4, 60: 2.6, 72: 2.2, 96: 2.4, 15: 2.4, 27: 3.2, 21: 3.2, 54: 2.6, 84: 3.2, 4: 1.3, 8: 1.8 };
  const DL = Object.keys(DC).map(Number).sort((a, b) => a - b);
  function level(p, M) {
    if (p % M.T === 0) return 4;
    if (M.cmp) return p % 18 === 0 ? 3 : p % 6 === 0 ? 2 : p % 3 === 0 ? 1 : 0;
    if (M.num === 4 && p === M.T / 2) return 3.4;
    return p % M.beat === 0 ? 3 : p % 6 === 0 ? 2 : p % 3 === 0 ? 1 : 1.2;
  }
  
  D.METERS = { '4/4': 0, '3/4': 0.2, '2/4': 0.5, '6/8': 0.9 };
  const lerp = (a, x) => { const i = Math.floor(x), t = x - i; return a[i] * (1 - t) + (a[Math.min(a.length - 1, i + 1)] || 0) * t; };

  D.rhythm = (an, mt, o) => {
    const [num, den] = mt.split('/').map(Number);
    const M = { num, den, T: (num * 48) / den, beat: 48 / den, cmp: den === 8 && num % 3 === 0 };
    const ev = an.ev, n = ev.length;
    const q0 = 0.26, st = 0.03, nq = 64, q = Array.from({ length: nq }, (_, i) => q0 * Math.exp(st * i));
    const pr = q.map(v => {
      if (o.bpm) return ((Math.log((60 / o.bpm) / (M.cmp ? 1.5 * v : v)) / 0.08) ** 2) / 2;
      const b = M.cmp ? 1.5 * v : v * (M.beat / 12);
      return D.CFG.TP * Math.log2(b / (M.cmp ? 0.95 : 0.8)) ** 2 + (o.scale ? 0 : 0);
    });
    const pos = [];
    for (let p = 0; p < M.T; p++) if (p % 3 === 0 || (!M.cmp && p % 4 === 0)) pos.push(p);
    const ix = {}; pos.forEach((p, i) => (ix[p] = i));
    const lev = pos.map(p => level(p, M));
    const np = pos.length, sz = np * nq;
    // допустимые длительности из каждой доли
    const mv = pos.map((p, i) => {
      const r = [];
      for (const d of DL) {
        const tri = d === 4 || d === 8, a = p % 12, e = p + d;
        if (tri && (M.cmp || a % 4 || a + d > 12)) continue;
        if (!tri && a % 3) continue;
        if (ix[e % M.T] == null) continue;
        let c = d === 6 ? D.CFG.D8 : DC[d];
        if (M.cmp) c = { 6: 0.1, 12: 0.2, 18: 0.1, 36: 0.3, 3: 1, 9: 1.1, 24: 1.8, 30: 1.8 }[d] ?? c + 0.6;
        let mx = 0; for (let k = p + 1; k < e; k++) mx = Math.max(mx, (k % M.T) % 3 === 0 ? level(k % M.T, M) : 0);
        if (mx > lev[i] + 0.5) c += 0.75 * (mx - lev[i]);
        if (d >= 24 && lev[i] < 3) c += 0.5;
        r.push({ d, c, j: ix[e % M.T] });
      }
      return r;
    });
    const w = ev.map(e => { const k = e.v.filter(z => z.nw).length; return an.K > 1 ? 0.6 + (0.9 * k) / an.K + (e.v[an.K - 1].nw ? 0.5 : 0) : 1; });
    const oc = i => { const l = lev[i], a = Math.floor(l), LC = [3, D.CFG.L16, D.CFG.L8, 0.1, 0]; return LC[a] + (LC[Math.min(4, a + 1)] - LC[a]) * (l - a); };
    let cost = new Float64Array(sz).fill(Infinity); const back = [];
    for (let i = 0; i < np; i++) {
      if (o.pickup != null && (M.T - pos[i]) % M.T !== o.pickup) continue;
      if (pos[i] % 3) continue;
      const c = i === 0 ? 0 : 1.6 + oc(i);
      for (let t = 0; t < nq; t++) cost[i * nq + t] = c + pr[t];
    }
    for (let e = 0; e + 1 < n; e++) {
      const io = ev[e + 1].t - ev[e].t, nx = new Float64Array(sz).fill(Infinity), bk = new Int32Array(sz).fill(-1), bd = new Uint8Array(sz);
      const sg = 0.045 + 0.012 / io, lio = Math.log(io);
      for (let i = 0; i < np; i++) for (let t = 0; t < nq; t++) {
        const c0 = cost[i * nq + t]; if (c0 === Infinity) continue;
        for (const m of mv[i]) {
          const er = (lio - Math.log((m.d / Q) * q[t])) / sg;
          if (er > 7 || er < -7) continue;
          const c1 = c0 + m.c + Math.min(er * er * 0.5, 9) + oc(m.j) * w[e + 1];
          for (let k = -2; k <= 2; k++) {
            const t2 = t + k; if (t2 < 0 || t2 >= nq) continue;
            const c = c1 + 0.35 * k * k + 0.1 * Math.abs(er * sg / 1 - k * st) / st * 0.5, z = m.j * nq + t2;
            if (c < nx[z]) { nx[z] = c; bk[z] = i * nq + t; bd[z] = m.d; }
          }
        }
      }
      back.push({ bk, bd }); cost = nx;
    }
    // концовка: последний звук на сильной доле, такт дополняется с учётом затакта
    let best = null;
    const order = Array.from(cost.keys()).filter(z => cost[z] < Infinity).sort((a, b) => cost[a] - cost[b]).slice(0, 160);
    for (const z0 of order) {
      let z = z0; const du = [], tp = [z % nq];
      for (let e = n - 2; e >= 0; e--) { du.unshift(back[e].bd[z]); z = back[e].bk[z]; tp.unshift(z % nq); }
      const p0 = pos[Math.floor(z / nq)], pl = pos[Math.floor(z0 / nq)], pick = p0 ? M.T - p0 : 0;
      const sum = du.reduce((a, b) => a + b, 0);
      let last = M.T - pl - pick; if (last <= 0) last = M.T - pl;
      const bars = Math.round((p0 + sum + last) / M.T) - (pick ? 1 : 0);
      let c = cost[z0] + (level(pl, M) >= 3.3 ? 0 : level(pl, M) >= 3 ? 1 : 3);
      c += bars === 8 ? 0 : bars === 4 ? 0.2 : bars === 16 || bars === 12 ? 0.6 : bars === 2 ? 1 : bars % 2 === 0 ? 1.6 : 2.4;
      const med = tp.map(t => q[t]).sort((a, b) => a - b)[tp.length >> 1];
      const heard = an.quiet[n - 1] / med * Q;
      if (heard > last * 1.9) c += 0.6;
      if (!best || c < best.cost) best = { cost: c, du: du.concat(last), pick, bars, q: med, tp: tp.map(t => q[t]) };
    }
    return best && { ...best, meter: mt, T: M.T };
  };

  /* ---------- тональность ---------- */
  D.keyOf = (an, du) => {
    const w = new Float64Array(12); let first = null;
    const K = an.K, n = an.ev.length;
    an.ev.forEach((e, i) => e.v.forEach((z, k) => { w[mod(z.m, 12)] += Math.sqrt((du ? du[i] : 12) / 12); }));
    const tot = w.reduce((a, b) => a + b, 0);
    const lastB = mod(an.ev[n - 1].v[K - 1].m, 12), lastS = mod(an.ev[n - 1].v[0].m, 12);
    first = an.ev[0].v.map(z => mod(z.m, 12));
    const P = { major: [3, 0, 1, 0, 1.8, 1.2, 0, 2.2, 0, 1, 0, 1.2], minor: [3, 0, 1, 1.8, 0, 1.2, 0, 2.2, 1, 0.3, 0.5, 1] };
    const res = [];
    for (const mode of ['major', 'minor']) for (let t = 0; t < 12; t++) {
      let s = 0; for (let k = 0; k < 12; k++) { const v = P[mode][mod(k - t, 12)]; s += w[k] * (v ? v : -4.5); }
      s /= tot;
      if (lastB === t) s += 1.3; else if (K > 1) s -= 0.5;
      if (lastS === t) s += K === 1 ? 0 : 0.3; else if (lastS === mod(t + (mode === 'major' ? 4 : 3), 12)) s += 0.25; else if (lastS === mod(t + 7, 12)) s += 0.1;
      if (first.every(p => [0, mode === 'major' ? 4 : 3, 7].includes(mod(p - t, 12)))) s += 0.35;
      res.push({ pc: t, mode, s });
    }
    return res.sort((a, b) => b.s - a.s);
  };

  /* Нотная запись: o = {meter:'auto'|'4/4', pickup:null|0.., bpm} ; время — в шестнадцатых */
  D.notate = (an, o) => {
    const ms = o.meter && o.meter !== 'auto' ? [o.meter] : Object.keys(D.METERS);
    const rs = ms.map(m => D.rhythm(an, m, { bpm: o.bpm, pickup: o.pickup == null ? null : o.pickup * 3 })).filter(Boolean);
    if (!rs.length) throw new Error('Не удалось разобрать ритм. Попробуйте выбрать размер вручную.');
    rs.forEach(r => (r.score = r.cost + (D.METERS[r.meter] ?? 1)));
    rs.sort((a, b) => a.score - b.score);
    const r = rs[0], n = an.ev.length;
    const st = []; let t = 0; for (const d of r.du) { st.push(t); t += d; }
    const voices = Array.from({ length: an.K }, () => []);
    an.ev.forEach((e, i) => {
      // пауза, если звук явно оборвался
      const units = (an.quiet[i] / r.tp[i]) * Q, d = r.du[i];
      let snd = d;
      if (d >= 12 && units < d * 0.62 && i < n - 1) snd = Math.max(6, Math.ceil(units / 6 - 0.25) * 6);
      const exp = (d / Q) * r.tp[i], io = i + 1 < n ? an.ev[i + 1].t - e.t : exp;
      const off = Math.abs(Math.log(io / exp));
      e.v.forEach((z, k) => {
        const L = voices[k], p = L[L.length - 1];
        if (z.nw || !p) L.push({ ei: i, k, midi: z.m, start: st[i] / 3, dur: snd / 3, conf: z.conf, alts: z.alts, rt: off, rq: z.rq });
        else { p.rq = p.rq || z.rq; p.dur = (st[i] + snd) / 3 - p.start; p.conf = Math.max(p.conf, Math.min(z.conf, p.conf + 1)); }
      });
    });
    voices.forEach(L => L.forEach(x => { x.start = Math.round(x.start * 12) / 12; x.dur = Math.round(x.dur * 12) / 12; x.doubt = x.conf < (an.net ? D.CFG.NDOUBT : D.CFG.DOUBT) || !!x.rq; x.rdoubt = x.rt > 0.2; }));
    const mb = r.meter.split('/')[1] === '8' ? 1.5 : 4 / +r.meter.split('/')[1];
    return { voices, meter: r.meter, pickup: r.pick / 3, total: t / 3, bars: r.bars, bpm: Math.round(60 / (r.q * mb)), keys: D.keyOf(an, r.du), alts: rs.slice(1).map(z => ({ meter: z.meter, d: z.score - r.score })) };
  };

  if (typeof window === 'undefined' && typeof importScripts === 'function') {
    try { importScripts('net.js'); } catch (e) { /* без сети работает прежний способ */ }
    self.onmessage = e => {
      const { x, o } = e.data;
      try { self.postMessage({ ok: D.analyze(x, o, (p, t) => self.postMessage({ p, t })) }); }
      catch (err) { self.postMessage({ err: err.message }); }
    };
  }
})();
