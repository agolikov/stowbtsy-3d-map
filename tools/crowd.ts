/** A made-up crowd for the shared town, to see what the server can carry: `node tools/crowd.ts 150 60 [ws://localhost:5190/ws] [old]`. Only for a server of one's own. */
import { WebSocket } from 'ws';
import { solve } from '../src/pow.ts';

const [N = 150, SEC = 60] = process.argv.slice(2, 4).map(Number), URL_ = process.argv[4] ?? 'ws://localhost:5190/ws', old = process.argv[5] === 'old', host = new URL(URL_);
if (!/^(localhost|127\.0\.0\.1)$/.test(host.hostname)) throw new Error('only a server on this computer');
interface Bot { w: WebSocket; id: number; mode: number; x: number; z: number; h: number; v: number; rest: number; knots: [number, number[]][]; next: number; in: boolean; near: number; at: Map<number, [number, number]> }
const bots: Bot[] = [], sum = { out: 0, in: 0, bytes: 0, longest: 0, closed: 0 }, r2 = (v: number) => Math.round(v * 100) / 100;
/** Half of them meet on the square, the rest are all over the town. */
const spot = (i: number): [number, number] => i % 2 ? [(Math.random() - .5) * 120, (Math.random() - .5) * 120] : [(Math.random() - .5) * 3000, (Math.random() - .5) * 3000];
const state = (b: Bot) => [b.mode, r2(b.x), 150, r2(b.z), Math.round(b.h * 1000) / 1000, r2(b.v), 0];
function join(i: number) {
  const [x, z] = spot(i), w = new WebSocket(URL_, { headers: { Origin: 'http://' + host.host, 'X-Forwarded-For': `10.0.${i >> 8}.${i & 255}` } }), b: Bot = { w, id: 0, mode: i % 3, x, z, h: Math.random() * 6 - 3, v: 0, rest: 0, knots: [], next: 0, in: false, near: 1e9, at: new Map() }; bots.push(b);
  w.on('message', async d => {
    const s = d.toString(); sum.in++; sum.bytes += s.length; if (s.length > sum.longest) sum.longest = s.length; const m = JSON.parse(s);
    if (m.t === 'ask') w.send(JSON.stringify({ t: 'hi', n: await solve(m.c, m.bits), key: '', name: 'bot ' + i, look: null, s: state(b) })); else if (m.t === 'in') { b.in = true; b.id = m.id; for (const p of m.people) b.at.set(p.id, [p.s[1], p.s[3]]); } else if (m.t === 'new') b.at.set(m.p.id, [m.p.s[1], m.p.s[3]]);
    else if (m.t === 's') for (const a of m.a) b.at.set(a[0], [a[2], a[4]]); else if (m.t === 'k') for (const a of m.a) b.at.set(a[0], [a[a.length - 6], a[a.length - 4]]);
  }); w.on('close', () => { sum.closed++; b.in = false; }); w.on('error', () => {});
}
/** People stand about 40 % of the time and otherwise go fairly straight, with a turn now and then. */
function live(b: Bot, dt: number, now: number) {
  if ((b.rest -= dt) < 0) { b.rest = 2 + Math.random() * 8; b.v = Math.random() < .4 ? 0 : [1.6, 5, 13][b.mode] * (.7 + Math.random() * .5); b.h = Math.random() * 6 - 3; } b.x += Math.cos(b.h) * b.v * dt; b.z += Math.sin(b.h) * b.v * dt; if (Math.abs(b.x) > 1600 || Math.abs(b.z) > 1600) b.h = Math.atan2(-b.z, -b.x); if (!b.in) return;
  const s = state(b), l = b.knots[b.knots.length - 1]; if (old) { let near = 1e9; for (const [x, z] of b.at.values()) near = Math.min(near, Math.hypot(x - b.x, z - b.z)); if (now < b.next && near > 450) return; b.next = now + 1300; if (JSON.stringify(s) !== JSON.stringify(l?.[1])) { b.knots = [[now, s]]; b.w.send(JSON.stringify(s)); sum.out++; } return; }
  pack(b, s, now);
}
import { Packer } from '../src/pack.ts'; const packers = new Map<Bot, Packer>();
function pack(b: Bot, s: number[], now: number) { let p = packers.get(b); if (!p) packers.set(b, p = new Packer()); let near = 1e9; for (const [x, z] of b.at.values()) near = Math.min(near, Math.hypot(x - b.x, z - b.z)); const m = p.add(s, now, near); if (m) { b.w.send(m); sum.out++; } }

for (let i = 0; i < N; i++) { join(i); if (i % 10 === 9) await new Promise(r => setTimeout(r, 400)); } while (bots.some(b => !b.in && b.w.readyState < 2)) await new Promise(r => setTimeout(r, 100));
console.log(`${bots.filter(b => b.in).length} in town`); Object.assign(sum, { out: 0, in: 0, bytes: 0, longest: 0 }); let last = performance.now(); const t = setInterval(() => { const n = performance.now(), dt = (n - last) / 1000; last = n; for (const b of bots) live(b, dt, n); }, 125);
await new Promise(r => setTimeout(r, SEC * 1000)); clearInterval(t); const n = bots.length, f = (v: number) => v.toFixed(2);
console.log(JSON.stringify({ people: n, toServerPerPersonPerSecond: f(sum.out / SEC / n), toServerPerSecond: f(sum.out / SEC), fromServerPerSecond: f(sum.in / SEC), kBPerPersonPerSecond: f(sum.bytes / 1024 / SEC / n), longestBytes: sum.longest, closed: sum.closed })); process.exit(0);
