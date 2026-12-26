/** The town on one's own computer: serves the built page and keeps the shared town, in one process. */
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createReadStream, readdirSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { WebSocketServer } from 'ws';
import { Room, sameSite } from './room.ts';
import { onAir } from './onair.ts';

const env = process.env, PORT = +(env.PORT ?? 3000), DIST = env.DIST ?? join(import.meta.dirname, '..', 'dist'), TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
const room = new Room({ cap: +(env.CAP ?? 250), sitekey: env.TURNSTILE_SITEKEY, secret: env.TURNSTILE_SECRET, log: s => console.log(s) });
// what may be served is listed once, at the start: nothing outside the list can be asked for
interface File { path: string; type: string; size: number; tag: string; gz: number } const files = new Map<string, File>(); { const walk = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (!p.endsWith('.gz')) { const s = statSync(p); let gz = 0; try { gz = statSync(p + '.gz').size; } catch { /* sent as it is */ } files.set('/' + relative(DIST, p).split(sep).join('/'), { path: p, type: TYPES[extname(p)] ?? 'application/octet-stream', size: s.size, tag: `"${s.size.toString(36)}-${Math.floor(s.mtimeMs).toString(36)}"`, gz }); } } }; walk(DIST); }
/** The visitor's own address: the last one the proxy in front of us wrote, for earlier ones can be made up. */
const address = (q: IncomingMessage) => { const f = String(q.headers['x-forwarded-for'] ?? '').split(',').map(s => s.trim()).filter(Boolean); return (env.TRUST_PROXY === '0' ? '' : f[f.length - 1]) || q.socket.remoteAddress || ''; };
const plain = (r: ServerResponse, code: number, text: string, type = 'text/plain; charset=utf-8') => { r.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); r.end(text); };
const http = createServer((q, r) => {
  r.setHeader('X-Content-Type-Options', 'nosniff'); r.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin'); r.setHeader('X-Frame-Options', 'SAMEORIGIN'); if (q.method !== 'GET' && q.method !== 'HEAD') { plain(r, 405, 'no\n'); return; } let path: string; try { path = decodeURIComponent(new URL(q.url ?? '/', 'http://x').pathname); } catch { plain(r, 400, 'no\n'); return; }
  if (path === '/healthz') { plain(r, 200, 'ok\n'); return; } if (path === '/api/online') { plain(r, 200, JSON.stringify({ online: room.online, cap: room.cap }), 'application/json'); return; }
  if (path === '/api/track') { const t = onAir(new URL(q.url ?? '/', 'http://x').searchParams.get('s')); if (!t) plain(r, 404, 'no\n'); else void t.then(s => plain(r, 200, JSON.stringify({ t: s }), 'application/json')); return; }
  const f = files.get(path === '/' ? '/index.html' : path); if (!f) { plain(r, 404, 'not found\n'); return; } const fixed = path.startsWith('/assets/'); r.setHeader('ETag', f.tag); r.setHeader('Cache-Control', fixed ? 'public, max-age=31536000, immutable' : 'no-cache'); r.setHeader('Vary', 'Accept-Encoding'); if (q.headers['if-none-match'] === f.tag) { r.writeHead(304); r.end(); return; }
  const gz = f.gz > 0 && /\bgzip\b/.test(String(q.headers['accept-encoding'] ?? '')); r.setHeader('Content-Type', f.type); r.setHeader('Content-Length', gz ? f.gz : f.size); if (gz) r.setHeader('Content-Encoding', 'gzip'); r.writeHead(200); if (q.method === 'HEAD') { r.end(); return; } createReadStream(gz ? f.path + '.gz' : f.path).on('error', () => r.destroy()).pipe(r);
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });
http.on('upgrade', (q, s, head) => {
  const no = (code: string) => { s.write(`HTTP/1.1 ${code}\r\nConnection: close\r\n\r\n`); s.destroy(); }; s.on('error', () => s.destroy()); if ((q.url ?? '').split('?')[0] !== '/ws') { no('404 Not Found'); return; } if (!sameSite(q.headers.origin, String(q.headers['x-forwarded-host'] ?? q.headers.host ?? ''), env.ORIGINS)) { no('403 Forbidden'); return; }
  wss.handleUpgrade(q, s, head, w => { const p = room.open({ send: t => { if (w.readyState === w.OPEN && w.bufferedAmount < 1e6) w.send(t); }, close: (c, y) => w.close(c, y) }, address(q)); w.on('error', () => w.terminate()); if (!p) return; w.on('message', (d, bin) => { void room.message(p, bin ? null : d.toString()); }); w.on('close', () => room.close(p)); });
});
setInterval(() => room.sweep(), 10e3).unref(); http.listen(PORT, () => console.log(`Stowbtsy on port ${PORT}`)); for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => { for (const w of wss.clients) w.close(1012, 'restart'); http.close(); setTimeout(() => process.exit(0), 400); });
