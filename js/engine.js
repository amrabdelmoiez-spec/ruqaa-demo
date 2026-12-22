/* Ruqaa chess engine: rules, move generation, search. Runs in the page or in a worker. */
function RUQAA_ENGINE() {
  'use strict';
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const NB = [], KB = [], RAYS = [];
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let s = 0; s < 64; s++) {
    const r = s >> 3, f = s & 7;
    NB[s] = []; KB[s] = []; RAYS[s] = [];
    for (const [dr, df] of [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]]) {
      const rr = r + dr, ff = f + df;
      if (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) NB[s].push(rr * 8 + ff);
    }
    for (let dr = -1; dr <= 1; dr++) for (let df = -1; df <= 1; df++) {
      if (!dr && !df) continue;
      const rr = r + dr, ff = f + df;
      if (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) KB[s].push(rr * 8 + ff);
    }
    for (const [dr, df] of DIRS) {
      const a = []; let rr = r + dr, ff = f + df;
      while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) { a.push(rr * 8 + ff); rr += dr; ff += df; }
      RAYS[s].push(a);
    }
  }
  // zobrist keys (fixed seed so page and worker agree)
  let seed = 0x9E3779B9;
  function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) | 0; }
  const Z1 = [], Z2 = [];
  for (let i = 0; i < 12; i++) { Z1.push(new Int32Array(64)); Z2.push(new Int32Array(64)); for (let s = 0; s < 64; s++) { Z1[i][s] = rnd(); Z2[i][s] = rnd(); } }
  const ZS1 = rnd(), ZS2 = rnd();
  const ZC1 = new Int32Array(16), ZC2 = new Int32Array(16), ZE1 = new Int32Array(8), ZE2 = new Int32Array(8);
  for (let i = 0; i < 16; i++) { ZC1[i] = rnd(); ZC2[i] = rnd(); }
  for (let i = 0; i < 8; i++) { ZE1[i] = rnd(); ZE2[i] = rnd(); }
  const pidx = p => p > 0 ? p - 1 : 5 - p;
  const CR = new Int8Array(64).fill(15);
  CR[4] = 12; CR[60] = 3; CR[0] = 13; CR[7] = 14; CR[56] = 7; CR[63] = 11;

  const FROM = m => m & 63, TO = m => (m >> 6) & 63, PROMO = m => (m >> 12) & 7, FLAG = m => m >> 15;

  function Pos() {
    this.b = new Int8Array(64); this.turn = 1; this.castle = 0; this.ep = -1; this.half = 0; this.full = 1;
    this.k = [4, 60]; this.h1 = 0; this.h2 = 0; this.stack = []; this.keys = [];
  }
  const PCH = { p: P, n: N, b: B, r: R, q: Q, k: K };
  const CHP = ['', 'p', 'n', 'b', 'r', 'q', 'k'];
  Pos.prototype.rehash = function () {
    let h1 = 0, h2 = 0; const b = this.b;
    for (let s = 0; s < 64; s++) if (b[s]) { h1 ^= Z1[pidx(b[s])][s]; h2 ^= Z2[pidx(b[s])][s]; }
    if (this.turn < 0) { h1 ^= ZS1; h2 ^= ZS2; }
    h1 ^= ZC1[this.castle]; h2 ^= ZC2[this.castle];
    if (this.ep >= 0) { h1 ^= ZE1[this.ep & 7]; h2 ^= ZE2[this.ep & 7]; }
    this.h1 = h1; this.h2 = h2;
  };
  Pos.prototype.load = function (fen) {
    const [pl, side, cas, ep, half, full] = fen.trim().split(/\s+/);
    this.b.fill(0); let r = 7, f = 0;
    for (const ch of pl) {
      if (ch === '/') { r--; f = 0; continue; }
      if (/\d/.test(ch)) { f += +ch; continue; }
      const t = PCH[ch.toLowerCase()]; const p = ch === ch.toLowerCase() ? -t : t;
      this.b[r * 8 + f] = p; if (t === K) this.k[p > 0 ? 0 : 1] = r * 8 + f; f++;
    }
    this.turn = side === 'b' ? -1 : 1;
    this.castle = 0;
    if (cas && cas !== '-') { if (cas.includes('K')) this.castle |= 1; if (cas.includes('Q')) this.castle |= 2; if (cas.includes('k')) this.castle |= 4; if (cas.includes('q')) this.castle |= 8; }
    this.ep = (ep && ep !== '-') ? (ep.charCodeAt(0) - 97) + (+ep[1] - 1) * 8 : -1;
    this.half = +half || 0; this.full = +full || 1; this.stack = []; this.keys = [];
    this.rehash(); return this;
  };
  Pos.prototype.fen = function (short) {
    let s = '';
    for (let r = 7; r >= 0; r--) {
      let e = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.b[r * 8 + f];
        if (!p) { e++; continue; }
        if (e) { s += e; e = 0; }
        const c = CHP[Math.abs(p)]; s += p > 0 ? c.toUpperCase() : c;
      }
      if (e) s += e; if (r) s += '/';
    }
    let c = ''; if (this.castle & 1) c += 'K'; if (this.castle & 2) c += 'Q'; if (this.castle & 4) c += 'k'; if (this.castle & 8) c += 'q';
    const ep = this.ep >= 0 ? String.fromCharCode(97 + (this.ep & 7)) + ((this.ep >> 3) + 1) : '-';
    const base = s + ' ' + (this.turn > 0 ? 'w' : 'b') + ' ' + (c || '-') + ' ' + ep;
    return short ? base : base + ' ' + this.half + ' ' + this.full;
  };
  Pos.prototype.clone = function () { const p = new Pos(); p.load(this.fen()); return p; };
  Pos.prototype.attacked = function (sq, by) {
    const b = this.b, r = sq >> 3, f = sq & 7;
    if (by === 1) { if (r > 0) { if (f > 0 && b[sq - 9] === 1) return true; if (f < 7 && b[sq - 7] === 1) return true; } }
    else { if (r < 7) { if (f > 0 && b[sq + 7] === -1) return true; if (f < 7 && b[sq + 9] === -1) return true; } }
    const n = N * by, k = K * by, rq = R * by, bq = B * by, q = Q * by;
    const nb = NB[sq]; for (let i = 0; i < nb.length; i++) if (b[nb[i]] === n) return true;
    const kb = KB[sq]; for (let i = 0; i < kb.length; i++) if (b[kb[i]] === k) return true;
    const rays = RAYS[sq];
    for (let d = 0; d < 8; d++) {
      const ray = rays[d], a = d < 4 ? rq : bq;
      for (let i = 0; i < ray.length; i++) { const p = b[ray[i]]; if (p) { if (p === a || p === q) return true; break; } }
    }
    return false;
  };
  Pos.prototype.inCheck = function () { return this.attacked(this.k[this.turn > 0 ? 0 : 1], -this.turn); };
  Pos.prototype.gen = function (out, caps) {
    const b = this.b, c = this.turn;
    for (let s = 0; s < 64; s++) {
      const p = b[s]; if (!p || (p > 0) !== (c > 0)) continue;
      const t = p * c;
      if (t === P) {
        const dir = c * 8, r = s >> 3, f = s & 7, last = c > 0 ? 6 : 1, start = c > 0 ? 1 : 6, one = s + dir;
        if (b[one] === 0 && (!caps || r === last)) {
          if (r === last) { for (let pr = 5; pr >= 2; pr--) out.push(s | one << 6 | pr << 12); }
          else { out.push(s | one << 6); if (r === start && b[one + dir] === 0) out.push(s | (one + dir) << 6 | 1 << 15); }
        }
        for (let df = -1; df <= 1; df += 2) {
          const ff = f + df; if (ff < 0 || ff > 7) continue;
          const to = one + df, q = b[to];
          if (q && (q > 0) !== (c > 0)) { if (r === last) { for (let pr = 5; pr >= 2; pr--) out.push(s | to << 6 | pr << 12); } else out.push(s | to << 6); }
          else if (to === this.ep) out.push(s | to << 6 | 2 << 15);
        }
      } else if (t === N || t === K) {
        const tg = t === N ? NB[s] : KB[s];
        for (let i = 0; i < tg.length; i++) { const to = tg[i], q = b[to]; if (q === 0) { if (!caps) out.push(s | to << 6); } else if ((q > 0) !== (c > 0)) out.push(s | to << 6); }
        if (t === K && !caps) {
          if (c > 0 && s === 4) {
            if ((this.castle & 1) && !b[5] && !b[6] && b[7] === R && !this.attacked(4, -1) && !this.attacked(5, -1) && !this.attacked(6, -1)) out.push(4 | 6 << 6 | 3 << 15);
            if ((this.castle & 2) && !b[3] && !b[2] && !b[1] && b[0] === R && !this.attacked(4, -1) && !this.attacked(3, -1) && !this.attacked(2, -1)) out.push(4 | 2 << 6 | 3 << 15);
          } else if (c < 0 && s === 60) {
            if ((this.castle & 4) && !b[61] && !b[62] && b[63] === -R && !this.attacked(60, 1) && !this.attacked(61, 1) && !this.attacked(62, 1)) out.push(60 | 62 << 6 | 3 << 15);
            if ((this.castle & 8) && !b[59] && !b[58] && !b[57] && b[56] === -R && !this.attacked(60, 1) && !this.attacked(59, 1) && !this.attacked(58, 1)) out.push(60 | 58 << 6 | 3 << 15);
          }
        }
      } else {
        const d0 = t === B ? 4 : 0, d1 = t === R ? 4 : 8, rays = RAYS[s];
        for (let d = d0; d < d1; d++) {
          const ray = rays[d];
          for (let i = 0; i < ray.length; i++) {
            const to = ray[i], q = b[to];
            if (q === 0) { if (!caps) out.push(s | to << 6); continue; }
            if ((q > 0) !== (c > 0)) out.push(s | to << 6);
            break;
          }
        }
      }
    }
    return out;
  };
  function hx(pos, p, s) { const i = pidx(p); pos.h1 ^= Z1[i][s]; pos.h2 ^= Z2[i][s]; }
  Pos.prototype.make = function (m) {
    const b = this.b, from = m & 63, to = (m >> 6) & 63, pr = (m >> 12) & 7, fl = m >> 15, p = b[from], c = this.turn;
    const cap = fl === 2 ? -c * P : b[to];
    this.stack.push([m, cap, this.castle, this.ep, this.half, this.h1, this.h2]);
    this.keys.push(this.h1);
    hx(this, p, from); b[from] = 0;
    if (fl === 2) { const cs = to - 8 * c; b[cs] = 0; hx(this, cap, cs); }
    else if (cap) hx(this, cap, to);
    const np = pr ? pr * c : p; b[to] = np; hx(this, np, to);
    if (fl === 3) {
      let rf, rt;
      if (to === 6) { rf = 7; rt = 5; } else if (to === 2) { rf = 0; rt = 3; } else if (to === 62) { rf = 63; rt = 61; } else { rf = 56; rt = 59; }
      const rp = b[rf]; b[rf] = 0; b[rt] = rp; hx(this, rp, rf); hx(this, rp, rt);
    }
    if (p === K * c) this.k[c > 0 ? 0 : 1] = to;
    this.h1 ^= ZC1[this.castle]; this.h2 ^= ZC2[this.castle];
    this.castle &= CR[from] & CR[to];
    this.h1 ^= ZC1[this.castle]; this.h2 ^= ZC2[this.castle];
    if (this.ep >= 0) { this.h1 ^= ZE1[this.ep & 7]; this.h2 ^= ZE2[this.ep & 7]; }
    this.ep = fl === 1 ? (from + to) >> 1 : -1;
    if (this.ep >= 0) { this.h1 ^= ZE1[this.ep & 7]; this.h2 ^= ZE2[this.ep & 7]; }
    this.half = (p === P * c || cap) ? 0 : this.half + 1;
    if (c < 0) this.full++;
    this.turn = -c; this.h1 ^= ZS1; this.h2 ^= ZS2;
  };
  Pos.prototype.unmake = function () {
    const [m, cap, castle, ep, half, h1, h2] = this.stack.pop(); this.keys.pop();
    const b = this.b; this.turn = -this.turn; const c = this.turn;
    const from = m & 63, to = (m >> 6) & 63, pr = (m >> 12) & 7, fl = m >> 15;
    let p = b[to]; if (pr) p = P * c;
    b[from] = p; b[to] = 0;
    if (fl === 2) b[to - 8 * c] = cap; else b[to] = cap;
    if (fl === 3) {
      let rf, rt;
      if (to === 6) { rf = 7; rt = 5; } else if (to === 2) { rf = 0; rt = 3; } else if (to === 62) { rf = 63; rt = 61; } else { rf = 56; rt = 59; }
      b[rf] = b[rt]; b[rt] = 0;
    }
    if (p === K * c) this.k[c > 0 ? 0 : 1] = from;
    this.castle = castle; this.ep = ep; this.half = half; this.h1 = h1; this.h2 = h2;
    if (c < 0) this.full--;
  };
  Pos.prototype.legal = function () {
    const out = [], ps = this.gen([], false), me = this.turn;
    for (const m of ps) { this.make(m); if (!this.attacked(this.k[me > 0 ? 0 : 1], -me)) out.push(m); this.unmake(); }
    return out;
  };
  Pos.prototype.repeated = function () {
    const ks = this.keys, n = ks.length, lim = Math.max(0, n - this.half);
    for (let i = n - 2; i >= lim; i -= 2) if (ks[i] === this.h1) return true;
    return false;
  };
  Pos.prototype.insufficient = function () {
    const b = this.b; let minors = 0, bishops = [], other = 0;
    for (let s = 0; s < 64; s++) {
      const t = Math.abs(b[s]); if (!t || t === K) continue;
      if (t === N) minors++; else if (t === B) { minors++; bishops.push(((s >> 3) + (s & 7)) & 1); } else other++;
    }
    if (other) return false;
    if (minors <= 1) return true;
    if (minors === bishops.length && bishops.every(x => x === bishops[0])) return true;
    return false;
  };
  // ---- notation ----
  const sqName = s => String.fromCharCode(97 + (s & 7)) + ((s >> 3) + 1);
  const LET = ['', '', 'N', 'B', 'R', 'Q', 'K'];
  Pos.prototype.san = function (m, legalList) {
    const from = FROM(m), to = TO(m), pr = PROMO(m), fl = FLAG(m), p = Math.abs(this.b[from]);
    const lg = legalList || this.legal();
    let s;
    if (fl === 3) s = (to & 7) === 6 ? 'O-O' : 'O-O-O';
    else {
      const cap = fl === 2 || this.b[to] !== 0;
      if (p === P) { s = (cap ? sqName(from)[0] + 'x' : '') + sqName(to) + (pr ? '=' + LET[pr] : ''); }
      else {
        let amb = false, sameFile = false, sameRank = false;
        for (const o of lg) {
          if (o === m || TO(o) !== to || FROM(o) === from || Math.abs(this.b[FROM(o)]) !== p) continue;
          amb = true; if ((FROM(o) & 7) === (from & 7)) sameFile = true; if ((FROM(o) >> 3) === (from >> 3)) sameRank = true;
        }
        let d = '';
        if (amb) { if (!sameFile) d = sqName(from)[0]; else if (!sameRank) d = sqName(from)[1]; else d = sqName(from); }
        s = LET[p] + d + (cap ? 'x' : '') + sqName(to);
      }
    }
    this.make(m);
    if (this.inCheck()) s += this.legal().length ? '+' : '#';
    this.unmake();
    return s;
  };
  Pos.prototype.findMove = function (from, to, promo) {
    for (const m of this.legal()) if (FROM(m) === from && TO(m) === to && (!PROMO(m) || PROMO(m) === (promo || 5))) return m;
    return 0;
  };
  // ---- evaluation ----
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  const PST = {
    1: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    2: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    3: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    4: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    5: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    6: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    7: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]
  };
  Pos.prototype.evaluate = function () {
    const b = this.b; let mg = 0, phase = 0;
    for (let s = 0; s < 64; s++) { const p = b[s]; if (!p) continue; const t = p > 0 ? p : -p; if (t >= 2 && t <= 5) phase += VAL[t]; }
    const end = phase <= 1300;
    for (let s = 0; s < 64; s++) {
      const p = b[s]; if (!p) continue;
      const t = p > 0 ? p : -p, r = s >> 3, f = s & 7;
      const idx = p > 0 ? (7 - r) * 8 + f : r * 8 + f;
      const tab = t === K && end ? PST[7] : PST[t];
      const v = VAL[t] + tab[idx];
      mg += p > 0 ? v : -v;
    }
    // bishop pair
    let wb = 0, bb = 0; for (let s = 0; s < 64; s++) { if (b[s] === B) wb++; else if (b[s] === -B) bb++; }
    if (wb >= 2) mg += 30; if (bb >= 2) mg -= 30;
    // in a won endgame push the losing king to the edge
    if (end && Math.abs(mg) > 300) {
      const lose = mg > 0 ? this.k[1] : this.k[0], win = mg > 0 ? this.k[0] : this.k[1];
      const cr = lose >> 3, cf = lose & 7;
      const edge = Math.max(3 - cr, cr - 4) + Math.max(3 - cf, cf - 4);
      const dist = Math.abs((lose >> 3) - (win >> 3)) + Math.abs((lose & 7) - (win & 7));
      const bonus = edge * 12 + (14 - dist) * 6;
      mg += mg > 0 ? bonus : -bonus;
    }
    return mg * this.turn;
  };
  // ---- search ----
  const MATE = 100000, INF = 1000000;
  const TTSIZE = 1 << 18, TTM = TTSIZE - 1;
  const TTk = new Int32Array(TTSIZE), TTd = new Int8Array(TTSIZE), TTf = new Int8Array(TTSIZE), TTs = new Int32Array(TTSIZE), TTm = new Int32Array(TTSIZE);
  let nodes = 0, stopAt = 0, aborted = false, killers = [], hist = new Int32Array(64 * 64);
  function orderScore(pos, m, ttm, ply) {
    if (m === ttm) return 1e7;
    const b = pos.b, to = TO(m), cap = FLAG(m) === 2 ? 1 : Math.abs(b[to]), att = Math.abs(b[FROM(m)]);
    if (cap) return 1e6 + VAL[cap] * 10 - VAL[att] / 10;
    if (PROMO(m)) return 9e5;
    const k = killers[ply]; if (k && (k[0] === m || k[1] === m)) return 8e5;
    return hist[FROM(m) * 64 + to];
  }
  function sortMoves(pos, ms, ttm, ply) {
    const sc = ms.map(m => orderScore(pos, m, ttm, ply));
    const idx = ms.map((_, i) => i).sort((a, b) => sc[b] - sc[a]);
    return idx.map(i => ms[i]);
  }
  function qs(pos, alpha, beta, ply, qd) {
    nodes++;
    if ((nodes & 2047) === 0 && Date.now() > stopAt) aborted = true;
    if (aborted) return 0;
    const stand = pos.evaluate();
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (qd > 8) return stand;
    const me = pos.turn;
    const ms = sortMoves(pos, pos.gen([], true), 0, 63);
    for (const m of ms) {
      pos.make(m);
      if (pos.attacked(pos.k[me > 0 ? 0 : 1], -me)) { pos.unmake(); continue; }
      const sc = -qs(pos, -beta, -alpha, ply + 1, qd + 1);
      pos.unmake();
      if (aborted) return 0;
      if (sc >= beta) return sc;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }
  function negamax(pos, depth, alpha, beta, ply) {
    if (ply > 0) {
      if (pos.half >= 100 || pos.repeated()) return 0;
    }
    const check = pos.inCheck();
    if (check) depth++;
    if (depth <= 0) return qs(pos, alpha, beta, ply, 0);
    nodes++;
    if ((nodes & 2047) === 0 && Date.now() > stopAt) aborted = true;
    if (aborted) return 0;
    const ti = pos.h1 & TTM; let ttm = 0;
    if (TTk[ti] === pos.h2) {
      ttm = TTm[ti];
      if (ply > 0 && TTd[ti] >= depth) {
        let s = TTs[ti]; if (s > MATE - 1000) s -= ply; else if (s < -MATE + 1000) s += ply;
        const fl = TTf[ti];
        if (fl === 0) return s;
        if (fl === 1 && s >= beta) return s;
        if (fl === 2 && s <= alpha) return s;
      }
    }
    const me = pos.turn, a0 = alpha;
    const ms = sortMoves(pos, pos.gen([], false), ttm, ply);
    let best = -INF, bestM = 0, legalN = 0;
    for (const m of ms) {
      pos.make(m);
      if (pos.attacked(pos.k[me > 0 ? 0 : 1], -me)) { pos.unmake(); continue; }
      legalN++;
      const sc = -negamax(pos, depth - 1, -beta, -alpha, ply + 1);
      pos.unmake();
      if (aborted) return 0;
      if (sc > best) { best = sc; bestM = m; }
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) {
        const quiet = !pos.b[TO(m)] && FLAG(m) !== 2 && !PROMO(m);
        if (quiet) { const k = killers[ply] || (killers[ply] = [0, 0]); if (k[0] !== m) { k[1] = k[0]; k[0] = m; } hist[FROM(m) * 64 + TO(m)] += depth * depth; }
        break;
      }
    }
    if (!legalN) return check ? -MATE + ply : 0;
    let st = best; if (st > MATE - 1000) st += ply; else if (st < -MATE + 1000) st -= ply;
    TTk[ti] = pos.h2; TTd[ti] = depth; TTs[ti] = st; TTm[ti] = bestM;
    TTf[ti] = best <= a0 ? 2 : best >= beta ? 1 : 0;
    return best;
  }
  // opts: {depth, time, noise, blunder}
  function search(pos, opts) {
    opts = opts || {};
    const maxD = opts.depth || 4, time = opts.time || 1500;
    nodes = 0; aborted = false; stopAt = Date.now() + time; killers = []; hist = new Int32Array(64 * 64);
    const root = pos.legal();
    if (!root.length) return { move: 0, score: pos.inCheck() ? -MATE : 0, depth: 0, nodes: 0 };
    if (root.length === 1) return { move: root[0], score: 0, depth: 0, nodes: 0 };
    if (opts.blunder && Math.random() < opts.blunder) {
      return { move: root[Math.floor(Math.random() * root.length)], score: 0, depth: 0, nodes: 0, random: true };
    }
    if (opts.noise) {
      // score every root move exactly, then pick with noise (weak levels)
      const d = Math.max(1, maxD);
      stopAt = Date.now() + Math.max(time, 4000);
      let bestM = root[0], bestS = -INF, sb = -INF, sm = root[0];
      for (const m of root) {
        pos.make(m);
        const s = -negamax(pos, d - 1, -INF, INF, 1);
        pos.unmake();
        const noisy = s + (Math.random() * 2 - 1) * opts.noise;
        if (noisy > bestS) { bestS = noisy; bestM = m; }
        if (s > sb) { sb = s; sm = m; }
        if (aborted) break;
      }
      // never miss a mate in one, even when weak
      if (sb > MATE - 10) bestM = sm;
      return { move: bestM, score: sb, depth: d, nodes };
    }
    let bestM = root[0], bestS = 0, done = 0;
    let order = root.slice();
    for (let d = 1; d <= maxD; d++) {
      let alpha = -INF, beta = INF, curM = 0, curS = -INF;
      const sc = [];
      for (const m of order) {
        pos.make(m);
        const s = -negamax(pos, d - 1, -beta, -alpha, 1);
        pos.unmake();
        if (aborted) break;
        sc.push([m, s]);
        if (s > curS) { curS = s; curM = m; }
        if (s > alpha) alpha = s;
      }
      if (aborted && !curM) break;
      if (curM) { bestM = curM; bestS = curS; done = d; }
      if (aborted) break;
      order = [curM, ...order.filter(m => m !== curM)];
      if (Math.abs(curS) > MATE - 1000) break;
      if (Date.now() > stopAt - time * 0.45 && d >= 2) break; // next depth would not finish
    }
    return { move: bestM, score: bestS, depth: done, nodes };
  }
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  function fromFen(f) { return new Pos().load(f || START); }
  return { Pos, fromFen, search, START, FROM, TO, PROMO, FLAG, sqName, MATE, P, N, B, R, Q, K };
}
if (typeof window !== 'undefined') window.Engine = RUQAA_ENGINE();
if (typeof module !== 'undefined') module.exports = RUQAA_ENGINE;
