// Zombie Detour: the live connection of a party. Each side keeps one small "latest state"; this sends it and holds everyone else's.
// Connections are cut every few minutes by the host, so it reconnects by itself.
const Room = (() => {
  const EVERY = 70, KEEP = 2500, GONE = 9000;
  async function join(name) {
    const id = crypto.randomUUID(), g = Date.now(), peers = new Map(), url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws?room=${encodeURIComponent(name)}&id=${id}`;
    let mine = {}, n = 0, ws = null, dead = false, dirty = false, last = 0, wait = 400, self = { peer: id, presence: mine, sameTab: true, isMe: true, kind: 'viewer' };
    const flush = () => { if (!ws || ws.readyState !== 1) return; dirty = false; last = Date.now(); ws.send(JSON.stringify({ n: ++n, g, p: mine })); };
    const open = first => new Promise((ok, no) => {
      const s = ws = new WebSocket(url), late = setTimeout(() => s.close(), 9000);
      s.onopen = () => { clearTimeout(late); wait = 400; flush(); ok(); };
      s.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.hi) return flush();
        if (m.bye) return void peers.delete(m.bye);
        if (typeof m.id !== 'string' || m.id === id || !m.p || typeof m.p !== 'object') return;
        const o = peers.get(m.id); if (o && m.n <= o.n) { o.at = Date.now(); return; }
        peers.set(m.id, { n: m.n, at: Date.now(), peer: m.id, presence: m.p, sameTab: false, isMe: false, kind: 'viewer' });
      };
      s.onclose = () => { clearTimeout(late); if (first) { first = false; if (s.readyState === 3 && n === 0) { dead = true; clearInterval(iv); return no(new Error('closed')); } } if (!dead && ws === s) { setTimeout(() => { if (!dead) open(false).catch(() => {}); }, wait); wait = Math.min(8000, wait * 2); } };
      s.onerror = () => {};
    });
    const iv = setInterval(() => { const t = Date.now(); if (dirty || t - last > KEEP) flush(); for (const [k, p] of peers) if (t - p.at > GONE) peers.delete(k); }, EVERY);
    await open(true);
    return {
      name, peers: () => [self, ...peers.values()], connected: () => !!ws && ws.readyState === 1,
      async presence(patch) { const x = { ...mine }; for (const k in patch) patch[k] === null || patch[k] === undefined ? delete x[k] : x[k] = patch[k]; mine = x; self = { ...self, presence: x }; dirty = true; if (Date.now() - last >= EVERY) flush(); },
      async leave() { flush(); dead = true; clearInterval(iv); const s = ws; setTimeout(() => s?.close(), 50); },
    };
  }
  return { join };
})();

// saving a picture: the share sheet on phones, a normal download elsewhere
const saveFile = (() => {
  const f = async (name, blob) => {
    const file = new File([blob], name, { type: blob.type });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
    const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); return true;
  };
  f.ready = () => true; return f;
})();
