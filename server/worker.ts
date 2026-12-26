/** The same town on Cloudflare: a Worker for the page and one Durable Object for everybody in it. See README, "Cloudflare". */
import { Room, sameSite } from './room.ts';
import { onAir } from './onair.ts';
// only what is used here of Cloudflare's own types, so that nothing more needs installing
interface Stub { fetch(r: Request): Promise<Response> } interface Env { TOWN?: { idFromName(n: string): unknown; get(id: unknown): Stub }; ASSETS: Stub; TURNSTILE_SITEKEY?: string; TURNSTILE_SECRET?: string; ORIGINS?: string; CAP?: string }
interface Side extends WebSocket { accept(): void } declare const WebSocketPair: new () => { 0: Side; 1: Side };

/** The town lives in a folder of a larger site; what comes without the folder is served as well, for `wrangler dev`. */
/** The number goes up when page and server begin to say something new to each other: a town with somebody in it keeps running its old code after a deploy, and a new name opens a new one at once. */
const TOWN = 'stowbtsy-4';
const HOME = '/stowbtsy', land = (q: Request) => q.headers.get('CF-IPCountry') ?? '';
export default { async fetch(q: Request, env: Env): Promise<Response> {
  const u = new URL(q.url); if (u.pathname === HOME) { u.pathname += '/'; return Response.redirect(u.href, 301); } if (u.pathname.startsWith(HOME + '/')) { u.pathname = u.pathname.slice(HOME.length); q = new Request(u, q); }
  if (u.pathname === '/healthz') return new Response('ok\n'); if (u.pathname === '/api/track') { const t = await onAir(u.searchParams.get('s')); return t === null ? new Response('no\n', { status: 404 }) : Response.json({ t }, { headers: { 'Cache-Control': 'no-store' } }); }
  if (u.pathname !== '/ws' && u.pathname !== '/api/online') return env.ASSETS.fetch(q);
  if (!env.TOWN) return new Response('the page goes on alone\n', { status: 404 }); // deployed by `pnpm web:solo`
  if (u.pathname === '/ws' && !sameSite(q.headers.get('Origin'), u.host, env.ORIGINS)) return new Response('no\n', { status: 403 }); q = new Request(q); q.headers.set('X-Land', (q as Request & { cf?: { country?: string } }).cf?.country ?? land(q)); return env.TOWN.get(env.TOWN.idFromName(TOWN)).fetch(q);
} };
export class Town {
  private room: Room; constructor(_: unknown, env: Env) { this.room = new Room({ cap: +(env.CAP ?? 250), sitekey: env.TURNSTILE_SITEKEY, secret: env.TURNSTILE_SECRET }); }
  async fetch(q: Request): Promise<Response> {
    if (new URL(q.url).pathname === '/api/online') return Response.json({ online: this.room.online, cap: this.room.cap }, { headers: { 'Cache-Control': 'no-store' } }); if (q.headers.get('Upgrade') !== 'websocket') return new Response('no\n', { status: 426 });
    const pair = new WebSocketPair(), w = pair[1]; w.accept(); const p = this.room.open({ send: t => w.send(t), close: (c, y) => w.close(c, y) }, q.headers.get('CF-Connecting-IP') ?? '', q.headers.get('X-Land') ?? ''); if (p) { w.addEventListener('message', e => { void this.room.message(p, e.data); }); w.addEventListener('close', () => this.room.close(p)); w.addEventListener('error', () => this.room.close(p)); }
    return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
  }
}
