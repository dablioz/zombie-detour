// Zombie Detour: screens, drawing loop, input and sound.
{
const $ = id => document.getElementById(id), { TOWERS, FOES, COLS, WIDE, ROWS, GATE, MAXLV } = Sim;
const store = { get(k) { try { return JSON.parse(localStorage.getItem('zd-' + k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem('zd-' + k) : localStorage.setItem('zd-' + k, JSON.stringify(v)); } catch {} } };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let game = null, mode = 'solo', me = 0, party = null, names = ['You', ''], speed = 1, paused = false, waiting = false;
let pick = -1, sel = 0, hover = null, drag = null, acc = 0, fx = [], aim = new Map(), noteT = 0, savedRound = -1, hashes = {}, pending = [], best = store.get('best') || {}, ended = false, joinTimer = 0, resumeSnap = null, shake = 0;
const show = v => { for (const i of ['menu', 'lobby', 'game']) $(i).hidden = i !== v; $('over').hidden = true; if (v === 'game') { size(); $('board').focus({ preventScroll: true }); } if (v === 'menu') { leaveFull(); menu(); } };
const note = (t, ms = 3800) => { $('note').textContent = t; noteT = performance.now() + ms; };

// ---------- sound: a few short synth blips, only after a click
let ac = null, mute = !!store.get('mute'), lastS = {};
function blip(f, d = .08, type = 'square', v = .04, to = f) { if (mute || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); }
const S = { shot: () => blip(520, .05, 'square', .015, 260), slush: () => blip(900, .07, 'sine', .02, 1300), lob: () => blip(160, .12, 'triangle', .06, 70), rocket: () => blip(300, .2, 'sawtooth', .02, 900), boom: () => blip(110, .25, 'sawtooth', .05, 35), zap: () => blip(1400, .1, 'sawtooth', .025, 200), die: () => blip(240, .14, 'triangle', .05, 90), build: () => { blip(330, .06); blip(495, .1); }, up: () => { blip(440, .08); blip(880, .14); }, sell: () => blip(400, .12, 'square', .03, 200), leak: () => blip(200, .4, 'sawtooth', .07, 60), round: () => blip(392, .18, 'triangle', .06, 523), over: () => blip(220, 1, 'sawtooth', .07, 45), beam: () => { blip(1800, .35, 'sawtooth', .035, 180); blip(90, .4, 'square', .03, 50); }, help: () => blip(660, .25, 'sine', .06, 990), no: () => blip(130, .1, 'square', .03) };
const play = k => { const t = performance.now(); if (!S[k] || t - (lastS[k] || 0) < 60) return; lastS[k] = t; S[k](); };
addEventListener('pointerdown', () => { try { ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume(); } catch {} }, true);

// ---------- menu
function menu() {
  const sv = store.get('save'); let r = 0; try { r = sv ? JSON.parse(sv.snap)[4] : 0; } catch {}
  $('resume').hidden = !r; if (r) $('resume').textContent = sv.m === 'party' ? `Reopen party ${sv.code}, round ${r}` : `Continue solo, round ${r}`;
  $('mute').classList.toggle('off', mute); $('mute').title = mute ? 'Turn sound on' : 'Turn sound off'; $('mute').setAttribute('aria-label', $('mute').title); $('err').textContent = ''; scene();
}
function scene() {
  const c = $('scene'), w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w) return; c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.scale(d, d);
  const R = (y, hh, f) => { x.fillStyle = f; x.fillRect(0, y, w, hh); }, g = h * .3;
  x.fillStyle = '#f2a81b'; for (let i = -1; i < w / 90 + 1; i++) { const H = 34 + (i * 53 % 47 + 47) % 47, y = g - H * (h / 330); x.fillRect(i * 90 + 8, y, 74, H + 40); x.beginPath(); x.moveTo(i * 90, y); x.lineTo(i * 90 + 45, y - 18); x.lineTo(i * 90 + 90, y); x.fill(); x.fillStyle = '#ffd95e'; x.fillRect(i * 90 + 24, y + 12, 13, 15); x.fillRect(i * 90 + 52, y + 12, 13, 15); x.fillStyle = '#f2a81b'; }
  R(g, h * .05, '#86ab4e'); R(g + h * .05, h * .045, '#d3ccc3'); R(g + h * .095, h, '#6a6577'); x.fillStyle = 'rgba(255,248,230,.6)'; for (let i = 0; i < w; i += 86) x.fillRect(i, h * .66, 46, 6);
  const z = Math.min(h * .4, 118), n = Math.max(3, Math.floor((w * .56) / (z * .8))), kinds = [3, 0, 2, 9, 4, 7, 1, 6, 5, 2, 0], L = [];
  for (let i = 0; i < n; i++) L.push([kinds[i % 11], w * .56 - i * z * .8 - z * .1, h * (.62 + .24 * ((i * 7) % 3) / 2), i % 4]);
  L.sort((a, b) => a[2] - b[2]); for (const [k, X, Y, f] of L) { x.fillStyle = 'rgba(20,14,26,.28)'; x.beginPath(); x.ellipse(X, Y + 2, z * .3, z * .08, 0, 0, 7); x.fill(); Art.foe(x, k, f, X, Y, z, d); }
  const tw = [[5, .95, .52], [0, .66, .53], [4, .8, .55], [7, .91, .76], [1, .7, .8], [6, .81, .84]]; for (const [k, X, Y] of tw) Art.tower(x, k, 2, k % 2, Math.PI, w * X, h * Y, z * .82, d);
}
const nick = () => { const v = $('nick').value.trim().slice(0, 14) || 'Player'; store.set('nick', v); return v; };
$('nick').value = store.get('nick') || '';
$('mute').onclick = () => { mute = !mute; store.set('mute', mute); menu(); };
$('how').onclick = help;
$('solo').onclick = () => { nick(); mode = 'solo'; begin(new Sim.Game(1, seed())); };
$('resume').onclick = async () => { const sv = store.get('save'); try { const g = Sim.Game.unpack(sv.snap); if (sv.m === 'party') await openParty(sv.code, sv.snap); else { nick(); mode = 'solo'; begin(g); pauseBox(); } } catch { store.set('save', null); menu(); $('err').textContent = 'That save is from an older version, so it was cleared.'; } };
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 4;
$('host').onclick = () => openParty(null, null);
$('code').oninput = () => { $('code').value = Net.clean($('code').value); };
$('join').onsubmit = e => { e.preventDefault(); joinParty(Net.clean($('code').value)); };

// ---------- party
const busy = b => { for (const i of ['host', 'resume']) $(i).disabled = b; $('join').querySelector('button').disabled = b; };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function openParty(code, snap) {
  const nm = nick(); busy(true); $('err').textContent = 'Opening a party…';
  try {
    for (let i = 0; ; i++) { const c = code || Net.newCode(), p = await Net.Party.open(c, true, nm); await wait(700); if (!p.others('h').length || i > 3) { party = p; break; } p.close(); if (code) code = null; }
    mode = 'host'; me = 0; resumeSnap = snap; party.start(0); lobby(); show('lobby');
  } catch (e) { $('err').textContent = 'Could not open a party. Check your connection and try again.'; }
  busy(false);
}
async function joinParty(code) {
  if (code.length !== 4) { $('err').textContent = 'A party code has four letters.'; return; }
  const nm = nick(); busy(true); $('err').textContent = 'Looking for that party…';
  try {
    const p = await Net.Party.open(code, false, nm); let h = null; for (let i = 0; i < 24 && !(h = p.find()); i++) await wait(250);
    if (!h) { p.close(); $('err').textContent = `No party ${code} is open right now. Check the code with your friend.`; }
    else if (p.others('g').some(x => h.presence.to && x.peer === h.presence.to)) { p.close(); $('err').textContent = 'That party already has two players.'; }
    else { party = p; mode = 'guest'; me = 1; lobby(); show('lobby'); }
  } catch (e) { $('err').textContent = 'Could not join. Check your connection and try again.'; }
  busy(false);
}
function lobby() {
  const t = party.them && !party.gone ? party.them.presence : null, other = t ? String(t.nm || 'Friend').slice(0, 14) : '';
  $('big').textContent = party.code; $('s0').textContent = party.host ? party.name : other || '…'; $('s1').textContent = party.host ? other || 'Waiting…' : party.name; $('s1').className = party.host && !other ? 'empty' : '';
  $('lstart').hidden = !party.host; $('lstart').disabled = !other; $('lstart').textContent = resumeSnap ? 'Resume the game' : 'Start the game'; $('lcopy').hidden = !party.host;
  const m = party.host ? other ? `${other} is here. Zombies get tougher and you each earn full pay for every one.` : 'Send the invite link, or tell your friend the code. They open this page and pick Join a friend.' : other ? `Waiting for ${other} to start.` : 'The host left. Ask for a new code.';
  if ($('lmsg').textContent !== m) $('lmsg').textContent = m;
}
$('lstart').onclick = () => { party.start(1 + party.gid + Math.floor(Math.random() * 1e6)); begin(resumeSnap ? Sim.Game.unpack(resumeSnap) : new Sim.Game(2, seed())); resumeSnap = null; };
$('lcopy').onclick = async () => {
  const link = `${location.origin}${location.pathname}?party=${party.code}`, done = t => { $('lcopy').textContent = t; setTimeout(() => $('lcopy').textContent = 'Send invite', 2200); };
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ title: 'Zombie Detour', text: `Defend the street with me. Party code: ${party.code}`, url: link }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(link); done('Link copied'); } catch { done(party.code); }
};
$('lback').onclick = quit;
function quit() { if (party) { party.close(); party = null; } game = null; mode = 'solo'; me = 0; resumeSnap = null; waiting = false; show('menu'); }

// ---------- a game starts
function begin(g) {
  game = g; acc = 0; fx = []; aim.clear(); hashes = {}; pending = []; pick = -1; sel = 0; paused = false; waiting = false; ended = false; savedRound = g.s.n; if (mode !== 'guest') speed = 1; if (mode === 'solo') me = 0;
  tray(); info(); openRunes(false); cam = camT = 0; show('game'); hud(true); if (g.s.n === 0) note('Pick a gadget, then tap the street. Zombies come from the tunnel.', 6000);
}
function command(...c) { // c = [op, ...args] from this player
  if (!game || game.s.over) return false;
  if (mode === 'guest') { party.ask(c); if (c[0] === 'b') pending.push([c[1], c[2], c[3], performance.now()]); return true; }
  return run([c[0], me, ...c.slice(1)]);
}
function run(cmd) { const t = game.s.t, ok = game.apply(cmd); if (ok && mode === 'host') party.record(t, cmd); return ok; }
function meta(op, v) { if (mode === 'guest') return party.ask([op, v]); if (op === 'P') { paused = !!v; if (waiting) return; if (paused) return pauseBox(); $('over').hidden = true; } else speed = [1, 2, 4].includes(v) ? v : 1; hud(true); }

// ---------- the clock. A worker keeps time so a friend's game goes on while this tab is in the background
let last = performance.now(), netT = 0;
function tickOnce() { for (const e of game.s.en) { e.px = e.x; e.py = e.y; } game.step(); events(); if (party && game.s.t % 60 === 0) { const h = game.hash(); hashes[game.s.t] = h; if (mode === 'host') party.hs = [game.s.t, h]; } }
function beat() {
  const now = performance.now(), dt = Math.min(1.5, (now - last) / 1000); last = now;
  if (party) { party.find(); if ($('lobby').hidden === false) lobby(); }
  if (mode === 'host' && party && game) { for (const c of party.requests()) { const [op, a, b, d] = c; if (op === 'P' || op === 'S') meta(op, a); else if ('busgwdfe'.includes(op) && String(op).length === 1) run([op, 1, a, b, d]); } friendAway(); }
  if (mode === 'guest' && party) guestBeat(dt);
  else if (game && !paused && !waiting && !game.s.over && !(mode === 'solo' && document.hidden)) {
    acc += dt * Sim.TPS * speed; let n = Math.min(200, Math.floor(acc)); acc -= Math.floor(acc); while (n-- > 0 && !game.s.over) tickOnce();
    if (game.s.n !== savedRound && !game.s.over) { savedRound = game.s.n; store.set('save', { m: mode === 'host' ? 'party' : 'solo', code: party && party.code, snap: game.pack() }); }
  }
  if (party && now - netT > 80) { netT = now; const cu = hover && pick >= 0 && !game?.s.over ? [hover[0], hover[1], pick] : null;
    if (mode === 'host') party.sendHost(game, { to: party.them && !party.gone ? party.them.peer : null, sp: speed, pa: paused || waiting, hs: party.hs || null, cu }); else party.sendGuest({ cu }); }
  if (noteT && now > noteT) { $('note').textContent = ''; noteT = 0; }
}
function guestBeat(dt) {
  const h = party.them && !party.gone ? party.them.presence : null, text = party.readHost();
  if (text) { try { const g = Sim.Game.unpack(text), first = !game || party.shown !== party.gid; party.shown = party.gid; if (first) begin(g); else { game = g; fx = []; hashes = {}; } } catch { party.resync(); } }
  if (party.away() > 6000 && !$('lobby').hidden === false && game && !game.s.over && $('over').hidden) box('Your friend left', p('You can keep defending this street on your own. Their gadgets and money become yours.'), [['Keep playing', () => { const old = party; game.apply(['x', 0]); party = null; old.close(); mode = 'solo'; me = 0; paused = false; $('over').hidden = true; info(); hud(true); }, 1], ['Main menu', quit]]);
  if (!game || !h || h.ph !== 'play' || party.rq) return;
  speed = [1, 2, 4].includes(h.sp) ? h.sp : 1; const was = paused; paused = !!h.pa; if (was !== paused) paused ? pauseBox() : $('over').hidden = true;
  const gap = party.T - game.s.t; let n;
  if (paused || gap > 240) n = Math.min(400, gap); else { acc += dt * Sim.TPS * speed * (1 + Math.max(-.6, Math.min(1.5, (gap - 4 * speed) / (12 * speed)))); n = Math.min(Math.floor(acc), Math.max(0, gap)); acc = Math.min(1, acc - n); }
  const due = () => { while (party.inbox.length && party.inbox[0][1] <= game.s.t) { const c = party.inbox.shift(); if (c[1] < game.s.t || !game.apply(c.slice(2))) return party.resync(), false; if (c[2] === 'b' && c[3] === 1) pending = pending.filter(q => q[1] !== c[5] || q[2] !== c[6]); if (c[2] === 'x') return false; } return true; };
  if (!due()) return; while (n-- > 0 && !game.s.over) { tickOnce(); if (!due()) return; }
  if (Array.isArray(h.hs) && hashes[h.hs[0]] !== undefined && hashes[h.hs[0]] !== h.hs[1]) party.resync();
  for (const k in hashes) if (k < game.s.t - 900) delete hashes[k];
  pending = pending.filter(q => performance.now() - q[3] < 2500);
}
function friendAway() {
  if (game.s.np < 2 || game.s.over) return; const nm = names[1] || 'Your friend';
  if (party.away() > 4000 && !waiting) { waiting = true; box(`${nm} dropped out`, p(`The game is on hold. They can come back with party code ${party.code}.`), [['Go on alone', () => { run(['x', 0]); party.close(); party = null; mode = 'solo'; waiting = false; $('over').hidden = true; info(); hud(true); }, 1], ['Main menu', quit]]); }
  else if (waiting && party.them && !party.gone) { waiting = false; $('over').hidden = true; note(`${nm} is back.`); }
}
try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'], { type: 'text/javascript' }))); w.onmessage = beat; w.onerror = () => setInterval(beat, 16); } catch { setInterval(beat, 16); }

// ---------- what just happened, turned into effects and sound
const WARN = { 1: 'Shuffler', 5: 'Ghosts! Only a floodlight can show them.', 7: 'Frostbites freeze gadgets next to them. A mailbox mortar hits from far away, and a grill keeps working.', 8: 'Pigeons fly straight over your maze. Bottle racks shoot them down.', 9: 'The Mayor is here. He costs five lives if he gets in.' };
function events() {
  const t = performance.now();
  for (const e of game.ev) {
    const k = e[0], w = ['shot', 'slush', 'rocket', 'lob', 'fire', 'zap', 'glow', 'beam'].includes(k) ? game.tower(e[1]) : null; if (S[k]) play(k);
    if (w) { if (k !== 'glow') { const a = V.at(w.c, w.r), b = V.at(e[2] / 1000, e[3] / 1000); aim.set(w.i, Math.atan2(b.y - a.y, b.x - a.x)); } if (fx.length < 260) fx.push({ k, c: w.c, r: w.r, l: w.l, p: e.slice(2).map(v => v / 1000), t, d: { shot: 90, slush: 180, rocket: 300, lob: 500, fire: 260, zap: 160, glow: 420, beam: 520 }[k] / Math.sqrt(speed) }); }
    else if (k === 'boom') { fx.push({ k, c: e[1] / 1000, r: e[2] / 1000, z: (e[3] || 350) / 1000, t, d: 320 }); }
    else if (k === 'die') fx.push({ k, c: e[1] / 1000, r: e[2] / 1000, q: e[3], m: e[4], t, d: 800 });
    else if (k === 'build' || k === 'up' || k === 'sell') fx.push({ k: 'puff', c: e[1], r: e[2], t, d: 350 });
    else if (k === 'leak') { shake = t + 300; }
    else if (k === 'round') { const kinds = Sim.wave(game.s.seed, e[1]).map(x => x[0]), z = [9, 8, 7, 5].find(z => kinds.includes(z)); tray(); if (z) note(WARN[z], 5200); }
    else if (k === 'help') note(`${WARN[{ 2: 5, 4: 7, 3: 8 }[e[1]]]} Here is enough money for one.`, 6500);
    else if (k === 'trophy') note(`The Mayor is down! Every gadget hits 20% harder from now on.`, 5200);
    else if (k === 'clear') { if (Sim.until(game.s.seed, e[1], 9, 3) === 3) note('The Mayor arrives in 3 rounds.', 4500); const M = Sim.muts(game.s.seed, e[1] + 1), old = Sim.muts(game.s.seed, e[1]); if (M.length && M[0] !== old[0]) note(`New mutation: ${Sim.MUTS[M[0]].name}. ${Sim.MUTS[M[0]].tip}`, 8000); }
    else if (k === 'bargain') { play('help'); if (e[1] === me) note(`Your gadgets now cost ${cut(e[2])}% less.`); else note(`${names[1 - me]} bought a bargain rune.`); }
    else if (k === 'fury') { play('up'); note(`${e[1] === me ? 'You' : names[1 - me]} lit a fury rune: ${Sim.furyPct(game.s.fu)}% more damage.`); }
    else if (k === 'share') note(e[1] === me ? `You paid your share. The street grows when ${names[1 - me]} pays too.` : `${names[1 - me]} paid for a longer street. Your share is in the Runes panel.`, 6000);
    else if (k === 'grow') { play('help'); size(); camTo(camMax()); note(`The street is now ${e[1]} columns long. Use the arrows to look along it.`, 7000); }
    else if (k === 'give') note(e[1] === me ? `You sent $${e[2]}.` : `${names[1 - me]} sent you $${e[2]}.`);
    else if (k === 'over') finish();
  }
  game.ev.length = 0;
}

// ---------- drawing
const cv = $('board'), cx = cv.getContext('2d'); let cam = 0, camT = 0, V = { s: 30, port: false, cols: 20, at: (c, r) => ({ x: c, y: r }) }, bg = null, dpr = 1;
function size() {
  const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr;
  const a = Math.min(W / 22, H / 11.1), b = Math.min(W / 10.8, H / 22.2), port = b > a, s = port ? b : a, ox = (W - s * (port ? 9 : 20)) / 2 + s / 2, oy = (H - s * (port ? 20 : 9)) / 2 + s * .62;
  const cols = game ? game.cols : COLS, more = (cols - COLS) * s, at0 = port ? (c, r) => ({ x: ox + r * s, y: oy + c * s }) : (c, r) => ({ x: ox + c * s, y: oy + r * s });
  // the view shows 20 columns; cam is the first one. at() and cell() follow it, the street behind is drawn once at full length
  V = { s, port, W, H, cols, at: port ? (c, r) => ({ x: ox + r * s, y: oy + (c - cam) * s }) : (c, r) => ({ x: ox + (c - cam) * s, y: oy + r * s }), cell: port ? (x, y) => [Math.round((y - oy) / s + cam), Math.round((x - ox) / s)] : (x, y) => [Math.round((x - ox) / s + cam), Math.round((y - oy) / s)] };
  const w = W + (port ? 0 : more), h = H + (port ? more : 0); bg = document.createElement('canvas'); bg.width = Math.round(w * dpr); bg.height = Math.round(h * dpr); const q = bg.getContext('2d'); q.scale(dpr, dpr); Art.street(q, { ...V, at: at0 }, w, h); Art.clear(); costs(); camTo(camT);
}
// ---------- looking along the street
let camAt = 0, edgeT = 0, lastE = null;
const camMax = () => game ? game.cols - COLS : 0;
function camTo(c, now) { camT = Math.max(0, Math.min(camMax(), c)); if (now || calm) cam = camT; }
const page = d => camTo((d > 0 ? Math.floor(camT / 10 + .01) + 1 : Math.ceil(camT / 10 - .01) - 1) * 10);
$('ago').onclick = () => page(-1); $('fwd').onclick = () => page(1);
function look(now) { // moves the camera, and shows an arrow with a head count where the street goes on
  const dt = Math.min(.1, (now - camAt) / 1000); camAt = now; cam += (camT - cam) * Math.min(1, dt * 11); if (Math.abs(camT - cam) < .01) cam = camT;
  const max = camMax(), a = $('ago'), b = $('fwd'); a.hidden = !max || camT <= .01; b.hidden = !max || camT >= max - .01; if (!max) return;
  let n = 0, m = 0; for (const e of game.s.en) { const x = e.x / 1000; if (x < cam - .6) n++; else if (x > cam + COLS - .4) m++; }
  a.lastChild.textContent = n || ''; b.lastChild.textContent = m || ''; b.classList.toggle('warn', m > 0); $('stage').classList.toggle('port', V.port);
  // carrying a gadget to the edge moves the street
  if (hover && lastE && ((press && pick >= 0) || (drag && drag.on)) && now - edgeT > 220) { const h = hover[0] - camT, d = h >= COLS - 1 ? 1 : h <= 0 ? -1 : 0; if (d) { edgeT = now; camTo(camT + d); } over(...lastE); }
}
new ResizeObserver(() => { if (!$('game').hidden) size(); if (!$('menu').hidden) scene(); }).observe(document.body); const ros = new ResizeObserver(() => { if (!$('game').hidden) size(); }); ros.observe($('stage'));
const ring = (c, r, q, f, l) => { const p = V.at(c, r); cx.beginPath(); cx.arc(p.x, p.y, q / 1000 * V.s, 0, 7); cx.fillStyle = f; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = l; cx.stroke(); };
function rime(p, z) { // slowed by frost, not stopped: ice around the feet only
  cx.fillStyle = 'rgba(150,222,250,.75)'; cx.strokeStyle = '#e9fbff'; cx.lineWidth = 1.5; cx.beginPath(); const a = p.x - z * .42, b = p.y + z * .4, w = z * .84; cx.moveTo(a, b);
  for (let i = 0; i <= 8; i++) cx.lineTo(a + w * i / 8, b - z * (i % 2 ? .2 : .08)); cx.lineTo(a + w, b); cx.closePath(); cx.fill(); cx.stroke();
}
function route() { // the squares walkers will take from the tunnel to the door
  const L = [], end = GATE * WIDE + game.cols - 1; let i = GATE * WIDE;
  while (i !== end && L.length < 360) { const c = i % WIDE, r = (i - c) / WIDE; L.push([c, r]); let b = 1e9, j = i;
    for (const [dc, dr] of [[1, 0], [0, -1], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, -1], [-1, 1]]) { const x = c + dc, y = r + dr; if (x < 0 || y < 0 || x >= game.cols || y >= ROWS || game.grid[y * WIDE + x]) continue; if (dc && dr && (game.grid[r * WIDE + x] || game.grid[y * WIDE + c])) continue; const q = game.dist[y * WIDE + x] + (dc && dr ? 14 : 10); if (q < b) { b = q; j = y * WIDE + x; } }
    if (j === i) break; i = j; }
  return L;
}
function draw(now) {
  requestAnimationFrame(draw); if (!game || $('game').hidden || !bg) return; const s = game.s; if (V.cols !== game.cols) size(); const z = V.s; hud(); look(now);
  const seen = p => V.port ? p.y > -z * 2 && p.y < V.H + z * 2 : p.x > -z * 2 && p.x < V.W + z * 2;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(bg, V.port ? 0 : -Math.round(cam * z * dpr), V.port ? -Math.round(cam * z * dpr) : 0); cx.setTransform(dpr, 0, 0, dpr, 0, 0); if (now < shake && !calm) cx.translate(Math.sin(now) * 3, Math.cos(now * 1.3) * 3);
  const cell = (c, r, f) => { const p = V.at(c, r); cx.fillStyle = f; cx.fillRect(p.x - z / 2, p.y - z / 2, z, z); };
  if (pick >= 0 && (hover || drag)) for (let c = 0; c < game.cols; c++) for (let r = 0; r < ROWS; r++) if ((c + r) % 2 && !game.grid[r * WIDE + c]) cell(c, r, 'rgba(255,248,230,.12)');
  // the way they will walk
  if (pick >= 0 || s.ph !== 1) { cx.fillStyle = 'rgba(255,201,31,.75)'; route().forEach(([c, r], n) => { const p = V.at(c, r), o = Math.floor(now / 160) % 3 === (n + 1) % 3; cx.beginPath(); cx.arc(p.x, p.y, z * (o && !calm ? .1 : .065), 0, 7); cx.fill(); }); }
  const w = sel && game.tower(sel); if (w) ring(w.c, w.r, Sim.range(w.k, w.l), 'rgba(255,201,31,.2)', '#ffc91f');
  for (const l of s.tw) if (l.k === 2 && (!l.fz || game.frost(l) < 100)) { const p = V.at(l.c, l.r), q = Sim.range(2, l.l) / 1000 * z, g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, q); g.addColorStop(0, `rgba(255,240,160,${l.fz ? .13 : .26})`); g.addColorStop(1, 'rgba(255,240,160,.05)'); cx.fillStyle = g; cx.beginPath(); cx.arc(p.x, p.y, q, 0, 7); cx.fill(); }
  // things in front are drawn later
  const L = []; const live = !paused && !waiting && !s.over, f = live ? Math.max(0, Math.min(1, acc)) : 1;
  for (const t of s.tw) { const p = V.at(t.c, t.r); if (seen(p)) L.push([p.y + z * .2, () => { Art.tower(cx, t.k, t.l, t.o, aim.get(t.i) ?? (V.port ? -Math.PI / 2 : Math.PI), p.x, p.y, z, dpr); if (t.fz && game.frost(t) < 100) rime(p, z); else if (t.fz) { cx.fillStyle = 'rgba(150,222,250,.6)'; cx.strokeStyle = '#e9fbff'; cx.lineWidth = 2; cx.beginPath(); cx.roundRect(p.x - z * .44, p.y - z * .56, z * .88, z * .96, z * .14); cx.fill(); cx.stroke(); } }]); }
  for (const e of s.en) { const F = FOES[e.k], x = ((e.px ?? e.x) + (e.x - (e.px ?? e.x)) * f) / 1000, y = ((e.py ?? e.y) + (e.y - (e.py ?? e.y)) * f) / 1000, p = V.at(x, y), big = e.k === 9 ? 1.7 : e.k === 7 || e.k === 4 ? 1.12 : 1;
    if (seen(p)) L.push([p.y + z * .3 + (F.air ? 999 : 0), () => { const hid = !game.seen(e), rate = F.v * (e.sl ? .55 : 1), fr = calm ? 0 : Math.floor(s.t * rate / 150 + e.i) % 4, up = F.air ? z * .55 : 0; cx.fillStyle = 'rgba(20,14,26,.3)'; cx.beginPath(); cx.ellipse(p.x, p.y + z * .3, z * .3 * big, z * .09 * big, 0, 0, 7); cx.fill();
      if (hid) cx.globalAlpha = .28; Art.foe(cx, e.k, fr, p.x, p.y + z * .32 - up - (fr % 2 && !calm ? z * .03 : 0), z * .98 * big, dpr); cx.globalAlpha = 1;
      if (e.sh > 0) { cx.fillStyle = 'rgba(255,211,77,.22)'; cx.strokeStyle = '#ffd34d'; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(p.x, p.y - z * .45, z * .85, z * 1.05, 0, 0, 7); cx.fill(); cx.stroke(); }
      if (e.sl) { cx.fillStyle = 'rgba(120,225,245,.75)'; cx.beginPath(); cx.ellipse(p.x, p.y + z * .3 - up, z * .3 * big, z * .1, 0, 0, 7); cx.fill(); } if (e.bn) { cx.fillStyle = fr % 2 ? '#ff8f2c' : '#ffc91f'; cx.beginPath(); cx.ellipse(p.x + z * .1, p.y - z * .25, z * .09, z * .17, 0, 0, 7); cx.fill(); }
      if (e.h < e.H && !hid) { const bw = z * .74 * big, by = p.y + z * .32 - up - z * (e.k === 9 ? 1.36 : 1.08) * big; cx.fillStyle = Art.INK; cx.fillRect(p.x - bw / 2 - 1.5, by - 1.5, bw + 3, z * .1 + 3); cx.fillStyle = e.h / e.H > .5 ? '#8fdc5a' : e.h / e.H > .25 ? '#ffc91f' : '#ff5a47'; cx.fillRect(p.x - bw / 2, by, bw * e.h / e.H, z * .1); } }]); }
  L.sort((a, b) => a[0] - b[0]); for (const q of L) q[1]();
  effects(now);
  if (game.furyLeft()) { const a = V.at(-.5, -.5), b = V.at(V.cols - .5, 8.5); cx.strokeStyle = `rgba(255,107,44,${calm ? .7 : .55 + .3 * Math.sin(now / 260)})`; cx.lineWidth = z * .16; cx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y); }
  // builds: mine, on their way, and my friend's hand
  const ghost = (k, c, r, o, bad) => { const p = V.at(c, r); cell(c, r, bad ? 'rgba(229,72,77,.5)' : 'rgba(255,248,230,.35)'); cx.globalAlpha = .75; Art.tower(cx, k, 1, o, V.port ? -Math.PI / 2 : Math.PI, p.x, p.y, z, dpr); cx.globalAlpha = 1; };
  for (const q of pending) ghost(q[0], q[1], q[2], me);
  if (pick >= 0 && hover) { const bad = game.why(...hover); if (hover[0] >= 0 && hover[1] >= 0 && hover[0] < game.cols && hover[1] < ROWS && !game.grid[hover[1] * WIDE + hover[0]]) { ring(hover[0], hover[1], TOWERS[pick].rng, bad ? 'rgba(229,72,77,.18)' : 'rgba(255,201,31,.2)', bad ? '#e5484d' : '#ffc91f'); ghost(pick, ...hover, me, !!bad || s.cash[me] < game.price(me, pick)); } }
  const cu = party && party.them && !party.gone && party.them.presence.cu; if (Array.isArray(cu) && Number.isInteger(cu[0]) && Number.isInteger(cu[1]) && TOWERS[cu[2]] && cu[0] >= 0 && cu[0] < game.cols && cu[1] >= 0 && cu[1] < ROWS) { ghost(cu[2], cu[0], cu[1], 1 - me); const p = V.at(cu[0], cu[1]); cx.strokeStyle = Art.OWN[1 - me]; cx.lineWidth = 3; cx.strokeRect(p.x - z / 2, p.y - z / 2, z, z); }
  if (s.ph === 0) { const n = Math.ceil(s.tm / Sim.TPS), p = V.at(cam + 9.5, 4); cx.font = `900 ${z * 3}px Overpass,sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineWidth = z * .3; cx.lineJoin = 'round'; cx.strokeStyle = Art.INK; cx.strokeText(n, p.x, p.y); cx.fillStyle = '#ffc91f'; cx.fillText(n, p.x, p.y); }
}
function effects(now) {
  const z = V.s; fx = fx.filter(f => now - f.t < f.d);
  for (const f of fx) { const q = Math.max(0, (now - f.t) / f.d), a = V.at(f.c, f.r); a.y -= z * .14;
    const line = (x1, y1, x2, y2, c, w) => { cx.strokeStyle = c; cx.lineWidth = w; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke(); }, dot = (x, y, r, c) => { cx.fillStyle = c; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); };
    const b = f.p && f.p.length > 1 ? V.at(f.p[0], f.p[1]) : a;
    if (f.k === 'shot') { const x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q; line(x, y, x + (b.x - a.x) * .15, y + (b.y - a.y) * .15, '#ffe28a', z * .09); }
    else if (f.k === 'slush') { for (let i = 0; i < 3; i++) { const u = Math.max(0, Math.min(1, q * 1.3 - i * .12)); dot(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, z * .08, '#a8f0fb'); } }
    else if (f.k === 'rocket' || f.k === 'lob') { const x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q - (f.k === 'lob' ? Math.sin(q * Math.PI) * z * 1.5 : 0); dot(x, y, z * .15, Art.INK); dot(x, y, z * .1, f.k === 'lob' ? '#fff8e6' : '#e5484d'); if (f.k === 'rocket') dot(x - (b.x - a.x) * .07, y - (b.y - a.y) * .07, z * .08, '#ffb13c'); }
    else if (f.k === 'fire') for (let i = 1; i < 7; i++) { const u = i / 6; if (u < q * 2.4) { dot(a.x + (b.x - a.x) * u + Math.sin(i * 9 + now / 40) * z * .08, a.y + (b.y - a.y) * u, z * (.07 + .17 * u) * (1 - q * .7), i % 2 ? '#ff8f2c' : '#ffd34d'); } }
    else if (f.k === 'zap') { let o = a; for (let i = 0; i + 1 < f.p.length; i += 2) { const e = V.at(f.p[i], f.p[i + 1]); for (const [w, c] of [[z * .17, '#7c8bff'], [z * .07, '#fff']]) { cx.strokeStyle = c; cx.lineWidth = w; cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(o.x, o.y); for (let j = 1; j < 5; j++) cx.lineTo(o.x + (e.x - o.x) * j / 5 + ((j * 37 + i * 13) % 7 - 3) * z * .05, o.y + (e.y - o.y) * j / 5 + ((j * 53 + i * 29) % 7 - 3) * z * .05); cx.lineTo(e.x, e.y); cx.stroke(); } o = e; } }
    else if (f.k === 'beam') { a.y -= z * .2; b.y -= z * .34; const m = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / m, uy = (b.y - a.y) / m, p = V.at(-.5, -.5), e = V.at(V.cols - .5, 8.5), far = Math.min(ux > 0 ? (e.x - a.x) / ux : ux < 0 ? (p.x - a.x) / ux : 1e9, uy > 0 ? (e.y - a.y) / uy : uy < 0 ? (p.y - a.y) / uy : 1e9), w = 1 - q * q; for (const [c, k] of [['rgba(255,46,99,.35)', .8], ['#ff4f7b', .42], ['#fff', .17]]) line(a.x + ux * z * .45, a.y + uy * z * .45, a.x + ux * far, a.y + uy * far, c, z * k * w); }
    else if (f.k === 'glow') { cx.strokeStyle = `rgba(201,255,94,${.7 * (1 - q)})`; cx.lineWidth = z * .1; cx.beginPath(); cx.arc(a.x, a.y + z * .14, Sim.range(7, f.l) / 1000 * z * q, 0, 7); cx.stroke(); }
    else if (f.k === 'boom') { dot(a.x, a.y, f.z * z * (.4 + .6 * q), `rgba(255,143,44,${.55 * (1 - q)})`); dot(a.x, a.y, f.z * z * .5 * (1 - q), '#fff3b8'); }
    else if (f.k === 'puff') for (let i = 0; i < 6; i++) dot(a.x + Math.cos(i) * z * .6 * q, a.y + z * .3 + Math.sin(i) * z * .3 * q, z * .14 * (1 - q), '#fff8e6');
    else if (f.k === 'die') { for (let i = 0; i < 5; i++) dot(a.x + Math.cos(i * 1.3) * z * .5 * q, a.y + Math.sin(i * 1.3) * z * .4 * q, z * .13 * (1 - q), '#b9d694'); cx.globalAlpha = 1 - q * q; cx.font = `900 ${Math.max(13, z * .44)}px Overpass,sans-serif`; cx.textAlign = 'center'; cx.lineWidth = 4; cx.strokeStyle = Art.INK; const y = a.y - z * (.2 + .6 * q); cx.strokeText('+$' + f.m, a.x, y); cx.fillStyle = '#ffe28a'; cx.fillText('+$' + f.m, a.x, y); cx.globalAlpha = 1; } }
}
requestAnimationFrame(draw);

// ---------- top bar, tray, gadget panel
let shown = '';
function hud(force) {
  if (!game) return; const s = game.s, two = s.np > 1; names = party ? [party.host ? party.name : (party.them && String(party.them.presence.nm || 'Friend').slice(0, 14)) || 'Friend', party.host ? (party.them && String(party.them.presence.nm || 'Friend').slice(0, 14)) || 'Friend' : party.name] : ['You', ''];
  const key = [s.n, s.lives, s.score, s.cash, s.ph, speed, paused, sel, sel && game.tower(sel)?.l, pick, names, mode, s.rb, s.fu, s.ft, s.tr, s.xp, s.xb].join('|'); if (key === shown && !force) return; shown = key;
  $('hr').textContent = s.n; $('hv').textContent = s.lives; $('hl').style.color = s.lives < 6 ? 'var(--red)' : ''; $('hs').textContent = s.score.toLocaleString('en-US');
  $('m1').hidden = $('give').hidden = !two; $('c0').textContent = '$' + s.cash[0]; $('c1').textContent = '$' + (s.cash[1] ?? 0); $('n0').textContent = two ? me === 0 ? 'You' : names[0] : 'Money'; $('n1').textContent = me === 1 ? 'You' : names[1];
  $('give').disabled = s.cash[me] < 10; $('next').style.visibility = s.ph === 1 ? 'hidden' : ''; $('speed').textContent = '×' + speed; $('pause').lastChild.textContent = paused ? 'Resume' : 'Pause'; $('pause').setAttribute('aria-label', paused ? 'Resume' : 'Pause'); $('pause').classList.toggle('held', paused); soon(); costs(); info(); runes();
}
// ---------- runes, and what is coming
const cut = l => Math.round((1 - .9 ** l) * 100);
const active = () => Sim.muts(game.s.seed, game.s.n + (game.s.ph === 1 ? 0 : 1)).map(i => Sim.MUTS[i]);
function soon() { const s = game.s, a = Sim.until(s.seed, s.n, 9, 10), b = Sim.until(s.seed, s.n, 8, 4), mu = active(), f = (t, i) => i ? `${t} ${i === 1 ? 'next' : 'in ' + i}` : ''; $('soon').textContent = [f('Mayor', a), f('Pigeons', b), ...mu.map(m => '+ ' + m.name)].filter(Boolean).join('\n'); }
function runes() {
  const s = game.s, l = s.rb[me] || 0, left = game.furyLeft(), a = game.bargain(me), b = game.fury(); $('brune').classList.toggle('fury', !!left); $('lit').hidden = !left; $('lit').textContent = left; if ($('runes').hidden) return;
  $('r1h').textContent = l ? `Bargain rune, level ${l}` : 'Bargain rune'; $('r1p').textContent = l ? `Your gadgets and upgrades cost ${cut(l)}% less. Next level: ${cut(l + 1)}% less.` : 'Your gadgets and upgrades cost 10% less for the rest of the game. No level limit.'; $('r1b').textContent = '$' + a.toLocaleString('en-US'); $('r1b').disabled = s.cash[me] < a;
  $('r2p').textContent = left ? `Burning: +${Sim.furyPct(s.fu)}% damage, ${left} round${left > 1 ? 's' : ''} left. Another adds 5 and raises it to +${Sim.furyPct(s.fu + 1)}%.` : `All gadgets do ${Sim.furyPct(s.fu + 1)}% more damage for 5 rounds. Each use is stronger, and costs double.`; $('r2b').textContent = '$' + b.toLocaleString('en-US'); $('r2b').disabled = s.cash[me] < b;
  const c = game.grow(), two = s.np > 1, paid = s.xb[me], theirs = two && s.xb[1 - me];
  $('r3p').textContent = !c ? `The street is at its full size, ${game.cols} columns.` : paid ? `You paid your share. Waiting for ${names[1 - me]}.` : `10 more columns in front of your door. Your maze stays as it is.${theirs ? ` ${names[1 - me]} already paid.` : two ? ' You both pay.' : ''}`; $('r3b').hidden = !c; $('r3b').textContent = paid ? 'Paid' : '$' + c.toLocaleString('en-US'); $('r3b').disabled = !!paid || s.cash[me] < c;
  const mu = active(); $('muts').hidden = !mu.length; $('muts').replaceChildren(...mu.map(m => { const d = document.createElement('div'), t = document.createElement('b'); t.textContent = m.name + ': '; d.append(t, m.tip); return d; }));
  $('rs').textContent = s.tr ? `Mayors beaten: ${s.tr}, for ${s.tr * 20}% more damage` : 'Beat a Mayor for 20% more damage, for good';
}
function openRunes(v) { $('runes').hidden = !v; $('brune').setAttribute('aria-expanded', v); if (v) { sel = 0; pick = -1; hover = null; info(); costs(); runes(); } }
$('brune').onclick = () => openRunes($('runes').hidden); $('rclose').onclick = () => openRunes(false); $('r1b').onclick = () => command('d') || play('no'); $('r2b').onclick = () => command('f') || play('no'); $('r3b').onclick = () => command('e') || play('no');
function tray() {
  if (!game) return; const T = $('tray'); if (T.children.length !== TOWERS.length) { T.innerHTML = ''; TOWERS.forEach((t, k) => { const b = document.createElement('button'), c = document.createElement('canvas'), n = document.createElement('span'), m = document.createElement('b'); b.id = 'gadget-' + k; b.title = `${t.name}: ${t.tip}`; n.textContent = t.name; b.append(c, n, m); T.append(b);
    b.onpointerdown = e => { if (e.button || !game.unlocked(k)) return; b.setPointerCapture(e.pointerId); drag = { k, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType !== 'mouse' }; };
    b.onpointermove = e => { if (!drag) return; if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 12) { drag.on = true; choose(k); } if (drag.on) over(e, drag.touch); };
    b.onpointerup = e => { const d = drag; drag = null; if (d && d.on) { if (hover) place(); if (d.touch) hover = null; b.dataset.skip = 1; setTimeout(() => delete b.dataset.skip, 50); } }; b.onpointercancel = () => { drag = null; hover = null; };
    b.onclick = () => { if (b.dataset.skip) return; if (!game.unlocked(k)) { note(`${t.name} arrives in round ${t.from}.`); play('no'); return; } choose(pick === k ? -1 : k); if (pick === k) note(`${t.name}, $${game.price(me, k)}. ${t.tip}`); }; }); }
  TOWERS.forEach((t, k) => { const b = T.children[k], c = b.firstChild; c.width = 104; c.height = 96; Art.tower(c.getContext('2d'), k, 1, me, 0, 52, 58, 84, 1); });
  costs();
}
function costs() { if (!game) return; [...$('tray').children].forEach((b, k) => { const t = TOWERS[k], open = game.unlocked(k); b.classList.toggle('lock', !open); b.classList.toggle('poor', open && game.s.cash[me] < game.price(me, k)); b.classList.toggle('on', pick === k); b.setAttribute('aria-pressed', pick === k); b.lastChild.textContent = open ? '$' + game.price(me, k) : (innerWidth < 621 ? 'R' : 'Round ') + t.from; }); }
function choose(k) { pick = k; sel = 0; if (!$('runes').hidden) openRunes(false); info(); costs(); }
function info() {
  const w = game && sel ? game.tower(sel) : null; if (sel && !w) sel = 0; $('info').hidden = !w; if (!w) return; const t = TOWERS[w.k], max = w.l >= MAXLV, up = max ? 0 : game.upPrice(me, w), mine = w.o === me;
  $('ih').textContent = `${t.name}, level ${w.l}`; $('ip').textContent = `${mine ? '' : `Built by ${names[w.o]}. You can upgrade it, only they can sell it. `}${max ? 'Fully upgraded.' : w.k === 2 ? 'Upgrade for wider, stronger light.' : w.k === 1 ? 'Upgrade to slow one more zombie at a time.' : w.k === 8 ? 'Best on the pigeons\' line, or right beside it. Upgrade for double damage.' : 'Upgrade for double damage and more range.'}${w.k === 5 ? (max ? ` Frost slows it by only ${Sim.grillFrost(w.l)}%, and it keeps the 8 squares around it from freezing: they run at half speed instead.` : ` Frost slows it by ${Sim.grillFrost(w.l)}%, less with every level. At level ${MAXLV} it also protects the gadgets next to it.`) : game.frost(w) < 100 ? ' Thanks to the grill beside it, frost only cuts its speed in half.' : ''}`;
  $('iup').hidden = max; $('iup').textContent = `Upgrade $${up}`; $('iup').disabled = game.s.cash[me] < up; $('isell').hidden = !mine; $('isell').textContent = `Sell $${Math.floor(w.sp * .6)}`;
}
$('iup').onclick = () => command('u', sel) || play('no'); $('isell').onclick = () => { command('s', sel); if (mode !== 'guest') { sel = 0; info(); } }; $('iclose').onclick = () => { sel = 0; info(); };
$('give').onclick = () => command('g', 10); $('next').onclick = () => command('w'); $('speed').onclick = () => meta('S', speed === 1 ? 2 : speed === 2 ? 4 : 1);
$('pause').onclick = togglePause; function togglePause() { if (!game || game.s.over || waiting) return; meta('P', !paused); }

// ---------- touching the street
function over(e, lift) { lastE = [{ clientX: e.clientX, clientY: e.clientY }, lift]; const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top - (lift ? V.s * 1.3 : 0), c = V.cell(x, y); hover = c[0] >= 0 && c[1] >= 0 && c[0] < game.cols && c[1] < ROWS ? c : null; }
function place() {
  if (!hover || pick < 0) return; const [c, r] = hover, id = game.grid[r * WIDE + c]; if (id) { sel = id; pick = -1; hover = null; info(); costs(); return; }
  const why = game.why(c, r), t = pick; if (why || game.s.cash[me] < game.price(me, pick)) { note(why || `You need $${game.price(me, pick)} for that.`, 1800); play('no'); return; } command('b', pick, c, r);
}
// with a gadget picked: a click builds, and on touch you press, slide to the right square and lift. Without one, dragging moves along a longer street
let press = false, pan = null, keys = false; // keys: the build cursor is being moved with the keyboard
cv.onpointermove = e => { if (!game) return; if (keys && !e.movementX && !e.movementY) return; keys = false; if (pan) { const d = V.port ? pan.y - e.clientY : pan.x - e.clientX; if (pan.on || Math.abs(d) > 9) { pan.on = true; hover = null; camTo(pan.cam + d / V.s, true); } return; } if (e.pointerType === 'mouse' || press) over(e); };
cv.onpointerleave = () => { if (!drag && !pan && !keys) hover = null; }; cv.onpointercancel = () => { press = false; pan = null; hover = null; };
function tap() { if (!hover) return; const id = game.grid[hover[1] * WIDE + hover[0]]; if (id) { sel = sel === id ? 0 : id; pick = -1; info(); costs(); } else if (pick >= 0) place(); else if (sel) { sel = 0; info(); } else note('Pick a gadget below first.', 1600); }
cv.onpointerdown = e => { if (!game || e.button) return; if (!$('runes').hidden) return openRunes(false); over(e); if (pick < 0 && camMax()) { pan = { x: e.clientX, y: e.clientY, cam: camT, on: false }; try { cv.setPointerCapture(e.pointerId); } catch {} } else if (e.pointerType === 'mouse') tap(); else { press = true; try { cv.setPointerCapture(e.pointerId); } catch {} } };
cv.onpointerup = e => { if (pan) { const moved = pan.on; pan = null; if (!moved) { over(e); tap(); } if (e.pointerType !== 'mouse') hover = null; return; } if (!press) return; press = false; over(e); tap(); hover = null; };
cv.addEventListener('wheel', e => { if (!game || !camMax()) return; e.preventDefault(); camTo(camT + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / 60); }, { passive: false });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || $('game').hidden || !game || !$('over').hidden || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key; let done = true;
  if (k >= '1' && k <= '9') { if (game.unlocked(k - 1)) choose(k - 1); } else if (k === 'Escape') { openRunes(false); pick = -1; sel = 0; info(); costs(); } else if (k.startsWith('Arrow')) { keys = true; const [dc, dr] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k], [x, y] = V.port ? [dr, dc] : [dc, dr], h = hover || [3, 4]; hover = [Math.max(0, Math.min(game.cols - 1, h[0] + x)), Math.max(0, Math.min(ROWS - 1, h[1] + y))];  if (hover[0] < camT + 1) camTo(hover[0] - 1); else if (hover[0] > camT + COLS - 2) camTo(hover[0] - COLS + 2); }
  else if (k === 'Enter' && e.target === cv && hover) { const id = game.grid[hover[1] * WIDE + hover[0]]; if (id) { sel = id; pick = -1; info(); costs(); } else place(); } else if (k === 'u' && sel) command('u', sel); else if (k === 'x' && sel) $('isell').hidden || $('isell').click(); else if (k === 'f') $('speed').click(); else if (k === 'r') openRunes($('runes').hidden); else if (k === '[' || k === 'PageUp') page(-1); else if (k === ']' || k === 'PageDown') page(1); else if (k === 'p' || (k === ' ' && e.target === cv)) togglePause(); else done = false;
  if (done) e.preventDefault();
});

// ---------- full screen. Android and computers fill the display; iPhones refuse, so there the bars shrink instead
const root = document.documentElement, isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function fullLabel() { const on = isFull() || root.classList.contains('slim'); root.classList.toggle('big', on); $('gfull').title = on ? 'Exit full screen' : 'Full screen'; $('gfull').setAttribute('aria-label', $('gfull').title); }
function leaveFull() { // the menu is never full screen
  root.classList.remove('slim'); if (isFull()) try { (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); } catch {}
  fullLabel();
}
async function toggleFull() {
  try {
    if (isFull()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else if (root.classList.contains('slim')) root.classList.remove('slim');
    else { const ask = root.requestFullscreen || root.webkitRequestFullscreen; if (!ask) throw 0; await ask.call(root, { navigationUI: 'hide' }); }
  } catch { root.classList.add('slim'); note('This browser does not allow full screen, so the street got bigger instead.', 5000); }
  if ($('game').hidden) leaveFull(); // went back to the menu while the browser was still switching
  fullLabel();
}
$('gfull').onclick = toggleFull; for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, fullLabel);

// ---------- dialogs
const p = t => { const e = document.createElement('p'); e.textContent = t; return e; };
function box(title, body, buttons) { $('over').classList.remove('wide'); $('oh').textContent = title; $('ob').replaceChildren(...[].concat(body)); $('or').replaceChildren(...buttons.map(([t, fn, go]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = fn; if (go) b.className = 'go'; return b; })); $('over').hidden = false; $('or').firstChild?.focus(); }
function pauseBox() { if (mode === 'solo') paused = true; hud(true); box('Paused', p(party ? `Either of you can resume. Party code: ${party.code}` : 'Your game saves at the start of every round.'), [['Resume', () => meta('P', false), 1], [mute ? 'Turn sound on' : 'Turn sound off', () => { mute = !mute; store.set('mute', mute); pauseBox(); }], ['Export layout', exportBox], ['Main menu', quit]]); }
// the whole street as a picture, however long it is
function runeList() { // for the picture: what each rune is doing right now
  const s = game.s, left = game.furyLeft(), two = s.np > 1;
  return [...s.rb.map((l, i) => [l ? `Bargain rune, level ${l}` : 'Bargain rune', l ? `Everything costs ${cut(l)}% less` : 'Not used yet', '#8fd0b4', l > 0, two ? i : -1]),
    [s.fu ? `Fury rune, used ${s.fu} time${s.fu > 1 ? 's' : ''}` : 'Fury rune', left ? `+${Sim.furyPct(s.fu)}% damage, ${left} round${left > 1 ? 's' : ''} left` : s.fu ? `Not burning now. Next use: +${Sim.furyPct(s.fu + 1)}%` : 'Not used yet', '#ff8a4c', !!left, -1],
    [s.xp ? `Expansion rune, ${s.xp} of 2` : 'Expansion rune', s.xp ? `Street is ${game.cols} columns long` : 'Not used yet', '#8fc3ea', s.xp > 0, -1]];
}
function exportBox() {
  const g = game, s = g.s, path = route(), two = s.np > 1, name = `zombie-detour-round-${s.n}.png`;
  const c = Art.poster({ cols: g.cols, towers: s.tw, path, max: MAXLV, names: TOWERS.map(t => t.name), stats: [`Round ${s.n}`, `Lives ${s.lives}`, `Score ${s.score.toLocaleString('en-US')}`, `Path ${path.length} squares`], runes: runeList(), people: two ? [[me === 0 ? party?.name || 'You' : names[0], 0], [me === 1 ? party?.name || 'You' : names[1], 1]] : [] });
  c.toBlob(blob => {
    if (!blob || game !== g) return; const url = URL.createObjectURL(blob), wrap = document.createElement('div'), img = new Image(), note = 'The numbers are gadget levels, gold means fully upgraded.', can = saveFile.ready(), msg = p(can ? note : 'Press and hold the picture, or right-click it, to save it. ' + note);
    wrap.className = 'shot'; wrap.tabIndex = 0; img.src = url; img.alt = `The street in round ${s.n} with ${s.tw.length} gadgets`; wrap.append(img);
    const back = () => { URL.revokeObjectURL(url); $('over').classList.remove('wide'); pauseBox(); };
    box('Your layout', [wrap, msg], [...(can ? [['Save picture', async () => { msg.textContent = 'Saving…'; try { msg.textContent = await saveFile(name, blob) ? 'Picture saved.' : 'Not saved.'; } catch { msg.textContent = 'This browser could not save it. Press and hold the picture, or right-click it, to save it yourself.'; } }, 1]] : []), ['Back', back]]);
    $('over').classList.add('wide'); img.onload = () => { if (wrap.scrollWidth > wrap.clientWidth + 4) msg.textContent = 'Slide the picture sideways to see all of it. ' + msg.textContent; };
  }, 'image/png');
}
function help() { const u = document.createElement('ul'); for (const t of ['Zombies leave the tunnel and take the shortest open way to your front door. Every gadget blocks its square, so build walls and make them walk further. You can never close the street completely.', 'Tap a gadget, then tap squares to build. You can also drag it onto the street. Tap one you built to upgrade or sell it.', 'Ghosts need a floodlight. Pigeons ignore the maze and need bottle racks, or a laser cannon later on. Frostbites freeze gadgets beside them. Grills only slow down, and a level 8 grill keeps the gadgets around it running at half speed. The Mayor shows up every 25 rounds.', 'Each zombie that gets in costs a life. You have 20. Every Mayor you beat makes all gadgets hit 20% harder for good.', 'Runes: a bargain rune takes 10% off your prices for good, and you can keep buying levels. A fury rune gives the whole street more damage for 5 rounds: 50% the first time and 10 points more with every use. It starts cheap and doubles in price each time.', 'An expansion rune makes the street 10 columns longer, up to twice. Look along it with the arrows at the edge, by dragging the street, or with the mouse wheel. The number on an arrow counts the zombies over there.', 'From round 101 zombies mutate: every 25 rounds a new mutation arrives and changes what works best. The Runes panel tells you which ones are active.', 'With a friend: you each have your own money and bargain runes and both get full pay for every zombie, whoever hits it. Zombies have twice the health. Lives are shared, and you can give each other money.', 'Keys: 1 to 9 pick, arrows and Enter build, U upgrade, X sell, F speed, R runes, P pause, [ and ] look along a longer street.']) { const l = document.createElement('li'); l.textContent = t; u.append(l); } box('How to play', u, [['Got it', () => $('over').hidden = true, 1]]); }
function finish() {
  if (ended) return; ended = true; const s = game.s, k = s.np > 1 ? 'party' : 'solo', rec = s.score > (best[k]?.score || 0); if (rec) { best[k] = { score: s.score, n: s.n }; store.set('best', best); } if (mode !== 'guest') store.set('save', null);
  const d = document.createElement('dl'); for (const [t, v] of [['Round', s.n], [s.np > 1 ? 'Team score' : 'Score', s.score.toLocaleString('en-US')], [s.np > 1 ? 'Best together' : 'Best alone', best[k].score.toLocaleString('en-US')]]) { const q = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = t; b.textContent = v; q.append(a, b); d.append(q); }
  setTimeout(() => game && game.s.over && box(rec ? 'A new record' : 'They got in', d, mode === 'guest' ? [['Main menu', quit]] : [['Play again', () => { if (party) party.start(party.gid + 1); begin(new Sim.Game(party ? 2 : 1, seed())); }, 1], ['Main menu', quit]]), 900);
}
addEventListener('pagehide', () => party && party.close());
document.fonts?.ready.then(() => { if (!$('menu').hidden) scene(); });
show('menu');
{ const c = Net.clean(new URLSearchParams(location.search).get('party')); if (c.length === 4) { $('code').value = c; $('err').textContent = `You were invited to party ${c}. Write your name and pick Join a friend.`; history.replaceState(null, '', location.pathname); } }
window.__zd = { get game() { return game; }, get party() { return party; }, get mode() { return mode; }, command };
}
