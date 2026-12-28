// Zombie Detour: the rules. No drawing, no network, no clock, no Math.random.
// Both players run this same code on the same list of commands, so both boards always match.
// Positions are whole thousandths of a square; 30 ticks = 1 second.
const Sim = (() => {
  // the street is COLS long at first and GROW longer with each expansion. Squares are numbered row * WIDE + column
  const COLS = 20, GROW = 10, GROWS = 2, WIDE = COLS + GROW * GROWS, ROWS = 9, GATE = 4, TPS = 30, MAXLV = 8, COOP_HP = 2;
  const ENTRY = GATE * WIDE;

  // rng range, dmg per hit, cd ticks between hits, from = round it appears in the tray
  const TOWERS = [
    { key: 'popper', name: 'Popper', cost: 5, up: 5, rng: 1800, dmg: 5, cd: 15, gnd: 1, air: 1, from: 0, tip: 'Cheap and quick. Hits walkers and flyers.' },
    { key: 'slusher', name: 'Slusher', cost: 10, up: 10, rng: 1900, dmg: 2, cd: 24, gnd: 1, air: 1, from: 0, tip: 'Slows zombies down. Upgrades slow more of them.' },
    { key: 'lamp', name: 'Floodlight', cost: 15, up: 10, rng: 3500, dmg: 0, cd: 30, gnd: 0, air: 0, from: 0, tip: 'Reveals ghosts. Anything in its light takes extra damage.' },
    { key: 'rack', name: 'Bottle rack', cost: 30, up: 30, rng: 3600, dmg: 34, cd: 24, gnd: 0, air: 1, from: 2, tip: 'Four rockets at once, for flyers only.' },
    { key: 'mortar', name: 'Mailbox mortar', cost: 40, up: 40, rng: 3600, dmg: 46, cd: 60, gnd: 1, air: 0, splash: 900, from: 2, tip: 'Long range and a blast. Beats frost zombies.' },
    { key: 'grill', name: 'Grill', cost: 100, up: 100, rng: 2100, dmg: 16, cd: 8, gnd: 1, air: 0, splash: 750, from: 4, tip: 'Burns groups up close. Frost only slows it down.' },
    { key: 'jump', name: 'Jump starter', cost: 120, up: 120, rng: 3000, dmg: 95, cd: 32, gnd: 1, air: 1, from: 7, tip: 'Lightning that leaps to four targets.' },
    { key: 'glow', name: 'Glow barrel', cost: 150, up: 150, rng: 1900, dmg: 26, cd: 15, gnd: 1, air: 0, from: 10, tip: 'Hurts everything walking near it, all at once.' },
    { key: 'laser', name: 'Laser cannon', cost: 400, up: 400, rng: 3200, dmg: 1500, cd: 120, gnd: 0, air: 1, from: 50, tip: 'One slow, huge beam across the whole street. It goes through every flyer on its way.' },
  ];
  // v thousandths of a square per tick, pay to each player, pts to the team score
  const FOES = [
    { key: 'shuffler', name: 'Shuffler', hp: 14, v: 30, pay: 1, pts: 2 },
    { key: 'chonk', name: 'Chonk', hp: 26, v: 25, pay: 1, pts: 3 },
    { key: 'parcel', name: 'Parcel', hp: 24, v: 30, pay: 2, pts: 3 },
    { key: 'jogger', name: 'Jogger', hp: 28, v: 54, pay: 2, pts: 8 },
    { key: 'diver', name: 'Diver', hp: 70, v: 22, pay: 3, pts: 9 },
    { key: 'ghost', name: 'Ghost', hp: 26, v: 27, pay: 1, pts: 6 },
    { key: 'beanpole', name: 'Beanpole', hp: 26, v: 36, pay: 2, pts: 4 },
    { key: 'frost', name: 'Frostbite', hp: 90, v: 21, pay: 3, pts: 12 },
    { key: 'pigeon', name: 'Pigeon', hp: 24, v: 34, pay: 2, pts: 6, air: 1 },
    { key: 'mayor', name: 'The Mayor', hp: 700, v: 15, pay: 25, pts: 100, hurt: 5 },
  ];
  const G = 5, F = 7, B = 8, M = 9;
  const EARLY = [[], [[0, 1]], [[1, 1]], [[2, 1]], [[3, 1]], [[2, 1]], [[4, 1]], [[G, 1]], [[2, 2]], [[4, 1]], [[6, 2]],
    [[0, 1], [1, 2]], [[2, 3]], [[3, 1]], [[F, 1]], [[3, 2]], [[4, 2], [0, 2]], [[6, 4]], [[B, 3]]];
  // mutations: from round 101 a new one arrives every 25 rounds. One is active at a time, two from round 201, three from 301; the oldest leaves
  const MUTS = [
    { key: 'flock', name: 'Split flock', tip: 'Pigeons fly in two lines, one on each side. Cover both.' },
    { key: 'shield', name: 'Bodyguards', tip: 'The Mayor has a shield that stops a number of hits, however strong. Fast gadgets like Poppers break it.' },
    { key: 'rubber', name: 'Rubber boots', tip: 'Jump starters do half damage.' },
    { key: 'wet', name: 'Wet coats', tip: 'Grills and Glow barrels do half damage.' },
    { key: 'sprint', name: 'Energy drinks', tip: 'Walking zombies are 25% faster, with a little less health.' },
    { key: 'regrow', name: 'Regrowth', tip: 'Walking zombies heal over time, except while they burn. Grills stop it.' },
    { key: 'split', name: 'Leftovers', tip: 'Chonks and Parcels leave two Shufflers behind. Area damage helps.' },
    { key: 'horde', name: 'Block party', tip: 'A third more zombies, each a little weaker.' },
  ];
  const HELP = { 7: 2, 14: 4, 18: 3 }; // round: tower you are topped up to afford

  const noise = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 77, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x27d4eb2f); return (h ^ (h >>> 13)) >>> 0; };

  function wave(seed, n) { // list of [kind, count]
    if (n < EARLY.length) return EARLY[n];
    const c = Math.min(36, 5 + Math.floor((n - 18) * 0.42)), half = Math.ceil(c / 2), pool = [0, 1, 2, 3, 4, 6];
    const a = pool[noise(seed, n) % 6], b = pool[noise(seed, n + 5000) % 6];
    if (n % 25 === 0) return [[M, 1], [a, half]];
    if (n % 14 === 0) return [[F, Math.ceil(c / 3)], [a, half]];
    if (n % 7 === 0) return [[G, half], [a, half]];
    if (n % 9 === 0 || (n > 30 && n % 9 === 5)) return [[B, Math.ceil(c * 0.7)]];
    return a === b ? [[a, c]] : [[a, half], [b, c - half]];
  }
  function hpMul(n) { let m = 1 + 0.03 * n + 0.0042 * n * n; for (let i = 30; i < n; i++) m *= i < 60 ? 1.022 : i < 200 ? 1.03 : 1.01; return m; }
  function muts(seed, n) { // indexes into MUTS that are active in round n
    if (n < 101) return [];
    const o = MUTS.map((_, i) => i); for (let i = o.length - 1; i > 0; i--) { const j = noise(seed, 9000 + i) % (i + 1); [o[i], o[j]] = [o[j], o[i]]; }
    const e = Math.floor((n - 101) / 25), L = []; for (let i = 0; i < Math.min(3, Math.floor((n - 1) / 100)) && i <= e; i++) L.push(o[(e - i) % o.length]); return L;
  }
  const SHIELD = 1200;
  const payOf = (k, n) => FOES[k].pay + (n > 16 ? Math.floor((n - 6) / 12) : 0) + (n > 60 ? Math.floor((n - 60) * (n - 60) / 250) : 0);
  const bonus = n => 1 + Math.floor(n / 4); // for clearing a round, to each player
  const upCost = (k, l) => TOWERS[k].up * (1 << (l - 1));
  // runes. Bargain: each level takes 10% off everything that player builds or upgrades, for good.
  // Fury: more damage for five rounds, for the whole street: +50% the first time, 10 points more with every use
  const RUNE = { bargain: 150, bargainUp: 1.7, fury: 20, furyFor: 5, furyPct: 50, furyMore: 10, grow: [100000, 500000], trophy: 20 };
  const bargainCost = l => { let c = RUNE.bargain; for (let i = 0; i < l; i++) c *= RUNE.bargainUp; return Math.round(c / 5) * 5; };
  const furyCost = u => RUNE.fury * 2 ** Math.min(u, 40);
  const furyPct = u => RUNE.furyPct + RUNE.furyMore * Math.max(0, u - 1); // the bonus of use number u
  const off = (c, l) => { let m = c; for (let i = 0; i < l; i++) m *= 0.9; return Math.max(1, Math.round(m - 1e-6)); };
  // frost stops a gadget. Grills only slow down, less with every level, and a fully upgraded one keeps the eight squares around it at half speed
  const GRILL = 5, WARMTH = 50, grillFrost = l => 55 - 5 * l; // percent slower: 50 at level 1, 15 at level 8
  const power = l => 1 << (l - 1);
  const range = (k, l) => TOWERS[k].rng + 100 * (l - 1);

  class Game {
    constructor(np = 1, seed = 1) {
      this.s = { np, seed, t: 0, n: 0, ph: 0, tm: 5 * TPS, lives: 20, score: 0, cash: Array(np).fill(30), rb: Array(np).fill(0), fu: 0, ft: 0, tr: 0, xp: 0, xb: Array(np).fill(0), id: 1, over: 0, tw: [], en: [], pr: [], q: [] };
      this.ev = []; this.fresh();
    }
    // ph 0 = countdown before round 1, 1 = round running, 2 = short gap
    fresh() { // rebuild what follows from the state
      this.grid = new Int32Array(WIDE * ROWS);
      for (const w of this.s.tw) this.grid[w.r * WIDE + w.c] = w.i;
      this.dist = this.flow(-1); this.heat(); this.mut();
    }
    heat() { // squares next to a fully upgraded grill
      this.warm = new Uint8Array(WIDE * ROWS);
      for (const w of this.s.tw) if (w.k === GRILL && w.l >= MAXLV) for (let r = Math.max(0, w.r - 1); r <= Math.min(ROWS - 1, w.r + 1); r++) for (let c = Math.max(0, w.c - 1); c <= Math.min(WIDE - 1, w.c + 1); c++) this.warm[r * WIDE + c] = 1;
    }
    frost(w) { return w.k === GRILL ? grillFrost(w.l) : this.warm[w.r * WIDE + w.c] ? WARMTH : 100; } // how much slower frost makes this gadget, in percent
    mut() { this.mu = {}; for (const i of muts(this.s.seed, this.s.n)) this.mu[MUTS[i].key] = 1; }
    flow(block) { // walking distance to the exit; diagonals only where both sides are open
      const d = new Int32Array(WIDE * ROWS).fill(1e9), g = this.grid, C = this.cols, EXIT = GATE * WIDE + C - 1, open = i => !g[i] && i !== block;
      if (!open(EXIT)) return d;
      d[EXIT] = 0; let Q = [EXIT];
      while (Q.length) {
        const N = [];
        for (const i of Q) {
          const c = i % WIDE, r = (i - c) / WIDE, b = d[i];
          for (let k = 0; k < 8; k++) {
            const dc = DC[k], dr = DR[k], x = c + dc, y = r + dr;
            if (x < 0 || y < 0 || x >= C || y >= ROWS) continue;
            const j = y * WIDE + x; if (!open(j)) continue;
            if (k > 3 && (!open(r * WIDE + x) || !open(y * WIDE + c))) continue;
            const v = b + (k > 3 ? 14 : 10); if (v < d[j]) { d[j] = v; N.push(j); }
          }
        }
        Q = N;
      }
      return d;
    }
    why(c, r) { // reason a square cannot be built on, or ''
      if (c < 0 || r < 0 || c >= this.cols || r >= ROWS) return 'Off the road';
      const i = r * WIDE + c; if (this.grid[i]) return 'Already taken';
      for (const e of this.s.en) if (!FOES[e.k].air && ((e.c === c && e.r === r) || (Math.abs(e.x - c * 1000) < 800 && Math.abs(e.y - r * 1000) < 800))) return 'A zombie is standing there';
      const d = this.flow(i); if (d[ENTRY] >= 1e9) return 'That would block the road';
      for (const e of this.s.en) if (!FOES[e.k].air && e.c >= 0 && e.c < this.cols && d[e.r * WIDE + e.c] >= 1e9) return 'That would trap a zombie';
      return '';
    }
    tower(id) { return this.s.tw.find(w => w.i === id); }
    unlocked(k) { return this.s.n >= TOWERS[k].from; }

    get cols() { return COLS + GROW * this.s.xp; }
    grow() { return this.s.xp < GROWS ? RUNE.grow[this.s.xp] : 0; } // what each player pays for the next expansion, 0 = full size
    price(p, k) { return off(TOWERS[k].cost, this.s.rb[p] || 0); }
    upPrice(p, w) { return off(upCost(w.k, w.l), this.s.rb[p] || 0); }
    bargain(p) { return bargainCost(this.s.rb[p] || 0); }
    fury() { return furyCost(this.s.fu); }
    furyLeft() { const s = this.s; return Math.max(0, s.ft - s.n + (s.ph === 1 ? 1 : 0)); } // rounds, the running one included
    boost() { return (100 + RUNE.trophy * this.s.tr) * (this.furyLeft() ? 100 + furyPct(this.s.fu) : 100) / 100; } // damage in percent

    // commands: b build, u upgrade, s sell, g give, d bargain rune, f fury rune, e expansion rune, w start now, x a player left for good
    apply(cmd) {
      const s = this.s, [op, p, a, b, c] = cmd; if (s.over) return false;
      if (op === 'x') { if (s.np < 2) return false; const o = p; s.np = 1; s.cash = [s.cash[0] + s.cash[1]]; s.rb = [Math.max(...s.rb)]; const paid = s.xb.some(x => x); s.xb = [0]; if (paid) this.expand(); for (const w of s.tw) w.o = 0; this.ev.push(['solo', o]); return true; }
      if (op === 'w') { if (s.ph === 1) return false; s.tm = 1; return true; }
      if (!(p >= 0 && p < s.np)) return false;
      if (op === 'b') {
        const T = TOWERS[a], m = T ? this.price(p, a) : 0; if (!T || !this.unlocked(a) || s.cash[p] < m || !Number.isInteger(b) || !Number.isInteger(c) || this.why(b, c)) return false;
        s.cash[p] -= m; const w = { i: s.id++, c: b, r: c, k: a, l: 1, o: p, cd: 0, fz: 0, sp: m };
        s.tw.push(w); this.grid[c * WIDE + b] = w.i; this.dist = this.flow(-1); this.ev.push(['build', b, c]); return true;
      }
      if (op === 'u') {
        const w = this.tower(a); if (!w || w.l >= MAXLV) return false; const m = this.upPrice(p, w); if (s.cash[p] < m) return false;
        s.cash[p] -= m; w.sp += m; w.l++; this.heat(); this.ev.push(['up', w.c, w.r]); return true;
      }
      if (op === 's') {
        const w = this.tower(a); if (!w || w.o !== p) return false;
        s.cash[p] += Math.floor(w.sp * 0.6); s.tw.splice(s.tw.indexOf(w), 1); this.grid[w.r * WIDE + w.c] = 0; this.dist = this.flow(-1); this.heat(); this.ev.push(['sell', w.c, w.r]); return true;
      }
      if (op === 'd') { const m = this.bargain(p); if (s.cash[p] < m) return false; s.cash[p] -= m; s.rb[p]++; this.ev.push(['bargain', p, s.rb[p]]); return true; }
      if (op === 'f') { const m = this.fury(); if (s.cash[p] < m) return false; s.cash[p] -= m; s.fu++; s.ft = Math.max(s.ft, s.n) + RUNE.furyFor; this.ev.push(['fury', p]); return true; }
      if (op === 'e') { // everyone in the game pays a share; the street grows when all have paid
        const m = this.grow(); if (!m || s.xb[p] || s.cash[p] < m) return false; s.cash[p] -= m; s.xb[p] = 1;
        if (s.xb.every(x => x)) this.expand(); else this.ev.push(['share', p]); return true;
      }
      if (op === 'g') { if (s.np < 2 || !(a > 0) || !Number.isInteger(a) || s.cash[p] < a) return false; s.cash[p] -= a; s.cash[1 - p] += a; this.ev.push(['give', p, a]); return true; }
      return false;
    }
    expand() { const s = this.s; s.xp++; s.xb = s.xb.map(() => 0); this.dist = this.flow(-1); this.ev.push(['grow', this.cols]); }
    begin() {
      const s = this.s; s.n++; s.ph = 1; this.mut();
      const gap = s.n < 19 ? 40 : Math.max(9, 26 - Math.floor(s.n / 4)), L = wave(s.seed, s.n).map(x => [x[0], this.mu.horde && x[0] !== M ? Math.ceil(x[1] * 1.33) : x[1]]);
      let at = 0, left = L.reduce((a, x) => a + x[1], 0), j = 0;
      while (left) { const x = L[j++ % L.length]; if (x[1] > 0) { x[1]--; left--; s.q.push([at, x[0]]); at += gap; } }
      const h = HELP[s.n];
      if (h !== undefined && !s.tw.some(w => w.k === h)) for (let p = 0; p < s.np; p++) if (s.cash[p] < this.price(p, h)) { s.cash[p] = this.price(p, h); this.ev.push(['help', h]); }
      this.ev.push(['round', s.n]);
    }
    hit(e, d) {
      if (e.h <= 0) return; if (e.sh > 0) { e.sh--; return; } e.h -= Math.round(d * (100 + e.lit) * this.mul / 10000);
      if (e.h <= 0) { const s = this.s, m = payOf(e.k, s.n); if (e.k === M) { s.tr++; this.ev.push(['trophy', s.tr]); }
        if (this.mu.split && (e.k === 1 || e.k === 2)) this.born.push(e); s.score += FOES[e.k].pts + (s.n > 16 ? s.n : 0); for (let p = 0; p < s.np; p++) s.cash[p] += m; this.ev.push(['die', e.x, e.y, e.k, m]); }
    }
    step() {
      const s = this.s; if (s.over) return; s.t++; this.mul = this.boost(); this.born = [];
      if (s.ph !== 1) { if (--s.tm <= 0) this.begin(); }
      else { for (const q of s.q) q[0]--; while (s.q.length && s.q[0][0] < 0) {
        const k = s.q.shift()[1], h = Math.round(FOES[k].hp * hpMul(s.n) * (s.np > 1 ? COOP_HP : 1) * (this.mu.horde ? 0.85 : 1) * (this.mu.sprint && !FOES[k].air ? 0.9 : 1));
        s.en.push({ i: s.id++, k, x: -1000, y: (this.mu.flock && FOES[k].air ? (s.id % 2 ? GATE - 2 : GATE + 2) : GATE) * 1000, c: 0, r: GATE, h, H: h, sh: this.mu.shield && k === M ? SHIELD * s.np : 0, sl: 0, sf: 0, bn: 0, bd: 0, lit: 0 }); } }
      // light and frost
      const lamps = s.tw.filter(w => w.k === 2 && (!w.fz || this.frost(w) < 100));
      for (const e of s.en) { e.lit = 0; for (const w of lamps) { const q = range(2, w.l), dx = e.x - w.c * 1000, dy = e.y - w.r * 1000; if (dx * dx + dy * dy <= q * q) e.lit = Math.max(e.lit, w.fz ? Math.round((5 + 10 * w.l) * WARMTH / 100) : 5 + 10 * w.l); } }
      for (const w of s.tw) if (w.fz) w.fz--;
      for (const e of s.en) if (e.k === F) for (const w of s.tw) if (Math.abs(e.x - w.c * 1000) <= 1300 && Math.abs(e.y - w.r * 1000) <= 1300) w.fz = 30;
      // walk
      for (const e of s.en) {
        const f = FOES[e.k]; let v = f.v; if (this.mu.sprint && !f.air && e.k !== M) v *= 1.25; if (this.mu.regrow && !f.air && !e.bn && s.t % 30 === 0 && e.h > 0) e.h = Math.min(e.H, e.h + Math.ceil(e.H * 0.006)); if (e.sl) { e.sl--; v = v * (100 - e.sf) / 100; }
        if (e.bn) { e.bn--; if (e.bn % 6 === 0) this.hit(e, e.bd); if (e.h <= 0) continue; }
        if (f.air) { e.x = Math.round(e.x + v); if (e.x >= this.cols * 1000) e.out = 1; continue; }
        while (v > 0.5) {
          const dx = e.c * 1000 - e.x, dy = e.r * 1000 - e.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d > v) { e.x = Math.round(e.x + dx * v / d); e.y = Math.round(e.y + dy * v / d); break; }
          e.x = e.c * 1000; e.y = e.r * 1000; v -= d;
          if (e.c >= this.cols) { e.out = 1; break; }
          if (e.c === this.cols - 1 && e.r === GATE) { e.c = this.cols; continue; }
          let best = 1e9, bc = e.c, br = e.r;
          for (let k = 0; k < 8; k++) {
            const x = e.c + DC[k], y = e.r + DR[k]; if (x < 0 || y < 0 || x >= this.cols || y >= ROWS || this.grid[y * WIDE + x]) continue;
            if (k > 3 && (this.grid[e.r * WIDE + x] || this.grid[y * WIDE + e.c])) continue;
            const q = this.dist[y * WIDE + x] + (k > 3 ? 14 : 10); if (q < best) { best = q; bc = x; br = y; }
          }
          if (best >= 1e9) break; e.c = bc; e.r = br;
        }
      }
      for (const e of s.en) if (e.out && e.h > 0) { s.lives -= FOES[e.k].hurt || 1; this.ev.push(['leak', e.y]); }
      s.en = s.en.filter(e => e.h > 0 && !e.out);
      // shots in the air
      for (const p of s.pr) { p[0]--; const e = s.en.find(e => e.i === p[1]); if (e) { p[2] = e.x; p[3] = e.y; }
        if (p[0] <= 0) { this.ev.push(['boom', p[2], p[3], p[5]]);
          if (p[5]) { for (const o of s.en) if (!FOES[o.k].air && this.seen(o) && near(o, p[2], p[3], p[5])) this.hit(o, p[4]); } else if (e) this.hit(e, p[4]); } }
      s.pr = s.pr.filter(p => p[0] > 0);
      // towers
      for (const e of s.en) e.go = FOES[e.k].air ? (this.cols * 1000 - e.x) / 100 : (e.c >= this.cols || e.c < 0 ? 0 : this.dist[e.r * WIDE + e.c]) + (Math.abs(e.x - e.c * 1000) + Math.abs(e.y - e.r * 1000)) / 100;
      for (const w of s.tw) {
        if (w.fz) { const v = 100 - this.frost(w); if (Math.floor(s.t * v / 100) === Math.floor((s.t - 1) * v / 100)) continue; } // a slowed gadget sits out some ticks
        if (w.cd > 0) w.cd--; if (w.cd > 0 || w.k === 2) continue;
        const T = TOWERS[w.k], q = range(w.k, w.l), wx = w.c * 1000, wy = w.r * 1000, D = Math.round(T.dmg * power(w.l) * ((this.mu.rubber && w.k === 6) || (this.mu.wet && (w.k === 5 || w.k === 7)) ? 0.5 : 1));
        const can = [];
        for (const e of s.en) if (e.h > 0 && (FOES[e.k].air ? T.air : T.gnd) && this.seen(e) && near(e, wx, wy, q)) can.push(e);
        if (!can.length) continue;
        can.sort((a, b) => a.go - b.go || a.i - b.i); const e = can[0]; w.cd = T.cd;
        if (w.k === 0) { this.ev.push(['shot', w.i, e.x, e.y]); this.hit(e, D); }
        else if (w.k === 1) {
          const L = can.filter(e => e.sl < 12).concat(can.filter(e => e.sl >= 12)).slice(0, w.l);
          for (const o of L) { o.sl = 50; o.sf = Math.max(o.sl ? o.sf : 0, (o.k === M ? 20 : 40) + 4 * w.l); this.ev.push(['slush', w.i, o.x, o.y]); this.hit(o, D); }
        } else if (w.k === 3) { for (const o of can.slice(0, 4)) { s.pr.push([9, o.i, o.x, o.y, D, 0]); this.ev.push(['rocket', w.i, o.x, o.y]); } }
        else if (w.k === 4) { this.ev.push(['lob', w.i, e.x, e.y]); s.pr.push([15, e.i, e.x, e.y, D, T.splash + 60 * (w.l - 1)]); }
        else if (w.k === 5) { this.ev.push(['fire', w.i, e.x, e.y]); for (const o of can) if (near(o, e.x, e.y, T.splash)) { o.bn = 60; o.bd = Math.max(o.bd, Math.round(D / 4)); this.hit(o, D); } }
        else if (w.k === 6) { const L = [w.i, e.x, e.y]; let from = e; const done = [e]; this.hit(e, D);
          for (let j = 0; j < 3; j++) { const o = s.en.find(o => o.h > 0 && !done.includes(o) && this.seen(o) && near(o, from.x, from.y, 1800)); if (!o) break; done.push(o); L.push(o.x, o.y); this.hit(o, Math.round(D * 0.7)); from = o; }
          this.ev.push(['zap', ...L]); }
        else if (w.k === 8) { // from the cannon, through the target, to the edge of the street
          const dx = e.x - wx, dy = e.y - wy, m = Math.sqrt(dx * dx + dy * dy) || 1;
          for (const o of s.en) if (o.h > 0 && FOES[o.k].air) { const ax = o.x - wx, ay = o.y - wy; if ((ax * dx + ay * dy) / m > -400 && Math.abs(ax * dy - ay * dx) / m <= 450) this.hit(o, D); }
          this.ev.push(['beam', w.i, e.x, e.y]);
        }
        else if (w.k === 7) { this.ev.push(['glow', w.i]); for (const o of can) this.hit(o, D); }
      }
      s.en = s.en.filter(e => e.h > 0);
      for (const e of this.born) for (let j = 0; j < 2; j++) { const h = Math.max(1, Math.round(e.H * 0.3)); s.en.push({ i: s.id++, k: 0, x: e.x, y: e.y, c: e.c, r: e.r, h, H: h, sh: 0, sl: j ? 24 : 0, sf: j ? 40 : 0, bn: 0, bd: 0, lit: 0 }); }
      if (s.lives <= 0) { s.lives = 0; s.over = 1; this.ev.push(['over']); return; }
      if (s.ph === 1 && !s.q.length && !s.en.length) { s.ph = 2; s.tm = 2 * TPS; s.pr = []; const m = bonus(s.n); for (let p = 0; p < s.np; p++) s.cash[p] += m; this.ev.push(['clear', s.n, m]); }
    }
    seen(e) { return e.k !== G || e.lit > 0; }

    pack() { const s = this.s; return JSON.stringify([6, s.np, s.seed, s.t, s.n, s.ph, s.tm, s.lives, s.score, s.cash, s.id, s.over,
      s.tw.map(w => [w.i, w.c, w.r, w.k, w.l, w.o, w.cd, w.fz, w.sp]), s.en.map(e => [e.i, e.k, e.x, e.y, e.c, e.r, e.h, e.H, e.sl, e.sf, e.bn, e.bd, e.lit, e.sh]), s.pr, s.q, s.rb, s.fu, s.ft, s.tr, s.xp, s.xb]); }
    static unpack(text) {
      const a = JSON.parse(text); if (a[0] < 3 || a[0] > 6) throw new Error('old save'); const g = new Game(a[1], a[2]);
      const [, np, seed, t, n, ph, tm, lives, score, cash, id, over, tw, en, pr, q] = a;
      // saves from before the runes: no runes yet, and a trophy for every Mayor already met
      const [rb, fu, ft, tr, xp = 0, xb = Array(np).fill(0)] = a[0] >= 4 ? a.slice(16) : [Array(np).fill(0), 0, 0, Math.floor((ph === 1 ? n - 1 : n) / 25)];
      g.s = { np, seed, t, n, ph, tm, lives, score, cash, id, over, pr, q, rb, fu, ft, tr, xp, xb,
        tw: tw.map(([i, c, r, k, l, o, cd, fz, sp]) => ({ i, c, r, k, l, o, cd, fz, sp })),
        en: en.map(([i, k, x, y, c, r, h, H, sl, sf, bn, bd, lit, sh = 0]) => ({ i, k, x, y, c, r, h, H, sl, sf, bn, bd, lit, sh })) };
      g.fresh(); return g;
    }
    hash() { const p = this.pack(); let h = 7; for (let i = 0; i < p.length; i++) h = Math.imul(h, 31) + p.charCodeAt(i) | 0; return h; }
  }
  // rounds until a kind of zombie shows up, looking ahead at most `far`
  const until = (seed, n, k, far) => { for (let i = 1; i <= far; i++) if (wave(seed, n + i).some(x => x[0] === k)) return i; return 0; };
  const DC = [1, 0, 0, -1, 1, 1, -1, -1], DR = [0, -1, 1, 0, -1, 1, -1, 1];
  const near = (e, x, y, q) => { const dx = e.x - x, dy = e.y - y; return dx * dx + dy * dy <= q * q; };
  return { Game, TOWERS, FOES, COLS, WIDE, ROWS, GATE, TPS, MAXLV, HELP, wave, upCost, range, until, RUNE, MUTS, muts, furyPct, grillFrost, WARMTH };
})();
if (typeof module !== 'undefined') module.exports = Sim;
