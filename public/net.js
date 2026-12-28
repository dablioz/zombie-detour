// Zombie Detour: two players over the page's live room.
// The host runs the game. Everything travels as presence (each side's latest state), so lost messages heal by themselves:
//   host  -> clock T, numbered commands the guest has not confirmed yet, a full snapshot in pieces when asked
//   guest -> last command confirmed, its own numbered requests, and "send me a snapshot"
const Net = (() => {
  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ', LOG = 40, PIECE = 2200;
  const newCode = () => { const b = crypto.getRandomValues(new Uint8Array(4)); return [...b].map(x => ABC[x % ABC.length]).join(''); };
  const clean = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  const num = x => typeof x === 'number' && Number.isFinite(x);

  class Party {
    constructor(ch, own, code, host, name) { Object.assign(this, { ch, own, code, host, name, log: [], seq: 0, base: 0, last: {}, them: null, gone: 0, cq: [], cn: 0, rq: null, bits: [], ac: 0, inbox: [], T: 0, gid: 0, snap: null }); }
    static async open(code, host, name) {
      const room = Room;
      let ch, own = true;
      try { ch = await room.join('party-' + code.toLowerCase()); }
      catch (e) { if (e && (e.code === 'not_permitted' || e.code === 'capability_removed')) { ch = room; own = false; } else throw e; }
      const p = new Party(ch, own, code, host, name); p.say({ p: code, r: host ? 'h' : 'g', nm: name }); return p;
    }
    say(o) { this.ch.presence(o).catch(() => {}); }
    others(role) { return this.ch.peers().filter(x => !x.sameTab && x.kind !== 'agent' && x.presence && x.presence.p === this.code && x.presence.r === role); }
    // the one other player; keeps the same person while they are here
    find() {
      const L = this.others(this.host ? 'g' : 'h'), now = L.find(x => this.them && x.peer === this.them.peer) || L[0] || null;
      if (now) { this.gone = 0; if (!this.them || this.them.peer !== now.peer) this.snap = null; this.them = now; } else if (this.them && !this.gone) this.gone = Date.now();
      return now;
    }
    away() { return this.gone ? Date.now() - this.gone : 0; }
    close() { this.say({ p: null, r: null, lg: null, sn: null, cq: null, cu: null, T: null, ph: null }); if (this.own) this.ch.leave().catch(() => {}); }

    // ---- host
    start(gid) { this.gid = gid; this.log = []; this.seq = 0; this.snap = null; }
    record(tick, cmd) { this.log.push([++this.seq, tick, ...cmd]); if (this.log.length > 4000) this.log.splice(0, 1000); }
    requests() { // new requests from the guest, each once
      const t = this.them; if (!t) return []; const q = t.presence.cq, L = []; if (!Array.isArray(q)) return L;
      let n = this.last[t.peer] || 0;
      for (const c of q) if (Array.isArray(c) && num(c[0]) && c[0] > n) { n = c[0]; L.push(c.slice(1, 6)); }
      this.last[t.peer] = n; return L;
    }
    sendHost(game, more) {
      const t = this.them, o = { ph: game ? 'play' : 'lobby', gid: this.gid, ...more };
      o.sn = null; o.lg = null;
      if (t && game) {
        const g = t.presence; o.ak = [t.peer, this.last[t.peer] || 0]; o.T = game.s.t;
        const rq = Array.isArray(g.rq) && num(g.rq[0]) && num(g.rq[1]) ? g.rq : null;
        if (rq) {
          if (!this.snap || this.snap.id !== rq[0]) this.snap = { id: rq[0], text: game.pack(), seq: this.seq };
          const n = Math.ceil(this.snap.text.length / PIECE), i = Math.max(0, Math.min(n - 1, rq[1] | 0));
          o.sn = [this.snap.id, i, n, this.snap.text.slice(i * PIECE, (i + 1) * PIECE), this.snap.seq, this.gid];
        } else if (this.snap && num(g.ac)) {
          const from = Math.max(g.ac, this.snap.seq), L = this.log.filter(x => x[0] > from);
          o.lg = L.slice(0, LOG); if (L.length > LOG) o.T = L[LOG][1];
        }
      }
      this.say(o);
    }

    // ---- guest
    ask(cmd) { this.cq.push([++this.cn, ...cmd]); if (this.cq.length > 30) this.cq.shift(); }
    resync() { this.rq = [++this.rid || (this.rid = Date.now() % 1e6), 0]; this.bits = []; this.inbox = []; }
    readHost() { // returns a snapshot text when one has fully arrived
      const h = this.them && this.them.presence; if (!h || h.ph !== 'play') return null;
      if (Array.isArray(h.ak) && num(h.ak[1])) { const me = this.ch.peers().find(x => x.sameTab); if (me && h.ak[0] === me.peer) this.cq = this.cq.filter(c => c[0] > h.ak[1]); }
      if (h.gid !== this.gid) { this.gid = h.gid; this.resync(); }
      const sn = h.sn;
      if (this.rq) {
        if (Array.isArray(sn) && sn[0] === this.rq[0] && sn[1] === this.bits.length && typeof sn[3] === 'string') {
          this.bits.push(sn[3]); this.rq = [this.rq[0], this.bits.length];
          if (this.bits.length >= sn[2]) { const text = this.bits.join(''); this.rq = null; this.bits = []; this.ac = sn[4]; this.T = 0; return text; }
        }
        return null;
      }
      if (Array.isArray(h.lg)) for (const c of h.lg) if (Array.isArray(c) && c[0] === this.ac + 1) { this.ac++; this.inbox.push(c); }
      // the clock only counts once every command before it is here
      const top = Array.isArray(h.lg) && h.lg.length ? h.lg[h.lg.length - 1][0] : this.ac; if (num(h.T) && top <= this.ac && Array.isArray(h.lg)) this.T = Math.max(this.T, h.T);
      return null;
    }
    sendGuest(more) { this.say({ ac: this.ac, rq: this.rq, cq: this.cq.length ? this.cq.slice(0, 20) : null, ...more }); }
  }
  return { Party, newCode, clean };
})();
