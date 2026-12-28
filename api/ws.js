// Passes messages between the players of a party. It never looks at the game itself.
// Players of one party can land on different copies of this function. With REDIS_URL set, the copies talk through Redis;
// without it, a party only works when both players reach the same copy.
import http from 'node:http';
import { WebSocketServer } from 'ws';
import Redis from 'ioredis';

const MAX_ROOM = 4, MAX_BYTES = 8192, PER_SECOND = 60;
const me = Math.random().toString(36).slice(2), rooms = new Map(); // room -> Map(player id -> socket)
const url = process.env.REDIS_URL || process.env.KV_URL;
let pub = null, sub = null;
if (url) {
  const opt = { maxRetriesPerRequest: 2, lazyConnect: false };
  pub = new Redis(url, opt); sub = new Redis(url, opt);
  for (const r of [pub, sub]) r.on('error', e => console.error('redis', e.message));
  sub.on('message', (ch, text) => { try { const m = JSON.parse(text); if (m.s !== me) local(ch.slice(3), m.d, null, m); } catch {} });
}

const far = new Map(); // room -> when another copy was last heard, so Redis is only used while it is needed
function local(room, data, except, m) {
  if (m) far.set(room, Date.now());
  for (const [id, ws] of rooms.get(room) || []) if (id !== except && ws.readyState === 1) ws.send(data);
}
function send(room, id, data, always) {
  local(room, data, id);
  const alone = (rooms.get(room)?.size || 0) < 2, remote = Date.now() - (far.get(room) || 0) < 15000;
  if (pub && (always || alone || remote)) pub.publish('zd:' + room, JSON.stringify({ s: me, d: data })).catch(() => {});
}

const server = http.createServer((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ ok: true, shared: !!url })); });
const wss = new WebSocketServer({ server, maxPayload: MAX_BYTES });

wss.on('connection', (ws, req) => {
  const q = new URL(req.url, 'http://x').searchParams, room = q.get('room') || '', id = q.get('id') || '';
  const origin = req.headers.origin, host = req.headers['x-forwarded-host'] || req.headers.host;
  let same = true; try { same = !origin || new URL(origin).host === host; } catch { same = false; }
  if (!same || !/^party-[a-z]{4}$/.test(room) || !/^[a-z0-9-]{8,40}$/.test(id)) return ws.close(1008, 'bad request');
  let r = rooms.get(room); if (!r) { rooms.set(room, r = new Map()); sub?.subscribe('zd:' + room).catch(() => {}); }
  if (!r.has(id) && r.size >= MAX_ROOM) return ws.close(1013, 'full');
  r.get(id)?.close(4000, 'replaced'); r.set(id, ws);
  send(room, id, JSON.stringify({ hi: id }), true); // everyone answers with their latest state
  let n = 0, t = Date.now();
  ws.on('message', buf => {
    const now = Date.now(); if (now - t > 1000) { t = now; n = 0; } if (++n > PER_SECOND) return;
    let m; try { m = JSON.parse(buf); } catch { return; }
    if (m === 'ping' || !m || typeof m.p !== 'object') return;
    send(room, id, JSON.stringify({ id, n: Number(m.n) || 0, p: m.p, g: Number(m.g) || 0 }));
  });
  ws.on('error', () => {});
  ws.on('close', () => {
    if (r.get(id) !== ws) return; r.delete(id); send(room, id, JSON.stringify({ bye: id }), true);
    if (!r.size) { rooms.delete(room); far.delete(room); sub?.unsubscribe('zd:' + room).catch(() => {}); }
  });
});
export default server;
