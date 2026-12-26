/** What song a station plays now. The name travels inside the stream itself, where a page cannot read it, so the server listens for a moment and passes it on. */
import { STATIONS } from '../src/stations.ts';

const KEEP = 15e3, kept = new Map<string, { at: number; title: Promise<string> }>();
/** The name of the song, '' when the station does not tell; null for a station that is not on the list. Many listeners cost the station one question in 15 seconds. */
export function onAir(id: string | null): Promise<string> | null {
  const s = STATIONS.find(q => q.id === id); if (!s) return null; if (s.hls) return Promise.resolve(''); const now = Date.now(), k = kept.get(s.id); if (k && now - k.at < KEEP) return k.title;
  const title = listen(s.u).catch(() => ''); kept.set(s.id, { at: now, title }); return title;
}
/** Reads up to the first piece of text between the pieces of sound and hangs up. */
async function listen(u: string): Promise<string> {
  const stop = new AbortController(), late = setTimeout(() => stop.abort(), 8000);
  try {
    const r = await fetch(u, { headers: { 'Icy-MetaData': '1' }, signal: stop.signal }), every = Number(r.headers.get('icy-metaint')); if (!r.ok || !r.body || !(every > 0 && every <= 65536)) return '';
    const from = r.body.getReader(), all = new Uint8Array(every + 1 + 255 * 16); let n = 0; for (;;) { const { done, value } = await from.read(); if (done || !value) return ''; const part = value.subarray(0, all.length - n); all.set(part, n); n += part.length; if (n > every && n >= every + 1 + all[every] * 16) break; }
    return songOf(all.subarray(every + 1, every + 1 + all[every] * 16));
  } finally { clearTimeout(late); stop.abort(); }
}
function songOf(b: Uint8Array): string {
  let t: string; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { try { t = new TextDecoder('windows-1251').decode(b); } catch { return ''; } }
  const m = /StreamTitle='(.*?)';(?:\s*Stream|\0|$)/s.exec(t); return m ? m[1].replace(/[\p{C}\s]+/gu, ' ').replace(/^[\s-]+|[\s-]+$/g, '').slice(0, 120) : '';
}
