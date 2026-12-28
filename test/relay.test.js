import test from 'node:test'; import assert from 'node:assert'; import WebSocket from 'ws';
const { default: server } = await import('../api/ws.js'); await new Promise(r => server.listen(0, r)); const port = server.address().port;
const join = (room, id, headers = {}) => { const ws = new WebSocket(`ws://127.0.0.1:${port}/api/ws?room=${room}&id=${id}`, { headers }), got = []; ws.on('message', d => got.push(JSON.parse(d))); return new Promise(r => { ws.on('open', () => setTimeout(() => r({ ws, got, state: ws.readyState }), 60)); ws.on('error', () => {}); }); };
const wait = ms => new Promise(r => setTimeout(r, ms));
test('messages reach the party and nobody else', async () => {
  const a = await join('party-abcd', 'aaaaaaaa'), b = await join('party-abcd', 'bbbbbbbb'), c = await join('party-zzzz', 'cccccccc');
  a.ws.send(JSON.stringify({ n: 1, p: { x: 1 } })); await wait(60);
  assert.deepEqual(b.got.at(-1).p, { x: 1 }); assert.ok(!c.got.some(m => m.p)); a.ws.close(); await wait(60); assert.equal(b.got.at(-1).bye, 'aaaaaaaa'); b.ws.close(); c.ws.close();
});
test('bad rooms, other sites and crowds are refused', async () => {
  for (const [room, id, h] of [['nope', 'aaaaaaaa'], ['party-abcd', 'x'], ['party-abcd', 'aaaaaaaa', { origin: 'https://elsewhere.example' }]]) assert.ok((await join(room, id, h)).state >= 2);
  const L = []; for (let i = 0; i < 5; i++) L.push(await join('party-full', 'player-0' + i)); assert.ok(L[4].state >= 2); L.forEach(x => x.ws.close());
});
test.after(() => { server.closeAllConnections?.(); server.close(); setTimeout(() => process.exit(), 200); });
