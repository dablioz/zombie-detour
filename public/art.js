// Zombie Detour: every picture is drawn here with canvas paths. Units: 100 = one road square.
const Art = (() => {
  const INK = '#231c2b', P1 = '#ff6b2c', P2 = '#2aa7e1', OWN = [P1, P2];
  const T = Math.PI * 2;
  let g; // current 2D context
  const ink = (w = 5) => { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round'; g.stroke(); };
  const el = (x, y, rx, ry, f, w) => { g.beginPath(); g.ellipse(x, y, rx, ry ?? rx, 0, 0, T); if (f) { g.fillStyle = f; g.fill(); } if (w !== 0) ink(w); };
  const box = (x, y, w, h, r, f, lw) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (f) { g.fillStyle = f; g.fill(); } if (lw !== 0) ink(lw); };
  const path = (d, f, w) => { const p = new Path2D(d); if (f) { g.fillStyle = f; g.fill(p); } if (w !== 0) { g.lineWidth = w || 5; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } };
  const limb = (pts, w, f) => { g.lineJoin = g.lineCap = 'round'; for (const [lw, c] of [[w + 9, INK], [w, f]]) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineWidth = lw; g.strokeStyle = c; g.stroke(); } };
  const clip = (d, fn) => { g.save(); g.clip(typeof d === 'string' ? new Path2D(d) : d); fn(); g.restore(); };
  const eyes = (x, y, a = 8, b = 6) => { el(x, y, a, a, '#fffbe8', 3.5); el(x + a * .35, y + 1, 2.4, 2.4, INK, 0); el(x + a + b + 2, y - 1, b, b, '#fffbe8', 3.5); el(x + a + b + 3.5, y, 2, 2, INK, 0); };
  const teeth = (x, y, w) => { box(x, y, w, 8, 3, '#7c2f3c', 3.5); g.fillStyle = '#fffbe8'; g.fillRect(x + 3, y + 1.5, 4, 3); g.fillRect(x + w - 8, y + 3.5, 4, 3); };
  const legs = (f, col, shoe, sp = 9, len = 20) => { const s = [0, 7, 0, -7][f], l = [0, 4, 0, 0][f], m = [0, 0, 0, 4][f];
    limb([[-sp, -len], [-sp + s, -4 - l]], 9, col); limb([[sp, -len], [sp - s, -4 - m]], 9, col); el(-sp + s + 3, -3 - l, 8, 4.5, shoe, 4); el(sp - s + 3, -3 - m, 8, 4.5, shoe, 4); };
  const arms = (x, y, f, sleeve, skin, w = 9) => { const b = [0, 3, 0, -3][f]; limb([[x, y], [x + 16, y + 2 + b]], w, sleeve); limb([[x + 16, y + 2 + b], [x + 28, y - 1 + b]], w - 2, skin); };

  const FOE = [
    f => { legs(f, '#7f9fd8', '#e9e2d0'); const b = 'M-19-24 Q-22-52-12-56 L12-56 Q22-52 20-24 Z'; path(b, '#8fb0ea', 0); clip(b, () => { g.fillStyle = '#6a86cf'; for (let x = -20; x < 22; x += 10) g.fillRect(x, -60, 4.5, 40); g.fillStyle = 'rgba(35,28,43,.18)'; g.fillRect(-24, -60, 13, 40); }); path(b);
      el(-1, -70, 19, 18, '#a7cf8a'); path('M-19-76 Q-14-100 6-96 Q-16-104-30-82 Q-32-74-38-74', null, 0); path('M-20-76 Q-14-104 18-80 Q-2-88-20-76Z', '#c65b8e'); path('M-15-90 Q-34-92-36-70', null, 11); g.strokeStyle = '#c65b8e'; g.lineWidth = 6; g.stroke(new Path2D('M-15-90 Q-34-92-36-70')); el(-36, -66, 6, 6, '#fffbe8', 4); eyes(-3, -71); teeth(-2, -61, 17); arms(8, -45, f, '#8fb0ea', '#a7cf8a'); },
    f => { legs(f, '#5b4a7a', '#3a3048', 13, 16); const b = 'M-30-16 Q-40-50-16-62 L16-62 Q42-48 32-16 Q0-6-30-16Z'; path(b, '#e08a4f', 0); clip(b, () => { g.fillStyle = 'rgba(35,28,43,.2)'; g.fillRect(-44, -70, 20, 70); el(6, -20, 26, 12, '#a7cf8a', 0); }); path(b); path('M-10-60 L16-60 L14-34 Q3-28-8-34Z', '#fff4dc', 4); el(3, -46, 7, 7, '#f08bb0', 3); el(3, -46, 2.4, 2.4, '#fff4dc', 2);
      el(2, -72, 19, 16, '#b9d694'); path('M-12-86 Q0-94 14-86', null, 4); eyes(0, -74, 7, 6); box(-2, -65, 20, 8, 3, '#7c2f3c', 3.5); arms(18, -44, f, '#e08a4f', '#b9d694', 11); },
    f => { legs(f, '#4d6b63', '#2f3f45'); path('M-17-22 L-15-52 L15-52 L18-22Z', '#6fa394'); path('M-15-52 L-17-22 L-7-22 L-6-52Z', 'rgba(35,28,43,.18)', 0); arms(6, -42, f, '#6fa394', '#a7cf8a');
      path('M-25-92 L18-92 L18-50 L-25-50Z', '#d9a566'); path('M18-92 L28-84 L28-46 L18-50Z', '#b07f45'); path('M-25-92 L-14-99 L28-97 L18-92Z', '#edc48b'); box(-8, -92, 9, 42, 0, '#f3dfae', 0); path('M-25-92 L18-92 L18-50 L-25-50Z', null); el(-14, -73, 6.5, 6.5, INK, 0); el(8, -73, 6.5, 6.5, INK, 0); el(-12, -74, 2.6, 2.6, '#f7e463', 0); el(10, -74, 2.6, 2.6, '#f7e463', 0); path('M-14-59 L-8-62 L-3-58 L3-62 L9-59', null, 3.5); },
    f => { const s = [0, 13, 0, -13][f]; limb([[-4, -24], [-6 - s, -14], [-10 - s * 1.2, -4]], 8, '#9ccf9a'); limb([[4, -24], [9 + s * .7, -15], [8 + s, -3]], 8, '#9ccf9a'); el(-7 - s * 1.2, -3, 8, 4.5, '#fffbe8', 4); el(11 + s, -3, 8, 4.5, '#fffbe8', 4); g.save(); g.rotate(.16); path('M-14-32 L14-32 L16-20 L-16-20Z', '#7a49b8'); path('M-13-30 L-11-56 L11-56 L14-30Z', '#ffd34d'); path('M-11-56 L-13-30 L-5-30 L-4-56Z', 'rgba(35,28,43,.15)', 0);
      el(1, -70, 17, 16, '#9ccf9a'); path('M-16-78 Q0-86 18-77 L17-70 Q0-79-16-70Z', '#e5484d', 4); path('M-16-75 L-30-80 M-16-73 L-29-70', null, 5); eyes(-1, -67, 6.5, 5.5); teeth(0, -59, 14); g.restore(); limb([[-2, -48], [-14, -40 + s * .4], [-4, -34]], 7, '#9ccf9a'); limb([[14, -46], [26, -42 - s * .4], [30, -52]], 7, '#9ccf9a'); },
    f => { legs(f, '#8a5a34', '#4c3a34', 12, 18); const b = 'M-24-18 Q-28-50-18-58 L18-58 Q30-50 26-18 Q0-10-24-18Z'; path(b, '#c98b4a', 0); clip(b, () => { g.fillStyle = 'rgba(35,28,43,.2)'; g.fillRect(-32, -64, 16, 60); g.fillStyle = '#5d4632'; g.fillRect(-32, -34, 64, 7); }); path(b); box(-5, -37, 13, 13, 3, '#f0c75a', 4); arms(16, -44, f, '#c98b4a', '#7d8f6a', 11);
      el(0, -76, 27, 26, '#dfa83f'); clip((() => { const p = new Path2D(); p.ellipse(0, -76, 25, 24, 0, 0, T); return p; })(), () => { el(-20, -66, 18, 34, 'rgba(92,52,14,.35)', 0); }); el(7, -76, 15, 15, '#8fd3d6', 5); eyes(1, -77, 5.5, 4.5); path('M-4-84 Q2-90 9-89', null, 0); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(new Path2D('M-3-84 Q1-89 8-89')); for (const [x, y] of [[-20, -92], [-24, -72], [24, -94]]) el(x * .9, y, 3, 3, '#fff0b0', 2.5); box(-30, -58, 60, 8, 4, '#b97f2a', 4.5); },
    f => { const b = [0, 3, 0, -3][f]; g.globalAlpha *= .92; path(`M-26-14 Q-30-86 0-88 Q32-86 28-14 L${20 + b}-6 L12-15 L${4 + b}-5 L-4-15 L${-13 + b}-5 L-18-15Z`, '#f4f1ff'); path('M-26-14 Q-30-86-6-88 Q-20-70-14-14 L-18-15Z', 'rgba(120,104,190,.32)', 0); g.lineWidth = 4; el(-2, -62, 9, 9, '#cfe9ff', 4.5); el(17, -62, 8, 9, '#cfe9ff', 4.5); el(0, -61, 3, 3, INK, 0); el(18, -61, 3, 3, INK, 0); path('M7-62 L9-62', null, 4.5); el(9, -44, 5, 7, '#6d5fa8', 3.5); el(24, -40 + b, 7, 6, '#f4f1ff', 4.5); },
    f => { legs(f, '#efe7d2', '#8c3f5a', 6, 34); limb([[0, -34], [0, -58]], 9, '#efe7d2'); for (const y of [-42, -49, -56]) limb([[-9, y], [9, y]], 3, '#efe7d2'); arms(5, -56, f, '#efe7d2', '#efe7d2', 6); path('M-13-66 Q0-58 14-66 L13-58 Q0-51-12-58Z', '#3c9d8f', 4); path('M-8-58 L-20-46 L-12-42 L-3-55Z', '#3c9d8f', 4); path('M-16-84 Q-16-100 1-100 Q18-100 18-84 Q18-76 12-73 L11-67 L-7-67 L-8-74 Q-16-77-16-84Z', '#efe7d2'); el(-3, -84, 5, 6, INK, 0); el(10, -84, 5, 6, INK, 0); el(-2, -83, 1.8, 1.8, '#ff6b2c', 0); el(11, -83, 1.8, 1.8, '#ff6b2c', 0); path('M-3-70 L-3-67 M3-70 L3-67 M8-70 L8-67', null, 2.5); },
    f => { legs(f, '#6fb8d9', '#3f7fa8', 13, 14); path('M-28-12 L-32-60 L-20-84 L14-88 L32-66 L30-12 Q0-6-28-12Z', '#a9e2f5'); path('M-28-12 L-32-60 L-20-84 L-12-58 L-14-10Z', 'rgba(33,96,150,.35)', 0); path('M-12-58 L22-60 L32-66 M-12-58 L-20-84 M22-60 L14-88 M22-60 L20-10', null, 0); g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.stroke(new Path2D('M-12-58 L22-60 L30-66 M-12-58 L-19-82 M22-60 L14-86')); el(4, -44, 17, 16, '#9cc4a0', 4); eyes(-1, -46, 6.5, 5.5); teeth(0, -37, 14); path('M-24-84 L-20-98 L-14-85 M-4-87 L2-102 L8-88', '#d9f5ff', 4); path('M-26-12 L-22-2 L-18-11 M20-10 L24 0 L28-12', '#d9f5ff', 3.5); arms(24, -36, f, '#a9e2f5', '#d9f5ff', 10); },
    f => { const w = [-20, -4, 12, -4][f]; path('M-14-34 L-40-28 L-36-40 L-15-44Z', '#6f6a86'); path('M-20-38 Q-14-58 10-54 Q26-50 22-36 Q10-22-8-26 Q-18-28-20-38Z', '#9a94b5'); path('M-20-38 Q-18-28-8-26 Q10-22 20-32 Q0-30-20-38Z', 'rgba(35,28,43,.2)', 0); el(20, -56, 12, 12, '#7fae8e'); path('M30-58 L43-53 L30-50Z', '#f0a13a', 4); el(22, -58, 5.5, 5.5, '#fffbe8', 3); el(24, -58, 2, 2, '#e5484d', 0); path(`M-8-44 Q-16 ${-44 + w} -30 ${-46 + w * 1.6} Q0 ${-40 + w} 10-44Z`, '#7b7598'); path('M-2-26 L-4-16 M8-26 L8-16', null, 4); },
    f => { legs(f, '#2f2a3a', '#17131d', 15, 18); const b = 'M-32-16 Q-38-56-22-66 L22-66 Q42-54 34-16 Q0-8-32-16Z'; path(b, '#46405c', 0); clip(b, () => { path('M-6-70 L16-70 L10-10 L-2-10Z', '#f4efe0', 0); path('M-36-60 L30-14 L18-6 L-40-46Z', '#e5484d', 0); g.fillStyle = 'rgba(35,28,43,.25)'; g.fillRect(-42, -70, 16, 64); }); path(b); el(19, -32, 7, 7, '#ffd34d', 4); path('M-4-64 L5-58 L14-64 L14-54 L5-58 L-4-54Z', '#e5484d', 3.5);
      el(3, -78, 21, 18, '#8fb87c'); eyes(-1, -80, 7.5, 6.5); path('M-8-70 Q4-76 18-70 Q22-66 24-70 M-8-70 Q-12-66-14-70', null, 6); teeth(-1, -67, 18); box(-24, -97, 54, 8, 4, '#2a2436'); path('M-15-97 L-18-126 Q3-132 25-126 L22-97Z', '#2a2436'); path('M-16-106 L23-106 L22-98 L-15-98Z', '#e5484d', 0); arms(26, -46, f, '#46405c', '#8fb87c', 12); },
  ];

  const plate = (o, l) => { g.fillStyle = 'rgba(20,14,26,.28)'; g.beginPath(); g.ellipse(4, 36, 42, 13, 0, 0, T); g.fill(); path('M-38 18 L-30-4 L30-4 L38 18 L38 30 Q0 42-38 30Z', '#8d8798'); path('M-38 18 Q0 32 38 18 L38 30 Q0 42-38 30Z', OWN[o]); const d = Math.min(11, 58 / l); for (let i = 1; i < l; i++) el((i - l / 2) * d, 29, l > 6 ? 3.2 : 3.8, l > 6 ? 3.2 : 3.8, l > 5 ? '#ffd34d' : '#fff8e6', 2.5); };
  // heads are drawn pointing right and turned toward the target
  const HEAD = [
    l => { box(-6, -10 - l, 42 + l * 2, 9 + l, 3, '#b7bfc9'); box(-6, 2, 42 + l * 2, 9 + l, 3, '#8d97a5'); box(-28, -17, 32, 34, 9, '#e5484d'); box(-28, 3, 32, 14, 7, 'rgba(35,28,43,.2)', 0); el(-12, 0, 7, 7, '#ffd34d', 4); },
    l => { box(8, -8, 26, 16, 4, '#dfe7ee'); box(-28, -20, 40, 40, 12, '#54c8d8'); box(-28, 4, 40, 16, 10, 'rgba(20,80,120,.25)', 0); el(-8, 0, 12, 12, '#e4fbff', 4); for (let i = 0; i < 3; i++) { g.save(); g.translate(-8, 0); g.rotate(i * T / 3); g.lineWidth = 4; g.strokeStyle = '#2b89ad'; g.beginPath(); g.moveTo(0, 0); g.lineTo(8, 0); g.stroke(); g.restore(); } for (let i = 0; i < l; i++) el(38, (i - (l - 1) / 2) * 7, 3, 3, '#e4fbff', 2.5); },
    () => {}, 
    l => { box(-26, -20, 46, 40, 5, '#b77b43'); for (let i = 0; i < 3; i++) { const y = -13 + i * 13; box(-20, y - 5, 40, 10, 4, ['#4fae6a', '#ffd34d', '#4fae6a'][i], 3.5); path(`M20 ${y - 6} L36 ${y} L20 ${y + 6}Z`, '#e5484d', 3.5); } if (l > 2) box(-30, -4, 8, 8, 2, '#fff8e6', 3); },
    l => { box(-26, -21, 48, 42, 6, '#3d6fb6'); path('M-26-6 L-26-15 Q-26-21-20-21 L16-21 Q22-21 22-15 L22-6Z', '#6b9be0', 0); box(-26, -21, 48, 42, 6, null); el(24, 0, 8 + l * .6, 15 + l * .5, '#1d1726'); box(-14, -34, 6, 16, 2, '#e5484d', 4); box(-14, -36, 17, 9, 2, '#e5484d', 4); },
    l => { box(12, -9, 22 + l, 18, 4, '#5a5366'); el(-6, 0, 25, 25, '#d1493f'); el(-6, 0, 16, 16, '#3a2f3f', 4); g.lineWidth = 3.5; g.strokeStyle = '#ff9d3c'; for (const y of [-8, -1, 6]) { g.beginPath(); g.moveTo(-18, y); g.lineTo(6, y); g.stroke(); } path('M34-7 Q46-6 50 0 Q44 7 34 7Z', '#ffb13c', 4); },
    () => {}, () => {},
    l => { box(-30, -17, 40, 34, 9, '#4a4160'); box(-30, 2, 40, 15, 8, 'rgba(20,14,26,.3)', 0); box(8, -12, 30 + l, 24, 4, '#7d7396'); for (let i = 0; i < 3; i++) box(13 + i * 9, -15, 5, 30, 2, '#ff4f7b', 3); el(39 + l, 0, 6, 11, '#ffd9e4', 4); el(39 + l, 0, 2.5, 6, '#ff2e63', 0); el(-13, 0, 8, 8, '#ff4f7b', 4); el(-15, -2, 2.6, 2.6, '#fff', 0); limb([[-24, -19], [-30, -32]], 4, '#7d7396'); el(-31, -35, 4, 4, '#ff4f7b', 3); } ];
  const STAND = {
    2: l => { limb([[0, 6], [0, -34]], 7, '#9aa3b0'); limb([[0, -4], [-14, 10]], 5, '#9aa3b0'); limb([[0, -4], [14, 10]], 5, '#9aa3b0'); box(-26, -56, 52, 28, 7, '#ffd34d'); for (const x of [-12, 12]) { el(x, -42, 9.5, 9.5, '#fffbe0', 4); el(x, -42, 4, 4, '#ffe88a', 0); } if (l > 2) box(-12, -66, 24, 9, 3, '#ffd34d', 4); },
    6: l => { box(-26, -30, 52, 38, 6, '#40394f'); box(-26, -30, 52, 12, 6, '#5f5675', 0); box(-26, -30, 52, 38, 6, null); path('M4-20 L-8-3 L0-3 L-5 7 L10-9 L2-9Z', '#ffd34d', 3.5); limb([[-14, -32], [-14, -44]], 6, '#e5484d'); limb([[14, -32], [14, -44]], 6, '#2a2436'); el(-14, -50, 7 + l * .6, 7 + l * .6, '#ff8d7c', 4); el(14, -50, 7 + l * .6, 7 + l * .6, '#b8c4ff', 4); },
    7: l => { const b = 'M-24-46 Q0-54 24-46 L24 6 Q0 16-24 6Z'; path(b, '#ffc91f', 0); clip(b, () => { g.fillStyle = 'rgba(35,28,43,.18)'; g.fillRect(-26, -60, 13, 80); g.fillStyle = INK; g.fillRect(-26, -34, 60, 4); g.fillRect(-26, -4, 60, 4); }); path(b); el(0, -46, 24, 8, '#c9ff5e', 5); for (const [x, y, r] of [[-9, -52, 6], [6, -55, 7], [14, -48, 4]]) el(x, y, r + l * .5, r + l * .5, '#d9ff86', 3.5); el(0, -17, 10, 10, INK, 0); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, -17); g.arc(0, -17, 8.5, i * T / 3 - .5, i * T / 3 + .5); g.fillStyle = '#ffc91f'; g.fill(); } el(0, -17, 2.6, 2.6, INK, 0); },
  };

  // sprites are drawn once per size, then stamped
  const cache = new Map();
  function stamp(key, px, fn, w = 1.6, h = 1.9) { // origin at (w/2, h*.78) squares
    const k = key + '@' + px; let c = cache.get(k); if (c) return c;
    if (cache.size > 900) cache.clear();
    c = document.createElement('canvas'); c.width = Math.ceil(px * w); c.height = Math.ceil(px * h); g = c.getContext('2d'); g.translate(px * w / 2, px * h * .78); g.scale(px / 100, px / 100); fn(); cache.set(k, c); return c;
  }
  const put = (ctx, c, x, y, s, w = 1.6, h = 1.9) => ctx.drawImage(c, x - s * w / 2, y - s * h * .78, s * w, s * h);
  function foe(ctx, k, frame, x, y, s, dpr) { const px = Math.max(16, Math.round(s * dpr)); put(ctx, stamp('f' + k + frame, px, () => FOE[k](frame)), x, y, s); }
  function tower(ctx, k, l, o, a, x, y, s, dpr) {
    const px = Math.max(16, Math.round(s * dpr)); put(ctx, stamp('p' + o + l, px, () => plate(o, l)), x, y, s);
    if (STAND[k]) put(ctx, stamp('s' + k + l, px, () => STAND[k](l)), x, y, s);
    else { const c = stamp('h' + k + l, px, () => HEAD[k](l)); ctx.save(); ctx.translate(x, y - s * .14); ctx.rotate(a); if (Math.cos(a) < 0) ctx.scale(1, -1); put(ctx, c, 0, 0, s); ctx.restore(); }
  }

  // the street: V gives square size s, margins mx/my in squares, port = turned upright for tall screens
  function street(ctx, V, W, H) {
    const { s, port, cols } = V, long = cols / 20; g = ctx; let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#86ab4e'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260 * long; i++) { g.fillStyle = i % 2 ? '#789d43' : '#96bb5b'; g.beginPath(); g.ellipse(rnd() * W, rnd() * H, s * .12, s * .05, 0, 0, T); g.fill(); }
    const a = V.at(-.5, -.5), b = V.at(cols - .5, 8.5), x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y), k = s * .17;
    g.fillStyle = 'rgba(35,28,43,.3)'; g.fillRect(x - k, y - k + s * .14, w + 2 * k, h + 2 * k); g.fillStyle = '#d3ccc3'; g.fillRect(x - k, y - k, w + 2 * k, h + 2 * k);
    g.strokeStyle = '#a79f98'; g.lineWidth = Math.max(1, s * .03); for (let i = 0; i <= (port ? 9 : cols); i += 2) { g.beginPath(); g.moveTo(x + i * s, y - k); g.lineTo(x + i * s, y); g.moveTo(x + i * s, y + h); g.lineTo(x + i * s, y + h + k); g.stroke(); } for (let i = 0; i <= (port ? cols : 9); i += 2) { g.beginPath(); g.moveTo(x - k, y + i * s); g.lineTo(x, y + i * s); g.moveTo(x + w, y + i * s); g.lineTo(x + w + k, y + i * s); g.stroke(); }
    g.fillStyle = '#6a6577'; g.fillRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    for (let i = 0; i < 700 * long; i++) { g.fillStyle = ['#5f5a6c', '#767184', '#625d70'][i % 3]; g.fillRect(x + rnd() * w, y + rnd() * h, s * .05, s * .04); }
    const again = L => { const o = [...L]; for (const x of L) if (x[0] + 20 < cols - 1) o.push([x[0] + 20, ...x.slice(1)]); return o; };
    for (const [c, q, m, n] of again([[4.2, 1.6, 1.4, .7], [12.6, 6.6, 1.7, .8], [16.2, 2.1, 1.1, .6], [8.1, 7.1, .9, .5]])) { const p = V.at(c, q); g.fillStyle = '#5a5567'; g.beginPath(); g.ellipse(p.x, p.y, s * (port ? n : m), s * (port ? m : n), .2, 0, T); g.fill(); }
    g.lineWidth = s * .035; g.strokeStyle = '#4f4a5c'; for (const L of [[[6, .2], [6.7, 1], [6.4, 1.7], [7.2, 2.3]], [[13.3, 8.4], [13, 7.6], [13.8, 7], [13.6, 6.3]], [[18.8, 5.6], [18, 6.1], [17.9, 7]]]) { g.beginPath(); L.forEach(([c, q], i) => { const p = V.at(c, q); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.stroke(); }
    g.fillStyle = 'rgba(255,248,230,.5)'; for (let c = .2; c < cols - 1; c += 1.6) { const p = V.at(c + .35, 4); port ? g.fillRect(p.x - s * .05, p.y - s * .4, s * .1, s * .8) : g.fillRect(p.x - s * .4, p.y - s * .05, s * .8, s * .1); }
    const mh = V.at(10, 1.5); el(mh.x, mh.y, s * .3, s * .27, '#565163', s * .04); el(mh.x, mh.y, s * .19, s * .17, null, s * .03);
    g.restore();
    const bush = (c, q, z) => { const p = V.at(c, q); g.save(); g.translate(p.x, p.y); g.scale(s * z / 100, s * z / 100); el(4, 16, 46, 12, 'rgba(35,28,43,.25)', 0); el(-20, 0, 24, 21, '#4f8a4b'); el(20, 2, 24, 20, '#4f8a4b'); el(0, -10, 28, 24, '#5f9e55'); el(-8, -18, 9, 6, '#83bd6c', 0); g.restore(); };
    for (const [c, q, z] of again(port ? [[2, -.95, .5], [7.6, -.95, .6], [13, -.95, .5], [17.4, -.95, .6], [5, 8.98, .6], [10.4, 8.98, .5], [15.4, 8.98, .6]] : [[2.4, -.84, .55], [7, -.84, .45], [11.6, -.84, .6], [17, -.84, .5], [4, 8.98, .5], [9.4, 8.98, .6], [14.6, 8.98, .5], [18, 8.98, .55]])) bush(c, q, z);
    // way in: a storm drain tunnel; way out: a front door
    const A = V.at(-1.02, 4), B = V.at(cols + .02, 4);
    g.save(); g.translate(A.x, A.y); g.scale(s / 100, s / 100); if (port) g.rotate(Math.PI / 2); path('M-52-78 L36-78 Q48-78 48-62 L48 62 Q48 78 36 78 L-52 78Z', '#a9a2ad'); path('M-52 40 L48 40 L48 62 Q48 78 36 78 L-52 78Z', 'rgba(35,28,43,.18)', 0); box(-52, -50, 100, 100, 6, '#231c2b', 0); g.fillStyle = '#ffc91f'; for (let i = 0; i < 6; i++) { path(`M${38} ${-76 + i * 27} L48 ${-76 + i * 27} L48 ${-64 + i * 27} L38 ${-56 + i * 27}Z`, i % 2 ? INK : '#ffc91f', 0); } for (const y of [-22, 14]) { el(-14, y, 5, 5, '#c9ff5e', 0); el(0, y, 5, 5, '#c9ff5e', 0); } g.restore();
    g.save(); g.translate(B.x, B.y); g.scale(s / 100, s / 100); if (port) g.rotate(Math.PI / 2); path('M52-96 L-34-96 Q-48-96-48-80 L-48 80 Q-48 96-34 96 L52 96Z', '#e8674f'); path('M52 52 L-48 52 L-48 80 Q-48 96-34 96 L52 96Z', 'rgba(35,28,43,.18)', 0); box(-48, -50, 100, 100, 6, '#ffe9a8'); box(-30, -40, 34, 80, 6, '#3c9d8f'); el(-4, 20, 4, 4, '#ffd34d', 3); path('M-13-8 C-24-20-32-6-13 8 C6-6-2-20-13-8Z', '#ff8d7c', 3); g.restore();
  }
  // the whole street as one picture: d = { cols, towers, path, stats: [text], people: [[name, 0|1]], names: [gadget names], max }
  function poster(d) {
    const s = 60, W = (d.cols + 2) * s, top = 92, H = Math.round(11.1 * s), foot = 104, rail = d.runes.length ? 92 : 0, F = 'Overpass,"Trebuchet MS",sans-serif', c = document.createElement('canvas'); c.width = W; c.height = top + H + foot + rail;
    const x = c.getContext('2d'), st = document.createElement('canvas'); st.width = W; st.height = H; const q = st.getContext('2d');
    const V = { s, port: false, cols: d.cols, at: (a, b) => ({ x: s * 1.5 + a * s, y: (H - 9 * s) / 2 + s * .62 + b * s }) };
    street(q, V, W, H); q.fillStyle = 'rgba(255,201,31,.8)'; for (const [a, b] of d.path) { const p = V.at(a, b); q.beginPath(); q.arc(p.x, p.y, s * .07, 0, T); q.fill(); }
    for (const w of [...d.towers].sort((a, b) => a.r - b.r)) { const p = V.at(w.c, w.r); tower(q, w.k, w.l, w.o, Math.PI, p.x, p.y, s, 1); }
    q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `900 17px ${F}`; // levels go on top of everything
    for (const w of d.towers) { const p = V.at(w.c, w.r), a = p.x + s * .34, b = p.y + s * .24; q.beginPath(); q.arc(a, b, 11.5, 0, T); q.fillStyle = w.l >= d.max ? '#ffc91f' : '#fff8e6'; q.fill(); q.lineWidth = 3; q.strokeStyle = INK; q.stroke(); q.fillStyle = INK; q.fillText(w.l, a, b + 1.5); }
    x.fillStyle = '#ffc91f'; x.fillRect(0, 0, W, c.height); x.drawImage(st, 0, top); x.fillStyle = INK; x.fillRect(0, top - 4, W, 4); x.fillRect(0, top + H, W, 4);
    x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = `900 44px ${F}`; x.fillText('Zombie Detour', 28, 48); let X = 28 + x.measureText('Zombie Detour').width + 40;
    let R = W - 28; x.textAlign = 'right'; for (const [n, o] of [...d.people].reverse()) { x.font = `800 22px ${F}`; x.fillStyle = INK; x.fillText(n, R, 49); R -= x.measureText(n).width + 16; x.beginPath(); x.arc(R, 46, 9, 0, T); x.fillStyle = OWN[o]; x.fill(); x.lineWidth = 3; x.strokeStyle = INK; x.stroke(); R -= 30; }
    x.textAlign = 'left'; x.fillStyle = INK; const line = d.stats.join('     '); let z = 22; do x.font = `800 ${z}px ${F}`; while (x.measureText(line).width > R - X && --z > 11); x.fillText(line, X, 49);
    const L = d.names.map((n, k) => [k, n, d.towers.filter(w => w.k === k).length]).filter(a => a[2]), u = Math.min(230, (W - 40) / Math.max(1, L.length)); x.textAlign = 'left';
    L.forEach(([k, n, m], i) => { const a = 24 + i * u, b = top + H + 54; tower(x, k, 1, 0, 0, a + 26, b + 4, 52, 1); x.fillStyle = INK; x.font = `900 24px ${F}`; x.fillText('×' + m, a + 58, b - 9); x.font = `800 14px ${F}`; x.fillText(n, a + 58, b + 15, u - 64); });
    if (!L.length) { x.fillStyle = INK; x.fillText('Nothing built yet', 28, top + H + 54); }
    if (rail) { // runes: [title, detail, stone colour, in use, owner]
      const a = top + H + foot, m = a + rail / 2 + 2, g = Math.min(430, (W - 48) / d.runes.length); x.fillStyle = '#fff8e6'; x.fillRect(0, a, W, rail); x.fillStyle = INK; x.fillRect(0, a, W, 4);
      d.runes.forEach(([t, n, col, on, o], i) => {
        const X = 26 + i * g; x.save(); x.globalAlpha = on ? 1 : .45; x.translate(X, m - 26); x.scale(1.04, 1.04); x.lineJoin = x.lineCap = 'round'; x.strokeStyle = INK;
        x.lineWidth = 3.5; x.fillStyle = on ? col : '#b9b2c4'; const st = new Path2D('M17 5 L36 3 L46 14 L45 36 L35 46 L13 45 L4 33 L6 15Z'); x.fill(st); x.stroke(st); x.lineWidth = 4.5; x.stroke(new Path2D('M19 37V13l13 7-13 7 13 10')); x.restore();
        let y = X + 64; if (o >= 0) { x.beginPath(); x.arc(y + 8, m - 14, 8, 0, T); x.fillStyle = OWN[o]; x.fill(); x.lineWidth = 3; x.strokeStyle = INK; x.stroke(); y += 25; }
        x.fillStyle = INK; x.font = `900 21px ${F}`; x.fillText(t, y, m - 12, X + g - y - 14); x.font = `800 16px ${F}`; x.fillText(n, X + 64, m + 15, g - 78);
      });
    }
    return c;
  }
  return { foe, tower, street, poster, OWN, INK, clear: () => cache.clear() };
})();
