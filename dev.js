// npm run dev: serves public/ and the party server together on http://localhost:3000
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { default: server } = await import('./api/ws.js');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public'), type = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
server.removeAllListeners('request');
server.on('request', (q, s) => {
  const f = path.normalize(path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')));
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { s.statusCode = 404; return s.end('not found'); }
  s.setHeader('content-type', type[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(s);
});
const port = Number(process.env.PORT) || 3000; server.listen(port, () => console.log(`http://localhost:${port}`));
